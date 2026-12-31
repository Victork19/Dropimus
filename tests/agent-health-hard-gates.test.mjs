import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { DOCTRINE_VERSION, DOCTRINE_HASH, CONFIDENTIALITY_NDA_VERSION } from "../worker/doctrine-identity.js";
import { enforceAgentHealthGates, agentHealthSummary, AGENT_HEALTH_POLICY } from "../worker/agent-health.js";
import { runWatchdog } from "../worker/orchestration.js";
import { capacityState, bundleHashFor } from "../worker/doctrine.js";
import { SCAR_LAYER_VERSION } from "../worker/scar-layer.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
async function sha(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  db.prepare("UPDATE agent_health_policy SET started_at = ?")
    .run(new Date(Date.now() - 7 * 86400000).toISOString());
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; }
  }
  return { db, env: {
    DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
const pack = { target_role: "Full-stack engineer", target_location: "Remote worldwide", experience_context: "Five years Python FastAPI React" };
async function seedOrder(db, id, { status = "queued", agentId = null, claimedMinutesAgo = 30 } = {}) {
  const claimedAt = agentId ? new Date(Date.now() - claimedMinutesAgo * 60000).toISOString() : null;
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency,
     status, payment_status, token_hash, paid_at, window_days, input_pack_status, input_pack_json,
     assigned_agent_id, assigned_agent_name, claimed_at, lease_expires_at, last_progress_at)
    VALUES (?, 'job-application-operator', 'Job Search & Applications', 'Victor Uko', 'buyer@example.com',
     'Pursuit', 'Brief supplied.', 500000, 'NGN', ?, 'Successful', ?, CURRENT_TIMESTAMP, 7, 'complete', ?, ?, ?, ?, ?, ?)`)
    .run(id, status, await sha("token"), JSON.stringify(pack), agentId, agentId, claimedAt,
      agentId ? new Date(Date.now() + 20 * 60000).toISOString() : null, claimedAt);
  return claimedAt;
}
async function seedAgent(db, id) {
  const token = `drp_agent_${id}_testtoken1234567890`;
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES (?, ?, ?, 'worker', ?)")
    .run(`cred_${id}`, id, id, await sha(token));
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO mcp_agents (id, name, status, current_action, last_method, last_seen_at, first_seen_at, updated_at)
    VALUES (?, ?, 'connected', '', 'notifications/initialized', ?, ?, ?)`).run(id, id, now, now, now);
  return { Authorization: `Bearer ${token}` };
}
async function seedClaim(db, orderId, agentId, { ackMinutesAgo = null, loadedMinutesAgo = 30 } = {}) {
  const loaded = new Date(Date.now() - loadedMinutesAgo * 60000).toISOString();
  const ack = ackMinutesAgo === null ? null : new Date(Date.now() - ackMinutesAgo * 60000).toISOString();
  db.prepare(`INSERT INTO doctrine_claims
    (id, order_id, operator_slug, agent_id, agent_name, doctrine_version, doctrine_hash, pack_hash,
     state, acknowledged_at, loaded_at, confidentiality_ack_at, confidentiality_nda_version, bundle_exposed_at)
    VALUES (?, ?, 'job-application-operator', ?, ?, ?, ?, 'pack', ?, ?, ?, ?, ?, ?)`)
    .run(`claim_${orderId}_${agentId}`, orderId, agentId, agentId, DOCTRINE_VERSION, DOCTRINE_HASH,
      ack ? "acknowledged" : "loaded", ack, loaded, ack, ack ? CONFIDENTIALITY_NDA_VERSION : null, loaded);
  if (ack) db.prepare(`INSERT INTO doctrine_acknowledgements
    (claim_id, order_id, operator_slug, agent_id, doctrine_version, doctrine_hash, bundle_hash, scar_layer_version, confidentiality_nda_version, acknowledged_at)
    VALUES (?, ?, 'job-application-operator', ?, ?, ?, ?, ?, ?, ?)`)
    .run(`claim_${orderId}_${agentId}`, orderId, agentId, DOCTRINE_VERSION, DOCTRINE_HASH,
      await bundleHashFor('job-application-operator'), SCAR_LAYER_VERSION, CONFIDENTIALITY_NDA_VERSION, ack);
}
async function tool(env, headers, name, args) {
  const r = await call(env, "/mcp", { method: "POST", headers,
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } } });
  return r.json.result.structuredContent;
}
async function admin(env) {
  const r = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(r.status, 200, r.text);
  return { Cookie: r.headers.get("set-cookie").split(";")[0] };
}

test("ack deadline: claim releases to Jacky, strike informs Operator live, agent never suspended", async () => {
  const { env, db } = makeEnv();
  const beans = await seedAgent(db, "agent-beans-health");
  const jacky = await seedAgent(db, "agent-jacky-health");
  await seedOrder(db, "drp_ackmiss00001", { status: "approved", agentId: "agent-beans-health", claimedMinutesAgo: 30 });
  await seedClaim(db, "drp_ackmiss00001", "agent-beans-health", { loadedMinutesAgo: 9 });

  const claim = await tool(env, jacky, "claim_next", { agent_id: "agent-jacky-health" });
  assert.equal(claim.ok, true, JSON.stringify(claim));
  assert.equal(claim.claimed, true);
  assert.equal(claim.entry.id, "drp_ackmiss00001");
  assert.equal(claim.entry.assignment.agentId, "agent-jacky-health");
  assert.ok(claim.doctrineBundle.audit.ackDeadlineAt);
  assert.equal(claim.doctrineBundle.taskContract.agentHealthGate.ackDeadlineMinutes, 8);
  assert.match(claim.doctrineBundle.sharedRules.join(" "), /Agent health hard gate/);

  const health = (await agentHealthSummary(env, ["agent-beans-health"])).get("agent-beans-health");
  assert.equal(health.score, 85);
  assert.equal(health.strikes7d, 1);
  assert.equal(health.ackMisses, 1);
  assert.equal(db.prepare("SELECT count(*) c FROM ops_alerts WHERE kind='ack_deadline_missed'").get().c, 1);
  assert.equal(db.prepare("SELECT state FROM doctrine_claims WHERE agent_id='agent-beans-health'").get().state, "released");

  assert.equal(health.workAccess, "open");
  assert.equal(health.healthVisibilityOnly, true);
  assert.equal(health.operatorLiveNoticeOnly, true);
  assert.equal(db.prepare("SELECT count(*) c FROM agent_order_cooldowns").get().c, 0);
  const reclaim = await tool(env, beans, "claim_order", { id: "drp_ackmiss00001", agent_id: "agent-beans-health" });
  assert.equal(reclaim.ok, false, "Jacky now holds the reassigned claim");
  assert.match(reclaim.error, /already claimed/i);
  assert.doesNotMatch(reclaim.error, /cooldown|suspend|probation/i);
  const cookie = await admin(env);
  const live = await call(env, "/api/desk/operator-live", { headers: cookie });
  assert.equal(live.status, 200, live.text);
  const liveBeans = live.json.agents.find((a) => a.id === "agent-beans-health");
  assert.equal(liveBeans.healthNotice.strikes7d, 1);
  assert.equal(liveBeans.healthNotice.workAccess, "open");
  assert.match(liveBeans.healthNotice.consequence, /Operator live informed only/);
  assert.equal(live.json.summary.healthNotices, 1);
});

test("meaningful deadline: heartbeat and notifications never reset approved delivery", async () => {
  const { env, db } = makeEnv();
  const beans = await seedAgent(db, "agent-beans-meaningful");
  await seedOrder(db, "drp_meanmiss0001", { status: "approved", agentId: "agent-beans-meaningful", claimedMinutesAgo: 40 });
  await seedClaim(db, "drp_meanmiss0001", "agent-beans-meaningful", { ackMinutesAgo: 21, loadedMinutesAgo: 22 });
  const decided = new Date(Date.now() - 21 * 60000).toISOString();
  db.prepare(`INSERT INTO outcome_batches
    (id, order_id, seq, title, summary, count, status, agent_id, agent_name, prepared_at, decided_at, items_json, items_hash, approved_items_hash)
    VALUES ('batch-mean-1', 'drp_meanmiss0001', 1, 'Batch', 'Approved', 1, 'approved',
      'agent-beans-meaningful', 'beans', ?, ?, '[]', 'hash', 'hash')`).run(decided, decided);

  await call(env, "/mcp", { method: "POST", headers: beans,
    body: { jsonrpc: "2.0", method: "notifications/initialized", params: {} } });
  const heartbeat = await tool(env, beans, "agent_heartbeat", {
    agent_id: "agent-beans-meaningful", current_order_id: "drp_meanmiss0001",
    current_batch_title: "Batch", current_batch_status: "approved",
  });
  assert.equal(heartbeat.sweep.healthGateReleases.length, 1, JSON.stringify(heartbeat.sweep));
  assert.equal(heartbeat.sweep.healthGateReleases[0].kind, "meaningful_work_deadline_missed");
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id='drp_meanmiss0001'").get().assigned_agent_id, null);
  const health = (await agentHealthSummary(env, ["agent-beans-meaningful"])).get("agent-beans-meaningful");
  assert.equal(health.score, 82); // -20 strike, +2 approved batch credit
  assert.equal(health.meaningfulMisses, 1);
  assert.equal(db.prepare("SELECT count(*) c FROM ops_alerts WHERE kind='meaningful_work_deadline_missed'").get().c, 1);
});

test("buyer-waiting exempt, busy-elsewhere capacity release carries no strike", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-waiting-health");
  await seedOrder(db, "drp_waiting00001", { status: "awaiting_approval", agentId: "agent-waiting-health", claimedMinutesAgo: 180 });
  await seedClaim(db, "drp_waiting00001", "agent-waiting-health", { ackMinutesAgo: 180, loadedMinutesAgo: 181 });
  await seedOrder(db, "drp_needsinfo0001", { status: "needs_info", agentId: "agent-waiting-health", claimedMinutesAgo: 180 });
  await seedClaim(db, "drp_needsinfo0001", "agent-waiting-health", { ackMinutesAgo: 180, loadedMinutesAgo: 181 });

  await seedAgent(db, "agent-busy-health");
  await seedOrder(db, "drp_busyfocus001", { status: "agent_working", agentId: "agent-busy-health", claimedMinutesAgo: 90 });
  await seedClaim(db, "drp_busyfocus001", "agent-busy-health", { ackMinutesAgo: 90, loadedMinutesAgo: 91 });
  await seedOrder(db, "drp_busyother001", { status: "agent_working", agentId: "agent-busy-health", claimedMinutesAgo: 90 });
  await seedClaim(db, "drp_busyother001", "agent-busy-health", { ackMinutesAgo: 90, loadedMinutesAgo: 91 });
  db.prepare(`INSERT INTO agent_work_events (id, agent_id, order_id, action, signal_type, credited_minutes, created_at)
    VALUES ('evt-busy-1', 'agent-busy-health', 'drp_busyother001', 'tools/call:record_work_items', 'meaningful_tool', 1, ?)`)
    .run(new Date(Date.now() - 5 * 60000).toISOString());

  const result = await enforceAgentHealthGates(env, { source: "test" });
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id='drp_waiting00001'").get().assigned_agent_id, "agent-waiting-health");
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id='drp_needsinfo0001'").get().assigned_agent_id, "agent-waiting-health");
  const capacityRelease = result.released.find((row) => row.orderId === "drp_busyfocus001");
  assert.equal(capacityRelease.kind, "capacity_release");
  assert.equal(capacityRelease.strike, false);
  const health = (await agentHealthSummary(env, ["agent-busy-health"])).get("agent-busy-health");
  assert.equal(health.strikes7d, 0);
  assert.equal(health.score, 100);
});

test("repeat strikes are health visibility only, capacity stays open, no penalty language in payloads", async () => {
  const { env, db } = makeEnv();
  const beans = await seedAgent(db, "agent-repeat-health");
  await seedAgent(db, "agent-jacky-repeat");
  for (let i = 1; i <= 3; i += 1) {
    await seedOrder(db, `drp_repeat00000${i}`, { status: "queued", agentId: "agent-repeat-health", claimedMinutesAgo: 30 });
    await seedClaim(db, `drp_repeat00000${i}`, "agent-repeat-health", { loadedMinutesAgo: 9 });
  }
  const alerts = await runWatchdog(env);
  assert.equal(alerts.filter((a) => a.kind === "ack_deadline_missed").length, 3);
  const health = (await agentHealthSummary(env, ["agent-repeat-health"])).get("agent-repeat-health");
  assert.equal(health.strikes7d, 3);
  assert.equal(health.score, 55);
  assert.ok(!("suspended" in health) && !("probation" in health) && !("probationUntil" in health));
  assert.equal(health.priorityPenalty, 0);

  await seedOrder(db, "drp_healthopen01", { status: "queued" });
  const claim = await tool(env, beans, "claim_next", { agent_id: "agent-repeat-health" });
  assert.equal(claim.ok, true, JSON.stringify(claim));
  assert.equal(claim.claimed, true);
  assert.equal(claim.entry.id, "drp_healthopen01");
  assert.ok(!("probation" in claim));
  const capacity = await capacityState(env, null, "job-application-operator");
  assert.equal(capacity.connectedAgents, 2, JSON.stringify(capacity.agents));
  assert.ok(!("probation" in capacity.agents.find((a) => a.agentId === "agent-repeat-health")));

  const cookie = await admin(env);
  const deskAgents = await call(env, "/api/agents", { headers: cookie });
  assert.equal(deskAgents.status, 200, deskAgents.text);
  const deskBeans = deskAgents.json.agents.find((a) => a.id === "agent-repeat-health");
  assert.equal(deskBeans.health.score, 55);
  assert.ok(!("suspended" in deskBeans.health) && !("probation" in deskBeans.health));
  assert.ok(!deskAgents.json.opsAlerts.some((a) => a.kind === "agent_probation" || a.kind === "agent_suspended"));
  assert.equal(deskAgents.json.agentHealthPolicy.assignmentPriority, "current_work_load");
  assert.equal(deskAgents.json.agentHealthPolicy.neverSuspendedFromWork, true);
  assert.equal(deskAgents.json.agentHealthPolicy.operatorLiveNoticeOnly, true);
  assert.ok(!("cooldownMinutes" in deskAgents.json.agentHealthPolicy));

  const cleared = await call(env, "/api/agents/health-clear", {
    method: "POST", headers: cookie, body: { id: "agent-repeat-health", reason: "Reviewed in test" },
  });
  assert.equal(cleared.status, 200, cleared.text);
  assert.ok(!("suspended" in cleared.json.health) && !("probation" in cleared.json.health));
  assert.equal(cleared.json.health.strikes7d, 3);
});

test("Desk source surfaces ops alerts, health score, deadlines and clear control", () => {
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v93.css", import.meta.url), "utf8");
  assert.match(desk, /OpsAlertsPanel/);
  assert.match(desk, /Agent health alerts/);
  assert.match(desk, /Agent health score/);
  assert.match(desk, /Health notices/);
  assert.match(desk, /operator-health-notice/);
  assert.match(desk, /informed here only, work stays open/);
  assert.doesNotMatch(desk, /probation|suspend/i);
  assert.match(desk, /meaningful misses/);
  assert.match(desk, /Missed claim releases and returns for reassignment/);
  assert.match(css, /\.ops-alert-panel/);
  assert.match(css, /\.agent-health\.at-risk/);
  assert.equal(AGENT_HEALTH_POLICY.ackDeadlineMinutes, 8);
  assert.equal(AGENT_HEALTH_POLICY.approvedMeaningfulDeadlineMinutes, 20);
});
