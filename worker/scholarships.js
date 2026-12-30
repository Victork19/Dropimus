import { SCHOLARSHIP_COUNT, SCHOLARSHIP_DATA_GZIP_BASE64, SCHOLARSHIP_SNAPSHOT } from './scholarship-data.js'
import { resolveBachsConfig } from './bachs.js'

// Scholarship Full Access + Applications bundle MVP.
// Compact row schema:
// [id,title,institution,country,levels,fields,deadlineRaw,deadlineDate,
//  applicationState,funding,coverage,eligibility,dependencyType,
//  accountRequired,officialUrl,lastChecked,qualityFlags,
//  verificationStrength,completenessScore]
export const BUNDLE = Object.freeze({
  slug: 'scholarship-full-access-applications',
  priceMinor: 1490000,
  plannedPriceMinor: 1990000,
  currency: 'NGN',
  capacity: 10,
  accessDays: 90,
  partnerRateBps: 4000,
  windowEndsAt: '2027-01-05T22:59:59.000Z',
  snapshot: SCHOLARSHIP_SNAPSHOT,
  recordCount: SCHOLARSHIP_COUNT,
})
export const commissionFor = (amountMinor = BUNDLE.priceMinor) => Math.round(Number(amountMinor) * BUNDLE.partnerRateBps / 10000)
export const accessExpiry = (activatedAt) => new Date(new Date(activatedAt).getTime() + BUNDLE.accessDays * 86400000).toISOString()
export const isAccessActive = (entitlement, now = new Date()) => Boolean(entitlement && entitlement.status === 'active' && new Date(entitlement.expires_at).getTime() > now.getTime())

let recordsPromise
export async function scholarshipRecords() {
  if (!recordsPromise) {
    recordsPromise = (async () => {
      const binary = atob(SCHOLARSHIP_DATA_GZIP_BASE64)
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      const rows = JSON.parse(await new Response(stream).text())
      return rows.map(rowToRecord)
    })()
  }
  return recordsPromise
}
export function rowToRecord(row) {
  return {
    id: row[0], title: row[1], institution: row[2], country: row[3],
    levels: row[4] || [], fields: row[5] || [], deadlineRaw: row[6],
    deadlineDate: row[7], applicationState: row[8], funding: row[9],
    coverage: row[10] || [], eligibility: row[11], dependencyType: row[12],
    accountRequired: row[13], officialUrl: row[14], lastChecked: row[15],
    qualityFlags: row[16] || [], verificationStrength: row[17],
    completenessScore: row[18],
  }
}
const norm = (value) => String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
export function filterRecords(records, filters = {}) {
  const q = norm(filters.q).trim()
  const terms = q ? q.split(/\s+/).filter(Boolean) : []
  return records.filter((record) => {
    if (filters.level && !record.levels.includes(filters.level)) return false
    if (filters.field && !record.fields.includes(filters.field)) return false
    if (filters.country && norm(record.country) !== norm(filters.country)) return false
    if (filters.state && record.applicationState !== filters.state) return false
    if (filters.dependency && record.dependencyType !== filters.dependency) return false
    if (filters.funding && !record.coverage.includes(filters.funding)) return false
    if (terms.length) {
      const haystack = norm([record.title, record.institution, record.country, record.levels.join(' '), record.fields.join(' '), record.funding, record.eligibility, record.deadlineRaw].join(' '))
      if (!terms.every((term) => haystack.includes(term))) return false
    }
    return true
  }).sort((a, b) => {
    const ad = a.deadlineDate || '9999-12-31'; const bd = b.deadlineDate || '9999-12-31'
    return ad.localeCompare(bd) || b.completenessScore - a.completenessScore || a.title.localeCompare(b.title)
  })
}
export function facetsFor(records) {
  const count = (values) => [...values.reduce((map, value) => value ? map.set(value, (map.get(value) || 0) + 1) : map, new Map())]
    .map(([value, total]) => ({ value, count: total })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
  return {
    levels: count(records.flatMap((r) => r.levels)),
    fields: count(records.flatMap((r) => r.fields)),
    countries: count(records.map((r) => r.country)),
    states: count(records.map((r) => r.applicationState)),
    dependencies: count(records.map((r) => r.dependencyType)),
    funding: count(records.flatMap((r) => r.coverage)),
  }
}
const applicationReady = (record) => ['future_deadline_or_window_stated', 'recurring_cycle_no_exact_date', 'next_cycle_recurring'].includes(record.applicationState)
  && record.completenessScore >= 0.7
  && !record.qualityFlags.includes('historical_closed_evidence')
export function assessFeasibility(records, profile = {}) {
  const countries = Array.isArray(profile.countries) ? profile.countries.filter(Boolean) : []
  let matches = records.filter((record) => {
    if (profile.level && record.levels.length && !record.levels.includes(profile.level)) return false
    if (profile.field && record.fields.length && !record.fields.includes(profile.field)) return false
    if (countries.length && !countries.some((country) => norm(country) === norm(record.country))) return false
    return applicationReady(record)
  })
  matches = filterRecords(matches, {})
  const top = matches.slice(0, 10)
  return {
    feasible: top.length >= 10,
    applicationReadyCount: matches.length,
    topMatches: top.map(publicRecord),
    widening: top.length >= 10 ? [] : [
      countries.length ? 'Add more destination countries.' : 'Choose destination countries to narrow the ranking.',
      profile.field ? 'Allow adjacent fields of study.' : 'Add a field of study.',
      'Confirm documents ready and English test status for deadline feasibility.',
    ],
    terms: bundleTerms(),
  }
}
export function publicRecord(record) {
  return { ...record, stateLabel: stateLabel(record.applicationState), dependencyLabel: dependencyLabel(record) }
}
export function stateLabel(state) {
  return {
    future_deadline_or_window_stated: 'Future deadline or window stated',
    recurring_cycle_no_exact_date: 'Recurring cycle, exact date to confirm',
    next_cycle_recurring: 'Next cycle',
    deadline_unknown: 'Deadline to confirm on official page',
    deadline_text_other: 'Deadline text to confirm',
    historical_closed_evidence: 'Historical evidence, held for review',
  }[state] || state
}
export function dependencyLabel(record) {
  if (record.accountRequired === true) return 'Account or portal sign-in expected'
  if (record.accountRequired === false) return 'Public route stated'
  return 'Sign-in requirement to confirm'
}
export function bundleTerms() {
  return {
    headline: `Full access to ${BUNDLE.recordCount.toLocaleString('en-NG')} live, strict-classified, verified scholarship opportunities`,
    price: 'NGN 14,900 Christmas launch test price until 5 January 2027 or 10 places fill. Planned test price after launch NGN 19,900.',
    access: '90 days individual database access from activation, search, filters, saved routes and record detail. Completed application proof remains available after access expires.',
    applications: 'Up to 10 qualifying application workflows over 14 days from complete intake and documents. Public no-login applications are submitted with proof where permitted. Sign-in applications are prepared for you to submit yourself. Prepared is not submitted, and customer-submitted is never labelled agent proof.',
    scope: 'Each workflow includes eligibility and deadline recheck, requirements review, standard factual responses, one tailored statement draft where required, document checklist, one revision round, and submission or exact applicant steps.',
    exclusions: 'Application, exam, visa, translation, credential evaluation and university fees are not included. No CAPTCHA bypass, fabricated achievements, recommendation procurement, or prohibited third-party representation.',
    refund: 'Feasibility is checked before payment. If fewer than 10 qualifying workflows can be found after agreed widening, do not pay, or choose reduced scope with proportional refund or full refund before application work. One material hard error is corrected or replaced. If the promised scope cannot be fulfilled, refund for unfulfilled work is available.',
    noGuarantee: 'No guaranteed admission, scholarship award, visa or funding. Eligibility and availability depend on official programme requirements and cycle conditions.',
    licence: 'Personal use only. No raw database export, resale, public posting, login sharing, scraping, or republishing as a competing list.',
  }
}

const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extra } })
const clean = (value, max = 300) => String(value || '').trim().slice(0, max)
const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean(value, 200).toLowerCase())
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
export async function ensureScholarshipTables(env) {
  if (!env.DB) return false
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_feasibility (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
      profile_json TEXT NOT NULL, feasible INTEGER NOT NULL, ready_count INTEGER NOT NULL,
      partner_code TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_partner_codes (
      code TEXT PRIMARY KEY, partner_name TEXT NOT NULL, partner_email TEXT,
      rate_bps INTEGER NOT NULL DEFAULT 4000, active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_orders (
      id TEXT PRIMARY KEY, feasibility_id TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL,
      amount_minor INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'NGN',
      status TEXT NOT NULL DEFAULT 'awaiting_payment', account_id TEXT, environment TEXT, payment_reference TEXT UNIQUE,
      provider_reference TEXT, checkout_url TEXT, partner_code TEXT,
      commission_minor INTEGER NOT NULL DEFAULT 0, commission_status TEXT NOT NULL DEFAULT 'not_earned',
      commission_due_at TEXT, paid_at TEXT, refunded_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reservation_expires_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_entitlements (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, account_id TEXT, email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', activated_at TEXT NOT NULL, expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_saved_routes (
      account_id TEXT NOT NULL, scholarship_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (account_id, scholarship_id))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_corrections (
      id TEXT PRIMARY KEY, account_id TEXT, email TEXT, scholarship_id TEXT NOT NULL,
      issue TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_scholarship_entitlements_email ON scholarship_entitlements(email, status, expires_at)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_scholarship_orders_status ON scholarship_orders(status, reservation_expires_at)'),
  ])
  return true
}
async function buyerFromRequest(request, env) {
  if (!env.DB) return null
  const match = (request.headers.get('cookie') || '').match(/(?:^|;\s*)dropimus_buyer=([^;]+)/)
  if (!match) return null
  return env.DB.prepare(`SELECT a.* FROM buyer_sessions s JOIN buyer_accounts a ON a.id = s.account_id
    WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?`)
    .bind(await sha256Hex(decodeURIComponent(match[1])), new Date().toISOString()).first().catch(() => null)
}
async function entitlementFor(env, account) {
  if (!env.DB || !account) return null
  await ensureScholarshipTables(env)
  await env.DB.prepare('UPDATE scholarship_entitlements SET account_id = ?, updated_at = CURRENT_TIMESTAMP WHERE account_id IS NULL AND lower(email) = ?')
    .bind(account.id, String(account.email).toLowerCase()).run().catch(() => {})
  return env.DB.prepare(`SELECT * FROM scholarship_entitlements
    WHERE (account_id = ? OR lower(email) = ?) AND status = 'active' AND expires_at > ?
    ORDER BY expires_at DESC LIMIT 1`)
    .bind(account.id, String(account.email).toLowerCase(), new Date().toISOString()).first().catch(() => null)
}
async function readBody(request) {
  try { return await request.json() } catch { return {} }
}
async function partnerForCode(env, code) {
  const cleanCode = clean(code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  if (!cleanCode || !env.DB) return null
  await ensureScholarshipTables(env)
  return env.DB.prepare('SELECT * FROM scholarship_partner_codes WHERE code = ? AND active = 1').bind(cleanCode).first().catch(() => null)
}
async function capacity(env) {
  if (!env.DB) return { capacity: BUNDLE.capacity, used: 0, remaining: BUNDLE.capacity }
  await ensureScholarshipTables(env)
  const row = await env.DB.prepare(`SELECT COUNT(*) AS count FROM scholarship_orders
    WHERE status = 'paid' OR (status = 'awaiting_payment' AND reservation_expires_at > ?)`)
    .bind(new Date().toISOString()).first().catch(() => ({ count: 0 }))
  const used = Number(row?.count || 0)
  return { capacity: BUNDLE.capacity, used, remaining: Math.max(0, BUNDLE.capacity - used) }
}

export async function handleScholarships(request, env, url, cors, isAdmin = false) {
  const path = url.pathname
  if (request.method === 'POST' && (request.headers.get('cookie') || '').includes('dropimus_buyer=')) {
    const origin = request.headers.get('Origin') || ''
    const allowed = new Set(['https://dropimus.com','https://www.dropimus.com','https://app.dropimus.com', url.origin])
    if (!allowed.has(origin) || request.headers.get('x-dropimus-buyer') !== '1') return json({ ok: false, error: 'Request origin could not be verified.' }, 403, cors)
  }
  const records = await scholarshipRecords()
  if (path === '/api/scholarships/offer' && request.method === 'GET') {
    return json({ ok: true, bundle: BUNDLE, terms: bundleTerms(), capacity: await capacity(env), facets: facetsFor(records) }, 200, cors)
  }
  if (path === '/api/scholarships/demo' && request.method === 'GET') {
    const demo = filterRecords(records.filter(applicationReady), Object.fromEntries(url.searchParams)).slice(0, 12)
    return json({ ok: true, demo: true, total: demo.length, records: demo.map(publicRecord), note: 'Demo sample only. Full search opens with bundle access.' }, 200, cors)
  }
  if (path === '/api/scholarships/feasibility' && request.method === 'POST') {
    const body = await readBody(request)
    const email = clean(body.email, 200).toLowerCase(); const name = clean(body.name, 120)
    if (!emailOk(email) || !name) return json({ ok: false, error: 'Name and a valid email are required for the feasibility screen.' }, 400, cors)
    const profile = {
      level: clean(body.level, 40), field: clean(body.field, 60),
      countries: Array.isArray(body.countries) ? body.countries.map((v) => clean(v, 80)).filter(Boolean).slice(0, 12) : [],
      documentsReady: Boolean(body.documentsReady), englishTest: clean(body.englishTest, 80),
      citizenship: clean(body.citizenship, 80), constraints: clean(body.constraints, 500),
    }
    const assessment = assessFeasibility(records, profile)
    const partner = await partnerForCode(env, body.partnerCode)
    let feasibilityId = null
    if (env.DB) {
      await ensureScholarshipTables(env)
      feasibilityId = crypto.randomUUID()
      await env.DB.prepare(`INSERT INTO scholarship_feasibility
        (id,email,name,profile_json,feasible,ready_count,partner_code,expires_at) VALUES (?,?,?,?,?,?,?,?)`)
        .bind(feasibilityId, email, name, JSON.stringify(profile), assessment.feasible ? 1 : 0,
          assessment.applicationReadyCount, partner?.code || null,
          new Date(Date.now() + 7 * 86400000).toISOString()).run()
    }
    return json({ ok: true, feasibilityId, ...assessment, capacity: await capacity(env),
      partner: partner ? { code: partner.code, commissionRateBps: Number(partner.rate_bps) } : null }, 200, cors)
  }
  if (path === '/api/scholarships/checkout' && request.method === 'POST') {
    const body = await readBody(request)
    const account = await buyerFromRequest(request, env)
    if (!account) return json({ ok: false, error: 'Log in at app.dropimus.com first, then return to Scholarships to pay. No payment was taken.', code: 'login_required' }, 401, cors)
    if (!env.DB) return json({ ok: false, error: 'Database is not configured. Nothing was charged.' }, 503, cors)
    await ensureScholarshipTables(env)
    const feasibility = await env.DB.prepare('SELECT * FROM scholarship_feasibility WHERE id = ? AND feasible = 1 AND expires_at > ?')
      .bind(clean(body.feasibilityId, 80), new Date().toISOString()).first().catch(() => null)
    if (feasibility && String(feasibility.email).toLowerCase() !== String(account.email).toLowerCase()) return json({ ok: false, error: 'Feasibility email must match your signed-in Dropimus account. Run the screen again with that email. No payment was taken.' }, 400, cors)
    if (!feasibility) return json({ ok: false, error: 'Complete a feasible screen first. No payment was taken.' }, 400, cors)
    if (new Date() > new Date(BUNDLE.windowEndsAt)) return json({ ok: false, error: 'The Christmas launch window has closed. No payment was taken.' }, 400, cors)
    const cap = await capacity(env)
    const existing = await env.DB.prepare(`SELECT * FROM scholarship_orders WHERE feasibility_id = ?
      AND (status = 'paid' OR (status = 'awaiting_payment' AND reservation_expires_at > ?)) ORDER BY created_at DESC LIMIT 1`)
      .bind(feasibility.id, new Date().toISOString()).first().catch(() => null)
    if (existing?.status === 'paid') return json({ ok: true, alreadyPaid: true, orderId: existing.id, next: 'Log in at app.dropimus.com and open Scholarships.' }, 200, cors)
    if (!existing && cap.remaining <= 0) return json({ ok: false, error: 'All 10 Christmas bundle places are reserved or paid. No payment was taken.' }, 409, cors)
    const bachs = resolveBachsConfig(env)
    if (!bachs.ok) return json({ ok: false, error: `${bachs.error} Nothing was charged.`, code: bachs.code }, bachs.status, cors)
    const partner = feasibility.partner_code ? await partnerForCode(env, feasibility.partner_code) : null
    const orderId = existing?.id || crypto.randomUUID()
    const reference = existing?.payment_reference || `drp_sch_${crypto.randomUUID().replaceAll('-', '')}`
    const commission = partner ? Math.round(BUNDLE.priceMinor * Number(partner.rate_bps || 4000) / 10000) : 0
    if (!existing) {
      await env.DB.prepare(`INSERT INTO scholarship_orders
        (id,feasibility_id,email,name,amount_minor,currency,status,account_id,environment,payment_reference,partner_code,commission_minor,commission_status,reservation_expires_at)
        VALUES (?,?,?,?,?,?,'awaiting_payment',?,?,?,?,?,?,?)`)
        .bind(orderId, feasibility.id, feasibility.email, feasibility.name, BUNDLE.priceMinor, BUNDLE.currency,
          account.id, bachs.environment, reference, partner?.code || null, commission, partner ? 'pending_payment' : 'not_earned',
          new Date(Date.now() + 30 * 60000).toISOString()).run()
    } else if (existing.checkout_url) {
      return json({ ok: true, orderId, checkout_url: existing.checkout_url, reusedPendingSession: true }, 200, cors)
    }
    let response
    try {
      response = await fetch(bachs.checkoutSessionsUrl, {
        method: 'POST', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${bachs.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pricing: { currency: BUNDLE.currency, amount: (BUNDLE.priceMinor / 100).toFixed(2) },
          customer: { email: feasibility.email, name: feasibility.name }, reference,
          metadata: { scholarship_order_id: orderId, feasibility_id: feasibility.id, partner_code: partner?.code || '' },
          success_url: 'https://app.dropimus.com/scholarships?payment=return',
          cancel_url: 'https://dropimus.com/scholarships?payment=cancelled',
        }),
      })
    } catch {
      return json({ ok: false, error: 'Bachs checkout could not be reached. Nothing was charged.' }, 502, cors)
    }
    const result = await response.json().catch(() => ({}))
    const payload = result?.data && typeof result.data === 'object' ? result.data : result
    const checkoutUrl = payload.checkout_url || payload.checkoutUrl || payload.url
    const checkoutId = payload.checkout_id || payload.checkoutId || payload.id
    if (!response.ok || !checkoutUrl) return json({ ok: false, error: `Bachs refused checkout (HTTP ${response.status}). Nothing was charged.` }, 502, cors)
    await env.DB.prepare('UPDATE scholarship_orders SET provider_reference = ?, checkout_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(checkoutId || null, checkoutUrl, orderId).run()
    return json({ ok: true, orderId, checkout_url: checkoutUrl }, 200, cors)
  }
  if (path === '/api/scholarships/partner-codes' && request.method === 'POST') {
    if (!isAdmin) return json({ ok: false, error: 'Unauthorized' }, 401, cors)
    const body = await readBody(request)
    const code = clean(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
    if (!code || !clean(body.partnerName, 120)) return json({ ok: false, error: 'Code and partner name are required.' }, 400, cors)
    await ensureScholarshipTables(env)
    await env.DB.prepare(`INSERT INTO scholarship_partner_codes (code,partner_name,partner_email,rate_bps,active)
      VALUES (?,?,?,?,1) ON CONFLICT(code) DO UPDATE SET partner_name=excluded.partner_name,
      partner_email=excluded.partner_email, rate_bps=excluded.rate_bps, active=1`)
      .bind(code, clean(body.partnerName, 120), clean(body.partnerEmail, 200) || null, 4000).run()
    return json({ ok: true, code, rateBps: 4000, commissionMinor: commissionFor() }, 200, cors)
  }

  const account = await buyerFromRequest(request, env)
  const entitlement = await entitlementFor(env, account)
  if (path === '/api/scholarships/me' && request.method === 'GET') {
    return json({ ok: true, account: account ? { email: account.email, name: account.name } : null,
      entitlement: entitlement ? { status: entitlement.status, activatedAt: entitlement.activated_at, expiresAt: entitlement.expires_at } : null,
      bundle: BUNDLE, terms: bundleTerms(), capacity: await capacity(env) }, 200, cors)
  }
  if (!account) return json({ ok: false, error: 'Log in to Dropimus to open scholarship access.' }, 401, cors)
  if (!entitlement) return json({ ok: false, error: 'No active scholarship bundle access on this account.', code: 'no_entitlement' }, 403, cors)
  if (path === '/api/scholarships/search' && request.method === 'GET') {
    const filters = Object.fromEntries(url.searchParams)
    const all = filterRecords(records, filters)
    const page = Math.max(1, Number(filters.page) || 1); const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize) || 24))
    const saved = await savedIds(env, account.id)
    return json({ ok: true, total: all.length, page, pageSize, facets: facetsFor(records),
      records: all.slice((page - 1) * pageSize, page * pageSize).map((r) => ({ ...publicRecord(r), saved: saved.has(r.id) })) }, 200, cors)
  }
  const detail = path.match(/^\/api\/scholarships\/records\/([^/]+)$/)
  if (detail && request.method === 'GET') {
    const record = records.find((r) => r.id === decodeURIComponent(detail[1]))
    if (!record) return json({ ok: false, error: 'Scholarship record not found.' }, 404, cors)
    const saved = await savedIds(env, account.id)
    return json({ ok: true, record: { ...publicRecord(record), saved: saved.has(record.id) } }, 200, cors)
  }
  if (path === '/api/scholarships/saved' && request.method === 'GET') {
    const saved = await savedIds(env, account.id)
    return json({ ok: true, records: records.filter((r) => saved.has(r.id)).map((r) => ({ ...publicRecord(r), saved: true })) }, 200, cors)
  }
  if (path === '/api/scholarships/saved' && request.method === 'POST') {
    const body = await readBody(request); const id = clean(body.scholarshipId, 80)
    if (!records.some((r) => r.id === id)) return json({ ok: false, error: 'Scholarship record not found.' }, 404, cors)
    await ensureScholarshipTables(env)
    if (body.saved === false) {
      await env.DB.prepare('DELETE FROM scholarship_saved_routes WHERE account_id = ? AND scholarship_id = ?').bind(account.id, id).run()
      return json({ ok: true, saved: false }, 200, cors)
    }
    const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM scholarship_saved_routes WHERE account_id = ?').bind(account.id).first()
    if (Number(count?.count || 0) >= 100) return json({ ok: false, error: 'Saved routes cap is 100.' }, 400, cors)
    await env.DB.prepare('INSERT OR IGNORE INTO scholarship_saved_routes (account_id,scholarship_id) VALUES (?,?)').bind(account.id, id).run()
    return json({ ok: true, saved: true }, 200, cors)
  }
  if (path === '/api/scholarships/corrections' && request.method === 'POST') {
    const body = await readBody(request); const id = clean(body.scholarshipId, 80); const issue = clean(body.issue, 1000)
    if (!records.some((r) => r.id === id) || issue.length < 8) return json({ ok: false, error: 'Choose a record and describe the correction.' }, 400, cors)
    await ensureScholarshipTables(env)
    const correctionId = crypto.randomUUID()
    await env.DB.prepare('INSERT INTO scholarship_corrections (id,account_id,email,scholarship_id,issue) VALUES (?,?,?,?,?)')
      .bind(correctionId, account.id, account.email, id, issue).run()
    return json({ ok: true, correctionId, status: 'open' }, 200, cors)
  }
  return json({ ok: false, error: 'Scholarship route not found.' }, 404, cors)
}
async function savedIds(env, accountId) {
  if (!env.DB) return new Set()
  await ensureScholarshipTables(env)
  const rows = await env.DB.prepare('SELECT scholarship_id FROM scholarship_saved_routes WHERE account_id = ?').bind(accountId).all().catch(() => ({ results: [] }))
  return new Set((rows.results || []).map((row) => row.scholarship_id))
}
export async function scholarshipPaymentEvent(env, body, event) {
  if (!env.DB) return { matched: false, applied: false }
  await ensureScholarshipTables(env)
  const metadata = event?.metadata || body?.metadata || {}
  const orderId = metadata.scholarship_order_id || ''
  const reference = event?.reference || ''
  const checkoutId = event?.checkout_id || event?.id || ''
  const order = await env.DB.prepare('SELECT * FROM scholarship_orders WHERE id = ? OR payment_reference = ? OR provider_reference = ?')
    .bind(orderId, reference, checkoutId).first().catch(() => null)
  if (!order) return { matched: false, applied: false }
  const success = (body.type === 'collection.succeeded' && ['SUCCEEDED', 'ACCEPTED', 'OVERPAID'].includes(event.status))
    || (body.type === 'checkout.completed' && event.payment_status === 'paid')
  if (success) {
    if (Math.round(Number(event.amount) * 100) < Number(order.amount_minor) || event.currency !== order.currency) {
      return { matched: true, applied: false, reason: 'amount_or_currency_mismatch' }
    }
    const now = new Date().toISOString()
    const moved = await env.DB.prepare(`UPDATE scholarship_orders SET status='paid', paid_at=COALESCE(paid_at,?),
      commission_status=CASE WHEN partner_code IS NULL THEN 'not_earned' ELSE 'pending_delivery_refund_window' END,
      commission_due_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status!='paid'`)
      .bind(now, new Date(Date.now() + 28 * 86400000).toISOString(), order.id).run()
    const account = order.account_id ? { id: order.account_id } : await env.DB.prepare('SELECT id FROM buyer_accounts WHERE lower(email) = ?').bind(order.email.toLowerCase()).first().catch(() => null)
    await env.DB.prepare(`INSERT INTO scholarship_entitlements
      (id,order_id,account_id,email,status,activated_at,expires_at) VALUES (?,?,?,?, 'active',?,?)
      ON CONFLICT(order_id) DO UPDATE SET account_id=COALESCE(scholarship_entitlements.account_id,excluded.account_id),
      status='active', updated_at=CURRENT_TIMESTAMP`)
      .bind(crypto.randomUUID(), order.id, account?.id || null, order.email, now, accessExpiry(now)).run()
    return { matched: true, applied: true, changed: Boolean(moved?.meta?.changes) }
  }
  if (['collection.refunded', 'refund.succeeded', 'collection.refund_succeeded'].includes(body.type) || event.status === 'REFUNDED') {
    await env.DB.batch([
      env.DB.prepare("UPDATE scholarship_orders SET status='refunded', refunded_at=CURRENT_TIMESTAMP, commission_status='clawed_back', updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id),
      env.DB.prepare("UPDATE scholarship_entitlements SET status='revoked', updated_at=CURRENT_TIMESTAMP WHERE order_id=?").bind(order.id),
    ])
    return { matched: true, applied: true, refunded: true }
  }
  if (body.type === 'collection.failed') {
    await env.DB.prepare("UPDATE scholarship_orders SET status='payment_failed', updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='awaiting_payment'").bind(order.id).run()
    return { matched: true, applied: true }
  }
  return { matched: true, applied: false }
}
