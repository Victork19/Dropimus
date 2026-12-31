import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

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
const grantPack = { applicant_type: "Registered business", funding_purpose: "Equipment for studio", sector: "Media", operating_country: "Nigeria" };
const jobPack = { target_role: "Remote support", target_location: "Remote", experience_context: "Three years support" };

test("grant preparation is quote only at checkout, sprint purchasable", async () => {
  const { env } = makeEnv();
  const quote = await call(env, "/api/outcomes/checkout", { method: "POST", body: { slug: "grant-hunter-operator", scopeId: "grant-application-preparation", name: "Buyer One", email: "buyer@real.test", details: "Grant preparation for studio equipment.", consent: true, inputPack: grantPack } });
  assert.equal(quote.status, 409, quote.text);
  assert.equal(quote.json.quoteOnly, true);
});

test("waitlist dedupes, quote reason honest, Desk status moves", async () => {
  const { env, db } = makeEnv();
  const body = { slug: "grant-hunter-operator", scopeId: "complex-grant-proposal", name: "Buyer One", email: "buyer@real.test" };
  const first = await call(env, "/api/executions/waitlist", { method: "POST", body });
  const second = await call(env, "/api/executions/waitlist", { method: "POST", body });
  assert.equal(first.status, 200, first.text);
  assert.equal(first.json.reason, "custom_quote");
  assert.match(first.json.next, /No payment was taken/);
  assert.equal(second.json.id, first.json.id);
  assert.equal(db.prepare("SELECT count(*) AS c FROM execution_waitlist").get().c, 1);
  const login = await call(env, "/api/auth/login", { method: "POST", headers: { Origin: "https://desk.dropimus.com" }, body: { email: "admin@example.com", password: "correct-horse-battery" } });
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const moved = await call(env, "/api/outcomes/catalog", { method: "POST", headers: { Origin: "https://desk.dropimus.com", Cookie: cookie, "x-dropimus-desk": "1" }, body: { action: "waitlist_status", id: first.json.id, status: "contacted" } });
  assert.equal(moved.status, 200, moved.text);
  assert.equal(db.prepare("SELECT status FROM execution_waitlist WHERE id = ?").get(first.json.id).status, "contacted");
});

test("access mode validated, clock waits for payment plus complete brief", async () => {
  const { env, db } = makeEnv();
  const bad = await call(env, "/api/outcomes/checkout", { method: "POST", body: { slug: "job-application-operator", scopeId: "job-sprint-3d", name: "Buyer One", email: "buyer@real.test", details: "Remote support roles.", consent: true, inputPack: { ...jobPack, access_mode: "share_password" } } });
  assert.equal(bad.status, 400, bad.text);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/clock", checkout_id: "chk_clock" });
  try {
    const ok = await call(env, "/api/outcomes/checkout", { method: "POST", body: { slug: "job-application-operator", scopeId: "job-sprint-3d", name: "Buyer One", email: "buyer@real.test", details: "Remote support roles.", consent: true, inputPack: { ...jobPack, access_mode: "customer_account" } } });
    assert.equal(ok.status, 200, ok.text);
    const row = db.prepare("SELECT scope_id, access_mode, execution_started_at, due_at FROM outcome_orders WHERE id = ?").get(ok.json.id);
    assert.equal(row.scope_id, "job-sprint-3d");
    assert.equal(row.access_mode, "customer_account");
    assert.equal(row.execution_started_at, null, "unpaid clock must not start");
    assert.equal(row.due_at, null);
  } finally { globalThis.fetch = originalFetch; }
});

test("sticky overview controls are one opaque glass wrapper below app bar", () => {
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v87.css", import.meta.url), "utf8");
  assert.match(ui, /cmd-overview-controls/);
  assert.match(css, /\.cmd-overview-controls\{[^}]*position:sticky;[^}]*top:68px;[^}]*background:#FFFFFF;/s);
  assert.match(css, /backdrop-filter:blur\(22px\)/);
  assert.match(css, /inset 0 4px 0 #D7E64B,inset 0 -2px 0 #4055E8/);
  assert.match(css, /\.cmd-overview-controls \.cmd-overview-search\{[^}]*position:static!important;/s);
  assert.match(ui, /o\.scopeName/);
});
