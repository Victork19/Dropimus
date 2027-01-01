// MCP credential hardening: audience-bound, expiring, environment-bound
// credentials with tool scopes, per-credential rate limits and replay
// protection for mutating tools. This is an equivalent audience-bound
// authorization layer for internal and controlled external operators.
// It is not OAuth 2.1 and must never be described as OAuth.
export const MCP_AUDIENCE = "https://desk.dropimus.com/mcp";
export const MCP_ALLOWED_HOSTS = Object.freeze(["desk.dropimus.com", "app.dropimus.com", "dropimus.com", "www.dropimus.com"]);
export const MCP_TOOL_SCOPES = Object.freeze([
  "queue:read_redacted", "order:read_full", "order:claim", "order:work",
  "document:download", "proof:write", "invoice:create", "catalog:read", "catalog:write",
  "site:approval", "doctrine:acknowledge", "heartbeat",
]);
export const MCP_MUTATING_TOOLS = Object.freeze(new Set([
  "claim_next", "claim_order", "release_order", "prepare_batch", "upload_proof",
  "set_status", "record_work_items", "record_item_outcome", "record_inbox_event",
  "propose_profile_facts", "request_document_upload", "report_low_supply",
  "record_decision", "record_site_approval", "create_invoice", "catalog_create",
  "catalog_update", "catalog_archive", "catalog_delete", "flag_injection",
  "report_confidentiality_breach",
]));
export const MCP_SENSITIVE_TOOLS = Object.freeze(new Set([
  "queue_list", "queue_get", "request_input_document_download", "create_invoice",
  "catalog_create", "catalog_update", "catalog_archive", "catalog_delete",
]));
export function defaultToolScopes(role) {
  return role === "top"
    ? [...MCP_TOOL_SCOPES]
    : ["queue:read_redacted", "order:read_full", "order:claim", "order:work", "document:download", "proof:write", "site:approval", "doctrine:acknowledge", "heartbeat"];
}
export function parseToolScopes(value, role = "worker") {
  if (value == null || value === "") return null; // legacy row, caller decides grandfathering
  let parts = [];
  try { parts = Array.isArray(value) ? value : JSON.parse(value); } catch { parts = String(value).split(","); }
  const clean = [...new Set((parts || []).map((part) => String(part || "").trim()).filter(Boolean))];
  return clean.filter((scope) => MCP_TOOL_SCOPES.includes(scope));
}
export function toolScopeFor(toolName) {
  if (["queue_list", "queue_get", "agents_list"].includes(toolName)) return "queue:read_redacted";
  if (["claim_next", "claim_order", "release_order"].includes(toolName)) return "order:claim";
  if (toolName === "request_input_document_download") return "document:download";
  if (["prepare_batch", "upload_proof"].includes(toolName)) return "proof:write";
  if (toolName === "create_invoice") return "invoice:create";
  if (toolName === "catalog_list") return "catalog:read";
  if (toolName.startsWith("catalog_")) return "catalog:write";
  if (["list_site_approvals", "record_site_approval"].includes(toolName)) return "site:approval";
  if (toolName === "doctrine_acknowledge") return "doctrine:acknowledge";
  if (toolName === "agent_heartbeat") return "heartbeat";
  if (toolName === "list_executions") return "queue:read_redacted";
  return "order:work";
}
export function credentialEnvironmentFromToken(token) {
  const match = String(token || "").match(/^drp_agent_(prod|test)_/);
  return match ? (match[1] === "prod" ? "production" : "test") : null;
}
export function credentialExpiry({ role = "worker", external = false, days = null, now = new Date() } = {}) {
  const fallback = external ? 30 : role === "top" ? 90 : 90;
  const bounded = Math.max(1, Math.min(external ? 30 : 90, Math.floor(Number(days) || fallback)));
  return new Date(now.getTime() + bounded * 86400000).toISOString();
}
const readyByDb = new WeakMap();
export async function ensureMcpSecuritySchema(env) {
  if (!env?.DB) return false;
  if (readyByDb.has(env.DB)) return readyByDb.get(env.DB);
  const ready = (async () => {
    const info = await env.DB.prepare("PRAGMA table_info(agent_credentials)").all().catch(() => ({ results: [] }));
    const cols = new Set((info.results || []).map((row) => row.name));
    if (cols.size) {
      for (const [name, definition] of [
        ["key_id", "TEXT"], ["environment", "TEXT NOT NULL DEFAULT 'production'"],
        ["audience", "TEXT"], ["tool_scopes_json", "TEXT"], ["expires_at", "TEXT"],
        ["revoked_reason", "TEXT"], ["credential_epoch", "INTEGER NOT NULL DEFAULT 1"],
        ["rate_limit_per_minute", "INTEGER"], ["external_operator", "INTEGER NOT NULL DEFAULT 0"],
      ]) if (!cols.has(name)) await env.DB.prepare(`ALTER TABLE agent_credentials ADD COLUMN ${name} ${definition}`).run().catch(() => {});
    }
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS mcp_idempotency (
      agent_id TEXT NOT NULL, tool_name TEXT NOT NULL, idempotency_key_hash TEXT NOT NULL,
      payload_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL,
      PRIMARY KEY (agent_id, tool_name, idempotency_key_hash))`).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_mcp_idempotency_expiry ON mcp_idempotency(expires_at)").run().catch(() => {});
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_tombstones (
      agent_id TEXT PRIMARY KEY, deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reason TEXT)`).run();
    return true;
  })().catch(() => false);
  readyByDb.set(env.DB, ready);
  return ready;
}
export async function releaseMcpReplay(env, { agentId, toolName, keyHash } = {}) {
  if (!env?.DB || !keyHash) return false;
  const deleted = await env.DB.prepare(`DELETE FROM mcp_idempotency WHERE agent_id = ? AND tool_name = ? AND idempotency_key_hash = ? AND status = 'pending'`).bind(agentId, toolName, keyHash).run().catch(() => null);
  return Boolean(deleted?.meta?.changes);
}
export async function completeMcpReplay(env, { agentId, toolName, keyHash } = {}) {
  if (!env?.DB || !keyHash) return false;
  const updated = await env.DB.prepare(`UPDATE mcp_idempotency SET status = 'completed' WHERE agent_id = ? AND tool_name = ? AND idempotency_key_hash = ? AND status = 'pending'`).bind(agentId, toolName, keyHash).run().catch(() => null);
  return Boolean(updated?.meta?.changes);
}
export async function checkMcpReplay(env, { agentId, toolName, idempotencyKey, payloadHash, external = false } = {}) {
  if (!MCP_MUTATING_TOOLS.has(toolName)) return { ok: true, required: false };
  if (!idempotencyKey) {
    return external
      ? { ok: false, status: 400, code: "idempotency_key_required", error: "External operator mutating MCP tools require an idempotency_key. Nothing was changed." }
      : { ok: true, required: false, warning: "idempotency_key_recommended" };
  }
  if (toolName === "create_invoice") return { ok: true, required: true, domainIdempotency: true };
  if (!env?.DB || !(await ensureMcpSecuritySchema(env))) return { ok: false, status: 503, code: "replay_protection_unavailable", error: "Replay protection is unavailable. Nothing was changed." };
  const keyHash = await sha256Hex(String(idempotencyKey).slice(0, 200));
  const existing = await env.DB.prepare(`SELECT payload_hash, status, expires_at FROM mcp_idempotency
    WHERE agent_id = ? AND tool_name = ? AND idempotency_key_hash = ?`).bind(agentId, toolName, keyHash).first().catch(() => null);
  if (existing && Date.parse(existing.expires_at) > Date.now()) {
    if (existing.payload_hash !== payloadHash) return { ok: false, status: 409, code: "idempotency_payload_mismatch", error: "This idempotency_key was already used for a different payload. Nothing was changed." };
    return { ok: false, status: 409, code: "idempotent_replay", replay: true, error: "This mutating MCP call was already recorded. No duplicate work was created." };
  }
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  const inserted = await env.DB.prepare(`INSERT INTO mcp_idempotency
    (agent_id, tool_name, idempotency_key_hash, payload_hash, status, expires_at)
    VALUES (?, ?, ?, ?, 'pending', ?)
    ON CONFLICT(agent_id, tool_name, idempotency_key_hash) DO UPDATE SET
      payload_hash = excluded.payload_hash, expires_at = excluded.expires_at, created_at = CURRENT_TIMESTAMP
    WHERE mcp_idempotency.expires_at <= CURRENT_TIMESTAMP`)
    .bind(agentId, toolName, keyHash, payloadHash, expiresAt).run().catch(() => null);
  if (!inserted?.meta?.changes) return { ok: false, status: 409, code: "idempotent_replay", replay: true, error: "This mutating MCP call was already recorded. No duplicate work was created." };
  return { ok: true, required: true, keyHash };
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
export const MCP_CUSTOMER_DATA_REVIEW = Object.freeze([
  { tool: "queue_list", data: "redacted unless own claimed and Doctrine acknowledged; top internal only", scope: "queue:read_redacted" },
  { tool: "queue_get", data: "redacted unless own claimed and Doctrine acknowledged; top internal only", scope: "queue:read_redacted" },
  { tool: "claim_next", data: "redacted before acknowledgement", scope: "order:claim" },
  { tool: "claim_order", data: "redacted before acknowledgement", scope: "order:claim" },
  { tool: "agent_heartbeat", data: "own claims only for workers; top internal only for all-agent view", scope: "heartbeat" },
  { tool: "request_input_document_download", data: "claimed, acknowledged, consent checked, short-lived signed URL", scope: "document:download" },
  { tool: "prepare_batch", data: "claimed and acknowledged only", scope: "proof:write" },
  { tool: "upload_proof", data: "claimed and acknowledged only, receipt-bound proof", scope: "proof:write" },
  { tool: "create_invoice", data: "top internal only, approval token bound to exact payload", scope: "invoice:create" },
  { tool: "catalog_create", data: "top internal only, approval token required", scope: "catalog:write" },
  { tool: "catalog_update", data: "top internal only, approval token required", scope: "catalog:write" },
  { tool: "catalog_archive", data: "top internal only, approval token required", scope: "catalog:write" },
  { tool: "catalog_delete", data: "top internal only, approval token required", scope: "catalog:write" },
]);
export const MCP_REVOCATION_DRILL = Object.freeze([
  "Issue a worker credential with one category scope, tool scopes, environment and expiry.",
  "Claim a test order, acknowledge Doctrine, read the full entry and download a test document.",
  "Disconnect in Desk and record the time.",
  "Assert initialize, tools/list, queue_get, REST queue, REST update and heartbeat fail with revoked or disconnected code.",
  "Assert claims are released, Doctrine claim is revoked, operator association is handled and audit timeline is complete.",
  "Reconnect and assert old credential is 401, new credential is pending until first call, scope is preserved and no claims are inherited.",
  "Rotate planned and assert old credential is dead immediately.",
  "Record elapsed time from Desk click to last successful old-credential call. Target under 60 seconds, excluding already issued presigned URLs named as residual window.",
]);
