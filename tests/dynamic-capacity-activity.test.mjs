import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { capacityState, reserveCapacity, updateCapacitySettings } from "../worker/doctrine.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
async function sha(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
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
    BACHS_API_KEY: "sk_sandbox_test", VALUE_SEQUENCE_HOLDS: "0", ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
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
const packs = {
  "job-application-operator": { target_role: "Full-stack engineer", target_location: "Remote worldwide", experience_context: "Five years Python FastAPI React" },
  "scholarship-operator": { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none" },
  "grant-hunter-operator": { applicant_type: "Individual", funding_purpose: "Build product", sector: "Technology", operating_country: "Nigeria" },
  "client-acquisition-operator": { service_offered: "Automation", ideal_client: "Clinics", target_market: "Remote" },
  "airdrop-hunting-operator": { ecosystem_preference: "Open", participation_profile: "Developer", region_country: "Nigeria" },
};
async function seedOrder(db, id, slug, overrides = {}) {
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency,
     status, payment_status, token_hash, paid_at, window_days, input_pack_status, input_pack_json,
     assigned_agent_id, assigned_agent_name, claimed_at, lease_expires_at, last_progress_at)
    VALUES (?, ?, ?, 'Victor Uko', 'buyer@example.com', 'Pursuit', 'Brief supplied.', 500000, 'NGN',
     ?, 'Successful', ?, CURRENT_TIMESTAMP, 7, 'complete', ?, ?, ?, ?, ?, ?)`)
    .run(id, slug, slug, overrides.status || "queued", await sha("token"), JSON.stringify(packs[slug]),
      overrides.assignedAgentId || null, overrides.assignedAgentName || null,
      overrides.claimedAt || null, overrides.leaseExpiresAt || null, overrides.lastProgressAt || null);
}
async function seedAgent(db, id, { slots = 5, daily = 120, seenMinutesAgo = 1 } = {}) {
  const token = `drp_agent_${id}_testtoken1234567890`;
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES (?, ?, ?, 'worker', ?)")
    .run(`cred_${id}`, id, id, await sha(token));
  const seen = new Date(Date.now() - seenMinutesAgo * 60000).toISOString();
  db.prepare(`INSERT INTO mcp_agents (id, name, status, current_action, last_method, last_seen_at, first_seen_at, updated_at)
    VALUES (?, ?, 'connected', '', 'notifications/initialized', ?, ?, ?)`)
    .run(id, id, seen, seen, seen);
  db.prepare(`INSERT INTO agent_allocation_settings
    (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions)
    VALUES (?, ?, 25, ?)`).run(id, daily, slots);
  return { Authorization: `Bearer ${token}` };
}
async function tool(env, headers, name, args) {
  const r = await call(env, "/mcp", { method: "POST", headers,
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } } });
  return r.json.result.structuredContent;
}

test("one-pool capacity: five active scopes fill the pool and block another purchase in every category", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-jacky-test");
  await seedAgent(db, "agent-beans-test");
  const slugs = ["job-application-operator", "scholarship-operator", "grant-hunter-operator",
    "client-acquisition-operator", "client-acquisition-operator"];
  for (let i = 0; i < slugs.length; i += 1) await seedOrder(db, `drp_dyn00000000${i + 1}`, slugs[i]);
  const capacity = await capacityState(env, null, "job-application-operator");
  assert.equal(capacity.mode, "dynamic");
  assert.equal(capacity.connectedAgents, 2);
  assert.equal(capacity.supplyMinutesPerDay, 1200);
  assert.equal(capacity.targetSlots, 10);
  assert.equal(capacity.demand, 5);
  assert.equal(capacity.purchasable, true);
  assert.equal(capacity.purchasableBySlug["client-acquisition-operator"], true);
  assert.equal(capacity.purchasableBySlug["scholarship-operator"], true);
  assert.equal(capacity.pool, "one_pool");
  assert.equal(capacity.poolDemand, 5);
  const reservation = await reserveCapacity(env, "drp_dynreserve01", "job-application-operator", 30, { poolLimit: 2 });
  assert.equal(reservation.ok, false, "controlled sprint pool cap binds across every slug");
  const offers = await call(env, "/api/outcomes/offers");
  assert.equal(offers.status, 200, offers.text);
  assert.equal(offers.json.sprintAdmission.activeSprints, 5);
  assert.equal(offers.json.sprintAdmission.admitted, false);
  assert.equal(offers.json.capacity.placesOpen, 0);
  assert.ok(offers.json.offers.every((offer) => offer.availability.purchasable === false && offer.availability.waitlist === true), JSON.stringify(offers.json.offers.map((o) => o.availability)));
});

test("dynamic capacity: waitlist only when Desk minimum makes queue truly overloaded", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-solo-test", { slots: 1, daily: 120 });
  for (let i = 1; i <= 5; i += 1) await seedOrder(db, `drp_over0000000${i}`, "job-application-operator");
  let capacity = await capacityState(env, null, "job-application-operator");
  assert.equal(capacity.dynamicCapacity, 4);
  assert.equal(capacity.state, "overloaded");
  assert.equal(capacity.purchasable, false);
  assert.ok(capacity.queueEtaHours >= 24);
  await updateCapacitySettings(env, { minimumMinutesPerExecution: 15, targetMinutesPerExecution: 120 });
  capacity = await capacityState(env, null, "job-application-operator");
  assert.equal(capacity.dynamicCapacity, 8);
  assert.equal(capacity.purchasable, true);
  await updateCapacitySettings(env, { salesPaused: true });
  capacity = await capacityState(env, null, "job-application-operator");
  assert.equal(capacity.state, "paused");
  assert.equal(capacity.purchasable, false);
});

test("approved queued batch heals, notification holder loses stale lease, CV visible, activity truth", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-beans-test", { seenMinutesAgo: 1 });
  const jacky = await seedAgent(db, "agent-jacky-test", { seenMinutesAgo: 1 });
  const old = new Date(Date.now() - 90 * 60000).toISOString();
  const expired = new Date(Date.now() - 30 * 60000).toISOString();
  await seedOrder(db, "drp_stalled00001", "job-application-operator", {
    status: "queued", assignedAgentId: "agent-beans-test", assignedAgentName: "beans",
    claimedAt: old, leaseExpiresAt: new Date(Date.now() + 20 * 60000).toISOString(), lastProgressAt: new Date().toISOString(),
  });
  db.prepare(`INSERT INTO outcome_batches
    (id, order_id, seq, title, summary, count, status, agent_id, agent_name, prepared_at, decided_at, items_json, items_hash, approved_items_hash)
    VALUES ('batch-stalled-1', 'drp_stalled00001', 1, 'First batch', 'Five approved applications', 5,
      'approved', 'agent-beans-test', 'beans', ?, ?, '[]', 'hash-approved', 'hash-approved')`)
    .run(old, new Date(Date.now() - 60 * 60000).toISOString());
  db.prepare(`INSERT INTO buyer_document_uploads
    (id, order_id, storage_key, file_name, mime_type, file_size_bytes, content_sha256, status, confirmed_at, scan_status)
    VALUES ('doc-cv-1', 'drp_stalled00001', 'drp_stalled00001/cv.pdf', 'Victor_Uko_CV.pdf',
      'application/pdf', 85089, 'abc123', 'confirmed', CURRENT_TIMESTAMP, 'basic_signature_scan_clean')`).run();

  db.prepare(`INSERT INTO doctrine_claims
    (id, order_id, operator_slug, agent_id, agent_name, doctrine_version, doctrine_hash, pack_hash, state, acknowledged_at, loaded_at)
    VALUES ('claim_old_jacky', 'drp_stalled00001', 'job-application-operator', 'agent-jacky-test', 'Jacky', '1.3.0', 'oldhash', 'oldpack', 'acknowledged', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`).run();
  const claim = await tool(env, jacky, "claim_next", { agent_id: "agent-jacky-test" });
  assert.equal(claim.ok, true, JSON.stringify(claim));
  assert.equal(claim.claimed, true);
  assert.equal(claim.entry.id, "drp_stalled00001");
  assert.equal(claim.entry.status, "approved");
  assert.equal(claim.staleTakeover, true);
  assert.equal(claim.entry.redactedUntilAcknowledged, true);
  assert.equal(db.prepare("SELECT status FROM outcome_orders WHERE id='drp_stalled00001'").get().status, "approved");

  const ack = await tool(env, jacky, "doctrine_acknowledge", {
    claim_id: claim.doctrineBundle.audit.claimId,
    doctrine_version: claim.doctrineBundle.doctrine.version,
    doctrine_hash: claim.doctrineBundle.doctrine.hash,
    confidentiality_acknowledged: true, scar_layer_acknowledged: true, scar_layer_version: claim.doctrineBundle.doctrine.scarLayerVersion, bundle_hash: claim.doctrineBundle.doctrine.bundleHash,
    confidentiality_nda_version: claim.doctrineBundle.confidentialityGate.ndaVersion,
    agent_id: "agent-jacky-test",
  });
  assert.equal(ack.ok, true, JSON.stringify(ack));

  db.prepare("UPDATE agent_work_events SET created_at = ? WHERE agent_id='agent-jacky-test' AND order_id='drp_stalled00001'")
    .run(new Date(Date.now() - 8 * 60000).toISOString());
  const recorded = await tool(env, jacky, "record_work_items", {
    id: "drp_stalled00001", agent_id: "agent-jacky-test",
    items: [{ title: "SoftBee Full Stack Developer", destination: "https://example.org/softbee", stage: "parked", reason: "Customer authentication handover required" }],
  });
  assert.equal(recorded.ok, true, JSON.stringify(recorded));
  let agent = db.prepare("SELECT current_action, last_method, last_work_action, last_work_order_id, last_work_at FROM mcp_agents WHERE id='agent-jacky-test'").get();
  assert.equal(agent.last_work_action, "tools/call:record_work_items");
  assert.equal(agent.last_work_order_id, "drp_stalled00001");
  const workAt = agent.last_work_at;

  const notification = await call(env, "/mcp", { method: "POST", headers: jacky,
    body: { jsonrpc: "2.0", method: "notifications/initialized", params: {} } });
  assert.ok([200, 202, 204].includes(notification.status), notification.text);
  agent = db.prepare("SELECT current_action, last_method, last_work_action, last_work_order_id, last_work_at FROM mcp_agents WHERE id='agent-jacky-test'").get();
  assert.equal(agent.last_method, "notifications/initialized");
  assert.equal(agent.current_action, "tools/call:record_work_items");
  assert.equal(agent.last_work_at, workAt);

  const got = await tool(env, jacky, "queue_get", { id: "drp_stalled00001", agent_id: "agent-jacky-test" });
  assert.equal(got.ok, true, JSON.stringify(got));
  assert.equal(got.entry.inputDocuments[0].fileName, "Victor_Uko_CV.pdf");
  assert.equal(got.entry.doctrineAckCurrent, true);
  assert.ok(got.entry.actualWorkMinutesToday >= 7.9, JSON.stringify(got.entry.actualWorkMinutesToday));
  assert.equal(got.entry.plannedDailyMinutes, 120);
  const eventsBefore = db.prepare("SELECT count(*) c, COALESCE(SUM(credited_minutes),0) m FROM agent_work_events WHERE agent_id='agent-jacky-test'").get();
  await call(env, "/mcp", { method: "POST", headers: jacky,
    body: { jsonrpc: "2.0", method: "notifications/initialized", params: {} } });
  const eventsAfter = db.prepare("SELECT count(*) c, COALESCE(SUM(credited_minutes),0) m FROM agent_work_events WHERE agent_id='agent-jacky-test'").get();
  assert.deepEqual(eventsAfter, eventsBefore);
});

test("actual work aggregation: Desk queue carries per-order per-agent day totals, first meaningful signal nonzero", async () => {
  const { env, db } = makeEnv();
  const jacky = await seedAgent(db, "agent-jacky-actual");
  await seedAgent(db, "agent-beans-actual");
  await seedOrder(db, "drp_actual000001", "job-application-operator", {
    status: "in_delivery", assignedAgentId: "agent-jacky-actual", assignedAgentName: "Jacky",
    claimedAt: new Date().toISOString(), leaseExpiresAt: new Date(Date.now() + 20 * 60000).toISOString(),
    lastProgressAt: new Date().toISOString(),
  });
  // Prior agent work today on same order, plus a session-start row that
  // must not count as a work signal.
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO agent_work_events (id, agent_id, order_id, action, signal_type, credited_minutes, created_at)
    VALUES ('evt-beans-1','agent-beans-actual','drp_actual000001','tools/call:record_work_items','meaningful_tool',2.5,?)`).run(now);
  db.prepare(`INSERT INTO agent_work_events (id, agent_id, order_id, action, signal_type, credited_minutes, created_at)
    VALUES ('evt-beans-start','agent-beans-actual','drp_actual000001','tools/call:doctrine_acknowledge','session_start',0,?)`).run(now);
  // Doctrine ack current so record_work_items gate opens.
  const claim = await tool(env, jacky, "claim_next", { agent_id: "agent-jacky-actual" });
  assert.equal(claim.claimed, true, JSON.stringify(claim));
  const ack = await tool(env, jacky, "doctrine_acknowledge", {
    claim_id: claim.doctrineBundle.audit.claimId,
    doctrine_version: claim.doctrineBundle.doctrine.version,
    doctrine_hash: claim.doctrineBundle.doctrine.hash,
    confidentiality_acknowledged: true, scar_layer_acknowledged: true, scar_layer_version: claim.doctrineBundle.doctrine.scarLayerVersion, bundle_hash: claim.doctrineBundle.doctrine.bundleHash,
    confidentiality_nda_version: claim.doctrineBundle.confidentialityGate.ndaVersion,
    agent_id: "agent-jacky-actual",
  });
  assert.equal(ack.ok, true, JSON.stringify(ack));
  const recorded = await tool(env, jacky, "record_work_items", {
    id: "drp_actual000001", agent_id: "agent-jacky-actual",
    items: [{ title: "Creative Chaos Full Stack Engineer", destination: "https://example.org/cc", stage: "parked", reason: "Customer final action" }],
  });
  assert.equal(recorded.ok, true, JSON.stringify(recorded));
  // Desk queue endpoint (the surface that showed 0) must aggregate.
  const queue = await call(env, "/api/outcomes/operator/queue", { headers: jacky });
  assert.equal(queue.status, 200, queue.text);
  const entry = queue.json.entries.find((e) => e.id === "drp_actual000001");
  assert.ok(entry, JSON.stringify(queue.json.entries.map((e) => e.id)));
  assert.ok(entry.actualWorkMinutesToday >= 0.1, `current agent minutes ${entry.actualWorkMinutesToday}`);
  assert.equal(entry.actualWorkEventsToday, 1);
  assert.ok(entry.actualWorkOrderMinutesToday >= 2.6, `order minutes ${entry.actualWorkOrderMinutesToday}`);
  assert.equal(entry.actualWorkOrderEventsToday, 2);
  const byAgent = Object.fromEntries(entry.actualWorkByAgentToday.map((r) => [r.agentId, r]));
  assert.equal(byAgent["agent-beans-actual"].minutes, 2.5);
  assert.equal(byAgent["agent-beans-actual"].events, 1);
  assert.ok(byAgent["agent-jacky-actual"].minutes >= 0.1);
  assert.equal(byAgent["agent-jacky-actual"].events, 1);
  assert.equal(entry.plannedDailyMinutes, 120);
  // Agent presence aggregation agrees, meaningful signals only.
  const presenceAgent = queue.json.agents.agents.find((a) => a.id === "agent-jacky-actual");
  assert.ok(presenceAgent.actualWorkMinutesToday >= 0.1);
  assert.equal(presenceAgent.actualWorkEventsToday, 1);
});

test("per-order status isolation: agent fresh on Scholarship never bleeds into Job Search", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-jacky-iso");
  const now = new Date().toISOString();
  await seedOrder(db, "drp_jobiso000001", "job-application-operator", {
    status: "in_delivery", assignedAgentId: "agent-jacky-iso", assignedAgentName: "Jacky",
    claimedAt: now, leaseExpiresAt: new Date(Date.now() + 20 * 60000).toISOString(), lastProgressAt: now,
  });
  await seedOrder(db, "drp_schiso000001", "scholarship-operator", {
    status: "approved", assignedAgentId: "agent-jacky-iso", assignedAgentName: "Jacky",
    claimedAt: now, leaseExpiresAt: new Date(Date.now() + 20 * 60000).toISOString(), lastProgressAt: now,
  });
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, agent_id, prepared_at, items_json, items_hash)
    VALUES ('batch-job-iso','drp_jobiso000001',1,'First batch: 5 remote full-stack applications','Approved job batch',5,'in_delivery','agent-jacky-iso',?,'[]','jobhash')`).run(now);
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, agent_id, prepared_at, items_json, items_hash)
    VALUES ('batch-sch-iso','drp_schiso000001',1,'Scholarship batch 1: 3 masters routes for approval','Approved scholarship batch',3,'approved','agent-jacky-iso',?,'[]','schhash')`).run(now);
  for (const col of ['last_work_action TEXT','last_work_order_id TEXT','last_work_at TEXT']) { try { db.prepare(`ALTER TABLE mcp_agents ADD COLUMN ${col}`).run(); } catch {} }
  // Agent is fresh, but on the Scholarship order, with its title loaded.
  db.prepare(`UPDATE mcp_agents SET current_order_id='drp_schiso000001',
    current_batch_title='Scholarship batch 1: 3 masters routes for approval',
    last_work_action='tools/call:record_work_items', last_work_order_id='drp_schiso000001',
    last_work_at=?, last_seen_at=? WHERE id='agent-jacky-iso'`).run(now, now);
  db.prepare("INSERT INTO buyer_accounts (id, email, name, password_hash, password_salt) VALUES ('buyer_iso','buyer@example.com','Victor','x','y')").run();
  db.prepare("UPDATE outcome_orders SET account_id='buyer_iso' WHERE email='buyer@example.com'").run();
  db.prepare("INSERT INTO buyer_sessions (token_hash, account_id, expires_at) VALUES (?, 'buyer_iso', ?)")
    .run(await sha("iso-session-token"), new Date(Date.now() + 86400000).toISOString());
  let r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: "dropimus_buyer=iso-session-token" } });
  assert.equal(r.status, 200, r.text);
  const job = r.json.orders.find((o) => o.id === "drp_jobiso000001");
  const sch = r.json.orders.find((o) => o.id === "drp_schiso000001");
  assert.equal(job.operatorState.label, "Agent queued", JSON.stringify(job.operatorState));
  assert.ok(!JSON.stringify(job.operatorState).includes("Scholarship"), JSON.stringify(job.operatorState));
  assert.equal(sch.operatorState.label, "AI agent working");
  assert.ok(sch.operatorState.detail.includes("Scholarship batch 1"));
  // Agent switches to Job: Job shows its own batch title only.
  db.prepare(`UPDATE mcp_agents SET current_order_id='drp_jobiso000001',
    last_work_order_id='drp_jobiso000001', last_work_at=?, last_seen_at=? WHERE id='agent-jacky-iso'`).run(now, now);
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: "dropimus_buyer=iso-session-token" } });
  const job2 = r.json.orders.find((o) => o.id === "drp_jobiso000001");
  assert.equal(job2.operatorState.label, "AI agent working");
  assert.ok(job2.operatorState.detail.includes("First batch: 5 remote full-stack applications"), job2.operatorState.detail);
  assert.ok(!job2.operatorState.detail.includes("Scholarship"), job2.operatorState.detail);
});
