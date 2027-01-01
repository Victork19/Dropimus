// One capacity pool for every paid execution window (go-live P0,
// 31 Dec 2026): sprints, the scholarship bundle, legacy windows and
// unexpired pending checkouts all draw on the same agent minutes.
// There is no separate bundle pool and no per-slug supply to oversell.
// Over-cap demand is reported truthfully as waitlist; nothing here
// clears, expires or completes work to manufacture a place.
import { SPRINT_CAPACITY, WORKLOAD_WEIGHTS, sprintAdmission } from "./pricing.js";
import { cachedRead, ensureOnce } from "./d1-reads.js";

export const POOL_ACTIVE_STATUSES = ["queued", "agent_working", "awaiting_approval", "approved", "in_delivery", "needs_info", "rejected_by_user"];
export const POOL_MARKETED_SLUGS = ["job-application-operator","scholarship-operator","grant-hunter-operator","client-acquisition-operator"];
const POOL_SLUG_SQL = `slug IN (${POOL_MARKETED_SLUGS.map((s) => `'${s}'`).join(",")})`;
const ACTIVE_WINDOW_SQL = `((scope_snapshot_json IS NOT NULL AND execution_started_at IS NULL)
  OR COALESCE(execution_started_at, paid_at) IS NULL
  OR datetime(replace(COALESCE(execution_started_at, paid_at),'T',' '), '+' || CASE WHEN window_days IN (3,7,14,30) THEN window_days ELSE 7 END || ' days') > datetime('now'))`;
// proof_ready is not terminal capacity truth: a proof_ready order
// keeps consuming its pool place until window_completed_at is
// stamped (proof closed the window, or the window-close sweep
// assessed the ended window). Status alone, and window expiry
// alone, never free the place. Before migration 0064 lands the
// marker column is absent; the fallback predicate counts every
// proof_ready order as consuming, the safe direction.
export function poolActiveSql({ windowCompletedColumn = true } = {}) {
  const proofReady = windowCompletedColumn
    ? `(status = 'proof_ready' AND window_completed_at IS NULL)`
    : `status = 'proof_ready'`;
  return `${POOL_SLUG_SQL} AND COALESCE(is_test,0)=0 AND COALESCE(payment_environment,'live') != 'sandbox'
  AND payment_status IN ('Successful','Free')
  AND ((status IN (${POOL_ACTIVE_STATUSES.map((s) => `'${s}'`).join(",")}) AND ${ACTIVE_WINDOW_SQL})
    OR ${proofReady})`;
}
// Paid/free active work, every scope including legacy and bundle.
// Test and sandbox orders never consume a real buyer's place.
export const POOL_ACTIVE_SQL = poolActiveSql();
export const isMissingWindowCompletedColumn = (error) =>
  /no such column:.*window_completed_at/i.test(String(error?.message || error));
const POOL_PENDING_SESSION_SQL = `o.slug IN (${POOL_MARKETED_SLUGS.map((s) => `'${s}'`).join(",")}) AND COALESCE(o.is_test,0)=0 AND COALESCE(o.payment_environment,'live') != 'sandbox'
  AND o.payment_status = 'Unpaid' AND o.status = 'awaiting_payment'
  AND EXISTS (SELECT 1 FROM outcome_checkout_sessions s WHERE s.order_id = o.id
    AND s.status = 'Pending' AND (s.expires_at IS NULL OR s.expires_at > datetime('now')))`;

// SQL demand set, deduplicated by order id across active work, pending
// checkout sessions, pending scholarship bundle reservations and
// capacity reservations. Used inside conditional INSERTs so parallel
// checkouts cannot race past the pool after passing an admission read.
export function poolDemandUnionSql({ includeScholarship = true, windowCompletedColumn = true } = {}) {
  const parts = [
    `SELECT id, slug FROM outcome_orders WHERE ${poolActiveSql({ windowCompletedColumn })}`,
    `SELECT o.id, o.slug FROM outcome_orders o WHERE ${POOL_PENDING_SESSION_SQL}`,
    `SELECT r.order_id AS id, r.slug FROM capacity_reservations r
       LEFT JOIN outcome_orders o ON o.id = r.order_id
       WHERE datetime(r.expires_at) > datetime('now')
         AND (o.id IS NULL OR o.payment_status NOT IN ('Successful','Free'))
         AND COALESCE(o.is_test,0)=0 AND COALESCE(o.payment_environment,'live') != 'sandbox'`,
  ];
  if (includeScholarship) parts.push(
    `SELECT execution_order_id AS id, 'scholarship-operator' AS slug FROM scholarship_orders
       WHERE COALESCE(product_id,'bundle') IN ('bundle','upgrade')
         AND status = 'awaiting_payment' AND reservation_expires_at > datetime('now')
         AND COALESCE(environment,'live') != 'sandbox' AND execution_order_id IS NOT NULL`);
  return parts.join(" UNION ");
}
const weightCaseSql = () => `CASE slug ${Object.entries(WORKLOAD_WEIGHTS).map(([slug, w]) => `WHEN '${slug}' THEN ${w}`).join(" ")} ELSE 1 END`;

export async function ensureCapacityReservations(env) {
  if (!env?.DB) return false;
  await ensureOnce(env, "capacity-reservations", () => env.DB.prepare(`CREATE TABLE IF NOT EXISTS capacity_reservations (
    order_id TEXT PRIMARY KEY, slug TEXT NOT NULL, expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run().catch(() => {}));
  return true;
}

async function poolDemandRowsFresh(env) {
  // Fail closed: unknown demand is not zero demand. A DB error here
  // must read as capacity unavailable, never as places open.
  if (!env?.DB) throw new Error('capacity demand unavailable: no database');
  const byId = new Map();
  const add = (rows, kind) => {
    for (const row of rows || []) {
      if (!row?.id || byId.has(row.id)) continue;
      byId.set(row.id, { id: row.id, slug: row.slug, scope_id: row.scope_id || null,
        status: row.status || null, kind });
    }
  };
  let active;
  try {
    active = await env.DB.prepare(
      `SELECT id, slug, scope_id, status FROM outcome_orders WHERE ${POOL_ACTIVE_SQL}`).all();
  } catch (error) {
    if (!isMissingWindowCompletedColumn(error)) throw error;
    active = await env.DB.prepare(
      `SELECT id, slug, scope_id, status FROM outcome_orders WHERE ${poolActiveSql({ windowCompletedColumn: false })}`).all();
  }
  add(active.results, "active");
  const pending = await env.DB.prepare(
    `SELECT o.id, o.slug, o.scope_id FROM outcome_orders o WHERE ${POOL_PENDING_SESSION_SQL}`).all();
  add(pending.results, "pending_checkout");
  // Scholarship bundle/upgrade reservations hold a pool place from
  // checkout creation, before any outcome checkout session exists.
  const bundlePending = await env.DB.prepare(
    `SELECT execution_order_id AS id, 'scholarship-operator' AS slug,
       'scholarship-full-access-applications' AS scope_id FROM scholarship_orders
     WHERE COALESCE(product_id,'bundle') IN ('bundle','upgrade')
       AND status = 'awaiting_payment' AND reservation_expires_at > ?
       AND COALESCE(environment,'live') != 'sandbox' AND execution_order_id IS NOT NULL`)
    .bind(new Date().toISOString()).all();
  add(bundlePending.results, "pending_bundle");
  await ensureCapacityReservations(env);
  const reservations = await env.DB.prepare(
    `SELECT r.order_id AS id, r.slug FROM capacity_reservations r
       LEFT JOIN outcome_orders o ON o.id = r.order_id
     WHERE datetime(r.expires_at) > datetime('now')
       AND (o.id IS NULL OR o.payment_status NOT IN ('Successful','Free'))
       AND COALESCE(o.is_test,0)=0 AND COALESCE(o.payment_environment,'live') != 'sandbox'`)
    .all();
  add(reservations.results, "reservation");
  return [...byId.values()];
}

export async function poolDemandRows(env, { forceFresh = false } = {}) {
  if (!env?.DB) throw new Error('capacity demand unavailable: no database');
  return cachedRead(env, "capacity-pool-demand", 30000, () => poolDemandRowsFresh(env), { forceFresh, budgetAware: true });
}

export function poolAdmissionFromRows(rows, slug = null, { excludeOrderId = null } = {}) {
  const demand = (rows || []).filter((row) => row.id !== excludeOrderId);
  const activeWeight = demand.reduce((sum, row) => sum + (WORKLOAD_WEIGHTS[row.slug] || 1), 0);
  const admission = sprintAdmission(demand.length, activeWeight, slug);
  const requestedWeight = slug ? (WORKLOAD_WEIGHTS[slug] || 1) : 0;
  const placesByCount = Math.max(0, SPRINT_CAPACITY.maxActiveSprints - demand.length);
  const placesByWeight = requestedWeight > 0
    ? Math.max(0, Math.floor((SPRINT_CAPACITY.maxWorkloadWeight - activeWeight) / requestedWeight + 1e-9))
    : placesByCount;
  return {
    ...admission,
    pool: "one_pool",
    demand: demand.length,
    activeWorkloadWeight: Math.round(activeWeight * 100) / 100,
    overCap: demand.length > SPRINT_CAPACITY.maxActiveSprints || activeWeight > SPRINT_CAPACITY.maxWorkloadWeight + 1e-9,
    placesOpen: admission.admitted ? Math.min(placesByCount, placesByWeight) : 0,
    waitlist: !admission.admitted,
  };
}

export async function poolAdmission(env, slug = null, { forceFresh = false, excludeOrderId = null } = {}) {
  try {
    const activeRows = await poolDemandRows(env, { forceFresh });
    return { activeRows, admission: poolAdmissionFromRows(activeRows, slug, { excludeOrderId }) };
  } catch {
    // Unknown demand reads waitlist with zero places, never purchasable.
    return { activeRows: [], admission: { admitted: false, activeSprints: null, demand: null,
      activeWorkloadWeight: null, requestedWorkloadWeight: slug ? (WORKLOAD_WEIGHTS[slug] || 1) : 0,
      maxActiveSprints: SPRINT_CAPACITY.maxActiveSprints, maxWorkloadWeight: SPRINT_CAPACITY.maxWorkloadWeight,
      placesOpen: 0, waitlist: true, overCap: false, pool: "one_pool", capacityUnknown: true,
      reason: "Capacity could not be verified right now. Request execution instead; no payment is taken and no clock starts." } };
  }
}

// Atomic pool reservation for a checkout that has no doctrine supply
// gate of its own (scholarship bundle). The conditional INSERT counts
// the whole deduplicated pool, by places and by workload weight, so a
// parallel sprint or bundle checkout cannot take the same last place.
export async function reservePoolCapacity(env, orderId, slug, minutes = 30) {
  if (!env?.DB || !orderId) return { ok: false, capacityFull: true };
  await ensureCapacityReservations(env);
  const expires = new Date(Date.now() + minutes * 60000).toISOString();
  const requestedWeight = WORKLOAD_WEIGHTS[slug] || 1;
  const attempt = async (options) => {
    const union = poolDemandUnionSql(options);
    return env.DB.prepare(`INSERT INTO capacity_reservations (order_id, slug, expires_at)
      SELECT ?, ?, ?
      WHERE (SELECT COUNT(*) FROM (${union}) WHERE id != ?) < ?
        AND (SELECT COALESCE(SUM(${weightCaseSql()}),0) FROM (${union}) WHERE id != ?) + ? <= ? + 0.000000001
      ON CONFLICT(order_id) DO UPDATE SET expires_at = excluded.expires_at, updated_at = CURRENT_TIMESTAMP
        WHERE capacity_reservations.slug = excluded.slug`)
      .bind(orderId, slug, expires, orderId, SPRINT_CAPACITY.maxActiveSprints,
        orderId, requestedWeight, SPRINT_CAPACITY.maxWorkloadWeight).run();
  };
  // Only genuinely absent schema may fall back: no scholarship table
  // drops bundle demand, no window_completed_at column (pre-0064)
  // counts every proof_ready order as consuming. Any other error
  // fails closed.
  let inserted = null;
  for (const options of [
    { includeScholarship: true, windowCompletedColumn: true },
    { includeScholarship: false, windowCompletedColumn: true },
    { includeScholarship: true, windowCompletedColumn: false },
    { includeScholarship: false, windowCompletedColumn: false },
  ]) {
    try { inserted = await attempt(options); break; } catch (error) {
      const absent = /no such table: scholarship_orders/i.test(String(error?.message || error))
        || isMissingWindowCompletedColumn(error);
      if (!absent) throw error;
      inserted = null;
    }
  }
  if (Number(inserted?.meta?.changes || 0) === 1) return { ok: true, expiresAt: expires };
  const existing = await env.DB.prepare(
    "SELECT order_id, slug, expires_at FROM capacity_reservations WHERE order_id = ?")
    .bind(orderId).first().catch(() => null);
  if (existing?.slug === slug && Date.parse(existing.expires_at) > Date.now())
    return { ok: true, expiresAt: existing.expires_at, renewed: false };
  const { admission } = await poolAdmission(env, slug, { forceFresh: true, excludeOrderId: orderId });
  return { ok: false, capacityFull: true, admission };
}

export async function releasePoolCapacity(env, orderId) {
  if (!env?.DB || !orderId) return;
  await env.DB.prepare("DELETE FROM capacity_reservations WHERE order_id = ?").bind(orderId).run().catch(() => {});
}
