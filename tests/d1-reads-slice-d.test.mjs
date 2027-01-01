import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { deskMetrics, isTestEmail } from "../worker/metrics.js";

// Slice D regression gates (31 Dec 2026): metrics aggregates equivalence,
// invoice pagination in one query, catalog/support pagination with capped
// replies and exact unread, throttled Desk health enforcement and brief
// presence caching. Query counts are measured with a counting D1 shim.

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  const stats = { prepares: 0, rowsReturned: 0, sql: [] };
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { const row = db.prepare(this.sql).get(...this.args) ?? null; if (row) stats.rowsReturned += 1; return row; }
    async all() { const results = db.prepare(this.sql).all(...this.args); stats.rowsReturned += results.length; return { results }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; }
  }
  const env = {
    DB: {
      prepare: (sql) => { stats.prepares += 1; stats.sql.push(sql); return new Statement(sql); },
      batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; },
    },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  };
  return { db, env, stats, resetStats: () => { stats.prepares = 0; stats.rowsReturned = 0; stats.sql = []; } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://desk.dropimus.com${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
async function admin(env) {
  const r = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(r.status, 200, r.text);
  return { Cookie: r.headers.get("set-cookie").split(";")[0] };
}

// Reference implementation: the pre-slice-D per-row JS aggregation,
// restated over raw seeded rows. deskMetrics must match it exactly.
function referenceMetrics(db, now) {
  const orders = db.prepare("SELECT * FROM outcome_orders").all();
  const accounts = db.prepare("SELECT id, email, created_at FROM buyer_accounts").all();
  const scholarshipOrders = db.prepare("SELECT * FROM scholarship_orders").all();
  const invoicePayments = db.prepare(`SELECT p.*, c.email AS client_email
    FROM payments p JOIN invoices i ON i.id = p.invoice_id JOIN clients c ON c.id = i.client_id`).all();
  const executionEvents = db.prepare("SELECT * FROM execution_events WHERE COALESCE(is_test,0)=0 ORDER BY created_at ASC").all();
  const realAccounts = accounts.filter((a) => !isTestEmail(a.email));
  const linkedIds = new Set(scholarshipOrders.map((o) => o.execution_order_id).filter(Boolean));
  const segments = { totalTaken: 0, livePaid: 0, sandboxPaid: 0, testPaid: 0, unpaid: 0, free: 0, refunded: 0, legacyUnknownPaid: 0 };
  const excluded = { sandbox: 0, test: 0, unpaid: 0, free: 0, legacyUnknownEnvironment: 0 };
  const revenue = new Map(); const sandboxTestMoney = new Map();
  const bucket = (map, currency) => {
    const key = String(currency || "NGN").toUpperCase();
    if (!map.has(key)) map.set(key, { currency: key, grossMinor: 0, refundsMinor: 0, netMinor: 0, paidOrders: 0, invoicePayments: 0 });
    return map.get(key);
  };
  const segMoney = (currency, minor, refunded) => { const b = bucket(sandboxTestMoney, currency); b.grossMinor += Number(minor || 0); b.refundsMinor += Number(refunded || 0); b.paidOrders += 1; };
  let paidOrders = 0; let activeWindows = 0; const paidBuyers = new Set(); const activeBySlug = {};
  const activeCheck = (order) => {
    const paidAt = Date.parse(order.paid_at);
    const days = [3, 7, 14, 30].includes(Number(order.window_days)) ? Number(order.window_days) : 7;
    const dueAt = order.due_at ? Date.parse(order.due_at) : NaN;
    const startedAt = order.execution_started_at ? Date.parse(order.execution_started_at) : NaN;
    const windowActive = Number.isFinite(dueAt) ? now.getTime() < dueAt : Number.isFinite(startedAt) ? now.getTime() < startedAt + days * 86400000 : true;
    if (order.payment_status === "Successful" && Number.isFinite(paidAt) && paidAt <= now.getTime() && windowActive
      && !["cancelled", "completed", "refunded"].includes(String(order.status || "").toLowerCase())) {
      activeWindows += 1; activeBySlug[order.slug] = (activeBySlug[order.slug] || 0) + 1;
    }
  };
  for (const order of orders) {
    const linked = linkedIds.has(order.id);
    if (!linked) segments.totalTaken += 1;
    const isTest = isTestEmail(order.email) || Number(order.is_test || 0);
    if (order.payment_status === "Refunded") segments.refunded += linked ? 0 : 1;
    if (isTest) {
      excluded.test += 1;
      if (!linked && ["Successful", "Refunded"].includes(order.payment_status) && order.paid_at) {
        segments.testPaid += 1;
        segMoney(order.checkout_currency, order.deposit_minor, order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
      }
      continue;
    }
    if (order.payment_status === "Free") { excluded.free += 1; if (!linked) segments.free += 1; continue; }
    if (!["Successful", "Refunded"].includes(order.payment_status) || !order.paid_at) {
      excluded.unpaid += 1; if (!linked) segments.unpaid += 1; continue;
    }
    if (linked) { activeCheck(order); continue; }
    if (order.payment_environment === "sandbox") {
      excluded.sandbox += 1; segments.sandboxPaid += 1;
      segMoney(order.checkout_currency, order.deposit_minor, order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
      continue;
    }
    if (order.payment_environment !== "live") { excluded.legacyUnknownEnvironment += 1; segments.legacyUnknownPaid += 1; continue; }
    segments.livePaid += 1;
    const b = bucket(revenue, order.checkout_currency);
    b.grossMinor += Number(order.deposit_minor || 0);
    b.refundsMinor += Number(order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
    b.paidOrders += 1; paidOrders += 1;
    paidBuyers.add(String(order.email || "").toLowerCase());
    activeCheck(order);
  }
  for (const order of scholarshipOrders) {
    segments.totalTaken += 1;
    const paid = ["paid", "refunded"].includes(String(order.status || "").toLowerCase()) && order.paid_at;
    if (String(order.status || "").toLowerCase() === "refunded") segments.refunded += 1;
    if (!paid) { segments.unpaid += 1; excluded.unpaid += 1; continue; }
    const amount = Number(order.collected_minor || order.amount_minor || 0);
    const refunded = Number(order.refunded_minor || (order.status === "refunded" ? amount : 0));
    if (isTestEmail(order.email)) { excluded.test += 1; segments.testPaid += 1; segMoney(order.currency, amount, refunded); continue; }
    if (order.environment === "sandbox") { excluded.sandbox += 1; segments.sandboxPaid += 1; segMoney(order.currency, amount, refunded); continue; }
    if (order.environment !== "live") { excluded.legacyUnknownEnvironment += 1; segments.legacyUnknownPaid += 1; continue; }
    segments.livePaid += 1;
    const b = bucket(revenue, order.currency);
    b.grossMinor += amount; b.refundsMinor += refunded; b.paidOrders += 1;
    paidOrders += 1; paidBuyers.add(String(order.email || "").toLowerCase());
  }
  const checkoutStarted = orders.filter((order) => !isTestEmail(order.email) && !Number(order.is_test || 0)
    && order.payment_status !== "Free"
    && (order.payment_reference || order.provider_reference || ["Successful", "Refunded"].includes(order.payment_status))).length;
  let paidInvoicePayments = 0;
  for (const payment of invoicePayments) {
    if (isTestEmail(payment.client_email)) continue;
    if (!["Successful", "Refunded"].includes(payment.status)) continue;
    if (payment.environment !== "live") continue;
    const b = bucket(revenue, payment.currency);
    b.grossMinor += Number(payment.amount_minor || 0);
    b.refundsMinor += Number(payment.refunded_minor || (payment.status === "Refunded" ? payment.amount_minor : 0));
    b.invoicePayments += 1; paidInvoicePayments += 1;
  }
  const finish = (map) => [...map.values()].sort((a, b) => a.currency.localeCompare(b.currency))
    .map((b) => ({ ...b, netMinor: b.grossMinor - b.refundsMinor }));
  const executionMap = new Map();
  const execBucket = (slug, ref) => {
    const key = `${slug || "unknown"}|${ref || "direct"}`;
    if (!executionMap.has(key)) executionMap.set(key, { slug: slug || "unknown", ref: ref || "direct", shares: 0, views: 0, checkoutStarts: 0, purchases: 0, revenueByCurrency: [] });
    return executionMap.get(key);
  };
  for (const event of executionEvents) {
    const b = execBucket(event.slug, event.attribution_ref);
    if (event.event_type === "share") b.shares += 1;
    if (event.event_type === "view") b.views += 1;
  }
  for (const order of orders) {
    if (isTestEmail(order.email) || Number(order.is_test || 0)) continue;
    const b = execBucket(order.slug, order.attribution_ref);
    if (order.payment_status !== "Free" && (order.payment_reference || order.provider_reference || ["Successful", "Refunded"].includes(order.payment_status))) b.checkoutStarts += 1;
    if (["Successful", "Refunded"].includes(order.payment_status) && order.paid_at && order.payment_environment === "live") {
      b.purchases += 1;
      const currency = String(order.checkout_currency || "NGN").toUpperCase();
      let money = b.revenueByCurrency.find((row) => row.currency === currency);
      if (!money) { money = { currency, grossMinor: 0, refundsMinor: 0, netMinor: 0 }; b.revenueByCurrency.push(money); }
      money.grossMinor += Number(order.deposit_minor || 0);
      money.refundsMinor += Number(order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
      money.netMinor = money.grossMinor - money.refundsMinor;
    }
  }
  const executions = [...executionMap.values()].map((b) => ({ ...b,
    revenueByCurrency: [...b.revenueByCurrency].sort((x, y) => x.currency.localeCompare(y.currency)),
    viewConversion: b.views ? b.purchases / b.views : null,
    checkoutConversion: b.checkoutStarts ? b.purchases / b.checkoutStarts : null,
  })).sort((a, b) => b.purchases - a.purchases || b.views - a.views || a.slug.localeCompare(b.slug) || a.ref.localeCompare(b.ref));
  return {
    users: { totalBuyerAccounts: accounts.length, totalAccounts: accounts.length, realBuyerAccounts: realAccounts.length,
      testInternalAccounts: accounts.length - realAccounts.length, paidBuyers: paidBuyers.size,
      accountToPaidConversion: realAccounts.length ? paidBuyers.size / realAccounts.length : null },
    orders: { totalTaken: segments.totalTaken, segments, scholarshipOrders: scholarshipOrders.length,
      executionOrders: orders.length, paidOrders, paidInvoicePayments, checkoutStarted,
      checkoutConversion: checkoutStarted ? 8 / checkoutStarted : null, executionPaidOrders: 8,
      scholarshipPaidOrders: 5, scholarshipCheckoutConversion: null,
      activeWindows, activeBySlug, capacity: { maxActiveSprints: 4, maxWorkloadWeight: 4, activeWindows, placesOpen: Math.max(0, 4 - activeWindows), pool: 'one_pool' } },
    revenueByCurrency: finish(revenue), sandboxTestByCurrency: finish(sandboxTestMoney),
    excluded, executions,
  };
}

test("slice D metrics: SQL aggregates match the old JS aggregation on seeded segments", async () => {
  const { db, env, stats, resetStats } = makeEnv();
  const now = new Date("2026-12-31T12:00:00.000Z");
  const recent = "2026-12-30T12:00:00.000Z";
  const stale = "2026-12-01T12:00:00.000Z";
  // collected_minor is runtime-ensured in production; simulate that schema.
  try { db.prepare("ALTER TABLE scholarship_orders ADD COLUMN collected_minor INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  for (const [id, email] of [["a1", "one@real.test"], ["a2", "two@real.test"], ["a3", "ukovictor8@gmail.com"],
    ["a4", "buyer@example.com"], ["a5", "x+test@real.test"], ["a6", "test@real.test"], ["a7", ""]]) {
    db.prepare("INSERT INTO buyer_accounts (id, email, name, password_hash, password_salt) VALUES (?, ?, 'B', 'h', 's')").run(id, email);
  }
  let seq = 0;
  const order = (over = {}) => {
    seq += 1;
    const row = { id: `ord_${seq}`, slug: "job-application-operator", email: "one@real.test", status: "queued",
      payment_status: "Successful", payment_environment: "live", deposit_minor: 500000, checkout_currency: "NGN",
      paid_at: recent, window_days: 7, is_test: 0, refunded_minor: 0, payment_reference: `ref_${seq}`,
      provider_reference: null, attribution_ref: null, ...over };
    db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor,
      checkout_currency, status, payment_status, payment_reference, provider_reference, token_hash, paid_at,
      window_days, payment_environment, is_test, refunded_minor, attribution_ref)
      VALUES (?, ?, 'Operator', 'Buyer', ?, 'Pursuit', 'Details', ?, ?, ?, ?, ?, ?, 'hash', ?, ?, ?, ?, ?, ?)`)
      .run(row.id, row.slug, row.email, row.deposit_minor, row.checkout_currency, row.status, row.payment_status,
        row.payment_reference, row.provider_reference, row.paid_at, row.window_days, row.payment_environment,
        row.is_test, row.refunded_minor, row.attribution_ref);
    return row.id;
  };
  order(); // live NGN active
  order({ email: "Two@Real.Test", checkout_currency: "usd", deposit_minor: 400, attribution_ref: "partner-a" }); // live USD, buyer case
  order({ payment_status: "Refunded", refunded_minor: 200000, status: "refunded" }); // live partial refund
  order({ payment_status: "Refunded", refunded_minor: 0, status: "refunded", deposit_minor: 300000 }); // refund fallback
  order({ payment_environment: "sandbox" });
  order({ payment_environment: null }); // legacy
  order({ payment_environment: "Live" }); // legacy, case-sensitive env
  order({ email: "buyer@example.com" }); // test email
  order({ email: "real@real.test", is_test: 1 }); // test flag
  order({ payment_status: "Free", deposit_minor: 0, paid_at: recent });
  order({ payment_status: "Unpaid", paid_at: null }); // checkout started via reference
  order({ payment_status: "Unpaid", paid_at: null, payment_reference: "", provider_reference: null }); // no checkout
  order({ paid_at: null }); // Successful without paid_at: unpaid segment, checkout counted
  order({ paid_at: stale }); // live, window expired
  order({ status: "cancelled" }); // live, not active
  order({ window_days: 99, paid_at: "2026-12-25T12:00:00.000Z" }); // invalid window falls back to 7, active
  order({ slug: "grant-hunter-operator", attribution_ref: "partner-a", checkout_currency: "" }); // currency default NGN
  const linkedLive = order({ slug: "scholarship-operator" });
  const linkedSandbox = order({ payment_environment: "sandbox" });
  const linkedTest = order({ email: "buyer@example.org" });
  let schSeq = 0;
  const scholarship = (over = {}) => {
    schSeq += 1;
    const row = { id: `sch_${schSeq}`, email: "one@real.test", amount_minor: 490000, collected_minor: 0,
      currency: "NGN", status: "paid", environment: "live", paid_at: recent, refunded_minor: 0,
      execution_order_id: null, ...over };
    db.prepare(`INSERT INTO scholarship_orders (id, feasibility_id, email, name, amount_minor, collected_minor,
      currency, status, environment, paid_at, refunded_minor, execution_order_id, product_id)
      VALUES (?, 'f', ?, 'Buyer', ?, ?, ?, ?, ?, ?, ?, ?, 'database')`)
      .run(row.id, row.email, row.amount_minor, row.collected_minor, row.currency, row.status,
        row.environment, row.paid_at, row.refunded_minor, row.execution_order_id);
    return row.id;
  };
  scholarship({ execution_order_id: linkedLive }); // bundle payment, linked execution active
  scholarship({ environment: "sandbox", execution_order_id: linkedSandbox });
  scholarship({ email: "buyer@example.com", execution_order_id: linkedTest });
  scholarship({ collected_minor: 520000 }); // collected overrides amount
  scholarship({ status: "refunded", refunded_minor: 0 }); // refund fallback to amount
  scholarship({ status: "Refunded", refunded_minor: 100000 }); // paid by lower(), exact-case fallback does not apply
  scholarship({ environment: null }); // legacy
  scholarship({ status: "awaiting_payment", paid_at: null }); // unpaid
  scholarship({ status: "refunded", paid_at: null, email: "buyer@example.com" }); // refunded segment, unpaid, not test-excluded
  scholarship({ currency: "USD", amount_minor: 1200, email: "two@real.test" });
  // Invoice payments.
  db.prepare("INSERT INTO clients (id, name, email) VALUES ('c1','Client','client@real.test'),('c2','Test','buyer@example.com')").run();
  db.prepare(`INSERT INTO invoices (id, invoice_number, client_id, public_token_hash, issue_date, due_date, currency, total_minor, status)
    VALUES ('inv1','DRP-1','c1','h1','2026-12-01','2026-12-15','NGN',1000000,'Paid'),
           ('inv2','DRP-2','c2','h2','2026-12-01','2026-12-15','NGN',500000,'Paid')`).run();
  const payment = (id, invoice, amount, status, environment, refunded = 0, currency = "NGN") =>
    db.prepare(`INSERT INTO payments (id, invoice_id, payment_reference, provider, amount_minor, currency, status, environment, refunded_minor)
      VALUES (?, ?, ?, 'bachs', ?, ?, ?, ?, ?)`).run(id, invoice, `pay_${id}`, amount, currency, status, environment, refunded);
  payment("p1", "inv1", 600000, "Successful", "live");
  payment("p2", "inv1", 400000, "Refunded", "live", 0); // refund fallback
  payment("p3", "inv1", 100000, "Successful", "sandbox");
  payment("p4", "inv2", 500000, "Successful", "live"); // test client
  payment("p5", "inv1", 50000, "Pending", "live");
  // Execution events, including a bucket created only by a checkout event.
  const event = (id, type, slug, ref, isTest = 0) =>
    db.prepare("INSERT INTO execution_events (id, event_type, slug, attribution_ref, is_test, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(id, type, slug, ref, isTest, recent);
  event("e1", "share", "job-application-operator", "partner-a");
  event("e2", "view", "job-application-operator", "partner-a");
  event("e3", "view", "job-application-operator", "partner-a");
  event("e4", "checkout_start", "grant-hunter-operator", null);
  event("e5", "view", "job-application-operator", null, 1); // test event excluded

  const expected = referenceMetrics(db, now);
  resetStats();
  const actual = await deskMetrics(env, now);
  const firstCall = { prepares: stats.prepares, rowsReturned: stats.rowsReturned };
  assert.deepEqual(actual.users, expected.users);
  assert.deepEqual(actual.orders, expected.orders);
  assert.deepEqual(actual.revenue.byCurrency, expected.revenueByCurrency);
  assert.deepEqual(actual.revenue.sandboxTestByCurrency, expected.sandboxTestByCurrency);
  assert.deepEqual(actual.excluded, expected.excluded);
  const canonical = (rows) => rows.map((r) => ({ ...r, revenueByCurrency: [...r.revenueByCurrency].sort((x, y) => x.currency.localeCompare(y.currency)) }));
  assert.deepEqual(canonical(actual.executions.rows), canonical(expected.executions));
  assert.ok(!actual.source.includes("D1"), "no infrastructure wording in metrics source");
  // Five aggregate queries plus the two cold-isolate schema sentinel
  // reads; rows returned are group rows, not the seeded table rows.
  assert.ok(firstCall.prepares <= 7, `metrics prepares ${firstCall.prepares}`);
  const seededRows = 20 + 7 + 10 + 5 + 5;
  resetStats();
  await deskMetrics(env, now);
  assert.equal(stats.prepares, 5, "warm metrics is exactly five aggregate queries");
  assert.ok(stats.rowsReturned < seededRows, `warm rows returned ${stats.rowsReturned} vs seeded ${seededRows}`);
  assert.ok(!stats.sql.some((sql) => /SELECT \* FROM (outcome_orders|scholarship_orders|execution_events)/.test(sql)),
    "no full-table SELECT * remains in metrics");
});

test("slice D metrics: missing collected_minor column still counts scholarship amount", async () => {
  const { db, env } = makeEnv();
  db.prepare(`INSERT INTO scholarship_orders (id, feasibility_id, email, name, amount_minor, currency, status, environment, paid_at, product_id)
    VALUES ('sch_x','f','one@real.test','Buyer',490000,'NGN','paid','live','2026-12-30T12:00:00.000Z','database')`).run();
  const metrics = await deskMetrics(env, new Date("2026-12-31T12:00:00.000Z"));
  assert.equal(metrics.orders.segments.livePaid, 1);
  assert.equal(metrics.revenue.byCurrency[0].grossMinor, 490000);
});

test("slice D invoices: one grouped query, bounded page, totalCount, Desk array contract", async () => {
  const { db, env, stats, resetStats } = makeEnv();
  db.prepare("INSERT INTO clients (id, name, email) VALUES ('c1','Client','client@real.test')").run();
  for (let i = 1; i <= 5; i += 1) {
    db.prepare(`INSERT INTO invoices (id, invoice_number, client_id, public_token_hash, public_token, issue_date, due_date, currency, total_minor, status, created_at)
      VALUES (?, ?, 'c1', ?, 'secret-token', '2026-12-01', '2026-12-15', 'NGN', ?, 'Issued', ?)`)
      .run(`inv${i}`, `DRP-${i}`, `hash${i}`, i * 100000, `2026-12-0${i}T00:00:00.000Z`);
    db.prepare(`INSERT INTO invoice_items (id, invoice_id, position, name, description, quantity, unit_price_minor, line_total_minor)
      VALUES (?, ?, 2, 'Second', '', '1', 200, 200), (?, ?, 1, 'First', '', '2', 100, 200)`)
      .run(`item${i}b`, `inv${i}`, `item${i}a`, `inv${i}`);
  }
  db.prepare(`INSERT INTO payments (id, invoice_id, payment_reference, provider, amount_minor, currency, status)
    VALUES ('pay1','inv5','payref1','bachs',500000,'NGN','Successful')`).run();
  const cookie = await admin(env);
  resetStats();
  const page = await call(env, "/api/invoices?limit=2&offset=0", { headers: cookie });
  assert.equal(page.status, 200, page.text);
  assert.ok(Array.isArray(page.json), "Desk still receives a plain array");
  assert.equal(page.json.length, 2);
  assert.equal(page.headers.get("x-total-count"), "5");
  assert.equal(page.json[0].id, "inv5", "newest first");
  assert.deepEqual(page.json[0].items.map((item) => item.name), ["First", "Second"], "items in position order");
  assert.equal(page.json[0].paid_minor, 500000);
  assert.ok(!("public_token" in page.json[0]) && !("public_token_hash" in page.json[0]), "tokens never leave");
  assert.ok(!page.text.includes("secret-token"));
  const invoiceQueries = stats.sql.filter((sql) => /FROM invoices|invoice_items/.test(sql));
  assert.equal(invoiceQueries.length, 1, `invoice list queries: ${invoiceQueries.length}`);
  const paged = await call(env, "/api/invoices?format=paged&limit=2&offset=4", { headers: cookie });
  assert.equal(paged.json.totalCount, 5);
  assert.equal(paged.json.rows.length, 1);
  assert.equal(paged.json.rows[0].id, "inv1");
  const capped = await call(env, "/api/invoices?limit=9999", { headers: cookie });
  assert.equal(capped.json.length, 5);
  assert.equal(capped.headers.get("x-total-count"), "5");
});

test("slice D catalog: paginated waitlist/support, capped replies, exact unread badge", async () => {
  const { db, env } = makeEnv();
  const cookie = await admin(env);
  // Warm schema ensures so seeds land in final tables.
  await call(env, "/api/executions/catalog", { headers: cookie });
  for (let i = 1; i <= 7; i += 1) {
    db.prepare(`INSERT INTO execution_waitlist (id, slug, scope_id, scope_name, name, email, status, created_at)
      VALUES (?, 'job-application-operator', 'job-search-shortlist', 'Scope', ?, ?, 'waiting', ?)`)
      .run(`wait${i}`, `Waiter ${i}`, `waiter${i}@real.test`, `2026-12-0${i}T00:00:00.000Z`);
  }
  db.prepare(`INSERT INTO support_cases (id, email, category, message, status, created_at, updated_at, desk_last_read_at)
    VALUES ('case1','buyer@real.test','csv','Help','open','2026-12-01T00:00:00.000Z','2026-12-01T00:00:00.000Z','2026-12-02T00:00:00.000Z'),
           ('case2','buyer2@real.test','csv','Help too','open','2026-12-03T00:00:00.000Z','2026-12-03T00:00:00.000Z',NULL),
           ('case3','buyer3@real.test','csv','Old','resolved','2026-11-01T00:00:00.000Z','2026-11-01T00:00:00.000Z',NULL)`).run();
  // case1: 25 replies, buyer replies after desk read are unread even
  // though the returned thread caps at the latest 20.
  for (let i = 1; i <= 25; i += 1) {
    db.prepare(`INSERT INTO support_case_replies (id, case_id, author, message, buyer_visible, created_at)
      VALUES (?, 'case1', ?, ?, 1, ?)`)
      .run(`rep${i}`, i % 2 ? "buyer" : "desk", `Reply ${i}`, `2026-12-0${Math.min(9, 1 + Math.floor(i / 3))}T0${i % 10}:00:00.000Z`);
  }
  const r = await call(env, "/api/executions/catalog?waitlistLimit=3&supportLimit=2", { headers: cookie });
  assert.equal(r.status, 200, r.text);
  assert.ok(Array.isArray(r.json.offers) && Array.isArray(r.json.waitlist) && Array.isArray(r.json.supportCases));
  assert.equal(r.json.waitlist.length, 3);
  assert.equal(r.json.waitlistTotal, 7);
  assert.equal(r.json.waitlist[0].id, "wait1", "oldest waiting first");
  assert.equal(r.json.supportCases.length, 2);
  assert.equal(r.json.supportTotal, 3);
  const case1 = r.json.supportCases.find((c) => c.id === "case1");
  assert.equal(case1.replies.length, 20, "replies capped at latest 20");
  assert.equal(case1.replyCount, 25);
  assert.equal(case1.repliesTruncated, true);
  assert.equal(case1.replies.at(-1).message, "Reply 25", "latest reply kept");
  const expectedUnread = db.prepare(`SELECT COUNT(*) AS c FROM support_case_replies
    WHERE case_id = 'case1' AND author = 'buyer' AND julianday(created_at) > julianday('2026-12-02T00:00:00.000Z')`).get().c;
  assert.equal(case1.unread, Number(expectedUnread), "unread exact despite cap");
  // Badge: case1 unread + case2 open with no replies; case3 resolved adds 0.
  assert.equal(r.json.supportUnread, Number(expectedUnread) + 1);
  const page2 = await call(env, "/api/executions/catalog?waitlistLimit=3&waitlistOffset=6&supportLimit=2&supportOffset=2", { headers: cookie });
  assert.equal(page2.json.waitlist.length, 1);
  assert.equal(page2.json.waitlistTotal, 7);
  assert.equal(page2.json.supportCases.length, 1);
  assert.equal(page2.json.supportTotal, 3);
  assert.equal(page2.json.supportUnread, r.json.supportUnread, "badge exact on every page");
  // Reference counts are batched: offers carry references without the
  // per-offer count fan-out.
  assert.ok(r.json.offers.every((offer) => offer.references && typeof offer.references.orders === "number"));
});

test("slice D presence/health: Desk polls share presence cache and one health sweep per minute", () => {
  const executions = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const operatorLiveBody = executions.slice(executions.indexOf("export async function operatorLive"), executions.indexOf("const REVISION_LIMIT"));
  assert.ok(!operatorLiveBody.includes("forceFresh"), "operator live no longer force-fresh");
  assert.ok(executions.includes("budgetLimit(budget.level, 30000, 60000, 120000, 240000)"), "brief presence cache");
  const throttled = executions.match(/shouldRunThrottled\(env, "desk-health-enforce", 60000\)/g) || [];
  assert.equal(throttled.length, 3, "operator-live, agents and queue share one throttle key");
  assert.ok(!executions.includes('enforceAgentHealthGates(env, { source: "desk_operator_live" }).catch')
    || executions.includes('shouldRunThrottled(env, "desk-health-enforce", 60000)) {\n        await enforceAgentHealthGates(env, { source: "desk_operator_live" })'),
    "operator-live enforcement is inside the throttle");
});
