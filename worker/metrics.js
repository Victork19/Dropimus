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
export async function ensureMetricsSchema(env) {
  if (!env.DB) return;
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
  await addColumn(env, "outcome_checkout_sessions", "environment", "TEXT");
  await addColumn(env, "payments", "environment", "TEXT");
  await addColumn(env, "payments", "refunded_minor", "INTEGER NOT NULL DEFAULT 0");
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
  let invoicePayments = [];
  try {
    invoicePayments = ((await env.DB.prepare(`SELECT p.*, c.email AS client_email
      FROM payments p JOIN invoices i ON i.id = p.invoice_id JOIN clients c ON c.id = i.client_id`).all()).results || []);
  } catch { invoicePayments = []; }
  const realAccounts = accounts.filter((account) => !isTestEmail(account.email));
  const excluded = { sandbox: 0, test: 0, unpaid: 0, free: 0, legacyUnknownEnvironment: 0 };
  const revenue = new Map();
  let paidOrders = 0;
  let activeWindows = 0;
  let checkoutStarted = 0;
  const paidBuyers = new Set();
  const activeBySlug = {};
  for (const order of orders) {
    if (isTestEmail(order.email) || Number(order.is_test || 0)) { excluded.test += 1; continue; }
    if (order.payment_status === "Free") { excluded.free += 1; continue; }
    if (!["Successful", "Refunded"].includes(order.payment_status) || !order.paid_at) { excluded.unpaid += 1; continue; }
    checkoutStarted += 1;
    if (order.payment_environment === "sandbox") { excluded.sandbox += 1; continue; }
    if (order.payment_environment !== "live") { excluded.legacyUnknownEnvironment += 1; continue; }
    const bucket = moneyBucket(revenue, order.checkout_currency);
    bucket.grossMinor += Number(order.deposit_minor || 0);
    bucket.refundsMinor += Number(order.refunded_minor || (order.payment_status === "Refunded" ? order.deposit_minor : 0));
    bucket.paidOrders += 1;
    paidOrders += 1;
    paidBuyers.add(String(order.email || "").toLowerCase());
    const paidAt = Date.parse(order.paid_at);
    const days = [7, 14, 30].includes(Number(order.window_days)) ? Number(order.window_days) : 7;
    if (order.payment_status === "Successful" && Number.isFinite(paidAt)
      && paidAt <= now.getTime() && now.getTime() < paidAt + days * 86400000
      && !["cancelled", "completed", "refunded"].includes(String(order.status || "").toLowerCase())) {
      activeWindows += 1;
      activeBySlug[order.slug] = (activeBySlug[order.slug] || 0) + 1;
    }
  }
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
  return {
    ok: true,
    generatedAt: now.toISOString(),
    source: "D1 buyer_accounts, outcome_orders and invoice payments; revenue only from live Bachs signed-webhook payments",
    users: {
      totalBuyerAccounts: realAccounts.length,
      paidBuyers: paidBuyers.size,
      accountToPaidConversion: realAccounts.length ? paidBuyers.size / realAccounts.length : null,
    },
    orders: {
      paidOrders,
      paidInvoicePayments,
      checkoutStarted,
      checkoutConversion: checkoutStarted ? paidOrders / checkoutStarted : null,
      activeWindows,
      activeBySlug,
      capacity: { activeWindows: 5, clientPipeline: 2, scholarshipGrant: 2 },
    },
    revenue: { byCurrency },
    excluded,
    definitions: {
      gross: "Live successful operator orders plus live successful invoice payments, before refunds, by currency. Currencies are never blended.",
      net: "Gross minus recorded refunds in the same currency.",
      activeWindow: "Live paid operator order inside its selected 7, 14 or 30 day window and not refunded, cancelled or completed.",
      conversion: "Paid operator orders divided by real checkout-started operator orders. Account conversion is distinct paid buyers divided by real buyer accounts.",
    },
  };
}
