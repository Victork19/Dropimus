import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { CATALOG_STRATEGY, OPERATOR_PRICING, validateInputPack } from "../worker/pricing.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement { constructor(sql, args = []) { this.sql = sql; this.args = args; } bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; } }
  try {
    db.prepare("INSERT OR IGNORE INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-test-capacity', 'agent-test-capacity', 'Capacity Agent', 'worker', 'hash-test-capacity')").run();
    db.prepare("INSERT OR IGNORE INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-test-capacity', 'Capacity Agent', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
    db.prepare("INSERT OR IGNORE INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-test-capacity', 120, 25, 20)").run();
  } catch {}
  return { db, env: { DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    BACHS_API_KEY: "sk_sandbox_test", VALUE_SEQUENCE_HOLDS: '0', BACHS_WEBHOOK_SECRET: "test-webhook-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) } } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, { method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "cf-ipcountry": "NG", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
async function admin(env) {
  const r = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(r.status, 200, r.text); return { Cookie: r.headers.get("set-cookie").split(";")[0] };
}
function order(db, id, email, status, envName, minor, currency = "NGN", slug = "job-application-operator", refunded = 0) {
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, status, payment_status,
     payment_reference, token_hash, paid_at, window_days, input_pack_status, payment_environment, is_test, refunded_minor)
    VALUES (?, ?, 'Operator', 'Buyer', ?, 'Pursuit', 'Details supplied for the pursuit.', ?, ?, 'queued', ?, ?, 'hash', CURRENT_TIMESTAMP, 7, 'complete', ?, ?, ?)`)
    .run(id, slug, email, minor, currency, status, `ref_${id}`, envName, email.includes("example.com") ? 1 : 0, refunded);
}

test("controlled sprint prices, floors and caps are canonical, legacy preserved", () => {
  const sprints = {
    "job-application-operator": ["job-sprint-3d", { researched: 60, screened: 25, prepared: 10, submitted: 20 }],
    "scholarship-operator": ["scholarship-sprint-3d", { researched: 30, screened: 12, prepared: 10, submitted: 10 }],
    "grant-hunter-operator": ["grant-sprint-3d", { researched: 20, screened: 8, prepared: 2, submitted: 2 }],
    "client-acquisition-operator": ["client-sprint-3d", { researched: 60, qualified: 25, prepared: 20, submitted: 20 }],
    "airdrop-hunting-operator": ["airdrop-sprint-3d", { researched: 25, eligibilityChecked: 15, prepared: 5, monitoringBatches: 9, submitted: 5 }],
  };
  for (const [slug, [id, caps]] of Object.entries(sprints)) {
    const scope = CATALOG_STRATEGY[slug].scopes.find((x) => x.id === id);
    assert.equal(scope.pilot, true); assert.equal(scope.purchasable, !["scholarship-operator","grant-hunter-operator","airdrop-hunting-operator"].includes(slug)); assert.equal(scope.renewable, !["scholarship-operator","grant-hunter-operator","airdrop-hunting-operator"].includes(slug));
    assert.equal(scope.ngn, 5000); assert.equal(scope.days, 3);
    assert.deepEqual(scope.caps, caps); assert.equal(scope.floors.submitted, 0);
    assert.equal(CATALOG_STRATEGY[slug].scopes.filter((x) => x.purchasable).length, slug === "scholarship-operator" ? 1 : ["grant-hunter-operator","airdrop-hunting-operator"].includes(slug) ? 0 : 1, slug);
  }
  // Ladder scopes retained for existing snapshots, not sold in validation.
  assert.equal(CATALOG_STRATEGY["grant-hunter-operator"].scopes.find((x) => x.id === "grant-discovery").ngn, 15000);
  assert.equal(CATALOG_STRATEGY["airdrop-hunting-operator"].scopes.find((x) => x.id === "airdrop-monitoring-7").ngn, 6500);
  assert.deepEqual(OPERATOR_PRICING["job-application-operator"].windows[0].caps, sprints["job-application-operator"][1], "purchasable scope windows");
  assert.equal(validateInputPack("airdrop-hunting-operator", { ecosystem_preference: "Base", participation_profile: "Free tasks only daily", region_country: "Nigeria" }).ok, true);
  assert.equal(validateInputPack("airdrop-hunting-operator", { ecosystem_preference: "Base", participation_profile: "seed phrase words here", region_country: "Nigeria" }).ok, false);
});

test("checkout blocks removed scholarship sprint and prices bundle scope", async () => {
  const { env, db } = makeEnv();
  const missing = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
    slug: "scholarship-operator", scopeId: "scholarship-sprint-3d", name: "Buyer One", email: "buyer@real.test",
    details: "Masters scholarship pursuit with documents ready.", consent: true } });
  assert.equal(missing.status, 409, missing.text); assert.equal(missing.json.code, "scope_removed"); assert.match(missing.json.error, /standalone Scholarship Preparation Sprint is closed/);
  const missingBundlePack = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
    slug: "scholarship-operator", scopeId: "scholarship-full-access-applications", name: "Buyer One", email: "buyer@real.test",
    details: "Masters scholarship pursuit with documents ready.", consent: true } });
  assert.equal(missingBundlePack.status, 409, missingBundlePack.text); assert.match(missingBundlePack.json.error, /direct payment first/);
  const ladder = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
    slug: "scholarship-operator", scopeId: "scholarship-multiple-applications", name: "Buyer One", email: "buyer@real.test",
    details: "Masters scholarship pursuit with documents ready.", consent: true,
    inputPack: { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none" } } });
  assert.equal(ladder.status, 400, ladder.text); assert.match(ladder.json.error, /purchasable/);
  const bundle = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
    slug: "scholarship-operator", scopeId: "scholarship-full-access-applications", name: "Buyer One", email: "buyer@real.test",
    details: "Masters scholarship pursuit with documents ready.", consent: true,
    inputPack: { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none" } } });
  assert.equal(bundle.status, 409, bundle.text);
  assert.equal(bundle.json.scopeId, "scholarship-full-access-applications");
  assert.equal(bundle.json.purchasePath, "/scholarships");
  assert.match(bundle.json.error, /direct payment first/);
  assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders WHERE email = 'buyer@real.test'").get().c, 0, "no duplicate bundle order through sprint checkout");
  const noScope = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
    slug: "scholarship-operator", name: "Buyer One", email: "buyer@real.test",
    details: "Masters scholarship pursuit with documents ready.", consent: true,
    inputPack: { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none" } } });
  assert.equal(noScope.status, 409, noScope.text); assert.equal(noScope.json.purchasePath, "/scholarships");
  assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders WHERE email = 'buyer@real.test'").get().c, 0, "no-scope scholarship generic checkout creates no order");
});
test("desk metrics exclude sandbox test unpaid free and legacy, refunds net by currency", async () => {
  const { env, db } = makeEnv();
  db.prepare("INSERT INTO buyer_accounts (id, email, name, password_hash, password_salt) VALUES ('b1','one@real.test','One','h','s'),('b2','two@real.test','Two','h','s'),('b3','buyer@example.com','Test','h','s')").run();
  order(db, "drp_live000000001", "one@real.test", "Successful", "live", 750000);
  order(db, "drp_live000000002", "two@real.test", "Refunded", "live", 1000000, "NGN", "grant-hunter-operator", 400000);
  order(db, "drp_sandbox000001", "one@real.test", "Successful", "sandbox", 500000);
  order(db, "drp_legacy0000001", "one@real.test", "Successful", null, 500000);
  order(db, "drp_unpaid0000001", "two@real.test", "Pending", "live", 500000);
  order(db, "drp_free000000001", "two@real.test", "Free", "live", 0);
  order(db, "drp_test000000001", "buyer@example.com", "Successful", "live", 500000);
  db.prepare("INSERT INTO scholarship_orders (id, feasibility_id, email, name, amount_minor, currency, status, environment, paid_at, product_id) VALUES ('sch_live_db','f1','one@real.test','One',490000,'NGN','paid','live',CURRENT_TIMESTAMP,'database'),('sch_sandbox_db','f2','buyer@example.com','Test',490000,'NGN','paid','sandbox',CURRENT_TIMESTAMP,'database')").run();
  const unauth = await call(env, "/api/desk/metrics");
  assert.equal(unauth.status, 403);
  const r = await call(env, "/api/desk/metrics", { headers: await admin(env) });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.users.totalBuyerAccounts, 3);
  assert.equal(r.json.users.realBuyerAccounts, 2);
  assert.equal(r.json.users.testInternalAccounts, 1);
  assert.equal(r.json.orders.segments.sandboxPaid, 1);
  assert.equal(r.json.orders.segments.testPaid, 2);
  assert.equal(r.json.users.paidBuyers, 2);
  assert.equal(r.json.orders.paidOrders, 3);
  assert.equal(r.json.orders.activeWindows, 1);
  assert.deepEqual(r.json.revenue.byCurrency, [{ currency: "NGN", grossMinor: 2240000, refundsMinor: 400000, netMinor: 1840000, paidOrders: 3, invoicePayments: 0 }]);
  assert.equal(r.json.orders.totalTaken, 9);
  assert.ok(r.json.revenue.sandboxTestByCurrency[0].grossMinor >= 990000);
  assert.equal(r.json.excluded.sandbox, 1);
  assert.equal(r.json.excluded.legacyUnknownEnvironment, 1);
  assert.match(r.json.source, /live Bachs signed-webhook/);
});

test("legal contact and desk metrics source use current pricing system", () => {
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  assert.match(app, /each one 3-day sprint for ₦5,000/); assert.match(app, /Full Access \+ Preparation Workflows for ₦14,900 in Nigeria or USD 12\.00 outside Nigeria/); assert.match(app, /Database only is available for ₦4,900 in Nigeria or USD 4\.00 outside Nigeria/); assert.match(app, /standalone Scholarship Preparation Sprint is closed to new purchases and renewals/);
  assert.match(app, /at most 4 active executions/);
  assert.match(app, /unused time does not roll over/); assert.doesNotMatch(app, /Job 10 researched|Client 15 researched|submitted cap 20/);
  assert.match(app, /contact-card/);
  assert.match(desk, /Total users, orders taken and revenue/);
  assert.match(desk, /Revenue is verified live payments only/);
});

test("desk metrics text is contained inside its own grid column", () => {
  const css = readFileSync(new URL("../src/v118.css", import.meta.url), "utf8");
  assert.match(css, /\.desk-overview \.metrics-grid\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important\}/);
  assert.match(css, /\.desk-overview \.metrics-grid>\*,\s*\.desk-overview \.metrics-revenue>\*\{[^}]*min-width:0!important[^}]*max-width:100%!important[^}]*overflow:hidden!important/s);
  assert.match(css, /\.desk-overview \.metrics-grid small,[\s\S]*?white-space:normal!important;overflow-wrap:break-word!important/);
  assert.match(css, /grid-template-columns:repeat\(auto-fit,minmax\(min\(220px,100%\),1fr\)\)!important/);
});
