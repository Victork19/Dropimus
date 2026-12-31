import { isD1Emergency } from "./d1-reads.js";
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
export async function deskMetrics(env, now = new Date()) {
  await ensureMetricsSchema(env);
  const orders = ((await env.DB.prepare("SELECT * FROM outcome_orders").all()).results || []);
  let accounts = [];
  try { accounts = ((await env.DB.prepare("SELECT id, email, created_at FROM buyer_accounts").all()).results || []); } catch { accounts = []; }
  let scholarshipOrders = [];
  try { scholarshipOrders = ((await env.DB.prepare("SELECT * FROM scholarship_orders").all()).results || []); } catch { scholarshipOrders = []; }
  let invoicePayments = [];
  try {
    invoicePayments = ((await env.DB.prepare(`SELECT p.*, c.email AS client_email
      FROM payments p JOIN invoices i ON i.id = p.invoice_id JOIN clients c ON c.id = i.client_id`).all()).results || []);
  } catch { invoicePayments = []; }
  const realAccounts = accounts.filter((account) => !isTestEmail(account.email));
  const testInternalAccounts = accounts.length - realAccounts.length;
  const linkedExecutionIds = new Set(scholarshipOrders.map((o) => o.execution_order_id).filter(Boolean));
  const segments = { totalTaken: 0, livePaid: 0, sandboxPaid: 0, testPaid: 0, unpaid: 0, free: 0, refunded: 0, legacyUnknownPaid: 0 };
  const sandboxTestMoney = new Map();
  const segMoney = (currency, minor, refunded) => { const b = moneyBucket(sandboxTestMoney, currency); b.grossMinor += Number(minor || 0); b.refundsMinor += Number(refunded || 0); b.paidOrders += 1; };
  const excluded = { sandbox: 0, test: 0, unpaid: 0, free: 0, legacyUnknownEnvironment: 0 };
  const revenue = new Map();
  let paidOrders = 0;
  let activeWindows = 0;
  let checkoutStarted = 0;
  const paidBuyers = new Set();
  const activeBySlug = {};
  for (const order of orders) {
    const linked = linkedExecutionIds.has(order.id);
    if (!linked) segments.totalTaken += 1;
    const isTest = isTestEmail(order.email) || Number(order.is_test || 0);
    if (order.payment_status === "Refunded") segments.refunded += linked ? 0 : 1;
    if (isTest) {
      excluded.test += 1;
      if (!linked && ["Successful", "Refunded"].includes(order.payment_status) && order.paid_at) { segments.testPaid += 1; segMoney(order.checkout_currency, order.deposit_minor, order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0)); }
      continue;
    }
    if (order.payment_status === "Free") { excluded.free += 1; if (!linked) segments.free += 1; continue; }
    if (!["Successful", "Refunded"].includes(order.payment_status) || !order.paid_at) { excluded.unpaid += 1; if (!linked) segments.unpaid += 1; continue; }
    checkoutStarted += 1;
    if (linked) {
      // Scholarship order is the payment record for bundle/upgrade; the
      // linked execution order carries fulfilment and the active window.
      const paidAt = Date.parse(order.paid_at);
      const days = [3, 7, 14, 30].includes(Number(order.window_days)) ? Number(order.window_days) : 7;
      if (order.payment_status === "Successful" && Number.isFinite(paidAt) && paidAt <= now.getTime() && now.getTime() < paidAt + days * 86400000 && !["cancelled", "completed", "refunded"].includes(String(order.status || "").toLowerCase())) { activeWindows += 1; activeBySlug[order.slug] = (activeBySlug[order.slug] || 0) + 1; }
      continue;
    }
    if (order.payment_environment === "sandbox") { excluded.sandbox += 1; segments.sandboxPaid += 1; segMoney(order.checkout_currency, order.deposit_minor, order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0)); continue; }
    if (order.payment_environment !== "live") { excluded.legacyUnknownEnvironment += 1; segments.legacyUnknownPaid += 1; continue; }
    segments.livePaid += 1;
    const bucket = moneyBucket(revenue, order.checkout_currency);
    bucket.grossMinor += Number(order.deposit_minor || 0);
    bucket.refundsMinor += Number(order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
    bucket.paidOrders += 1;
    paidOrders += 1;
    paidBuyers.add(String(order.email || "").toLowerCase());
    const paidAt = Date.parse(order.paid_at);
    const days = [3, 7, 14, 30].includes(Number(order.window_days)) ? Number(order.window_days) : 7;
    if (order.payment_status === "Successful" && Number.isFinite(paidAt)
      && paidAt <= now.getTime() && now.getTime() < paidAt + days * 86400000
      && !["cancelled", "completed", "refunded"].includes(String(order.status || "").toLowerCase())) {
      activeWindows += 1;
      activeBySlug[order.slug] = (activeBySlug[order.slug] || 0) + 1;
    }
  }
  for (const order of scholarshipOrders) {
    segments.totalTaken += 1;
    const paid = ["paid", "refunded"].includes(String(order.status || "").toLowerCase()) && order.paid_at;
    if (String(order.status || "").toLowerCase() === "refunded") segments.refunded += 1;
    if (!paid) { segments.unpaid += 1; excluded.unpaid += 1; continue; }
    const amount = Number(order.collected_minor || order.amount_minor || 0);
    const refunded = Number(order.refunded_minor || (order.status === "refunded" ? amount : 0));
    if (isTestEmail(order.email)) { excluded.test += 1; segments.testPaid += 1; segMoney(order.currency, amount, refunded); continue; }
    if (order.environment === "sandbox") { excluded.sandbox += 1; segments.sandboxPaid += 1; segMoney(order.currency, amount, refunded); continue; }
    if (order.environment !== "live") { excluded.legacyUnknownEnvironment += 1; segments.legacyUnknownPaid += 1; continue; }
    segments.livePaid += 1;
    const bucket = moneyBucket(revenue, order.currency);
    bucket.grossMinor += amount; bucket.refundsMinor += refunded; bucket.paidOrders += 1;
    paidOrders += 1; paidBuyers.add(String(order.email || "").toLowerCase());
  }
  const sandboxTestByCurrency = [...sandboxTestMoney.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  for (const bucket of sandboxTestByCurrency) bucket.netMinor = bucket.grossMinor - bucket.refundsMinor;
  // Checkout conversion denominator: real orders that reached a checkout
  // reference or a verified payment, excluding test and free rows.
  const checkoutOrders = orders.filter((order) => !isTestEmail(order.email) && !Number(order.is_test || 0)
    && order.payment_status !== "Free"
    && (order.payment_reference || order.provider_reference || ["Successful", "Refunded"].includes(order.payment_status)));
  checkoutStarted = checkoutOrders.length;
  let paidInvoicePayments = 0;
  for (const payment of invoicePayments) {
    if (isTestEmail(payment.client_email)) continue;
    if (!["Successful", "Refunded"].includes(payment.status)) continue;
    if (payment.environment !== "live") continue;
    const bucket = moneyBucket(revenue, payment.currency);
    bucket.grossMinor += Number(payment.amount_minor || 0);
    bucket.refundsMinor += Number(payment.refunded_minor || (payment.status === "Refunded" ? payment.amount_minor : 0));
    bucket.invoicePayments += 1;
    paidInvoicePayments += 1;
  }
  const byCurrency = [...revenue.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  for (const bucket of byCurrency) bucket.netMinor = bucket.grossMinor - bucket.refundsMinor;
  let executionEvents = [];
  try { executionEvents = ((await env.DB.prepare("SELECT * FROM execution_events WHERE COALESCE(is_test,0)=0 ORDER BY created_at ASC").all()).results || []); } catch { executionEvents = []; }
  const executionMap = new Map();
  const executionBucket = (slug, ref) => {
    const key = `${slug || "unknown"}|${ref || "direct"}`;
    if (!executionMap.has(key)) executionMap.set(key, { slug: slug || "unknown", ref: ref || "direct", shares: 0, views: 0, checkoutStarts: 0, purchases: 0, viewConversion: null, checkoutConversion: null, revenueByCurrency: [] });
    return executionMap.get(key);
  };
  for (const event of executionEvents) {
    const bucket = executionBucket(event.slug, event.attribution_ref);
    if (event.event_type === "share") bucket.shares += 1;
    if (event.event_type === "view") bucket.views += 1;
  }
  for (const order of orders) {
    if (isTestEmail(order.email) || Number(order.is_test || 0)) continue;
    const bucket = executionBucket(order.slug, order.attribution_ref);
    if (order.payment_status !== "Free" && (order.payment_reference || order.provider_reference || ["Successful", "Refunded"].includes(order.payment_status))) bucket.checkoutStarts += 1;
    if (["Successful", "Refunded"].includes(order.payment_status) && order.paid_at && order.payment_environment === "live") {
      bucket.purchases += 1;
      const currency = String(order.checkout_currency || "NGN").toUpperCase();
      let money = bucket.revenueByCurrency.find((row) => row.currency === currency);
      if (!money) { money = { currency, grossMinor: 0, refundsMinor: 0, netMinor: 0 }; bucket.revenueByCurrency.push(money); }
      money.grossMinor += Number(order.deposit_minor || 0);
      money.refundsMinor += Number(order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
      money.netMinor = money.grossMinor - money.refundsMinor;
    }
  }
  const executions = [...executionMap.values()].map((bucket) => ({ ...bucket,
    viewConversion: bucket.views ? bucket.purchases / bucket.views : null,
    checkoutConversion: bucket.checkoutStarts ? bucket.purchases / bucket.checkoutStarts : null,
  })).sort((a, b) => b.purchases - a.purchases || b.views - a.views || a.slug.localeCompare(b.slug));
  return {
    ok: true,
    generatedAt: now.toISOString(),
    source: "D1 buyer_accounts, outcome_orders, scholarship_orders and invoice payments; revenue only from live Bachs signed-webhook payments",
    users: {
      totalBuyerAccounts: accounts.length,
      totalAccounts: accounts.length,
      realBuyerAccounts: realAccounts.length,
      testInternalAccounts,
      paidBuyers: paidBuyers.size,
      accountToPaidConversion: realAccounts.length ? paidBuyers.size / realAccounts.length : null,
    },
    orders: {
      totalTaken: segments.totalTaken,
      segments,
      scholarshipOrders: scholarshipOrders.length,
      executionOrders: orders.length,
      paidOrders,
      paidInvoicePayments,
      checkoutStarted,
      checkoutConversion: checkoutStarted ? paidOrders / checkoutStarted : null,
      activeWindows,
      activeBySlug,
      capacity: { activeWindows: 5, clientPipeline: 2, scholarshipGrant: 2 },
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
      activeWindow: "Live paid scope order, including paid scopes waiting for a complete brief, not refunded, cancelled or completed.",
      conversion: "Paid AI agent orders divided by real checkout-started AI agent orders. Account conversion is distinct paid buyers divided by real buyer accounts.",
    },
  };
}
