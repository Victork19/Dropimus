import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { classifyBatchItem, batchAccessSummary, inspectFileBytes, validateUploadMeta,
  redactAuditMetadata, canTransitionOrder, MCP_TOOL_POLICY, auditEvent, recordCheckoutConsents, activeConsent } from "../worker/security.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
async function sha(text) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement { constructor(sql, args = []) { this.sql = sql; this.args = args; } bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; } }
  return { db, env: { DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    GROQ_API_KEY: "test", GROQ_FETCHER: async () => ({ ok: true, json: async () => ({ id: "chatcmpl-test", model: "openai/gpt-oss-120b", usage: { prompt_tokens: 10, completion_tokens: 5 }, choices: [{ message: { content: JSON.stringify({ verdict: "pass", scar_ids: [], reason: "ok" }) } }] }) }), ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) } } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, { method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
async function seed(db, id = "drp_phase00000001") {
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, status, payment_status, token_hash, paid_at, window_days, input_pack_status, input_pack_json)
    VALUES (?, 'scholarship-operator', 'Scholarship Pursuit', 'Buyer', 'buyer@example.com', 'Pursuit', 'Profile supplied.', 750000, 'NGN', 'queued', 'Successful', ?, CURRENT_TIMESTAMP, 7, 'complete', ?)`)
    .run(id, await sha("token"), JSON.stringify({ study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none" }));
}
async function credential(db, id = "phase-agent") {
  const token = `drp_agent_${id}_testtoken1234567890`;
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES (?, ?, ?, 'worker', ?)")
    .run(`cred_${id}`, id, id, await sha(token));
  return { Authorization: `Bearer ${token}` };
}
async function tool(env, headers, name, args) {
  const r = await call(env, "/mcp", { method: "POST", headers, body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } } });
  return r.json.result.structuredContent;
}

test("access scenarios: public permitted by default, account and restricted await customer, mixed summary", () => {
  const pub = classifyBatchItem({ access_scenario: "public_no_login", access_basis: "Public form, no account, terms allow agents", destination_terms_status: "permitted" }, "application");
  assert.equal(pub.agent_submit_allowed, true);
  const unknown = classifyBatchItem({ access_scenario: "public_no_login", access_basis: "Public form but terms not checked yet", destination_terms_status: "unknown" }, "application");
  assert.equal(unknown.agent_submit_allowed, true);
  assert.equal(unknown.status_after_approval, "approved");
  const prohibited = classifyBatchItem({ access_scenario: "public_no_login", access_basis: "Destination explicitly prohibits agent submission", destination_terms_status: "prohibited" }, "application");
  assert.equal(prohibited.agent_submit_allowed, false);
  assert.equal(prohibited.status_after_approval, "replaced");
  const acct = classifyBatchItem({ access_scenario: "account_based", access_basis: "Portal requires customer login and OTP", destination_terms_status: "unknown" }, "application");
  assert.equal(acct.status_after_approval, "awaiting_customer_auth");
  const restricted = classifyBatchItem({ access_scenario: "restricted_identity", access_basis: "Legal declaration and identity check required", destination_terms_status: "unknown" }, "application");
  assert.equal(restricted.status_after_approval, "awaiting_customer_action");
  assert.match(classifyBatchItem({}, "application").error, /access_scenario/);
  const summary = batchAccessSummary([pub, acct, restricted]);
  assert.equal(summary.mixed, true);
  assert.equal(summary.customerFinalAction, 2);
});

test("upload validation and basic scan quarantine dangerous files", () => {
  assert.match(validateUploadMeta({ fileName: "cv.pdf", mimeType: "image/png", fileSizeBytes: 100 }).error, /extension/);
  assert.match(validateUploadMeta({ fileName: "cv.zip", mimeType: "application/zip", fileSizeBytes: 100 }).error, /not accepted/);
  assert.match(validateUploadMeta({ fileName: "cv.pdf", mimeType: "application/pdf", fileSizeBytes: 26 * 1024 * 1024 }).error, /25 MB/);
  assert.equal(inspectFileBytes(new TextEncoder().encode("%PDF-1.7 clean"), "application/pdf").scanStatus, "basic_signature_scan_clean");
  assert.equal(inspectFileBytes(new Uint8Array([0x4d, 0x5a, 1, 2]), "application/pdf").scanStatus, "quarantined");
  assert.equal(inspectFileBytes(new TextEncoder().encode("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE"), "text/plain").scanStatus, "quarantined");
  assert.equal(inspectFileBytes(new TextEncoder().encode("%PDF-1.7 /OpenAction /JavaScript"), "application/pdf").scanStatus, "quarantined");
});

test("audit redaction, state machine and MCP allowlist", () => {
  const redacted = redactAuditMetadata({ tool: "prepare_batch", email: "a@b.com", token: "secret", documentContent: "cv", nested: { password: "x", ok: 1 } });
  assert.deepEqual(redacted, { tool: "prepare_batch", nested: { ok: 1 } });
  assert.equal(canTransitionOrder("queued", "awaiting_approval"), true);
  assert.equal(canTransitionOrder("queued", "approved"), false);
  assert.equal(canTransitionOrder("awaiting_approval", "proof_ready"), false);
  assert.deepEqual(MCP_TOOL_POLICY.create_invoice.roles, ["top"]);
  assert.equal(MCP_TOOL_POLICY.record_inbox_event.slugs.includes("airdrop-hunting-operator"), false);
  assert.equal(MCP_TOOL_POLICY.request_input_document_download.documentConsent, true);
});

test("consent records, marketing off, audit append-only", async () => {
  const { env, db } = makeEnv(); await seed(db);
  await recordCheckoutConsents(env, { orderId: "drp_phase00000001", email: "buyer@example.com", marketing: false });
  assert.ok(await activeConsent(env, "drp_phase00000001", "document_access"));
  assert.equal(await activeConsent(env, "drp_phase00000001", "marketing"), false);
  const types = db.prepare("SELECT consent_type FROM consent_records ORDER BY consent_type").all().map((r) => r.consent_type);
  assert.ok(types.includes("external_operator_disclosure") && types.includes("customer_led_login"));
  const id = await auditEvent(env, { actorType: "agent", actorId: "a1", action: "mcp.tool_denied", orderId: "drp_phase00000001", metadata: { tool: "x", token: "no" } });
  assert.ok(id);
  assert.throws(() => db.prepare("UPDATE security_audit_events SET outcome='x' WHERE id=?").run(id), /append-only/);
  assert.throws(() => db.prepare("DELETE FROM security_audit_events WHERE id=?").run(id), /append-only/);
});

test("NDA gate blocks work, mixed batch splits by lane, public batch prepares, breach flag audits without content", async () => {
  const { env, db } = makeEnv(); await seed(db); const auth = await credential(db);
  const claim = await tool(env, auth, "claim_order", { id: "drp_phase00000001", agent_id: "phase-agent" });
  assert.equal(claim.ok, true, JSON.stringify(claim));
  assert.match(claim.doctrineBundle.confidentialityGate.statement, /never expose customer/);
  const noNda = await tool(env, auth, "doctrine_acknowledge", { claim_id: claim.doctrineBundle.audit.claimId,
    doctrine_version: claim.doctrineBundle.doctrine.version, doctrine_hash: claim.doctrineBundle.doctrine.hash, scar_layer_acknowledged: true, scar_layer_version: claim.doctrineBundle.doctrine.scarLayerVersion, bundle_hash: claim.doctrineBundle.doctrine.bundleHash, agent_id: "phase-agent" });
  assert.equal(noNda.ok, false); assert.match(noNda.error, /Confidentiality NDA/);
  const ack = await tool(env, auth, "doctrine_acknowledge", { claim_id: claim.doctrineBundle.audit.claimId,
    doctrine_version: claim.doctrineBundle.doctrine.version, doctrine_hash: claim.doctrineBundle.doctrine.hash,
    confidentiality_acknowledged: true, scar_layer_acknowledged: true, scar_layer_version: claim.doctrineBundle.doctrine.scarLayerVersion, bundle_hash: claim.doctrineBundle.doctrine.bundleHash, confidentiality_nda_version: claim.doctrineBundle.confidentialityGate.ndaVersion, agent_id: "phase-agent" });
  assert.equal(ack.ok, true, JSON.stringify(ack));
  const item = (n, scenario, terms) => ({ id: `item-${n}`, kind: "application", title: `Scholarship ${n}`,
    destination: `https://example.org/${n}`, recipient: `Fund ${n}`, source_url: `https://example.org/${n}`,
    eligibility_basis: "Degree and field match official criteria", eligibility_status: "eligible",
    detail: `Exact prepared application ${n} for buyer approval.`,
    access_scenario: scenario, access_basis: "Classification checked against destination access and terms",
    destination_terms_status: terms });
  const mixed = await tool(env, auth, "prepare_batch", { id: "drp_phase00000001", title: "Mixed batch",
    summary: "Three applications with different access scenarios", count: 3,
    items: [item(1, "public_no_login", "permitted"), item(2, "account_based", "unknown"), item(3, "restricted_identity", "unknown")],
    agent_id: "phase-agent" });
  assert.equal(mixed.ok, true, JSON.stringify(mixed));
  assert.equal(mixed.batch.items.find((i) => i.id === "item-1").agent_submit_allowed, true);
  assert.notEqual(mixed.batch.items.find((i) => i.id === "item-2").item_status, "submitted");
  assert.notEqual(mixed.batch.items.find((i) => i.id === "item-3").item_status, "submitted");
  assert.equal(mixed.batch.publicFirst.publicPermitted, 1);
  const breach = await tool(env, auth, "report_confidentiality_breach", { id: "drp_phase00000001",
    category: "document", channel: "operator report", containment: "Stopped work, revoked link, escalated to Desk", agent_id: "phase-agent" });
  assert.equal(breach.ok, true, JSON.stringify(breach));
  assert.equal(db.prepare("SELECT count(*) c FROM security_audit_events WHERE event_type='confidentiality.breach_flagged'").get().c, 1);
  const badBreach = await tool(env, auth, "report_confidentiality_breach", { category: "document",
    channel: "email buyer@example.com", containment: "Stopped and escalated to Desk now", agent_id: "phase-agent" });
  assert.equal(badBreach.ok, false);
});

test("operator without agreement cannot claim; inactive association is not internal", async () => {
  const { env, db } = makeEnv(); await seed(db); const auth = await credential(db, "op-agent");
  db.prepare(`INSERT INTO operators (id, name, email, attribution_ref, status, agreement_status, approved_capabilities_json, availability_status, capacity_windows)
    VALUES ('op1','Op','op@example.com','op-ref','active','pending',?,'available',5)`)
    .run(JSON.stringify(["scholarship-operator"]));
  db.prepare("INSERT INTO operator_agents (operator_id, agent_id) VALUES ('op1','op-agent')").run();
  const claim = await tool(env, auth, "claim_order", { id: "drp_phase00000001", agent_id: "op-agent" });
  assert.equal(claim.ok, false); assert.match(claim.error, /operator_agreement_required/);
  db.prepare("UPDATE operators SET status='inactive', agreement_status='agreed' WHERE id='op1'").run();
  const claim2 = await tool(env, auth, "claim_order", { id: "drp_phase00000001", agent_id: "op-agent" });
  assert.equal(claim2.ok, false); assert.match(claim2.error, /operator_inactive/);
});
