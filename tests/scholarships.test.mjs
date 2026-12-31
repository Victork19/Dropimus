import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  BUNDLE, DATABASE_ACCESS, accessExpiry, assessFeasibility, cleanFulfilmentMinutes, commissionFor,
  deadlineAlerts, facetsFor, filterRecords, fulfilmentTotal, handleScholarships,
  isAccessActive, personalWatermark, scholarshipPaymentEvent, scholarshipPrice, scholarshipRecords,
} from '../worker/scholarships.js'

test('bundle maths and 90 day access', () => {
  assert.equal(BUNDLE.priceMinor, 1490000)
  assert.equal(commissionFor(), 596000)
  assert.equal(BUNDLE.priceMinor - commissionFor(), 894000)
  assert.equal(accessExpiry('2026-12-30T00:00:00.000Z'), '2027-03-30T00:00:00.000Z')
  assert.equal(isAccessActive({ status: 'active', expires_at: '2027-03-30T00:00:00.000Z' }, new Date('2027-03-29T00:00:00Z')), true)
  assert.equal(isAccessActive({ status: 'active', expires_at: '2027-03-30T00:00:00.000Z' }, new Date('2027-03-31T00:00:00Z')), false)
})

test('embedded database ships 15204 non-closed routes, generated strict counts, with facets', async () => {
  const records = await scholarshipRecords()
  assert.equal(records.length, 15204)
  assert.equal(BUNDLE.recordCount, 15204, 'recordCount is the shipped route count')
  assert.equal(BUNDLE.shippedRecordCount, 15204)
  assert.equal(new Set(records.map((r) => r.id)).size, 15204)
  const heldStrengths = ['official_source_gathered_url_check_stopped', 'listing_seen_not_individually_checked', 'historical_closed_flag']
  const heldFlags = ['verification_url_check_stopped', 'detail_url_not_individually_checked', 'historical_closed_evidence_but_live_flag']
  assert.ok(records.every((r) => !heldStrengths.includes(r.verificationStrength)))
  assert.ok(records.every((r) => r.applicationState !== 'historical_closed_evidence'))
  assert.ok(records.every((r) => !r.qualityFlags.some((f) => heldFlags.includes(f))))
  assert.ok(records.every((r) => r.officialUrl.startsWith('http')))
  const facets = facetsFor(records)
  assert.ok(facets.levels.some((f) => f.value === 'masters'))
  assert.ok(facets.countries.length > 20)
})

test('search filters and feasibility gate', async () => {
  const records = await scholarshipRecords()
  const masters = filterRecords(records, { level: 'masters' })
  assert.equal(masters.length, 4640)
  assert.ok(masters.every((r) => r.levels.includes('masters')))
  const generic = assessFeasibility(records, { level: 'masters' })
  assert.equal(generic.feasible, false, 'deciding facts are hard gates')
  assert.equal(generic.applicationReadyCount, 0)
  assert.deepEqual(generic.missingDecidingFacts, ['currentQualification', 'citizenship', 'englishTest', 'documentsReady', 'constraints'])
  const profile = { level: 'masters', field: 'engineering_technology', countries: [], citizenship: 'Nigeria', englishTest: 'IELTS 6.5', documentsReady: true, constraints: 'none', currentQualification: 'BSc Engineering, Second Class Upper' }
  const feasible = assessFeasibility(records, profile)
  assert.equal(feasible.feasible, true)
  assert.ok(feasible.applicationReadyCount >= 10, String(feasible.applicationReadyCount))
  assert.equal(feasible.topMatches.length, 10)
  assert.ok(feasible.topMatches.every((m) => m.masked && !('officialUrl' in m)), 'prepayment matches masked')
  const impossible = assessFeasibility(records, { ...profile, countries: ['No Such Country'] })
  assert.equal(impossible.feasible, false)
  assert.equal(impossible.applicationReadyCount, 0)
})

test('public demo is capped and full search requires entitlement', async () => {
  const demo = await handleScholarships(
    new Request('https://dropimus.com/api/scholarships/demo'),
    {}, new URL('https://dropimus.com/api/scholarships/demo'), {},
  )
  const demoData = await demo.json()
  assert.equal(demo.status, 200)
  assert.ok(demoData.records.length <= 12)
  const search = await handleScholarships(
    new Request('https://app.dropimus.com/api/scholarships/search'),
    {}, new URL('https://app.dropimus.com/api/scholarships/search'), {},
  )
  assert.equal(search.status, 401)
})

test('listing, migration and webhook wiring are present', async () => {
  const [app, worker, migration, page] = await Promise.all([
    readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../worker/index.js', import.meta.url), 'utf8'),
    readFile(new URL('../migrations/0052_scholarship_bundle.sql', import.meta.url), 'utf8'),
    readFile(new URL('../src/scholarships.tsx', import.meta.url), 'utf8'),
  ])
  assert.match(app, /ScholarshipsPage/)
  assert.match(worker, /scholarshipPaymentEvent/)
  assert.match(worker, /api\/scholarships/)
  assert.match(migration, /scholarship_entitlements/)
  assert.match(page, /SCHOLARSHIP_PRICE_LABELS\.bundle/)
  assert.match(page, /Database only/)
  assert.match(page, /SCHOLARSHIP_PRICE_LABELS\.database/)
  assert.match(page, /Feasibility first|Check my routes/)
  assert.doesNotMatch(page, /1,565|10,216 fully funded/)
})


test('fulfilment minutes, deadline alerts and watermark', async () => {
  const minutes = cleanFulfilmentMinutes({ intake: 15, matching: 30, recheck: 45, application: 120, essay: 90, submission: 30, revision: 40, support: 20 })
  assert.equal(minutes.total, 390)
  assert.equal(fulfilmentTotal(minutes), 390)
  assert.equal(cleanFulfilmentMinutes({ intake: -1 }), null)
  assert.equal(cleanFulfilmentMinutes({ essay: 1.5 }), null)
  const records = await scholarshipRecords()
  const dated = records.find((r) => r.deadlineDate)
  const now = new Date(new Date(`${dated.deadlineDate}T00:00:00Z`).getTime() - 10 * 86400000)
  const alerts = deadlineAlerts(records, new Set([dated.id]), now)
  assert.equal(alerts.length, 1)
  assert.ok(alerts[0].daysLeft >= 10 && alerts[0].daysLeft <= 11)
  assert.equal(deadlineAlerts(records, new Set(), now).length, 0)
  assert.match(personalWatermark('Buyer@Example.com'), /buyer@example\.com/)
})

test('guest email-code account creation is wired for feasible scholarship guests', async () => {
  const [worker, page] = await Promise.all([
    readFile(new URL('../worker/executions.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/scholarships.tsx', import.meta.url), 'utf8'),
  ])
  assert.match(worker, /scholarship_feasibility WHERE lower\(email\) = \? AND feasible = 1/)
  assert.match(worker, /scholarship_orders WHERE lower\(email\) = \? AND status = 'paid'/)
  assert.match(page, /Create account/)
  assert.match(page, /api\/executions\/account\/code\/verify/)
  assert.match(page, /scholarship-counts/)
  assert.doesNotMatch(page, /1,465 live|strict-classified, verified/)
  assert.doesNotMatch(page, /1,548|deadline alerts by email|email alerts/i)
})

// Minimal in-memory D1 double for the scholarship routes only.
function fakeDb(seed = {}) {
  const tables = {
    feasibility: [], partners: [], orders: [], entitlements: [], saved: [], fulfilment: [], executionOrders: [],
    account: seed.account || null, sessionHash: seed.sessionHash || null, emailLog: new Map(),
  }
  const stmt = (sql) => ({
    sql, args: [],
    bind(...args) { this.args = args; return this },
    async first() {
      const a = this.args
      if (/PRAGMA table_info\(scholarship_partner_codes\)/.test(sql)) return null
      if (/FROM buyer_sessions/.test(sql)) return tables.sessionHash === a[0] ? tables.account : null
      if (/COUNT\(\*\).*scholarship_orders/s.test(sql)) return { count: tables.orders.filter((o) => ['bundle','upgrade'].includes(o.product_id || 'bundle') && o.status === 'paid' && (!/environment = \?/.test(sql) || o.environment === a[a.length - 1])).length }
      if (/JOIN scholarship_entitlements e/.test(sql) && /o\.id = \?/.test(sql)) return tables.orders.find((o) => o.id === a[0] && o.status === 'paid' && o.environment === a[2] && tables.entitlements.some((e) => e.order_id === o.id && e.status === 'active')) || null
      if (/JOIN scholarship_entitlements e/.test(sql) && /o\.product_id = 'database'/.test(sql)) return tables.orders.find((o) => o.product_id === 'database' && o.status === 'paid' && o.environment === a[1] && tables.entitlements.some((e) => e.order_id === o.id && e.status === 'active')) || null
      if (/FROM scholarship_orders\s+WHERE COALESCE\(product_id/.test(sql)) return tables.orders.find((o) => (o.product_id || 'bundle') === a[0] && (o.account_id === a[1] || o.email === a[2]) && o.environment === a[3] && (o.status === 'paid' || o.status === 'awaiting_payment')) || null
      if (/FROM scholarship_partner_codes WHERE code/.test(sql)) return tables.partners.find((r) => r.code === a[0] && r.active === 1) || null
      if (/FROM scholarship_feasibility WHERE id/.test(sql)) return tables.feasibility.find((r) => r.id === a[0] && r.feasible === 1) || null
      if (/FROM scholarship_orders WHERE feasibility_id/.test(sql)) return tables.orders.find((o) => o.feasibility_id === a[0]) || null
      if (/FROM scholarship_orders WHERE id = \? OR payment_reference/.test(sql)) return tables.orders.find((o) => o.id === a[0] || o.payment_reference === a[1] || o.provider_reference === a[2]) || null
      if (/FROM scholarship_orders WHERE id = \?/.test(sql)) return tables.orders.find((o) => o.id === a[0]) || null
      if (/FROM email_send_log/.test(sql)) return tables.emailLog.get(a[0]) || null
      if (/FROM buyer_accounts/.test(sql)) return tables.account
      if (/FROM scholarship_entitlements/.test(sql)) return tables.entitlements.find((e) => e.status === 'active' && (!/JOIN scholarship_orders o/.test(sql) || tables.orders.some((o) => o.id === e.order_id && o.environment === a[0]))) || null
      if (/UPDATE email_quota_counters/.test(sql)) return { count: 1 }
      if (/INSERT INTO rate_limits/.test(sql)) return { count: 1 }
      if (/COUNT\(\*\).*scholarship_saved_routes/s.test(sql)) return { count: tables.saved.length }
      return null
    },
    async all() {
      if (/PRAGMA/.test(sql)) return { results: [{ name: 'kind' }] }
      if (/FROM scholarship_partner_codes ORDER/.test(sql)) return { results: tables.partners }
      if (/FROM scholarship_fulfilment_minutes/.test(sql)) return { results: tables.fulfilment }
      if (/FROM scholarship_saved_routes/.test(sql)) return { results: tables.saved }
      return { results: [] }
    },
    async run() {
      const a = this.args
      if (/INSERT INTO scholarship_feasibility/.test(sql)) tables.feasibility.push(sql.includes(',0,0,')
        ? { id: a[0], email: a[1], name: a[2], profile_json: a[3], feasible: 0, ready_count: 0, partner_code: a[4], expires_at: a[5], top_match_ids_json: '[]' }
        : { id: a[0], email: a[1], name: a[2], profile_json: a[3], feasible: a[4], ready_count: a[5], partner_code: a[6], expires_at: a[7], top_match_ids_json: a[8] })
      else if (/INSERT INTO outcome_orders/.test(sql)) tables.executionOrders.push({ id: a[0], slug: a[1], offer_name: a[2], email: a[4], deposit_minor: a[10], status: 'awaiting_payment', payment_status: 'Unpaid', account_id: a[15], scope_id: a[16], attribution_ref: a[19] })
      else if (/UPDATE outcome_orders SET payment_status='Successful'/.test(sql)) { const o = tables.executionOrders.find((x) => x.id === a[2]); if (o) { o.payment_status = 'Successful'; o.status = 'queued' } }
      else if (/UPDATE outcome_orders SET payment_status='Refunded'/.test(sql)) { const o = tables.executionOrders.find((x) => x.id === a[a.length - 1]); if (o) { o.payment_status = 'Refunded'; o.status = 'refunded'; o.refunded_minor = a[0] } }
      else if (/INSERT INTO scholarship_partner_codes/.test(sql)) {
        const existing = tables.partners.find((r) => r.code === a[0])
        const row = { code: a[0], partner_name: a[1], partner_email: a[2], rate_bps: a[3], active: 1, kind: a[4] }
        if (existing) Object.assign(existing, row); else tables.partners.push(row)
      }
      else if (/UPDATE scholarship_partner_codes SET active = 0/.test(sql)) { const r = tables.partners.find((x) => x.code === a[0]); if (r) r.active = 0; return { meta: { changes: r ? 1 : 0 } } }
      else if (/INSERT INTO scholarship_orders/.test(sql)) tables.orders.push({ id: a[0], feasibility_id: a[1], email: a[2], name: a[3], amount_minor: a[4], currency: a[5], status: 'awaiting_payment', account_id: a[6], environment: a[7], payment_reference: a[8], partner_code: a[9], commission_minor: a[10], commission_status: a[11], execution_order_id: a[13], top_match_ids_json: a[14], product_id: a[15], base_order_id: a[16], token_version: 1, success_token_version: 2, refunded_minor: 0, bachs_charge_id: null })
      else if (/UPDATE scholarship_orders SET provider_reference/.test(sql)) { const o = tables.orders.find((x) => x.id === a[2]); o.provider_reference = a[0]; o.checkout_url = a[1] }
      else if (/UPDATE scholarship_orders SET status='paid'/.test(sql)) { const o = tables.orders.find((x) => x.id === a[3]); if (o.status !== 'paid') o.token_version = o.success_token_version ?? ((o.token_version || 1) + 1); o.status = 'paid'; o.bachs_charge_id = o.bachs_charge_id || a[2]; o.commission_status = o.partner_code ? 'pending_delivery_refund_window' : 'not_earned'; o.commission_due_at = a[1]; return { meta: { changes: 1 } } }
      else if (/UPDATE scholarship_orders SET\s+token_version/.test(sql)) { const o = tables.orders.find((x) => x.id === a[0] && x.status === 'awaiting_payment'); if (!o) return { meta: { changes: 0 } }; const base = o.success_token_version ?? (o.token_version || 1); o.token_version = base + 1; o.success_token_version = base + 2; return { meta: { changes: 1 } } }
      else if (/UPDATE scholarship_orders SET refunded_minor/.test(sql)) { const o = tables.orders.find((x) => x.id === a[1]); if (o) { o.refunded_minor = a[0]; if (o.partner_code) o.commission_status = 'clawback_pending' } }
      else if (/INSERT INTO scholarship_entitlements/.test(sql)) tables.entitlements.push({ id: a[0], order_id: a[1], account_id: a[2], email: a[3], status: 'active', activated_at: a[4], expires_at: a[5], execution_order_id: a[6], product_id: a[7] })
      else if (/UPDATE scholarship_orders SET status='refunded'/.test(sql)) { const o = tables.orders.find((x) => x.id === a[a.length - 1]); o.status = 'refunded'; o.refunded_minor = a[0]; o.commission_status = 'clawed_back' }
      else if (/UPDATE scholarship_entitlements SET status='revoked'/.test(sql)) { const e = tables.entitlements.find((x) => x.order_id === a[0]); if (e) e.status = 'revoked' }
      else if (/INSERT INTO scholarship_fulfilment_minutes/.test(sql)) tables.fulfilment.push({ order_id: a[0], total_minutes: a[9] })
      else if (/INSERT OR IGNORE INTO email_send_log/.test(sql)) { if (tables.emailLog.has(a[0])) return { meta: { changes: 0 } }; tables.emailLog.set(a[0], { status: 'claimed', attempts: 1, detail: null, updated_at: new Date(Date.now()-60000).toISOString() }) }
      else if (/UPDATE email_send_log SET status='claimed'/.test(sql)) { const r = tables.emailLog.get(a[0]); if (!r || r.status !== 'failed') return { meta: { changes: 0 } }; r.status='claimed'; r.attempts=(r.attempts||0)+1; r.detail=null }
      else if (/UPDATE email_send_log SET status='failed'/.test(sql)) { const r = tables.emailLog.get(a[1]); if (r) { r.status='failed'; r.detail=a[0]; r.updated_at=new Date(Date.now()-60000).toISOString() } }
      else if (/UPDATE email_send_log SET status = 'sent'/.test(sql)) { const r = tables.emailLog.get(a[1]); if (r) { r.status='sent'; r.detail=a[0] } }
      else if (/DELETE FROM email_send_log/.test(sql)) tables.emailLog.delete(a[0])
      else if (/INSERT OR IGNORE INTO scholarship_saved_routes/.test(sql)) tables.saved.push({ scholarship_id: a[1] })
      return { meta: { changes: 1 } }
    },
  })
  return { tables, prepare: stmt, batch: async (items) => { for (const item of items) await item.run() } }
}
const sha256 = async (value) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map((b) => b.toString(16).padStart(2, '0')).join('')
const callScholarships = (env, path, { method = 'GET', body, admin = false, cookie, country = 'NG' } = {}) => handleScholarships(
  new Request(`https://dropimus.com${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: 'https://dropimus.com', 'x-dropimus-buyer': '1', 'cf-ipcountry': country, ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }), env, new URL(`https://dropimus.com${path}`), {}, admin)

test('buyer journey: internal test partner, sandbox checkout, webhook entitlement, commission, fulfilment, refund', async () => {
  const account = { id: 'buyer_test', email: 'guest@example.com', name: 'Guest Buyer' }
  const db = fakeDb({ account, sessionHash: await sha256('test-session-token') })
  const env = { DB: db, BACHS_API_KEY: 'sk_sandbox_unit_test', VALUE_SEQUENCE_HOLDS: '0' }
  const cookie = 'dropimus_buyer=test-session-token'

  const created = await (await callScholarships(env, '/api/scholarships/partner-codes', {
    method: 'POST', admin: true, body: { code: 'INTERNAL-TEST-40', partnerName: 'Internal test only', test: true },
  })).json()
  assert.equal(created.kind, 'internal_test')
  assert.equal(created.commissionMinor, 596000)

  const feasibility = await (await callScholarships(env, '/api/scholarships/feasibility', {
    method: 'POST', body: { name: 'Guest Buyer', email: 'guest@example.com', level: 'masters', field: 'engineering_technology', countries: [], citizenship: 'Nigeria', englishTest: 'IELTS 6.5', documentsReady: true, constraints: 'none', currentQualification: 'BSc Engineering, Second Class Upper', partnerCode: 'INTERNAL-TEST-40' },
  })).json()
  assert.equal(feasibility.feasible, true)
  assert.ok(feasibility.applicationReadyCount >= 10, String(feasibility.applicationReadyCount))
  assert.equal(feasibility.partner.code, 'INTERNAL-TEST-40')

  const realFetch = globalThis.fetch
  let bachsUrl = ''
  globalThis.fetch = async (url) => { bachsUrl = String(url); return Response.json({ data: { checkout_id: 'chk_test', checkout_url: 'https://sandbox.bachs.io/checkout/chk_test' } }) }
  try {
    const checkout = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', cookie, body: { feasibilityId: feasibility.feasibilityId },
    })).json()
    assert.equal(checkout.ok, true)
    assert.equal(checkout.environment, 'sandbox')
    assert.match(bachsUrl, /sandbox-api\.bachs\.io/)
    const order = db.tables.orders[0]
    assert.equal(order.commission_minor, 596000)
    assert.equal(db.tables.executionOrders.length, 1)
    assert.equal(db.tables.executionOrders[0].slug, 'scholarship-operator')
    assert.equal(db.tables.executionOrders[0].scope_id, 'scholarship-full-access-applications')
    assert.equal(db.tables.executionOrders[0].attribution_ref, 'INTERNAL-TEST-40')
    assert.equal(order.execution_order_id, db.tables.executionOrders[0].id)
    assert.equal(JSON.parse(order.top_match_ids_json).length, 10)
    assert.equal(order.commission_status, 'pending_payment')

    const paid = await scholarshipPaymentEvent(env,
      { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '14900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
    assert.equal(paid.applied, true)
    assert.equal(order.status, 'paid')
    assert.equal(order.commission_status, 'pending_delivery_refund_window')
    assert.ok(order.commission_due_at > new Date().toISOString())
    assert.equal(db.tables.entitlements[0].status, 'active')
    assert.equal(db.tables.entitlements[0].execution_order_id, db.tables.executionOrders[0].id)
    assert.equal(db.tables.executionOrders[0].payment_status, 'Successful')
    assert.equal(db.tables.executionOrders[0].status, 'queued')

    const fulfilment = await (await callScholarships(env, '/api/scholarships/admin/fulfilment', {
      method: 'POST', admin: true,
      body: { orderId: order.id, minutes: { intake: 15, matching: 30, recheck: 45, application: 120, essay: 90, submission: 30, revision: 40, support: 20 } },
    })).json()
    assert.equal(fulfilment.totalMinutes, 390)

    const refunded = await scholarshipPaymentEvent(env, { type: 'collection.refunded' }, { status: 'REFUNDED', amount: '14900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
    assert.equal(refunded.refunded, true)
    assert.equal(order.commission_status, 'clawed_back')
    assert.equal(db.tables.entitlements[0].status, 'revoked')
    assert.equal(db.tables.executionOrders[0].payment_status, 'Refunded')
  } finally { globalThis.fetch = realFetch }

  const disabled = await (await callScholarships(env, '/api/scholarships/partner-codes/disable', {
    method: 'POST', admin: true, body: { code: 'INTERNAL-TEST-40' },
  })).json()
  assert.equal(disabled.active, false)
  assert.equal(db.tables.partners[0].active, 0)
})


test('database standalone checkout, entitlement, partner commission and ₦10,000 upgrade', async () => {
  assert.equal(DATABASE_ACCESS.priceMinor, 490000)
  assert.equal(DATABASE_ACCESS.upgradePriceMinor, 1000000)
  assert.equal(commissionFor(DATABASE_ACCESS.priceMinor), 196000)
  assert.equal(commissionFor(DATABASE_ACCESS.upgradePriceMinor), 400000)
  const account = { id: 'buyer_db', email: 'db@example.com', name: 'Database Buyer' }
  const db = fakeDb({ account, sessionHash: await sha256('db-session-token') })
  db.tables.partners.push({ code: 'PARTNER40', partner_name: 'Partner', rate_bps: 4000, active: 1, kind: 'partner' })
  const env = { DB: db, BACHS_API_KEY: 'sk_sandbox_unit_test', VALUE_SEQUENCE_HOLDS: '0', SESSION_SECRET: 'unit-test-secret' }
  const cookie = 'dropimus_buyer=db-session-token'
  const offer = await (await callScholarships(env, '/api/scholarships/offer')).json()
  assert.equal(offer.database.priceMinor, 490000)
  assert.equal(offer.bundle.priceMinor, 1490000)
  assert.equal(offer.offers.length, 2)
  assert.equal(offer.database.partnerRateBps, undefined)

  const realFetch = globalThis.fetch
  const bachsBodies = []
  globalThis.fetch = async (_url, init) => {
    bachsBodies.push(JSON.parse(init.body))
    return Response.json({ data: { checkout_id: `chk_${bachsBodies.length}`, checkout_url: `https://sandbox.bachs.io/checkout/chk_${bachsBodies.length}` } })
  }
  try {
    const checkout = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', cookie, body: { product: 'database', partnerCode: 'PARTNER40', name: 'Database Buyer' },
    })).json()
    assert.equal(checkout.ok, true)
    assert.equal(checkout.amountMinor, 490000)
    assert.equal(bachsBodies[0].pricing.amount, '4900.00')
    assert.equal(bachsBodies[0].metadata.product_id, 'database')
    assert.equal(db.tables.executionOrders.length, 0, 'database creates no preparation execution')
    const databaseOrder = db.tables.orders[0]
    assert.equal(databaseOrder.product_id, 'database')
    assert.equal(databaseOrder.commission_minor, 0)
    assert.equal(db.tables.feasibility[0].feasible, 0, 'feasibility optional and not run')

    const paid = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: databaseOrder.payment_reference, metadata: { scholarship_order_id: databaseOrder.id } })
    assert.equal(paid.applied, true)
    assert.equal(db.tables.entitlements[0].product_id, 'database')
    const me = await (await callScholarships(env, '/api/scholarships/me', { cookie })).json()
    assert.equal(me.entitlement.productId, 'database')
    assert.equal(me.entitlement.upgradeAvailable, true)
    assert.equal(me.entitlement.upgradePriceMinor, 1000000)
    const searchResponse = await callScholarships(env, '/api/scholarships/search?pageSize=2', { cookie })
    assert.equal(searchResponse.status, 403, 'database only is CSV, no dashboard search')
    assert.equal((await searchResponse.json()).code, 'csv_only')
    const link = await (await callScholarships(env, '/api/scholarships/download-link', { cookie })).json()
    assert.equal(link.ok, true); assert.equal(link.recordCount, 15204); assert.equal(link.watermarked, true)
    assert.match(link.downloadUrl, /^https:\/\/www\.dropimus\.com\/api\/scholarships\/download\.csv\?token=/, 'dedicated downloads host, never a PWA host')
    assert.doesNotMatch(link.downloadUrl, /app\.dropimus\.com/)
    const downloadPath = new URL(link.downloadUrl).pathname + new URL(link.downloadUrl).search
    const csvResponse = await callScholarships(env, downloadPath, {})
    assert.equal(csvResponse.status, 200)
    assert.match(csvResponse.headers.get('content-type'), /text\/csv/)
    assert.match(csvResponse.headers.get('content-disposition'), /^attachment; filename="dropimus-scholarships-15204\.csv"; filename\*=UTF-8''dropimus-scholarships-15204\.csv$/)
    assert.equal(csvResponse.headers.get('x-content-type-options'), 'nosniff')
    const csv = await csvResponse.text()
    assert.equal(csv.trim().split('\n').length, 15206, 'header plus 15204 routes plus watermark footer')
    assert.match(csv, /funding_tier_label/); assert.match(csv, /db@example\.com/); assert.match(csv, /conditional_unverified/)
    const tampered = await callScholarships(env, downloadPath + 'x', {})
    assert.equal(tampered.status, 401)

    const blockedBundle = await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', cookie, body: { product: 'bundle' },
    })
    assert.equal(blockedBundle.status, 409)
    assert.equal((await blockedBundle.json()).code, 'upgrade_required')

    const feasibility = await (await callScholarships(env, '/api/scholarships/feasibility', {
      method: 'POST', body: { name: 'Database Buyer', email: 'db@example.com', level: 'masters', field: 'engineering_technology', countries: [], citizenship: 'Nigeria', englishTest: 'IELTS 6.5', documentsReady: true, constraints: 'none', currentQualification: 'BSc Engineering', partnerCode: 'PARTNER40' },
    })).json()
    assert.equal(feasibility.feasible, true)
    const upgrade = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', cookie, body: { product: 'upgrade', feasibilityId: feasibility.feasibilityId },
    })).json()
    assert.equal(upgrade.ok, true)
    assert.equal(upgrade.amountMinor, 1000000)
    assert.equal(bachsBodies[1].pricing.amount, '10000.00')
    const upgradeOrder = db.tables.orders.find((o) => o.product_id === 'upgrade')
    assert.equal(upgradeOrder.base_order_id, databaseOrder.id)
    assert.equal(upgradeOrder.commission_minor, 0)
    assert.equal(db.tables.executionOrders.length, 1)
    assert.equal(db.tables.executionOrders[0].deposit_minor, 1000000)
    const upgradePaid = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '10000.00', currency: 'NGN', reference: upgradeOrder.payment_reference, metadata: { scholarship_order_id: upgradeOrder.id } })
    assert.equal(upgradePaid.applied, true)
    assert.equal(db.tables.executionOrders[0].status, 'queued')
    assert.ok(db.tables.entitlements.some((e) => e.product_id === 'upgrade' && e.status === 'active'))
  } finally { globalThis.fetch = realFetch }
})


test('currency by country: Nigeria NGN, elsewhere USD anchor, indicative local display', async () => {
  assert.deepEqual(
    ['database', 'bundle', 'upgrade'].map((product) => { const p = scholarshipPrice(product, 'NG'); return [p.currency, p.amountMinor, p.chargeDisplay] }),
    [['NGN', 490000, '₦4,900'], ['NGN', 1490000, '₦14,900'], ['NGN', 1000000, '₦10,000']])
  assert.deepEqual(
    ['database', 'bundle', 'upgrade'].map((product) => { const p = scholarshipPrice(product, 'US'); return [p.currency, p.amountMinor, p.chargeDisplay, p.indicative] }),
    [['USD', 400, '$4.00', false], ['USD', 1200, '$12.00', false], ['USD', 800, '$8.00', false]])
  const ghana = scholarshipPrice('bundle', 'GH')
  assert.equal(ghana.currency, 'USD'); assert.equal(ghana.amountMinor, 1200)
  assert.equal(ghana.displayCurrency, 'GHS'); assert.equal(ghana.indicative, true)
  assert.match(ghana.display, /150/)
  assert.equal(commissionFor(400), 160); assert.equal(commissionFor(1200), 480); assert.equal(commissionFor(800), 320)
  const offerUs = await (await callScholarships({}, '/api/scholarships/offer', { country: 'US' })).json()
  assert.equal(offerUs.country, 'US'); assert.equal(offerUs.chargeCurrency, 'USD')
  assert.equal(offerUs.database.priceMinor, 400); assert.equal(offerUs.database.currency, 'USD')
  assert.equal(offerUs.bundle.priceMinor, 1200); assert.equal(offerUs.database.upgradePriceMinor, 800)
  const offerGh = await (await callScholarships({}, '/api/scholarships/offer', { country: 'GH' })).json()
  assert.equal(offerGh.indicative, true); assert.equal(offerGh.bundle.chargeDisplay, '$12.00')
})

test('USD database checkout, partner commission and USD 8 upgrade difference', async () => {
  const account = { id: 'buyer_us', email: 'us@example.com', name: 'US Buyer' }
  const db = fakeDb({ account, sessionHash: await sha256('us-session-token') })
  db.tables.partners.push({ code: 'PARTNER40', partner_name: 'Partner', rate_bps: 4000, active: 1, kind: 'partner' })
  const env = { DB: db, BACHS_API_KEY: 'sk_sandbox_unit_test', VALUE_SEQUENCE_HOLDS: '0', SESSION_SECRET: 'unit-test-secret' }
  const cookie = 'dropimus_buyer=us-session-token'
  const realFetch = globalThis.fetch
  const bachsBodies = []
  globalThis.fetch = async (_url, init) => {
    bachsBodies.push(JSON.parse(init.body))
    return Response.json({ data: { checkout_id: `chk_us_${bachsBodies.length}`, checkout_url: `https://sandbox.bachs.io/checkout/chk_us_${bachsBodies.length}` } })
  }
  try {
    const checkout = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', cookie, country: 'GH', body: { product: 'database', partnerCode: 'PARTNER40', name: 'US Buyer' },
    })).json()
    assert.equal(checkout.amountMinor, 400); assert.equal(checkout.currency, 'USD')
    assert.deepEqual(bachsBodies[0].pricing, { currency: 'USD', amount: '4.00' })
    const databaseOrder = db.tables.orders[0]
    assert.equal(databaseOrder.currency, 'USD'); assert.equal(databaseOrder.commission_minor, 0)
    const wrongCurrency = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: databaseOrder.payment_reference, metadata: { scholarship_order_id: databaseOrder.id } })
    assert.equal(wrongCurrency.applied, false)
    const paid = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4.00', currency: 'USD', reference: databaseOrder.payment_reference, metadata: { scholarship_order_id: databaseOrder.id } })
    assert.equal(paid.applied, true)
    const feasibility = await (await callScholarships(env, '/api/scholarships/feasibility', {
      method: 'POST', country: 'GH', body: { name: 'US Buyer', email: 'us@example.com', level: 'masters', field: 'engineering_technology', countries: [], citizenship: 'Ghana', englishTest: 'IELTS 6.5', documentsReady: true, constraints: 'none', currentQualification: 'BSc Engineering', partnerCode: 'PARTNER40' },
    })).json()
    assert.equal(feasibility.feasible, true)
    const upgrade = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', cookie, country: 'NG', body: { product: 'upgrade', feasibilityId: feasibility.feasibilityId },
    })).json()
    assert.equal(upgrade.amountMinor, 800, 'upgrade stays in base order currency even if country changes')
    assert.equal(upgrade.currency, 'USD')
    assert.deepEqual(bachsBodies[1].pricing, { currency: 'USD', amount: '8.00' })
    const upgradeOrder = db.tables.orders.find((o) => o.product_id === 'upgrade')
    assert.equal(upgradeOrder.commission_minor, 0)
    assert.equal(db.tables.executionOrders[0].deposit_minor, 800)
  } finally { globalThis.fetch = realFetch }
})


test('database email-only checkout, no code, CSV emailed once with signed link', async () => {
  const page = await readFile(new URL('../src/scholarships.tsx', import.meta.url), 'utf8')
  assert.match(page, /Continue to checkout/)
  assert.match(page, /Email for your CSV/)
  assert.doesNotMatch(page, /Demo records|12 masked demo/)
  const db = fakeDb()
  const env = { DB: db, BACHS_API_KEY: 'sk_sandbox_unit_test', VALUE_SEQUENCE_HOLDS: '0', SESSION_SECRET: 'unit-test-secret',
    BREVO_API_KEY: 'brevo-unit-test', BREVO_SENDER_EMAIL: 'hello@dropimus.com' }
  const missing = await callScholarships(env, '/api/scholarships/checkout', { method: 'POST', body: { product: 'database' } })
  assert.equal(missing.status, 400)
  assert.equal((await missing.json()).code, 'email_required')
  const realFetch = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) })
    if (String(url).includes('brevo.com')) return Response.json({ messageId: 'msg_test' })
    return Response.json({ data: { checkout_id: 'chk_email_only', checkout_url: 'https://sandbox.bachs.io/checkout/chk_email_only' } })
  }
  try {
    const checkout = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'Buyer@Example.com' },
    })).json()
    assert.equal(checkout.ok, true)
    assert.equal(calls.length, 1, 'only Bachs before payment, no login code email')
    assert.equal(calls[0].body.customer.email, 'buyer@example.com')
    const order = db.tables.orders[0]
    assert.equal(order.account_id, null)
    assert.equal(order.email, 'buyer@example.com')
    const paid = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
    assert.equal(paid.applied, true)
    assert.equal(paid.email.sent, true)
    assert.equal(paid.email.attachment, false, 'Brevo rejects csv.gz, link-only first time')
    assert.equal(paid.email.downloadLink, true)
    const brevo = calls.filter((c) => c.url.includes('brevo.com'))
    assert.equal(brevo.length, 1, 'one transactional email')
    assert.equal(brevo[0].body.to[0].email, 'buyer@example.com')
    assert.equal(brevo[0].body.attachment, undefined, 'no rejected attachment attempt burning quota')
    assert.match(brevo[0].body.textContent, /https:\/\/www\.dropimus\.com\/api\/scholarships\/download\.csv\?token=/)
    assert.doesNotMatch(brevo[0].body.textContent + brevo[0].body.htmlContent, /app\.dropimus\.com\/api\/scholarships\/download\.csv/)
    assert.match(brevo[0].body.textContent, /no dashboard sign-in/)
    assert.match(brevo[0].body.textContent, /download starts automatically/)
    assert.match(brevo[0].body.textContent, /do not tap again while it is starting/)
    assert.match(brevo[0].body.textContent, /If the download does not start automatically, tap Download again/)
    const duplicate = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
    assert.equal(duplicate.email.duplicate, true)
    assert.equal(calls.filter((c) => c.url.includes('brevo.com')).length, 1, 'duplicate webhook sends no second email')
    const againSandbox = await (await callScholarships(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'buyer@example.com' },
    })).json()
    assert.equal(againSandbox.code, 'check_email', 'unauthenticated email caller learns no paid state')
    assert.equal(againSandbox.alreadyPaid, undefined)
    assert.equal(againSandbox.orderId, undefined)
    assert.match(againSandbox.next, /Check your email/)
    assert.doesNotMatch(page, /alreadyPaid.*location\.reload/)
    assert.match(page, /checkoutNotice/)
    const liveEnv = { ...env, BACHS_API_KEY: 'sk_live_unit_test', DATABASE_CANARY_MODE: '0', FULL_LAUNCH_APPROVED: '1', CANARY_GATE_OWNERSHIP: '1', CANARY_GATE_PAYMENT: '1', CANARY_GATE_FULFILMENT: '1', CANARY_GATE_SUPPORT: '1', CANARY_GATE_ACCURATE_CLAIMS: '1' } // full-launch fixture
    const liveCheckout = await (await callScholarships(liveEnv, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'buyer@example.com' },
    })).json()
    assert.equal(liveCheckout.ok, true)
    assert.equal(liveCheckout.environment, 'live', 'sandbox entitlement must not block live checkout')
    assert.ok(liveCheckout.checkout_url)
  } finally { globalThis.fetch = realFetch }
})


test('success confirmation first, CSV email link-only resend deduped', async () => {
  const page = await readFile(new URL('../src/scholarships.tsx', import.meta.url), 'utf8')
  assert.ok(page.indexOf('checkout-confirmation') < page.indexOf('sch-product-head'), 'confirmation before product image')
  assert.match(page, /scrollTo\(\{ top: 0/)
  assert.match(page, /Resend CSV email/)
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.match(app, /CsvDownloadRecovery/, 'PWA-captured download path recovers, never SPA 404')
  assert.match(app, /www\.dropimus\.com\/api\/scholarships\/download\.csv/)
  // Victor, 31 Dec 2026: download page must instruct, auto-start
  // once, lock the button while starting/downloaded so a second
  // tap cannot duplicate, and unlock retry after timeout/failure.
  assert.match(app, /Your download/, 'clear starting heading')
  assert.match(app, /Starting download/, 'clear starting heading')
  assert.match(app, /Downloading your file/, 'clear downloading status')
  assert.match(app, /Download complete/, 'finished state says complete, never started')
  assert.match(app, /File downloaded/, 'finished button and meta say downloaded')
  assert.doesNotMatch(app, /Download started/, 'stale started copy removed')
  assert.match(app, /If the download did not start, tap/, 'fallback instruction')
  assert.match(app, /Do not tap again while it downloads/, 'duplicate warning')
  assert.match(app, /autoStarted\.current/, 'auto-start exactly once guard')
  assert.match(app, /inFlight\.current/, 'duplicate in-flight guard')
  assert.match(app, /disabled=\{locked\}/, 'button locked while starting or started')
  assert.match(app, /ready-retry/, 'retry unlocks after started timeout')
  assert.match(app, /12000/, 'retry unlock timer')
  assert.match(app, /controller\.abort\(\), 60000/, 'failure timeout allows retry')
  const downloadCss = await readFile(new URL('../src/v116.css', import.meta.url), 'utf8')
  assert.match(app, /cmd-overview-pursuit/, 'dashboard Overview pursuit card par')
  assert.match(app, /cmd-overview-value/, 'dashboard Overview value card par')
  assert.match(app, /cmd-count-tiles/, 'dashboard Overview status tiles par')
  assert.match(app, /cmd-next-action/, 'dashboard Overview next action par')
  assert.match(downloadCss, /#4055E8/, 'ultramarine')
  assert.match(downloadCss, /#D7E64B/, 'citron')
  assert.doesNotMatch(downloadCss, /border-left|border-right|inset [^;]*px 0/, 'no side strips ever')
  const db = fakeDb()
  const env = { DB: db, BACHS_API_KEY: 'sk_sandbox_unit_test', VALUE_SEQUENCE_HOLDS: '0', SESSION_SECRET: 'unit-test-secret', BREVO_API_KEY: 'brevo-test', BREVO_SENDER_EMAIL: 'hello@dropimus.com' }
  const realFetch = globalThis.fetch
  const brevoBodies = []
  const bachsBodies = []
  let brevoCalls = 0
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('brevo.com')) {
      brevoCalls += 1; brevoBodies.push(JSON.parse(init.body))
      return Response.json({ messageId: 'msg_link_only' })
    }
    bachsBodies.push(JSON.parse(init.body))
    return Response.json({ data: { checkout_id: 'chk_resend', checkout_url: 'https://sandbox.bachs.io/checkout/chk_resend' } })
  }
  try {
    const resendCheckout = await (await callScholarships(env, '/api/scholarships/checkout', { method: 'POST', body: { product: 'database', email: 'resend@example.com' } })).json()
    const order = db.tables.orders[0]
    const successToken = new URL(bachsBodies[0].success_url).searchParams.get('token')
    assert.ok(successToken && successToken !== resendCheckout.orderToken, 'success token is a separate generation never returned to the creator')
    const paid = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
    assert.equal(paid.email.sent, true, 'link-only delivers first time')
    assert.equal(paid.email.attachment, false)
    assert.equal(brevoBodies.length, 1, 'one Brevo call per buyer')
    assert.equal(brevoBodies[0].attachment, undefined)
    const status = await (await callScholarships(env, `/api/scholarships/order-status?order=${order.id}&token=${successToken}`)).json()
    assert.equal(status.csvEmailSent, true)
    assert.equal(status.csvEmailStatus, 'sent')
    const resend = await (await callScholarships(env, '/api/scholarships/resend-csv', { method: 'POST', body: { order: order.id, token: successToken } })).json()
    assert.equal(resend.duplicate, true, 'corrected direct email never duplicated by resend')
    assert.equal(brevoBodies.length, 1)
    // Legacy app-host email already sent must not block one corrected
    // direct-host resend (Victor landed on dashboard, 31 Dec 2026).
    db.tables.emailLog.delete(`database-csv-complete-page:${order.id}`)
    db.tables.emailLog.set(`database-csv-download-page:${order.id}`, { status: 'sent', detail: 'legacy-msg', attempts: 2 })
    const corrected = await (await callScholarships(env, '/api/scholarships/resend-csv', { method: 'POST', body: { order: order.id, token: successToken } })).json()
    assert.equal(corrected.sent, true, 'one corrected downloads-host email after legacy send')
    assert.equal(brevoBodies.length, 2)
    assert.match(brevoBodies[1].textContent, /https:\/\/www\.dropimus\.com\/api\/scholarships\/download\.csv\?token=/)
    const correctedAgain = await (await callScholarships(env, '/api/scholarships/resend-csv', { method: 'POST', body: { order: order.id, token: successToken } })).json()
    assert.equal(correctedAgain.duplicate, true)
    assert.equal(brevoBodies.length, 2, 'corrected email sent once only')
  } finally { globalThis.fetch = realFetch }
})
