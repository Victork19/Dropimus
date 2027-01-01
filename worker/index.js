import { handleExecutions, executionsPaymentEvent, checkRateLimit, readJsonBody, MCP_TOOL_NAMES, sendDailyEmailDigests, sendWaitlistNotifications, ensureLoop1Schema, sweepWindowCloseRefunds, sweepExecutionCleanup } from './executions.js'
import { resolveBachsConfig, bachsHealth } from './bachs.js'
import { ensureMetricsSchema } from './metrics.js'
import { runWatchdog } from './orchestration.js'
import { handlePermissionRegistry } from './permission-registry.js'
import { handleSiteApprovals } from './site-approval-registry.js'
import { handleScholarships, scholarshipPaymentEvent } from './scholarships.js'
import { isD1Emergency, d1EmergencyAlert, d1EmergencyUntil, lastBudgetLevel, knownUsageFloor } from './d1-reads.js'
import { logStructuredError, newRequestId } from './observability.js'
import { applyRouteMeta, routeMetaFor, stripPrerenderedLanding } from './route-meta.js'
const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extra } })
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'sha256-k+l+ZyQMH11vAyMND84T+wBJoqYpoOCpAsMazwAhUe4='; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://*.r2.cloudflarestorage.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self' mailto:",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}
const withSecurityHeaders = (response) => {
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}
// CORS allowlist: the configured frontend and this Worker's own origin.
// Never '*' with credentials.
function corsFor(request, env) {
  const url = new URL(request.url)
  const allowed = new Set([url.origin])
  if (env.FRONTEND_ORIGIN) allowed.add(env.FRONTEND_ORIGIN.replace(/\/$/, ''))
  for (const own of ['https://dropimus.com', 'https://www.dropimus.com', 'https://desk.dropimus.com', 'https://app.dropimus.com', 'https://downloads.dropimus.com']) allowed.add(own)
  if (env.DESK_ORIGIN) allowed.add(env.DESK_ORIGIN.replace(/\/$/, ''))
  const origin = request.headers.get('Origin') || ''
  const headers = {
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-agent-id, mcp-protocol-version, mcp-session-id, x-dropimus-desk, x-vantor-desk, x-dropimus-buyer',
    Vary: 'Origin',
  }
  if (origin && allowed.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Credentials'] = 'true'
  }
  return { cors: headers, allowedOrigins: allowed }
}
// CSRF (H1): cookie-authenticated mutations need an allowlisted Origin
// and the custom desk header a cross-site form cannot set. Bearer-token
// API calls are not cookie-authenticated and skip this.
const PUBLIC_BUYER_MUTATIONS = ['/api/executions/waitlist','/api/outcomes/waitlist','/api/executions/checkout','/api/outcomes/checkout','/api/scholarships/checkout','/api/scholarships/feasibility','/api/contact','/api/public/']
function csrfBlocked(request, allowedOrigins) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return false
  const pathname = new URL(request.url).pathname
  // Victor 1 Jan 2027: his Desk cookie is Domain=.dropimus.com, so it
  // rides along on public buyer forms. Public buyer mutations do not
  // use Desk authority; same-origin is still enforced below. Desk
  // mutations still need the custom header a cross-site form cannot set.
  if (PUBLIC_BUYER_MUTATIONS.some((prefix) => pathname === prefix || pathname.startsWith(prefix))) return false
  const cookieHeader = request.headers.get('Cookie') || ''
  const hasCookie = cookieHeader.includes(`${cookieName}=`) || cookieHeader.includes(`${legacyCookieName}=`)
  if (!hasCookie) return false
  const origin = request.headers.get('Origin') || ''
  if (origin && !allowedOrigins.has(origin)) return true
  if (request.headers.get('x-dropimus-desk') !== '1' && request.headers.get('x-vantor-desk') !== '1') return true // legacy header accepted during transition
  const contentType = request.headers.get('Content-Type') || ''
  if (!contentType.includes('application/json')) return true
  return false
}
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (value) => { const normalized = value.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)), (char) => char.charCodeAt(0)) }
const bytes = (value) => new TextEncoder().encode(value)
const sha256 = async (value) => b64(await crypto.subtle.digest('SHA-256', bytes(value)))
const hmac = async (value, secret) => b64(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), bytes(value)))
const hmacHex = async (value, secret) => Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), bytes(value))), (byte) => byte.toString(16).padStart(2, '0')).join('')
const equal = (a, b) => { if (!a || !b || a.length !== b.length) return false; let result = 0; for (let i = 0; i < a.length; i += 1) result |= a.charCodeAt(i) ^ b.charCodeAt(i); return result === 0 }
const id = () => crypto.randomUUID()
const cookieName = 'dropimus_desk_session'
const legacyCookieName = 'vco_desk_session'

// Desk session must survive host moves: Victor signs in on one
// dropimus.com host and opens Desk on desk.dropimus.com. A host-only
// cookie made that read as signed out with empty data, 31 Dec 2026.
const sessionCookieDomain = (request) => {
  const host = new URL(request.url).hostname
  return host === 'dropimus.com' || host.endsWith('.dropimus.com') ? '; Domain=.dropimus.com' : ''
}
const setSessionCookie = (headers, request, value, maxAge) => {
  const domain = sessionCookieDomain(request)
  headers.append('Set-Cookie', `${cookieName}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}${domain}`)
  if (domain) headers.append('Set-Cookie', `${cookieName}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`)
  headers.append('Set-Cookie', `${legacyCookieName}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0${domain}`)
  if (domain) headers.append('Set-Cookie', `${legacyCookieName}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`)
}
const buildVersion = (typeof process !== 'undefined' && process.env?.DROPIMUS_BUILD_VERSION) || 'two-flagship-scholarship-bundle-2027-01-01'
const configuredValue = (value) => {
  const text = String(value ?? '').trim()
  return text.length >= 2 && ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) ? text.slice(1, -1).trim() : text
}
const moneyString = (minor) => (Number(minor) / 100).toFixed(2)
const minorUnits = (value) => { const text = String(value ?? '0').trim(); const [whole, fraction = ''] = text.split('.'); return (Number(whole || 0) * 100) + Number((fraction + '00').slice(0, 2)) }

async function sessionFor(request, env) {
  if (!env.SESSION_SECRET) return null
  const cookieHeader = request.headers.get('Cookie') || ''
  const candidates = []
  for (const part of cookieHeader.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if ((name === cookieName || name === legacyCookieName) && rest.length) {
      candidates.push({ name, raw: rest.join('=') })
    }
  }
  // New cookie first. A stale legacy cookie must never shadow a valid
  // current session when the browser sends both during transition.
  candidates.sort((a, b) => (a.name === cookieName ? 0 : 1) - (b.name === cookieName ? 0 : 1))
  for (const { raw } of candidates) {
    const [payload, signature] = raw.split('.')
    if (!payload || !equal(await hmac(payload, env.SESSION_SECRET), signature)) continue
    let data
    try { data = JSON.parse(new TextDecoder().decode(unb64(payload))) } catch { continue }
    if (!(data.exp > Date.now())) continue
    data.authAt = Number(data.authAt || data.iat || 0)
    if (isD1Emergency(env)) data.revocationUnchecked = true
    if (env.DB && !isD1Emergency(env)) {
      try {
        const row = data.jti
          ? await env.DB.prepare('SELECT revoked_at, expires_at FROM admin_sessions WHERE jti = ?').bind(data.jti).first()
          : null
        const table = await env.DB.prepare("SELECT count(*) AS count FROM sqlite_master WHERE type = 'table' AND name = 'admin_sessions'").first()
        if (Number(table?.count || 0) === 1) {
          if (!row || row.revoked_at || Date.parse(row.expires_at) <= Date.now()) continue
        }
      } catch { continue }
    }
    return data
  }
  return null
}
async function adminOnly(request, env) { return (await sessionFor(request, env)) ? null : json({ error: 'Unauthorized' }, 401) }
// Step-up (loop 2): money and credential actions in Desk need a password
// confirmation no older than 15 minutes. Deny by default: any mutation
// carrying a Desk admin session requires fresh step-up unless the path is
// an explicitly exempt buyer, public or auth route. Bearer agent calls
// carry no admin cookie, so agent work is unaffected; a request with both
// an admin cookie and a bearer token is treated as Desk and gated.
export const STEP_UP_MAX_AGE_MS = 15 * 60 * 1000
const STEP_UP_EXEMPT_PREFIXES = [
  '/api/auth/', '/api/webhooks/', '/api/public/', '/api/payments/checkout',
  '/api/executions/account/', '/api/outcomes/account/',
  '/api/executions/checkout', '/api/outcomes/checkout',
  '/api/executions/promo/validate', '/api/outcomes/promo/validate',
  '/api/executions/status', '/api/outcomes/status',
  '/api/executions/approve', '/api/outcomes/approve',
  '/api/scholarships/checkout', '/api/scholarships/feasibility',
  '/api/scholarships/resend-csv', '/api/scholarships/download-link',
  '/api/scholarships/correction', '/api/scholarships/saved', '/api/executions/waitlist', '/api/outcomes/waitlist', '/api/contact',
]
export function sensitiveDeskMutation(request, pathname) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return false
  if (!(pathname.startsWith('/api/') || pathname === '/mcp')) return false
  if (pathname === '/mcp') return false // bearer agent surface, no admin cookie authority
  if (STEP_UP_EXEMPT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))) return false
  return true
}
async function stepUpGate(request, env, pathname, cors) {
  if (!sensitiveDeskMutation(request, pathname)) return null
  const session = await sessionFor(request, env)
  if (!session) return null // downstream handler returns its own 401/403
  if (session.revocationUnchecked || !session.jti || !session.authAt
      || Date.now() - Number(session.authAt) > STEP_UP_MAX_AGE_MS) {
    return json({ ok: false, code: 'step_up_required',
      error: 'Confirm your Desk password to continue. Sensitive Desk actions need confirmation within the last 15 minutes. Nothing was changed.' }, 403, cors)
  }
  return null
}
function adminPasswordConfigured(env) {
  return Boolean(configuredValue(env.ADMIN_PASSWORD))
}
function sessionLifetimeSeconds(env) {
  const requestedDays = Number(configuredValue(env.SESSION_MAX_AGE_DAYS) || 7)
  const days = Number.isFinite(requestedDays) ? Math.min(7, Math.max(1, requestedDays)) : 7
  return Math.round(days * 24 * 60 * 60)
}
async function verifyPassword(password, env) {
  const configuredPassword = configuredValue(env.ADMIN_PASSWORD)
  return configuredPassword ? equal(password, configuredPassword) : false
}
// Login throttle: 10 failures per IP+email in 15 minutes locks that pair
// for 15 minutes. State lives in login_throttle (migration 0008) keyed by
// SHA-256(IP|email), never raw values. If the table is missing (Worker
// deployed before the migration) an in-memory map for this isolate is
// used instead, so throttling degrades instead of locking the admin out.
const LOGIN_MAX_FAILURES = 10
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const loginMemory = new Map()
async function loginThrottleKey(request, submittedEmail) {
  const ip = request.headers.get('cf-connecting-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  return sha256(`${ip}|${submittedEmail}`)
}
async function loginRetryAfterSeconds(env, keyHash) {
  const now = Date.now()
  try {
    if (env.DB) {
      const row = await env.DB.prepare('SELECT locked_until FROM login_throttle WHERE key_hash = ?').bind(keyHash).first()
      const lockedUntil = row?.locked_until ? Date.parse(row.locked_until) : 0
      return lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0
    }
  } catch { /* table missing: fall through to memory */ }
  const entry = loginMemory.get(keyHash)
  return entry && entry.lockedUntil > now ? Math.ceil((entry.lockedUntil - now) / 1000) : 0
}
async function recordLoginFailure(env, keyHash) {
  const now = Date.now()
  try {
    if (env.DB) {
      // Atomic increment so parallel guesses cannot share one count.
      const cutoff = new Date(now - LOGIN_WINDOW_MS).toISOString()
      const row = await env.DB.prepare(`INSERT INTO login_throttle (key_hash, failures, window_started_at, locked_until, updated_at)
        VALUES (?, 1, ?, NULL, CURRENT_TIMESTAMP)
        ON CONFLICT(key_hash) DO UPDATE SET
          failures = CASE WHEN login_throttle.window_started_at <= ? THEN 1 ELSE login_throttle.failures + 1 END,
          window_started_at = CASE WHEN login_throttle.window_started_at <= ? THEN excluded.window_started_at ELSE login_throttle.window_started_at END,
          updated_at = CURRENT_TIMESTAMP
        RETURNING failures`).bind(keyHash, new Date(now).toISOString(), cutoff, cutoff).first()
      if (Number(row?.failures || 0) >= LOGIN_MAX_FAILURES) {
        await env.DB.prepare('UPDATE login_throttle SET locked_until = ? WHERE key_hash = ?')
          .bind(new Date(now + LOGIN_WINDOW_MS).toISOString(), keyHash).run()
      }
      return
    }
  } catch { /* table missing: fall through to memory */ }
  const entry = loginMemory.get(keyHash)
  const inWindow = entry && now - entry.windowStart < LOGIN_WINDOW_MS
  const failures = (inWindow ? entry.failures : 0) + 1
  loginMemory.set(keyHash, { failures, windowStart: inWindow ? entry.windowStart : now, lockedUntil: failures >= LOGIN_MAX_FAILURES ? now + LOGIN_WINDOW_MS : 0 })
}
async function clearLoginFailures(env, keyHash) {
  loginMemory.delete(keyHash)
  try { if (env.DB) await env.DB.prepare('DELETE FROM login_throttle WHERE key_hash = ?').bind(keyHash).run() } catch { /* missing table is fine */ }
}
async function getPublicInvoice(env, rawToken) {
  if (!env.DB || !rawToken) return null
  const hash = await sha256(rawToken)
  const invoice = await env.DB.prepare('SELECT i.*, c.name AS client_name, c.email AS client_email FROM invoices i JOIN clients c ON c.id = i.client_id WHERE i.public_token_hash = ?').bind(hash).first()
  if (!invoice) return null
  const items = await env.DB.prepare('SELECT name, description, quantity, unit_price_minor, line_total_minor FROM invoice_items WHERE invoice_id = ? ORDER BY position').bind(invoice.id).all()
  const paid = await env.DB.prepare("SELECT COALESCE(SUM(amount_minor), 0) AS paid FROM payments WHERE invoice_id = ? AND status = 'Successful'").bind(invoice.id).first()
  return { ...invoice, items: items.results, paid_minor: Number(paid?.paid || 0) }
}
// Public invoice response is a whitelist. Internal ids, the public token
// and its hash, client record fields and operator notes never leave here.
function shapePublicInvoice(invoice) {
  return {
    invoice_number: invoice.invoice_number, status: invoice.status,
    client_name: invoice.client_name,
    title: invoice.title, description: invoice.description,
    issue_date: invoice.issue_date, due_date: invoice.due_date, currency: invoice.currency,
    subtotal_minor: Number(invoice.subtotal_minor), discount_minor: Number(invoice.discount_minor),
    tax_minor: Number(invoice.tax_minor), charges_minor: Number(invoice.charges_minor),
    total_minor: Number(invoice.total_minor), paid_minor: Number(invoice.paid_minor || 0),
    created_at: invoice.created_at,
    items: (invoice.items || []).map((item) => ({
      name: item.name, description: item.description, quantity: item.quantity,
      unit_price_minor: Number(item.unit_price_minor), line_total_minor: Number(item.line_total_minor),
    })),
  }
}
async function checkout(request, env, origin, cors) {
  const bachs = resolveBachsConfig(env)
  if (!env.DB) return json({ error: 'Payment provider is not configured' }, 503, cors)
  if (!bachs.ok) return json({ error: `${bachs.error} Nothing was charged.`, code: bachs.code }, bachs.status, cors)
  const ip = request.headers.get('cf-connecting-ip') || 'unknown'
  if (!(await checkRateLimit(env, 'invoice-checkout', ip, 20, 3600, 1, { failClosed: true }))) return json({ error: 'Too many checkout attempts. Wait a little and try again.' }, 429, { ...cors, 'Retry-After': '60' })
  const parsed = await readJsonBody(request, 16384)
  const body = parsed.error ? null : parsed.body
  const invoice = await getPublicInvoice(env, body?.token)
  if (!invoice || invoice.status === 'Draft' || invoice.status === 'Cancelled') return json({ error: 'Invoice is not payable' }, 400, cors)
  const amount = Number(invoice.total_minor) - Number(invoice.paid_minor); if (amount <= 0) return json({ error: 'Invoice is already paid' }, 400, cors)
  await ensureMetricsSchema(env)
  const pending = await env.DB.prepare(`SELECT * FROM payments WHERE invoice_id = ? AND status = 'Pending'
    AND checkout_url IS NOT NULL AND checkout_url != '' AND amount_minor = ? AND currency = ?
    AND (expires_at IS NULL OR datetime(expires_at) > datetime('now')) ORDER BY created_at DESC LIMIT 1`).bind(invoice.id, amount, invoice.currency).first().catch(() => null)
  if (pending?.checkout_url) return json({ checkout_url: pending.checkout_url, checkout_id: pending.provider_reference, reusedPendingSession: true }, 200, cors)
  const reference = `drp_${id().replaceAll('-', '')}`
  const paymentId = id()
  const expiresAt = new Date(Date.now() + 30 * 60000).toISOString()
  const reserved = await env.DB.prepare(`INSERT INTO payments
      (id, invoice_id, payment_reference, provider_reference, provider, amount_minor, currency, status, provider_metadata_json, environment, checkout_url, expires_at)
    SELECT ?, ?, ?, NULL, 'bachs', ?, ?, 'Pending', NULL, ?, NULL, ?
    WHERE NOT EXISTS (SELECT 1 FROM payments WHERE invoice_id = ? AND status = 'Pending'
      AND (expires_at IS NULL OR datetime(expires_at) > datetime('now')))`)
    .bind(paymentId, invoice.id, reference, amount, invoice.currency, bachs.environment, expiresAt, invoice.id).run().catch(() => null)
  if (!reserved?.meta?.changes) {
    const existing = await env.DB.prepare(`SELECT * FROM payments WHERE invoice_id = ? AND status = 'Pending'
      AND (expires_at IS NULL OR datetime(expires_at) > datetime('now')) ORDER BY created_at DESC LIMIT 1`).bind(invoice.id).first().catch(() => null)
    if (existing?.checkout_url && Number(existing.amount_minor) === amount && existing.currency === invoice.currency) return json({ checkout_url: existing.checkout_url, checkout_id: existing.provider_reference, reusedPendingSession: true }, 200, cors)
    return json({ error: 'Checkout is already open for this invoice. Finish that checkout or wait for it to expire. Nothing new was charged.', code: 'checkout-already-open' }, 409, cors)
  }
  const failPayment = async () => { await env.DB.prepare("UPDATE payments SET status = 'Failed', failed_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'Pending'").bind(paymentId).run().catch(() => {}) }
  let response
  try {
    response = await fetch(bachs.checkoutSessionsUrl, { method: 'POST', headers: { Authorization: `Bearer ${bachs.apiKey}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000), body: JSON.stringify({ pricing: { currency: invoice.currency, amount: moneyString(amount) }, customer: invoice.client_email ? { email: invoice.client_email, name: invoice.client_name } : undefined, reference, metadata: { invoice_id: invoice.id }, success_url: `${origin}/invoice/${encodeURIComponent(body.token)}?checkout_id={CHECKOUT_ID}`, cancel_url: `${origin}/invoice/${encodeURIComponent(body.token)}` }) })
  } catch (error) {
    await failPayment()
    const timedOut = error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return json({ error: timedOut ? 'Bachs checkout timed out. Nothing was charged. Please try again.' : 'Bachs checkout could not be reached. Nothing was charged. Please try again.', code: timedOut ? 'bachs-timeout' : 'bachs-unreachable' }, 502, cors)
  }
  const result = await response.json().catch(() => ({})); const payload = result && typeof result.data === 'object' && result.data ? result.data : result; const checkoutUrl = payload.checkout_url || payload.checkoutUrl || payload.url; const checkoutId = payload.checkout_id || payload.checkoutId || payload.id
  if (!response.ok || !checkoutUrl) {
    const rawMessage = String((result && (result.message || result.error?.message || result.error)) || payload.message || '').slice(0, 160)
    const safeMessage = rawMessage.replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').replace(/sk_[A-Za-z0-9_-]+/g, '[redacted]')
    const providerCode = String((result && (result.code || result.error?.code)) || payload.code || '').slice(0, 60)
    const hint = response.status === 401
      ? ` Bachs rejected the ${bachs.environment} API key. Check BACHS_API_KEY is current, copied completely, and is the intended ${bachs.environment} key for this Bachs account.`
      : response.status === 403
        ? ` Bachs refused this ${bachs.environment} key permission for checkout. Check the key and account permissions in Bachs.`
        : ' Please try again, or contact us if it keeps failing.'
    await failPayment()
    return json({ error: `Bachs refused checkout (HTTP ${response.status}${providerCode ? ', ' + providerCode : ''})${safeMessage ? ': ' + safeMessage : ''}. Nothing was charged.${hint}`, code: `bachs-${response.status}`, provider_status: response.status }, 502, cors)
  }
  await env.DB.prepare('UPDATE payments SET provider_reference = ?, checkout_url = ?, provider_metadata_json = ? WHERE id = ?').bind(checkoutId || null, checkoutUrl, JSON.stringify(result), paymentId).run()
  return json({ checkout_url: checkoutUrl, checkout_id: checkoutId }, 200, cors)
}
async function validWebhook(request, raw, env) {
  if (!env.BACHS_WEBHOOK_SECRET) return false
  const header = request.headers.get('X-Bachs-Signature-V2') || ''; const legacySignature = request.headers.get('X-Bachs-Signature') || ''; const timestampHeader = request.headers.get('X-Bachs-Timestamp') || ''; const parts = Object.fromEntries(header.split(',').map((part) => part.trim().split('='))); const timestamp = parts.t || timestampHeader; const signatures = header ? header.split(',').map((part) => part.trim()).filter((part) => part.startsWith('v1=')).map((part) => part.slice(3)) : [legacySignature]
  if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
  const expected = await hmacHex(`${timestamp}.${raw}`, env.BACHS_WEBHOOK_SECRET); return signatures.some((signature) => equal(expected, signature))
}
async function bachsWebhook(request, env) {
  const raw = await request.text(); if (raw.length > 262144) return new Response('Payload too large', { status: 413 })
  if (!await validWebhook(request, raw, env)) return new Response('Invalid signature', { status: 400 })
  let body; try { body = JSON.parse(raw) } catch { return new Response('Invalid payload', { status: 400 }) }
  const event = body.data || {}; if (!env.DB || !body.id) return new Response('Accepted', { status: 200 })
  // Atomic claim before processing: concurrent duplicate deliveries
  // cannot both apply partial refunds or side effects. A processed
  // claim is a duplicate; a fresh processing claim asks Bachs to
  // retry; a failed or stale claim can be reclaimed by the retry.
  await ensureLoop1Schema(env).catch(() => false)
  const claimId = id()
  const claimed = await env.DB.prepare(`INSERT OR IGNORE INTO payment_events
      (id, provider_event_id, event_type, payload_json, verified, status, claimed_at)
      VALUES (?, ?, ?, ?, 1, 'processing', ?)`)
    .bind(claimId, body.id, body.type || 'unknown', JSON.stringify(body), new Date().toISOString()).run().catch(() => null)
  if (!claimed?.meta?.changes) {
    const existing = await env.DB.prepare('SELECT id, status, claimed_at FROM payment_events WHERE provider_event_id = ?')
      .bind(body.id).first().catch(() => null)
    if (!existing) return new Response('Processing failed; please retry', { status: 500 })
    if (!existing.status || existing.status === 'processed') return new Response('Accepted', { status: 200 })
    const staleBefore = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    const reclaimed = await env.DB.prepare(`UPDATE payment_events SET status = 'processing', claimed_at = ?, payload_json = ?
      WHERE provider_event_id = ? AND (status = 'failed' OR claimed_at IS NULL OR claimed_at < ?)`)
      .bind(new Date().toISOString(), JSON.stringify(body), body.id, staleBefore).run().catch(() => null)
    if (!reclaimed?.meta?.changes) return new Response('Event already processing; please retry', { status: 503 })
  }
  const markClaim = async (status) => {
    await env.DB.prepare(`UPDATE payment_events SET status = ?,
      processed_at = CASE WHEN ? = 'processed' THEN ? ELSE processed_at END WHERE provider_event_id = ?`)
      .bind(status, status, new Date().toISOString(), body.id).run().catch(() => {})
  }
  try {
    const scholarshipResult = await scholarshipPaymentEvent(env, body, event)
    const executionResult = await executionsPaymentEvent(env, body, event)
    const checkoutId = event.checkout_id || event.id || ''
    const payment = await env.DB.prepare('SELECT * FROM payments WHERE provider_reference = ? OR payment_reference = ?').bind(checkoutId, event.reference || '').first()
    if (payment) {
      const eventAmountMinor = event.amount === undefined || event.amount === null || event.amount === '' || !Number.isFinite(Number(event.amount)) ? null : Math.round(Number(event.amount) * 100)
      if (((body.type === 'collection.succeeded' && ['SUCCEEDED','ACCEPTED','OVERPAID'].includes(event.status)) || (body.type === 'checkout.completed' && event.payment_status === 'paid')) && eventAmountMinor !== null && eventAmountMinor >= Number(payment.amount_minor) && event.currency === payment.currency) {
        const moved = await env.DB.prepare("UPDATE payments SET status = 'Successful', successful_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'Pending'").bind(payment.id).run()
        if (moved?.meta?.changes) {
          const inv = await env.DB.prepare('SELECT total_minor FROM invoices WHERE id = ?').bind(payment.invoice_id).first()
          const paidRow = await env.DB.prepare("SELECT COALESCE(SUM(amount_minor), 0) AS paid FROM payments WHERE invoice_id = ? AND status = 'Successful'").bind(payment.invoice_id).first()
          const paidTotal = Number(paidRow?.paid || 0)
          const nextStatus = inv && paidTotal >= Number(inv.total_minor) ? 'Paid' : 'Partially Paid'
          await env.DB.prepare("UPDATE invoices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status NOT IN ('Draft', 'Cancelled')").bind(nextStatus, payment.invoice_id).run()
        }
      }
      if (body.type === 'collection.failed') await env.DB.prepare("UPDATE payments SET status = 'Failed', failed_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'Pending'").bind(payment.id).run()
      if ((['collection.refunded','refund.succeeded','collection.refund_succeeded','refund.paid'].includes(body.type) || event.status === 'REFUNDED') && eventAmountMinor !== null && eventAmountMinor > 0 && (!event.currency || event.currency === payment.currency)) { await ensureMetricsSchema(env); await env.DB.prepare("UPDATE payments SET status = CASE WHEN ? >= amount_minor THEN 'Refunded' ELSE status END, refunded_minor = MIN(amount_minor, COALESCE(refunded_minor,0) + ?) WHERE id = ? AND status IN ('Successful','Partially Paid')").bind(eventAmountMinor, eventAmountMinor, payment.id).run() }
    }
    const isSuccessEvent = (body.type === 'collection.succeeded' && ['SUCCEEDED','ACCEPTED','OVERPAID'].includes(event.status)) || (body.type === 'checkout.completed' && event.payment_status === 'paid')
    if (isSuccessEvent && !payment && executionResult && !executionResult.applied && !scholarshipResult?.applied) {
      await markClaim('failed')
      return new Response('Payment event not applied yet; please retry', { status: 503 })
    }
    await markClaim('processed')
  } catch {
    await markClaim('failed')
    return new Response('Processing failed; please retry', { status: 500 })
  }
  return new Response('Accepted', { status: 200 })
}
// Slice D (31 Dec 2026): the invoice list was unbounded with one items
// query per invoice (1 + N queries, every row returned). It is now one
// grouped query over a bounded page: items ride json_group_array in
// position order, paid_minor is computed only for page rows, and a
// window count carries totalCount. Desk still receives a plain array
// (newest 100 by default) with X-Total-Count; ?format=paged returns
// { rows, totalCount, limit, offset } and ?limit/&offset page through.
export const INVOICE_PAGE_DEFAULT = 100
export const INVOICE_PAGE_MAX = 200
async function listInvoices(env, { limit = INVOICE_PAGE_DEFAULT, offset = 0 } = {}) {
  const pageLimit = Math.min(INVOICE_PAGE_MAX, Math.max(1, Math.floor(Number(limit)) || INVOICE_PAGE_DEFAULT))
  const pageOffset = Math.max(0, Math.floor(Number(offset)) || 0)
  const rows = await env.DB.prepare(`WITH page AS (
      SELECT i.*, c.name AS client_name, c.email AS client_email,
        COALESCE((SELECT SUM(amount_minor) FROM payments p WHERE p.invoice_id = i.id AND p.status = 'Successful'), 0) AS paid_minor,
        COUNT(*) OVER () AS total_count
      FROM invoices i JOIN clients c ON c.id = i.client_id
      ORDER BY i.created_at DESC, i.id DESC LIMIT ? OFFSET ?)
    SELECT page.*,
      COALESCE((SELECT json_group_array(json_object(
          'name', name, 'description', description, 'quantity', quantity,
          'unit_price_minor', unit_price_minor, 'line_total_minor', line_total_minor)
        ORDER BY position) FROM invoice_items WHERE invoice_id = page.id), '[]') AS items_json
    FROM page`).bind(pageLimit, pageOffset).all()
  const results = rows.results || []
  let totalCount = results.length ? Number(results[0].total_count || 0) : 0
  if (!results.length && pageOffset > 0) {
    // An empty page past the end carries no window count; one count
    // query on that rare path keeps totalCount truthful.
    const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM invoices i JOIN clients c ON c.id = i.client_id').first().catch(() => null)
    totalCount = Number(count?.total || 0)
  }
  return {
    rows: results.map((row) => {
      // M1: token plaintext and hash never leave in the admin list. The Desk
      // copies a link through public-link, which rotates and returns it once.
      const { public_token, public_token_hash, total_count, items_json, ...safe } = row
      let items = []
      try { items = JSON.parse(items_json || '[]') } catch { items = [] }
      return { ...safe, items: Array.isArray(items) ? items : [] }
    }),
    totalCount, limit: pageLimit, offset: pageOffset,
  }
}
async function createInvoice(request, env) {
  const parsedBody = await readJsonBody(request, 65536); const body = parsedBody.error ? null : parsedBody.body; if (!body?.client || !Array.isArray(body.items) || !body.items.length) return json({ error: 'Client and line items are required' }, 400)
  const invoiceId = id(); const clientId = id(); const rawToken = id(); const tokenHash = await sha256(rawToken); const currency = body.currency || 'NGN'; const items = body.items.map((item) => { const quantity = String(item.quantity || 1); const unit = minorUnits(item.unitPrice ?? item.unit_price_minor / 100); return { name: String(item.name || '').trim(), description: item.description || '', quantity, unit, line: Math.round(Number(quantity) * unit) } }).filter((item) => item.name && item.unit > 0)
  if (!items.length) return json({ error: 'At least one priced item is required' }, 400)
  const subtotal = items.reduce((sum, item) => sum + item.line, 0); const discount = minorUnits(body.discount || 0); const tax = minorUnits(body.tax || 0); const charges = minorUnits(body.charges || 0); const total = Math.max(0, subtotal - discount + tax + charges)
  const savedSettings = await env.DB.prepare('SELECT invoice_prefix FROM business_settings WHERE id = 1').first().catch(() => null)
  const savedPrefix = String(savedSettings?.invoice_prefix || '').trim().toUpperCase()
  const invoicePrefix = /^[A-Z0-9-]{1,12}$/.test(savedPrefix) && savedPrefix !== 'VCO' ? savedPrefix : 'DRP'
  const number = body.number || `${invoicePrefix}-${new Date(body.issueDate || Date.now()).getFullYear()}-${Date.now().toString().slice(-6)}`
  await env.DB.batch([
    env.DB.prepare('INSERT INTO clients (id, name, email) VALUES (?, ?, ?)').bind(clientId, body.client, body.email || null),
    env.DB.prepare('INSERT INTO invoices (id, invoice_number, client_id, public_token_hash, public_token, issue_date, due_date, currency, title, description, notes, subtotal_minor, discount_minor, tax_minor, charges_minor, total_minor, status) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(invoiceId, number, clientId, tokenHash, body.issueDate || new Date().toISOString().slice(0, 10), body.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), currency, body.title || null, body.description || null, body.notes || null, subtotal, discount, tax, charges, total, body.status === 'Issued' ? 'Issued' : 'Draft'),
    ...items.map((item, index) => env.DB.prepare('INSERT INTO invoice_items (id, invoice_id, position, name, description, quantity, unit_price_minor, line_total_minor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id(), invoiceId, index, item.name, item.description, item.quantity, item.unit, item.line)),
  ])
  return json({ id: invoiceId, number, token: rawToken, status: body.status === 'Issued' ? 'Issued' : 'Draft' })
}
async function publicLink(request, env, invoiceId) {
  const error = await adminOnly(request, env); if (error) return error
  const invoice = await env.DB.prepare('SELECT id, status FROM invoices WHERE id = ?').bind(invoiceId).first()
  if (!invoice || invoice.status === 'Draft' || invoice.status === 'Cancelled') return json({ error: 'Invoice is not available for public sharing' }, 400)
  // Hash-only storage (M1): copying a link rotates it. Any previously
  // copied link stops working; send the buyer the fresh one.
  const rawToken = id(); const tokenHash = await sha256(rawToken)
  await env.DB.prepare('UPDATE invoices SET public_token = NULL, public_token_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(tokenHash, invoiceId).run()
  return json({ token: rawToken, rotated: true })
}

function shapeSettings(row) {
  const savedName = String(row?.business_name || '').trim()
  const savedPrefix = String(row?.invoice_prefix || '').trim().toUpperCase()
  return {
    // Exact inherited defaults are corrected for display and the next
    // save. Any other saved Victor setting is preserved untouched.
    businessName: !savedName || /^(vantor|vantorco)$/i.test(savedName) ? 'DROPIMUS' : savedName,
    businessEmail: row?.email || '',
    businessAddress: row?.address || '', invoicePrefix: !savedPrefix || savedPrefix === 'VCO' ? 'DRP' : savedPrefix,
    defaultCurrency: row?.default_currency || 'NGN', paymentTerms: row?.payment_terms || '14 days',
    defaultNotes: row?.default_notes || '',
  }
}
async function getSettings(request, env, cors) {
  const error = await adminOnly(request, env); if (error) return error
  if (!env.DB) return json({ error: 'Database binding is missing.' }, 503, cors)
  const row = await env.DB.prepare('SELECT * FROM business_settings WHERE id = 1').first()
  return json({ ok: true, settings: shapeSettings(row) }, 200, cors)
}
async function saveSettings(request, env, cors) {
  const error = await adminOnly(request, env); if (error) return error
  if (!env.DB) return json({ error: 'Database binding is missing.' }, 503, cors)
  const parsedSettings = await readJsonBody(request, 16384); const body = parsedSettings.error ? null : parsedSettings.body
  if (!body || typeof body !== 'object') return json({ error: 'Settings payload is required.' }, 400, cors)
  const settings = {
    businessName: String(body.businessName || '').trim().slice(0, 120),
    businessEmail: String(body.businessEmail || '').trim().toLowerCase().slice(0, 200),
    businessAddress: String(body.businessAddress || '').trim().slice(0, 500),
    invoicePrefix: String(body.invoicePrefix || '').trim().toUpperCase(),
    defaultCurrency: String(body.defaultCurrency || '').trim().toUpperCase(),
    paymentTerms: String(body.paymentTerms || '').trim().slice(0, 60) || '14 days',
    defaultNotes: String(body.defaultNotes || '').trim().slice(0, 500),
  }
  if (!settings.businessName) return json({ error: 'Business name is required.' }, 400, cors)
  if (settings.businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(settings.businessEmail)) return json({ error: 'Business email does not look valid.' }, 400, cors)
  if (!/^[A-Z0-9-]{1,12}$/.test(settings.invoicePrefix)) return json({ error: 'Invoice prefix must be 1 to 12 letters, numbers or hyphens.' }, 400, cors)
  if (!/^[A-Z]{3}$/.test(settings.defaultCurrency)) return json({ error: 'Default currency must be a 3 letter code.' }, 400, cors)
  await env.DB.prepare(`INSERT INTO business_settings (id, business_name, email, address, invoice_prefix, default_currency, payment_terms, default_notes, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET business_name = excluded.business_name, email = excluded.email, address = excluded.address,
      invoice_prefix = excluded.invoice_prefix, default_currency = excluded.default_currency,
      payment_terms = excluded.payment_terms, default_notes = excluded.default_notes, updated_at = CURRENT_TIMESTAMP`)
    .bind(settings.businessName, settings.businessEmail || null, settings.businessAddress || null, settings.invoicePrefix, settings.defaultCurrency, settings.paymentTerms, settings.defaultNotes || null).run()
  return json({ ok: true, settings }, 200, cors)
}

async function mcpConnection(request, env, cors) {
  const error = await adminOnly(request, env); if (error) return error
  // No secret here any more (C1). Each agent gets its own scoped credential
  // from POST /api/agents/credentials; the pack is returned once at issue.
  const url = `${new URL(request.url).origin}/mcp`
  return json({
    ok: true, url, tools: MCP_TOOL_NAMES,
    note: 'Issue a per-agent credential below. The connection pack with its token is shown once; disconnecting the agent revokes it everywhere.',
  }, 200, cors)
}

export default {
  async fetch(request, env) {
    try {
      return withSecurityHeaders(await handleRequest(request, env))
    } catch (error) {
      // Structured, PII-free: route template and error class only.
      const requestId = newRequestId()
      logStructuredError({ error, code: 'internal_error', status: 500,
        method: request.method, pathname: new URL(request.url).pathname, requestId })
      return withSecurityHeaders(json({ ok: false, code: 'internal_error', requestId,
        error: 'Something failed on our side. Nothing was charged by this request. Quote the request id if you contact support.' }, 500))
    }
  },
  // Ops watchdog: record internal Desk alerts only. Victor removed email
  // alerts on 29 Dec 2026: lease noise must never reach his inbox.
  async scheduled(event, env, ctx) {
    if (isD1Emergency(env)) { d1EmergencyAlert(env); return; }
    const cronStep = (code, run) => run().catch((error) => {
      logStructuredError({ error, code, status: 500, method: 'POST', pathname: '/cron' }); return null
    })
    // Refund sweep runs inside cleanup; duplicate call doubled ended-order reads.
    await cronStep('cron_execution_cleanup_failed', () => sweepExecutionCleanup(env))
    await cronStep('cron_watchdog_failed', () => runWatchdog(env))
    await cronStep('cron_waitlist_failed', () => sendWaitlistNotifications(env))
    await cronStep('cron_digest_failed', () => sendDailyEmailDigests(env))
  }
}

async function handleRequest(request, env) {
    const url = new URL(request.url)
    // D1 emergency is config-driven only (D1_EMERGENCY_UNTIL and the
    // known-usage floor vars in worker/d1-reads.js). No date is baked
    // into the worker, so the next emergency day needs no code change.
    // Desk lives at desk.dropimus.com root (Victor, 28 Dec 2026).
    // Main-host /desk and desk-host /desk both land on that root login.
    // Preview and worker hosts keep /desk so the login path stays testable.
    if ((url.hostname === 'dropimus.com' || url.hostname === 'www.dropimus.com') && (url.pathname === '/desk' || url.pathname === '/desk/')) {
      return Response.redirect('https://desk.dropimus.com/', 302)
    }
    if (url.hostname === 'desk.dropimus.com' && (url.pathname === '/desk' || url.pathname === '/desk/')) {
      return Response.redirect(`${url.origin}/`, 302)
    }
    // Buyer dashboard lives at app.dropimus.com root (Victor, 28 Dec 2026):
    // root is the login/dashboard, proof and files live there, email only
    // notifies. Main-host /dashboard lands on that root.
    if ((url.hostname === 'dropimus.com' || url.hostname === 'www.dropimus.com') && (url.pathname === '/dashboard' || url.pathname === '/dashboard/')) {
      return Response.redirect('https://app.dropimus.com/', 302)
    }
    if (url.hostname === 'app.dropimus.com' && (url.pathname === '/dashboard' || url.pathname === '/dashboard/')) {
      return Response.redirect(`${url.origin}/`, 302)
    }
    // App host is a separate product surface, never the landing page:
    // marketing paths canonicalise to the app root (hash routes such as
    // #/setup?token=... are preserved by the browser across redirects).
    if (url.hostname === 'app.dropimus.com' && (url.pathname === '/executions' || url.pathname.startsWith('/executions/'))) {
      return Response.redirect(`https://dropimus.com${url.pathname}${url.search}`, 302)
    }
    if (url.hostname === 'app.dropimus.com' && ['/privacy', '/terms', '/contact', '/refunds', '/refund-policy', '/csv-licence', '/csv-license', '/data-methodology', '/desk', '/desk/'].includes(url.pathname)) {
      return Response.redirect(`${url.origin}/`, 302)
    }
    // Canonical executions. Legacy outcomes URLs redirect with the full
    // query string so attribution refs survive. Payment return keeps its
    // exact /outcomes/status path and id/token query for compatibility.
    if ((url.pathname === '/outcomes' || url.pathname === '/outcomes/') && request.method === 'GET') {
      const origin = url.hostname.endsWith('dropimus.com') ? 'https://dropimus.com' : url.origin
      const ref = url.searchParams.get('ref'); const headers = { Location: `${origin}/executions${url.search}` }; if (/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(ref || '')) headers['Set-Cookie'] = `dropimus_attribution=${encodeURIComponent(ref)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${90 * 24 * 3600}`; return new Response(null, { status: 308, headers })
    }
    if (url.pathname.startsWith('/outcomes/') && url.pathname !== '/outcomes/status' && request.method === 'GET') {
      const slug = url.pathname.slice('/outcomes/'.length).replace(/\/$/, '')
      if (/^[a-z0-9][a-z0-9-]{2,63}$/.test(slug)) {
        const origin = url.hostname.endsWith('dropimus.com') ? 'https://dropimus.com' : url.origin
        const ref = url.searchParams.get('ref'); const headers = { Location: `${origin}/executions/${slug}${url.search}` }; if (/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(ref || '')) headers['Set-Cookie'] = `dropimus_attribution=${encodeURIComponent(ref)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${90 * 24 * 3600}`; return new Response(null, { status: 308, headers })
      }
    }
    if ((url.hostname === 'dropimus.com' || url.hostname === 'www.dropimus.com') && (url.pathname === '/setup' || url.pathname === '/setup/')) {
      return Response.redirect('https://app.dropimus.com/', 302)
    }
    if (url.hostname === 'downloads.dropimus.com' && url.pathname !== '/api/scholarships/download.csv') {
      return json({ ok: false, error: 'Not found.' }, 404)
    }
    const origin = (env.FRONTEND_ORIGIN || url.origin).replace(/\/$/, '')
    const { cors, allowedOrigins } = corsFor(request, env)
    if (request.method === 'OPTIONS' && (url.pathname.startsWith('/api/') || url.pathname === '/mcp')) return new Response(null, { status: 204, headers: cors })
    // H1 CSRF: cookie-authenticated mutations from a foreign origin or
    // without the desk header never reach a handler.
    if (csrfBlocked(request, allowedOrigins)) return json({ error: 'Cross-site request blocked.' }, 403, cors)
    // Buyer browser posts: an Origin header, when present, must be ours.
    if (request.method === 'POST' && ['/api/executions/checkout', '/api/executions/checkout/resume', '/api/executions/promo/validate', '/api/outcomes/checkout', '/api/outcomes/checkout/resume', '/api/outcomes/promo/validate', '/api/payments/checkout', '/api/auth/login'].includes(url.pathname)) {
      const requestOrigin = request.headers.get('Origin') || ''
      if (requestOrigin && !allowedOrigins.has(requestOrigin)) return json({ error: 'Cross-site request blocked.' }, 403, cors)
    }
    // Every browser mutation: a present Origin must be ours, except the
    // signed Bachs webhook and bearer-authenticated agent/MCP calls
    // (bearer tokens are not ambient cookie authority).
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)
        && (url.pathname.startsWith('/api/') || url.pathname === '/mcp')
        && url.pathname !== '/api/webhooks/bachs') {
      const requestOrigin = request.headers.get('Origin') || ''
      const hasBearer = /^Bearer\s+\S+/i.test(request.headers.get('Authorization') || '')
      if (requestOrigin && !allowedOrigins.has(requestOrigin) && !hasBearer)
        return json({ error: 'Cross-site request blocked.' }, 403, cors)
      const declaredLength = Number(request.headers.get('content-length') || 0)
      if (declaredLength > 262144) return json({ ok: false, error: 'Request body too large.' }, 413, cors)
    }
    const stepUpBlocked = await stepUpGate(request, env, url.pathname, cors)
    if (stepUpBlocked) return stepUpBlocked
    // D1 emergency (97% rows_read 30 Dec 23:40 WAT): buyer auth, payment
    // and download only. MCP, Desk, metrics, presence, queue, doctrine,
    // operators, analytics and admin lists stop before any D1 read.
    if (isD1Emergency(env) && (url.pathname.startsWith('/api/') || url.pathname === '/mcp')) {
      d1EmergencyAlert(env)
      const p = url.pathname
      const allowed = p === '/api/health' || p === '/api/auth/status' || p === '/api/auth/login' || p === '/api/auth/logout' || p === '/api/auth/me'
        || p === '/api/webhooks/bachs' || p === '/api/payments/checkout' || p.startsWith('/api/public/invoices/')
        || ['/api/executions/offers','/api/executions/locale','/api/executions/health','/api/executions/checkout','/api/executions/checkout/resume','/api/executions/status','/api/executions/approve','/api/executions/account/setup','/api/executions/account/setup-from-status','/api/executions/account/login','/api/executions/account/code/request','/api/executions/account/code/verify','/api/executions/account/logout','/api/executions/account/me','/api/executions/account/decide','/api/executions/account/document-download','/api/outcomes/offers','/api/outcomes/locale','/api/outcomes/health','/api/outcomes/checkout','/api/outcomes/checkout/resume','/api/outcomes/status','/api/outcomes/approve','/api/outcomes/account/setup','/api/outcomes/account/setup-from-status','/api/outcomes/account/login','/api/outcomes/account/code/request','/api/outcomes/account/code/verify','/api/outcomes/account/logout','/api/outcomes/account/me','/api/outcomes/account/decide','/api/outcomes/account/document-download'].includes(p)
        || p.startsWith('/api/executions/executions/') || p.startsWith('/api/outcomes/executions/')
        || ['/api/scholarships/offer','/api/scholarships/demo','/api/scholarships/feasibility','/api/scholarships/checkout','/api/scholarships/me','/api/scholarships/download-link','/api/scholarships/download.csv','/api/scholarships/search','/api/scholarships/order-status','/api/scholarships/resend-csv'].includes(p)
      // Victor removed the pause guard 31 Dec 2026 ("paused everywhere"):
      // an authenticated Desk session is never paused, on any path, with
      // no date window. Unauthenticated and agent reads keep the guard.
      const deskUnpaused = Boolean(await sessionFor(request, env))
      if (!allowed && !deskUnpaused) return json({ ok: false, error: 'Desk data is paused until the daily reset to protect buyer sign-in, payment and downloads. Backend is connected, requests and agents are not deleted, and data returns automatically.', code: 'd1_emergency_degrade', degraded: true, retryAfterUtc: d1EmergencyUntil(env) }, 503, { ...cors, 'Retry-After': '1200', 'X-Dropimus-Degraded': 'd1-emergency' })
    }
    if (url.pathname === '/.well-known/oauth-protected-resource' && request.method === 'GET') return json({ resource: 'https://desk.dropimus.com/mcp', authorization_servers: [], bearer_methods_supported: ['header'], resource_documentation: 'https://dropimus.com/terms', dropimus_authorization: 'audience-bound per-agent credential, not OAuth 2.1; external operator scale remains gated on revocation drill and security review' }, 200, cors)
    if (url.pathname === '/api/health' && request.method === 'GET') { const detail = { worker: 'ok', version: env.DROPIMUS_BUILD_VERSION || buildVersion, database: 'missing', ...bachsHealth(env) }; if (env.DB && isD1Emergency(env)) detail.database = 'degraded-static'; else if (env.DB) { try { const result = await env.DB.prepare("SELECT count(*) AS count FROM sqlite_master WHERE type = 'table' AND name IN ('invoices','payments','payment_events','outcome_orders','scholarship_orders','support_cases')").first(); detail.database = Number(result?.count || 0) === 6 ? 'connected' : 'incomplete'; detail.schemaTables = Number(result?.count || 0) } catch { detail.database = 'error' } } const bachsOk = detail.bachs === 'configured-unverified'; const healthy = bachsOk && (detail.database === 'connected' || detail.database === 'degraded-static'); const isAdmin = Boolean(await sessionFor(request, env)); const d1 = { emergency: isD1Emergency(env), emergencyUntil: isD1Emergency(env) ? d1EmergencyUntil(env) : null, budgetLevel: lastBudgetLevel(env), knownUsageFloor: knownUsageFloor(env) }; return json(isAdmin ? { ok: healthy, ...detail, d1 } : { ok: healthy, version: detail.version }, healthy ? 200 : 503, cors) }
    if (url.pathname === '/api/auth/status' && request.method === 'GET') return json({ ok: true, configured: Boolean(configuredValue(env.ADMIN_EMAIL) && configuredValue(env.SESSION_SECRET) && adminPasswordConfigured(env)) }, 200, cors)
    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const parsedLogin = await readJsonBody(request, 16384); const body = parsedLogin.error ? {} : parsedLogin.body
      const configuredEmail = configuredValue(env.ADMIN_EMAIL).toLowerCase()
      const submittedEmail = String(body.email || '').trim().toLowerCase()
      if (!configuredEmail || !configuredValue(env.SESSION_SECRET) || !adminPasswordConfigured(env)) return json({ error: 'Administrator authentication is not configured correctly' }, 503, cors)
      const throttleKey = await loginThrottleKey(request, submittedEmail)
      const retryAfter = await loginRetryAfterSeconds(env, throttleKey)
      if (retryAfter > 0) return json({ error: 'Too many failed sign-in attempts. Try again later.' }, 429, { ...cors, 'Retry-After': String(retryAfter) })
      const loginIp = request.headers.get('cf-connecting-ip') || 'unknown'
      if (!(await checkRateLimit(env, 'login-ip', loginIp, 30, 900))) return json({ error: 'Too many sign-in attempts. Try again later.' }, 429, { ...cors, 'Retry-After': '900' })
      const emailMatches = equal(submittedEmail, configuredEmail)
      const passwordMatches = await verifyPassword(String(body.password ?? ''), env)
      if (!emailMatches || !passwordMatches) { await recordLoginFailure(env, throttleKey); return json({ error: 'Invalid credentials' }, 401, cors) }
      await clearLoginFailures(env, throttleKey)
      const maxAge = sessionLifetimeSeconds(env)
      const jti = id()
      const expiresAt = new Date(Date.now() + maxAge * 1000).toISOString()
      try {
        if (env.DB) {
          // One live Desk session: a new login revokes every prior one.
          await env.DB.prepare('UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE revoked_at IS NULL').run().catch(() => {})
          await env.DB.prepare('INSERT INTO admin_sessions (jti, expires_at) VALUES (?, ?)').bind(jti, expiresAt).run()
        }
      } catch { /* pre-0013: stateless until migration lands */ }
      const payload = b64(bytes(JSON.stringify({ sub: 'admin', jti, iat: Date.now(), authAt: Date.now(), exp: Date.now() + maxAge * 1000 })))
      const signature = await hmac(payload, env.SESSION_SECRET)
      const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors })
      setSessionCookie(headers, request, `${payload}.${signature}`, maxAge)
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers })
    }
    if (url.pathname === '/api/auth/step-up' && request.method === 'POST') {
      const session = await sessionFor(request, env)
      if (!session) return json({ error: 'Unauthorized' }, 401, cors)
      const parsedStepUp = await readJsonBody(request, 16384); const body = parsedStepUp.error ? {} : parsedStepUp.body
      const configuredEmail = configuredValue(env.ADMIN_EMAIL).toLowerCase()
      const throttleKey = await loginThrottleKey(request, configuredEmail)
      const retryAfter = await loginRetryAfterSeconds(env, throttleKey)
      if (retryAfter > 0) return json({ error: 'Too many failed sign-in attempts. Try again later.' }, 429, { ...cors, 'Retry-After': String(retryAfter) })
      if (!(await verifyPassword(String(body.password ?? ''), env))) {
        await recordLoginFailure(env, throttleKey)
        return json({ ok: false, code: 'step_up_failed', error: 'Password did not match. Nothing was changed.' }, 401, cors)
      }
      await clearLoginFailures(env, throttleKey)
      const jti = id()
      const expiresAt = new Date(Number(session.exp)).toISOString()
      try {
        if (env.DB) {
          if (session.jti) await env.DB.prepare('UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE jti = ?').bind(session.jti).run()
          await env.DB.prepare('INSERT INTO admin_sessions (jti, expires_at) VALUES (?, ?)').bind(jti, expiresAt).run()
        }
      } catch { /* session rotation is best effort pre-migration */ }
      const payload = b64(bytes(JSON.stringify({ sub: 'admin', jti, iat: Number(session.iat || Date.now()), authAt: Date.now(), exp: Number(session.exp) })))
      const signature = await hmac(payload, env.SESSION_SECRET)
      const maxAge = Math.max(0, Math.floor((Number(session.exp) - Date.now()) / 1000))
      const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors })
      setSessionCookie(headers, request, `${payload}.${signature}`, maxAge)
      return new Response(JSON.stringify({ ok: true, stepUp: true }), { status: 200, headers })
    }
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      const session = await sessionFor(request, env)
      try {
        if (env.DB && session?.jti) await env.DB.prepare('UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE jti = ?').bind(session.jti).run()
      } catch { /* pre-0013 */ }
      const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors })
      setSessionCookie(headers, request, '', 0)
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers })
    }
    if (url.pathname === '/api/auth/me' && request.method === 'GET') { const session = await sessionFor(request, env); return json({ authenticated: Boolean(session), stepUpFresh: Boolean(session?.authAt && Date.now() - Number(session.authAt) <= STEP_UP_MAX_AGE_MS) }, 200, cors) }
    if (url.pathname.startsWith('/api/public/invoices/') && request.method === 'GET') {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown'
      if (!(await checkRateLimit(env, 'public-invoice', ip, 60, 3600))) return json({ error: 'Too many requests. Wait a little and try again.' }, 429, { ...cors, 'Retry-After': '60' })
      const invoice = await getPublicInvoice(env, decodeURIComponent(url.pathname.split('/').pop() || ''))
      return invoice && invoice.status !== 'Draft' && invoice.status !== 'Cancelled' ? json(shapePublicInvoice(invoice), 200, cors) : json({ error: 'Invoice not found' }, 404, cors)
    }
    if (url.pathname === '/api/payments/checkout' && request.method === 'POST') return checkout(request, env, (env.PUBLIC_ORIGIN || url.origin).replace(/\/$/, ''), cors)
    if (url.pathname === '/api/webhooks/bachs' && request.method === 'POST') return bachsWebhook(request, env)
    if (url.pathname === '/api/mcp-connection' && request.method === 'GET') return mcpConnection(request, env, cors)
    if (url.pathname === '/api/settings' && request.method === 'GET') return getSettings(request, env, cors)
    if (url.pathname === '/api/settings' && request.method === 'PUT') return saveSettings(request, env, cors)
    if (url.pathname === '/api/invoices' && request.method === 'GET') { const error = await adminOnly(request, env); if (error) return error; const page = await listInvoices(env, { limit: url.searchParams.get('limit') ?? undefined, offset: url.searchParams.get('offset') ?? undefined }); const headers = { ...cors, 'X-Total-Count': String(page.totalCount) }; return url.searchParams.get('format') === 'paged' ? json(page, 200, headers) : json(page.rows, 200, headers) }
    if (url.pathname === '/api/invoices' && request.method === 'POST') { const error = await adminOnly(request, env); return error || createInvoice(request, env) }
    if (url.pathname.match(/^\/api\/invoices\/[^/]+\/public-link$/) && request.method === 'POST') return publicLink(request, env, url.pathname.split('/')[3])
    if (url.pathname.match(/^\/api\/invoices\/[^/]+\/issue$/) && request.method === 'POST') { const error = await adminOnly(request, env); if (error) return error; const invoiceId = url.pathname.split('/')[3]; await env.DB.prepare("UPDATE invoices SET status = 'Issued', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'Draft'").bind(invoiceId).run(); return json({ ok: true }, 200, cors) }
    if (url.pathname.startsWith('/api/desk/site-approvals')) return handleSiteApprovals(request, env, url, cors, Boolean(await sessionFor(request, env)))
    if (url.pathname.startsWith('/api/desk/permission-registry')) return handlePermissionRegistry(request, env, url, cors, Boolean(await sessionFor(request, env)))
    if (url.pathname.startsWith('/api/scholarships/')) return handleScholarships(request, env, url, cors, Boolean(await sessionFor(request, env)))
    if (url.pathname === '/mcp' || url.pathname.startsWith('/api/executions/') || url.pathname.startsWith('/api/outcomes/') || url.pathname.startsWith('/api/agents') || url.pathname.startsWith('/api/doctrine') || url.pathname === '/api/desk/metrics' || url.pathname === '/api/desk/operator-live' || url.pathname === '/api/desk/assign-agent' || url.pathname === '/api/desk/captcha-unblock' || url.pathname === '/api/desk/agent-allocations' || url.pathname.startsWith('/api/desk/operators') || url.pathname === '/api/desk/delivery' || url.pathname.startsWith('/api/desk/delivery/') || url.pathname === '/api/desk/refunds' || url.pathname.startsWith('/api/desk/refunds/') || url.pathname === '/api/desk/admission-codes' || url.pathname.startsWith('/api/desk/admission-codes/') || url.pathname === '/api/approvals') return handleExecutions(request, env, url, cors, Boolean(await sessionFor(request, env)))
    if (url.pathname.startsWith('/api/')) { const error = await adminOnly(request, env); return error || json({ error: 'API route not found' }, 404, cors) }
    if (!env.ASSETS) return new Response('Static Assets binding is missing for this Worker environment.', { status: 503, headers: { 'Cache-Control': 'no-store' } })
    const assetResponse = await env.ASSETS.fetch(request)
    const browsingRef = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(url.searchParams.get('ref') || '')
      && (url.pathname === '/executions' || url.pathname === '/scholarships' || url.pathname.startsWith('/executions/'))
      ? url.searchParams.get('ref') : null
    const withAttributionCookie = (response) => {
      if (!browsingRef) return response
      const headers = new Headers(response.headers)
      headers.append('Set-Cookie', `dropimus_attribution=${encodeURIComponent(browsingRef)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${90 * 24 * 3600}`)
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
    }
    // OG/meta basics for known public routes only. App, Desk and
    // downloads hosts keep the shell untouched, and unknown paths are
    // never given a marketing canonical.
    const publicHost = !['app.dropimus.com', 'desk.dropimus.com', 'downloads.dropimus.com'].includes(url.hostname)
    if (request.method !== 'GET' || !(assetResponse.headers.get('content-type') || '').includes('text/html')) {
      return withAttributionCookie(assetResponse)
    }
    // Prerendered landing belongs only to the public root. App, Desk and
    // every other route get an empty root server-side, so refresh can
    // never flash landing before React mounts. No skeleton substitute.
    let html = await assetResponse.text()
    if (!publicHost || url.pathname !== '/') html = stripPrerenderedLanding(html)
    if (publicHost && routeMetaFor(url.pathname)) html = applyRouteMeta(html, url.pathname)
    const headers = new Headers(assetResponse.headers)
    headers.set('content-type', 'text/html; charset=utf-8')
    headers.delete('content-length')
    return withAttributionCookie(new Response(html, { status: assetResponse.status, headers }))
}
