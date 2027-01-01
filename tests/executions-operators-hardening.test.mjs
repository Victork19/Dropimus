import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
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
  try {
    db.prepare("INSERT OR IGNORE INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-test-capacity', 'agent-test-capacity', 'Capacity Agent', 'worker', 'hash-test-capacity')").run();
    db.prepare("INSERT OR IGNORE INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-test-capacity', 'Capacity Agent', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
    db.prepare("INSERT OR IGNORE INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-test-capacity', 120, 25, 20)").run();
  } catch {}
  return { db, env: {
    DB: { prepare: (sql) => new Statement(sql), batch: async (items) => Promise.all(items.map((i) => i.run())) },
    ADMIN_EMAIL: "admin@dropimus.test", ADMIN_PASSWORD: "correct-horse-battery",
    SESSION_SECRET: "test-session-secret", BACHS_API_KEY: "sk_sandbox_test", VALUE_SEQUENCE_HOLDS: '0',
    BACHS_WEBHOOK_SECRET: "test-webhook-secret", FRONTEND_ORIGIN: "https://example.test",
    ASSETS: { fetch: async () => new Response("<html><head><title>x</title></head><body>app</body></html>", { headers: { "content-type": "text/html" } }) },
  } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const response = await worker.fetch(new Request(`https://worker.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://example.test", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await response.text(); let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: response.status, headers: response.headers, json, text };
}
async function adminCookie(env) {
  const login = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@dropimus.test", password: "correct-horse-battery" } });
  assert.equal(login.status, 200, login.text);
  return login.headers.get("set-cookie").split(";")[0];
}
const sha256Hex = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
  .map((b) => b.toString(16).padStart(2, "0")).join("");
function seedOperator(db, id, ref, overrides = {}) {
  db.prepare(`INSERT INTO operators (id, name, email, attribution_ref, status, executing_rate_bps, referral_rate_bps,
    agreement_status, approved_capabilities_json, availability_status, capacity_windows)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, overrides.name || id, `${id}@dropimus.test`, ref, overrides.status || "active",
      overrides.executingRateBps ?? 7000, overrides.referralRateBps ?? 1500,
      overrides.agreementStatus || "agreed",
      JSON.stringify(overrides.capabilities || ["job-application-operator"]),
      overrides.availabilityStatus || "available", overrides.capacityWindows ?? 5);
}
function seedOrder(db, id, overrides = {}) {
  const paidAt = overrides.paidAt || new Date(Date.now() - 8 * 86400000).toISOString();
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, status, payment_status,
    payment_environment, deposit_minor, refunded_minor, checkout_currency, token_hash, window_days,
    input_pack_json, input_pack_status, paid_at, attribution_ref, attribution_operator_id,
    acquired_by_operator_id, assigned_to_operator_id, completed_by_operator_id, executing_operator_id,
    executing_rate_bps, referral_rate_bps, allocation_basis)
    VALUES (?, 'job-application-operator', 'Career Applications AI Agent', 'Buyer', ?, 'Buyer pursuit',
      'Execution over a paid period with approval and evidence.', 'proof_ready', 'Successful', 'live',
      10000, ?, 'NGN', 'hash', 7, ?, 'complete', ?, ?, ?, ?, ?, ?, ?, 7000, 1500,
      'gross_before_costs_fees_refunds_deductions')`)
    .run(id, overrides.email || `${id}@dropimus.test`, overrides.refundedMinor ?? 2000,
      JSON.stringify({ target_role: "Remote support", target_location: "Remote", experience_context: "Three years support" }),
      paidAt, overrides.ref || null, overrides.acquiredBy || null, overrides.acquiredBy || null,
      overrides.assignedTo || null, overrides.completedBy || null, overrides.completedBy || null);
}

test("operator earnings matrix uses gross before refunds and acquired/completed independently", async () => {
  const { env, db } = makeEnv();
  seedOperator(db, "op_his", "his-ref");
  seedOrder(db, "drp_hishis001", { ref: "his-ref", acquiredBy: "op_his", assignedTo: "op_his", completedBy: "op_his" });
  seedOrder(db, "drp_hisyours01", { ref: "his-ref", acquiredBy: "op_his", assignedTo: null, completedBy: null });
  seedOrder(db, "drp_yourshis01", { acquiredBy: null, assignedTo: "op_his", completedBy: "op_his" });
  seedOrder(db, "drp_yoursyours", { acquiredBy: null, assignedTo: null, completedBy: null });
  const cookie = await adminCookie(env);
  const statement = await call(env, "/api/desk/operators", { headers: { Cookie: cookie } });
  assert.equal(statement.status, 200, statement.text);
  const byOrder = Object.fromEntries(statement.json.ledger.map((row) => [row.orderId, row]));
  assert.equal(byOrder.drp_hishis001.kind, "executing");
  assert.equal(byOrder.drp_hishis001.operatorShareMinor, 7000, "70% of gross 10000, refund does not reduce base");
  assert.equal(byOrder.drp_hishis001.dropimusShareMinor, 3000);
  assert.equal(byOrder.drp_hisyours01.kind, "referral");
  assert.equal(byOrder.drp_hisyours01.operatorShareMinor, 1500);
  assert.equal(byOrder.drp_yourshis01.kind, "executing");
  assert.equal(byOrder.drp_yourshis01.operatorShareMinor, 7000);
  assert.equal(byOrder.drp_yoursyours.kind, "none");
  assert.equal(byOrder.drp_yoursyours.operatorShareMinor, 0);
  assert.equal(byOrder.drp_hishis001.acquiredByOperatorId, "op_his");
  assert.equal(byOrder.drp_hishis001.completedByOperatorId, "op_his");
  assert.equal(byOrder.drp_hisyours01.completedByOperatorId, null);
  assert.equal(byOrder.drp_yourshis01.acquiredByOperatorId, null);
  assert.equal(statement.json.policy.allocationBasis, "gross_before_costs_fees_refunds_deductions");
  const totals = statement.json.totalsByOperatorCurrency.find((row) => row.operatorId === "op_his");
  assert.equal(totals.grossMinor, 30000);
  assert.equal(totals.refundMinor, 6000);
  assert.equal(totals.netMinor, 24000);
});

test("attribution persists server-side through browsing, checkout and account creation", async () => {
  const { env, db } = makeEnv();
  seedOperator(db, "op_his", "his-ref");
  const browse = await worker.fetch(new Request("https://dropimus.com/outcomes/job-application-operator?ref=his-ref"), env);
  assert.match(browse.headers.get("set-cookie") || "", /dropimus_attribution=his-ref/);
  assert.match(browse.headers.get("set-cookie") || "", /HttpOnly/);
  const event = await call(env, "/api/outcomes/executions/event", { method: "POST",
    body: { type: "view", slug: "job-application-operator", ref: "his-ref" } });
  assert.match(event.headers.get("set-cookie") || "", /dropimus_attribution=his-ref/);
  await call(env, "/api/outcomes/offers");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/attribution", checkout_id: "chk_attribution" });
  const checkout = await call(env, "/api/outcomes/checkout", { method: "POST",
    headers: { Cookie: "dropimus_attribution=his-ref", "x-dropimus-buyer": "1" },
    body: { slug: "job-application-operator", windowDays: 7, name: "Buyer One", email: "buyer-one@dropimus.test",
      details: "Execution over a paid period with approval and evidence.", consent: true,
      inputPack: { target_role: "Remote support", target_location: "Remote", experience_context: "Three years support" } } });
  globalThis.fetch = originalFetch;
  assert.equal(checkout.status, 200, checkout.text);
  assert.equal(checkout.json.scopeId, "job-sprint-3d");
  const order = db.prepare("SELECT * FROM outcome_orders WHERE id = ?").get(checkout.json.id);
  assert.equal(order.scope_id, "job-sprint-3d");
  assert.match(order.scope_snapshot_json, /Job Search Sprint/);
  assert.equal(order.attribution_ref, "his-ref");
  assert.equal(order.attribution_source, "server_cookie");
  assert.equal(order.acquired_by_operator_id, "op_his");
  const raw = "setup-token-attribution";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, ?, ?, ?)")
    .run(await sha256Hex(raw), order.id, order.email, new Date(Date.now() + 3600000).toISOString());
  const setup = await call(env, "/api/outcomes/account/setup", { method: "POST",
    headers: { "x-dropimus-buyer": "1" }, body: { token: raw, password: "correct-horse-9" } });
  assert.equal(setup.status, 200, setup.text);
  const account = db.prepare("SELECT * FROM buyer_accounts WHERE email = ?").get(order.email);
  assert.equal(account.attribution_ref, "his-ref");
  assert.equal(account.attribution_operator_id, "op_his");
  assert.equal(account.attribution_source, "order");
});

test("capability, availability and capacity gate associated agents and fallback is recorded", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  seedOperator(db, "op_blocked", "blocked-ref", { capabilities: ["scholarship-operator"], availabilityStatus: "available", capacityWindows: 5 });
  const issue = async (agentId, role = "worker") => {
    const res = await call(env, "/api/agents/credentials", { method: "POST", headers: { Cookie: cookie },
      body: { agent_id: agentId, name: agentId, role, operator_scope: "all" } });
    assert.equal(res.status, 200, res.text);
    return res.json.token;
  };
  const blockedToken = await issue("blocked-agent");
  const internalToken = await issue("internal-agent", "top");
  const associate = await call(env, "/api/desk/operators/agents", { method: "POST", headers: { Cookie: cookie },
    body: { operatorId: "op_blocked", agentId: "blocked-agent" } });
  assert.equal(associate.status, 200, associate.text);
  seedOrder(db, "drp_fallback01", { ref: "blocked-ref", acquiredBy: "op_blocked",
    paidAt: new Date().toISOString(), refundedMinor: 0 });
  db.prepare("UPDATE outcome_orders SET status = 'queued' WHERE id = 'drp_fallback01'").run();
  const mcpClaim = (token, agentId) => call(env, "/mcp", { method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: { jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "claim_order", arguments: { id: "drp_fallback01", agent_id: agentId } } } });
  const blocked = await mcpClaim(blockedToken, "blocked-agent");
  assert.match(JSON.stringify(blocked.json), /capability_not_approved/);
  const fallback = await mcpClaim(internalToken, "internal-agent");
  assert.match(JSON.stringify(fallback.json), /claimed/);
  const order = db.prepare("SELECT * FROM outcome_orders WHERE id = 'drp_fallback01'").get();
  assert.equal(order.assigned_agent_id, "internal-agent");
  assert.equal(order.assigned_to_operator_id, null);
  assert.equal(order.acquired_by_operator_id, "op_blocked");
  assert.equal(order.assignment_fallback_reason, "capability_not_approved");
});

test("legacy executions redirect preserves attribution and status path stays exact", async () => {
  const { env } = makeEnv();
  const legacy = await worker.fetch(new Request("https://dropimus.com/outcomes/job-application-operator?ref=his-ref"), env);
  assert.equal(legacy.status, 308);
  assert.equal(legacy.headers.get("location"), "https://dropimus.com/executions/job-application-operator?ref=his-ref");
  const status = await worker.fetch(new Request("https://dropimus.com/outcomes/status?id=drp_x&token=y"), env);
  assert.notEqual(status.headers.get("location"), "https://dropimus.com/outcomes/status?id=drp_x&token=y");
});
