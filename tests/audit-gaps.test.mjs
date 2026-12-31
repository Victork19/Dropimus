// Audit gaps, 31 Dec 2026: proof_ready capacity marker, refund
// sweep pagination and aggregate exposure, shared stale-takeover
// predicate without busy/focus strikes, per-agent bounded health
// summary, global submission-id registry with atomic proof binding
// and asserted-link truth, heartbeat persistence failure. Plus
// verification of existing capacity, Scholarship brief assignment,
// idle replacement and receipt/refund instruments.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { poolDemandRows, poolAdmission } from "../worker/capacity-pool.js";
import { classifyCapacityRow, preparedReplacementPlan, receiptRefundProof } from "../worker/execution-cleanup.js";
import { staleTakeoverDecision, agentHealthSummary } from "../worker/agent-health.js";
import {
  sweepWindowCloseRefunds, sweepExecutionCleanup, refundQueue,
  submissionIdConflict, ensureSubmissionRegistry, heartbeat, ensureLoop1Schema,
} from "../worker/executions.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((n) => n.endsWith(".sql")).sort();
async function sha(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function makeEnv({ through = "9999" } = {}) {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) {
    if (name.slice(0, 4) > through) continue;
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  }
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() {
      const i = db.prepare(this.sql).run(...this.args);
      return { meta: { changes: Number(i.changes) } };
    }
  }
  const env = {
    DB: {
      prepare: (sql) => new Statement(sql),
      // D1 batch is atomic; the shim must be too or atomicity tests lie.
      batch: async (statements) => {
        db.exec("BEGIN");
        try {
          const out = [];
          for (const statement of statements) out.push(await statement.run());
          db.exec("COMMIT");
          return out;
        } catch (error) { db.exec("ROLLBACK"); throw error; }
      },
    },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery",
    SESSION_SECRET: "test-session-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com",
    DESK_ORIGIN: "https://desk.dropimus.com",
    GROQ_API_KEY: "test-groq",
    GROQ_FETCHER: async () => ({ ok: true, json: async () => ({ id: "chatcmpl-test",
      model: "openai/gpt-oss-120b", usage: { prompt_tokens: 10, completion_tokens: 5 },
      choices: [{ message: { content: JSON.stringify({ verdict: "pass", scar_ids: [], reason: "ok" }) } }] }) }),
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  };
  return { db, env };
}
const packs = {
  "job-application-operator": { target_role: "Full-stack engineer", target_location: "Remote worldwide", experience_context: "Five years Python FastAPI React" },
  "scholarship-operator": { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none" },
};
async function seedOrder(db, id, slug = "job-application-operator", o = {}) {
  const cols = new Set(db.prepare("PRAGMA table_info(outcome_orders)").all().map((c) => c.name));
  const fields = ["id", "slug", "offer_name", "name", "email", "business", "details",
    "deposit_minor", "checkout_currency", "status", "payment_status", "token_hash",
    "paid_at", "window_days", "input_pack_status", "input_pack_json"];
  const values = [id, slug, slug, "Buyer", `${id}@example.com`, "Pursuit", "Brief supplied.",
    o.depositMinor ?? 500000, o.currency || "NGN", o.status || "queued", "Successful",
    await sha("token"), o.paidAt || new Date().toISOString(), o.windowDays || 3,
    o.inputPackStatus || "complete", JSON.stringify(o.pack ?? packs[slug] ?? {})];
  const extra = {
    assigned_agent_id: o.assignedAgentId || null, assigned_agent_name: o.assignedAgentId || null,
    claimed_at: o.claimedAt || null, lease_expires_at: o.leaseExpiresAt || null,
    last_progress_at: o.lastProgressAt || null,
    execution_started_at: o.executionStartedAt || null, due_at: o.dueAt || null,
    scope_snapshot_json: o.scopeSnapshot ? JSON.stringify(o.scopeSnapshot) : null,
    refund_status: o.refundStatus || "none", refund_due_minor: o.refundDueMinor || 0,
    refund_sla_due_at: o.refundSlaDueAt || null, refunded_minor: o.refundedMinor || 0,
    collected_minor: o.collectedMinor ?? null, is_test: 0, payment_environment: "live",
    window_completed_at: o.windowCompletedAt || null,
  };
  for (const [col, value] of Object.entries(extra))
    if (cols.has(col)) { fields.push(col); values.push(value); }
  db.prepare(`INSERT INTO outcome_orders (${fields.join(", ")})
    VALUES (${fields.map(() => "?").join(", ")})`).run(...values);
}
async function seedAgent(db, id, { seenMinutesAgo = 1 } = {}) {
  const token = `drp_agent_${id}_testtoken1234567890`;
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES (?, ?, ?, 'worker', ?)")
    .run(`cred_${id}`, id, id, await sha(token));
  const seen = new Date(Date.now() - seenMinutesAgo * 60000).toISOString();
  db.prepare(`INSERT INTO mcp_agents (id, name, status, current_action, last_method, last_seen_at, first_seen_at, updated_at)
    VALUES (?, ?, 'connected', '', 'notifications/initialized', ?, ?, ?)`)
    .run(id, id, seen, seen, seen);
  try {
    db.prepare(`INSERT INTO agent_allocation_settings
      (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions)
      VALUES (?, 120, 25, 20)`).run(id);
  } catch { /* allocation table is runtime-created in some shapes */ }
  return { Authorization: `Bearer ${token}` };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}
async function tool(env, headers, name, args) {
  const r = await call(env, "/mcp", { method: "POST", headers,
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } } });
  return r.json.result.structuredContent;
}
async function claimAndAck(env, headers, agentId, orderId) {
  const claim = await tool(env, headers, "claim_order", { id: orderId, agent_id: agentId });
  assert.equal(claim.ok, true, JSON.stringify(claim));
  const bundle = claim.doctrineBundle;
  const ack = await tool(env, headers, "doctrine_acknowledge", {
    claim_id: bundle.audit.claimId, doctrine_version: bundle.doctrine.version,
    doctrine_hash: bundle.doctrine.hash, confidentiality_acknowledged: true,
    scar_layer_acknowledged: true, scar_layer_version: bundle.doctrine.scarLayerVersion,
    bundle_hash: bundle.doctrine.bundleHash,
    confidentiality_nda_version: bundle.confidentialityGate.ndaVersion, agent_id: agentId });
  assert.equal(ack.ok, true, JSON.stringify(ack));
  return claim;
}
const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();
const minsAhead = (m) => new Date(Date.now() + m * 60000).toISOString();

test("1 proof_ready capacity clears only with window_completed_at marker", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_marker000001", "job-application-operator", { status: "proof_ready" });
  await seedOrder(db, "drp_marker000002", "job-application-operator",
    { status: "proof_ready", windowCompletedAt: minsAgo(5) });
  // Ended window, still unmarked: expiry alone does not clear.
  await seedOrder(db, "drp_marker000003", "job-application-operator",
    { status: "proof_ready", executionStartedAt: minsAgo(4 * 24 * 60), dueAt: minsAgo(24 * 60) });
  const rows = await poolDemandRows(env, { forceFresh: true });
  const ids = rows.map((r) => r.id);
  assert.ok(ids.includes("drp_marker000001"), "unmarked proof_ready consumes");
  assert.ok(!ids.includes("drp_marker000002"), "marked proof_ready clears");
  assert.ok(ids.includes("drp_marker000003"), "ended but unmarked proof_ready still consumes");
  assert.equal(classifyCapacityRow({ status: "proof_ready", payment_status: "Successful" }).consuming, true);
  assert.equal(classifyCapacityRow({ status: "proof_ready", payment_status: "Successful", window_completed_at: minsAgo(1) }).consuming, false);
  const { admission } = await poolAdmission(env, "job-application-operator", { forceFresh: true });
  assert.equal(admission.demand, 2);
});

test("1b pre-migration shape: proof_ready counts consuming without marker column", async () => {
  const { env, db } = makeEnv({ through: "0063" });
  assert.ok(!db.prepare("PRAGMA table_info(outcome_orders)").all().some((c) => c.name === "window_completed_at"));
  await seedOrder(db, "drp_premark00001", "job-application-operator", { status: "proof_ready" });
  const rows = await poolDemandRows(env, { forceFresh: true });
  assert.ok(rows.some((r) => r.id === "drp_premark00001"),
    "safe direction before 0064: proof_ready never frees a place");
});

test("2 refund sweep paginates past first page, stamps marker, no starvation", async () => {
  const { env, db } = makeEnv();
  const floors = { researched: 10, screened: 5, prepared: 2, submitted: 0 };
  for (let i = 1; i <= 5; i += 1) {
    await seedOrder(db, `drp_pagesweep00${i}`, "job-application-operator", {
      status: "proof_ready", executionStartedAt: minsAgo(4 * 24 * 60),
      dueAt: minsAgo((6 - i) * 60), scopeSnapshot: { floors } });
  }
  const sweep = await sweepWindowCloseRefunds(env, { limit: 2 });
  assert.equal(sweep.checked, 5, JSON.stringify(sweep));
  assert.equal(sweep.queued, 5);
  assert.ok(sweep.pages >= 3, `pages ${sweep.pages}`);
  assert.equal(sweep.hasMore, false);
  const marked = db.prepare("SELECT COUNT(*) c FROM outcome_orders WHERE window_completed_at IS NOT NULL").get().c;
  assert.equal(marked, 5, "window-close assessment stamps the completion marker");
  const rows = await poolDemandRows(env, { forceFresh: true });
  assert.equal(rows.length, 0, "marked proof_ready orders clear capacity after sweep");
});

test("2b refund queue aggregate exposure covers whole queue, pages stable", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_aggrefund001", "job-application-operator",
    { refundDueMinor: 100000, refundStatus: "queued", refundSlaDueAt: minsAgo(60) });
  await seedOrder(db, "drp_aggrefund002", "job-application-operator",
    { refundDueMinor: 200000, refundStatus: "queued", refundSlaDueAt: minsAgo(30), refundedMinor: 50000 });
  // Overpayment exposure with no stored due: collected 700k on 500k price.
  await seedOrder(db, "drp_aggrefund003", "job-application-operator", { currency: "USD" });
  await ensureLoop1Schema(env);
  db.prepare("UPDATE outcome_orders SET collected_minor = 700000 WHERE id = 'drp_aggrefund003'").run();
  const page1 = await refundQueue(env, { limit: 1, offset: 0 });
  assert.equal(page1.queue.length, 1);
  assert.equal(page1.totalCount, 3);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.exposureMinorByCurrency.NGN, 100000 + 150000,
    "aggregate is whole-queue, not page-only");
  assert.equal(page1.exposureMinorByCurrency.USD, 200000, "overpayment exposure counted");
  assert.equal(page1.slaBreached, 2, "SLA breaches counted across the whole queue");
  const page3 = await refundQueue(env, { limit: 1, offset: 2 });
  assert.equal(page3.queue.length, 1);
  assert.equal(page3.hasMore, false);
  assert.notEqual(page3.queue[0].orderId, page1.queue[0].orderId);
});

test("3 stale predicate: busy and focus never strike, idle does", () => {
  const now = Date.now();
  const idle = staleTakeoverDecision({ status: "agent_working",
    claimedAt: minsAgo(90), leaseExpiresAt: minsAgo(30), lastMeaningfulAt: minsAgo(90), nowMs: now });
  assert.equal(idle.stale, true);
  assert.equal(idle.strike, true);
  const busy = staleTakeoverDecision({ status: "agent_working",
    claimedAt: minsAgo(90), leaseExpiresAt: minsAgo(30), lastMeaningfulAt: minsAgo(90),
    lastOtherMeaningfulAt: minsAgo(5), nowMs: now });
  assert.equal(busy.stale, true, "busy holder may be capacity-released");
  assert.equal(busy.strike, false, "busy holder is never struck");
  assert.equal(busy.reason, "capacity_release");
  assert.equal(busy.workAccess, "open"); assert.ok(!("cooldownMinutes" in busy));
  const focus = staleTakeoverDecision({ status: "queued",
    claimedAt: minsAgo(60), leaseExpiresAt: minsAgo(30), lastMeaningfulAt: minsAgo(60),
    focusRank: 2, nowMs: now });
  assert.equal(focus.stale, false, "focus rank 2 deadline is 95 minutes, not yet stale");
  assert.equal(focus.focusProtected, true);
  const focusPassed = staleTakeoverDecision({ status: "queued",
    claimedAt: minsAgo(120), leaseExpiresAt: minsAgo(30), lastMeaningfulAt: minsAgo(120),
    focusRank: 2, nowMs: now });
  assert.equal(focusPassed.stale, true);
  const waiting = staleTakeoverDecision({ status: "needs_info",
    claimedAt: minsAgo(300), leaseExpiresAt: minsAgo(200), lastMeaningfulAt: minsAgo(300),
    lastSeenAt: minsAgo(2), nowMs: now });
  assert.equal(waiting.stale, false, "buyer-waiting holder seen recently keeps the order");
  const revoked = staleTakeoverDecision({ status: "queued",
    claimedAt: minsAgo(10), holderRevoked: true, nowMs: now });
  assert.equal(revoked.stale, true);
  assert.equal(revoked.strike, false);
});

test("3b busy holder takeover through claim_next records no strike", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-busy-holder");
  const claimant = await seedAgent(db, "agent-claimant-1");
  await seedOrder(db, "drp_busytarget01", "job-application-operator", {
    status: "agent_working", assignedAgentId: "agent-busy-holder",
    claimedAt: minsAgo(90), leaseExpiresAt: minsAgo(30), lastProgressAt: minsAgo(90) });
  await seedOrder(db, "drp_busyother001", "job-application-operator", {
    status: "agent_working", assignedAgentId: "agent-busy-holder",
    claimedAt: minsAgo(90), leaseExpiresAt: minsAhead(20), lastProgressAt: minsAgo(5) });
  db.prepare(`INSERT INTO agent_work_events (id, agent_id, order_id, action, signal_type, credited_minutes, created_at)
    VALUES ('evt-busy-audit', 'agent-busy-holder', 'drp_busyother001', 'tools/call:record_work_items', 'meaningful_tool', 1, ?)`)
    .run(minsAgo(5));
  const claim = await tool(env, claimant, "claim_order",
    { id: "drp_busytarget01", agent_id: "agent-claimant-1" });
  assert.equal(claim.ok, true, JSON.stringify(claim));
  assert.equal(claim.staleTakeover, true);
  const health = (await agentHealthSummary(env, ["agent-busy-holder"])).get("agent-busy-holder");
  assert.equal(health.strikes7d, 0, "busy takeover is not a strike");
  assert.equal(health.staleTakeovers, 0);
  const event = db.prepare("SELECT kind, points FROM agent_health_events WHERE agent_id = 'agent-busy-holder' ORDER BY created_at DESC LIMIT 1").get();
  assert.equal(event.kind, "capacity_release");
  assert.equal(event.points, 0);
});

test("3c focus-protected holder cannot be taken over early", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-focus-holder");
  const claimant = await seedAgent(db, "agent-claimant-2");
  // Holder focus order: approved first, agent_working second, queued target third.
  await seedOrder(db, "drp_focusfirst01", "job-application-operator", {
    status: "approved", assignedAgentId: "agent-focus-holder",
    claimedAt: minsAgo(120), leaseExpiresAt: minsAhead(20), lastProgressAt: minsAgo(5) });
  await seedOrder(db, "drp_focussecond1", "job-application-operator", {
    status: "agent_working", assignedAgentId: "agent-focus-holder",
    claimedAt: minsAgo(110), leaseExpiresAt: minsAhead(20), lastProgressAt: minsAgo(5) });
  await seedOrder(db, "drp_focustarget1", "job-application-operator", {
    status: "queued", assignedAgentId: "agent-focus-holder",
    claimedAt: minsAgo(60), leaseExpiresAt: minsAgo(30), lastProgressAt: minsAgo(60) });
  const claim = await tool(env, claimant, "claim_order",
    { id: "drp_focustarget1", agent_id: "agent-claimant-2" });
  assert.equal(claim.ok, false, JSON.stringify(claim));
  assert.match(claim.error, /already claimed/);
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id = 'drp_focustarget1'").get().assigned_agent_id,
    "agent-focus-holder");
});

test("4 health summary per-agent exact beyond global 1000 events", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-quiet-strikes");
  await seedAgent(db, "agent-noisy");
  for (let i = 0; i < 3; i += 1)
    db.prepare(`INSERT INTO agent_health_events (id, agent_id, kind, points, detail, dedupe_key, created_at)
      VALUES (?, 'agent-quiet-strikes', 'meaningful_work_deadline_missed', -20, 'miss', ?, ?)`)
      .run(`ahe-quiet-${i}`, `quiet-${i}`, minsAgo(24 * 60));
  const insert = db.prepare(`INSERT INTO agent_health_events (id, agent_id, kind, points, detail, dedupe_key, created_at)
    VALUES (?, 'agent-noisy', 'capacity_release', 0, 'busy', ?, ?)`);
  for (let i = 0; i < 1100; i += 1) insert.run(`ahe-noisy-${i}`, `noisy-${i}`, minsAgo(10));
  const health = (await agentHealthSummary(env, ["agent-quiet-strikes"])).get("agent-quiet-strikes");
  assert.equal(health.strikes7d, 3, "strikes outside newest 1000 global rows still count");
  assert.equal(health.meaningfulMisses, 3);
  assert.equal(health.score, 40);
  assert.equal(health.healthLabel, "Critical");
  assert.ok(health.recentEvents.length <= 5, "recent events bounded per agent");
  const all = await agentHealthSummary(env);
  assert.equal(all.get("agent-quiet-strikes").strikes7d, 3);
  assert.equal(all.get("agent-noisy").score, 100);
});

test("5 global submission-id reuse refused across orders", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_global000001");
  await seedOrder(db, "drp_global000002");
  await ensureSubmissionRegistry(env);
  db.prepare(`INSERT INTO outcome_proof (id, order_id, title, detail, link, batch_id, verification_state, submission_id, item_ids_json, proof_kind, submission_source, submission_ids_json)
    VALUES ('proof-g1', 'drp_global000001', 'Receipt', 'Submitted with confirmation reference recorded.', 'https://example.org/r1', 'b1', 'asserted_link', 'sub-global-1', '["item-1"]', 'submission', 'agent_receipt', '{"item-1":"sub-global-1","item-2":"sub-global-2"}')`).run();
  const conflict = await submissionIdConflict(env, "drp_global000002", { "item-9": "sub-global-2" });
  assert.ok(conflict, "per-item id from another order conflicts globally");
  assert.equal(conflict.boundOrderId, "drp_global000001");
  const sameItem = await submissionIdConflict(env, "drp_global000001", { "item-1": "sub-global-1" });
  assert.equal(sameItem, null, "same order and item re-proof is legitimate");
  const fresh = await submissionIdConflict(env, "drp_global000002", { "item-9": "sub-fresh-9" });
  assert.equal(fresh, null);
});

test("5b asserted-link proof is submitted, never receipt_verified; binding atomic", async () => {
  const { env, db } = makeEnv();
  const agent = await seedAgent(db, "agent-proof-audit");
  await seedOrder(db, "drp_proofaudit01");
  db.prepare(`INSERT INTO permission_routes
    (id, category, employer_name, role_title, channel_type, endpoint_url, evidence_url,
     status, terms_status, permission_basis, evidence_expires_at, buyer_action_required, per_buyer_cap)
    VALUES ('audit-public-route', 'job-application-operator', 'Example', 'Growth engineer',
     'form', 'https://example.org/apply', 'https://example.org/terms', 'launchable',
     'permitted', 'public_posting_instruction', ?, 0, 10)`)
    .run(new Date(Date.now() + 86400000).toISOString());
  await claimAndAck(env, agent, "agent-proof-audit", "drp_proofaudit01");
  const batch = await tool(env, agent, "prepare_batch", {
    id: "drp_proofaudit01", title: "Route batch", summary: "One public route application item prepared for exact submission to the named destination",
    agent_id: "agent-proof-audit",
    items: [{ id: "route-item-1", kind: "application", title: "Growth engineer application",
      destination: "https://example.org/apply", detail: "Exact public application prepared for submission.",
      access_scenario: "public_no_login", access_basis: "Public form checked, no account or login",
      destination_terms_status: "permitted", permission_route_id: "audit-public-route",
      recipient: "Locin hiring team", source_url: "https://example.org/jobs/growth",
      eligibility_basis: "Role matches buyer experience and remote location" }] });
  assert.equal(batch.ok, true, JSON.stringify(batch));
  const proof = await tool(env, agent, "upload_proof", {
    id: "drp_proofaudit01", title: "Submission receipt",
    detail: "Destination confirmed receipt with reference details recorded here.",
    link: "https://example.org/receipt/abc", batch_id: batch.batch.id,
    item_ids: ["route-item-1"], submission_id: "sub-asserted-1",
    agent_id: "agent-proof-audit" });
  assert.equal(proof.ok, true, JSON.stringify(proof));
  const proofRow = db.prepare("SELECT * FROM outcome_proof WHERE order_id = 'drp_proofaudit01'").get();
  assert.equal(proofRow.verification_state, "asserted_link");
  assert.equal(proofRow.submission_id, "sub-asserted-1");
  assert.equal(proofRow.proof_kind, "submission");
  assert.deepEqual(JSON.parse(proofRow.item_ids_json), ["route-item-1"]);
  const registry = db.prepare("SELECT * FROM submission_id_registry WHERE submission_id = 'sub-asserted-1'").get();
  assert.equal(registry.order_id, "drp_proofaudit01");
  assert.equal(registry.item_id, "route-item-1");
  const ledger = db.prepare("SELECT * FROM supply_ledger WHERE order_id = 'drp_proofaudit01'").all();
  assert.equal(ledger.length, 1, JSON.stringify(ledger));
  assert.equal(ledger[0].event_type, "submitted", "asserted link is not receipt_verified");
  assert.equal(ledger[0].counted_as_submitted, 0);
  const work = db.prepare("SELECT stage, submission_id, proof_id FROM work_items WHERE order_id = 'drp_proofaudit01' AND item_key = 'route-item-1'").get();
  assert.equal(work.stage, "submitted");
  assert.equal(work.proof_id, proofRow.id);
  // Window completed by full-coverage proof: marker stamped.
  const order = db.prepare("SELECT status, window_completed_at FROM outcome_orders WHERE id = 'drp_proofaudit01'").get();
  assert.equal(order.status, "proof_ready");
  assert.ok(order.window_completed_at, "proof_ready completion stamps marker");
});

test("5c atomic proof batch rolls back whole binding on ledger failure", async () => {
  const { env, db } = makeEnv();
  const agent = await seedAgent(db, "agent-proof-atomic");
  await seedOrder(db, "drp_proofatomic1");
  await claimAndAck(env, agent, "agent-proof-atomic", "drp_proofatomic1");
  const batch = await tool(env, agent, "prepare_batch", {
    id: "drp_proofatomic1", title: "Atomic batch", summary: "One public application item prepared for exact submission to the named destination",
    agent_id: "agent-proof-atomic",
    items: [{ id: "atomic-item-1", kind: "application", title: "Atomic application",
      destination: "https://example.org/atomic", detail: "Exact public application prepared for submission.",
      access_scenario: "public_no_login", access_basis: "Public form checked, no account or login",
      destination_terms_status: "permitted", recipient: "Example hiring team",
      source_url: "https://example.org/jobs/atomic",
      eligibility_basis: "Role matches buyer experience and remote location" }] });
  assert.equal(batch.ok, true, JSON.stringify(batch));
  db.exec(`CREATE TRIGGER fail_work_item BEFORE UPDATE ON work_items
    WHEN NEW.item_key = 'atomic-item-1' AND NEW.stage = 'submitted'
    BEGIN SELECT RAISE(ABORT, 'forced ledger failure'); END;`);
  const proof = await tool(env, agent, "upload_proof", {
    id: "drp_proofatomic1", title: "Submission receipt",
    detail: "Destination confirmed receipt with reference details recorded here.",
    link: "https://example.org/receipt/atomic", batch_id: batch.batch.id,
    item_ids: ["atomic-item-1"], submission_id: "sub-atomic-1",
    agent_id: "agent-proof-atomic" });
  assert.equal(proof.ok, false, JSON.stringify(proof));
  assert.match(proof.error, /atomically/);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM outcome_proof WHERE order_id = 'drp_proofatomic1'").get().c, 0,
    "no unbound proof row survives rollback");
  assert.equal(db.prepare("SELECT COUNT(*) c FROM submission_id_registry WHERE submission_id = 'sub-atomic-1'").get().c, 0);
  const items = JSON.parse(db.prepare("SELECT items_json FROM outcome_batches WHERE id = ?").get(batch.batch.id).items_json);
  assert.notEqual(items[0].item_status, "submitted", "batch item not marked submitted");
});

test("6 heartbeat persistence errors fail explicitly", async () => {
  const { env, db } = makeEnv();
  const agent = await seedAgent(db, "agent-heartbeat-1");
  const okBeat = await tool(env, agent, "agent_heartbeat", { agent_id: "agent-heartbeat-1" });
  assert.equal(okBeat.ok, true, JSON.stringify(okBeat));
  const broken = { ...env, DB: {
    prepare: (sql) => {
      if (/INSERT INTO mcp_agents/i.test(sql)) throw new Error("forced presence failure");
      return env.DB.prepare(sql);
    },
    batch: env.DB.batch,
  } };
  const direct = await heartbeat(broken,
    { id: "agent-heartbeat-1", name: "agent-heartbeat-1", role: "worker" },
    "tools/call:agent_heartbeat", {});
  assert.equal(direct.ok, false);
  assert.match(direct.error, /persistence failed/);
  const failed = await tool(broken, agent, "agent_heartbeat", { agent_id: "agent-heartbeat-1" });
  assert.equal(failed.ok, false, JSON.stringify(failed));
  assert.match(failed.error, /Heartbeat was not recorded/);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM mcp_agents WHERE id = 'agent-heartbeat-1'").get().c, 1);
});

test("verify existing: Scholarship brief blocks assignment, complete brief assigns, idle plan", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-scholarship-1");
  await seedOrder(db, "drp_scholarbrief", "scholarship-operator", {
    pack: { study_level: "Masters degree" }, inputPackStatus: "missing" });
  await seedOrder(db, "drp_scholarready", "scholarship-operator", {});
  // Idle prepared item on the ready order's batch.
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('batch-idle-1', 'drp_scholarready', 1, 'Idle batch', 'Prepared', 1, 'approved', ?, ?)`)
    .run(minsAgo(30 * 60), JSON.stringify([{ id: "idle-1", title: "Idle scholarship",
      item_status: "approved", prepared_at: minsAgo(30 * 60) }]));
  const sweep = await sweepExecutionCleanup(env, { limit: 50 });
  assert.equal(sweep.ok, true, JSON.stringify(sweep).slice(0, 400));
  const briefOrder = db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id = 'drp_scholarbrief'").get();
  assert.equal(briefOrder.assigned_agent_id, null, "incomplete Scholarship brief never assigns");
  assert.ok(sweep.briefAsksRecorded >= 1, "structured brief ask recorded inside Dropimus");
  const readyOrder = db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id = 'drp_scholarready'").get();
  assert.equal(readyOrder.assigned_agent_id, "agent-scholarship-1",
    "complete Scholarship brief assigns to connected agent");
  assert.ok(sweep.replacementPlan.some((i) => i.itemId === "idle-1" && i.idleState === "replace_or_submit"),
    "idle prepared item surfaces with replacement action");
  const plan = preparedReplacementPlan([{ id: "x", status: "prepared", preparedAt: minsAgo(30 * 60) }]);
  assert.equal(plan[0].idleState, "replace_or_submit");
  const receipt = receiptRefundProof({ refund_status: "queued" },
    [{ proofKind: "submission", submissionId: "sub-1" },
     { proofKind: "customer_attested", submissionId: "customer_attested:b:i" }]);
  assert.equal(receipt.receiptBoundSubmitted, 1);
  assert.equal(receipt.customerAttestedSeparate, 1);
  assert.equal(receipt.refundStatus, "queued");
});
