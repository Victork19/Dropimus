import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { OPERATOR_PRICING, validateInputPack } from "../worker/pricing.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement { constructor(sql, args = []) { this.sql = sql; this.args = args; } bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; } }
  return { db, env: { DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    BACHS_API_KEY: "sk_sandbox_test", BACHS_WEBHOOK_SECRET: "test-webhook-secret",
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

test("approved tiered prices and cumulative caps are canonical", () => {
  const expected = {
    "job-application-operator": [5000, 9000, 15000],
    "airdrop-hunting-operator": [6500, 12000, 20000],
    "scholarship-operator": [7500, 13500, 22500],
    "grant-hunter-operator": [10000, 18000, 30000],
    "client-acquisition-operator": [6500, 12000, 20000],
  };
  for (const [slug, prices] of Object.entries(expected)) {
    assert.deepEqual(OPERATOR_PRICING[slug].windows.map((w) => w.ngn), prices);
    assert.deepEqual(OPERATOR_PRICING[slug].windows.map((w) => w.days), [7, 14, 30]);
  }
  assert.deepEqual(OPERATOR_PRICING["job-application-operator"].windows[0].caps, { researched: 100, screened: 60, prepared: 20 });
  assert.deepEqual(OPERATOR_PRICING["scholarship-operator"].windows[0].caps, { researched: 15, screened: 5, prepared: 3 });
  assert.deepEqual(OPERATOR_PRICING["grant-hunter-operator"].windows[0].caps, { researched: 10, screened: 3, prepared: 2 });
  assert.deepEqual(OPERATOR_PRICING["client-acquisition-operator"].windows[0].caps, { researched: 25, reviewed: 10, initialOutreach: 10, followups: 10 });
  assert.deepEqual(OPERATOR_PRICING["airdrop-hunting-operator"].windows[2].caps, { publicWallets: 1, programmes: 20, monitoringBatches: 90 });
  assert.equal(validateInputPack("airdrop-hunting-operator", { ecosystem_preference: "Base", participation_profile: "Free tasks only daily", region_country: "Nigeria" }).ok, true);
  assert.equal(validateInputPack("airdrop-hunting-operator", { ecosystem_preference: "Base", participation_profile: "seed phrase words here", region_country: "Nigeria" }).ok, false);
});

test("checkout requires input pack and selected window price", async () => {
  const { env, db } = makeEnv();
  const missing = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
    slug: "scholarship-operator", windowDays: 14, name: "Buyer One", email: "buyer@real.test",
    details: "Masters scholarship pursuit with documents ready.", consent: true } });
  assert.equal(missing.status, 400); assert.match(missing.json.error, /unlock research/);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://bachs.test/checkout", checkout_id: "chk_1" });
  try {
    const ok = await call(env, "/api/outcomes/checkout", { method: "POST", body: {
      slug: "scholarship-operator", windowDays: 14, name: "Buyer One", email: "buyer@real.test",
      details: "Masters scholarship pursuit with documents ready.", consent: true,
      inputPack: { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science" } } });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.depositDisplay, "₦13,500");
    assert.equal(ok.json.windowDays, 14);
    const row = db.prepare("SELECT deposit_minor, window_days, input_pack_status, payment_environment FROM outcome_orders WHERE id = ?").get(ok.json.id);
    assert.deepEqual({ ...row }, { deposit_minor: 1350000, window_days: 14, input_pack_status: "complete", payment_environment: "sandbox" });
  } finally { globalThis.fetch = originalFetch; }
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
  const unauth = await call(env, "/api/desk/metrics");
  assert.equal(unauth.status, 403);
  const r = await call(env, "/api/desk/metrics", { headers: await admin(env) });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.users.totalBuyerAccounts, 2);
  assert.equal(r.json.users.paidBuyers, 2);
  assert.equal(r.json.orders.paidOrders, 2);
  assert.equal(r.json.orders.activeWindows, 1);
  assert.deepEqual(r.json.revenue.byCurrency, [{ currency: "NGN", grossMinor: 1750000, refundsMinor: 400000, netMinor: 1350000, paidOrders: 2, invoicePayments: 0 }]);
  assert.equal(r.json.excluded.sandbox, 1);
  assert.equal(r.json.excluded.legacyUnknownEnvironment, 1);
  assert.match(r.json.source, /live Bachs signed-webhook/);
});

test("legal contact and desk metrics source use current pricing system", () => {
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  assert.match(app, /Career Applications NGN 5,000/);
  assert.match(app, /Client Pipeline NGN 6,500/);
  assert.match(app, /unused time or cap does not roll over/);
  assert.match(app, /contact-card/);
  assert.match(desk, /Total users and generated revenue/);
  assert.match(desk, /Verified live payments only/);
});
