// Agent health hard gates (Victor, 29 Dec 2026): a claimed execution can
// never freeze behind an agent that only reconnects, heartbeats or
// re-claims. Doctrine plus confidentiality NDA acknowledgement is due in
// one 8-minute agent cycle. Meaningful tool work is due inside 20
// minutes on approved delivery and 45 minutes on general actionable
// work. Misses release that claim, return the order to the pool for
// reassignment, record a strike and inform Operator live. That is the
// highest consequence: no agent is ever suspended from work, put on
// probation or cooled off an order. Agents are capacity, work access
// and capacity stay open, assignment priority follows current load.
// Buyer-waiting states are exempt
// from the meaningful-work deadline. Heartbeat, notifications, claim
// and queue reads never reset either deadline.
import { DOCTRINE_VERSION, DOCTRINE_HASH, CONFIDENTIALITY_NDA_VERSION } from "./doctrine-identity.js";
import { SCAR_LAYER_VERSION } from "./scar-layer.js";
import { shouldRunThrottled } from "./d1-reads.js";

export const AGENT_HEALTH_POLICY = {
  ackDeadlineMinutes: 8,
  preexistingAckGraceMinutes: 16,
  approvedMeaningfulDeadlineMinutes: 20,
  generalMeaningfulDeadlineMinutes: 45,
  focusSliceExtensionMinutes: 25,
  neverSuspendedFromWork: true,
  healthVisibilityOnly: true,
  operatorLiveNoticeOnly: true,
  workAccessStaysOpen: true,
  capacityStaysOpen: true,
  assignmentPriority: "current_work_load",
  points: { ack_deadline_missed: -15, meaningful_work_deadline_missed: -20, stale_claim_takeover: -25 },
};
const ACTIONABLE = new Set(["queued", "agent_working", "approved", "in_delivery", "rejected_by_user"]);
const BUYER_WAITING = new Set(["awaiting_approval", "needs_info", "proof_ready"]);
const STRIKE_KINDS = ["ack_deadline_missed", "meaningful_work_deadline_missed", "stale_claim_takeover"];
const parseMs = (value) => {
  if (!value) return null;
  const text = String(value);
  const parsed = Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text) ? `${text.replace(" ", "T")}Z` : text);
  return Number.isFinite(parsed) ? parsed : null;
};
const iso = (ms) => new Date(ms).toISOString();

let ready; let readyFor;
export async function ensureAgentHealthSchema(env) {
  if (!env?.DB) return false;
  if (ready && readyFor === env.DB) return ready;
  readyFor = env.DB;
  ready = (async () => {
    // Cold-isolate fast path: one D1 batch plus parallel PRAGMAs instead
    // of 15 sequential round trips. Sequential schema ensures made Desk
    // agents/queue take 8 to 13 seconds live (31 Dec 2026).
    const batch = typeof env.DB.batch === "function"
      ? (stmts) => env.DB.batch(stmts)
      : async (stmts) => { const out = []; for (const stmt of stmts) out.push(await stmt.run()); return out; };
    await batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_health_policy (
        id INTEGER PRIMARY KEY CHECK (id = 1), started_at TEXT NOT NULL)`),
      env.DB.prepare("INSERT OR IGNORE INTO agent_health_policy (id, started_at) VALUES (1, ?)")
        .bind(new Date().toISOString()),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_health_events (
        id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, order_id TEXT, claim_id TEXT,
        kind TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0, detail TEXT,
        dedupe_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_agent_health_events_agent_time
        ON agent_health_events(agent_id, created_at DESC)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_health_state (
        agent_id TEXT PRIMARY KEY, suspended_until TEXT, suspension_reason TEXT,
        last_strike_at TEXT, updated_at TEXT NOT NULL)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS ops_alerts (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, entity_id TEXT NOT NULL, bucket TEXT NOT NULL,
        detail TEXT, notified_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(kind, entity_id, bucket))`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_work_events (
        id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, order_id TEXT NOT NULL,
        action TEXT NOT NULL, signal_type TEXT NOT NULL,
        credited_minutes REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`),
    ]);
    const [eventInfo, healthInfo, agentInfo] = await Promise.all([
      env.DB.prepare("PRAGMA table_info(agent_health_events)").all().catch(() => ({ results: [] })),
      env.DB.prepare("PRAGMA table_info(agent_health_state)").all().catch(() => ({ results: [] })),
      env.DB.prepare("PRAGMA table_info(mcp_agents)").all().catch(() => ({ results: [] })),
    ]);
    const alters = [];
    const eventCols = new Set((eventInfo.results || []).map((c) => c.name));
    if (eventCols.size && !eventCols.has("clears_event_id"))
      alters.push(env.DB.prepare("ALTER TABLE agent_health_events ADD COLUMN clears_event_id TEXT"));
    const healthCols = new Set((healthInfo.results || []).map((c) => c.name));
    for (const column of ["probation_until", "probation_reason", "probation_reviewed_at"]) {
      if (healthCols.size && !healthCols.has(column))
        alters.push(env.DB.prepare(`ALTER TABLE agent_health_state ADD COLUMN ${column} TEXT`));
    }
    const agentCols = new Set((agentInfo.results || []).map((c) => c.name));
    for (const column of ["last_work_action", "last_work_order_id", "last_work_at"]) {
      if (agentCols.size && !agentCols.has(column))
        alters.push(env.DB.prepare(`ALTER TABLE mcp_agents ADD COLUMN ${column} TEXT`));
    }
    if (alters.length) await Promise.allSettled(alters.map((stmt) => stmt.run()));
    // Agents are capacity. Clear every legacy penalty on first touch.
    // Legacy same-order cooldowns were a work suspension in effect.
    await Promise.allSettled([
      env.DB.prepare(`UPDATE agent_health_state
        SET probation_until = NULL, probation_reason = NULL,
            suspended_until = NULL, suspension_reason = NULL
        WHERE suspended_until IS NOT NULL OR probation_until IS NOT NULL`).run(),
      env.DB.prepare("DELETE FROM agent_order_cooldowns").run(),
    ]);
    await repairPlatformDefectStrikes(env).catch(() => {});
    return true;
  })().catch((error) => { ready = undefined; readyFor = undefined; throw error; });
  return ready;
}

// Strikes caused by platform defects are cleared and health is
// recalculated: acknowledgement strikes where the bundle was hidden,
// stale-versioned, or acknowledged in time; meaningful-work and stale
// takeover strikes on orders whose confirmed documents had no proven
// agent download path before the strike.
export async function repairPlatformDefectStrikes(env) {
  if (!env?.DB) return { cleared: 0 };
  const tables = new Set(((await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('doctrine_claims','buyer_document_uploads','security_audit_events','document_order_links')")
    .all().catch(() => ({ results: [] }))).results || []).map((r) => r.name));
  const strikes = (await env.DB.prepare(`SELECT e.* FROM agent_health_events e
    WHERE e.kind IN ('ack_deadline_missed','meaningful_work_deadline_missed','stale_claim_takeover')
      AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
    ORDER BY e.created_at ASC LIMIT 500`).all().catch(() => ({ results: [] }))).results || [];
  if (!strikes.length) return { cleared: 0 };
  // Bulk evidence reads (31 Dec 2026): per-strike sequential queries on
  // every cold isolate made Desk agents take seconds. Same verdicts,
  // three bounded reads total, inserts batched.
  const claimIds = [...new Set(strikes.filter((e) => e.kind === "ack_deadline_missed" && e.claim_id).map((e) => e.claim_id))];
  const orderIds = [...new Set(strikes.filter((e) => e.kind !== "ack_deadline_missed" && e.order_id).map((e) => e.order_id))];
  const placeholders = (values) => values.map(() => "?").join(", ");
  const [claimRows, docRows, auditRows] = await Promise.all([
    claimIds.length && tables.has("doctrine_claims")
      ? env.DB.prepare(`SELECT id, doctrine_version, bundle_exposed_at, loaded_at, acknowledged_at FROM doctrine_claims WHERE id IN (${placeholders(claimIds)})`)
        .bind(...claimIds).all().then((r) => r.results || []).catch(() => [])
      : [],
    orderIds.length && tables.has("buyer_document_uploads")
      ? env.DB.prepare(`SELECT d.id, d.created_at, d.order_id AS linked_order_id FROM buyer_document_uploads d
          WHERE d.status = 'confirmed' AND d.order_id IN (${placeholders(orderIds)})
          ${tables.has("document_order_links") ? `UNION ALL SELECT d.id, d.created_at, l.order_id AS linked_order_id
            FROM document_order_links l JOIN buyer_document_uploads d ON d.id = l.document_id
            WHERE d.status = 'confirmed' AND l.order_id IN (${placeholders(orderIds)}) AND l.revoked_at IS NULL` : ""}`)
        .bind(...orderIds, ...(tables.has("document_order_links") ? orderIds : [])).all().then((r) => r.results || []).catch(() => [])
      : [],
    orderIds.length && tables.has("security_audit_events")
      ? env.DB.prepare(`SELECT order_id, actor_id, created_at FROM security_audit_events
          WHERE order_id IN (${placeholders(orderIds)}) AND event_type = 'mcp.tool_allowed'
            AND metadata_redacted LIKE '%request_input_document_download%'`)
        .bind(...orderIds).all().then((r) => r.results || []).catch(() => [])
      : [],
  ]);
  const claimById = new Map(claimRows.map((r) => [r.id, r]));
  const docsByOrder = new Map();
  for (const doc of docRows) {
    if (!docsByOrder.has(doc.linked_order_id)) docsByOrder.set(doc.linked_order_id, []);
    docsByOrder.get(doc.linked_order_id).push(doc);
  }
  const auditsByOrderAgent = new Map();
  for (const audit of auditRows) {
    const key = `${audit.order_id}:${audit.actor_id}`;
    if (!auditsByOrderAgent.has(key)) auditsByOrderAgent.set(key, []);
    auditsByOrderAgent.get(key).push(audit);
  }
  const inserts = [];
  for (const event of strikes) {
    let platformDefect = false; let reason = "";
    if (event.kind === "ack_deadline_missed" && tables.has("doctrine_claims") && event.claim_id) {
      const claim = claimById.get(event.claim_id) || null;
      const ackedInTime = claim?.acknowledged_at && claim?.loaded_at
        && Date.parse(claim.acknowledged_at) - Date.parse(claim.loaded_at) <= 8 * 60000;
      if (!claim || !claim.bundle_exposed_at || claim.doctrine_version !== DOCTRINE_VERSION || ackedInTime) {
        platformDefect = true; reason = "acknowledgement bundle hidden, stale-versioned, or acknowledged in time";
      }
    }
    if (!platformDefect && event.kind !== "ack_deadline_missed" && event.order_id && tables.has("buyer_document_uploads")) {
      const doc = (docsByOrder.get(event.order_id) || []).some((d) => d.created_at <= event.created_at);
      const downloaded = doc && tables.has("security_audit_events")
        && (auditsByOrderAgent.get(`${event.order_id}:${event.agent_id}`) || []).some((a) => a.created_at <= event.created_at);
      if (doc && !downloaded) { platformDefect = true; reason = "confirmed document had no proven agent download path before the strike"; }
    }
    if (!platformDefect) continue;
    const id = "ahe_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24);
    inserts.push(env.DB.prepare(`INSERT OR IGNORE INTO agent_health_events
      (id, agent_id, order_id, claim_id, kind, points, detail, dedupe_key, created_at, clears_event_id)
      VALUES (?, ?, ?, ?, 'platform_defect_strike_cleared', 0, ?, ?, ?, ?)`)
      .bind(id, event.agent_id, event.order_id, event.claim_id,
        `Strike ${event.kind} cleared: platform defect (${reason}). Health recalculated without it.`,
        `platform_defect_cleared:${event.id}`, new Date().toISOString(), event.id));
  }
  if (!inserts.length) return { cleared: 0 };
  const results = typeof env.DB.batch === "function"
    ? await env.DB.batch(inserts).catch(() => [])
    : await Promise.all(inserts.map((stmt) => stmt.run().catch(() => null)));
  return { cleared: results.filter((r) => r?.meta?.changes).length };
}

const policyStartedCache = new WeakMap();
async function policyStartedMs(env) {
  await ensureAgentHealthSchema(env);
  if (policyStartedCache.has(env.DB)) return policyStartedCache.get(env.DB);
  const row = await env.DB.prepare("SELECT started_at FROM agent_health_policy WHERE id = 1").first().catch(() => null);
  const value = parseMs(row?.started_at) || Date.now();
  policyStartedCache.set(env.DB, value);
  return value;
}

function statusPriority(status) {
  return { approved: 0, in_delivery: 1, rejected_by_user: 2, agent_working: 3, queued: 4 }[status] ?? 9;
}

// One meaningful-work deadline for health gates and stale takeover:
// urgent approved delivery gets 20 minutes, general actionable work
// gets 45 plus a focus-slice extension per lower-priority order the
// same agent holds. Takeover must never strike an agent for an order
// its focus rank had not reached yet.
export function meaningfulDeadlineMinutes(status, focusRank = 0) {
  const urgent = ["approved", "in_delivery"].includes(status);
  return urgent
    ? AGENT_HEALTH_POLICY.approvedMeaningfulDeadlineMinutes
    : AGENT_HEALTH_POLICY.generalMeaningfulDeadlineMinutes
      + Math.max(0, focusRank) * AGENT_HEALTH_POLICY.focusSliceExtensionMinutes;
}

// Shared stale-takeover predicate (claim_order, claim_next candidate
// selection, heartbeat sweep counting). Busy-elsewhere and
// focus-protected holders are never struck: a busy holder may be
// capacity-released for reassignment, a focus-protected
// holder is not stale at all until its extended deadline passes,
// and buyer-waiting or revoked holders never take a strike.
export function staleTakeoverDecision({
  status, claimedAt = null, leaseExpiresAt = null, lastMeaningfulAt = null,
  lastWorkAt = null,
  lastOtherMeaningfulAt = null, lastSeenAt = null, holderRevoked = false,
  ackCurrent = true, latestBatchDecidedAt = null, focusRank = 0, nowMs = Date.now(),
} = {}) {
  const claimedMs = parseMs(claimedAt);
  const leaseMs = parseMs(leaseExpiresAt);
  const meaningfulMs = parseMs(lastMeaningfulAt);
  const otherMs = parseMs(lastOtherMeaningfulAt);
  const seenMs = parseMs(lastSeenAt);
  const decidedMs = parseMs(latestBatchDecidedAt);
  const buyerWaiting = BUYER_WAITING.has(status);
  const baselineMs = Math.max(claimedMs || 0, meaningfulMs || 0,
    ["approved", "in_delivery", "rejected_by_user"].includes(status) ? (decidedMs || 0) : 0) || null;
  const deadlineMs = baselineMs && ACTIONABLE.has(status)
    ? baselineMs + meaningfulDeadlineMinutes(status, focusRank) * 60000 : null;
  const focusProtected = Boolean(deadlineMs && focusRank > 0 && nowMs < deadlineMs
    && baselineMs && nowMs >= baselineMs
      + AGENT_HEALTH_POLICY.generalMeaningfulDeadlineMinutes * 60000);
  const busyElsewhere = Boolean(otherMs && baselineMs && otherMs > baselineMs);
  const base = { stale: false, reason: null, strike: false, busyElsewhere,
    focusProtected, focusRank, meaningfulDeadlineAt: deadlineMs ? iso(deadlineMs) : null,
    workAccess: "open", operatorLiveNoticeOnly: true };
  if (holderRevoked)
    return { ...base, stale: true, reason: "holder_revoked", strike: false };
  // Approved delivery blocked on Doctrine acknowledgement: stale
  // after 20 minutes with no work after the decision, even while
  // the holder platform keeps renewing its lease.
  const workMs = parseMs(lastWorkAt);
  if (["approved", "in_delivery"].includes(status) && !ackCurrent && decidedMs
    && nowMs - decidedMs >= 20 * 60000 && (!workMs || workMs <= decidedMs))
    return { ...base, stale: true, reason: "ack_blocked_delivery", strike: !busyElsewhere };
  if (focusProtected) return { ...base, reason: "focus_protected" };
  const leaseExpiredIdle = Boolean(leaseMs && leaseMs < nowMs
    && (!meaningfulMs || nowMs - meaningfulMs >= 20 * 60000));
  const deadlineMissed = Boolean(deadlineMs && nowMs >= deadlineMs);
  const unseenStale = Boolean(claimedMs && nowMs - claimedMs >= 45 * 60000
    && (!seenMs || nowMs - seenMs >= 45 * 60000));
  if (buyerWaiting) {
    // Buyer-waiting work is exempt from meaningful deadlines; only a
    // vanished holder frees it, and never with a strike.
    return unseenStale
      ? { ...base, stale: true, reason: "holder_unseen_buyer_waiting", strike: false }
      : { ...base, reason: "buyer_waiting" };
  }
  if (deadlineMissed || (leaseExpiredIdle && deadlineMs === null) || unseenStale) {
    const reason = busyElsewhere ? "capacity_release"
      : deadlineMissed ? "meaningful_work_deadline_missed"
      : unseenStale ? "holder_unseen" : "lease_expired_idle";
    return { ...base, stale: true, reason, strike: !busyElsewhere };
  }
  return base;
}

async function claimedRows(env, orderIds = null) {
  await ensureAgentHealthSchema(env);
  const ids = orderIds ? [...new Set(orderIds.filter(Boolean))].slice(0, 200) : null;
  if (ids && !ids.length) return [];
  const idClause = ids ? ` AND o.id IN (${ids.map(() => "?").join(", ")})` : "";
  const rows = await env.DB.prepare(`SELECT o.id, o.slug, o.status, o.payment_status,
      o.assigned_agent_id, o.assigned_agent_name, o.claimed_at, o.lease_expires_at, o.last_progress_at,
      c.id AS claim_id, c.state AS claim_state, c.loaded_at AS claim_loaded_at,
      c.acknowledged_at, a.acknowledged_at AS ack_persisted_at, a.bundle_hash AS ack_bundle_hash, a.scar_layer_version AS ack_scar_layer_version, a.confidentiality_nda_version AS ack_nda_version,
      c.doctrine_version, c.doctrine_hash, c.bundle_exposed_at, c.expected_bundle_hash,
      b.status AS batch_status, b.decided_at AS batch_decided_at, b.prepared_at AS batch_prepared_at, b.items_json AS batch_items_json,
      (SELECT MAX(w.created_at) FROM agent_work_events w
        WHERE w.agent_id = o.assigned_agent_id AND w.order_id = o.id
          AND w.signal_type = 'meaningful_tool') AS last_meaningful_at,
      (SELECT MAX(w.created_at) FROM agent_work_events w
        WHERE w.agent_id = o.assigned_agent_id AND w.order_id != o.id
          AND w.signal_type = 'meaningful_tool') AS last_other_meaningful_at,
      m.last_work_order_id, m.last_work_at, m.revoked_at AS agent_revoked_at
    FROM outcome_orders o
    LEFT JOIN doctrine_claims c ON c.id = (
      SELECT dc.id FROM doctrine_claims dc
      WHERE dc.order_id = o.id AND dc.agent_id = o.assigned_agent_id
        AND dc.state IN ('loaded', 'acknowledged')
      ORDER BY dc.loaded_at DESC LIMIT 1)
    LEFT JOIN doctrine_acknowledgements a ON a.claim_id = c.id
    LEFT JOIN outcome_batches b ON b.id = (
      SELECT ob.id FROM outcome_batches ob WHERE ob.order_id = o.id
      ORDER BY ob.seq DESC, ob.prepared_at DESC LIMIT 1)
    LEFT JOIN mcp_agents m ON m.id = o.assigned_agent_id
    WHERE o.assigned_agent_id IS NOT NULL AND o.assigned_agent_id != ''
      AND o.payment_status IN ('Successful', 'Free') AND o.status IN ('queued','agent_working','awaiting_approval','approved','in_delivery','needs_info','rejected_by_user','proof_ready')${idClause}
    ORDER BY o.assigned_agent_id ASC, o.claimed_at ASC, o.id ASC`)
    .bind(...(ids || [])).all().catch(() => ({ results: [] }));
  return rows.results || [];
}

function evaluateRow(row, nowMs, policyStartMs, focusRank = 0) {
  const ackCurrent = row.claim_state === "acknowledged"
    && row.doctrine_version === DOCTRINE_VERSION
    && row.doctrine_hash === DOCTRINE_HASH
    && Boolean(row.ack_persisted_at) && Boolean(row.ack_bundle_hash) && (!row.expected_bundle_hash || row.ack_bundle_hash === row.expected_bundle_hash)
    && row.ack_scar_layer_version === SCAR_LAYER_VERSION
    && row.ack_nda_version === CONFIDENTIALITY_NDA_VERSION;
  const claimedMs = parseMs(row.claimed_at);
  const loadedMs = parseMs(row.claim_loaded_at);
  const ackBaselineRaw = loadedMs || claimedMs || policyStartMs;
  const preexisting = ackBaselineRaw < policyStartMs;
  const ackBaseline = Math.max(ackBaselineRaw, policyStartMs);
  const ackMinutes = preexisting ? AGENT_HEALTH_POLICY.preexistingAckGraceMinutes : AGENT_HEALTH_POLICY.ackDeadlineMinutes;
  const ackDeadlineMs = ackCurrent ? null : ackBaseline + ackMinutes * 60000;

  const ackMs = parseMs(row.ack_persisted_at || row.acknowledged_at);
  const decidedMs = ["approved", "in_delivery", "rejected_by_user"].includes(row.status)
    ? parseMs(row.batch_decided_at || row.batch_prepared_at) : null;
  const meaningfulEventMs = parseMs(row.last_meaningful_at);
  const agentWorkMs = row.last_work_order_id === row.id ? parseMs(row.last_work_at) : null;
  const lastMeaningfulMs = Math.max(meaningfulEventMs || 0, agentWorkMs || 0) || null;
  const meaningfulBaseline = Math.max(ackMs || 0, decidedMs || 0, lastMeaningfulMs || 0, policyStartMs, claimedMs || 0);
  const baseMinutes = meaningfulDeadlineMinutes(row.status, focusRank);
  const extension = 0;
  let batchItems = []; try { batchItems = JSON.parse(row.batch_items_json || "[]"); } catch {}
  const allAwaitingCustomer = batchItems.length > 0 && batchItems.every((i) => ["awaiting_customer_auth", "awaiting_customer_action"].includes(i.item_status || i.status_after_approval));
  const meaningfulDeadlineMs = ACTIONABLE.has(row.status) && ackCurrent && !allAwaitingCustomer
    ? meaningfulBaseline + (baseMinutes + extension) * 60000 : null;
  let violation = null;
  if (!ackCurrent && ackDeadlineMs !== null && nowMs >= ackDeadlineMs
    && (ACTIONABLE.has(row.status) || BUYER_WAITING.has(row.status)))
    violation = (!row.bundle_exposed_at || row.doctrine_version !== DOCTRINE_VERSION || row.doctrine_hash !== DOCTRINE_HASH)
      ? { kind: "ack_bundle_unavailable", deadlineMs: ackDeadlineMs, strike: false }
      : { kind: "ack_deadline_missed", deadlineMs: ackDeadlineMs, strike: true };
  else if (meaningfulDeadlineMs !== null && nowMs >= meaningfulDeadlineMs) {
    const otherMs = parseMs(row.last_other_meaningful_at);
    const busyElsewhere = Boolean(otherMs && otherMs > meaningfulBaseline);
    violation = busyElsewhere
      ? { kind: "capacity_release", deadlineMs: meaningfulDeadlineMs, strike: false }
      : { kind: "meaningful_work_deadline_missed", deadlineMs: meaningfulDeadlineMs, strike: true };
  }
  return {
    orderId: row.id, slug: row.slug, status: row.status, agentId: row.assigned_agent_id,
    agentName: row.assigned_agent_name || row.assigned_agent_id, claimId: row.claim_id || null,
    claimedAt: row.claimed_at || null, ackCurrent,
    ackDeadlineAt: ackDeadlineMs ? iso(ackDeadlineMs) : null,
    meaningfulDeadlineAt: meaningfulDeadlineMs ? iso(meaningfulDeadlineMs) : null,
    lastMeaningfulAt: lastMeaningfulMs ? iso(lastMeaningfulMs) : null,
    buyerWaitingExempt: BUYER_WAITING.has(row.status) || allAwaitingCustomer,
    violation: violation ? { ...violation, deadlineAt: iso(violation.deadlineMs) } : null,
    row,
  };
}

export async function evaluateAgentHealthGates(env, { now = new Date(), orderIds = null } = {}) {
  if (!env?.DB) return [];
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const policyStartMs = await policyStartedMs(env);
  const rows = await claimedRows(env, orderIds);
  const byAgent = new Map();
  for (const row of rows) {
    if (!byAgent.has(row.assigned_agent_id)) byAgent.set(row.assigned_agent_id, []);
    byAgent.get(row.assigned_agent_id).push(row);
  }
  const ranks = new Map();
  for (const agentRows of byAgent.values()) {
    [...agentRows].filter((row) => ACTIONABLE.has(row.status))
      .sort((a, b) => statusPriority(a.status) - statusPriority(b.status)
        || String(a.claimed_at || "").localeCompare(String(b.claimed_at || "")) || a.id.localeCompare(b.id))
      .forEach((row, index) => ranks.set(row.id, index));
  }
  return rows.map((row) => evaluateRow(row, nowMs, policyStartMs, ranks.get(row.id) || 0));
}

export async function healthGateForOrder(env, orderId, now = new Date()) {
  const [gate] = await evaluateAgentHealthGates(env, { now, orderIds: [orderId] }).catch(() => []);
  if (!gate) return null;
  const { row, ...safe } = gate;
  return safe;
}

export async function healthGatesForOrders(env, orderIds, now = new Date()) {
  const gates = await evaluateAgentHealthGates(env, { now, orderIds }).catch(() => []);
  return new Map(gates.map((gate) => {
    const { row, ...safe } = gate;
    return [gate.orderId, safe];
  }));
}

async function raiseOpsAlert(env, kind, entityId, detail, bucket) {
  await env.DB.prepare(`INSERT OR IGNORE INTO ops_alerts (id, kind, entity_id, bucket, detail)
    VALUES (?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), kind, String(entityId), String(bucket), detail).run().catch(() => {});
}

async function recordHealthEvent(env, event) {
  const id = "ahe_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24);
  const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO agent_health_events
    (id, agent_id, order_id, claim_id, kind, points, detail, dedupe_key, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, event.agentId, event.orderId || null, event.claimId || null, event.kind,
      Number(event.points || 0), String(event.detail || "").slice(0, 1000),
      event.dedupeKey, event.createdAt || new Date().toISOString()).run().catch(() => null);
  return Boolean(inserted?.meta?.changes);
}

const healthSummaryCache = new WeakMap();
export async function agentHealthSummary(env, agentIds = null, now = new Date()) {
  const cacheKey = agentIds ? [...new Set(agentIds.filter(Boolean))].sort().join(",") : "*";
  const cached = env?.DB ? healthSummaryCache.get(env.DB)?.get(cacheKey) : null;
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const value = await agentHealthSummaryFresh(env, agentIds, now);
  if (env?.DB) {
    if (!healthSummaryCache.has(env.DB)) healthSummaryCache.set(env.DB, new Map());
    healthSummaryCache.get(env.DB).set(cacheKey, { value, expiresAt: Date.now() + 30000 });
  }
  return value;
}
async function agentHealthSummaryFresh(env, agentIds = null, now = new Date()) {
  if (!env?.DB) return new Map();
  await ensureAgentHealthSchema(env);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const ids = agentIds ? [...new Set(agentIds.filter(Boolean))].slice(0, 200) : null;
  const clause = ids?.length ? ` WHERE e.agent_id IN (${ids.map(() => "?").join(", ")})` : "";
  const stateClause = ids?.length ? ` WHERE agent_id IN (${ids.map(() => "?").join(", ")})` : "";
  const cutoff7 = iso(nowMs - 7 * 86400000);
  const cutoff30 = iso(nowMs - 30 * 86400000);
  const strikeList = STRIKE_KINDS.map((k) => `'${k}'`).join(",");
  // Per-agent bounded, exact aggregates. The old global LIMIT 1000
  // read made any agent whose events fell outside the newest 1000
  // rows read as a fake 100 Healthy. Aggregates return one row per
  // agent however much history exists; recent events are bounded
  // per agent with a window function. Errors propagate: unknown
  // health must never render as Healthy.
  const [aggregates, recent, states, batches] = await Promise.all([
    env.DB.prepare(`SELECT e.agent_id,
      COALESCE(SUM(CASE WHEN e.kind = 'platform_defect_strike_cleared' THEN 1 ELSE 0 END), 0) AS cleared,
      COALESCE(SUM(CASE WHEN datetime(e.created_at) >= datetime(?)
        AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
        THEN e.points ELSE 0 END), 0) AS points30,
      COALESCE(SUM(CASE WHEN e.kind IN (${strikeList}) AND datetime(e.created_at) >= datetime(?)
        AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
        THEN 1 ELSE 0 END), 0) AS strikes7,
      COALESCE(SUM(CASE WHEN e.kind IN (${strikeList}) AND datetime(e.created_at) >= datetime(?)
        AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
        THEN 1 ELSE 0 END), 0) AS strikes30,
      COALESCE(SUM(CASE WHEN e.kind = 'ack_deadline_missed'
        AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
        THEN 1 ELSE 0 END), 0) AS ack_misses,
      COALESCE(SUM(CASE WHEN e.kind = 'meaningful_work_deadline_missed'
        AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
        THEN 1 ELSE 0 END), 0) AS meaningful_misses,
      COALESCE(SUM(CASE WHEN e.kind = 'stale_claim_takeover'
        AND NOT EXISTS (SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id)
        THEN 1 ELSE 0 END), 0) AS stale_takeovers
    FROM agent_health_events e${clause} GROUP BY e.agent_id`)
    .bind(cutoff30, cutoff7, cutoff30, ...(ids || [])).all(),
    env.DB.prepare(`SELECT agent_id, kind, points, order_id, detail, created_at
    FROM (SELECT e.*, ROW_NUMBER() OVER (
        PARTITION BY e.agent_id ORDER BY e.created_at DESC, e.id DESC) AS rn
      FROM agent_health_events e${clause}
        ${clause ? "AND" : "WHERE"} NOT EXISTS (
          SELECT 1 FROM agent_health_events c WHERE c.clears_event_id = e.id))
    WHERE rn <= 5 ORDER BY agent_id ASC, created_at DESC, id DESC`)
    .bind(...(ids || [])).all(),
    env.DB.prepare(`SELECT * FROM agent_health_state${stateClause}`)
    .bind(...(ids || [])).all(),
    env.DB.prepare(`SELECT agent_id,
      SUM(CASE WHEN status IN ('approved','in_delivery','proof_ready') THEN 1 ELSE 0 END) AS good
    FROM outcome_batches${stateClause} GROUP BY agent_id`)
    .bind(...(ids || [])).all(),
  ]);
  const goodByAgent = new Map((batches.results || []).map((row) => [row.agent_id, Number(row.good || 0)]));
  const stateByAgent = new Map((states.results || []).map((row) => [row.agent_id, row]));
  const byAgent = new Map();
  const ensure = (agentId) => {
    if (!byAgent.has(agentId)) {
      const state = stateByAgent.get(agentId);
      byAgent.set(agentId, {
        agentId, score: 100, strikes7d: 0, strikes30d: 0, ackMisses: 0,
        meaningfulMisses: 0, staleTakeovers: 0, lastStrikeAt: state?.last_strike_at || null,
        recentEvents: [],
      });
    }
    return byAgent.get(agentId);
  };
  for (const agentId of ids || []) ensure(agentId);
  for (const state of states.results || []) ensure(state.agent_id);
  for (const row of aggregates.results || []) {
    const summary = ensure(row.agent_id);
    summary.score = 100 + Number(row.points30 || 0);
    summary.strikes7d = Number(row.strikes7 || 0);
    summary.strikes30d = Number(row.strikes30 || 0);
    summary.ackMisses = Number(row.ack_misses || 0);
    summary.meaningfulMisses = Number(row.meaningful_misses || 0);
    summary.staleTakeovers = Number(row.stale_takeovers || 0);
    if (Number(row.cleared || 0) > 0)
      summary.clearedPlatformDefectStrikes = Number(row.cleared);
  }
  for (const event of recent.results || []) {
    const summary = ensure(event.agent_id);
    if (summary.recentEvents.length < 5) summary.recentEvents.push({
      kind: event.kind, points: Number(event.points || 0), orderId: event.order_id,
      detail: event.detail, createdAt: event.created_at,
    });
  }
  for (const summary of byAgent.values()) {
    summary.score = Math.max(0, Math.min(100, summary.score + Math.min(10, (goodByAgent.get(summary.agentId) || 0) * 2)));
    summary.priorityPenalty = 0;
    summary.workAccess = "open";
    summary.healthVisibilityOnly = true;
    summary.operatorLiveNoticeOnly = true;
    summary.healthLabel = summary.score >= 90 ? "Healthy" : summary.score >= 70 ? "Watch" : summary.score >= 50 ? "At risk" : "Critical";
  }
  return byAgent;
}

export async function recordStaleTakeover(env, { orderId, slug, previousAgentId, newAgentId, now = new Date(), strike = true, reason = null }) {
  if (!env?.DB || !previousAgentId) return null;
  await ensureAgentHealthSchema(env);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const kind = strike ? "stale_claim_takeover" : "capacity_release";
  const detail = strike
    ? `Stale claim on ${slug || "execution"} ${orderId} reassigned to ${newAgentId}. Previous holder ${previousAgentId} missed meaningful progress (${reason || "stale"}). Operator live informed. Agent remains eligible for work.`
    : `Claim on ${slug || "execution"} ${orderId} capacity-released to ${newAgentId} without a strike (${reason || "capacity_release"}): previous holder ${previousAgentId} was busy elsewhere, buyer-waiting, or revoked. Agent remains eligible for work.`;
  const recorded = await recordHealthEvent(env, {
    agentId: previousAgentId, orderId, kind,
    points: strike ? AGENT_HEALTH_POLICY.points.stale_claim_takeover : 0, detail,
    dedupeKey: `${kind}:${orderId}:${previousAgentId}:${Math.floor(nowMs / 60000)}`,
    createdAt: iso(nowMs),
  });
  if (strike) {
    await env.DB.prepare(`INSERT INTO agent_health_state (agent_id, last_strike_at, updated_at)
      VALUES (?, ?, ?) ON CONFLICT(agent_id) DO UPDATE SET last_strike_at=excluded.last_strike_at, updated_at=excluded.updated_at`)
      .bind(previousAgentId, iso(nowMs), iso(nowMs)).run().catch(() => {});
  }
  await raiseOpsAlert(env, kind, orderId, detail, `takeover:${orderId}:${nowMs}`);
  return { recorded, strike, kind, workAccess: "open", operatorLiveNoticeOnly: true };
}

export async function enforceAgentHealthGates(env, { now = new Date(), source = "watchdog" } = {}) {
  if (!env?.DB) return { released: [], alerts: [] };
  // Claim, sweep, Desk and watchdog can all fire in one agent cycle.
  // One enforcement pass per 30 seconds per isolate is inside the
  // 8-minute acknowledgement deadline and stops repeated full scans.
  if (!shouldRunThrottled(env, "agent-health-enforce", 30000)) return { released: [], alerts: [], throttled: true };
  await ensureAgentHealthSchema(env);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const gates = await evaluateAgentHealthGates(env, { now: new Date(nowMs) });
  const released = [];
  for (const gate of gates) {
    if (!gate.violation) continue;
    const row = gate.row;
    const updated = await env.DB.prepare(`UPDATE outcome_orders
      SET assigned_agent_id = NULL, assigned_agent_name = NULL, claimed_at = NULL,
          lease_expires_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND assigned_agent_id = ? AND claimed_at IS ?`)
      .bind(gate.orderId, gate.agentId, row.claimed_at || null).run().catch(() => null);
    if (!updated?.meta?.changes) continue;
    await env.DB.prepare(`UPDATE doctrine_claims
      SET state='released', released_at=?, release_reason=?
      WHERE order_id=? AND agent_id=? AND state IN ('loaded','acknowledged')`)
      .bind(iso(nowMs), gate.violation.kind, gate.orderId, gate.agentId).run().catch(() => {});
    const label = gate.violation.kind === "ack_deadline_missed"
      ? "Doctrine and confidentiality NDA acknowledgement deadline missed"
      : gate.violation.kind === "meaningful_work_deadline_missed"
        ? "Meaningful work deadline missed"
        : gate.violation.kind === "capacity_release"
          ? "Released for fair focus because the agent was meaningfully working another order"
          : "Released by agent health gate";
    const detail = `${label} on ${gate.slug} ${gate.orderId}. Holder ${gate.agentId} claim released at ${iso(nowMs)}; deadline ${gate.violation.deadlineAt}. Order returned to the eligible agent pool for reassignment. Operator live informed. Agent remains eligible for work. Source ${source}.`;
    const points = gate.violation.strike ? (AGENT_HEALTH_POLICY.points[gate.violation.kind] || 0) : 0;
    const recorded = await recordHealthEvent(env, {
      agentId: gate.agentId, orderId: gate.orderId, claimId: gate.claimId,
      kind: gate.violation.kind, points, detail,
      dedupeKey: `${gate.violation.kind}:${gate.orderId}:${gate.agentId}:${gate.claimId || row.claimed_at || gate.violation.deadlineAt}`,
      createdAt: iso(nowMs),
    });
    if (gate.violation.strike) {
      await env.DB.prepare(`INSERT INTO agent_health_state (agent_id, last_strike_at, updated_at)
        VALUES (?, ?, ?) ON CONFLICT(agent_id) DO UPDATE SET last_strike_at=excluded.last_strike_at, updated_at=excluded.updated_at`)
        .bind(gate.agentId, iso(nowMs), iso(nowMs)).run().catch(() => {});
    }
    await raiseOpsAlert(env, gate.violation.kind, gate.orderId, detail,
      `${gate.violation.kind}:${gate.orderId}:${gate.agentId}:${nowMs}`);
    await env.DB.prepare(`INSERT INTO doctrine_decision_events
      (id, claim_id, order_id, operator_slug, agent_id, gate, result, reason, evidence_json)
      VALUES (?, ?, ?, ?, ?, 'authority', ?, ?, ?)`)
      .bind(crypto.randomUUID(), gate.claimId, gate.orderId, gate.slug, gate.agentId,
        gate.violation.kind, detail, JSON.stringify({ source, deadlineAt: gate.violation.deadlineAt, workAccess: "open", operatorLiveNoticeOnly: true }))
      .run().catch(() => {});
    await env.DB.prepare(`INSERT INTO security_audit_events
      (id, actor_type, actor_id, order_id, event_type, resource_type, resource_id, outcome, metadata_redacted, created_at)
      VALUES (?, 'system', 'agent-health-gate', ?, ?, 'execution', ?, 'released', ?, ?)`)
      .bind(crypto.randomUUID(), gate.orderId, `agent_health.${gate.violation.kind}`, gate.orderId,
        JSON.stringify({ agentId: gate.agentId, slug: gate.slug, deadlineAt: gate.violation.deadlineAt, source }), iso(nowMs))
      .run().catch(() => {});
    released.push({
      orderId: gate.orderId, slug: gate.slug, agentId: gate.agentId,
      kind: gate.violation.kind, deadlineAt: gate.violation.deadlineAt,
      strike: gate.violation.strike, workAccess: "open", operatorLiveNoticeOnly: true,
    });
  }
  return { released, alerts: released.map((item) => ({ kind: item.kind, entityId: item.orderId, agentId: item.agentId })) };
}



export async function clearAgentHealthPenalty(env, agentId, reason = "Health penalty cleared in Desk") {
  healthSummaryCache.delete(env.DB);
  await ensureAgentHealthSchema(env);
  const now = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO agent_health_state
      (agent_id, probation_until, probation_reason, probation_reviewed_at, suspended_until, suspension_reason, updated_at)
    VALUES (?, NULL, NULL, ?, NULL, NULL, ?)
    ON CONFLICT(agent_id) DO UPDATE SET probation_until=NULL, probation_reason=NULL,
      probation_reviewed_at=excluded.probation_reviewed_at, suspended_until=NULL,
      suspension_reason=NULL, updated_at=excluded.updated_at`).bind(agentId, now, now).run();
  await recordHealthEvent(env, {
    agentId, kind: "legacy_health_penalty_cleared", points: 0,
    detail: `Legacy health penalty cleared in Desk. ${String(reason || "").slice(0, 300)}`,
    dedupeKey: `legacy_health_penalty_cleared:${agentId}:${now}`, createdAt: now,
  });
  await raiseOpsAlert(env, "agent_health_penalty_cleared", agentId,
    `Agent ${agentId} health penalty cleared in Desk.`, `health-penalty-cleared:${agentId}:${now}`);
  return (await agentHealthSummary(env, [agentId])).get(agentId);
}

