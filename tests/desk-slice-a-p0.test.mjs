// Slice A Desk/operator/agent P0 regressions. Every route here goes
// through worker/index.js dispatch, never handleExecutions directly:
// the delivery/refund/admission handlers existed but index 404ed them.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((name) => name.endsWith(".sql")).sort();
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const info = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(info.changes) } }; }
  }
  const env = {
    DB: { prepare: (sql) => new Statement(sql),
      batch: async (statements) => { const out = []; for (const s of statements) out.push(await s.run()); return out; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery",
    SESSION_SECRET: "test-session-secret", BACHS_API_KEY: "sk_test_slice_a",
    FRONTEND_ORIGIN: "https://desk.dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  };
  return { env, db };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const response = await worker.fetch(new Request(`https://worker.test${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* plain text */ }
  return { status: response.status, headers: response.headers, json, text };
}
async function adminCookie(env) {
  const login = await call(env, "/api/auth/login", { method: "POST",
    body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(login.status, 200, login.text);
  return login.headers.get("set-cookie").split(";")[0];
}
const ping = (env, token) => call(env, "/mcp", { method: "POST",
  headers: { Authorization: `Bearer ${token}` },
  body: { jsonrpc: "2.0", id: 1, method: "ping" } });

test("index dispatch reaches delivery, refunds and admission codes", async () => {
  const { env } = makeEnv();
  // Unauthenticated: handler 403, never the index 404 fallthrough.
  for (const [path, method, body] of [
    ["/api/desk/delivery", "GET", undefined],
    ["/api/desk/refunds", "GET", undefined],
    ["/api/desk/refunds/assess", "POST", { orderId: "missing" }],
    ["/api/desk/refunds/initiate", "POST", { orderId: "missing" }],
    ["/api/desk/admission-codes", "POST", { maxUses: 1 }],
    ["/api/desk/admission-codes/revoke", "POST", { id: "missing" }],
    ["/api/desk/delivery/measurement", "POST", { orderId: "missing" }],
  ]) {
    const denied = await call(env, path, { method, body });
    assert.equal(denied.status, 403, `${method} ${path}: ${denied.text}`);
    assert.ok(!denied.text.includes("API route not found"), path);
  }
  const cookie = await adminCookie(env);
  const delivery = await call(env, "/api/desk/delivery", { headers: { Cookie: cookie } });
  assert.equal(delivery.status, 200, delivery.text);
  assert.equal(delivery.json.ok, true);
  assert.ok(delivery.json.refunds, "delivery payload carries the refund queue");
  const refunds = await call(env, "/api/desk/refunds", { headers: { Cookie: cookie } });
  assert.equal(refunds.status, 200, refunds.text);
  assert.ok(Array.isArray(refunds.json.queue));
  const unconfirmed = await call(env, "/api/desk/refunds/initiate", { method: "POST",
    headers: { Cookie: cookie }, body: { orderId: "missing" } });
  assert.equal(unconfirmed.status, 400, unconfirmed.text);
  assert.match(unconfirmed.json.error, /Nothing was sent to Bachs/);
  const assessed = await call(env, "/api/desk/refunds/assess", { method: "POST",
    headers: { Cookie: cookie }, body: { orderId: "missing" } });
  assert.notEqual(assessed.json?.error, "API route not found");
  const issued = await call(env, "/api/desk/admission-codes", { method: "POST",
    headers: { Cookie: cookie }, body: { maxUses: 1, expiresDays: 7, note: "slice a" } });
  assert.equal(issued.status, 201, issued.text);
  assert.match(issued.json.code, /^DRP-/);
  const revoked = await call(env, "/api/desk/admission-codes/revoke", { method: "POST",
    headers: { Cookie: cookie }, body: { id: issued.json.id } });
  assert.equal(revoked.status, 200, revoked.text);
  assert.equal(revoked.json.revoked, true);
  const measurement = await call(env, "/api/desk/delivery/measurement", { method: "POST",
    headers: { Cookie: cookie }, body: { orderId: "missing" } });
  assert.equal(measurement.status, 404, measurement.text);
  assert.equal(measurement.json.error, "Order not found.");
});

test("generating keys for an existing name 409s and keeps the live credential", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  const issue = (body) => call(env, "/api/agents/credentials", { method: "POST", headers: { Cookie: cookie }, body });
  const first = await issue({ name: "Jacky", role: "worker", operator_scope: "all" });
  assert.equal(first.status, 200, first.text);
  const hashBefore = db.prepare("SELECT token_hash FROM agent_credentials WHERE agent_id = ?")
    .get(first.json.agent_id).token_hash;
  const clash = await issue({ name: "jacky", role: "worker", operator_scope: "all" });
  assert.equal(clash.status, 409, clash.text);
  assert.equal(clash.json.code, "agent_name_exists");
  assert.equal(clash.json.agent_id, first.json.agent_id);
  assert.match(clash.json.error, /Jacky/);
  assert.match(clash.json.error, /Nothing was changed/);
  assert.equal(clash.json.token, undefined);
  assert.equal(db.prepare("SELECT token_hash FROM agent_credentials WHERE agent_id = ?")
    .get(first.json.agent_id).token_hash, hashBefore, "live credential untouched");
  assert.equal((await ping(env, first.json.token)).status, 200, "old credential still authenticates");
  // Deliberate rotate by explicit confirmation naming the existing agent.
  const confirmed = await issue({ name: "Jacky", role: "worker", operator_scope: "all", confirm_rotate_existing: true });
  assert.equal(confirmed.status, 200, confirmed.text);
  assert.equal(confirmed.json.agent_id, first.json.agent_id);
  assert.equal(confirmed.json.reused_existing_agent, true);
  assert.notEqual(confirmed.json.token, first.json.token);
  assert.equal((await ping(env, first.json.token)).status, 401, "rotated epoch is dead");
  assert.equal((await ping(env, confirmed.json.token)).status, 200);
  // Deliberate rotate by explicit agent id keeps working.
  const rotated = await issue({ agent_id: first.json.agent_id, name: "Jacky", role: "worker", operator_scope: "all" });
  assert.equal(rotated.status, 200, rotated.text);
  assert.equal(rotated.json.rotated, true);
  // A genuinely new agent with the same name stays available on request.
  const fresh = await issue({ name: "Jacky", role: "worker", operator_scope: "all", force_new_agent: true });
  assert.equal(fresh.status, 200, fresh.text);
  assert.notEqual(fresh.json.agent_id, first.json.agent_id);
});

test("reconnect rotates the token, returns pending and keeps the health penalty", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  const issued = await call(env, "/api/agents/credentials", { method: "POST",
    headers: { Cookie: cookie }, body: { name: "Beans", role: "worker", operator_scope: "all" } });
  assert.equal(issued.status, 200, issued.text);
  const agentId = issued.json.agent_id;
  const disconnected = await call(env, "/api/agents/disconnect", { method: "POST",
    headers: { Cookie: cookie }, body: { id: agentId, reason: "slice a" } });
  assert.equal(disconnected.status, 200, disconnected.text);
  const penaltyUntil = new Date(Date.now() + 3600000).toISOString();
  db.prepare(`INSERT INTO agent_health_state
      (agent_id, probation_until, probation_reason, suspended_until, suspension_reason, updated_at)
    VALUES (?, ?, 'slice a penalty', ?, 'slice a penalty', CURRENT_TIMESTAMP)
    ON CONFLICT(agent_id) DO UPDATE SET probation_until = excluded.probation_until,
      probation_reason = excluded.probation_reason, suspended_until = excluded.suspended_until,
      suspension_reason = excluded.suspension_reason`)
    .run(agentId, penaltyUntil, penaltyUntil);
  const reconnected = await call(env, "/api/agents/reconnect", { method: "POST",
    headers: { Cookie: cookie }, body: { id: agentId } });
  assert.equal(reconnected.status, 200, reconnected.text);
  assert.equal(reconnected.json.connection_state, "pending_connection");
  assert.equal(reconnected.json.agent.presence, "pending_connection");
  assert.equal(reconnected.json.rotated, true);
  assert.match(reconnected.json.token, /^drp_agent_/);
  assert.notEqual(reconnected.json.token, issued.json.token);
  assert.ok(reconnected.json.pack.includes(reconnected.json.token), "new pack shown once");
  const penalty = db.prepare("SELECT probation_until, suspended_until FROM agent_health_state WHERE agent_id = ?").get(agentId);
  assert.equal(penalty.probation_until, penaltyUntil, "reconnect must not clear the penalty");
  assert.equal(penalty.suspended_until, penaltyUntil);
  const cleared = db.prepare("SELECT COUNT(*) AS n FROM agent_health_events WHERE agent_id = ? AND kind = 'legacy_health_penalty_cleared'").get(agentId);
  assert.equal(cleared.n, 0);
  assert.equal((await ping(env, issued.json.token)).status, 401, "old epoch stays dead after reconnect");
  assert.equal((await ping(env, reconnected.json.token)).status, 200, "new credential authenticates");
});

test("Desk distinguishes refund load failure, scope none, truthful polling", () => {
  const desk = read("src/desk.tsx");
  // Refund queue: load failure is not an empty queue.
  assert.ok(desk.includes("deliveryError"), "delivery error state exists");
  assert.ok(desk.includes("Refund queue unavailable."), "failure copy distinct from empty");
  assert.ok(desk.includes("No refund due."), "true empty state kept");
  assert.ok(!desk.includes("delivery panel stays honest unavailable"), "failure no longer swallowed");
  // Scope editor: empty string is none, distinct from all.
  assert.match(desk, /value === ''/);
  assert.ok(!desk.includes("String(value || 'all')"), "empty scope must not parse as all");
  // Polling copy matches the 120 second threshold and lastPoll is seeded.
  assert.ok(!desk.includes("refreshes every 15 seconds"));
  assert.ok(desk.includes("refreshes about every 2 minutes"));
  assert.match(desk, /let lastPoll = Date\.now\(\)/);
  // Generate clash asks before rotating; reconnect shows the new pack once.
  assert.ok(desk.includes("agent_name_exists"));
  assert.ok(desk.includes("confirm_rotate_existing: true"));
  assert.ok(desk.includes("Rotate keys, allow reconnect"));
  assert.ok(desk.includes("old credential stays dead"));
  for (const copy of ["Refund queue unavailable.", "refreshes about every 2 minutes", "Rotate keys, allow reconnect"])
    assert.ok(!/[—–]/.test(copy), copy);
});
