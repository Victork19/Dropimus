// D1 free-tier read controls (30 Dec 2026: 83% of 5m rows_read/day).
// Short isolate-local TTLs collapse repeated dashboard, Desk, catalog and
// capacity reads. Decision paths that spend, reserve or claim must pass
// forceFresh or use their conditional SQL authority, never this cache.
const caches = new WeakMap();
const gates = new WeakMap();
const indexReady = new WeakMap();

const clone = (value) => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

export async function cachedRead(env, key, ttlMs, loader, { forceFresh = false, budgetAware = false } = {}) {
  if (!env?.DB) return loader();
  // 1 Jan 2027 rows_read audit: budgetAware used to bypass the cache
  // entirely in normal operation, so catalog, capacity and pool demand
  // re-read D1 on every public request and the TTLs never applied.
  // The cache now always applies at its stated TTL; budgetAware only
  // stretches that TTL under guard pressure. Decision paths that
  // spend, reserve or claim pass forceFresh or conditional SQL.
  const level = budgetAware ? lastBudgetLevel(env) : "normal";
  const stretch = level === "emergency" ? 8 : level === "critical" ? 4 : level === "conserve" ? 2 : 1;
  ttlMs = Math.min(300000, Math.max(0, ttlMs) * stretch);
  let cache = caches.get(env.DB);
  if (!cache) { cache = new Map(); caches.set(env.DB, cache); }
  const now = Date.now();
  const hit = cache.get(key);
  if (!forceFresh && hit && hit.expiresAt > now) return clone(hit.value);
  if (!forceFresh && hit?.promise) return clone(await hit.promise);
  const promise = Promise.resolve().then(loader).then((value) => {
    cache.set(key, { value: clone(value), expiresAt: Date.now() + ttlMs });
    return value;
  }).catch((error) => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
    throw error;
  });
  cache.set(key, { promise, expiresAt: now + ttlMs });
  return clone(await promise);
}

// Schema ensures run once per isolate per key: CREATE TABLE IF NOT
// EXISTS and PRAGMA checks on every request are D1 reads spent proving
// schema that cannot change under a running isolate.
const ensured = new WeakMap();
export function ensureOnce(env, key, fn) {
  if (!env?.DB) return Promise.resolve(false);
  let map = ensured.get(env.DB);
  if (!map) { map = new Map(); ensured.set(env.DB, map); }
  if (!map.has(key)) map.set(key, Promise.resolve().then(fn).catch((error) => { map.delete(key); throw error; }));
  return map.get(key);
}
export function invalidateCachedReads(env, prefix = "") {
  const cache = env?.DB ? caches.get(env.DB) : null;
  if (!cache) return;
  for (const key of [...cache.keys()]) if (!prefix || key.startsWith(prefix)) cache.delete(key);
}

// Returns true once per interval per isolate. Used only for idempotent
// healers and enforcement sweeps whose next scheduled or claim path still
// runs; never for buyer-visible writes or payment state.
export function shouldRunThrottled(env, key, intervalMs, now = Date.now()) {
  if (isD1Emergency(env, now)) return false; // healers/enforcement off in emergency
  if (!env?.DB) return true;
  let map = gates.get(env.DB);
  if (!map) { map = new Map(); gates.set(env.DB, map); }
  const last = map.get(key) || 0;
  const level = isD1Emergency(env, now) ? "emergency" : (env?.DB && budgetStateCache.get(env.DB)?.day === budgetDay(now) ? budgetStateCache.get(env.DB).state.level : "normal");
  const stretch = level === "emergency" ? 8 : level === "critical" ? 4 : level === "conserve" ? 2 : 1;
  if (now - last < intervalMs * stretch) return false;
  map.set(key, now);
  if (map.size > 1000) {
    for (const [k, at] of map) if (now - at > intervalMs) map.delete(k);
  }
  return true;
}

export const READ_INDEX_SQL = [
  "CREATE INDEX IF NOT EXISTS idx_orders_account_created_read ON outcome_orders(account_id, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_orders_unlinked_email_read ON outcome_orders(lower(email)) WHERE account_id IS NULL",
  "CREATE INDEX IF NOT EXISTS idx_orders_paid_status_created_read ON outcome_orders(payment_status, status, created_at)",
  "CREATE INDEX IF NOT EXISTS idx_orders_claim_candidate_read ON outcome_orders(payment_status, slug, input_pack_status, status, created_at)",
  "CREATE INDEX IF NOT EXISTS idx_orders_assigned_claimed_read ON outcome_orders(assigned_agent_id, claimed_at, id) WHERE assigned_agent_id IS NOT NULL AND assigned_agent_id != ''",
  "CREATE INDEX IF NOT EXISTS idx_orders_scope_payment_status_read ON outcome_orders(scope_id, payment_status, status)",
  "CREATE INDEX IF NOT EXISTS idx_orders_status_updated_read ON outcome_orders(status, updated_at)",
  "CREATE INDEX IF NOT EXISTS idx_batches_agent_status_read ON outcome_batches(agent_id, status)",
  "CREATE INDEX IF NOT EXISTS idx_batches_status_expiry_read ON outcome_batches(status, approval_expires_at, order_id)",
  "CREATE INDEX IF NOT EXISTS idx_batches_order_seq_read ON outcome_batches(order_id, seq DESC, prepared_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_proof_order_created_read ON outcome_proof(order_id, created_at)",
  "CREATE INDEX IF NOT EXISTS idx_docs_account_status_order_read ON buyer_document_uploads(account_id, status, order_id, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_docs_order_created_read ON buyer_document_uploads(order_id, created_at)",
  "CREATE INDEX IF NOT EXISTS idx_doc_links_order_doc_read ON document_order_links(order_id, revoked_at, document_id)",
  "CREATE INDEX IF NOT EXISTS idx_inbox_order_created_read ON inbox_events(order_id, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_profile_facts_order_created_read ON buyer_profile_facts(order_id, created_at)",
  "CREATE INDEX IF NOT EXISTS idx_work_items_order_created_read ON work_items(order_id, created_at, id)",
  "CREATE INDEX IF NOT EXISTS idx_work_items_order_key_read ON work_items(order_id, item_key, updated_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_agent_work_created_agent_read ON agent_work_events(created_at, agent_id)",
  "CREATE INDEX IF NOT EXISTS idx_agent_work_created_order_read ON agent_work_events(created_at, order_id, agent_id)",
  "CREATE INDEX IF NOT EXISTS idx_agent_work_agent_order_signal_read ON agent_work_events(agent_id, order_id, signal_type, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_health_events_created_read ON agent_health_events(created_at DESC, agent_id)",
  "CREATE INDEX IF NOT EXISTS idx_ops_alerts_created_read ON ops_alerts(created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_capacity_reservations_expiry_slug_read ON capacity_reservations(expires_at, slug, order_id)",
  "CREATE INDEX IF NOT EXISTS idx_operator_agents_agent_read ON operator_agents(agent_id, operator_id)",
  "CREATE INDEX IF NOT EXISTS idx_doctrine_claims_order_agent_state_read ON doctrine_claims(order_id, agent_id, state, loaded_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_doctrine_claims_agent_state_read ON doctrine_claims(agent_id, state, order_id)",
  "CREATE INDEX IF NOT EXISTS idx_checkout_sessions_order_status_expiry_read ON outcome_checkout_sessions(order_id, status, expires_at)",
  "CREATE INDEX IF NOT EXISTS idx_scholarship_orders_execution_read ON scholarship_orders(execution_order_id, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_scholarship_orders_feasibility_read ON scholarship_orders(feasibility_id, status, reservation_expires_at)",
  "CREATE INDEX IF NOT EXISTS idx_scholarship_entitlements_account_read ON scholarship_entitlements(account_id, status, expires_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_scholarship_entitlements_unlinked_email_read ON scholarship_entitlements(lower(email), status, expires_at DESC) WHERE account_id IS NULL",

  "CREATE INDEX IF NOT EXISTS idx_orders_created_queue_read ON outcome_orders(created_at DESC, id DESC)",
  "CREATE INDEX IF NOT EXISTS idx_agent_work_agent_signal_time_read ON agent_work_events(agent_id, signal_type, created_at DESC, order_id)",
  "CREATE INDEX IF NOT EXISTS idx_health_events_agent_recent_read ON agent_health_events(agent_id, created_at DESC, id DESC)",
  "CREATE INDEX IF NOT EXISTS idx_batches_status_prepared_read ON outcome_batches(status, prepared_at, order_id)",
  "CREATE INDEX IF NOT EXISTS idx_supply_ledger_occurred_read ON supply_ledger(occurred_at DESC, id DESC)",
  "CREATE INDEX IF NOT EXISTS idx_orders_email_lower_read ON outcome_orders(lower(email), id)",
  "CREATE INDEX IF NOT EXISTS idx_proof_submission_id_read ON outcome_proof(submission_id) WHERE submission_id IS NOT NULL AND submission_id != ''",
  "CREATE INDEX IF NOT EXISTS idx_work_items_submission_id_read ON work_items(submission_id) WHERE submission_id IS NOT NULL AND submission_id != ''",
  "CREATE INDEX IF NOT EXISTS idx_orders_window_close_pending_read ON outcome_orders(due_at, execution_started_at, id) WHERE payment_status = 'Successful' AND window_completed_at IS NULL",
  "CREATE INDEX IF NOT EXISTS idx_agent_work_agent_created_cover_read ON agent_work_events(agent_id, created_at, signal_type, credited_minutes)",
  "CREATE INDEX IF NOT EXISTS idx_batches_agent_status_cover_read ON outcome_batches(agent_id, status, order_id)",
  "CREATE INDEX IF NOT EXISTS idx_orders_refund_queued_read ON outcome_orders(refund_status, due_at, id) WHERE refund_status IN ('queued','failed')",
];

// Push-only deploys do not run D1 migrations, so the Worker creates the
// same indexes once per isolate. Missing optional tables are ignored;
// migration 0054 carries the durable schema for fresh databases.
// Cold-isolate fast path (31 Dec 2026 Desk Failed to fetch): one sentinel
// read proves the migrated indexes exist. Running 32 DDL statements on
// every cold isolate made Desk agents/queue take 8 to 13 seconds live.
export async function ensureReadIndexes(env) {
  if (!env?.DB || isD1Emergency(env)) return false;
  if (indexReady.has(env.DB)) return indexReady.get(env.DB);
  const ready = (async () => {
    const names = READ_INDEX_SQL.map((sql) => sql.match(/INDEX IF NOT EXISTS (\S+)/)?.[1]).filter(Boolean);
    try {
      const existing = await env.DB.prepare(
        `SELECT name FROM sqlite_master WHERE type = 'index' AND name IN (${names.map(() => "?").join(", ")})`
      ).bind(...names).all();
      const have = new Set((existing.results || []).map((row) => row.name));
      if (names.every((name) => have.has(name))) return true;
      const missing = READ_INDEX_SQL.filter((sql, i) => !have.has(names[i]));
      const results = await Promise.allSettled(missing.map((sql) => env.DB.prepare(sql).run()));
      return results.some((r) => r.status === "fulfilled");
    } catch {
      const results = await Promise.allSettled(READ_INDEX_SQL.map((sql) => env.DB.prepare(sql).run()));
      return results.some((r) => r.status === "fulfilled");
    }
  })().catch(() => false);
  indexReady.set(env.DB, ready);
  return ready;
}

export const placeholders = (values) => values.map(() => "?").join(", ");
export function groupRowsBy(rows, key) {
  const grouped = new Map();
  for (const row of rows || []) {
    const id = row?.[key];
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(row);
  }
  return grouped;
}

// Hard free-tier guard. Cloudflare usage is not readable from the Worker
// without paid or credentialed analytics, so this is a conservative global
// estimate: expensive paths charge estimated rows to one D1 counter row per
// UTC day (the free-tier reset boundary). Guard budget defaults to 3.8m of
// the 5m cap, leaving headroom for uncounted paths. Buyer, payment, auth,
// claim and submit paths are never blocked; Desk, agent list reads and
// public catalog reads degrade first.
const budgetReady = new WeakMap();
const budgetStateCache = new WeakMap();
export const D1_FREE_ROWS_PER_DAY = 5000000;
export function budgetLevel(estimatedRows, budget = 2500000) {
  const ratio = budget > 0 ? estimatedRows / budget : 0;
  if (ratio >= 0.9) return "emergency";
  if (ratio >= 0.75) return "critical";
  if (ratio >= 0.55) return "conserve";
  return "normal";
}
export function budgetLimit(level, normal, conserve, critical, emergency) {
  return level === "emergency" ? emergency : level === "critical" ? critical : level === "conserve" ? conserve : normal;
}
const budgetDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
// Known-usage floor is operator config, never a date baked into the
// worker: set D1_KNOWN_USAGE_DAY (UTC YYYY-MM-DD) and
// D1_KNOWN_USAGE_FLOOR when Cloudflare reports actual rows_read near
// the free cap, and D1_EMERGENCY_UNTIL for the degrade window. The
// estimate guard cannot see uncounted prepares, so a reported actual
// seeds every isolate for that UTC day with no D1 read needed.
export function knownUsageFloor(env, now = Date.now()) {
  if (typeof env === "number") { now = env; env = null; }
  if (!env || String(env.D1_KNOWN_USAGE_DAY || "") !== budgetDay(now)) return 0;
  const floor = Number(env.D1_KNOWN_USAGE_FLOOR || 0);
  return Number.isFinite(floor) && floor > 0 ? Math.floor(floor) : 0;
}
export function d1EmergencyUntil(env, now = Date.now()) {
  const until = Date.parse(env?.D1_EMERGENCY_UNTIL || "");
  if (Number.isFinite(until) && now < until) return new Date(until).toISOString();
  const next = new Date(now); next.setUTCHours(24, 0, 0, 0);
  return next.toISOString();
}
export function isD1Emergency(env, now = Date.now()) {
  const until = Date.parse(env?.D1_EMERGENCY_UNTIL || "");
  if (Number.isFinite(until) && now < until) return true;
  if (knownUsageFloor(env, now) >= 4500000) return true;
  return false; // estimated emergency degrades limits; hard gate is known actual or explicit config only
}
const alertedDays = new Set();
export function d1EmergencyAlert(env, now = Date.now()) {
  const day = budgetDay(now);
  if (isD1Emergency(env, now) && !alertedDays.has(day)) { alertedDays.add(day); console.warn(JSON.stringify({ alert: "d1_emergency_degrade", day, knownFloor: knownUsageFloor(env, now), resetUtc: `${day}T24:00:00Z`, mode: "buyer_auth_payment_download_only" })); }
  return isD1Emergency(env, now);
}
const guardBudget = (env) => Math.min(D1_FREE_ROWS_PER_DAY, Math.max(100000, Number(env?.D1_READ_GUARD_BUDGET) || 2500000));
async function ensureBudgetTable(env) {
  if (!env?.DB) return false;
  if (!budgetReady.has(env.DB)) {
    budgetReady.set(env.DB, env.DB.prepare("CREATE TABLE IF NOT EXISTS d1_read_budget (day TEXT PRIMARY KEY, estimated_rows INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)").run().then(() => true).catch(() => false));
  }
  return budgetReady.get(env.DB);
}
export async function readBudget(env) {
  const budget = guardBudget(env);
  const day = budgetDay();
  const cached = env?.DB ? budgetStateCache.get(env.DB) : null;
  if (cached && cached.day === day && cached.expiresAt > Date.now()) return cached.state;
  const pendingRows = env?.DB && pendingCharges.get(env.DB)?.day === day ? pendingCharges.get(env.DB).rows : 0;
  let estimatedRows = Math.max(knownUsageFloor(env), cached?.day === day ? cached.state.estimatedRows : 0);
  if (isD1Emergency(env)) { const state = { day, estimatedRows, budget, freeCap: D1_FREE_ROWS_PER_DAY, level: "emergency", estimated: true, knownFloor: knownUsageFloor(env), degraded: true }; if (env?.DB) budgetStateCache.set(env.DB, { day, expiresAt: Date.now() + 60000, state }); d1EmergencyAlert(env); return state; }
  try {
    if (await ensureBudgetTable(env)) {
      const row = await env.DB.prepare("SELECT estimated_rows FROM d1_read_budget WHERE day = ?").bind(day).first();
      estimatedRows = Math.max(estimatedRows, (Number(row?.estimated_rows) || 0) + pendingRows);
    }
  } catch { /* estimate only, never block buyer paths */ }
  const state = { day, estimatedRows, budget, freeCap: D1_FREE_ROWS_PER_DAY, level: budgetLevel(estimatedRows, budget), estimated: true };
  if (env?.DB) budgetStateCache.set(env.DB, { day, expiresAt: Date.now() + 10000, state });
  return state;
}
// Charges accumulate in the isolate and flush to the D1 counter in
// batches: writing the counter on every offers, dashboard and Desk
// request burned rows_written and rows_read to measure rows_read.
// Flush at 20k charged rows (2k nominal) or 60s, whichever first;
// readBudget always adds the pending isolate total, so the guard
// level never lags this isolate's own charges.
const pendingCharges = new WeakMap();
export async function flushReadBudget(env) {
  const pending = env?.DB ? pendingCharges.get(env.DB) : null;
  if (!pending || pending.rows <= 0) return null;
  const rows = pending.rows; const day = pending.day;
  pending.rows = 0; pending.lastFlushAt = Date.now();
  try {
    if (await ensureBudgetTable(env)) {
      const row = await env.DB.prepare("INSERT INTO d1_read_budget (day, estimated_rows, updated_at) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET estimated_rows = estimated_rows + excluded.estimated_rows, updated_at = excluded.updated_at RETURNING estimated_rows").bind(day, rows, new Date().toISOString()).first();
      return Number(row?.estimated_rows);
    }
  } catch { pending.rows += rows; }
  return null;
}
export async function chargeReadBudget(env, estimatedRows) {
  // Conservative: uncounted prepares dominate, so charge 10x the nominal
  // estimate. Guard budget is 2.5m (50% of cap), not 3.8m.
  const rows = Math.max(0, Math.ceil((Number(estimatedRows) || 0) * 10));
  if (isD1Emergency(env)) { const state = { day: budgetDay(), estimatedRows: knownUsageFloor(env) + rows, budget: guardBudget(env), freeCap: D1_FREE_ROWS_PER_DAY, level: "emergency", estimated: true, knownFloor: knownUsageFloor(env), degraded: true }; d1EmergencyAlert(env); return state; }
  const budget = guardBudget(env);
  const day = budgetDay();
  let total = null;
  if (env?.DB && rows > 0) {
    let pending = pendingCharges.get(env.DB);
    if (!pending || pending.day !== day) { pending = { day, rows: 0, lastFlushAt: Date.now() }; pendingCharges.set(env.DB, pending); }
    pending.rows += rows;
    if (pending.rows >= 20000 || Date.now() - pending.lastFlushAt >= 60000) total = await flushReadBudget(env);
  }
  const cached = env?.DB ? budgetStateCache.get(env.DB) : null;
  const pendingRows = env?.DB ? (pendingCharges.get(env.DB)?.day === day ? pendingCharges.get(env.DB).rows : 0) : 0;
  const estimated = Number.isFinite(total) ? total + pendingRows
    : Math.max(cached?.day === day ? cached.state.estimatedRows : 0, knownUsageFloor(env)) + rows;
  const state = { day, estimatedRows: estimated, budget, freeCap: D1_FREE_ROWS_PER_DAY, level: budgetLevel(estimated, budget), estimated: true, includesPending: true };
  if (env?.DB) budgetStateCache.set(env.DB, { day, expiresAt: Date.now() + 10000, state });
  return state;
}
export function lastBudgetLevel(env) {
  if (isD1Emergency(env)) return "emergency";
  const cached = env?.DB ? budgetStateCache.get(env.DB) : null;
  return cached && cached.day === budgetDay() ? cached.state.level : "normal";
}
