// Controlled flagship cohort proof: cap, per-customer record, feedback,
// case-study permission and incident containment. Real live paid orders
// only. Sandbox/test never counts as cohort proof.
import { FLAGSHIP_SLUGS, FLAGSHIP_COHORT, FLAGSHIP_OFFERS, cohortScopeFor, cohortTargets } from "./flagship.js";
import { ensureDeliverySchema } from "./delivery-measurement.js";

const readyByDb = new WeakMap();
export async function ensureCohortSchema(env) {
  if (!env?.DB) return false;
  if (readyByDb.has(env.DB)) return readyByDb.get(env.DB);
  const ready = (async () => {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS flagship_cohort_feedback (
      order_id TEXT PRIMARY KEY, slug TEXT NOT NULL, customer_key TEXT,
      would_buy_again INTEGER CHECK (would_buy_again IS NULL OR would_buy_again IN (0,1)),
      referral_status TEXT NOT NULL DEFAULT 'none' CHECK (referral_status IN ('none','invited','referred_paid','declined')),
      upgrade_status TEXT NOT NULL DEFAULT 'none' CHECK (upgrade_status IN ('none','interested','upgraded','declined')),
      case_study_permission INTEGER NOT NULL DEFAULT 0 CHECK (case_study_permission IN (0,1)),
      case_study_status TEXT NOT NULL DEFAULT 'not_requested' CHECK (case_study_status IN ('not_requested','permission_granted','draft','approved','published','declined')),
      buyer_quote TEXT, outcome_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS flagship_incidents (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('privacy','payment')),
      order_id TEXT, slug TEXT, contained INTEGER NOT NULL DEFAULT 0 CHECK (contained IN (0,1)),
      summary TEXT NOT NULL, contained_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_flagship_feedback_slug ON flagship_cohort_feedback(slug, case_study_status)").run().catch(() => {});
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_flagship_incidents_contained ON flagship_incidents(contained, kind, created_at)").run().catch(() => {});
    // Delivery measurement additions for complete fulfilment cost.
    await ensureDeliverySchema(env).catch(() => false);
    for (const sql of [
      "ALTER TABLE delivery_measurements ADD COLUMN support_rate_minor_per_minute INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN fulfilment_cost_minor INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN fulfilment_cost_currency TEXT",
      "ALTER TABLE delivery_measurements ADD COLUMN blocked_count INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN blocked_reasons_json TEXT",
    ]) await env.DB.prepare(sql).run().catch(() => {});
    return true;
  })().catch(() => false);
  readyByDb.set(env.DB, ready);
  return ready;
}
export function customerKeyFor({ accountId = null, email = "" } = {}) {
  if (accountId) return `account:${accountId}`;
  const clean = String(email || "").trim().toLowerCase();
  return clean ? `email:${clean}` : null;
}
const scopeIds = FLAGSHIP_SLUGS.flatMap((slug) => FLAGSHIP_OFFERS[slug].cohortScopeIds);
export async function flagshipCohortGate(env, { slug, scopeId, accountId = null, email = "", sandboxOrTest = false } = {}) {
  if (!cohortScopeFor(slug, scopeId)) return { ok: true, cohort: false };
  if (sandboxOrTest) return { ok: true, cohort: true, sandboxOrTest: true, cap: FLAGSHIP_COHORT.maxUniquePaidCustomersPerOffer };
  if (!env?.DB) return { ok: false, status: 503, code: "cohort_unavailable", error: "Flagship cohort places cannot be checked right now. No payment was taken." };
  await ensureCohortSchema(env);
  const customerKey = customerKeyFor({ accountId, email });
  const rows = ((await env.DB.prepare(`SELECT account_id, lower(email) AS email,
      payment_status, payment_environment, is_test, created_at
    FROM outcome_orders
    WHERE slug = ? AND scope_id = ? AND coalesce(is_test,0) = 0
      AND (
        (payment_environment = 'live' AND payment_status IN ('Successful','Refunded'))
        OR (payment_status IN ('Unpaid','awaiting_payment') AND created_at >= datetime('now','-2 hours'))
      )
    ORDER BY created_at ASC LIMIT 200`).bind(slug, scopeId).all().catch(() => ({ results: [] }))).results || []);
  const paidKeys = new Set();
  const heldKeys = new Set();
  for (const row of rows) {
    const key = customerKeyFor({ accountId: row.account_id, email: row.email });
    if (!key) continue;
    heldKeys.add(key);
    if (row.payment_environment === "live" && ["Successful", "Refunded"].includes(row.payment_status)) paidKeys.add(key);
  }
  const existingCustomer = customerKey ? paidKeys.has(customerKey) : false;
  const otherHeld = [...heldKeys].filter((key) => key !== customerKey).length;
  const placesLeftForNew = Math.max(0, FLAGSHIP_COHORT.maxUniquePaidCustomersPerOffer - otherHeld);
  if (!existingCustomer && otherHeld >= FLAGSHIP_COHORT.maxUniquePaidCustomersPerOffer) {
    return { ok: false, status: 409, code: "flagship_cohort_full", waitlist: true, cohort: true,
      cap: FLAGSHIP_COHORT.maxUniquePaidCustomersPerOffer, paidCustomers: paidKeys.size, heldPlaces: heldKeys.size, placesLeftForNew: 0,
      error: `${FLAGSHIP_OFFERS[slug].name} controlled cohort is full at ${FLAGSHIP_COHORT.maxUniquePaidCustomersPerOffer} paid customers. The next cohort opens after proof review. No payment was taken. Existing cohort customers may still repeat or upgrade.` };
  }
  return { ok: true, cohort: true, cap: FLAGSHIP_COHORT.maxUniquePaidCustomersPerOffer,
    paidCustomers: paidKeys.size, heldPlaces: heldKeys.size, placesLeftForNew,
    existingCustomer, repeatOrUpgradeAllowed: existingCustomer };
}
function parseJson(value, fallback = {}) {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}
export async function flagshipCohortSummary(env) {
  if (!env?.DB || !(await ensureCohortSchema(env))) {
    return { ...cohortTargets([], []), records: [], incidents: [], source: "cohort schema unavailable" };
  }
  const marks = scopeIds.map(() => "?").join(",");
  const rows = ((await env.DB.prepare(`SELECT o.id, o.slug, o.scope_id, o.account_id, lower(o.email) AS email,
      o.status, o.payment_status, o.payment_environment, o.is_test, o.parent_order_id,
      o.deposit_minor, o.collected_minor, o.checkout_currency, o.refunded_minor, o.refund_due_minor,
      o.input_pack_json, o.scope_snapshot_json, o.created_at, o.paid_at, o.due_at,
      m.completed_at, m.floor_met, m.support_minutes, m.fulfilment_minutes,
      m.token_cost_minor, m.partner_commission_minor, m.payment_fee_minor,
      m.support_rate_minor_per_minute, m.fulfilment_cost_minor, m.fulfilment_cost_currency,
      m.blocked_count, m.blocked_reasons_json, m.renewal_order_id,
      f.would_buy_again, f.referral_status, f.upgrade_status,
      f.case_study_permission, f.case_study_status, f.buyer_quote, f.outcome_json
    FROM outcome_orders o
    LEFT JOIN delivery_measurements m ON m.order_id = o.id
    LEFT JOIN flagship_cohort_feedback f ON f.order_id = o.id
    WHERE o.slug IN (${FLAGSHIP_SLUGS.map(() => "?").join(",")})
      AND o.scope_id IN (${marks})
      AND o.payment_environment = 'live' AND coalesce(o.is_test,0) = 0
      AND o.payment_status IN ('Successful','Refunded')
    ORDER BY o.paid_at ASC, o.created_at ASC LIMIT 500`)
    .bind(...FLAGSHIP_SLUGS, ...scopeIds).all().catch(() => ({ results: [] }))).results || []);
  const ids = rows.map((row) => row.id);
  const workByOrder = new Map();
  if (ids.length) {
    for (let i = 0; i < ids.length; i += 90) {
      const chunk = ids.slice(i, i + 90);
      const work = ((await env.DB.prepare(`SELECT order_id,
          SUM(CASE WHEN researched_at IS NOT NULL THEN 1 ELSE 0 END) AS researched,
          SUM(CASE WHEN screened_at IS NOT NULL THEN 1 ELSE 0 END) AS screened,
          SUM(CASE WHEN qualified_at IS NOT NULL THEN 1 ELSE 0 END) AS qualified,
          SUM(CASE WHEN prepared_at IS NOT NULL THEN 1 ELSE 0 END) AS prepared,
          SUM(CASE WHEN submitted_at IS NOT NULL AND submission_id IS NOT NULL THEN 1 ELSE 0 END) AS submitted,
          SUM(CASE WHEN stage IN ('blocked','awaiting_customer_auth','awaiting_customer_action') THEN 1 ELSE 0 END) AS blocked
        FROM work_items WHERE order_id IN (${chunk.map(() => "?").join(",")}) GROUP BY order_id`)
        .bind(...chunk).all().catch(() => ({ results: [] }))).results || []);
      for (const row of work) workByOrder.set(row.order_id, row);
    }
  }
  // Repeat: later live paid flagship order by same customer. Upgrade:
  // later bundle/upgrade scholarship order or Desk feedback status.
  const byCustomer = new Map();
  for (const row of rows) {
    const key = customerKeyFor({ accountId: row.account_id, email: row.email });
    if (!byCustomer.has(key)) byCustomer.set(key, []);
    byCustomer.get(key).push(row);
  }
  const records = rows.map((row) => {
    const customerKey = customerKeyFor({ accountId: row.account_id, email: row.email });
    const siblings = byCustomer.get(customerKey) || [];
    const later = siblings.filter((other) => other.id !== row.id && String(other.paid_at || other.created_at) > String(row.paid_at || row.created_at));
    const work = workByOrder.get(row.id) || {};
    const snapshot = parseJson(row.scope_snapshot_json, {});
    const inputPack = parseJson(row.input_pack_json, {});
    const supportCost = row.support_minutes != null && row.support_rate_minor_per_minute != null
      ? Math.round(Number(row.support_minutes) * Number(row.support_rate_minor_per_minute)) : null;
    const derivedCost = row.token_cost_minor != null && row.payment_fee_minor != null && supportCost != null
      ? Number(row.token_cost_minor) + Number(row.payment_fee_minor) + Number(row.partner_commission_minor || 0) + supportCost : null;
    const fulfilmentCostMinor = row.fulfilment_cost_minor != null ? Number(row.fulfilment_cost_minor) : derivedCost;
    const completed = Boolean(row.completed_at || row.status === "completed" || row.status === "proof_ready");
    return {
      orderId: row.id, slug: row.slug, scopeId: row.scope_id, customerKey,
      paid: true, paidMinor: Math.max(Number(row.collected_minor || 0), Number(row.deposit_minor || 0)),
      currency: row.checkout_currency || "NGN", paidAt: row.paid_at || null,
      suppliedInputs: Object.keys(inputPack).filter((key) => String(inputPack[key] || "").trim()),
      suppliedInputCount: Object.values(inputPack).filter((value) => String(value || "").trim()).length,
      delivered: { researched: Number(work.researched || 0), screened: Number(work.screened || 0), qualified: Number(work.qualified || 0), prepared: Number(work.prepared || 0) },
      genuinelySubmitted: Number(work.submitted || 0),
      blockedCount: row.blocked_count != null ? Number(row.blocked_count) : Number(work.blocked || 0),
      blockedReasons: parseJson(row.blocked_reasons_json, []),
      completed, floorMet: row.floor_met === 1 || row.floor_met === true,
      floors: snapshot.floors || null,
      refundMinor: Number(row.refunded_minor || 0),
      refundDueMinor: Number(row.refund_due_minor || 0),
      refundExposureMinor: Math.max(Number(row.refund_due_minor || 0), Number(row.refunded_minor || 0)),
      supportMinutes: row.support_minutes == null ? null : Number(row.support_minutes),
      fulfilmentMinutes: row.fulfilment_minutes == null ? null : Number(row.fulfilment_minutes),
      fulfilmentCostMinor,
      fulfilmentCostCurrency: row.fulfilment_cost_currency || row.checkout_currency || "NGN",
      fulfilmentCostComplete: fulfilmentCostMinor != null,
      wouldBuyAgain: row.would_buy_again == null ? null : Boolean(row.would_buy_again),
      referralStatus: row.referral_status || "none",
      upgradeStatus: row.upgrade_status || "none",
      repeat: Boolean(row.renewal_order_id || later.length),
      referral: row.referral_status === "referred_paid",
      upgrade: row.upgrade_status === "upgraded",
      caseStudyPermission: Boolean(row.case_study_permission),
      caseStudyStatus: row.case_study_status || "not_requested",
      buyerQuote: row.buyer_quote || null,
      caseStudyUsable: Boolean(row.case_study_permission && row.buyer_quote && ["approved", "published"].includes(row.case_study_status)),
      outcome: parseJson(row.outcome_json, {}),
    };
  });
  const incidents = ((await env.DB.prepare(`SELECT id, kind, order_id, slug, contained, summary, contained_at, created_at
    FROM flagship_incidents ORDER BY created_at DESC LIMIT 100`).all().catch(() => ({ results: [] }))).results || [])
    .map((row) => ({ id: row.id, kind: row.kind, orderId: row.order_id, slug: row.slug, contained: Boolean(row.contained), summary: row.summary, containedAt: row.contained_at, createdAt: row.created_at }));
  return { ...cohortTargets(records, incidents), records, incidents,
    source: "live paid flagship cohort orders joined to delivery measurement, work ledger and buyer feedback; sandbox and test excluded" };
}
export async function recordCohortFeedback(env, { order, body = {} } = {}) {
  if (!env?.DB || !order?.id || !(await ensureCohortSchema(env))) return { ok: false, status: 503, error: "Feedback cannot be saved right now." };
  const referral = ["none", "invited", "referred_paid", "declined"].includes(body.referralStatus) ? body.referralStatus : "none";
  const upgrade = ["none", "interested", "upgraded", "declined"].includes(body.upgradeStatus) ? body.upgradeStatus : "none";
  const permission = body.caseStudyPermission === true;
  const quote = String(body.buyerQuote || "").trim().slice(0, 600) || null;
  const status = permission ? (quote ? "permission_granted" : "permission_granted") : (body.caseStudyPermission === false ? "declined" : "not_requested");
  const outcome = {
    result: String(body.outcome || "").trim().slice(0, 600) || null,
    blockedReason: String(body.blockedReason || "").trim().slice(0, 600) || null,
    nextAction: String(body.nextAction || "").trim().slice(0, 600) || null,
  };
  await env.DB.prepare(`INSERT INTO flagship_cohort_feedback
    (order_id, slug, customer_key, would_buy_again, referral_status, upgrade_status,
     case_study_permission, case_study_status, buyer_quote, outcome_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(order_id) DO UPDATE SET
      would_buy_again = excluded.would_buy_again,
      referral_status = excluded.referral_status,
      upgrade_status = excluded.upgrade_status,
      case_study_permission = excluded.case_study_permission,
      case_study_status = CASE WHEN flagship_cohort_feedback.case_study_status IN ('approved','published') AND excluded.case_study_permission = 1 THEN flagship_cohort_feedback.case_study_status ELSE excluded.case_study_status END,
      buyer_quote = excluded.buyer_quote,
      outcome_json = excluded.outcome_json,
      updated_at = CURRENT_TIMESTAMP`)
    .bind(order.id, order.slug, customerKeyFor({ accountId: order.account_id, email: order.email }),
      body.wouldBuyAgain == null ? null : body.wouldBuyAgain ? 1 : 0,
      referral, upgrade, permission ? 1 : 0, status, quote, JSON.stringify(outcome)).run();
  return { ok: true, orderId: order.id, wouldBuyAgain: body.wouldBuyAgain ?? null, referralStatus: referral, upgradeStatus: upgrade, caseStudyPermission: permission, caseStudyStatus: status };
}
export async function publishedCaseStudies(env) {
  if (!env?.DB || !(await ensureCohortSchema(env))) return [];
  const rows = ((await env.DB.prepare(`SELECT f.slug, f.buyer_quote, f.outcome_json, f.updated_at, o.scope_snapshot_json
    FROM flagship_cohort_feedback f JOIN outcome_orders o ON o.id = f.order_id
    WHERE f.slug IN (${FLAGSHIP_SLUGS.map(() => '?').join(',')}) AND f.case_study_permission = 1 AND f.case_study_status = 'published'
      AND f.buyer_quote IS NOT NULL AND o.payment_environment = 'live' AND coalesce(o.is_test,0) = 0
    ORDER BY f.updated_at DESC LIMIT 12`).bind(...FLAGSHIP_SLUGS).all().catch(() => ({ results: [] }))).results || []);
  return rows.map((row) => {
    const outcome = parseJson(row.outcome_json, {});
    const snapshot = parseJson(row.scope_snapshot_json, {});
    return { slug: row.slug, offer: FLAGSHIP_OFFERS[row.slug]?.name || snapshot.scopeName || row.slug,
      startingBrief: "Anonymised buyer brief", workPerformed: outcome.result || "Documented execution in the buyer dashboard",
      evidence: "Receipt-bound submitted work counted separately from prepared work",
      blockedItems: outcome.blockedReason || "Blocked items shown with owner and next action",
      buyerReceived: outcome.nextAction || "Proof and next actions in the dashboard",
      buyerQuote: row.buyer_quote, quote: row.buyer_quote, anonymized: true };
  });
}
