// Database-only one-order canary (ChatGPT launch verdict, 31 Dec 2026).
//
// Conditional launch shape: the scholarship database is the only thing
// that may take a live payment, for exactly one order, and only after
// five absolute gates pass. Bundle, upgrade, sprints, renewals and
// partners are waitlist-only server-side. The gate register is 0/10
// today (docs/canary-gate-register.md), so the canary is NOT enabled:
// enabling it needs Victor, Bachs, support, legal and eye evidence
// recorded there first, then the env flags below set deliberately.
// No flag set by code, no live canary.
//
// Mode resolution:
// - Bachs live key: canary mode always, unless a full launch was
//   explicitly approved (DATABASE_CANARY_MODE=0 plus
//   FULL_LAUNCH_APPROVED=1 plus every gate flag). That is an external
//   decision recorded in env, never a code default.
// - Sandbox key: existing behaviour, so internal proof and tests keep
//   working. DATABASE_CANARY_MODE=1 forces canary mode in sandbox so
//   the disabled paths and the one-order slot are testable.
import { resolveBachsConfig } from './bachs.js'
import { ensureOnce } from './d1-reads.js'

export const CANARY_GATES = Object.freeze([
  { id: 'ownership', env: 'CANARY_GATE_OWNERSHIP', label: 'Ownership: paid CSV reaches only its buyer' },
  { id: 'payment', env: 'CANARY_GATE_PAYMENT', label: 'Payment: Bachs live pair proven, refund path proven' },
  { id: 'fulfilment', env: 'CANARY_GATE_FULFILMENT', label: 'Fulfilment: CSV email and signed download received live' },
  { id: 'support', env: 'CANARY_GATE_SUPPORT', label: 'Support: mailbox monitored, responder and target set' },
  { id: 'accurate_claims', env: 'CANARY_GATE_ACCURATE_CLAIMS', label: 'Accurate claims: counts generated, copy passed Victor eye' },
])

const flag = (env, name) => String(env?.[name] || '') === '1'

export function canaryGateState(env) {
  const gates = CANARY_GATES.map((gate) => ({ ...gate, passed: flag(env, gate.env) }))
  return {
    gates,
    passed: gates.filter((gate) => gate.passed).length,
    total: gates.length,
    allPassed: gates.every((gate) => gate.passed),
    enabled: flag(env, 'DATABASE_CANARY_ENABLED'),
  }
}

export function canaryMode(env) {
  // Victor direct-payment order, 1 Jan 2027: no canary request gate.
  return { active: false, environment: resolveBachsConfig(env).environment, reason: 'direct_payment' }
  const bachs = resolveBachsConfig(env)
  const forced = String(env?.DATABASE_CANARY_MODE || '')
  if (forced === '1') return { active: true, environment: bachs.environment, reason: 'forced' }
  if (bachs.environment !== 'live') return { active: false, environment: bachs.environment, reason: 'sandbox' }
  const gates = canaryGateState(env)
  if (forced === '0' && flag(env, 'FULL_LAUNCH_APPROVED') && gates.allPassed) {
    return { active: false, environment: 'live', reason: 'full_launch_approved' }
  }
  return { active: true, environment: 'live', reason: 'live_default' }
}

// Database checkout may proceed only when canary mode is active, the
// canary is explicitly enabled and every absolute gate flag is set.
// In sandbox without forced canary mode, checkout is unchanged.
export function databaseCheckoutGate(env) {
  const mode = canaryMode(env)
  if (!mode.active) return { ok: true, mode, state: 'open' }
  const gates = canaryGateState(env)
  if (!gates.enabled || !gates.allPassed) {
    return { ok: false, mode, state: 'waitlist', code: 'canary_not_enabled',
      gatesPassed: gates.passed, gatesTotal: gates.total,
      error: 'Database checkout is closed right now. Request execution instead. No payment was taken and no place is guaranteed.' }
  }
  return { ok: true, mode, state: 'canary_open', gatesPassed: gates.passed, gatesTotal: gates.total }
}

export function otherPurchasingGate(env, what = 'This purchase') {
  const mode = canaryMode(env)
  if (!mode.active) return { ok: true, mode }
  return { ok: false, mode, code: 'canary_database_only', waitlist: true,
    error: `${what} is request execution only during the database canary. No payment was taken and no place is guaranteed.` }
}

export async function ensureCanaryTable(env) {
  if (!env.DB) return false
  await ensureOnce(env, 'canary-slots', () => env.DB.prepare(`CREATE TABLE IF NOT EXISTS canary_slots (
    id TEXT PRIMARY KEY, order_id TEXT, status TEXT NOT NULL DEFAULT 'claimed',
    claimed_at TEXT, expires_at TEXT, consumed_at TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run())
  return true
}

// Atomically claim the single canary slot for one order. A paid slot is
// consumed forever: a refund does not silently reopen the canary, that
// is a fresh Victor decision. An expired unpaid claim releases. The
// same order may re-claim its own slot on checkout retry.
export async function claimCanarySlot(env, orderId, { environment = 'live', now = new Date(), ttlMinutes = 30 } = {}) {
  if (!env.DB) return { ok: false, code: 'canary_unavailable' }
  await ensureCanaryTable(env)
  // A prior paid live database order already used the one order, even
  // if it predates this table. Reconcile it in the gate register
  // before enabling; code never assumes it away.
  const priorPaid = await env.DB.prepare(`SELECT id FROM scholarship_orders
    WHERE COALESCE(product_id,'bundle') = 'database' AND status = 'paid'
      AND environment = ? AND id != ? LIMIT 1`).bind(environment, orderId).first().catch(() => null)
  if (priorPaid) return { ok: false, code: 'canary_consumed', priorPaidOrderId: priorPaid.id }
  const nowIso = now.toISOString()
  const expiresIso = new Date(now.getTime() + ttlMinutes * 60000).toISOString()
  const claimed = await env.DB.prepare(`INSERT INTO canary_slots
      (id, order_id, status, claimed_at, expires_at, updated_at)
      VALUES ('database_canary', ?, 'claimed', ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET order_id = excluded.order_id, status = 'claimed',
      claimed_at = excluded.claimed_at, expires_at = excluded.expires_at,
      updated_at = CURRENT_TIMESTAMP
    WHERE canary_slots.order_id = excluded.order_id
       OR canary_slots.status = 'released'
       OR (canary_slots.status = 'claimed' AND canary_slots.expires_at <= ?)`)
    .bind(orderId, nowIso, expiresIso, nowIso).run()
  if (claimed?.meta?.changes) return { ok: true, orderId, expiresAt: expiresIso }
  const slot = await env.DB.prepare("SELECT order_id, status FROM canary_slots WHERE id = 'database_canary'").first().catch(() => null)
  return { ok: false, code: slot?.status === 'consumed' ? 'canary_consumed' : 'canary_full' }
}

export async function releaseCanarySlot(env, orderId) {
  if (!env.DB) return false
  await ensureCanaryTable(env).catch(() => false)
  const moved = await env.DB.prepare(`UPDATE canary_slots SET status = 'released',
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 'database_canary' AND order_id = ? AND status = 'claimed'`).bind(orderId).run().catch(() => null)
  return Boolean(moved?.meta?.changes)
}

export async function consumeCanarySlot(env, orderId, now = new Date()) {
  if (!env.DB) return false
  await ensureCanaryTable(env).catch(() => false)
  const moved = await env.DB.prepare(`INSERT INTO canary_slots
        (id, order_id, status, claimed_at, consumed_at, updated_at)
        VALUES ('database_canary', ?, 'consumed', ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET status = 'consumed',
        consumed_at = excluded.consumed_at, updated_at = CURRENT_TIMESTAMP
      WHERE canary_slots.order_id = excluded.order_id`)
    .bind(orderId, now.toISOString(), now.toISOString()).run().catch(() => null)
  return Boolean(moved?.meta?.changes)
}

export async function canarySlotState(env) {
  if (!env.DB) return { state: 'unknown' }
  await ensureCanaryTable(env).catch(() => false)
  const slot = await env.DB.prepare("SELECT status, expires_at FROM canary_slots WHERE id = 'database_canary'").first().catch(() => null)
  if (!slot) return { state: 'free' }
  if (slot.status === 'consumed') return { state: 'consumed' }
  if (slot.status === 'claimed' && slot.expires_at > new Date().toISOString()) return { state: 'claimed' }
  return { state: 'free' }
}
