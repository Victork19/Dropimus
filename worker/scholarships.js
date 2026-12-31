import { SCHOLARSHIP_COUNT, SCHOLARSHIP_DATA_GZIP_BASE64, SCHOLARSHIP_SNAPSHOT } from './scholarship-data.js'
import { cachedRead, shouldRunThrottled, ensureReadIndexes, chargeReadBudget, lastBudgetLevel, isD1Emergency } from './d1-reads.js'
import { resolveBachsConfig } from './bachs.js'
import { scopeSnapshot, validateInputPack, SCHOLARSHIP_BUNDLE_CONTRACT } from './pricing.js'
import { priceForCountry, pricingContext } from './currency.js'
import { sendTransactionalEmail } from './executions.js'

// Scholarship Full Access + Preparation Workflows bundle MVP.
// Compact row schema:
// [id,title,institution,country,levels,fields,deadlineRaw,deadlineDate,
//  applicationState,funding,coverage,eligibility,dependencyType,
//  accountRequired,officialUrl,lastChecked,qualityFlags,
//  verificationStrength,completenessScore,fundingTier,verification,strictCore]
// Database = all non-closed deduplicated routes, labelled by tier and
// verification. Strict clean core (strictCore) is the only set used for
// feasibility top-10 and demo; conditional/partial/signalled rows are
// searchable in the paid database but never labelled strict.
// The bundle is a Scholarship Pursuit execution scope, not a separate
// product (Victor, 30 Dec 2026). Purchase creates a linked execution
// order; entitlement, saved routes, top-10 workflows, decisions and
// proof live in the Dropimus dashboard on that order.
export const BUNDLE = Object.freeze({
  slug: 'scholarship-full-access-applications',
  executionSlug: 'scholarship-operator',
  executionName: 'Scholarship Pursuit',
  scopeId: 'scholarship-full-access-applications',
  scopeName: 'Scholarship Pursuit: Full Access + Preparation Workflows',
  priceMinor: 1490000,
  usdPriceMinor: 1200,
  plannedPriceMinor: 1990000,
  plannedUsdPriceMinor: 1600,
  currency: 'NGN',
  capacity: 10,
  accessDays: 90,
  partnerRateBps: 4000,
  windowEndsAt: '2027-01-05T22:59:59.000Z',
  snapshot: SCHOLARSHIP_SNAPSHOT,
  // Buyer count excludes past exact deadlines (31 at snapshot). The
  // offer API recomputes recordCount and dataMetrics live from the
  // shipped data, so the claim equals the data as deadlines pass.
  recordCount: 1434,
  shippedRecordCount: SCHOLARSHIP_COUNT,
  floors: SCHOLARSHIP_BUNDLE_CONTRACT.floors,
  caps: SCHOLARSHIP_BUNDLE_CONTRACT.caps,
  refundStageWeights: SCHOLARSHIP_BUNDLE_CONTRACT.refundStageWeights,
  workflowName: SCHOLARSHIP_BUNDLE_CONTRACT.workflowName,
})
export const DATABASE_ACCESS = Object.freeze({
  slug: 'scholarship-database-access',
  productId: 'database',
  name: 'Database only',
  priceMinor: 490000,
  usdPriceMinor: 400,
  currency: 'NGN',
  accessDays: 90,
  partnerRateBps: 4000,
  windowEndsAt: BUNDLE.windowEndsAt,
  savedRoutesCap: 100,
  recordCount: 15204,
  verifiedCount: 6004,
  strictCoreCount: 1434,
  upgradePriceMinor: BUNDLE.priceMinor - 490000,
  upgradeUsdPriceMinor: BUNDLE.usdPriceMinor - 400,
})
export const commissionFor = (amountMinor = BUNDLE.priceMinor) => Math.round(Number(amountMinor) * BUNDLE.partnerRateBps / 10000)
// Currency by country, same rule as every other execution: Nigeria
// ₦4,900 / 14,900 / 10,000 upgrade, elsewhere USD 4 / 12 / 8
// charged through Bachs with indicative local display.
export const SCHOLARSHIP_PRICES = Object.freeze({
  database: Object.freeze({ ngnMinor: DATABASE_ACCESS.priceMinor, usdMinor: DATABASE_ACCESS.usdPriceMinor }),
  bundle: Object.freeze({ ngnMinor: BUNDLE.priceMinor, usdMinor: BUNDLE.usdPriceMinor }),
  upgrade: Object.freeze({ ngnMinor: DATABASE_ACCESS.upgradePriceMinor, usdMinor: DATABASE_ACCESS.upgradeUsdPriceMinor }),
})
export function scholarshipPrice(product, country) {
  return priceForCountry(country, SCHOLARSHIP_PRICES[product] || SCHOLARSHIP_PRICES.bundle)
}
export function scholarshipPricing(request) {
  const ctx = pricingContext(request)
  return { ...ctx, database: scholarshipPrice('database', ctx.country),
    bundle: scholarshipPrice('bundle', ctx.country), upgrade: scholarshipPrice('upgrade', ctx.country) }
}
export function publicDatabase(recordCount = DATABASE_ACCESS.recordCount, country = 'NG') {
  const price = scholarshipPrice('database', country); const upgrade = scholarshipPrice('upgrade', country)
  return {
    slug: DATABASE_ACCESS.slug, productId: DATABASE_ACCESS.productId, name: DATABASE_ACCESS.name,
    priceMinor: price.amountMinor, currency: price.currency, display: price.display, chargeDisplay: price.chargeDisplay,
    displayCurrency: price.displayCurrency, indicative: price.indicative, country: price.country,
    ngnPriceMinor: DATABASE_ACCESS.priceMinor, usdPriceMinor: DATABASE_ACCESS.usdPriceMinor,
    accessDays: DATABASE_ACCESS.accessDays, windowEndsAt: DATABASE_ACCESS.windowEndsAt,
    recordCount, savedRoutesCap: DATABASE_ACCESS.savedRoutesCap,
    upgradePriceMinor: upgrade.amountMinor, upgradeDisplay: upgrade.display, upgradeChargeDisplay: upgrade.chargeDisplay,
    preparationWorkflows: 0, feasibilityRequired: false,
    verifiedCount: DATABASE_ACCESS.verifiedCount, strictCoreCount: DATABASE_ACCESS.strictCoreCount,
  }
}
export function databaseTerms(metrics = null, country = 'NG') {
  const price = scholarshipPrice('database', country); const upgrade = scholarshipPrice('upgrade', country)
  const buyerCount = metrics?.totalRoutes ?? DATABASE_ACCESS.recordCount
  return {
    headline: `Database only: watermarked CSV of ${buyerCount.toLocaleString('en-NG')} scholarship routes, labelled by funding tier and verification`,
    price: `${price.chargeDisplay} Christmas price until 5 January 2027.${price.indicative ? ` Shown as ${price.display} indicative; checkout charges ${price.chargeDisplay} USD.` : ''}`,
    access: 'Enter your email, pay at checkout, and one email sends your personal watermarked CSV signed direct-download link for 90 days. No account code before checkout. Labels separate verified, strict core, broader, partial, conditional and unverified routes. Database only does not include dashboard search.',
    preparation: `No preparation workflows, application drafting or submission are included. Upgrade to Full Access + Preparation Workflows for ${upgrade.chargeDisplay} more during the Christmas window, after a feasible screen.`,
    refund: 'Full refund if paid access cannot be activated, or if a material access error is not corrected within 48 hours of notice. Change-of-mind refunds are not offered after database access has been used. Partner commission is clawed back on refund.',
    licence: 'Personal use only. No resale, public posting, login sharing or republishing as a competing list. Every CSV row carries a personal watermark tied to your buyer email and order.',
    noGuarantee: 'No guaranteed admission, scholarship award, visa or funding. Confirm eligibility and deadlines on the official page.',
  }
}
// Public payloads are allowlisted. Planned pricing, partner economics,
// refund weights and other operator internals never leave the server.
export function publicBundle(recordCount = BUNDLE.recordCount, country = 'NG') {
  const price = scholarshipPrice('bundle', country)
  return {
    slug: BUNDLE.slug, executionSlug: BUNDLE.executionSlug,
    executionName: BUNDLE.executionName, scopeId: BUNDLE.scopeId,
    scopeName: BUNDLE.scopeName, priceMinor: price.amountMinor,
    currency: price.currency, display: price.display, chargeDisplay: price.chargeDisplay,
    displayCurrency: price.displayCurrency, indicative: price.indicative, country: price.country,
    ngnPriceMinor: BUNDLE.priceMinor, usdPriceMinor: BUNDLE.usdPriceMinor, capacity: BUNDLE.capacity,
    accessDays: BUNDLE.accessDays, windowEndsAt: BUNDLE.windowEndsAt,
    snapshot: BUNDLE.snapshot, recordCount,
    floors: { ...BUNDLE.floors }, caps: { ...BUNDLE.caps },
    workflowName: BUNDLE.workflowName,
  }
}
// Fulfilment minutes are tracked per paid bundle order so the 10-workflow
// scope is costed from evidence, not memory. Stages are fixed; total is
// always recomputed server-side, never trusted from the client.
export const FULFILMENT_STAGES = Object.freeze(['intake', 'matching', 'recheck', 'application', 'essay', 'submission', 'revision', 'support'])
export function fulfilmentTotal(minutes = {}) {
  return FULFILMENT_STAGES.reduce((sum, stage) => sum + (Number(minutes[stage]) || 0), 0)
}
export function cleanFulfilmentMinutes(body = {}) {
  const minutes = {}
  for (const stage of FULFILMENT_STAGES) {
    const value = body[stage] ?? body[`${stage}Minutes`] ?? body[`${stage}_minutes`]
    if (value === undefined || value === null || value === '') { minutes[stage] = 0; continue }
    const number = Number(value)
    if (!Number.isInteger(number) || number < 0 || number > 100000) return null
    minutes[stage] = number
  }
  return { ...minutes, total: fulfilmentTotal(minutes) }
}
// Deadline alerts are in-product only: saved routes with an exact
// deadline inside the window. No email alert is promised or sent.
export function deadlineAlerts(records, savedIds, now = new Date(), windowDays = 30) {
  const start = now.getTime(); const end = start + windowDays * 86400000
  return records.filter((r) => savedIds.has(r.id) && r.deadlineDate)
    .map((r) => ({ record: r, at: new Date(`${r.deadlineDate}T23:59:59.000Z`).getTime() }))
    .filter(({ at }) => at >= start && at <= end)
    .sort((a, b) => a.at - b.at)
    .map(({ record, at }) => ({ ...publicRecord(record), saved: true, daysLeft: Math.ceil((at - start) / 86400000) }))
}
export const personalWatermark = (email) => `Dropimus personal access · ${String(email || '').toLowerCase()} · not for resale or republication`
const csvCell = (value) => { const text = String(value ?? ''); return /[",\n\r]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text }
export function scholarshipCsv(records, { email = '', orderId = '', snapshot = SCHOLARSHIP_SNAPSHOT } = {}) {
  const watermark = personalWatermark(email)
  const header = ['id','title','institution','country','levels','fields','deadline','deadline_date','deadline_label','funding_tier','funding_tier_label','verification','verification_label','strict_core','eligibility_gate','funding','coverage','eligibility','dependency','official_url','last_checked','snapshot','buyer_email','order_id','watermark','licence']
  const lines = [header.join(',')]
  for (const r of records) {
    lines.push([r.id,r.title,r.institution,r.country,(r.levels||[]).join('; '),(r.fields||[]).join('; '),r.deadlineRaw||'',r.deadlineDate||'',r.deadlineDate?'Exact deadline':stateLabel(r.applicationState),r.fundingTier,fundingTierLabel(r.fundingTier),r.verification,verificationLabel(r.verification),r.strictCore?'yes':'no',r.eligibilityGate||'',r.funding||'',(r.coverage||[]).join('; '),r.eligibility||'',dependencyLabel(r),r.officialUrl||'',r.lastChecked||'',snapshot,String(email||'').toLowerCase(),orderId,`${watermark} · order ${orderId}`,'Personal use only. No resale, republication, login sharing or competing list.'].map(csvCell).join(','))
  }
  lines.push(`# Dropimus watermarked CSV · buyer ${String(email||'').toLowerCase()} · order ${orderId} · ${records.length} routes · personal use only, no resale or republication`)
  return lines.join('\n') + '\n'
}
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const unb64url = (text) => Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')), (c) => c.charCodeAt(0))
async function downloadSignature(env, payload) {
  const secret = env?.SESSION_SECRET || env?.BACHS_WEBHOOK_SECRET
  if (!secret) return null
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))
}
export async function signedDownloadToken(env, { accountId, email, orderId, productId, expiresAt }) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ accountId, email, orderId, productId, exp: expiresAt })))
  const signature = await downloadSignature(env, payload)
  return signature ? `${payload}.${signature}` : null
}
export async function verifyDownloadToken(env, token, now = Date.now()) {
  const [payload, signature] = String(token || '').split('.')
  if (!payload || !signature) return null
  const expected = await downloadSignature(env, payload)
  if (!expected || expected.length !== signature.length) return null
  let diff = 0; for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i)
  if (diff !== 0) return null
  try { const data = JSON.parse(new TextDecoder().decode(unb64url(payload))); return data.exp > now ? data : null } catch { return null }
}
export const accessExpiry = (activatedAt) => new Date(new Date(activatedAt).getTime() + BUNDLE.accessDays * 86400000).toISOString()
export const isAccessActive = (entitlement, now = new Date()) => Boolean(entitlement && entitlement.status === 'active' && new Date(entitlement.expires_at).getTime() > now.getTime())

// Email download must bypass every PWA host: Android captured
// app.dropimus.com into the dashboard PWA, then dropimus.com into
// the installed landing PWA, which rendered the SPA 404 instead of
// downloading (Victor, 31 Dec 2026). www.dropimus.com is an existing
// Worker custom domain outside every installed PWA scope (the
// downloads subdomain is declared in wrangler but git deploys do not
// provision new custom domains, verified live 31 Dec 2026),
// serving the same signed endpoint as a direct attachment, no auth.
export const csvDownloadUrl = (token) => `https://www.dropimus.com/api/scholarships/download.csv?token=${encodeURIComponent(token)}`
export const databaseCsvDedupeKey = (orderId) => `database-csv-complete-page:${orderId}`
let recordsPromise
export async function scholarshipRecords() {
  if (!recordsPromise) {
    recordsPromise = (async () => {
      const binary = atob(SCHOLARSHIP_DATA_GZIP_BASE64)
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      const rows = JSON.parse(await new Response(stream).text())
      const records = rows.map(rowToRecord)
      // Static edge dataset: search never touches D1. Inverted indexes
      // keep filtered queries off a full scan; only free-text-only
      // queries scan precomputed haystacks in memory (0 D1 rows).
      const index = { byId: new Map(), level: new Map(), field: new Map(), country: new Map(), state: new Map(), dependency: new Map(), funding: new Map(), tier: new Map(), verification: new Map(), strict: [], verified: [] }
      const push = (map, key, record) => { if (!key) return; const list = map.get(key); if (list) list.push(record); else map.set(key, [record]) }
      for (const record of records) {
        record.searchText = norm([record.title, record.institution, record.country, record.levels.join(' '), record.fields.join(' '), record.funding, record.fundingTier, record.verification, record.eligibility, record.deadlineRaw].join(' '))
        index.byId.set(record.id, record)
        record.levels.forEach((v) => push(index.level, v, record)); record.fields.forEach((v) => push(index.field, v, record))
        push(index.country, norm(record.country), record); push(index.state, record.applicationState, record)
        push(index.dependency, record.dependencyType, record); record.coverage.forEach((v) => push(index.funding, v, record))
        push(index.tier, record.fundingTier, record); push(index.verification, record.verification, record)
        if (record.strictCore) index.strict.push(record)
        if (record.verification === 'verified') index.verified.push(record)
      }
      records.index = index
      return records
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
    completenessScore: row[18], fundingTier: row[19] || 'unknown_unclassified',
    verification: row[20] || 'unverified', eligibilityGate: typeof row[21] === 'string' ? row[21] : null, strictCore: row[21] === true || row[22] === true,
  }
}
export const fundingTierLabel = (tier) => ({ strict_fully_funded: 'Strict fully funded', broader: 'Broader funding', unknown_unclassified: 'Funding unclassified', conditional_unverified: 'Conditional, unverified', partial_unverified: 'Partial, unverified', strict_signalled_unverified: 'Strict signalled, unverified', government_foundation: 'Government or foundation' }[tier] || tier)
export const verificationLabel = (v) => ({ verified: 'Verified', unverified: 'Unverified', unverified_signal_only: 'Signal only, unverified' }[v] || v)
const norm = (value) => String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
export function filterRecords(records, filters = {}) {
  const q = norm(filters.q).trim()
  const terms = q ? q.split(/\s+/).filter(Boolean) : []
  let candidates = records
  const index = records.index
  if (index) {
    const buckets = []
    if (filters.level) buckets.push(index.level.get(filters.level) || [])
    if (filters.field) buckets.push(index.field.get(filters.field) || [])
    if (filters.country) buckets.push(index.country.get(norm(filters.country)) || [])
    if (filters.state) buckets.push(index.state.get(filters.state) || [])
    if (filters.dependency) buckets.push(index.dependency.get(filters.dependency) || [])
    if (filters.funding) buckets.push(index.funding.get(filters.funding) || [])
    if (filters.tier) buckets.push(index.tier.get(filters.tier) || [])
    if (filters.verification) buckets.push(index.verification.get(filters.verification) || [])
    if (filters.strict === '1' || filters.strict === 'true' || filters.strictCore === '1') buckets.push(index.strict)
    if (filters.verified === '1' || filters.verified === 'true') buckets.push(index.verified)
    if (buckets.length) candidates = buckets.sort((a, b) => a.length - b.length)[0]
  }
  return candidates.filter((record) => {
    if (filters.level && !record.levels.includes(filters.level)) return false
    if (filters.field && !record.fields.includes(filters.field)) return false
    if (filters.country && norm(record.country) !== norm(filters.country)) return false
    if (filters.state && record.applicationState !== filters.state) return false
    if (filters.dependency && record.dependencyType !== filters.dependency) return false
    if (filters.funding && !record.coverage.includes(filters.funding)) return false
    if (filters.tier && record.fundingTier !== filters.tier) return false
    if (filters.verification && record.verification !== filters.verification) return false
    if (filters.nigerian && record.eligibilityGate !== filters.nigerian) return false
    if ((filters.strict === '1' || filters.strict === 'true' || filters.strictCore === '1') && !record.strictCore) return false
    if ((filters.verified === '1' || filters.verified === 'true') && record.verification !== 'verified') return false
    if (terms.length) {
      const haystack = record.searchText || norm([record.title, record.institution, record.country, record.levels.join(' '), record.fields.join(' '), record.funding, record.eligibility, record.deadlineRaw].join(' '))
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
    tiers: count(records.map((r) => r.fundingTier)),
    verifications: count(records.map((r) => r.verification)),
    strictCore: [{ value: '1', count: records.filter((r) => r.strictCore).length }],
    nigerian: count(records.map((r) => r.eligibilityGate)),
  }
}
const READY_STATES = ['future_deadline_or_window_stated', 'recurring_cycle_no_exact_date', 'next_cycle_recurring']
const applicationReady = (record) => record.strictCore !== false && READY_STATES.includes(record.applicationState)
  && record.completenessScore >= 0.7
  && !record.qualityFlags.includes('historical_closed_evidence')
const deadlineAt = (record) => record.deadlineDate ? new Date(`${record.deadlineDate}T23:59:59.000Z`).getTime() : null
export const isPastExactDeadline = (record, now = new Date()) => { const at = deadlineAt(record); return at !== null && at < now.getTime() }
// Buyer-facing set: past exact deadlines are held out of the count,
// search, demo, facets and feasibility. Claim equals data, live.
export const buyerRecords = (records, now = new Date()) => records.filter((r) => !isPastExactDeadline(r, now))
let metricsCache = { day: '', value: null }
let facetsCache = { day: '', value: null }
export function cachedScholarshipMetrics(records, now = new Date()) {
  const day = now.toISOString().slice(0, 10)
  if (metricsCache.day !== day || !metricsCache.value) metricsCache = { day, value: scholarshipDataMetrics(records, now) }
  return metricsCache.value
}
export function cachedFacets(records, now = new Date()) {
  const day = now.toISOString().slice(0, 10)
  if (facetsCache.day !== day || !facetsCache.value) facetsCache = { day, value: facetsFor(buyerRecords(records, now)) }
  return facetsCache.value
}
export function scholarshipDataMetrics(records, now = new Date()) {
  const allBuyer = buyerRecords(records, now)
  const buyer = allBuyer.filter((r) => r.strictCore)
  const count = (list, fn) => list.filter(fn).length
  const byValue = (list, fn) => Object.fromEntries([...list.reduce((map, r) => { const v = fn(r); return v ? map.set(v, (map.get(v) || 0) + 1) : map }, new Map())].sort((a, b) => b[1] - a[1]))
  const inDays = (r, days) => { const at = deadlineAt(r); return at !== null && at >= now.getTime() && at <= now.getTime() + days * 86400000 }
  const atLeastDays = (r, days) => { const at = deadlineAt(r); return at !== null && at >= now.getTime() + days * 86400000 }
  return {
    asOf: now.toISOString(), snapshot: SCHOLARSHIP_SNAPSHOT,
    shippedRecords: records.length,
    buyerRecordCount: buyer.length,
    totalRoutes: records.length,
    verifiedCount: records.filter((r) => r.verification === 'verified').length,
    strictCoreCount: buyer.length,
    tierCounts: byValue(records, (r) => r.fundingTier),
    verifiedCounts: byValue(records, (r) => r.verification),
    nigerianCounts: byValue(records, (r) => r.eligibilityGate),
    pastExactDeadlinesExcluded: records.filter((r) => r.strictCore).length - buyer.length,
    deadline: {
      futureExact: count(buyer, (r) => r.deadlineDate),
      noExactDate: count(buyer, (r) => !r.deadlineDate),
      exactNext30Days: count(buyer, (r) => inDays(r, 30)),
      exactAtLeast7DaysAway: count(buyer, (r) => atLeastDays(r, 7)),
      states: byValue(buyer, (r) => r.applicationState),
    },
    level: { classified: count(buyer, (r) => r.levels.length), empty: count(buyer, (r) => !r.levels.length) },
    field: { classified: count(buyer, (r) => r.fields.length), empty: count(buyer, (r) => !r.fields.length) },
    bothLevelAndFieldClassified: count(buyer, (r) => r.levels.length && r.fields.length),
    country: {
      present: count(buyer, (r) => String(r.country || '').trim()),
      empty: count(buyer, (r) => !String(r.country || '').trim()),
      distinctValues: new Set(buyer.map((r) => r.country).filter(Boolean)).size,
      longFormValues: count(buyer, (r) => String(r.country || '').length > 40 || String(r.country || '').includes(';')),
    },
    funding: {
      present: count(buyer, (r) => String(r.funding || '').trim() || r.coverage.length),
      empty: count(buyer, (r) => !String(r.funding || '').trim() && !r.coverage.length),
      noCoverageTags: count(buyer, (r) => !r.coverage.length),
      tuitionAndStipend: count(buyer, (r) => r.coverage.includes('tuition') && r.coverage.includes('stipend_living')),
      coverage: byValue(buyer.flatMap((r) => r.coverage.map((coverage) => ({ coverage }))), (r) => r.coverage),
    },
    dependency: {
      byType: byValue(buyer, (r) => r.dependencyType),
      accountOrPortal: count(buyer, (r) => r.dependencyType === 'account_or_portal'),
      noAccountStated: count(buyer, (r) => r.dependencyType === 'no_account_stated'),
      accountRequired: count(buyer, (r) => r.accountRequired === true),
      accountNotRequired: count(buyer, (r) => r.accountRequired === false),
      accountUnknown: count(buyer, (r) => r.accountRequired === null || r.accountRequired === undefined),
    },
    qualifyingClassifiedReady: count(buyer, (r) => applicationReady(r) && r.levels.length && r.fields.length
      && (!r.deadlineDate || atLeastDays(r, 7))),
    tiers: byValue(records, (r) => r.fundingTier),
    verification: byValue(records, (r) => r.verification),
    strictCoreShipped: count(records, (r) => r.strictCore),
    closedExcluded: 1294,
    inventoryTotal: 16498,
    totalRoutes: records.length,
    shippedVerifiedCount: count(records, (r) => r.verification === 'verified'),
  }
}
// Deciding facts: feasibility cannot pass on level alone. Citizenship,
// English status, documents status and constraints (or explicit none)
// are required before payment; current qualification is required to
// complete intake and is carried through when supplied.
export function decidingFactsMissing(profile = {}) {
  const missing = []
  if (!String(profile.level || '').trim()) missing.push('level')
  if (!String(profile.citizenship || '').trim()) missing.push('citizenship')
  if (!String(profile.englishTest || profile.english_test_status || '').trim()) missing.push('englishTest')
  if (typeof profile.documentsReady !== 'boolean' && !String(profile.documents_ready_status || '').trim()) missing.push('documentsReady')
  if (!String(profile.constraints ?? profile.constraints_or_none ?? '').trim()) missing.push('constraints')
  return missing
}
const DEMONYMS = { nigeria: 'nigerian', ghana: 'ghanaian', kenya: 'kenyan', uganda: 'ugandan', tanzania: 'tanzanian', ethiopia: 'ethiopian', cameroon: 'cameroonian', zimbabwe: 'zimbabwean', zambia: 'zambian', malawi: 'malawian', rwanda: 'rwandan', senegal: 'senegalese', mali: 'malian', india: 'indian', pakistan: 'pakistani', bangladesh: 'bangladeshi', nepal: 'nepali', indonesia: 'indonesian', vietnam: 'vietnamese', philippines: 'filipino', egypt: 'egyptian', morocco: 'moroccan', algeria: 'algerian', tunisia: 'tunisian', 'south africa': 'south african', botswana: 'motswana', namibia: 'namibian', mozambique: 'mozambican', angola: 'angolan', sudan: 'sudanese', somalia: 'somali', eritrea: 'eritrean', liberia: 'liberian', 'sierra leone': 'sierra leonean', gambia: 'gambian', togo: 'togolese', benin: 'beninese', burkina: 'burkinabe', niger: 'nigerien', chad: 'chadian', congo: 'congolese', gabon: 'gabonese', madagascar: 'malagasy', mauritius: 'mauritian', china: 'chinese', japan: 'japanese', korea: 'korean', turkey: 'turkish', iran: 'iranian', iraq: 'iraqi', yemen: 'yemeni', afghanistan: 'afghan', myanmar: 'burmese', cambodia: 'cambodian', laos: 'lao', thailand: 'thai', malaysia: 'malaysian', singapore: 'singaporean', brazil: 'brazilian', mexico: 'mexican', colombia: 'colombian', peru: 'peruvian', chile: 'chilean', argentina: 'argentinian', ukraine: 'ukrainian', russia: 'russian', belarus: 'belarusian', georgia: 'georgian', armenia: 'armenian', azerbaijan: 'azerbaijani', kazakhstan: 'kazakh', uzbekistan: 'uzbek', kyrgyzstan: 'kyrgyz', tajikistan: 'tajik', mongolia: 'mongolian', fiji: 'fijian', papua: 'papua new guinean', jamaica: 'jamaican', trinidad: 'trinidadian', guyana: 'guyanese', belize: 'belizean', haiti: 'haitian', cuba: 'cuban', dominican: 'dominican', panama: 'panamanian', guatemala: 'guatemalan', honduras: 'honduran', nicaragua: 'nicaraguan', bolivia: 'bolivian', ecuador: 'ecuadorian', paraguay: 'paraguayan', uruguay: 'uruguayan', venezuela: 'venezuelan' }
function citizenshipGate(record, citizenship) {
  const citizen = norm(citizenship).trim()
  if (!citizen) return { pass: false, reason: 'citizenship_missing' }
  const demonym = DEMONYMS[citizen] || citizen
  const text = norm([record.eligibility, record.country, record.title].filter(Boolean).join(' '))
  if (new RegExp(`(not open to|excluding|except|ineligible)[^.]{0,60}\\b(${citizen}|${demonym})\\b`).test(text)) return { pass: false, reason: 'citizenship_excluded' }
  const restrictions = [
    ...text.matchAll(/\b([a-z][a-z ]{1,30}?)\s+(?:citizens|nationals|residents)\s+only\b/g),
    ...text.matchAll(/\bonly\s+([a-z][a-z ]{1,30}?)\s+(?:citizens|nationals|residents)\b/g),
    ...text.matchAll(/\b(?:citizens|nationals|residents)\s+of\s+([a-z][a-z ]{1,30}?)\s+only\b/g),
    ...text.matchAll(/\bmust be an?\s+(?:citizen|national|resident)\s+of\s+([a-z][a-z ]{1,30}?)(?:[.,;]|$)/g),
  ].map((m) => m[1].trim())
  for (const restricted of restrictions) {
    if (!restricted.includes(citizen) && !restricted.includes(demonym) && !citizen.includes(restricted)) {
      return { pass: false, reason: 'citizenship_restricted' }
    }
  }
  const explicit = new RegExp(`\\b(${citizen}|${demonym})\\b`).test(text)
  const open = /\b(international|african|developing countries|all nationalities|worldwide|global)\b/.test(text)
  return { pass: true, explicit, open }
}
const englishSatisfied = (profile) => {
  const value = norm(profile.englishTest || profile.english_test_status || '')
  if (!value || /\b(none|not taken|no test|planned|booked|will take|yet to)\b/.test(value)) return false
  return /\b(ielts|toefl|duolingo|pte|medium of instruction|english[- ]medium|native|waec|neco|o[- ]level english|gcse english)\b/.test(value)
}
const englishRequired = (record) => /\b(ielts|toefl|duolingo|proof of english|english language (?:test|proficiency|requirement)|english proficiency)\b/i
  .test([record.eligibility, record.funding, record.title].filter(Boolean).join(' '))
function constraintGates(record, constraints) {
  const value = norm(constraints)
  const text = norm([record.eligibility, record.funding, record.title, record.deadlineRaw].filter(Boolean).join(' '))
  if (/\b(fully funded only|full funding only|no partial)\b/.test(value)
    && !(record.coverage.includes('tuition') && record.coverage.includes('stipend_living'))) return 'constraint_fully_funded'
  if (/\b(no application fee|cannot pay.*fee|zero fee|no fees)\b/.test(value)
    && /\b(application fee (?:of|required|is)|fee of [$£€])/.test(text)) return 'constraint_application_fee'
  if (/\b(no account|no portal|cannot create an account|public form only)\b/.test(value)
    && !(record.dependencyType === 'no_account_stated' || record.accountRequired === false)) return 'constraint_no_account'
  if (/\bonline only\b/.test(value) && !/\b(online|distance learning|remote study)\b/.test(text)) return 'constraint_online_only'
  return null
}
const countryMatches = (record, countries) => {
  if (!countries.length) return { pass: true, exact: false }
  const country = norm(record.country).trim()
  if (!country) return { pass: false, exact: false }
  // International eligibility is not a destination: a specified
  // destination must appear in the record country text.
  const hit = countries.some((wanted) => country === norm(wanted) || country.includes(norm(wanted)) || norm(wanted).includes(country))
  return { pass: hit, exact: countries.some((wanted) => country === norm(wanted)) }
}
export function assessFeasibility(records, profile = {}, now = new Date()) {
  const countries = Array.isArray(profile.countries) ? profile.countries.filter(Boolean) : []
  const missingDecidingFacts = decidingFactsMissing(profile)
  const documentsReady = typeof profile.documentsReady === 'boolean' ? profile.documentsReady
    : /^(ready|yes|true)$/i.test(String(profile.documents_ready_status || '').trim())
  const excluded = {}
  const exclude = (reason) => { excluded[reason] = (excluded[reason] || 0) + 1; return false }
  const scored = []
  for (const record of buyerRecords(records, now)) {
    if (record.strictCore === false) { exclude('not_strict_core'); continue }
    if (!applicationReady(record)) { exclude('not_application_ready_state'); continue }
    if (!record.levels.length || !record.fields.length) { exclude('empty_level_or_field'); continue }
    if (profile.level && !record.levels.includes(profile.level)) { exclude('level_mismatch'); continue }
    if (profile.field && !record.fields.includes(profile.field)) { exclude('field_mismatch'); continue }
    const country = countryMatches(record, countries)
    if (!country.pass) { exclude('country_mismatch'); continue }
    const at = deadlineAt(record)
    if (at !== null && at < now.getTime() + 7 * 86400000) { exclude('deadline_under_7_days'); continue }
    if (!documentsReady && at !== null && at < now.getTime() + 30 * 86400000) { exclude('documents_not_ready_deadline_under_30_days'); continue }
    const citizenship = citizenshipGate(record, profile.citizenship)
    if (!citizenship.pass) { exclude(citizenship.reason); continue }
    if (englishRequired(record) && !englishSatisfied(profile)) { exclude('english_requirement_unmet'); continue }
    const constraint = constraintGates(record, profile.constraints ?? profile.constraints_or_none ?? '')
    if (constraint) { exclude(constraint); continue }
    let fitScore = 0; const fitReasons = []
    if (profile.level) { fitScore += 30; fitReasons.push('level classified and matches') }
    if (profile.field) { fitScore += 30; fitReasons.push('field classified and matches') } else { fitScore += 10; fitReasons.push('field classified') }
    if (country.exact) { fitScore += 15; fitReasons.push('destination country matches') } else if (countries.length) { fitScore += 8; fitReasons.push('destination or international route') }
    if (citizenship.explicit) { fitScore += 15; fitReasons.push('citizenship explicitly eligible') } else if (citizenship.open) { fitScore += 8; fitReasons.push('open or international eligibility') }
    if (englishSatisfied(profile)) { fitScore += 5; fitReasons.push('English evidence stated') }
    if (record.coverage.includes('tuition') && record.coverage.includes('stipend_living')) { fitScore += 10; fitReasons.push('tuition and living coverage') }
    else if (record.coverage.includes('tuition')) { fitScore += 5; fitReasons.push('tuition coverage') }
    fitScore += Math.round((record.completenessScore || 0) * 10)
    if (at !== null) {
      const days = (at - now.getTime()) / 86400000
      fitScore += days <= 30 ? 8 : days <= 90 ? 5 : 2
      fitReasons.push('exact deadline at least 7 days away')
    } else fitReasons.push('recurring or window deadline to recheck')
    if (record.dependencyType === 'no_account_stated' || record.accountRequired === false) { fitScore += 5; fitReasons.push('no account stated') }
    else if (record.dependencyType === 'unknown') fitScore -= 2
    scored.push({ record, fitScore, fitReasons })
  }
  scored.sort((a, b) => b.fitScore - a.fitScore
    || (a.record.deadlineDate || '9999-12-31').localeCompare(b.record.deadlineDate || '9999-12-31')
    || b.record.completenessScore - a.record.completenessScore
    || a.record.title.localeCompare(b.record.title))
  const top = scored.slice(0, 10)
  const feasible = missingDecidingFacts.length === 0 && top.length >= 10
  return {
    feasible,
    applicationReadyCount: scored.length,
    qualifyingCount: scored.length,
    missingDecidingFacts,
    excludedCounts: excluded,
    hardGates: ['citizenship', 'english', 'documents', 'constraints', 'deadline_at_least_7_days', 'empty_level_or_field_fails'],
    // Prepayment matches are masked: no official URLs, no full
    // scholarship or institution names. Full records open after payment.
    topMatches: top.map(({ record, fitScore, fitReasons }) => maskedRecord(record, { fitScore, fitReasons, titleLevel: profile.level || record.levels[0], titleField: profile.field || record.fields[0] })),
    widening: feasible ? [] : [
      ...(missingDecidingFacts.length ? [`Answer the deciding facts first: ${missingDecidingFacts.join(', ')}.`] : []),
      ...(documentsReady || missingDecidingFacts.includes('documentsReady') ? [] : ['Core documents are not ready, so exact deadlines under 30 days were excluded. Confirm documents or allow recurring and later routes.']),
      ...(countries.length ? ['Add more destination countries.'] : ['Choose destination countries to narrow the ranking.']),
      ...(profile.field ? ['Allow adjacent fields of study.'] : ['Add a field of study, or confirm any classified field is acceptable.']),
      'Empty level or field records, past deadlines and deadlines under 7 days never count as qualifying.',
    ],
    terms: bundleTerms(scholarshipDataMetrics(records, now)),
  }
}
export function maskedRecord(record, extra = {}) {
  const level = (extra.titleLevel || record.levels[0] || 'classified level').replaceAll('_', ' ')
  const field = (extra.titleField || record.fields[0] || 'classified field').replaceAll('_', ' ')
  return {
    id: record.id, masked: true,
    title: `${level} scholarship, ${field}`,
    institution: 'Institution revealed after payment',
    country: record.country, levels: record.levels, fields: record.fields,
    deadlineDate: record.deadlineDate, deadlineRaw: record.deadlineDate ? record.deadlineRaw : 'Exact date to confirm on the official page after payment',
    applicationState: record.applicationState, stateLabel: stateLabel(record.applicationState),
    coverage: record.coverage, dependencyType: record.dependencyType,
    fundingTier: record.fundingTier, fundingTierLabel: fundingTierLabel(record.fundingTier),
    verification: record.verification, verificationLabel: verificationLabel(record.verification), strictCore: record.strictCore,
    dependencyLabel: dependencyLabel(record), completenessScore: record.completenessScore,
    ...Object.fromEntries(Object.entries(extra).filter(([k]) => !['titleLevel', 'titleField'].includes(k))),
  }
}
// Intake continuity contract: every feasibility answer carries into the
// execution input pack under the brief keys validateInputPack enforces,
// so payment does not reopen a form the buyer already answered. Only
// facts feasibility never collected stay missing, named exactly.
export function bundleIntakePack(profile = {}, feasibility = {}) {
  const countries = Array.isArray(profile.countries) ? profile.countries.filter(Boolean) : []
  const documentsReady = typeof profile.documentsReady === 'boolean' ? profile.documentsReady
    : /^(ready|yes|true)$/i.test(String(profile.documents_ready_status || '').trim())
  const pack = {
    application_email: feasibility.email || profile.email || '',
    access_mode: 'customer_account',
    study_level: profile.level || '',
    intended_field: profile.field || 'Open to any classified field',
    destination_countries: countries.length ? countries.join(', ') : 'Open worldwide',
    current_qualification: profile.currentQualification || profile.current_qualification || '',
    citizenship: profile.citizenship || '',
    english_test_status: profile.englishTest || profile.english_test_status || '',
    documents_ready_status: documentsReady ? 'ready' : 'not_ready',
    constraints_or_none: profile.constraints ?? profile.constraints_or_none ?? '',
    scholarship_bundle: {
      scopeId: BUNDLE.scopeId, accessDays: BUNDLE.accessDays,
      feasibilityId: feasibility.id || null,
      topMatchIds: feasibility.topMatchIds || [],
      decidingFactsCarried: ['study_level', 'intended_field', 'destination_countries', 'citizenship', 'english_test_status', 'documents_ready_status', 'constraints_or_none'],
    },
  }
  const checked = validateInputPack(BUNDLE.executionSlug, pack)
  return { pack: { ...checked.clean, scholarship_bundle: pack.scholarship_bundle }, complete: checked.ok, missing: checked.missing }
}
export function publicRecord(record) {
  return { ...record, stateLabel: stateLabel(record.applicationState), dependencyLabel: dependencyLabel(record), fundingTierLabel: fundingTierLabel(record.fundingTier), verificationLabel: verificationLabel(record.verification), deadlineLabel: record.deadlineDate ? `Exact deadline ${record.deadlineDate}` : stateLabel(record.applicationState) }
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
export function bundleTerms(metrics = null, country = 'NG') {
  const price = scholarshipPrice('bundle', country)
  const buyerCount = metrics?.totalRoutes ?? DATABASE_ACCESS.recordCount
  const dataClaim = metrics
    ? `${buyerCount.toLocaleString('en-NG')} buyer routes checked ${BUNDLE.snapshot} (${metrics.shippedRecords.toLocaleString('en-NG')} non-closed deduplicated routes shipped from 16,498 inventory, 1,294 closed-flagged excluded, minus ${metrics.pastExactDeadlinesExcluded} past exact deadlines): ${metrics.verifiedCount.toLocaleString('en-NG')} verified, ${metrics.strictCoreCount.toLocaleString('en-NG')} strict clean core, ${Number(metrics.tiers?.conditional_unverified || 0).toLocaleString('en-NG')} conditional unverified, ${Number(metrics.tiers?.partial_unverified || 0).toLocaleString('en-NG')} partial unverified, ${Number(metrics.tiers?.strict_signalled_unverified || 0).toLocaleString('en-NG')} strict-signalled unverified. Conditional, partial and signalled rows are never labelled strict. ${metrics.deadline.futureExact.toLocaleString('en-NG')} future exact deadlines, ${metrics.deadline.noExactDate.toLocaleString('en-NG')} no exact date. Counts restated live in the offer API.`
    : SCHOLARSHIP_BUNDLE_CONTRACT.dataClaim
  return {
    headline: `Full access to ${buyerCount.toLocaleString('en-NG')} labelled scholarship routes checked ${BUNDLE.snapshot}, closed and past exact deadlines excluded`,
    dataClaim,
    price: `${price.chargeDisplay} Christmas launch test price until 5 January 2027 or 10 places fill.${price.indicative ? ` Shown as ${price.display} indicative; checkout charges ${price.chargeDisplay} USD.` : ''}`,
    access: '90 days individual database access from activation, search, filters, saved routes and record detail. Completed application proof remains available after access expires.',
    applications: SCHOLARSHIP_BUNDLE_CONTRACT.applicationsTerm,
    scope: 'Each preparation workflow includes eligibility and deadline recheck, requirements review, standard factual responses, one tailored statement draft where required, document checklist, one revision round, and submission where permitted or exact applicant steps.',
    exclusions: 'Application, exam, visa, translation, credential evaluation and university fees are not included. No CAPTCHA bypass, fabricated achievements, recommendation procurement, or prohibited third-party representation.',
    refund: `Feasibility with hard gates is checked before payment. If fewer than 10 qualifying preparation workflows can be found after agreed widening, do not pay, or choose reduced scope with proportional refund or full refund before application work. One material hard error is corrected or replaced. ${SCHOLARSHIP_BUNDLE_CONTRACT.refundPolicy}`,
    noGuarantee: 'No guaranteed admission, scholarship award, visa or funding. Eligibility and availability depend on official programme requirements and cycle conditions.',
    licence: 'Personal use only. No raw database export, resale, public posting, login sharing, scraping, or republishing as a competing list. Record views carry a personal-use watermark tied to your account email.',
    alerts: 'Saved routes with an exact deadline in the next 30 days appear as deadline alerts inside your database view. Records without an exact date show their deadline text to confirm on the official page, and no countdown is shown for them.',
    prepaymentMatches: 'Feasibility matches before payment are masked: no official URLs and no full scholarship or institution names. Full records open after payment.',
  }
}

const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extra } })
const clean = (value, max = 300) => String(value || '').trim().slice(0, max)
const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean(value, 200).toLowerCase())
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
const scholarshipTablesReady = new WeakMap()
export async function ensureScholarshipTables(env) {
  if (!env.DB) return false
  if (isD1Emergency(env)) return true // tables exist in prod; DDL+PRAGMA per isolate is nonessential
  if (scholarshipTablesReady.has(env.DB)) return scholarshipTablesReady.get(env.DB)
  const ready = ensureScholarshipTablesInner(env).catch((e) => { scholarshipTablesReady.delete(env.DB); throw e })
  scholarshipTablesReady.set(env.DB, ready)
  return ready
}
async function ensureScholarshipTablesInner(env) {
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
      reservation_expires_at TEXT, product_id TEXT NOT NULL DEFAULT 'bundle', base_order_id TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_entitlements (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, account_id TEXT, email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', activated_at TEXT NOT NULL, expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      product_id TEXT NOT NULL DEFAULT 'bundle')`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_saved_routes (
      account_id TEXT NOT NULL, scholarship_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (account_id, scholarship_id))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_corrections (
      id TEXT PRIMARY KEY, account_id TEXT, email TEXT, scholarship_id TEXT NOT NULL,
      issue TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS scholarship_fulfilment_minutes (
      order_id TEXT PRIMARY KEY, intake_minutes INTEGER NOT NULL DEFAULT 0,
      matching_minutes INTEGER NOT NULL DEFAULT 0, recheck_minutes INTEGER NOT NULL DEFAULT 0,
      application_minutes INTEGER NOT NULL DEFAULT 0, essay_minutes INTEGER NOT NULL DEFAULT 0,
      submission_minutes INTEGER NOT NULL DEFAULT 0, revision_minutes INTEGER NOT NULL DEFAULT 0,
      support_minutes INTEGER NOT NULL DEFAULT 0, total_minutes INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '', recorded_by TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_scholarship_entitlements_email ON scholarship_entitlements(email, status, expires_at)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_scholarship_orders_status ON scholarship_orders(status, reservation_expires_at)'),
  ])
  const partnerCols = await env.DB.prepare('PRAGMA table_info(scholarship_partner_codes)').all().catch(() => ({ results: [] }))
  if (!(partnerCols.results || []).some((c) => c.name === 'kind')) {
    await env.DB.prepare("ALTER TABLE scholarship_partner_codes ADD COLUMN kind TEXT NOT NULL DEFAULT 'partner'").run().catch(() => {})
  }
  for (const [table, column, definition] of [
    ['scholarship_orders', 'execution_order_id', 'TEXT'],
    ['scholarship_orders', 'top_match_ids_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['scholarship_entitlements', 'execution_order_id', 'TEXT'],
    ['scholarship_orders', 'product_id', "TEXT NOT NULL DEFAULT 'bundle'"],
    ['scholarship_orders', 'base_order_id', 'TEXT'],
    ['scholarship_entitlements', 'product_id', "TEXT NOT NULL DEFAULT 'bundle'"],
    ['scholarship_feasibility', 'top_match_ids_json', "TEXT NOT NULL DEFAULT '[]'"],
  ]) {
    const cols = await env.DB.prepare(`PRAGMA table_info(${table})`).all().catch(() => ({ results: [] }))
    if ((cols.results || []).length && !(cols.results || []).some((c) => c.name === column)) {
      await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run().catch(() => {})
    }
  }
  await ensureReadIndexes(env).catch(() => false)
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
function currentBachsEnvironment(env) {
  const config = resolveBachsConfig(env)
  return config.ok ? config.environment : null
}
async function entitlementFor(env, account) {
  if (!env.DB || !account) return null
  await ensureScholarshipTables(env)
  const environment = currentBachsEnvironment(env)
  if (shouldRunThrottled(env, `scholarship-entitlement-link:${account.id}`, 60000))
    await env.DB.prepare(`UPDATE scholarship_entitlements SET account_id = ?, updated_at = CURRENT_TIMESTAMP
      WHERE account_id IS NULL AND lower(email) = ?
      ${environment ? 'AND EXISTS (SELECT 1 FROM scholarship_orders o WHERE o.id = scholarship_entitlements.order_id AND o.environment = ?)' : ''}`)
      .bind(account.id, String(account.email).toLowerCase(), ...(environment ? [environment] : [])).run().catch(() => {})
  // Sandbox test entitlements must never grant or block live access
  // after Bachs keys rotate, and live entitlements must not leak into
  // sandbox. Join the paid order and match its Bachs environment.
  return env.DB.prepare(`SELECT e.* FROM scholarship_entitlements e
    ${environment ? 'JOIN scholarship_orders o ON o.id = e.order_id AND o.environment = ?' : ''}
    WHERE (e.account_id = ? OR lower(e.email) = ?) AND e.status = 'active' AND e.expires_at > ?
    ORDER BY CASE WHEN COALESCE(e.product_id,'bundle') IN ('bundle','upgrade') THEN 0 ELSE 1 END, e.expires_at DESC LIMIT 1`)
    .bind(...(environment ? [environment] : []), account.id, String(account.email).toLowerCase(), new Date().toISOString()).first().catch(() => null)
}
async function entitlementForEmail(env, email) {
  if (!env.DB || !emailOk(email)) return null
  await ensureScholarshipTables(env)
  const environment = currentBachsEnvironment(env)
  return env.DB.prepare(`SELECT e.* FROM scholarship_entitlements e
    ${environment ? 'JOIN scholarship_orders o ON o.id = e.order_id AND o.environment = ?' : ''}
    WHERE lower(e.email) = ? AND e.status = 'active' AND e.expires_at > ?
    ORDER BY CASE WHEN COALESCE(e.product_id,'bundle') IN ('bundle','upgrade') THEN 0 ELSE 1 END, e.expires_at DESC LIMIT 1`)
    .bind(...(environment ? [environment] : []), String(email).toLowerCase(), new Date().toISOString()).first().catch(() => null)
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
async function capacity(env, { forceFresh = false } = {}) {
  if (isD1Emergency(env) && !forceFresh) return { capacity: BUNDLE.capacity, used: null, remaining: null, degraded: true }
  if (!env.DB) return { capacity: BUNDLE.capacity, used: 0, remaining: BUNDLE.capacity }
  return cachedRead(env, 'scholarship-capacity', 30000, () => capacityFresh(env), { forceFresh, budgetAware: true })
}
async function capacityFresh(env) {
  await ensureScholarshipTables(env)
  const environment = currentBachsEnvironment(env)
  const row = await env.DB.prepare(`SELECT COUNT(*) AS count FROM scholarship_orders
    WHERE COALESCE(product_id,'bundle') IN ('bundle','upgrade')
      AND (status = 'paid' OR (status = 'awaiting_payment' AND reservation_expires_at > ?))
      ${environment ? 'AND environment = ?' : ''}`)
    .bind(new Date().toISOString(), ...(environment ? [environment] : [])).first().catch(() => ({ count: 0 }))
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
  if (path === '/api/scholarships/download.csv' && request.method === 'GET') {
    const tokenData = await verifyDownloadToken(env, url.searchParams.get('token'))
    if (!tokenData) return json({ ok: false, error: 'Download link expired or invalid. Open Dropimus and request a fresh link.' }, 401, cors)
    await chargeReadBudget(env, 3).catch(() => {}) // one indexed entitlement/order recheck; CSV built from static edge dataset, 0 search rows
    let order = null
    const environment = currentBachsEnvironment(env)
    if (env.DB) { await ensureScholarshipTables(env); order = await env.DB.prepare(`SELECT o.id, o.email, o.product_id FROM scholarship_orders o JOIN scholarship_entitlements e ON e.order_id = o.id WHERE o.id = ? AND o.status = 'paid' AND e.status = 'active' AND e.expires_at > ? ${environment ? 'AND o.environment = ?' : ''}`).bind(tokenData.orderId, new Date().toISOString(), ...(environment ? [environment] : [])).first().catch(() => null) }
    if (!order || String(order.email).toLowerCase() !== String(tokenData.email).toLowerCase()) return json({ ok: false, error: 'Paid access could not be verified for this download.' }, 403, cors)
    const csv = scholarshipCsv(records, { email: tokenData.email, orderId: tokenData.orderId })
    return new Response(csv, { status: 200, headers: { ...cors, 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="dropimus-scholarships-${records.length}.csv"; filename*=UTF-8''dropimus-scholarships-${records.length}.csv`, 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store', 'x-dropimus-record-count': String(records.length) } })
  }
  if (path === '/api/scholarships/offer' && request.method === 'GET') { if (!isD1Emergency(env)) await chargeReadBudget(env, 5).catch(() => {}) // static dataset, capacity count cached, ~5 D1 rows
    const dataMetrics = cachedScholarshipMetrics(records)
    const pricing = scholarshipPricing(request)
    return json({ ok: true, country: pricing.country, detectedCountry: pricing.detectedCountry,
      chargeCurrency: pricing.chargeCurrency, displayCurrency: pricing.displayCurrency, indicative: pricing.indicative,
      pricing: { database: pricing.database, bundle: pricing.bundle, upgrade: pricing.upgrade },
      database: publicDatabase(dataMetrics.totalRoutes, pricing.country), bundle: publicBundle(dataMetrics.totalRoutes, pricing.country),
      offers: [publicDatabase(dataMetrics.totalRoutes, pricing.country), publicBundle(dataMetrics.totalRoutes, pricing.country)],
      dataMetrics, terms: bundleTerms(dataMetrics, pricing.country), databaseTerms: databaseTerms(dataMetrics, pricing.country), capacity: await capacity(env), facets: ['critical', 'emergency'].includes(lastBudgetLevel(env)) ? {} : cachedFacets(records), readBudgetLevel: lastBudgetLevel(env) }, 200, cors)
  }
  if (path === '/api/scholarships/demo' && request.method === 'GET') {
    const demo = filterRecords(buyerRecords(records).filter((r) => r.strictCore !== false && applicationReady(r)), Object.fromEntries(url.searchParams)).slice(0, 12)
    return json({ ok: true, demo: true, masked: true, total: demo.length, records: demo.map((r) => maskedRecord(r)), note: 'Masked demo sample only: no official URLs or full names before payment. Full search opens with database or bundle access.' }, 200, cors)
  }
  if (path === '/api/scholarships/feasibility' && request.method === 'POST') {
    const body = await readBody(request)
    const email = clean(body.email, 200).toLowerCase(); const name = clean(body.name, 120)
    if (!emailOk(email) || !name) return json({ ok: false, error: 'Name and a valid email are required for the feasibility screen.' }, 400, cors)
    const profile = {
      level: clean(body.level, 40), field: clean(body.field, 60),
      countries: Array.isArray(body.countries) ? body.countries.map((v) => clean(v, 80)).filter(Boolean).slice(0, 12) : [],
      documentsReady: typeof body.documentsReady === 'boolean' ? body.documentsReady : undefined,
      englishTest: clean(body.englishTest ?? body.english_test_status, 80),
      citizenship: clean(body.citizenship, 80), constraints: clean(body.constraints ?? body.constraints_or_none, 500),
      currentQualification: clean(body.currentQualification ?? body.current_qualification, 300),
    }
    const assessment = assessFeasibility(records, profile)
    const partner = await partnerForCode(env, body.partnerCode)
    let feasibilityId = null
    if (env.DB) {
      await ensureScholarshipTables(env)
      feasibilityId = crypto.randomUUID()
      await env.DB.prepare(`INSERT INTO scholarship_feasibility
        (id,email,name,profile_json,feasible,ready_count,partner_code,expires_at,top_match_ids_json) VALUES (?,?,?,?,?,?,?,?,?)`)
        .bind(feasibilityId, email, name, JSON.stringify(profile), assessment.feasible ? 1 : 0,
          assessment.applicationReadyCount, partner?.code || null,
          new Date(Date.now() + 7 * 86400000).toISOString(),
          JSON.stringify(assessment.topMatches.map((r) => r.id))).run()
    }
    return json({ ok: true, feasibilityId, executionSlug: BUNDLE.executionSlug, scopeId: BUNDLE.scopeId, ...assessment, capacity: await capacity(env),
      partner: partner ? { code: partner.code, recognised: true } : null }, 200, cors)
  }
  if (path === '/api/scholarships/checkout' && request.method === 'POST') {
    const body = await readBody(request)
    const account = await buyerFromRequest(request, env)
    const product = ['database', 'bundle', 'upgrade'].includes(body.product) ? body.product : 'bundle'
    // Database only is email-first (Victor, 31 Dec 2026): email, then
    // Bachs checkout, then the CSV is emailed. No name, no account and
    // no login code before checkout. Bundle and upgrade keep the
    // feasibility plus account flow unchanged.
    const databaseEmail = clean(body.email, 200).toLowerCase()
    if (product === 'database' && !account && !emailOk(databaseEmail)) {
      return json({ ok: false, error: 'Enter the email where your CSV should be sent. No payment was taken.', code: 'email_required' }, 400, cors)
    }
    if (product !== 'database' && !account) return json({ ok: false, error: 'Create your account with the email code on this page first, then pay. No payment was taken.', code: 'login_required' }, 401, cors)
    if (!env.DB) return json({ ok: false, error: 'Database is not configured. Nothing was charged.' }, 503, cors)
    await ensureScholarshipTables(env)
    if (new Date() > new Date(BUNDLE.windowEndsAt)) return json({ ok: false, error: 'The Christmas window has closed. No payment was taken.' }, 400, cors)
    const bachs = resolveBachsConfig(env)
    if (!bachs.ok) return json({ ok: false, error: 'Checkout could not start. Nothing was charged. Please retry shortly.', code: 'checkout_unavailable' }, 503, cors)
    let price = scholarshipPrice(product, pricingContext(request).country)
    let amountMinor = price.amountMinor
    let priceLabel = price.chargeDisplay
    const activeEntitlement = account ? await entitlementFor(env, account) : await entitlementForEmail(env, databaseEmail)
    const activeProduct = activeEntitlement?.product_id || (activeEntitlement ? 'bundle' : null)
    if (product === 'database' && activeEntitlement) {
      const paidOrder = await env.DB.prepare('SELECT * FROM scholarship_orders WHERE id = ?').bind(activeEntitlement.order_id).first().catch(() => null)
      let csvEmail = null
      if (paidOrder && (paidOrder.product_id || 'bundle') === 'database' && paidOrder.status === 'paid') {
        csvEmail = await resendDatabaseCsv(env, paidOrder).catch((error) => ({ sent: false, csvEmailStatus: 'failed', csvEmailReason: error?.name || 'database-email-failed' }))
      }
      return json({ ok: true, alreadyPaid: true, product: activeProduct, orderId: paidOrder?.id || activeEntitlement.order_id || null,
        csvEmailSent: Boolean(csvEmail?.sent), csvEmailStatus: csvEmail?.csvEmailStatus || null,
        csvEmailReason: csvEmail?.csvEmailReason || null, csvEmailAttempts: csvEmail?.attempts ?? null,
        csvEmailMessageId: csvEmail?.messageId || null,
        next: csvEmail?.sent ? 'Database access is already active. Your CSV email has been sent to this address. No new payment was taken.'
          : 'Database access is already active for this email. No new payment was taken. Use the download link on the success page, or choose Database + Preparation to upgrade.' }, 200, cors)
    }
    if (product === 'bundle' && activeProduct === 'database') {
      return json({ ok: false, code: 'upgrade_required', upgradePriceMinor: DATABASE_ACCESS.upgradePriceMinor,
        error: `Database access is already paid. Upgrade for ${scholarshipPrice('upgrade', pricingContext(request).country).chargeDisplay} more after a feasible screen. No payment was taken.` }, 409, cors)
    }
    if ((product === 'bundle' || product === 'upgrade') && ['bundle', 'upgrade'].includes(activeProduct)) {
      return json({ ok: true, alreadyPaid: true, product: activeProduct, executionOrderId: activeEntitlement.execution_order_id || null,
        next: 'Open your Scholarship Pursuit execution in the Dropimus dashboard.' }, 200, cors)
    }
    let feasibility = null
    if (body.feasibilityId || product !== 'database') {
      feasibility = await env.DB.prepare('SELECT * FROM scholarship_feasibility WHERE id = ? AND feasible = 1 AND expires_at > ?')
        .bind(clean(body.feasibilityId, 80), new Date().toISOString()).first().catch(() => null)
      if (feasibility && account && String(feasibility.email).toLowerCase() !== String(account.email).toLowerCase()) {
        return json({ ok: false, error: 'Feasibility email must match your signed-in Dropimus account. Run the screen again with that email. No payment was taken.' }, 400, cors)
      }
      if (!feasibility && product !== 'database') return json({ ok: false, error: 'Complete a feasible screen first. No payment was taken.' }, 400, cors)
      if (!feasibility) feasibility = null
    }
    let baseOrder = null
    if (product === 'upgrade') {
      baseOrder = await env.DB.prepare(`SELECT o.* FROM scholarship_orders o
        JOIN scholarship_entitlements e ON e.order_id = o.id
        WHERE o.product_id = 'database' AND o.status = 'paid' AND e.status = 'active' AND e.expires_at > ?
          AND o.environment = ?
          AND (o.account_id = ? OR lower(o.email) = ?) ORDER BY o.paid_at DESC LIMIT 1`)
        .bind(new Date().toISOString(), bachs.environment, account.id, String(account.email).toLowerCase()).first().catch(() => null)
      if (!baseOrder) return json({ ok: false, code: 'database_required', error: 'Upgrade needs paid, active Database only access first. No payment was taken.' }, 409, cors)
      // Upgrade is the exact difference in the currency the database
      // was bought in: ₦10,000 after ₦4,900, USD 8 after USD 4.
      price = scholarshipPrice('upgrade', baseOrder.currency === 'NGN' ? 'NG' : 'US')
      amountMinor = price.amountMinor; priceLabel = price.chargeDisplay
    }
    const buyerEmail = product === 'database'
      ? (databaseEmail || String(account.email).toLowerCase())
      : String(account.email).toLowerCase()
    const buyerName = clean(feasibility?.name || body.name || account?.name || buyerEmail.split('@')[0] || 'Dropimus buyer', 120)
    if (!feasibility) {
      // Database access does not require feasibility. This row only
      // satisfies the legacy order reference and is marked not run.
      const feasibilityId = crypto.randomUUID()
      await env.DB.prepare(`INSERT INTO scholarship_feasibility
        (id,email,name,profile_json,feasible,ready_count,partner_code,expires_at,top_match_ids_json) VALUES (?,?,?,?,0,0,?,?, '[]')`)
        .bind(feasibilityId, buyerEmail, buyerName, JSON.stringify({ product: 'database', feasibility: 'optional_not_run' }),
          clean(body.partnerCode, 40).toUpperCase() || null, new Date(Date.now() + 7 * 86400000).toISOString()).run()
      feasibility = { id: feasibilityId, email: buyerEmail, name: buyerName, profile_json: '{}', ready_count: 0,
        partner_code: clean(body.partnerCode, 40).toUpperCase() || null, top_match_ids_json: '[]' }
    }
    if (product !== 'database') {
      const cap = await capacity(env, { forceFresh: true })
      const existingPrep = await env.DB.prepare(`SELECT * FROM scholarship_orders WHERE feasibility_id = ?
        AND COALESCE(product_id,'bundle') IN ('bundle','upgrade')
        AND (status = 'paid' OR (status = 'awaiting_payment' AND reservation_expires_at > ?)) ORDER BY created_at DESC LIMIT 1`)
        .bind(feasibility.id, new Date().toISOString()).first().catch(() => null)
      if (!existingPrep && cap.remaining <= 0) return json({ ok: false, error: 'All 10 Christmas preparation places are reserved or paid. Database only is still open. No payment was taken.' }, 409, cors)
    }
    const existing = await env.DB.prepare(`SELECT * FROM scholarship_orders
      WHERE COALESCE(product_id,'bundle') = ? AND (account_id = ? OR lower(email) = ?)
        AND environment = ?
        AND (status = 'paid' OR (status = 'awaiting_payment' AND reservation_expires_at > ?))
      ORDER BY created_at DESC LIMIT 1`)
      .bind(product, account?.id || '', buyerEmail, bachs.environment, new Date().toISOString()).first().catch(() => null)
    let reusableExisting = existing
    if (existing?.status === 'awaiting_payment'
      && (Number(existing.amount_minor) !== amountMinor || existing.currency !== price.currency)) {
      // Country or currency changed since the pending checkout opened.
      // Expire that reservation so the buyer is charged the price for
      // their country now, never a stale currency session.
      await env.DB.prepare("UPDATE scholarship_orders SET status='expired', checkout_url=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='awaiting_payment'").bind(existing.id).run().catch(() => {})
      if (existing.execution_order_id) await env.DB.prepare("UPDATE outcome_orders SET status='expired', payment_status='Expired', updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status='Unpaid'").bind(existing.execution_order_id).run().catch(() => {})
      reusableExisting = null
    }
    if (existing?.status === 'paid') {
      return json({ ok: true, alreadyPaid: true, product, orderId: existing.id, executionOrderId: existing.execution_order_id || null,
        next: product === 'database' ? 'Database access is active.' : 'Open your Scholarship Pursuit execution in the Dropimus dashboard.' }, 200, cors)
    }
    const partnerCode = clean(body.partnerCode, 40) || feasibility.partner_code || baseOrder?.partner_code || ''
    const partner = partnerCode ? await partnerForCode(env, partnerCode) : null
    const orderId = reusableExisting?.id || crypto.randomUUID()
    const reference = reusableExisting?.payment_reference || `drp_sch_${crypto.randomUUID().replaceAll('-', '')}`
    const commission = partner ? Math.round(amountMinor * Number(partner.rate_bps || 4000) / 10000) : 0
    if (!reusableExisting) {
      let executionOrderId = null
      if (product !== 'database') {
        executionOrderId = `drp_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`
        const profile = JSON.parse(feasibility.profile_json || '{}')
        const intake = bundleIntakePack(profile, { id: feasibility.id, email: feasibility.email, topMatchIds: JSON.parse(feasibility.top_match_ids_json || '[]') })
        const inputPack = intake.pack
        inputPack.scholarship_bundle.recordCount = scholarshipDataMetrics(records).buyerRecordCount
        inputPack.scholarship_bundle.missingIntakeFacts = intake.missing
        inputPack.scholarship_bundle.purchaseProduct = product
        if (baseOrder) inputPack.scholarship_bundle.baseDatabaseOrderId = baseOrder.id
        await env.DB.prepare(`INSERT INTO outcome_orders
          (id, slug, offer_name, name, email, business, details, currency, pilot_display, deposit_display,
           deposit_minor, checkout_currency, status, payment_status, token_hash, window_days,
           input_pack_json, input_pack_status, account_id, scope_id, scope_name, scope_snapshot_json,
           access_mode, attribution_ref, attribution_source)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'awaiting_payment','Unpaid',?,14,?,?,?,?,?,?,'customer_account',?,?)`)
          .bind(executionOrderId, BUNDLE.executionSlug, BUNDLE.executionName, feasibility.name, feasibility.email,
            `${feasibility.name} pursuit`,
            `Scholarship Pursuit Full Access + Preparation Workflows (${product === 'upgrade' ? `database upgrade, ${priceLabel} difference` : priceLabel}): ${inputPack.scholarship_bundle.recordCount} buyer records for 90 days, guaranteed minimum 10 preparation workflows, submitted minimum 0. Feasibility ${feasibility.id}, ${feasibility.ready_count} qualifying routes after hard gates. Intake ${intake.complete ? 'complete from feasibility answers' : `missing ${intake.missing.join(', ')}`}.`,
            price.currency, priceLabel, priceLabel, amountMinor, price.currency,
            await sha256Hex(crypto.randomUUID()), JSON.stringify(inputPack), intake.complete ? 'complete' : 'missing', account.id,
            BUNDLE.scopeId, BUNDLE.scopeName, JSON.stringify(scopeSnapshot(BUNDLE.executionSlug, BUNDLE.scopeId)),
            partner?.code || null, partner ? 'scholarship_partner' : null).run()
      }
      await env.DB.prepare(`INSERT INTO scholarship_orders
        (id,feasibility_id,email,name,amount_minor,currency,status,account_id,environment,payment_reference,partner_code,commission_minor,commission_status,reservation_expires_at,execution_order_id,top_match_ids_json,product_id,base_order_id)
        VALUES (?,?,?,?,?,?,'awaiting_payment',?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(orderId, feasibility.id, buyerEmail, buyerName, amountMinor, price.currency,
          account?.id || null, bachs.environment, reference, partner?.code || null, commission, partner ? 'pending_payment' : 'not_earned',
          new Date(Date.now() + 30 * 60000).toISOString(), executionOrderId, feasibility.top_match_ids_json || '[]', product, baseOrder?.id || null).run()
    } else if (reusableExisting.checkout_url) {
      return json({ ok: true, product, orderId, amountMinor, currency: price.currency, display: price.display, chargeDisplay: price.chargeDisplay, checkout_url: reusableExisting.checkout_url, reusedPendingSession: true, environment: reusableExisting.environment || bachs.environment }, 200, cors)
    }
    let response
    try {
      response = await fetch(bachs.checkoutSessionsUrl, {
        method: 'POST', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${bachs.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pricing: { currency: price.currency, amount: (amountMinor / 100).toFixed(2) },
          customer: { email: buyerEmail, name: buyerName }, reference,
          metadata: { scholarship_order_id: orderId, feasibility_id: feasibility.id, partner_code: partner?.code || '',
            product_id: product, base_order_id: baseOrder?.id || '', execution_slug: BUNDLE.executionSlug,
            scope_id: product === 'database' ? DATABASE_ACCESS.slug : BUNDLE.scopeId },
          success_url: `https://dropimus.com/scholarships?payment=success&product=${product}&order=${orderId}`,
          cancel_url: `https://dropimus.com/scholarships?payment=cancelled&product=${product}&order=${orderId}`,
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
    return json({ ok: true, product, orderId, amountMinor, currency: price.currency, display: price.display, chargeDisplay: price.chargeDisplay, indicative: price.indicative, checkout_url: checkoutUrl, environment: bachs.environment }, 200, cors)
  }
  if (path === '/api/scholarships/partner-codes' && request.method === 'POST') {
    if (!isAdmin) return json({ ok: false, error: 'Unauthorized' }, 401, cors)
    const body = await readBody(request)
    const code = clean(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
    if (!code || !clean(body.partnerName, 120)) return json({ ok: false, error: 'Code and partner name are required.' }, 400, cors)
    await ensureScholarshipTables(env)
    const kind = body.test === true || body.kind === 'internal_test' ? 'internal_test' : 'partner'
    await env.DB.prepare(`INSERT INTO scholarship_partner_codes (code,partner_name,partner_email,rate_bps,active,kind)
      VALUES (?,?,?,?,1,?) ON CONFLICT(code) DO UPDATE SET partner_name=excluded.partner_name,
      partner_email=excluded.partner_email, rate_bps=excluded.rate_bps, active=1, kind=excluded.kind`)
      .bind(code, clean(body.partnerName, 120), clean(body.partnerEmail, 200) || null, 4000, kind).run()
    return json({ ok: true, code, kind, rateBps: 4000, commissionMinor: commissionFor(), databaseCommissionMinor: commissionFor(DATABASE_ACCESS.priceMinor), upgradeCommissionMinor: commissionFor(DATABASE_ACCESS.upgradePriceMinor), commissionUsdMinor: commissionFor(BUNDLE.usdPriceMinor), databaseCommissionUsdMinor: commissionFor(DATABASE_ACCESS.usdPriceMinor), upgradeCommissionUsdMinor: commissionFor(DATABASE_ACCESS.upgradeUsdPriceMinor), commissionStatusOnPaid: 'pending_delivery_refund_window' }, 200, cors)
  }
  if (path === '/api/scholarships/partner-codes' && request.method === 'GET') {
    if (!isAdmin) return json({ ok: false, error: 'Unauthorized' }, 401, cors)
    await ensureScholarshipTables(env)
    const rows = await env.DB.prepare('SELECT code, partner_name, kind, rate_bps, active, created_at FROM scholarship_partner_codes ORDER BY created_at DESC').all().catch(() => ({ results: [] }))
    return json({ ok: true, codes: rows.results || [] }, 200, cors)
  }
  if (path === '/api/scholarships/partner-codes/disable' && request.method === 'POST') {
    if (!isAdmin) return json({ ok: false, error: 'Unauthorized' }, 401, cors)
    const body = await readBody(request)
    const code = clean(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
    if (!code) return json({ ok: false, error: 'Code is required.' }, 400, cors)
    await ensureScholarshipTables(env)
    const moved = await env.DB.prepare('UPDATE scholarship_partner_codes SET active = 0 WHERE code = ?').bind(code).run()
    return json({ ok: true, code, active: false, changed: Boolean(moved?.meta?.changes) }, 200, cors)
  }
  if (path === '/api/scholarships/admin/fulfilment' && request.method === 'POST') {
    if (!isAdmin) return json({ ok: false, error: 'Unauthorized' }, 401, cors)
    if (!env.DB) return json({ ok: false, error: 'Database is not configured.' }, 503, cors)
    const body = await readBody(request)
    const orderId = clean(body.orderId, 80)
    const minutes = cleanFulfilmentMinutes(body.minutes && typeof body.minutes === 'object' ? body.minutes : body)
    if (!orderId || !minutes) return json({ ok: false, error: 'Order id and whole non-negative minutes per stage are required.' }, 400, cors)
    await ensureScholarshipTables(env)
    const order = await env.DB.prepare('SELECT id, status FROM scholarship_orders WHERE id = ?').bind(orderId).first().catch(() => null)
    if (!order) return json({ ok: false, error: 'Scholarship order not found.' }, 404, cors)
    await env.DB.prepare(`INSERT INTO scholarship_fulfilment_minutes
      (order_id,intake_minutes,matching_minutes,recheck_minutes,application_minutes,essay_minutes,submission_minutes,revision_minutes,support_minutes,total_minutes,notes,recorded_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET
      intake_minutes=excluded.intake_minutes, matching_minutes=excluded.matching_minutes,
      recheck_minutes=excluded.recheck_minutes, application_minutes=excluded.application_minutes,
      essay_minutes=excluded.essay_minutes, submission_minutes=excluded.submission_minutes,
      revision_minutes=excluded.revision_minutes, support_minutes=excluded.support_minutes,
      total_minutes=excluded.total_minutes, notes=excluded.notes, recorded_by=excluded.recorded_by,
      updated_at=CURRENT_TIMESTAMP`)
      .bind(orderId, minutes.intake, minutes.matching, minutes.recheck, minutes.application,
        minutes.essay, minutes.submission, minutes.revision, minutes.support, minutes.total,
        clean(body.notes, 1000), clean(body.recordedBy, 80) || 'admin').run()
    return json({ ok: true, orderId, minutes, totalMinutes: minutes.total }, 200, cors)
  }
  if (path === '/api/scholarships/admin/fulfilment' && request.method === 'GET') {
    if (!isAdmin) return json({ ok: false, error: 'Unauthorized' }, 401, cors)
    await ensureScholarshipTables(env)
    const orderId = clean(url.searchParams.get('orderId'), 80)
    const rows = orderId
      ? await env.DB.prepare('SELECT * FROM scholarship_fulfilment_minutes WHERE order_id = ?').bind(orderId).all().catch(() => ({ results: [] }))
      : await env.DB.prepare('SELECT * FROM scholarship_fulfilment_minutes ORDER BY updated_at DESC LIMIT 100').all().catch(() => ({ results: [] }))
    return json({ ok: true, fulfilment: rows.results || [] }, 200, cors)
  }

  if (path === '/api/scholarships/order-status' && request.method === 'GET') {
    // Checkout success page (Victor, 31 Dec 2026): honest pending,
    // confirmed and failed states. Order id is the unguessable
    // reference from the Bachs success redirect; email is masked.
    if (!env.DB) return json({ ok: false, error: 'Database is not configured.' }, 503, cors)
    await ensureScholarshipTables(env)
    const orderId = clean(url.searchParams.get('order'), 80)
    if (!orderId) return json({ ok: false, error: 'Order reference is required.', code: 'order_required' }, 400, cors)
    const order = await env.DB.prepare('SELECT id, email, product_id, status, amount_minor, currency, paid_at, execution_order_id, environment FROM scholarship_orders WHERE id = ?').bind(orderId).first().catch(() => null)
    if (!order) return json({ ok: false, error: 'Order not found.', code: 'order_not_found' }, 404, cors)
    const product = order.product_id || 'bundle'
    const paid = order.status === 'paid'
    const failed = ['payment_failed', 'expired', 'refunded'].includes(order.status)
    const maskedEmail = String(order.email || '').replace(/^(.).*(@.*)$/, '$1***$2')
    let csvEmailSent = false
    let csvEmailStatus = product === 'database' && paid ? 'not_sent' : null
    let csvEmailReason = null
    let csvEmailAttempts = null
    let csvEmailMessageId = null
    let downloadUrl = null
    if (paid && (!currentBachsEnvironment(env) || order.environment === currentBachsEnvironment(env))) {
      const log = await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(databaseCsvDedupeKey(order.id)).first().catch(() => null) || await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(`database-csv-overview-page:${order.id}`).first().catch(() => null) || await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(`database-csv-download-page:${order.id}`).first().catch(() => null) || await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(`database-csv-downloads:${order.id}`).first().catch(() => null) || await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(`database-csv-direct:${order.id}`).first().catch(() => null) || await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(`database-csv:${order.id}`).first().catch(() => null)
      csvEmailSent = log?.status === 'sent'
      if (product === 'database') { csvEmailStatus = log?.status || 'not_sent'; csvEmailReason = log?.status === 'sent' ? null : (log?.detail || null); csvEmailAttempts = log?.attempts ?? null; csvEmailMessageId = log?.status === 'sent' ? (log?.detail || null) : null }
      const expiresAt = Date.now() + 15 * 60000
      const token = await signedDownloadToken(env, { accountId: null, email: order.email, orderId: order.id, productId: product, expiresAt }).catch(() => null)
      if (token) downloadUrl = csvDownloadUrl(token)
    }
    return json({ ok: true, orderRef: order.id, product, status: paid ? 'confirmed' : failed ? 'failed' : 'pending',
      orderStatus: order.status, maskedEmail, amountMinor: order.amount_minor, currency: order.currency,
      paidAt: order.paid_at || null, executionOrderId: order.execution_order_id || null,
      csvEmailSent, csvEmailStatus, csvEmailReason, csvEmailAttempts, csvEmailMessageId, downloadUrl, recordCount: records.length }, 200, cors)
  }


  if (path === '/api/scholarships/resend-csv' && request.method === 'POST') {
    // Safe resend (Victor, 31 Dec 2026): paid database order only,
    // dedupe log prevents a second copy once sent, failed attempts
    // reclaim. Order id is the unguessable checkout reference.
    if (!env.DB) return json({ ok: false, error: 'Checkout could not be confirmed. Please retry shortly.' }, 503, cors)
    await ensureScholarshipTables(env)
    const body = await readBody(request)
    const orderId = clean(body.order, 80)
    if (!orderId) return json({ ok: false, error: 'Order reference is required.', code: 'order_required' }, 400, cors)
    const order = await env.DB.prepare('SELECT * FROM scholarship_orders WHERE id = ?').bind(orderId).first().catch(() => null)
    if (!order) return json({ ok: false, error: 'Order not found.', code: 'order_not_found' }, 404, cors)
    if ((order.product_id || 'bundle') !== 'database' || order.status !== 'paid') {
      return json({ ok: false, error: 'CSV email is available after a confirmed database payment.', code: 'not_paid_database' }, 409, cors)
    }
    const email = await resendDatabaseCsv(env, order).catch((error) => ({ sent: false, csvEmailStatus: 'failed', csvEmailReason: error?.name || 'database-email-failed' }))
    return json({ ok: Boolean(email.sent), sent: Boolean(email.sent), duplicate: Boolean(email.duplicate),
      csvEmailStatus: email.csvEmailStatus, csvEmailReason: email.csvEmailReason, csvEmailAttempts: email.attempts ?? null,
      csvEmailMessageId: email.messageId || null, code: email.code || undefined,
      error: email.sent ? undefined : (email.error || 'CSV email could not be sent yet. Use the download button below, or tap resend again shortly.') },
      email.sent ? 200 : (email.httpStatus || 502), cors)
  }

  const account = await buyerFromRequest(request, env)
  const entitlement = await entitlementFor(env, account)
  if (path === '/api/scholarships/me' && request.method === 'GET') {
    const pricing = scholarshipPricing(request)
    const upgrade = scholarshipPrice('upgrade', pricing.country)
    return json({ ok: true, account: account ? { email: account.email, name: account.name } : null,
      country: pricing.country, chargeCurrency: pricing.chargeCurrency, displayCurrency: pricing.displayCurrency, indicative: pricing.indicative,
      pricing: { database: pricing.database, bundle: pricing.bundle, upgrade: pricing.upgrade },
      entitlement: entitlement ? { status: entitlement.status, productId: entitlement.product_id || 'bundle', activatedAt: entitlement.activated_at, expiresAt: entitlement.expires_at, executionOrderId: entitlement.execution_order_id || null,
        upgradeAvailable: (entitlement.product_id || 'bundle') === 'database', upgradePriceMinor: upgrade.amountMinor, upgradeCurrency: upgrade.currency, upgradeDisplay: upgrade.display, upgradeChargeDisplay: upgrade.chargeDisplay } : null,
      database: publicDatabase(cachedScholarshipMetrics(records).totalRoutes, pricing.country),
      bundle: publicBundle(cachedScholarshipMetrics(records).totalRoutes, pricing.country),
      offers: [publicDatabase(cachedScholarshipMetrics(records).totalRoutes, pricing.country), publicBundle(cachedScholarshipMetrics(records).totalRoutes, pricing.country)],
      dataMetrics: cachedScholarshipMetrics(records), terms: bundleTerms(cachedScholarshipMetrics(records), pricing.country), databaseTerms: databaseTerms(cachedScholarshipMetrics(records), pricing.country), capacity: await capacity(env) }, 200, cors)
  }
  if (!account) return json({ ok: false, error: 'Log in to Dropimus to open scholarship access.' }, 401, cors)
  if (!entitlement) return json({ ok: false, error: 'No active scholarship database access on this account.', code: 'no_entitlement' }, 403, cors)
  if (path === '/api/scholarships/download-link' && request.method === 'GET') {
    await chargeReadBudget(env, 3).catch(() => {})
    const expiresAt = Date.now() + 15 * 60000
    const token = await signedDownloadToken(env, { accountId: account.id, email: account.email, orderId: entitlement.order_id, productId: entitlement.product_id || 'bundle', expiresAt })
    if (!token) return json({ ok: false, error: 'Download signing is not configured.' }, 503, cors)
    return json({ ok: true, downloadUrl: csvDownloadUrl(token), expiresAt: new Date(expiresAt).toISOString(), recordCount: records.length, format: 'csv', watermarked: true }, 200, cors)
  }
  if (path === '/api/scholarships/search' && request.method === 'GET' && (entitlement.product_id || 'bundle') === 'database') {
    return json({ ok: false, error: 'Database only is a watermarked CSV download. Use the download link, or upgrade for dashboard search and preparation.', code: 'csv_only', downloadLinkPath: '/api/scholarships/download-link' }, 403, cors)
  }
  if (path === '/api/scholarships/search' && request.method === 'GET') { await chargeReadBudget(env, 10).catch(() => {}) // static indexed dataset; D1 only session+entitlement+saved, indexed, ~10 rows. Paid buyer never blocked.
    const filters = Object.fromEntries(url.searchParams)
    const buyer = buyerRecords(records); buyer.index = records.index
    const all = filterRecords(buyer, filters).filter((r) => !isPastExactDeadline(r))
    const page = Math.max(1, Number(filters.page) || 1); const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize) || 24))
    const saved = await savedIds(env, account.id)
    return json({ ok: true, total: all.length, page, pageSize, facets: ['critical', 'emergency'].includes(lastBudgetLevel(env)) ? {} : cachedFacets(records), readBudgetLevel: lastBudgetLevel(env),
      records: all.slice((page - 1) * pageSize, page * pageSize).map((r) => ({ ...publicRecord(r), saved: saved.has(r.id), watermark: personalWatermark(account.email) })) }, 200, cors)
  }
  const detail = path.match(/^\/api\/scholarships\/records\/([^/]+)$/)
  if (detail && request.method === 'GET') {
    const record = records.index?.byId.get(decodeURIComponent(detail[1])) || records.find((r) => r.id === decodeURIComponent(detail[1]))
    if (!record) return json({ ok: false, error: 'Scholarship record not in the database.' }, 404, cors)
    const saved = await savedIds(env, account.id)
    return json({ ok: true, record: { ...publicRecord(record), saved: saved.has(record.id), watermark: personalWatermark(account.email) } }, 200, cors)
  }
  if (path === '/api/scholarships/alerts' && request.method === 'GET') {
    const saved = await savedIds(env, account.id)
    return json({ ok: true, windowDays: 30, alerts: deadlineAlerts(records, saved), note: 'In-product deadline alerts for saved routes with an exact deadline. No email alert is promised.' }, 200, cors)
  }
  if (path === '/api/scholarships/saved' && request.method === 'GET') {
    const saved = await savedIds(env, account.id)
    return json({ ok: true, records: records.filter((r) => saved.has(r.id)).map((r) => ({ ...publicRecord(r), saved: true, watermark: personalWatermark(account.email) })) }, 200, cors)
  }
  if (path === '/api/scholarships/saved' && request.method === 'POST') {
    const body = await readBody(request); const id = clean(body.scholarshipId, 80)
    if (!records.some((r) => r.id === id)) return json({ ok: false, error: 'Scholarship record not in the buyer database.' }, 404, cors)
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

const DATABASE_CSV_ATTACHMENT_MAX_BYTES = 8 * 1024 * 1024
function base64Bytes(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(binary)
}

export async function resendDatabaseCsv(env, order) {
  const log = await env.DB.prepare("SELECT status, detail, attempts, updated_at, created_at FROM email_send_log WHERE dedupe_key = ?").bind(databaseCsvDedupeKey(order.id)).first().catch(() => null)
  if (log?.status === 'sent') return { sent: true, duplicate: true, csvEmailStatus: 'sent', csvEmailReason: null, attempts: log.attempts ?? null, messageId: log.detail || null }
  if (Number(log?.attempts || 0) >= 6) return { sent: false, csvEmailStatus: 'failed', csvEmailReason: log?.detail || 'resend_limit', attempts: log.attempts, code: 'resend_limit', httpStatus: 429, error: 'Email resend limit reached for this order. Use the download button or contact support with your order reference.' }
  const last = Date.parse(log?.updated_at || log?.created_at || '')
  if (log?.status === 'failed' && Number.isFinite(last) && Date.now() - last < 30000) {
    return { sent: false, csvEmailStatus: 'failed', csvEmailReason: log.detail || 'resend_cooldown', attempts: log.attempts ?? null, code: 'resend_cooldown', httpStatus: 429, error: 'Please wait a few seconds before resending.' }
  }
  const email = await databaseCsvEmail(env, order).catch((error) => ({ sent: false, reason: error?.name || 'database-email-failed' }))
  const after = await env.DB.prepare("SELECT status, detail, attempts FROM email_send_log WHERE dedupe_key = ?").bind(databaseCsvDedupeKey(order.id)).first().catch(() => null)
  return { sent: Boolean(email.sent), duplicate: Boolean(email.duplicate), csvEmailStatus: email.sent ? 'sent' : 'failed',
    csvEmailReason: email.sent ? null : (after?.detail || email.reason || 'failed'), attempts: after?.attempts ?? null,
    messageId: email.messageId || (after?.status === 'sent' ? after.detail : null) || null }
}

export async function databaseCsvEmail(env, order) {
  try { return await databaseCsvEmailInner(env, order) } catch (error) {
    const reason = `csv-build-${error?.name || 'failed'}:${String(error?.message || '').slice(0,160)}`
    await env.DB?.prepare(`INSERT INTO email_send_log (dedupe_key,email,kind,status,detail,attempts,updated_at) VALUES (?,?, 'payment','failed',?,1,CURRENT_TIMESTAMP) ON CONFLICT(dedupe_key) DO UPDATE SET status=CASE WHEN email_send_log.status='sent' THEN 'sent' ELSE 'failed' END, detail=CASE WHEN email_send_log.status='sent' THEN email_send_log.detail ELSE excluded.detail END, attempts=COALESCE(email_send_log.attempts,0)+1, updated_at=CURRENT_TIMESTAMP`).bind(databaseCsvDedupeKey(order.id), String(order.email||'').toLowerCase(), reason).run().catch(() => {})
    return { sent: false, reason }
  }
}
async function databaseCsvEmailInner(env, order) {
  const records = await scholarshipRecords()
  const csv = scholarshipCsv(records, { email: order.email, orderId: order.id })
  const expiresAt = Date.now() + DATABASE_ACCESS.accessDays * 86400000
  const token = await signedDownloadToken(env, { accountId: order.account_id || null, email: order.email, orderId: order.id, productId: 'database', expiresAt })
  const downloadUrl = token ? csvDownloadUrl(token) : null
  // Brevo rejects the .csv.gz attachment (proven live 31 Dec 2026:
  // attachment attempt failed, link-only fallback delivered). Send
  // link-only first time, one quota call per buyer, signed 90 days.
  const attachment = null
  void csv
  const count = records.length.toLocaleString('en-NG')
  const text = [
    `Your Dropimus scholarship database is ready.`, '',
    `${count} labelled scholarship routes, personal watermarked CSV.`,
    attachment ? `Attached: dropimus-scholarships-${records.length}.csv.gz. Unzip it to open the CSV.` : 'Tap Download CSV. Your download starts automatically, no dashboard sign-in. If a download page opens, wait for it to start and do not tap again while it is starting, that can create a duplicate.',
    downloadUrl ? `Direct CSV download, no dashboard sign-in, signed for 90 days: ${downloadUrl}\nIf the download does not start automatically, tap Download again on the page once it unlocks.` : 'Open Dropimus scholarships and request a fresh download link if the attachment does not open.',
    '', `Order: ${order.id}`,
    'Personal use only. Every row is watermarked to this email and order. No resale or republication.',
    'Confirm eligibility and deadlines on the official page. No award is guaranteed.', '', 'Dropimus',
  ].join('\n')
  const esc = (v) => String(v || '').replace(/[<>&"]/g, '')
  const html = `<div style="font-family:Arial,sans-serif;background:#FFFFFF;padding:32px"><div style="max-width:560px;margin:auto;padding-top:24px"><p style="letter-spacing:2px;font-size:12px;color:#4055E8">DROPIMUS</p><h1 style="font-size:28px;color:#090A0D">Your scholarship database is ready</h1><p>${count} labelled scholarship routes, personal watermarked CSV.</p><p>${attachment ? `Attached as <b>dropimus-scholarships-${records.length}.csv.gz</b>. Unzip it to open the CSV.` : 'Tap Download CSV. Your download starts automatically, no dashboard sign-in. If a download page opens, wait for it to start and do not tap again while it is starting, that can create a duplicate.'}</p>${downloadUrl ? `<p><a href="${esc(downloadUrl)}" style="display:inline-block;background:#4055E8;color:#FFFFFF;padding:14px 22px;text-decoration:none;font-weight:bold">Download CSV</a></p><p style="color:rgba(9,10,13,.67)">If the download does not start automatically, tap Download again on the page once it unlocks. Signed link valid for 90 days while access is active.</p>` : ''}<p><b>Order:</b> ${esc(order.id)}</p><p style="color:rgba(9,10,13,.67)">Personal use only. Every row is watermarked to this email and order. Confirm eligibility and deadlines on the official page.</p></div></div>`
  let result = await sendTransactionalEmail(env, {
    toEmail: order.email, toName: order.name,
    subject: `Dropimus: your ${count} scholarship routes CSV`,
    text, html, kind: 'payment', dedupeKey: databaseCsvDedupeKey(order.id), attachment,
  })
  let usedAttachment = Boolean(attachment)
  if (!result.sent && attachment && /^brevo-4/.test(result.reason || '')) {
    // Attachment rejected: deliver the signed link without it rather
    // than leaving a paid buyer with no email at all.
    const linkText = text.replace(/Attached:.*\n/, 'Use the signed download link below to get your CSV.\n')
    const linkHtml = html.replace(/<p>Attached as.*?<\/p>/, '<p>Use the signed download link below to get your CSV.</p>')
    result = await sendTransactionalEmail(env, {
      toEmail: order.email, toName: order.name,
      subject: `Dropimus: your ${count} scholarship routes CSV`,
      text: linkText, html: linkHtml, kind: 'payment', dedupeKey: databaseCsvDedupeKey(order.id), attachment: null,
    })
    usedAttachment = false
  }
  return { ...result, attachment: usedAttachment, downloadLink: Boolean(downloadUrl), recordCount: records.length }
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
      (id,order_id,account_id,email,status,activated_at,expires_at,execution_order_id,product_id) VALUES (?,?,?,?, 'active',?,?,?,?)
      ON CONFLICT(order_id) DO UPDATE SET account_id=COALESCE(scholarship_entitlements.account_id,excluded.account_id),
      execution_order_id=COALESCE(scholarship_entitlements.execution_order_id,excluded.execution_order_id),
      product_id=excluded.product_id, status='active', updated_at=CURRENT_TIMESTAMP`)
      .bind(crypto.randomUUID(), order.id, account?.id || null, order.email, now, accessExpiry(now), order.execution_order_id || null, order.product_id || 'bundle').run()
    if (order.execution_order_id) {
      await env.DB.prepare(`UPDATE outcome_orders SET payment_status='Successful', status='queued',
        paid_at=COALESCE(paid_at,?), account_id=COALESCE(account_id,?), updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .bind(now, account?.id || null, order.execution_order_id).run().catch(() => {})
    }
    const email = (order.product_id || 'bundle') === 'database'
      ? await databaseCsvEmail(env, order).catch((error) => ({ sent: false, reason: error?.name || 'database-email-failed' }))
      : null
    return { matched: true, applied: true, changed: Boolean(moved?.meta?.changes), ...(email ? { email } : {}) }
  }
  if (['collection.refunded', 'refund.succeeded', 'collection.refund_succeeded'].includes(body.type) || event.status === 'REFUNDED') {
    await env.DB.batch([
      env.DB.prepare("UPDATE scholarship_orders SET status='refunded', refunded_at=CURRENT_TIMESTAMP, commission_status='clawed_back', updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id),
      env.DB.prepare("UPDATE scholarship_entitlements SET status='revoked', updated_at=CURRENT_TIMESTAMP WHERE order_id=?").bind(order.id),
      ...(order.execution_order_id ? [env.DB.prepare("UPDATE outcome_orders SET payment_status='Refunded', status='refunded', updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.execution_order_id)] : []),
    ])
    return { matched: true, applied: true, refunded: true }
  }
  if (body.type === 'collection.failed') {
    await env.DB.prepare("UPDATE scholarship_orders SET status='payment_failed', updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='awaiting_payment'").bind(order.id).run()
    return { matched: true, applied: true }
  }
  return { matched: true, applied: false }
}
