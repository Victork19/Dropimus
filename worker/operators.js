// Internal operator identity and execution ledger. Desk-only data.
// Sharing an execution link creates no public commission promise.
// Compensation is mutually exclusive: executing operator OR referral
// operator, never both. Dropimus keeps the remainder. acquired_by,
// assigned_to and completed_by are separate facts. Allocations are
// calculated on gross before costs, fees, refunds and deductions.
import { cleanAttributionRef, ensureMetricsSchema, isTestEmail } from "./metrics.js";
import { shouldRunThrottled } from "./d1-reads.js";

export const DEFAULT_EXECUTING_RATE_BPS = 7000;
export const DEFAULT_REFERRAL_RATE_BPS = 1500;
export const OPERATOR_CAPABILITIES = [
  "job-application-operator", "scholarship-operator", "grant-hunter-operator",
  "client-acquisition-operator", "airdrop-hunting-operator",
];
export const ALLOCATION_BASIS = "gross_before_costs_fees_refunds_deductions";
export const parseCapabilities = (value) => {
  let parsed = value;
  if (typeof value === "string") { try { parsed = JSON.parse(value); } catch { parsed = []; } }
  if (!Array.isArray(parsed)) return [];
  return [...new Set(parsed.map(String).filter((slug) => OPERATOR_CAPABILITIES.includes(slug)))];
};
const rateBps = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 10000 ? n : fallback;
};
const randomId = (prefix) => prefix + [...crypto.getRandomValues(new Uint8Array(12))]
  .map((b) => b.toString(16).padStart(2, "0")).join("");
export const shapeOperator = (row, agents = []) => row ? {
  id: row.id, name: row.name, email: row.email || null,
  attributionRef: row.attribution_ref, status: row.status,
  executingRateBps: Number(row.executing_rate_bps ?? DEFAULT_EXECUTING_RATE_BPS),
  referralRateBps: Number(row.referral_rate_bps ?? DEFAULT_REFERRAL_RATE_BPS),
  agreementStatus: row.agreement_status || "none",
  agreementNote: row.agreement_note || null,
  approvedCapabilities: parseCapabilities(row.approved_capabilities_json),
  availabilityStatus: row.availability_status || "available",
  capacityWindows: Number(row.capacity_windows ?? 5),
  agents, createdAt: row.created_at, updatedAt: row.updated_at,
} : null;

export async function operatorForRef(env, ref) {
  const clean = cleanAttributionRef(ref);
  if (!env.DB || !clean) return null;
  await ensureMetricsSchema(env).catch(() => {});
  return env.DB.prepare("SELECT * FROM operators WHERE attribution_ref = ? AND status = 'active'")
    .bind(clean).first().catch(() => null);
}
export async function operatorForAgent(env, agentId) {
  if (!env.DB || !agentId) return null;
  await ensureMetricsSchema(env).catch(() => {});
  return env.DB.prepare(`SELECT o.* FROM operator_agents oa JOIN operators o ON o.id = oa.operator_id
    WHERE oa.agent_id = ? AND o.status = 'active'`).bind(agentId).first().catch(() => null);
}
// Association lookup includes inactive/revoked operators so the MCP gateway
// can deny their agents instead of treating them as internal Dropimus agents.
export async function operatorAssociationForAgent(env, agentId) {
  if (!env.DB || !agentId) return null;
  await ensureMetricsSchema(env).catch(() => {});
  return env.DB.prepare(`SELECT o.* FROM operator_agents oa JOIN operators o ON o.id = oa.operator_id
    WHERE oa.agent_id = ?`).bind(agentId).first().catch(() => null);
}
export async function compensationSnapshot(env, ref) {
  const operator = await operatorForRef(env, ref);
  return {
    attributionOperatorId: operator?.id || null,
    acquiredByOperatorId: operator?.id || null,
    allocationBasis: ALLOCATION_BASIS,
    executingRateBps: rateBps(operator?.executing_rate_bps, DEFAULT_EXECUTING_RATE_BPS),
    referralRateBps: rateBps(operator?.referral_rate_bps, DEFAULT_REFERRAL_RATE_BPS),
  };
}
export async function operatorEligibility(env, operatorId, slug, excludeOrderId = null) {
  if (!env.DB || !operatorId) return { eligible: false, reason: "no_operator", operator: null, activeAssigned: 0 };
  await ensureMetricsSchema(env).catch(() => {});
  const operator = await env.DB.prepare("SELECT * FROM operators WHERE id = ?").bind(operatorId).first().catch(() => null);
  if (!operator) return { eligible: false, reason: "operator_not_found", operator: null, activeAssigned: 0 };
  if (operator.status !== "active" || operator.revoked_at) return { eligible: false, reason: "operator_inactive", operator, activeAssigned: 0 };
  if (operator.agreement_status !== "agreed") return { eligible: false, reason: "operator_agreement_required", operator, activeAssigned: 0 };
  if ((operator.availability_status || "available") !== "available")
    return { eligible: false, reason: "operator_unavailable", operator, activeAssigned: 0 };
  if (!parseCapabilities(operator.approved_capabilities_json).includes(slug))
    return { eligible: false, reason: "capability_not_approved", operator, activeAssigned: 0 };
  const capacity = Math.max(0, Math.min(100, Number(operator.capacity_windows ?? 5)));
  const row = await env.DB.prepare(`SELECT COUNT(*) AS count FROM outcome_orders
    WHERE assigned_to_operator_id = ? AND payment_status IN ('Successful','Free')
      AND status IN ('queued','agent_working','awaiting_approval','approved','in_delivery','needs_info','rejected_by_user')
      AND (? IS NULL OR id != ?)`).bind(operatorId, excludeOrderId, excludeOrderId).first().catch(() => ({ count: 0 }));
  const activeAssigned = Number(row?.count || 0);
  if (activeAssigned >= capacity)
    return { eligible: false, reason: "operator_capacity_full", operator, activeAssigned, capacityWindows: capacity };
  return { eligible: true, reason: null, operator, activeAssigned, capacityWindows: capacity };
}
export async function markAssignedOperator(env, orderId, agentId, fallbackReason = null) {
  if (!env.DB || !orderId || !agentId) return null;
  await ensureMetricsSchema(env).catch(() => {});
  const operator = await operatorForAgent(env, agentId);
  await env.DB.prepare(`UPDATE outcome_orders SET assigned_to_operator_id = ?,
      executing_operator_id = ?,
      acquired_by_operator_id = COALESCE(acquired_by_operator_id, attribution_operator_id),
      assignment_fallback_reason = ?,
      allocation_basis = COALESCE(allocation_basis, ?),
      executing_rate_bps = COALESCE(executing_rate_bps, ?), updated_at = CURRENT_TIMESTAMP
    WHERE id = ?`).bind(operator?.id || null, operator?.id || null, fallbackReason, ALLOCATION_BASIS,
      operator ? rateBps(operator.executing_rate_bps, DEFAULT_EXECUTING_RATE_BPS) : null, orderId)
    .run().catch(() => {});
  return operator;
}
export async function markExecutingOperator(env, orderId, agentId) {
  return markAssignedOperator(env, orderId, agentId);
}
export async function markCompletedOperator(env, orderId, agentId) {
  if (!env.DB || !orderId || !agentId) return null;
  await ensureMetricsSchema(env).catch(() => {});
  const operator = await operatorForAgent(env, agentId);
  await env.DB.prepare(`UPDATE outcome_orders SET completed_by_operator_id = ?,
      executing_operator_id = COALESCE(?, executing_operator_id),
      updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(operator?.id || null, operator?.id || null, orderId).run().catch(() => {});
  return operator;
}
export async function associatedAgentIds(env, operatorId) {
  if (!env.DB || !operatorId) return [];
  await ensureMetricsSchema(env).catch(() => {});
  const rows = await env.DB.prepare("SELECT agent_id FROM operator_agents WHERE operator_id = ?")
    .bind(operatorId).all().catch(() => ({ results: [] }));
  return (rows.results || []).map((row) => row.agent_id);
}

function completedAtFor(order, now) {
  if (order.completed_at) return order.completed_at;
  const paidAt = Date.parse(order.paid_at || "");
  if (!Number.isFinite(paidAt)) return null;
  const days = [3, 7, 14, 30].includes(Number(order.window_days)) ? Number(order.window_days) : 7;
  const end = paidAt + days * 86400000;
  return now.getTime() >= end ? new Date(end).toISOString() : null;
}

export async function syncExecutionLedger(env, now = new Date()) {
  if (!env.DB) return { synced: 0 };
  await ensureMetricsSchema(env);
  // Only live paid windows that have ended can enter the ledger.
  // The old SELECT * full scan re-read every order ever created on
  // every Desk statement view; proof presence and the existing
  // ledger row ride the same query instead of two reads per order.
  const orders = ((await env.DB.prepare(`SELECT o.*,
      EXISTS (SELECT 1 FROM outcome_proof pr WHERE pr.order_id = o.id) AS has_proof,
      l.id AS ledger_id, l.paid_minor AS ledger_paid_minor,
      l.operator_id AS ledger_operator_id, l.kind AS ledger_kind,
      l.gross_minor AS ledger_gross_minor, l.refund_minor AS ledger_refund_minor,
      l.net_minor AS ledger_net_minor, l.rate_bps AS ledger_rate_bps,
      l.operator_share_minor AS ledger_operator_share_minor,
      l.dropimus_share_minor AS ledger_dropimus_share_minor,
      l.status AS ledger_status, l.completed_at AS ledger_completed_at
    FROM outcome_orders o LEFT JOIN execution_ledger l ON l.order_id = o.id
    WHERE o.payment_status IN ('Successful','Refunded') AND o.paid_at IS NOT NULL
      AND o.payment_environment = 'live' AND COALESCE(o.is_test, 0) = 0
      AND (o.completed_at IS NOT NULL
        OR datetime(o.paid_at, '+' || CASE WHEN o.window_days IN (3,7,14,30) THEN o.window_days ELSE 7 END || ' days') <= datetime(?))
    ORDER BY o.paid_at ASC LIMIT 1000`).bind(now.toISOString()).all()).results || []);
  const operators = new Map(((await env.DB.prepare("SELECT * FROM operators").all()).results || [])
    .map((row) => [row.id, row]));
  const agentOperator = new Map(((await env.DB.prepare("SELECT * FROM operator_agents").all()).results || [])
    .map((row) => [row.agent_id, row.operator_id]));
  let synced = 0;
  for (const order of orders) {
    const completedAt = completedAtFor(order, now);
    if (!completedAt) continue;
    if (isTestEmail(order.email) || Number(order.is_test || 0)) continue;
    if (!["Successful", "Refunded"].includes(order.payment_status) || !order.paid_at) continue;
    if (order.payment_environment !== "live") continue;
    const grossMinor = Math.max(0, Number(order.deposit_minor || 0));
    const refundMinor = Math.min(grossMinor, Math.max(0,
      Number(order.refunded_minor || (order.payment_status === "Refunded" ? grossMinor : 0))));
    const netMinor = grossMinor - refundMinor;
    const acquiredByOperatorId = order.acquired_by_operator_id || order.attribution_operator_id || null;
    const assignedToOperatorId = order.assigned_to_operator_id || order.executing_operator_id
      || (order.assigned_agent_id ? agentOperator.get(order.assigned_agent_id) : null) || null;
    // Completion must be proof-backed: assignment alone never earns.
    const hasProof = Number(order.has_proof || 0) > 0;
    const completedByOperatorId = order.completed_by_operator_id || null;
    const executingOperatorId = completedByOperatorId;
    const attributionOperatorId = acquiredByOperatorId;
    let kind = "none"; let operatorId = null; let rate = 0;
    if (executingOperatorId && operators.has(executingOperatorId)) {
      kind = "executing"; operatorId = executingOperatorId;
      rate = rateBps(order.executing_rate_bps,
        rateBps(operators.get(operatorId)?.executing_rate_bps, DEFAULT_EXECUTING_RATE_BPS));
    } else if (attributionOperatorId && operators.has(attributionOperatorId)) {
      kind = "referral"; operatorId = attributionOperatorId;
      rate = rateBps(order.referral_rate_bps,
        rateBps(operators.get(operatorId)?.referral_rate_bps, DEFAULT_REFERRAL_RATE_BPS));
    }
    // Gross allocation: costs, processor fees, refunds and deductions do
    // not reduce the operator or Dropimus allocation base.
    const operatorShareMinor = kind === "none" ? 0 : Math.round(grossMinor * rate / 10000);
    const dropimusShareMinor = grossMinor - operatorShareMinor;
    const existing = order.ledger_id ? { id: order.ledger_id, paid_minor: order.ledger_paid_minor } : null;
    const paidMinor = Number(existing?.paid_minor || 0);
    const agreementOk = !operatorId || operators.get(operatorId)?.agreement_status === "agreed";
    // Refund guard (layer 10): gross allocation stays as agreed, but
    // settlement is held for Victor review when a refund means the net
    // collected no longer covers the operator share. Cash never leaves
    // on money already returned to the buyer.
    const status = grossMinor <= 0 || netMinor <= 0 ? "reversed"
      : !hasProof && kind === "executing" ? "held_incomplete"
      : refundMinor > 0 && netMinor < operatorShareMinor ? "held_refund_review"
      : !agreementOk ? "held_no_agreement"
      : paidMinor >= operatorShareMinor ? "paid"
      : paidMinor > 0 ? "partially_paid" : "accrued";
    const unchanged = existing && order.completed_at
      && (order.ledger_operator_id || null) === operatorId && order.ledger_kind === kind
      && Number(order.ledger_gross_minor) === grossMinor && Number(order.ledger_refund_minor) === refundMinor
      && Number(order.ledger_net_minor) === netMinor && Number(order.ledger_rate_bps) === rate
      && Number(order.ledger_operator_share_minor) === operatorShareMinor
      && Number(order.ledger_dropimus_share_minor) === dropimusShareMinor
      && order.ledger_status === status && order.ledger_completed_at === completedAt;
    if (unchanged) continue;
    await env.DB.prepare(`UPDATE outcome_orders SET completed_at = COALESCE(completed_at, ?),
        acquired_by_operator_id = COALESCE(acquired_by_operator_id, ?),
        assigned_to_operator_id = COALESCE(assigned_to_operator_id, ?),
        completed_by_operator_id = COALESCE(completed_by_operator_id, ?),
        executing_operator_id = COALESCE(executing_operator_id, ?),
        allocation_basis = COALESCE(allocation_basis, ?),
        compensation_kind = ?, compensation_operator_id = ?, compensation_rate_bps = ?,
        compensation_snapshot_at = COALESCE(compensation_snapshot_at, CURRENT_TIMESTAMP),
        updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .bind(completedAt, acquiredByOperatorId, assignedToOperatorId, completedByOperatorId,
        executingOperatorId, ALLOCATION_BASIS, kind, operatorId, rate, order.id).run().catch(() => {});
    if (existing) {
      await env.DB.prepare(`UPDATE execution_ledger SET operator_id = ?, kind = ?, currency = ?,
          gross_minor = ?, refund_minor = ?, net_minor = ?, rate_bps = ?,
          operator_share_minor = ?, dropimus_share_minor = ?, status = ?, completed_at = ?,
          acquired_by_operator_id = ?, assigned_to_operator_id = ?, completed_by_operator_id = ?,
          allocation_basis = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .bind(operatorId, kind, String(order.checkout_currency || "NGN").toUpperCase(),
          grossMinor, refundMinor, netMinor, rate, operatorShareMinor, dropimusShareMinor,
          status, completedAt, acquiredByOperatorId, assignedToOperatorId, completedByOperatorId,
          ALLOCATION_BASIS, existing.id).run();
    } else {
      await env.DB.prepare(`INSERT OR IGNORE INTO execution_ledger
        (id, order_id, operator_id, kind, currency, gross_minor, refund_minor, net_minor,
         rate_bps, operator_share_minor, dropimus_share_minor, paid_minor, status, completed_at,
         acquired_by_operator_id, assigned_to_operator_id, completed_by_operator_id, allocation_basis)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`)
        .bind(randomId("led_"), order.id, operatorId, kind,
          String(order.checkout_currency || "NGN").toUpperCase(), grossMinor, refundMinor,
          netMinor, rate, operatorShareMinor, dropimusShareMinor, status, completedAt,
          acquiredByOperatorId, assignedToOperatorId, completedByOperatorId, ALLOCATION_BASIS).run();
    }
    synced += 1;
  }
  return { synced };
}

export async function operatorStatement(env, now = new Date()) {
  if (shouldRunThrottled(env, "operator-ledger-sync", 60000)) await syncExecutionLedger(env, now);
  const operators = ((await env.DB.prepare("SELECT * FROM operators ORDER BY created_at ASC").all()).results || []);
  const links = ((await env.DB.prepare("SELECT * FROM operator_agents ORDER BY created_at ASC").all()).results || []);
  const ledger = ((await env.DB.prepare(`SELECT l.*, o.slug, o.offer_name, o.attribution_ref,
      o.assigned_agent_id, o.window_days, o.assignment_fallback_reason FROM execution_ledger l
    LEFT JOIN outcome_orders o ON o.id = l.order_id ORDER BY l.completed_at DESC, l.created_at DESC LIMIT 200`).all()).results || []);
  const settlements = ((await env.DB.prepare("SELECT * FROM operator_settlements ORDER BY created_at DESC LIMIT 200").all()).results || []);
  const shapedLedger = ledger.map((row) => ({
    id: row.id, orderId: row.order_id, operatorId: row.operator_id, kind: row.kind,
    slug: row.slug, offerName: row.offer_name, attributionRef: row.attribution_ref,
    assignedAgentId: row.assigned_agent_id, windowDays: Number(row.window_days || 7),
    acquiredByOperatorId: row.acquired_by_operator_id || null,
    assignedToOperatorId: row.assigned_to_operator_id || null,
    completedByOperatorId: row.completed_by_operator_id || null,
    assignmentFallbackReason: row.assignment_fallback_reason || null,
    allocationBasis: row.allocation_basis || ALLOCATION_BASIS,
    currency: row.currency, grossMinor: Number(row.gross_minor || 0),
    refundMinor: Number(row.refund_minor || 0), netMinor: Number(row.net_minor || 0),
    rateBps: Number(row.rate_bps || 0), operatorShareMinor: Number(row.operator_share_minor || 0),
    dropimusShareMinor: Number(row.dropimus_share_minor || 0), paidMinor: Number(row.paid_minor || 0),
    outstandingMinor: Math.max(0, Number(row.operator_share_minor || 0) - Number(row.paid_minor || 0)),
    overpaidMinor: Math.max(0, Number(row.paid_minor || 0) - Number(row.operator_share_minor || 0)),
    status: row.status, completedAt: row.completed_at, createdAt: row.created_at, updatedAt: row.updated_at,
  }));
  // Totals aggregate in SQL over the whole ledger; the shaped page
  // above is bounded at 200 rows for Desk display.
  const totalRows = ((await env.DB.prepare(`SELECT operator_id, currency,
      COALESCE(SUM(gross_minor),0) AS gross, COALESCE(SUM(refund_minor),0) AS refund,
      COALESCE(SUM(net_minor),0) AS net, COALESCE(SUM(operator_share_minor),0) AS share,
      COALESCE(SUM(dropimus_share_minor),0) AS dropimus, COALESCE(SUM(paid_minor),0) AS paid,
      COALESCE(SUM(CASE WHEN status IN ('held_no_agreement','held_refund_review','held_incomplete','reversed') THEN 0
        ELSE MAX(0, MIN(operator_share_minor, net_minor) - paid_minor) END),0) AS outstanding,
      COALESCE(SUM(CASE WHEN status IN ('held_no_agreement','held_refund_review','held_incomplete')
        THEN MAX(0, operator_share_minor - paid_minor) ELSE 0 END),0) AS held,
      COALESCE(SUM(MAX(0, paid_minor - operator_share_minor)),0) AS overpaid,
      COUNT(*) AS entries
    FROM execution_ledger WHERE operator_id IS NOT NULL GROUP BY operator_id, currency`).all().catch(() => ({ results: [] }))).results || []);
  const totalsByOperatorCurrency = totalRows.map((row) => ({
    operatorId: row.operator_id, currency: row.currency,
    completedRevenueMinor: Number(row.gross || 0), grossMinor: Number(row.gross || 0),
    refundMinor: Number(row.refund || 0), netMinor: Number(row.net || 0),
    operatorShareMinor: Number(row.share || 0), dropimusShareMinor: Number(row.dropimus || 0),
    paidMinor: Number(row.paid || 0), outstandingMinor: Number(row.outstanding || 0),
    heldMinor: Number(row.held || 0), overpaidMinor: Number(row.overpaid || 0),
    entries: Number(row.entries || 0),
  }));
  return {
    ok: true,
    operators: operators.map((row) => shapeOperator(row,
      links.filter((link) => link.operator_id === row.id).map((link) => link.agent_id))),
    ledger: shapedLedger,
    totalsByOperatorCurrency,
    settlements: settlements.map((row) => ({ id: row.id, operatorId: row.operator_id,
      currency: row.currency, amountMinor: Number(row.amount_minor || 0), method: row.method,
      reference: row.reference, note: row.note, createdBy: row.created_by, createdAt: row.created_at })),
    confidentiality: { customerIdentityRedacted: true,
      operatorReportingFields: ["orderId", "slug", "status", "counts", "money", "attributionRef"],
      neverReported: ["customer name", "customer email", "brief", "documents", "messages", "evidence content"] },
    policy: {
      mutuallyExclusive: true,
      defaultExecutingRateBps: DEFAULT_EXECUTING_RATE_BPS,
      defaultReferralRateBps: DEFAULT_REFERRAL_RATE_BPS,
      allocationBasis: ALLOCATION_BASIS,
      note: "Internal Desk ledger only. No public commission promise. Executing operator share and referral share never both apply to one order. Allocations use gross before costs, fees, refunds and deductions; refunds are reported separately. Settlement is manual in Desk and blocked until agreement_status is agreed.",
      completedDefinition: "Verified live paid execution whose paid window has ended. Sandbox, test, free, unpaid and legacy unknown-environment orders do not accrue.",
    },
  };
}

export async function upsertOperator(env, body) {
  await ensureMetricsSchema(env);
  const name = String(body.name || "").trim().slice(0, 120);
  const email = body.email ? String(body.email).trim().toLowerCase().slice(0, 200) : null;
  const ref = cleanAttributionRef(body.attributionRef || body.attribution_ref || body.ref);
  if (name.length < 2) return { ok: false, status: 400, error: "Operator name is required." };
  if (!ref) return { ok: false, status: 400, error: "Attribution ref must be 3 to 64 letters, numbers, hyphens or underscores." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, status: 400, error: "Operator email is not valid." };
  const executingRateBps = body.executingRateBps === undefined && body.executing_rate_bps === undefined
    ? DEFAULT_EXECUTING_RATE_BPS : rateBps(body.executingRateBps ?? body.executing_rate_bps, -1);
  const referralRateBps = body.referralRateBps === undefined && body.referral_rate_bps === undefined
    ? DEFAULT_REFERRAL_RATE_BPS : rateBps(body.referralRateBps ?? body.referral_rate_bps, -1);
  if (executingRateBps < 0 || referralRateBps < 0)
    return { ok: false, status: 400, error: "Rates must be whole basis points from 0 to 10000." };
  const status = ["active", "inactive"].includes(body.status) ? body.status : "active";
  const agreementStatus = ["none", "pending", "agreed"].includes(body.agreementStatus || body.agreement_status)
    ? (body.agreementStatus || body.agreement_status) : "none";
  const rawCapabilities = body.approvedCapabilities ?? body.approved_capabilities ?? body.capabilities;
  const approvedCapabilities = parseCapabilities(rawCapabilities);
  if (rawCapabilities !== undefined && (!Array.isArray(rawCapabilities)
      || rawCapabilities.some((slug) => !OPERATOR_CAPABILITIES.includes(String(slug)))))
    return { ok: false, status: 400, error: "Approved capabilities must be marketed execution slugs." };
  const availabilityStatus = ["available", "paused", "unavailable"].includes(body.availabilityStatus || body.availability_status)
    ? (body.availabilityStatus || body.availability_status) : "available";
  const capacityWindows = body.capacityWindows === undefined && body.capacity_windows === undefined
    ? 5 : Number(body.capacityWindows ?? body.capacity_windows);
  if (!Number.isInteger(capacityWindows) || capacityWindows < 0 || capacityWindows > 100)
    return { ok: false, status: 400, error: "Operator capacity must be a whole number from 0 to 100 active windows." };
  const existing = body.id
    ? await env.DB.prepare("SELECT * FROM operators WHERE id = ?").bind(String(body.id)).first()
    : await env.DB.prepare("SELECT * FROM operators WHERE attribution_ref = ?").bind(ref).first();
  const agreementVersion = String(body.agreementVersion || body.agreement_version || existing?.agreement_version || "").trim().slice(0, 80) || null;
  if (agreementStatus === "agreed" && !agreementVersion)
    return { ok: false, status: 400, error: "Agreement version is required before an operator can access customer work." };
  const clash = await env.DB.prepare("SELECT id FROM operators WHERE attribution_ref = ? AND id != ?")
    .bind(ref, existing?.id || "").first();
  if (clash) return { ok: false, status: 409, error: "That attribution ref already belongs to another operator." };
  const id = existing?.id || randomId("op_");
  if (existing) {
    await env.DB.prepare(`UPDATE operators SET name = ?, email = ?, attribution_ref = ?, status = ?,
      executing_rate_bps = ?, referral_rate_bps = ?, agreement_status = ?, agreement_note = ?,
      approved_capabilities_json = ?, availability_status = ?, capacity_windows = ?,
      agreement_version = ?, approved_at = CASE WHEN ? = 'active' AND ? = 'agreed' THEN COALESCE(approved_at, CURRENT_TIMESTAMP) ELSE approved_at END,
      revoked_at = CASE WHEN ? != 'active' THEN CURRENT_TIMESTAMP ELSE NULL END,
      updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .bind(name, email, ref, status, executingRateBps, referralRateBps, agreementStatus,
        String(body.agreementNote || body.agreement_note || "").slice(0, 500) || null,
        JSON.stringify(approvedCapabilities), availabilityStatus, capacityWindows,
        agreementVersion, status, agreementStatus, status, id).run().catch(async () => {
          // Pre-0034 database: core operator fields still save; gateway
          // agreement check uses agreement_status which already exists.
          await env.DB.prepare(`UPDATE operators SET name = ?, email = ?, attribution_ref = ?, status = ?,
            executing_rate_bps = ?, referral_rate_bps = ?, agreement_status = ?, agreement_note = ?,
            approved_capabilities_json = ?, availability_status = ?, capacity_windows = ?,
            updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
            .bind(name, email, ref, status, executingRateBps, referralRateBps, agreementStatus,
              String(body.agreementNote || body.agreement_note || "").slice(0, 500) || null,
              JSON.stringify(approvedCapabilities), availabilityStatus, capacityWindows, id).run();
        });
  } else {
    await env.DB.prepare(`INSERT INTO operators
      (id, name, email, attribution_ref, status, executing_rate_bps, referral_rate_bps, agreement_status, agreement_note,
       approved_capabilities_json, availability_status, capacity_windows, agreement_version, approved_at, revoked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'active' AND ? = 'agreed' THEN CURRENT_TIMESTAMP ELSE NULL END,
        CASE WHEN ? != 'active' THEN CURRENT_TIMESTAMP ELSE NULL END)`)
      .bind(id, name, email, ref, status, executingRateBps, referralRateBps, agreementStatus,
        String(body.agreementNote || body.agreement_note || "").slice(0, 500) || null,
        JSON.stringify(approvedCapabilities), availabilityStatus, capacityWindows, agreementVersion, status, agreementStatus, status).run().catch(async () => {
          await env.DB.prepare(`INSERT INTO operators
            (id, name, email, attribution_ref, status, executing_rate_bps, referral_rate_bps, agreement_status, agreement_note,
             approved_capabilities_json, availability_status, capacity_windows)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .bind(id, name, email, ref, status, executingRateBps, referralRateBps, agreementStatus,
              String(body.agreementNote || body.agreement_note || "").slice(0, 500) || null,
              JSON.stringify(approvedCapabilities), availabilityStatus, capacityWindows).run();
        });
  }
  const row = await env.DB.prepare("SELECT * FROM operators WHERE id = ?").bind(id).first();
  return { ok: true, operator: shapeOperator(row, await associatedAgentIds(env, id)) };
}

export async function associateOperatorAgent(env, body) {
  await ensureMetricsSchema(env);
  const operatorId = String(body.operatorId || body.operator_id || "");
  const agentId = String(body.agentId || body.agent_id || "").trim().slice(0, 120);
  if (!operatorId || !agentId) return { ok: false, status: 400, error: "operatorId and agentId are required." };
  const operator = await env.DB.prepare("SELECT * FROM operators WHERE id = ?").bind(operatorId).first();
  if (!operator) return { ok: false, status: 404, error: "Operator not found." };
  const credential = await env.DB.prepare("SELECT agent_id, revoked_at FROM agent_credentials WHERE agent_id = ?")
    .bind(agentId).first().catch(() => null);
  const presence = await env.DB.prepare("SELECT id, revoked_at FROM mcp_agents WHERE id = ?")
    .bind(agentId).first().catch(() => null);
  if (!credential && !presence) return { ok: false, status: 404, error: "Agent not found. Create the agent credential first." };
  if (body.remove === true) {
    await env.DB.prepare("DELETE FROM operator_agents WHERE agent_id = ? AND operator_id = ?")
      .bind(agentId, operatorId).run();
  } else {
    await env.DB.prepare(`INSERT INTO operator_agents (agent_id, operator_id) VALUES (?, ?)
      ON CONFLICT(agent_id) DO UPDATE SET operator_id = excluded.operator_id`)
      .bind(agentId, operatorId).run();
  }
  return { ok: true, operator: shapeOperator(operator, await associatedAgentIds(env, operatorId)) };
}

export async function recordOperatorSettlement(env, body) {
  await syncExecutionLedger(env);
  const operatorId = String(body.operatorId || body.operator_id || "");
  const currency = String(body.currency || "").trim().toUpperCase();
  const amountMinor = Math.floor(Number(body.amountMinor ?? body.amount_minor));
  const reference = String(body.reference || "").trim().slice(0, 160) || null;
  if (!operatorId || !/^[A-Z]{3}$/.test(currency) || !Number.isInteger(amountMinor) || amountMinor <= 0)
    return { ok: false, status: 400, error: "operatorId, currency and positive amountMinor are required." };
  if (!reference) return { ok: false, status: 400, error: "Settlement reference is required so replays are idempotent." };
  const operator = await env.DB.prepare("SELECT * FROM operators WHERE id = ?").bind(operatorId).first();
  if (!operator) return { ok: false, status: 404, error: "Operator not found." };
  if (operator.agreement_status !== "agreed")
    return { ok: false, status: 409, error: "Settlement blocked until the operator agreement is marked agreed." };
  if (reference) {
    const existing = await env.DB.prepare(`SELECT * FROM operator_settlements
      WHERE operator_id = ? AND currency = ? AND reference = ?`).bind(operatorId, currency, reference).first();
    if (existing) return { ok: true, idempotentReplay: true, settlementId: existing.id, allocatedMinor: Number(existing.amount_minor || 0) };
  }
  const rows = ((await env.DB.prepare(`SELECT * FROM execution_ledger
    WHERE operator_id = ? AND currency = ? AND status IN ('accrued','partially_paid')
    ORDER BY completed_at ASC, created_at ASC`).bind(operatorId, currency).all()).results || [])
    .filter((row) => Math.min(Number(row.operator_share_minor || 0), Number(row.net_minor || 0)) > Number(row.paid_minor || 0));
  // Settleable never exceeds net cash collected on the entry.
  const outstanding = rows.reduce((sum, row) => sum + Math.min(Number(row.operator_share_minor || 0), Number(row.net_minor || 0)) - Number(row.paid_minor || 0), 0);
  if (!outstanding) return { ok: false, status: 409, error: "No outstanding operator share in that currency." };
  if (amountMinor > outstanding)
    return { ok: false, status: 409, error: `Settlement exceeds outstanding share (${outstanding} minor units).` };
  const settlementId = randomId("set_");
  await env.DB.prepare(`INSERT INTO operator_settlements
    (id, operator_id, currency, amount_minor, method, reference, note, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'victor-desk')`)
    .bind(settlementId, operatorId, currency, amountMinor,
      String(body.method || "manual").slice(0, 80), reference,
      String(body.note || "").slice(0, 500) || null).run();
  let remaining = amountMinor;
  for (const row of rows) {
    if (!remaining) break;
    const due = Math.min(Number(row.operator_share_minor || 0), Number(row.net_minor || 0)) - Number(row.paid_minor || 0);
    const allocation = Math.min(due, remaining);
    const paidMinor = Number(row.paid_minor || 0) + allocation;
    await env.DB.prepare("INSERT INTO operator_settlement_allocations (id, settlement_id, ledger_id, amount_minor) VALUES (?, ?, ?, ?)")
      .bind(randomId("alloc_"), settlementId, row.id, allocation).run();
    const moved = await env.DB.prepare(`UPDATE execution_ledger SET paid_minor = ?,
      status = CASE WHEN ? >= operator_share_minor THEN 'paid' ELSE 'partially_paid' END,
      updated_at = CURRENT_TIMESTAMP WHERE id = ? AND paid_minor = ?`).bind(paidMinor, paidMinor, row.id, Number(row.paid_minor || 0)).run();
    if (!moved?.meta?.changes) {
      // Concurrent settlement won first. Compensate this attempt.
      await env.DB.prepare("DELETE FROM operator_settlement_allocations WHERE settlement_id = ?").bind(settlementId).run().catch(() => {});
      await env.DB.prepare("DELETE FROM operator_settlements WHERE id = ?").bind(settlementId).run().catch(() => {});
      return { ok: false, status: 409, error: "Settlement state changed concurrently. Nothing was settled by this attempt; refresh the statement." };
    }
    remaining -= allocation;
  }
  return { ok: true, settlementId, allocatedMinor: amountMinor - remaining };
}
