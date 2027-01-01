import { isD1Emergency } from "./d1-reads.js";
import { SPRINT_CAPACITY } from "./pricing.js";
// Verified Desk metrics. Revenue counts only live Bachs payments recorded
// by signed webhook. Sandbox, test, unpaid, free and legacy rows without a
// recorded live environment are excluded and reported as exclusions.
const INTERNAL_EMAILS = new Set([
  "ukovictor8@gmail.com", "bigvik.dev@gmail.com", "victor@dropimus.com",
  "contact@dropimus.com", "dropxplor@gmail.com",
]);
export const isTestEmail = (email) => {
  const value = String(email || "").trim().toLowerCase();
  return !value || INTERNAL_EMAILS.has(value) || value.endsWith("@example.com")
    || value.endsWith("@example.org") || value.includes("+test@") || value.startsWith("test@");
};
async function columns(env, table) {
  try { return new Set(((await env.DB.prepare(`PRAGMA table_info(${table})`).all()).results || []).map((row) => row.name)); }
  catch { return new Set(); }
}
async function addColumn(env, table, name, definition) {
  const existing = await columns(env, table);
  if (existing.size && !existing.has(name)) {
    try { await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`).run(); } catch { /* concurrent deploy */ }
  }
}
// Schema ensure is dozens of PRAGMA round trips. Cache per database
// binding: claim_next repeating it per candidate timed out at 40s
// (Victor queue watcher, 29 Dec 2026).
const metricsSchemaReady = new WeakMap();
export async function ensureMetricsSchema(env) {
  if (!env.DB || isD1Emergency(env)) return;
  if (metricsSchemaReady.has(env.DB)) return metricsSchemaReady.get(env.DB);
  const ready = ensureMetricsSchemaInner(env).catch((e) => { metricsSchemaReady.delete(env.DB); throw e; });
  metricsSchemaReady.set(env.DB, ready);
  return ready;
}
async function ensureMetricsSchemaInner(env) {
  // Fast path: migrations already applied in production. One sentinel
  // query instead of dozens of PRAGMA round trips on a cold isolate,
  // which made claim_next time out (29 Dec 2026).
  try {
    const cols = await columns(env, "outcome_orders");
    const tables = new Set(((await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('execution_events','buyer_document_uploads','buyer_messages','operators','execution_ledger','execution_waitlist')").all()).results || []).map((r) => r.name));
    if (["window_days","input_pack_json","input_pack_status","attribution_operator_id","input_pack_version","scope_id","scope_snapshot_json","brief_complete_at","execution_started_at","due_at"].every((c) => cols.has(c))
      && tables.size === 6) return;
  } catch { /* fall through to full ensure */ }
  await addColumn(env, "outcome_orders", "window_days", "INTEGER NOT NULL DEFAULT 7");
  await addColumn(env, "outcome_orders", "input_pack_json", "TEXT");
  await addColumn(env, "outcome_orders", "input_pack_status", "TEXT NOT NULL DEFAULT 'missing'");
  await addColumn(env, "outcome_orders", "payment_environment", "TEXT");
  await addColumn(env, "outcome_orders", "is_test", "INTEGER NOT NULL DEFAULT 0");
  await addColumn(env, "outcome_orders", "refunded_minor", "INTEGER NOT NULL DEFAULT 0");
  await addColumn(env, "outcome_orders", "refunded_at", "TEXT");
  await addColumn(env, "outcome_orders", "checkout_idempotency_hash", "TEXT");
  try { await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_outcome_orders_checkout_idempotency ON outcome_orders(checkout_idempotency_hash) WHERE checkout_idempotency_hash IS NOT NULL").run(); } catch { /* legacy duplicate guard */ }
  try { await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_outcome_orders_pending_renewal ON outcome_orders(parent_order_id, account_id) WHERE parent_order_id IS NOT NULL AND account_id IS NOT NULL AND payment_status NOT IN ('Successful', 'Free')").run(); } catch { /* legacy duplicates reconciled in Desk */ }
  await addColumn(env, "outcome_orders", "checkout_payload_hash", "TEXT");
  await addColumn(env, "outcome_checkout_sessions", "environment", "TEXT");
  await addColumn(env, "outcome_checkout_sessions", "checkout_url", "TEXT");
  await addColumn(env, "outcome_checkout_sessions", "expires_at", "TEXT");
  await addColumn(env, "payments", "checkout_url", "TEXT");
  await addColumn(env, "payments", "expires_at", "TEXT");
  await addColumn(env, "payments", "environment", "TEXT");
  await addColumn(env, "payments", "refunded_minor", "INTEGER NOT NULL DEFAULT 0");
  await addColumn(env, "outcome_orders", "attribution_ref", "TEXT");
  await addColumn(env, "outcome_orders", "attribution_source", "TEXT");
  await addColumn(env, "outcome_orders", "input_pack_version", "INTEGER NOT NULL DEFAULT 1");
  for (const [name, definition] of [
    ["scope_id", "TEXT"], ["scope_name", "TEXT"], ["scope_snapshot_json", "TEXT"],
    ["access_mode", "TEXT"], ["brief_complete_at", "TEXT"], ["execution_started_at", "TEXT"],
    ["due_at", "TEXT"], ["low_supply_state", "TEXT NOT NULL DEFAULT 'not_reported'"],
    ["low_supply_remedy", "TEXT"],
  ]) await addColumn(env, "outcome_orders", name, definition);
  try { await env.DB.prepare(`CREATE TABLE IF NOT EXISTS execution_waitlist (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL, scope_id TEXT NOT NULL, scope_name TEXT NOT NULL,
    name TEXT NOT NULL, email TEXT NOT NULL, reason TEXT NOT NULL DEFAULT 'capacity_full',
    attribution_ref TEXT, status TEXT NOT NULL DEFAULT 'waiting',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(email, slug, scope_id, status))`).run(); } catch {}
  try { await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_execution_waitlist_scope_status ON execution_waitlist(slug, scope_id, status, created_at)").run(); } catch {}
  try { await env.DB.prepare(`CREATE TABLE IF NOT EXISTS execution_events (
    id TEXT PRIMARY KEY, event_type TEXT NOT NULL, slug TEXT NOT NULL, attribution_ref TEXT,
    order_id TEXT, currency TEXT, amount_minor INTEGER, environment TEXT,
    is_test INTEGER NOT NULL DEFAULT 0, metadata_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run(); } catch { /* migration 0028 creates it */ }
  try { await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_execution_events_slug_ref_type ON execution_events(slug, attribution_ref, event_type, created_at)").run(); } catch {}
  try { await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_execution_events_order_type ON execution_events(order_id, event_type) WHERE order_id IS NOT NULL AND event_type IN ('checkout_start','purchase')").run(); } catch {}
  try { await env.DB.prepare(`CREATE TABLE IF NOT EXISTS buyer_document_uploads (
    id TEXT PRIMARY KEY, order_id TEXT NOT NULL, account_id TEXT, storage_key TEXT NOT NULL,
    file_name TEXT, mime_type TEXT, file_size_bytes INTEGER NOT NULL DEFAULT 0,
    content_sha256 TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run(); } catch {}
  try { await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_buyer_document_uploads_order ON buyer_document_uploads(order_id, created_at)").run(); } catch {}
  for (const [col, def] of [["status", "TEXT NOT NULL DEFAULT 'uploaded_unconfirmed'"], ["confirmed_at", "TEXT"]]) {
    try { await env.DB.prepare(`ALTER TABLE buyer_document_uploads ADD COLUMN ${col} ${def}`).run(); } catch {}
  }
  try { await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_buyer_document_uploads_account ON buyer_document_uploads(account_id, created_at)").run(); } catch {}
  try { await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_buyer_document_uploads_storage_key ON buyer_document_uploads(storage_key)").run(); } catch {}
  try { await env.DB.prepare(`CREATE TABLE IF NOT EXISTS buyer_messages (
    id TEXT PRIMARY KEY, order_id TEXT NOT NULL, account_id TEXT, message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run(); } catch {}
  await ensureOperatorSchema(env);
}
const operatorSchemaReady = new WeakMap();
export async function ensureOperatorSchema(env) {
  if (!env.DB) return;
  if (operatorSchemaReady.has(env.DB)) return operatorSchemaReady.get(env.DB);
  const ready = ensureOperatorSchemaInner(env).catch((e) => { operatorSchemaReady.delete(env.DB); throw e; });
  operatorSchemaReady.set(env.DB, ready);
  return ready;
}
async function ensureOperatorSchemaInner(env) {
  try {
    const cols = await columns(env, "outcome_orders");
    if (["attribution_operator_id","acquired_by_operator_id","completed_by_operator_id","completed_at"].every((c) => cols.has(c))) {
      const t = await env.DB.prepare("SELECT count(*) AS c FROM sqlite_master WHERE type='table' AND name IN ('operators','operator_agents','execution_ledger','operator_settlements','operator_settlement_allocations')").first();
      if (Number(t?.c || 0) === 5) return;
    }
  } catch { /* full ensure below */ }
  for (const [name, definition] of [
    ["attribution_operator_id", "TEXT"], ["executing_operator_id", "TEXT"],
    ["acquired_by_operator_id", "TEXT"], ["assigned_to_operator_id", "TEXT"],
    ["completed_by_operator_id", "TEXT"], ["assignment_fallback_reason", "TEXT"],
    ["allocation_basis", "TEXT"],
    ["compensation_kind", "TEXT"], ["compensation_operator_id", "TEXT"],
    ["executing_rate_bps", "INTEGER"], ["referral_rate_bps", "INTEGER"],
    ["compensation_rate_bps", "INTEGER"], ["compensation_snapshot_at", "TEXT"],
    ["completed_at", "TEXT"],
  ]) await addColumn(env, "outcome_orders", name, definition);
  const stmts = [
    `CREATE TABLE IF NOT EXISTS operators (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT, attribution_ref TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'active', executing_rate_bps INTEGER NOT NULL DEFAULT 7000,
      referral_rate_bps INTEGER NOT NULL DEFAULT 1500,
      agreement_status TEXT NOT NULL DEFAULT 'none', agreement_note TEXT,
      approved_capabilities_json TEXT NOT NULL DEFAULT '[]',
      availability_status TEXT NOT NULL DEFAULT 'available',
      capacity_windows INTEGER NOT NULL DEFAULT 5,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    `CREATE TABLE IF NOT EXISTS operator_agents (
      agent_id TEXT PRIMARY KEY, operator_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    "CREATE INDEX IF NOT EXISTS idx_operator_agents_operator ON operator_agents(operator_id)",
    `CREATE TABLE IF NOT EXISTS execution_ledger (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, operator_id TEXT, kind TEXT NOT NULL,
      currency TEXT NOT NULL, gross_minor INTEGER NOT NULL DEFAULT 0, refund_minor INTEGER NOT NULL DEFAULT 0,
      net_minor INTEGER NOT NULL DEFAULT 0, rate_bps INTEGER NOT NULL DEFAULT 0,
      operator_share_minor INTEGER NOT NULL DEFAULT 0, dropimus_share_minor INTEGER NOT NULL DEFAULT 0,
      paid_minor INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'accrued',
      acquired_by_operator_id TEXT, assigned_to_operator_id TEXT, completed_by_operator_id TEXT,
      allocation_basis TEXT NOT NULL DEFAULT 'gross_before_costs_fees_refunds_deductions',
      completed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    "CREATE INDEX IF NOT EXISTS idx_execution_ledger_operator ON execution_ledger(operator_id, currency, status)",
    `CREATE TABLE IF NOT EXISTS operator_settlements (
      id TEXT PRIMARY KEY, operator_id TEXT NOT NULL, currency TEXT NOT NULL,
      amount_minor INTEGER NOT NULL, method TEXT, reference TEXT, note TEXT,
      created_by TEXT NOT NULL DEFAULT 'victor-desk', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_operator_settlement_reference ON operator_settlements(operator_id, currency, reference) WHERE reference IS NOT NULL AND reference != ''",
    `CREATE TABLE IF NOT EXISTS operator_settlement_allocations (
      id TEXT PRIMARY KEY, settlement_id TEXT NOT NULL, ledger_id TEXT NOT NULL,
      amount_minor INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  ];
  for (const sql of stmts) { try { await env.DB.prepare(sql).run(); } catch { /* migration 0028 creates it */ } }
  for (const [table, name, definition] of [
    ["operators", "approved_capabilities_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["operators", "availability_status", "TEXT NOT NULL DEFAULT 'available'"],
    ["operators", "capacity_windows", "INTEGER NOT NULL DEFAULT 5"],
    ["execution_ledger", "acquired_by_operator_id", "TEXT"],
    ["execution_ledger", "assigned_to_operator_id", "TEXT"],
    ["execution_ledger", "completed_by_operator_id", "TEXT"],
    ["execution_ledger", "allocation_basis", "TEXT NOT NULL DEFAULT 'gross_before_costs_fees_refunds_deductions'"],
  ]) await addColumn(env, table, name, definition);
}
export const cleanAttributionRef = (value) => {
  const ref = String(value || "").trim().slice(0, 64);
  return /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(ref) ? ref : null;
};
export async function recordExecutionEvent(env, { type, slug, ref = null, orderId = null, currency = null, amountMinor = null, environment = null, isTest = false, metadata = null }) {
  if (!env.DB || !["share", "view", "checkout_start", "purchase"].includes(type) || !slug) return false;
  await ensureMetricsSchema(env).catch(() => {});
  const id = "exe_" + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const result = await env.DB.prepare(`INSERT OR IGNORE INTO execution_events
    (id, event_type, slug, attribution_ref, order_id, currency, amount_minor, environment, is_test, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, type, slug, cleanAttributionRef(ref), orderId, currency, amountMinor, environment, isTest ? 1 : 0, metadata ? JSON.stringify(metadata).slice(0, 1000) : null)
    .run().catch(() => null);
  return Boolean(result?.meta?.changes);
}
const moneyBucket = (map, currency) => {
  const key = String(currency || "NGN").toUpperCase();
  if (!map.has(key)) map.set(key, { currency: key, grossMinor: 0, refundsMinor: 0, netMinor: 0, paidOrders: 0, invoicePayments: 0 });
  return map.get(key);
};
// SQL twin of isTestEmail above. Keep the two in lockstep: the seeded
// equivalence test in tests/d1-reads-slice-d.test.mjs fails if they drift.
const testEmailSql = (col) => {
  const e = `lower(trim(coalesce(${col}, ''), char(9, 10, 13, 32)))`;
  const internal = [...INTERNAL_EMAILS].map((email) => `'${email}'`).join(", ");
  return `(CASE WHEN ${e} = '' OR ${e} IN (${internal})
    OR substr(${e}, -12) IN ('@example.com', '@example.org')
    OR instr(${e}, '+test@') > 0 OR substr(${e}, 1, 5) = 'test@' THEN 1 ELSE 0 END)`;
};
const currencyKeySql = (col) => `upper(coalesce(nullif(${col}, ''), 'NGN'))`;

// Slice D (31 Dec 2026): Desk metrics used to SELECT * five tables and
// aggregate in JS, so every uncached call returned every order, account,
// scholarship order, invoice payment and execution event row. The same
// five queries now aggregate in SQL (COUNT/SUM/GROUP BY) and return only
// group rows: currencies, slug/ref buckets and distinct live buyers.
// Segment semantics are preserved exactly (live/sandbox/test/unpaid/free/
// legacy, linked scholarship execution orders, orders taken, revenue
// live only) and proven against the old JS aggregation on seeded data in
// tests/d1-reads-slice-d.test.mjs. Note the honest limit: an aggregate
// still scans its table, so this cuts rows returned, transfer and CPU,
// not the scan itself. The 60s Desk cache remains the scan throttle.
export async function deskMetrics(env, now = new Date()) {
  await ensureMetricsSchema(env);
  const nowIso = now.toISOString();
  // One grouped scan of outcome_orders. Every counter the old per-row
  // loop produced is a SUM(CASE ...) here; grouping by slug/ref/currency/
  // live-buyer keeps activeBySlug, execution buckets, money by currency
  // and distinct paid buyers derivable in JS from group rows only.
  const ordersSql = (linkedExpr) => `
    WITH o AS (
      SELECT slug, attribution_ref,
        ${currencyKeySql("checkout_currency")} AS currency_key,
        ${linkedExpr} AS linked,
        (CASE WHEN ${testEmailSql("email")} = 1 OR coalesce(is_test, 0) <> 0 THEN 1 ELSE 0 END) AS is_test_row,
        (CASE WHEN payment_status IN ('Successful', 'Refunded') AND paid_at IS NOT NULL AND paid_at <> '' THEN 1 ELSE 0 END) AS paid_row,
        (CASE WHEN payment_status = 'Free' THEN 1 ELSE 0 END) AS free_row,
        payment_status, payment_environment, status, paid_at, window_days, email, execution_started_at, due_at,
        coalesce(deposit_minor, 0) AS gross_minor,
        (CASE WHEN coalesce(refunded_minor, 0) <> 0 THEN refunded_minor
              WHEN payment_status = 'Refunded' THEN coalesce(deposit_minor, 0) ELSE 0 END) AS refunds_minor,
        (CASE WHEN (payment_reference IS NOT NULL AND payment_reference <> '')
                OR (provider_reference IS NOT NULL AND provider_reference <> '')
                OR payment_status IN ('Successful', 'Refunded') THEN 1 ELSE 0 END) AS checkout_row
      FROM outcome_orders
    ), c AS (
      SELECT *,
        (CASE WHEN is_test_row = 0 AND free_row = 0 AND paid_row = 1 THEN 1 ELSE 0 END) AS paid_real
      FROM o
    ), f AS (
      SELECT *,
        (CASE WHEN is_test_row = 1 AND linked = 0 AND paid_row = 1 THEN 1 ELSE 0 END) AS test_paid,
        (CASE WHEN paid_real = 1 AND linked = 0 AND payment_environment = 'sandbox' THEN 1 ELSE 0 END) AS sandbox_paid,
        (CASE WHEN paid_real = 1 AND linked = 0 AND coalesce(payment_environment, '') NOT IN ('live', 'sandbox') THEN 1 ELSE 0 END) AS legacy_paid,
        (CASE WHEN paid_real = 1 AND linked = 0 AND payment_environment = 'live' THEN 1 ELSE 0 END) AS live_paid,
        (CASE WHEN is_test_row = 0 AND paid_row = 1 AND payment_environment = 'live' THEN 1 ELSE 0 END) AS exec_purchase
      FROM c
    )
    SELECT slug, attribution_ref, currency_key,
      (CASE WHEN live_paid = 1 THEN lower(coalesce(email, '')) END) AS buyer_key,
      COUNT(*) AS n,
      SUM(1 - linked) AS seg_total_taken,
      SUM(CASE WHEN payment_status = 'Refunded' AND linked = 0 THEN 1 ELSE 0 END) AS seg_refunded,
      SUM(is_test_row) AS excl_test,
      SUM(test_paid) AS seg_test_paid,
      SUM(CASE WHEN is_test_row = 0 AND free_row = 1 THEN 1 ELSE 0 END) AS excl_free,
      SUM(CASE WHEN is_test_row = 0 AND free_row = 1 AND linked = 0 THEN 1 ELSE 0 END) AS seg_free,
      SUM(CASE WHEN is_test_row = 0 AND free_row = 0 AND paid_row = 0 THEN 1 ELSE 0 END) AS excl_unpaid,
      SUM(CASE WHEN is_test_row = 0 AND free_row = 0 AND paid_row = 0 AND linked = 0 THEN 1 ELSE 0 END) AS seg_unpaid,
      SUM(sandbox_paid) AS seg_sandbox_paid,
      SUM(legacy_paid) AS seg_legacy_paid,
      SUM(live_paid) AS seg_live_paid,
      SUM(CASE WHEN is_test_row = 0 AND coalesce(payment_status, '') <> 'Free' AND checkout_row = 1 THEN 1 ELSE 0 END) AS checkout_started,
      SUM(CASE WHEN payment_status = 'Successful' AND is_test_row = 0
                AND (linked = 1 OR payment_environment = 'live')
                AND lower(coalesce(status, '')) NOT IN ('cancelled', 'completed', 'refunded')
                AND (
                  (due_at IS NOT NULL AND julianday(?) < julianday(due_at))
                  OR (due_at IS NULL AND execution_started_at IS NOT NULL
                      AND julianday(?) < julianday(execution_started_at)
                        + (CASE WHEN window_days IN (3, 7, 14, 30) THEN window_days ELSE 7 END))
                  OR (due_at IS NULL AND execution_started_at IS NULL AND paid_at IS NOT NULL)
                )
               THEN 1 ELSE 0 END) AS active_windows,
      SUM(CASE WHEN live_paid = 1 THEN gross_minor ELSE 0 END) AS live_gross,
      SUM(CASE WHEN live_paid = 1 THEN refunds_minor ELSE 0 END) AS live_refunds,
      SUM(test_paid + sandbox_paid) AS sandbox_test_count,
      SUM(CASE WHEN test_paid = 1 OR sandbox_paid = 1 THEN gross_minor ELSE 0 END) AS sandbox_test_gross,
      SUM(CASE WHEN test_paid = 1 OR sandbox_paid = 1 THEN refunds_minor ELSE 0 END) AS sandbox_test_refunds,
      SUM(exec_purchase) AS exec_purchases,
      SUM(CASE WHEN exec_purchase = 1 THEN gross_minor ELSE 0 END) AS exec_gross,
      SUM(CASE WHEN exec_purchase = 1 THEN refunds_minor ELSE 0 END) AS exec_refunds
    FROM f
    GROUP BY slug, attribution_ref, currency_key, buyer_key
    ORDER BY slug, attribution_ref, currency_key`;
  const scholarshipSql = (amountExpr) => `
    WITH s AS (
      SELECT ${currencyKeySql("currency")} AS currency_key, email, status, environment,
        ${testEmailSql("email")} AS is_test_row,
        (CASE WHEN lower(coalesce(status, '')) IN ('paid', 'refunded')
                AND paid_at IS NOT NULL AND paid_at <> '' THEN 1 ELSE 0 END) AS paid_row,
        ${amountExpr} AS amount_minor,
        refunded_minor
      FROM scholarship_orders
    ), f AS (
      SELECT *,
        (CASE WHEN coalesce(refunded_minor, 0) <> 0 THEN refunded_minor
              WHEN status = 'refunded' THEN amount_minor ELSE 0 END) AS refunds_minor,
        (CASE WHEN paid_row = 1 AND is_test_row = 1 THEN 1 ELSE 0 END) AS test_paid,
        (CASE WHEN paid_row = 1 AND is_test_row = 0 AND environment = 'sandbox' THEN 1 ELSE 0 END) AS sandbox_paid,
        (CASE WHEN paid_row = 1 AND is_test_row = 0 AND coalesce(environment, '') NOT IN ('live', 'sandbox') THEN 1 ELSE 0 END) AS legacy_paid,
        (CASE WHEN paid_row = 1 AND is_test_row = 0 AND environment = 'live' THEN 1 ELSE 0 END) AS live_paid
      FROM s
    )
    SELECT currency_key,
      (CASE WHEN live_paid = 1 THEN lower(coalesce(email, '')) END) AS buyer_key,
      COUNT(*) AS n,
      SUM(CASE WHEN lower(coalesce(status, '')) = 'refunded' THEN 1 ELSE 0 END) AS seg_refunded,
      SUM(1 - paid_row) AS seg_unpaid,
      SUM(test_paid) AS seg_test_paid,
      SUM(sandbox_paid) AS seg_sandbox_paid,
      SUM(legacy_paid) AS seg_legacy_paid,
      SUM(live_paid) AS seg_live_paid,
      SUM(CASE WHEN live_paid = 1 THEN amount_minor ELSE 0 END) AS live_gross,
      SUM(CASE WHEN live_paid = 1 THEN refunds_minor ELSE 0 END) AS live_refunds,
      SUM(test_paid + sandbox_paid) AS sandbox_test_count,
      SUM(CASE WHEN test_paid = 1 OR sandbox_paid = 1 THEN amount_minor ELSE 0 END) AS sandbox_test_gross,
      SUM(CASE WHEN test_paid = 1 OR sandbox_paid = 1 THEN refunds_minor ELSE 0 END) AS sandbox_test_refunds
    FROM f
    GROUP BY currency_key, buyer_key
    ORDER BY currency_key`;
  const rowsOf = async (promise) => ((await promise).results || []);
  const [orderGroups, accountRow, scholarshipGroups, invoiceGroups, eventGroups] = await Promise.all([
    // Linked execution orders are the fulfilment half of a scholarship
    // bundle/upgrade; the scholarship order is its payment record. If the
    // link column or table is absent (pre-migration database), the old
    // code saw an empty link set, so retry with linked = 0.
    rowsOf(env.DB.prepare(ordersSql(
      "(CASE WHEN EXISTS (SELECT 1 FROM scholarship_orders so WHERE so.execution_order_id = outcome_orders.id) THEN 1 ELSE 0 END)"
    )).bind(nowIso, nowIso).all()).catch(() =>
      rowsOf(env.DB.prepare(ordersSql("0")).bind(nowIso, nowIso).all())),
    env.DB.prepare(`SELECT COUNT(*) AS total, coalesce(SUM(${testEmailSql("email")}), 0) AS test_count FROM buyer_accounts`)
      .first().catch(() => null),
    // collected_minor is a runtime-ensured column; fall back to the
    // recorded amount on a database that does not carry it yet, and to
    // no scholarship rows when the table itself is absent (old behaviour).
    rowsOf(env.DB.prepare(scholarshipSql(
      "(CASE WHEN coalesce(collected_minor, 0) <> 0 THEN collected_minor ELSE coalesce(amount_minor, 0) END)"
    )).all()).catch(() =>
      rowsOf(env.DB.prepare(scholarshipSql("coalesce(amount_minor, 0)")).all()).catch(() => [])),
    rowsOf(env.DB.prepare(`
      SELECT ${currencyKeySql("p.currency")} AS currency_key, COUNT(*) AS n,
        SUM(coalesce(p.amount_minor, 0)) AS gross_minor,
        SUM(CASE WHEN coalesce(p.refunded_minor, 0) <> 0 THEN p.refunded_minor
                 WHEN p.status = 'Refunded' THEN coalesce(p.amount_minor, 0) ELSE 0 END) AS refunds_minor
      FROM payments p JOIN invoices i ON i.id = p.invoice_id JOIN clients c ON c.id = i.client_id
      WHERE ${testEmailSql("c.email")} = 0
        AND p.status IN ('Successful', 'Refunded') AND p.environment = 'live'
      GROUP BY currency_key ORDER BY currency_key`).all()).catch(() => []),
    rowsOf(env.DB.prepare(`
      SELECT slug, attribution_ref,
        SUM(CASE WHEN event_type = 'share' THEN 1 ELSE 0 END) AS shares,
        SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) AS views
      FROM execution_events WHERE coalesce(is_test, 0) = 0
      GROUP BY slug, attribution_ref ORDER BY slug, attribution_ref`).all()).catch(() => []),
  ]);
  const num = (value) => Number(value || 0);
  const segments = { totalTaken: 0, livePaid: 0, sandboxPaid: 0, testPaid: 0, unpaid: 0, free: 0, refunded: 0, legacyUnknownPaid: 0 };
  const excluded = { sandbox: 0, test: 0, unpaid: 0, free: 0, legacyUnknownEnvironment: 0 };
  const revenue = new Map();
  const sandboxTestMoney = new Map();
  const paidBuyers = new Set();
  const activeBySlug = {};
  let paidOrders = 0;
  let executionPaidOrders = 0;
  let scholarshipPaidOrders = 0;
  let activeWindows = 0;
  let checkoutStarted = 0;
  let executionOrders = 0;
  const executionMap = new Map();
  const executionBucket = (slug, ref) => {
    const key = `${slug || "unknown"}|${ref || "direct"}`;
    if (!executionMap.has(key)) executionMap.set(key, { slug: slug || "unknown", ref: ref || "direct", shares: 0, views: 0, checkoutStarts: 0, purchases: 0, viewConversion: null, checkoutConversion: null, revenueByCurrency: [] });
    return executionMap.get(key);
  };
  for (const event of eventGroups) {
    const bucket = executionBucket(event.slug, event.attribution_ref);
    bucket.shares += num(event.shares);
    bucket.views += num(event.views);
  }
  for (const group of orderGroups) {
    executionOrders += num(group.n);
    segments.totalTaken += num(group.seg_total_taken);
    segments.refunded += num(group.seg_refunded);
    segments.testPaid += num(group.seg_test_paid);
    segments.free += num(group.seg_free);
    segments.unpaid += num(group.seg_unpaid);
    segments.sandboxPaid += num(group.seg_sandbox_paid);
    segments.legacyUnknownPaid += num(group.seg_legacy_paid);
    segments.livePaid += num(group.seg_live_paid);
    excluded.test += num(group.excl_test);
    excluded.free += num(group.excl_free);
    excluded.unpaid += num(group.excl_unpaid);
    excluded.sandbox += num(group.seg_sandbox_paid);
    excluded.legacyUnknownEnvironment += num(group.seg_legacy_paid);
    checkoutStarted += num(group.checkout_started);
    paidOrders += num(group.seg_live_paid);
    executionPaidOrders += num(group.seg_live_paid);
    if (group.buyer_key !== null && group.buyer_key !== undefined) paidBuyers.add(group.buyer_key);
    const active = num(group.active_windows);
    if (active > 0) {
      activeWindows += active;
      const slugKey = group.slug ?? "null";
      activeBySlug[slugKey] = (activeBySlug[slugKey] || 0) + active;
    }
    if (num(group.seg_live_paid) > 0) {
      const bucket = moneyBucket(revenue, group.currency_key);
      bucket.grossMinor += num(group.live_gross);
      bucket.refundsMinor += num(group.live_refunds);
      bucket.paidOrders += num(group.seg_live_paid);
    }
    if (num(group.sandbox_test_count) > 0) {
      const bucket = moneyBucket(sandboxTestMoney, group.currency_key);
      bucket.grossMinor += num(group.sandbox_test_gross);
      bucket.refundsMinor += num(group.sandbox_test_refunds);
      bucket.paidOrders += num(group.sandbox_test_count);
    }
    // Execution attribution buckets exist for every non-test order row in
    // the old loop. A group is all-test only when excl_test covers it.
    if (num(group.excl_test) < num(group.n)) {
      const bucket = executionBucket(group.slug, group.attribution_ref);
      bucket.checkoutStarts += num(group.checkout_started);
      bucket.purchases += num(group.exec_purchases);
      if (num(group.exec_purchases) > 0) {
        let money = bucket.revenueByCurrency.find((row) => row.currency === group.currency_key);
        if (!money) { money = { currency: group.currency_key, grossMinor: 0, refundsMinor: 0, netMinor: 0 }; bucket.revenueByCurrency.push(money); }
        money.grossMinor += num(group.exec_gross);
        money.refundsMinor += num(group.exec_refunds);
        money.netMinor = money.grossMinor - money.refundsMinor;
      }
    }
  }
  let scholarshipOrders = 0;
  for (const group of scholarshipGroups) {
    scholarshipOrders += num(group.n);
    segments.totalTaken += num(group.n);
    segments.refunded += num(group.seg_refunded);
    segments.unpaid += num(group.seg_unpaid);
    segments.testPaid += num(group.seg_test_paid);
    segments.sandboxPaid += num(group.seg_sandbox_paid);
    segments.legacyUnknownPaid += num(group.seg_legacy_paid);
    segments.livePaid += num(group.seg_live_paid);
    excluded.unpaid += num(group.seg_unpaid);
    excluded.test += num(group.seg_test_paid);
    excluded.sandbox += num(group.seg_sandbox_paid);
    excluded.legacyUnknownEnvironment += num(group.seg_legacy_paid);
    paidOrders += num(group.seg_live_paid);
    scholarshipPaidOrders += num(group.seg_live_paid);
    if (group.buyer_key !== null && group.buyer_key !== undefined) paidBuyers.add(group.buyer_key);
    if (num(group.seg_live_paid) > 0) {
      const bucket = moneyBucket(revenue, group.currency_key);
      bucket.grossMinor += num(group.live_gross);
      bucket.refundsMinor += num(group.live_refunds);
      bucket.paidOrders += num(group.seg_live_paid);
    }
    if (num(group.sandbox_test_count) > 0) {
      const bucket = moneyBucket(sandboxTestMoney, group.currency_key);
      bucket.grossMinor += num(group.sandbox_test_gross);
      bucket.refundsMinor += num(group.sandbox_test_refunds);
      bucket.paidOrders += num(group.sandbox_test_count);
    }
  }
  const sandboxTestByCurrency = [...sandboxTestMoney.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  for (const bucket of sandboxTestByCurrency) bucket.netMinor = bucket.grossMinor - bucket.refundsMinor;
  let paidInvoicePayments = 0;
  for (const group of invoiceGroups) {
    const bucket = moneyBucket(revenue, group.currency_key);
    bucket.grossMinor += num(group.gross_minor);
    bucket.refundsMinor += num(group.refunds_minor);
    bucket.invoicePayments += num(group.n);
    paidInvoicePayments += num(group.n);
  }
  const byCurrency = [...revenue.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  for (const bucket of byCurrency) bucket.netMinor = bucket.grossMinor - bucket.refundsMinor;
  const totalAccounts = num(accountRow?.total);
  const testInternalAccounts = num(accountRow?.test_count);
  const realAccounts = totalAccounts - testInternalAccounts;
  const executions = [...executionMap.values()].map((bucket) => ({ ...bucket,
    viewConversion: bucket.views ? bucket.purchases / bucket.views : null,
    checkoutConversion: bucket.checkoutStarts ? bucket.purchases / bucket.checkoutStarts : null,
  })).sort((a, b) => b.purchases - a.purchases || b.views - a.views || a.slug.localeCompare(b.slug) || a.ref.localeCompare(b.ref));
  return {
    ok: true,
    generatedAt: now.toISOString(),
    source: "Verified buyer accounts, execution orders, scholarship orders and invoice payments; revenue only from live Bachs signed-webhook payments",
    users: {
      totalBuyerAccounts: totalAccounts,
      totalAccounts,
      realBuyerAccounts: realAccounts,
      testInternalAccounts,
      paidBuyers: paidBuyers.size,
      accountToPaidConversion: realAccounts ? paidBuyers.size / realAccounts : null,
    },
    orders: {
      totalTaken: segments.totalTaken,
      segments,
      scholarshipOrders,
      executionOrders,
      paidOrders,
      paidInvoicePayments,
      checkoutStarted,
      checkoutConversion: checkoutStarted ? executionPaidOrders / checkoutStarted : null,
      executionPaidOrders,
      scholarshipPaidOrders,
      scholarshipCheckoutConversion: null,
      activeWindows,
      activeBySlug,
      capacity: { maxActiveSprints: SPRINT_CAPACITY.maxActiveSprints, maxWorkloadWeight: SPRINT_CAPACITY.maxWorkloadWeight, activeWindows, placesOpen: Math.max(0, SPRINT_CAPACITY.maxActiveSprints - activeWindows), pool: "one_pool" },
    },
    revenue: { byCurrency, sandboxTestByCurrency, sandboxTestNote: "Sandbox and test/internal paid amounts are shown for reconciliation only and are never revenue." },
    executions: { rows: executions, totals: {
      shares: executions.reduce((n, r) => n + r.shares, 0),
      views: executions.reduce((n, r) => n + r.views, 0),
      checkoutStarts: executions.reduce((n, r) => n + r.checkoutStarts, 0),
      purchases: executions.reduce((n, r) => n + r.purchases, 0),
    }, note: "Internal attribution analytics only. Sharing creates no public commission promise. Any operator compensation is internal, agreement-gated and shown in the execution ledger. Revenue counts verified live payments only, net of recorded refunds, by currency." },
    excluded,
    definitions: {
      gross: "Live successful AI agent orders plus live successful invoice payments, before refunds, by currency. Currencies are never blended.",
      net: "Gross minus recorded refunds in the same currency.",
      activeWindow: "Live paid scope order not refunded, cancelled or completed. Started windows expire by due_at, or execution_started_at plus window days. Paid orders waiting for a complete brief remain active because the clock has not started.",
      conversion: "Execution checkout conversion is live paid execution orders divided by real checkout-started execution orders. Scholarship database and bundle purchases are reported separately and never enter that numerator. Account conversion is distinct paid buyers divided by real buyer accounts.",
    },
  };
}
