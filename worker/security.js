import { isD1Emergency } from "./d1-reads.js";
// Dropimus Phase 0 security controls. Preparation-first pilot only:
// no customer credential vault, no assisted-login secret plane.
export const SECURITY_POLICY_VERSION = "phase0-2026-12-30-public-default";
export const CONSENT_VERSION = "2026-12-30-public-default-browser-cursor";
export const CONSENT_DEFINITIONS = {
  processing_notice: "Dropimus processes the brief, documents and evidence supplied for this execution to research, prepare and submit public no-login work, which is permitted by default, through the browser cursor under standing authorization, pause only for explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account steps, and record proof.",
  standing_authorization: "The paid brief authorizes research, preparation and submission of public no-login work inside scope without a permission hunt and without per-site, per-item or per-batch approval prompts. Public no-login routes are permitted by default and agents submit through the browser cursor. This standing authorization applies to every Dropimus AI agent working the paid scope. Only explicit prohibition, CAPTCHA, legal declaration, signing, spend, restricted identity/account steps, material deviation and outside-brief work pause for the customer.",
  external_operator_disclosure: "An approved external operator and its assigned AI agent may process only the minimum brief and documents linked to this order, under confidentiality and no-reuse rules. A referral alone grants no document access.",
  document_access: "The assigned AI agent may access only documents uploaded to or explicitly linked to this order. Passwords, OTPs, recovery codes, seed phrases and private keys are never requested.",
  customer_led_login: "If a destination explicitly prohibits agent submission, or requires login, OTP, CAPTCHA, identity verification, signing, spend or a legal declaration, that item pauses or is replaced and the customer completes any restricted step themselves. Unknown terms alone never pause public no-login work. Prepared is not submitted.",
};
export const RETENTION_POLICY = {
  version: SECURITY_POLICY_VERSION,
  awaitingPutDays: 1,
  quarantinedDays: 7,
  inputDocumentsAfterCompletionDays: 90,
  evidenceAfterCompletionDays: 365,
  auditEventsDays: 730,
  consentRecordsDays: 730,
  paymentAccounting: "Retained for payment, tax, refund and dispute obligations; reviewed by owner before deletion.",
  backups: "Deletion removes live records and private objects first. Backup copies expire under provider backup retention and are not promised as instantly erased.",
};
export const ORDER_TRANSITIONS = {
  awaiting_payment: ["queued", "payment_failed"],
  payment_failed: ["awaiting_payment", "queued"],
  queued: ["agent_working", "needs_info", "awaiting_approval", "in_delivery"],
  agent_working: ["needs_info", "awaiting_approval", "in_delivery", "proof_ready"],
  awaiting_approval: ["approved", "rejected_by_user", "needs_info", "agent_working", "in_delivery"],
  approved: ["in_delivery", "proof_ready", "needs_info", "awaiting_approval"],
  in_delivery: ["proof_ready", "needs_info", "awaiting_approval"],
  proof_ready: ["agent_working", "needs_info", "awaiting_approval", "in_delivery"],
  needs_info: ["queued", "agent_working", "awaiting_approval", "approved", "in_delivery"],
  rejected_by_user: ["agent_working", "needs_info", "awaiting_approval", "in_delivery"],
};
export const canTransitionOrder = (from, to) => from === to || (ORDER_TRANSITIONS[from] || []).includes(to);

const SECRET_KEY = /(password|passwd|otp|one[_-]?time|secret|token|cookie|authorization|api[_-]?key|private[_-]?key|seed|recovery|session)/i;
export function redactAuditMetadata(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return null;
  if (typeof value === "string") return value.slice(0, 300);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redactAuditMetadata(item, depth + 1));
  if (typeof value !== "object") return String(value).slice(0, 120);
  const out = {};
  for (const [key, item] of Object.entries(value).slice(0, 30)) {
    if (SECRET_KEY.test(key) || /email|document|message|details|body|content/i.test(key)) continue;
    out[key.slice(0, 80)] = redactAuditMetadata(item, depth + 1);
  }
  return out;
}

const readyByDb = new WeakMap();
export async function ensureSecuritySchema(env) {
  if (!env?.DB || isD1Emergency(env)) return;
  if (readyByDb.has(env.DB)) return readyByDb.get(env.DB);
  const ready = (async () => {
    await env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS security_audit_events (
        id TEXT PRIMARY KEY, actor_type TEXT NOT NULL, actor_id TEXT, order_id TEXT,
        event_type TEXT NOT NULL, resource_type TEXT, resource_id TEXT,
        outcome TEXT NOT NULL, request_id TEXT, metadata_redacted TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_security_audit_order ON security_audit_events(order_id, created_at DESC)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_security_audit_actor ON security_audit_events(actor_type, actor_id, created_at DESC)"),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS consent_records (
        id TEXT PRIMARY KEY, account_id TEXT, order_id TEXT, customer_email_hash TEXT,
        consent_type TEXT NOT NULL, consent_version TEXT NOT NULL, purpose TEXT NOT NULL,
        scope TEXT, destination TEXT, granted_at TEXT NOT NULL, expires_at TEXT,
        revoked_at TEXT, source TEXT NOT NULL,
        UNIQUE(order_id, consent_type, consent_version, scope))`),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_consent_order ON consent_records(order_id, consent_type, revoked_at)"),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS document_order_links (
        document_id TEXT NOT NULL, order_id TEXT NOT NULL, account_id TEXT,
        linked_by TEXT NOT NULL, linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        revoked_at TEXT, PRIMARY KEY(document_id, order_id))`),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_document_links_order ON document_order_links(order_id, revoked_at)"),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS security_schema_state (
        key TEXT PRIMARY KEY, value TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS retention_requests (
        id TEXT PRIMARY KEY, account_id TEXT NOT NULL, request_type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'received', detail TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TEXT)`),
    ]);
    // Append-only audit for normal application roles. No update/delete path
    // is exposed; triggers make accidental mutation fail closed.
    const wanted = {
      buyer_document_uploads: [["detected_mime_type", "TEXT"], ["scan_status", "TEXT NOT NULL DEFAULT 'not_scanned'"], ["scan_detail", "TEXT"], ["classification", "TEXT NOT NULL DEFAULT 'confidential_document'"], ["retention_until", "TEXT"], ["deleted_at", "TEXT"]],
      outcome_proof: [["detected_mime_type", "TEXT"], ["scan_status", "TEXT NOT NULL DEFAULT 'not_scanned'"], ["scan_detail", "TEXT"], ["classification", "TEXT NOT NULL DEFAULT 'evidence'"], ["retention_until", "TEXT"], ["deleted_at", "TEXT"]],
      operators: [["agreement_version", "TEXT"], ["approved_at", "TEXT"], ["revoked_at", "TEXT"]],
    };
    const tables = Object.keys(wanted);
    const [, , ...infos] = await Promise.all([
      env.DB.prepare(`CREATE TRIGGER IF NOT EXISTS security_audit_no_update
        BEFORE UPDATE ON security_audit_events BEGIN SELECT RAISE(ABORT, 'security audit is append-only'); END`).run().catch(() => {}),
      env.DB.prepare(`CREATE TRIGGER IF NOT EXISTS security_audit_no_delete
        BEFORE DELETE ON security_audit_events BEGIN SELECT RAISE(ABORT, 'security audit is append-only'); END`).run().catch(() => {}),
      ...tables.map((table) => env.DB.prepare(`PRAGMA table_info(${table})`).all().catch(() => ({ results: [] }))),
    ]);
    const alters = [];
    tables.forEach((table, i) => {
      const existing = new Set((infos[i].results || []).map((row) => row.name));
      if (!existing.size) return;
      for (const [column, definition] of wanted[table])
        if (!existing.has(column)) alters.push(env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`));
    });
    if (alters.length) await Promise.allSettled(alters.map((stmt) => stmt.run()));
    // One-time legacy link snapshot: documents already visible across a
    // buyer account before Phase 0 stay available on orders that existed
    // then. Future orders require upload to that order or explicit link.
    const state = await env.DB.prepare("SELECT value FROM security_schema_state WHERE key = 'legacy_document_links_v1'").first().catch(() => null);
    if (!state) {
      await env.DB.prepare(`INSERT OR IGNORE INTO document_order_links (document_id, order_id, account_id, linked_by)
        SELECT d.id, o.id, COALESCE(d.account_id, o.account_id), 'legacy_phase0_snapshot'
        FROM buyer_document_uploads d JOIN outcome_orders o
          ON d.order_id = o.id OR (d.account_id IS NOT NULL AND d.account_id = o.account_id)
          OR lower(COALESCE((SELECT email FROM outcome_orders WHERE id = d.order_id), '')) = lower(o.email)
        WHERE d.status = 'confirmed'`).run().catch(() => {});
      await env.DB.prepare("INSERT OR IGNORE INTO security_schema_state (key, value) VALUES ('legacy_document_links_v1', CURRENT_TIMESTAMP)").run().catch(() => {});
    }
  })().catch((error) => { readyByDb.delete(env.DB); throw error; });
  readyByDb.set(env.DB, ready);
  return ready;
}

const randomId = (prefix) => prefix + [...crypto.getRandomValues(new Uint8Array(12))]
  .map((byte) => byte.toString(16).padStart(2, "0")).join("");
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text || "")));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
export async function auditEvent(env, event) {
  if (!env?.DB) return null;
  await ensureSecuritySchema(env);
  const id = randomId("aud_");
  await env.DB.prepare(`INSERT INTO security_audit_events
    (id, actor_type, actor_id, order_id, event_type, resource_type, resource_id, outcome, request_id, metadata_redacted)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, String(event.actorType || "system").slice(0, 40), event.actorId ? String(event.actorId).slice(0, 160) : null,
      event.orderId || null, String(event.eventType || event.action || "event").slice(0, 100),
      event.resourceType ? String(event.resourceType).slice(0, 80) : null,
      event.resourceId ? String(event.resourceId).slice(0, 160) : null,
      String(event.outcome || "allowed").slice(0, 40), event.requestId || null,
      JSON.stringify(redactAuditMetadata(event.metadata || {}))).run();
  return id;
}
export async function recordCheckoutConsents(env, { orderId, accountId = null, email, source = "checkout", marketing = false }) {
  await ensureSecuritySchema(env);
  const emailHash = await sha256Hex(String(email || "").trim().toLowerCase());
  const grantedAt = new Date().toISOString();
  for (const [type, purpose] of Object.entries(CONSENT_DEFINITIONS)) {
    await env.DB.prepare(`INSERT OR IGNORE INTO consent_records
      (id, account_id, order_id, customer_email_hash, consent_type, consent_version, purpose, scope, granted_at, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(randomId("con_"), accountId, orderId, emailHash, type, CONSENT_VERSION, purpose,
        type === "document_access" ? `order:${orderId}` : "execution", grantedAt, source).run();
  }
  await env.DB.prepare(`INSERT OR IGNORE INTO consent_records
    (id, account_id, order_id, customer_email_hash, consent_type, consent_version, purpose, scope, granted_at, revoked_at, source)
    VALUES (?, ?, ?, ?, 'marketing', ?, ?, 'marketing', ?, ?, ?)`)
    .bind(randomId("con_"), accountId, orderId, emailHash, CONSENT_VERSION,
      "Optional marketing messages. Separate from execution processing consent.",
      grantedAt, marketing ? null : grantedAt, source).run().catch(() => {});
  await auditEvent(env, { actorType: "customer", actorId: accountId || "checkout", orderId,
    eventType: "consent.recorded", resourceType: "order", resourceId: orderId,
    metadata: { consentVersion: CONSENT_VERSION, types: Object.keys(CONSENT_DEFINITIONS), marketing: Boolean(marketing) } });
}
export async function activeConsent(env, orderId, type) {
  await ensureSecuritySchema(env);
  const row = await env.DB.prepare(`SELECT * FROM consent_records WHERE order_id = ? AND consent_type = ?
    ORDER BY granted_at DESC, rowid DESC LIMIT 1`).bind(orderId, type).first().catch(() => null);
  if (!row) return null; // legacy order, no Phase 0 record yet
  if (row.revoked_at || (row.expires_at && row.expires_at <= new Date().toISOString())) return false;
  return row;
}

export const UPLOAD_LIMITS = { maxFileBytes: 25 * 1024 * 1024, maxFilesPerOrder: 20, maxBytesPerOrder: 100 * 1024 * 1024 };
export const UPLOAD_TYPES = {
  "application/pdf": ["pdf"], "image/png": ["png"], "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"], "image/gif": ["gif"], "text/plain": ["txt"],
  "text/csv": ["csv"], "application/json": ["json"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ["docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["xlsx"],
  "application/msword": ["doc"],
};
export function validateUploadMeta(meta) {
  const fileName = String(meta?.fileName || "").trim();
  const mimeType = String(meta?.mimeType || "").trim().toLowerCase();
  const size = Number(meta?.fileSizeBytes || 0);
  const extension = fileName.toLowerCase().split(".").pop();
  if (!fileName || fileName.includes("/") || fileName.includes("\\") || fileName === "." || fileName === "..")
    return { error: "File name must be a plain file name, not a path." };
  if (!UPLOAD_TYPES[mimeType]) return { error: "File type is not accepted. Upload PDF, image, text, CSV, JSON, DOC, DOCX or XLSX." };
  if (!UPLOAD_TYPES[mimeType].includes(extension))
    return { error: "File extension does not match its declared type." };
  if (!Number.isInteger(size) || size <= 0 || size > UPLOAD_LIMITS.maxFileBytes)
    return { error: "File must be larger than 0 bytes and no more than 25 MB." };
  return { ok: true };
}
const startsWith = (bytes, signature) => signature.every((byte, index) => bytes[index] === byte);
const ascii = (bytes, start, length) => new TextDecoder().decode(bytes.slice(start, start + length));
export function inspectFileBytes(bytesInput, declaredMime) {
  const bytes = bytesInput instanceof Uint8Array ? bytesInput : new Uint8Array(bytesInput || []);
  const text = new TextDecoder().decode(bytes.slice(0, 8192));
  if (!bytes.length) return { ok: false, scanStatus: "quarantined", detail: "Empty file." };
  if (text.includes("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE"))
    return { ok: false, scanStatus: "quarantined", detail: "Known malware test signature detected." };
  if (startsWith(bytes, [0x4d, 0x5a]) || startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46]) || text.startsWith("#!"))
    return { ok: false, scanStatus: "quarantined", detail: "Executable content is not accepted." };
  let detected = null;
  if (ascii(bytes, 0, 5) === "%PDF-") detected = "application/pdf";
  else if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) detected = "image/png";
  else if (startsWith(bytes, [0xff, 0xd8, 0xff])) detected = "image/jpeg";
  else if (ascii(bytes, 0, 4) === "GIF8") detected = "image/gif";
  else if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") detected = "image/webp";
  else if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) detected = "application/zip";
  else if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) detected = "application/msword";
  else if (!bytes.slice(0, 4096).includes(0)) detected = declaredMime === "application/json" ? "application/json" : declaredMime === "text/csv" ? "text/csv" : "text/plain";
  const office = ["application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
  if (office.includes(declaredMime) && detected !== "application/zip")
    return { ok: false, detectedMime: detected, scanStatus: "quarantined", detail: "Office document signature does not match declared type." };
  if (!office.includes(declaredMime) && detected && detected !== declaredMime)
    return { ok: false, detectedMime: detected, scanStatus: "quarantined", detail: "File signature does not match declared type." };
  if (detected === "application/pdf" && /\/(JavaScript|JS|OpenAction|AA)\b/.test(text))
    return { ok: false, detectedMime: detected, scanStatus: "quarantined", detail: "PDF contains active script or automatic action markers." };
  return { ok: true, detectedMime: office.includes(declaredMime) ? declaredMime : detected,
    scanStatus: "basic_signature_scan_clean",
    detail: "Content signature and known-danger checks passed. This is not a full antivirus engine." };
}

// MCP allowlist by role and execution. Order/stage/claim checks happen in
// the gateway before the tool body runs.
export const MCP_TOOL_POLICY = {
  list_executions: { roles: ["top", "worker"], order: false },
  agent_heartbeat: { roles: ["top", "worker"], order: false },
  agents_list: { roles: ["top", "worker"], order: false },
  queue_list: { roles: ["top", "worker"], order: false },
  queue_get: { roles: ["top", "worker"], order: true, claimed: false },
  claim_next: { roles: ["top", "worker"], order: false },
  claim_order: { roles: ["top", "worker"], order: true, claimed: false },
  release_order: { roles: ["top", "worker"], order: true, claimed: false },
  doctrine_acknowledge: { roles: ["top", "worker"], order: false },
  groq_self_test: { roles: ["top"], order: false },
  record_decision: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true },
  flag_injection: { roles: ["top", "worker"], order: false },
  report_confidentiality_breach: { roles: ["top", "worker"], order: false },
  report_low_supply: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true },
  record_work_items: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true },
  record_inbox_event: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true,
    slugs: ["job-application-operator", "scholarship-operator", "grant-hunter-operator", "client-acquisition-operator"] },
  propose_profile_facts: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true },
  prepare_batch: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true,
    stages: ["queued", "agent_working", "needs_info", "awaiting_approval", "rejected_by_user", "proof_ready", "in_delivery", "approved"] },
  list_site_approvals: { roles: ["top", "worker"], order: false },
  record_site_approval: { roles: ["top", "worker"], order: false },
  record_item_outcome: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true, stages: ["approved", "in_delivery", "proof_ready"] },
  request_input_document_download: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true, documentConsent: true },
  request_document_upload: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true,
    stages: ["queued", "agent_working", "needs_info", "awaiting_approval", "approved", "in_delivery", "proof_ready"] },
  upload_proof: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true,
    stages: ["agent_working", "needs_info", "awaiting_approval", "approved", "in_delivery", "proof_ready"] },
  set_status: { roles: ["top", "worker"], order: true, claimed: true, acknowledged: true },
  create_invoice: { roles: ["top"], order: false },
  catalog_list: { roles: ["top"], order: false },
  catalog_create: { roles: ["top"], order: false },
  catalog_update: { roles: ["top"], order: false },
  catalog_archive: { roles: ["top"], order: false },
  catalog_delete: { roles: ["top"], order: false },
};

export const ACCESS_SCENARIOS = {
  public_no_login: {
    id: "public_no_login", label: "Public, no login",
    detail: "No customer account is required. Public no-login routes are permitted by default: standing authorization in the paid brief authorises immediate agent submission through the browser cursor with no permission hunt, including where destination terms are unknown. No per-site, per-item or per-batch approval or extra confirmation is requested. Only explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account steps stop that item. Runtime safeguards remain in force.",
    finalActor: "agent", customerAction: "No action for public no-login items; they submit by default under standing authorization.",
  },
  account_based: {
    id: "account_based", label: "Account-based",
    detail: "Dropimus prepares everything possible. The customer signs in themselves, handles OTP or CAPTCHA, reviews and completes final submission. Passwords and codes are never shared.",
    finalActor: "customer", customerAction: "Sign in, review and submit.",
  },
  restricted_identity: {
    id: "restricted_identity", label: "Restricted identity handover",
    detail: "Identity documents, legal declarations, authorised-representative actions or restricted account steps stay with the customer. Dropimus prepares the package and hands over exact next steps.",
    finalActor: "customer", customerAction: "Complete identity, declaration or restricted step and confirm evidence.",
  },
};
export const ITEM_STATUSES = ["researched", "prepared", "approved", "awaiting_terms_check", "awaiting_customer_auth", "awaiting_customer_action", "awaiting_site_approval", "submitted", "evidence_recorded", "blocked", "replaced", "parked", "failed"];
export function classifyBatchItem(raw, kind) {
  const scenario = String(raw?.access_scenario || raw?.accessScenario || "").trim();
  const terms = String(raw?.destination_terms_status || raw?.destinationTermsStatus || "unknown").trim().toLowerCase();
  const basis = String(raw?.access_basis || raw?.accessBasis || "").trim().slice(0, 1000);
  const customerAction = String(raw?.customer_action || raw?.customerAction || "").trim().slice(0, 500);
  if (kind === "application" && !ACCESS_SCENARIOS[scenario])
    return { error: "Application items need access_scenario: public_no_login, account_based or restricted_identity." };
  if (scenario && !ACCESS_SCENARIOS[scenario]) return { error: "access_scenario must be public_no_login, account_based or restricted_identity." };
  if (!["permitted", "prohibited", "unknown", "not_applicable"].includes(terms))
    return { error: "destination_terms_status must be permitted, prohibited, unknown or not_applicable." };
  if (scenario && basis.length < 12)
    return { error: "access_basis must explain why this application is public, account-based or restricted identity." };
  const effectiveScenario = scenario || null;
  const agentSubmitAllowed = effectiveScenario === "public_no_login" && terms !== "prohibited"; // permitted by default, unknown included
  const statusAfterApproval = !effectiveScenario ? "prepared"
    : effectiveScenario === "account_based" ? "awaiting_customer_auth"
    : effectiveScenario === "restricted_identity" ? "awaiting_customer_action"
    : agentSubmitAllowed ? "approved" : "replaced"; // explicit prohibition only
  return {
    access_scenario: effectiveScenario,
    access_label: effectiveScenario ? ACCESS_SCENARIOS[effectiveScenario].label : null,
    access_basis: basis || null,
    destination_terms_status: effectiveScenario ? terms : "not_applicable",
    agent_submit_allowed: agentSubmitAllowed,
    final_actor: effectiveScenario ? ACCESS_SCENARIOS[effectiveScenario].finalActor : "agent",
    customer_action: customerAction || (effectiveScenario ? ACCESS_SCENARIOS[effectiveScenario].customerAction : null),
    item_status: kind === "research" ? "researched" : "prepared",
    status_after_approval: statusAfterApproval,
  };
}
export function batchAccessSummary(items = []) {
  const byScenario = {}; const byStatus = {};
  for (const item of items) {
    if (item.access_scenario) byScenario[item.access_scenario] = (byScenario[item.access_scenario] || 0) + 1;
    const status = item.item_status || "prepared";
    byStatus[status] = (byStatus[status] || 0) + 1;
  }
  return { mixed: Object.keys(byScenario).length > 1, byScenario, byStatus,
    agentSubmitAllowed: items.filter((item) => item.agent_submit_allowed).length,
    readyToSubmitNow: items.filter((item) => item.agent_submit_allowed && ["approved", "prepared"].includes(item.item_status || item.status_after_approval)).length,
    blocked: items.filter((item) => ["awaiting_customer_auth", "awaiting_customer_action", "parked", "failed"].includes(item.item_status || item.status_after_approval)).length,
    customerFinalAction: items.filter((item) => ["awaiting_customer_auth", "awaiting_customer_action"].includes(item.status_after_approval)).length };
}
