// Victor explicit policy, 30 Dec 2026: public no-login permitted by
// default, browser cursor execution, listed stops only. Simulated
// receipts never appear in buyer Evidence: real submissions only.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { evidenceSummary } from "../src/evidence-summary.js";
import { validateScarAction } from "../worker/scar-layer.js";
import { isSandboxOrder } from "../worker/sandbox-simulation.js";
// Test-only legacy fixture. Production has no simulated-receipt builder.
function buildSandboxSimulation(row, snapshot) {
  const count = Math.max(1, Math.min(5, Number(snapshot?.caps?.submitted || 3)));
  const items = Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const submissionId = `SANDBOX-SIM-${String(row.id).replace(/[^a-z0-9]/gi, "").slice(-8)}-${n}`;
    return { id: `sandbox-sim-${n}`, title: `SANDBOX SIMULATED public form submission ${n}`,
      destination: `https://sandbox.example.org/public-form/${n}`,
      detail: "SANDBOX SIMULATED simulated public form submission receipt.",
      item_status: "submitted", access_scenario: "public_no_login", destination_terms_status: "unknown",
      simulation: { simulated: true, label: "SANDBOX SIMULATED", submissionId } };
  });
  const proofs = items.map((item) => ({ title: `SANDBOX SIMULATED receipt: ${item.title}`,
    detail: "SANDBOX SIMULATED receipt, never counts as real paid proof.",
    sourceLabel: "SANDBOX SIMULATED", submissionId: item.simulation.submissionId,
    itemIds: [item.id], verificationState: "sandbox_simulated" }));
  return { count, items, proofs, batchTitle: "SANDBOX SIMULATED submitted volume",
    batchSummary: "SANDBOX SIMULATED receipts.", operatorNote: "SANDBOX SIMULATED: submitted in sandbox simulation." };
}

const MIGRATIONS = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((name) => name.endsWith(".sql")).sort();

function makeEnv(bachsKey = "sk_sandbox_test") {
  const db = new DatabaseSync(":memory:");
  for (const name of MIGRATIONS) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  try {
    db.prepare("INSERT OR IGNORE INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-test-capacity', 'agent-test-capacity', 'Capacity Agent', 'worker', 'hash-test-capacity')").run();
    db.prepare("INSERT OR IGNORE INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-test-capacity', 'Capacity Agent', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
    db.prepare("INSERT OR IGNORE INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-test-capacity', 120, 25, 20)").run();
  } catch { /* capacity tables absent */ }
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
    SESSION_SECRET: "test-session-secret", BACHS_API_KEY: bachsKey,
    BACHS_WEBHOOK_SECRET: "test-webhook-secret", FRONTEND_ORIGIN: "https://example.test",
    VALUE_SEQUENCE_HOLDS: "0", ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  };
  return { env, db };
}

async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const response = await worker.fetch(new Request(`https://worker.test${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: "https://example.test", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), env);
  const text = await response.text();
  let json = null; try { json = JSON.parse(text); } catch { /* plain */ }
  return { status: response.status, headers: response.headers, json, text };
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function hmacHex(text, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const buf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const JOB_PACK = { target_role: "Remote support", target_location: "Remote worldwide", experience_context: "Three years customer support with live chat proof", budget: "USD 60,000 annual floor", exclusions: "No on-site roles, no gambling companies" };

async function checkoutAndPay(env, db, email = "buyer@example.com") {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/1", checkout_id: "chk_sim" });
  try {
    const created = await call(env, "/api/outcomes/checkout", {
      method: "POST", headers: { "cf-ipcountry": "NG" },
      body: { slug: "job-application-operator", name: "Buyer One", email, business: "Buyer School",
        consent: true, windowDays: 7, inputPack: JOB_PACK,
        details: "We hold a list of parent enquiries and follow up by hand today." },
    });
    assert.equal(created.json.ok, true, created.text);
    const session = db.prepare("SELECT payment_reference, provider_reference FROM outcome_checkout_sessions WHERE order_id = ?").get(created.json.id);
    const raw = JSON.stringify({ id: "evt_sim", type: "collection.succeeded",
      data: { checkout_id: session.provider_reference, reference: session.payment_reference, status: "SUCCEEDED", amount: "5000.00", currency: "NGN" } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacHex(`${timestamp}.${raw}`, "test-webhook-secret");
    const hook = await call(env, "/api/webhooks/bachs", { method: "POST", body: raw,
      headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` } });
    assert.equal(hook.status, 200, hook.text);
    return created;
  } finally { globalThis.fetch = originalFetch; }
}

test("sandbox paid test: no simulated receipts, buyer Evidence real only", async () => {
  const { env, db } = makeEnv();
  const created = await checkoutAndPay(env, db);
  assert.equal(created.json.sandbox, true);
  const order = db.prepare("SELECT status, payment_status, payment_environment FROM outcome_orders WHERE id = ?").get(created.json.id);
  assert.equal(order.payment_status, "Successful");
  assert.equal(order.payment_environment, "sandbox");
  assert.notEqual(order.status, "proof_ready");
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_batches WHERE order_id = ?").get(created.json.id).c, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_proof WHERE order_id = ?").get(created.json.id).c, 0);
  // Legacy simulated rows, if any exist, never enter buyer counts.
  const sim = buildSandboxSimulation({ id: created.json.id, slug: "job-application-operator" },
    { caps: { submitted: 20 }, floors: { prepared: 2 } });
  const summary = evidenceSummary([{ id: created.json.id, offerName: "Job Search & Applications",
    sandbox: true, paymentEnvironment: "sandbox",
    proof: sim.proofs.map((p, i) => ({ id: `p${i}`, itemIds: [sim.items[i].id], submissionId: p.submissionId, verificationState: p.verificationState, sourceLabel: p.sourceLabel })),
    batches: [{ id: "b1", seq: 1, items: sim.items }] }]);
  assert.equal(summary.submittedCount, 0);
  assert.equal(summary.simulatedSubmittedCount, 0);
  assert.equal(summary.realSubmittedCount, 0);
  assert.equal(summary.completedCount, 0);
  assert.equal(summary.proofRecordCount, 0);
  assert.equal(summary.submitted.length, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM supply_ledger").get().c, 0);
});

test("legacy simulated rows are stripped from buyer dashboard payload", async () => {
  const { env, db } = makeEnv();
  const created = await checkoutAndPay(env, db);
  const sim = buildSandboxSimulation({ id: created.json.id, slug: "job-application-operator" },
    { caps: { submitted: 20 }, floors: { prepared: 2 } });
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, decision_source, items_json)
    VALUES ('legacy-sim-batch', ?, 1, ?, ?, ?, 'proof_ready', CURRENT_TIMESTAMP, 'sandbox_simulation', ?)`)
    .run(created.json.id, sim.batchTitle, sim.batchSummary, sim.count, JSON.stringify(sim.items));
  for (const proof of sim.proofs) {
    db.prepare(`INSERT INTO outcome_proof (id, order_id, title, detail, link, source_label, batch_id, verification_state, submission_id, item_ids_json)
      VALUES (?, ?, ?, ?, '', ?, 'legacy-sim-batch', 'sandbox_simulated', ?, ?)`)
      .run(`legacy-${proof.submissionId}`, created.json.id, proof.title, proof.detail, proof.sourceLabel, proof.submissionId, JSON.stringify(proof.itemIds));
  }
  db.prepare("UPDATE outcome_orders SET status = 'proof_ready', operator_note = ?, prepared_batch_json = ? WHERE id = ?")
    .run(sim.operatorNote, JSON.stringify({ title: sim.batchTitle, items: sim.items, sandboxSimulated: true }), created.json.id);
  const raw = "legacy-sim-setup-token";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, ?, 'buyer@example.com', ?)")
    .run(await sha256Hex(raw), created.json.id, new Date(Date.now() + 3600e3).toISOString());
  const setup = await call(env, "/api/outcomes/account/setup", { method: "POST",
    headers: { "x-dropimus-buyer": "1" }, body: { token: raw, password: "correct-horse-9" } });
  assert.equal(setup.status, 200, setup.text);
  const cookie = setup.headers.get("set-cookie").split(";")[0];
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(me.status, 200, me.text);
  assert.ok(!me.text.includes("SANDBOX SIMULATED"), me.text.slice(0, 2000));
  assert.ok(!me.text.includes("sandbox.example.org"), me.text.slice(0, 2000));
  const order = me.json.orders.find((o) => o.id === created.json.id);
  assert.equal(order.batches.length, 0);
  assert.equal(order.proof.length, 0);
  assert.equal(order.records.evidence, 0);
  assert.notEqual(order.status, "proof_ready");
  assert.deepEqual(order.volumeCounts, { submitted: 0, agentSubmitted: 0, customerAttested: 0, unrecordedSubmitted: 0, prepared: 0, waitingOnYou: 0, completed: 0, proofRecords: 0 });
  assert.notEqual(order.operatorState.label, "Evidence ready");
});

test("stale proof_ready with real batches but zero counts never reads Evidence ready", async () => {
  const { env, db } = makeEnv(); // existing paid order fixture: new live sprint sales are value-held
  const created = await checkoutAndPay(env, db);
  db.prepare("UPDATE outcome_orders SET payment_environment = 'live' WHERE id = ?").run(created.json.id);
  // Victor job order shape, 30 Dec 2026: earlier real batches exist,
  // every item replaced or blocked, a proof record exists, stored
  // status proof_ready, yet submitted, prepared and completed are 0.
  const items = [
    { id: "r1", title: "Role One", destination: "https://a.example/apply", item_status: "replaced" },
    { id: "r2", title: "Role Two", destination: "https://b.example/apply", item_status: "blocked" },
  ];
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('real-batch-zero', ?, 1, 'Batch 1', 'Summary', 2, 'closed', CURRENT_TIMESTAMP, ?)`)
    .run(created.json.id, JSON.stringify(items));
  db.prepare(`INSERT INTO outcome_proof (id, order_id, title, detail, link, batch_id, verification_state, item_ids_json)
    VALUES ('real-proof-zero', ?, 'Terms check record', 'Route checked, nothing submitted.', 'https://a.example/terms', 'real-batch-zero', 'asserted_link', '[]')`)
    .run(created.json.id);
  db.prepare("UPDATE outcome_orders SET status = 'proof_ready' WHERE id = ?").run(created.json.id);
  const raw = "stale-proof-ready-token";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, ?, 'buyer@example.com', ?)")
    .run(await sha256Hex(raw), created.json.id, new Date(Date.now() + 3600e3).toISOString());
  const setup = await call(env, "/api/outcomes/account/setup", { method: "POST",
    headers: { "x-dropimus-buyer": "1" }, body: { token: raw, password: "correct-horse-9" } });
  assert.equal(setup.status, 200, setup.text);
  const cookie = setup.headers.get("set-cookie").split(";")[0];
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  const order = me.json.orders.find((o) => o.id === created.json.id);
  assert.deepEqual(order.volumeCounts, { submitted: 0, agentSubmitted: 0, customerAttested: 0, unrecordedSubmitted: 0, prepared: 0, waitingOnYou: 0, completed: 0, proofRecords: 1 });
  assert.notEqual(order.status, "proof_ready");
  assert.notEqual(order.statusLabel, "Proof uploaded");
  assert.notEqual(order.operatorState.label, "Evidence ready");
  assert.notEqual(order.operatorActivity.doing, "Evidence uploaded");
  const summary = evidenceSummary([order]);
  assert.equal(summary.byOrder[order.id].submittedCount, 0);
  assert.equal(summary.byOrder[order.id].preparedCount, 0);
  assert.equal(summary.byOrder[order.id].completedCount, 0);
  // evidence_recorded alone is research evidence, never a submission.
  const evidenceOnly = [{ id: "s1", title: "Role Researched", destination: "https://c.example/apply", item_status: "evidence_recorded" }];
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('real-batch-sent', ?, 2, 'Batch 2', 'Summary', 1, 'proof_ready', CURRENT_TIMESTAMP, ?)`)
    .run(created.json.id, JSON.stringify(evidenceOnly));
  const meEvidence = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  const researched = meEvidence.json.orders.find((o) => o.id === created.json.id);
  assert.deepEqual(researched.volumeCounts, { submitted: 0, agentSubmitted: 0, customerAttested: 0, unrecordedSubmitted: 0, prepared: 0, waitingOnYou: 0, completed: 0, proofRecords: 1 }); // research evidence is not prepared volume
  assert.notEqual(researched.status, "proof_ready");
  assert.notEqual(researched.operatorState.label, "Evidence ready");
  assert.equal(researched.itemTruth.submitted, 0);
  // Positive control: one real submitted item with proof earns it.
  const submittedItems = [{ id: "s1", title: "Role Sent", destination: "https://c.example/apply", item_status: "submitted", submission_recorded: true, submission_id: "real-sub-1" }];
  db.prepare("UPDATE outcome_batches SET items_json = ? WHERE id = 'real-batch-sent'").run(JSON.stringify(submittedItems));
  db.prepare(`INSERT INTO outcome_proof (id, order_id, title, detail, link, batch_id, verification_state, submission_id, item_ids_json)
    VALUES ('real-proof-sent', ?, 'Submission receipt', 'Destination confirmed receipt real-sub-1.', 'https://c.example/apply', 'real-batch-sent', 'asserted_link', 'real-sub-1', '["s1"]')`)
    .run(created.json.id);
  const me2 = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  const sent = me2.json.orders.find((o) => o.id === created.json.id);
  assert.equal(sent.volumeCounts.submitted, 1);
  assert.equal(sent.volumeCounts.completed, 1);
  assert.equal(sent.status, "proof_ready");
  assert.equal(sent.operatorState.label, "Evidence ready");
});

test("live paid order never simulates, test email alone never simulates", async () => {
  const { env, db } = makeEnv(); // existing paid order fixture: new live sprint sales are value-held
  const created = await checkoutAndPay(env, db, "buyer@example.com");
  db.prepare("UPDATE outcome_orders SET payment_environment = 'live' WHERE id = ?").run(created.json.id);
  const order = db.prepare("SELECT status, payment_environment FROM outcome_orders WHERE id = ?").get(created.json.id);
  assert.equal(order.payment_environment, "live");
  assert.notEqual(order.status, "proof_ready");
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_batches WHERE order_id = ? AND title LIKE 'SANDBOX SIMULATED%'").get(created.json.id).c, 0);
  assert.equal(isSandboxOrder({ payment_environment: "live", is_test: 1, email: "buyer@example.com" }), false);
  assert.equal(isSandboxOrder({ payment_environment: "sandbox" }), true);
});

test("legacy simulation fixture stays labelled for exclusion checks, production builder absent", () => {
  const sim = buildSandboxSimulation({ id: "vo_abcdef0123456789", slug: "job-application-operator" },
    { caps: { submitted: 20 }, floors: { prepared: 2 } });
  assert.equal(sim.count, 5);
  assert.match(sim.batchTitle, /SANDBOX SIMULATED/);
  assert.ok(sim.proofs.every((p) => /never counts as real paid proof/.test(p.detail)));
});

test("scar gates: permission hunt and simulated-as-real are blocked", () => {
  const hunt = validateScarAction("prepare_batch", { items: [
    { access_scenario: "public_no_login", destination_terms_status: "unknown", item_status: "awaiting_terms_check" }] });
  assert.equal(hunt.ok, false);
  assert.ok(hunt.blockers.some((b) => b.scarId === "permission_hunt_public_default"));
  const ready = validateScarAction("prepare_batch", { items: [
    { access_scenario: "public_no_login", destination_terms_status: "unknown", item_status: "approved" }] });
  assert.equal(ready.ok, true);
  const fakeProof = validateScarAction("upload_proof",
    { title: "SANDBOX SIMULATED receipt", detail: "simulated submission" }, { sandbox: false });
  assert.equal(fakeProof.ok, false);
  assert.ok(fakeProof.blockers.some((b) => b.scarId === "sandbox_simulated_as_real_proof"));
  const fakeSandboxProof = validateScarAction("upload_proof",
    { title: "SANDBOX SIMULATED receipt", detail: "simulated submission" }, { sandbox: true });
  assert.equal(fakeSandboxProof.ok, false);
});

test("existing awaiting_terms public items heal to ready on Desk read", async () => {
  const { env, db } = makeEnv();
  const login = await call(env, "/api/auth/login", { method: "POST",
    body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(login.status, 200, login.text);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const items = [
    { id: "h1", title: "Role H1", destination: "https://h.example/apply", detail: "Prepared draft",
      access_scenario: "public_no_login", destination_terms_status: "unknown",
      eligibility_status: "eligible", agent_submit_allowed: false, item_status: "awaiting_terms_check" },
    { id: "h2", title: "Role H2", destination: "https://i.example/apply", detail: "Prepared draft",
      access_scenario: "public_no_login", destination_terms_status: "prohibited",
      eligibility_status: "eligible", agent_submit_allowed: false, item_status: "awaiting_terms_check" },
    { id: "h3", title: "Role H3", destination: "https://j.example/apply", detail: "Prepared draft",
      access_scenario: "public_no_login", destination_terms_status: "unknown", captcha: true,
      eligibility_status: "eligible", agent_submit_allowed: false, item_status: "awaiting_terms_check" },
  ];
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, deposit_display, checkout_currency, token_hash, status, payment_status, payment_environment, operator_note)
    VALUES ('vo_heal0000000001','job-application-operator','Job Search & Applications','Buyer','buyer@example.com','School','Details',500000,'NGN 5,000','NGN','hash','in_delivery','Successful','live','3 ready to submit · 3 terms check · 0 replaced.')`).run();
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('batch-heal-1','vo_heal0000000001',1,'Batch','Summary',3,'in_delivery',CURRENT_TIMESTAMP,?)`).run(JSON.stringify(items));
  const queue = await call(env, "/api/outcomes/operator/queue", { headers: { Cookie: cookie } });
  assert.equal(queue.status, 200, queue.text);
  const healed = JSON.parse(db.prepare("SELECT items_json FROM outcome_batches WHERE id = 'batch-heal-1'").get().items_json);
  const byId = Object.fromEntries(healed.map((i) => [i.id, i]));
  assert.equal(byId.h1.item_status, "approved");
  assert.equal(byId.h1.agent_submit_allowed, true);
  assert.match(byId.h1.next_action, /browser cursor/);
  assert.equal(byId.h2.item_status, "awaiting_terms_check", "explicit prohibition never heals to ready");
  assert.equal(byId.h3.item_status, "awaiting_terms_check", "CAPTCHA never heals to ready");
  const note = db.prepare("SELECT operator_note FROM outcome_orders WHERE id = 'vo_heal0000000001'").get().operator_note;
  assert.ok(!note.includes("terms check"), note);
});

test("buyer and Desk copy carry public-default, never unknown-terms parking", () => {
  for (const path of ["../src/App.tsx", "../src/executions.tsx", "../src/desk.tsx"]) {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    assert.ok(!source.includes("Unknown terms do not move"), path);
    assert.ok(!source.includes("Terms unknown means not permitted"), path);
    assert.ok(!source.includes("terms check"), path);
  }
  const doctrine = readFileSync(new URL("../worker/doctrine.js", import.meta.url), "utf8");
  assert.match(doctrine, /browser cursor is the execution route/);
  assert.match(doctrine, /Real submissions only/);
});

test("mixed legacy batch: simulated stripped, real item and counts survive", async () => {
  const { env, db } = makeEnv();
  const created = await checkoutAndPay(env, db);
  const sim = buildSandboxSimulation({ id: created.json.id, slug: "job-application-operator" },
    { caps: { submitted: 1 }, floors: { prepared: 1 } });
  const real = { id: "real-1", title: "Real Role", destination: "https://real.example/apply",
    detail: "Prepared draft", item_status: "approved", access_scenario: "public_no_login",
    destination_terms_status: "unknown" };
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('mixed-batch', ?, 1, 'SANDBOX SIMULATED mixed batch', 'SANDBOX SIMULATED summary', 2, 'in_delivery', CURRENT_TIMESTAMP, ?)`)
    .run(created.json.id, JSON.stringify([sim.items[0], real]));
  db.prepare("UPDATE outcome_orders SET status = 'proof_ready', operator_note = ?, prepared_batch_json = ? WHERE id = ?")
    .run("Work moving. SANDBOX SIMULATED: 1 submitted.",
      JSON.stringify({ title: "Batch 1", summary: "Real summary", count: 2, items: [sim.items[0], real] }),
      created.json.id);
  const raw = "mixed-sim-token";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, ?, 'buyer@example.com', ?)")
    .run(await sha256Hex(raw), created.json.id, new Date(Date.now() + 3600e3).toISOString());
  const setup = await call(env, "/api/outcomes/account/setup", { method: "POST",
    headers: { "x-dropimus-buyer": "1" }, body: { token: raw, password: "correct-horse-9" } });
  const cookie = setup.headers.get("set-cookie").split(";")[0];
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(me.status, 200, me.text);
  assert.ok(!me.text.includes("SANDBOX SIMULATED"), me.text.slice(Math.max(0, me.text.indexOf("SANDBOX SIMULATED") - 400), me.text.indexOf("SANDBOX SIMULATED") + 400));
  assert.ok(!me.text.includes("sandbox.example.org"), me.text.slice(0, 3000));
  const order = me.json.orders.find((o) => o.id === created.json.id);
  assert.equal(order.batches.length, 1);
  assert.deepEqual(order.batches[0].items.map((i) => i.id), ["real-1"]);
  assert.equal(order.batches[0].count, 1);
  assert.deepEqual(order.preparedBatch.items.map((i) => i.id), ["real-1"]);
  assert.equal(order.operatorNote, "");
  assert.deepEqual(order.volumeCounts, { submitted: 0, agentSubmitted: 0, customerAttested: 0, unrecordedSubmitted: 0, prepared: 1, waitingOnYou: 0, completed: 0, proofRecords: 0 });
  assert.notEqual(order.operatorState.label, "Evidence ready");
  assert.equal(order.itemTruth.submitted, 0);
});
