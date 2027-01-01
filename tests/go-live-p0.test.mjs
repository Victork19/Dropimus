import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker from '../worker/index.js'
import {
  handleScholarships, scholarshipPaymentEvent, reconcileScholarshipOrder, signedOrderToken,
} from '../worker/scholarships.js'
import { executionsPaymentEvent, initiateBachsRefund } from '../worker/executions.js'
import { poolAdmission, reservePoolCapacity } from '../worker/capacity-pool.js'

const migrations = readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort()
function makeEnv(extra = {}) {
  const db = new DatabaseSync(':memory:')
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'))
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args }
    bind(...args) { return new Statement(this.sql, args) }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null }
    async all() { return { results: db.prepare(this.sql).all(...this.args) } }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } } }
  }
  const env = {
    DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o } },
    SESSION_SECRET: 'p0-test-secret', BACHS_API_KEY: 'sk_sandbox_p0_test', VALUE_SEQUENCE_HOLDS: '0',
    BREVO_API_KEY: 'brevo-test', BREVO_SENDER_EMAIL: 'hello@dropimus.com',
    ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'correct-horse-battery',
    ASSETS: { fetch: async () => new Response('asset', { status: 404 }) },
    ...extra,
  }
  return { db, env }
}
const call = (env, path, { method = 'GET', body, headers = {} } = {}) => handleScholarships(
  new Request(`https://dropimus.com${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: 'https://dropimus.com', 'x-dropimus-buyer': '1', 'cf-ipcountry': 'NG', 'cf-connecting-ip': '203.0.113.9', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  }), env, new URL(`https://dropimus.com${path}`), {})
function seedScholarshipOrder(db, over = {}) {
  const o = {
    id: 'sch_order_1', feasibility_id: 'feas_1', email: 'buyer@example.com', name: 'Buyer',
    amount_minor: 490000, currency: 'NGN', status: 'paid', environment: 'sandbox',
    payment_reference: 'drp_sch_ref1', provider_reference: 'chk_1', product_id: 'database',
    checkout_url: 'https://sandbox.bachs.io/checkout/chk_1', execution_order_id: null,
    reservation_expires_at: new Date(Date.now() + 1800000).toISOString(), ...over,
  }
  db.prepare(`INSERT INTO scholarship_orders
    (id,feasibility_id,email,name,amount_minor,currency,status,environment,payment_reference,provider_reference,product_id,checkout_url,execution_order_id,reservation_expires_at,paid_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(o.id, o.feasibility_id, o.email, o.name, o.amount_minor, o.currency, o.status, o.environment,
      o.payment_reference, o.provider_reference, o.product_id, o.checkout_url, o.execution_order_id,
      o.reservation_expires_at, o.status === 'paid' ? new Date().toISOString() : null)
  return o
}
function seedEntitlement(db, orderId, email = 'buyer@example.com') {
  db.prepare(`INSERT INTO scholarship_entitlements (id,order_id,email,status,activated_at,expires_at,product_id)
    VALUES (?,?,?,'active',?,?, 'database')`)
    .run(`ent_${orderId}`, orderId, email, new Date().toISOString(), new Date(Date.now() + 86400000).toISOString())
}
function seedOutcome(db, over = {}) {
  const o = {
    id: 'out_1', slug: 'job-application-operator', scope_id: 'job-sprint-3d', status: 'queued',
    payment_status: 'Successful', deposit_minor: 500000, checkout_currency: 'NGN',
    payment_environment: 'live', is_test: 0, window_days: 3, ...over,
  }
  o.provider_reference = o.provider_reference || `chk_${o.id}`
  o.payment_reference = o.payment_reference || `ref_${o.id}`
  db.prepare(`INSERT INTO outcome_orders
    (id,slug,offer_name,name,email,business,details,deposit_minor,checkout_currency,status,payment_status,token_hash,scope_id,window_days,payment_environment,is_test,paid_at,provider_reference,payment_reference)
    VALUES (?,?, 'Execution','Buyer','buyer@example.com','Biz','Details',?,?,?,?, 'hash',?,?,?,?,CURRENT_TIMESTAMP,?,?)`)
    .run(o.id, o.slug, o.deposit_minor, o.checkout_currency, o.status, o.payment_status,
      o.scope_id, o.window_days, o.payment_environment, o.is_test,
      o.provider_reference, o.payment_reference)
  return o
}

test('P0 disclosure chain closed: email alone gets no order, download or resend', async () => {
  const { db, env } = makeEnv()
  const order = seedScholarshipOrder(db)
  seedEntitlement(db, order.id)
  const realFetch = globalThis.fetch
  const brevo = []
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('brevo.com')) { brevo.push(JSON.parse(init.body)); return Response.json({ messageId: 'msg_recovery' }) }
    return Response.json({ data: { checkout_id: 'chk_new', checkout_url: 'https://sandbox.bachs.io/checkout/chk_new' } })
  }
  try {
    const checkout = await (await call(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'buyer@example.com' },
    })).json()
    assert.equal(checkout.code, 'check_email')
    assert.equal(checkout.orderId, undefined)
    assert.equal(checkout.checkout_url, undefined)
    assert.equal(checkout.alreadyPaid, undefined)
    assert.equal(brevo.length, 1, 'recovery link goes to the buyer mailbox only')
    assert.equal(brevo[0].to[0].email, 'buyer@example.com')
    assert.match(brevo[0].textContent, /download\.csv\?token=/)

    const anon = await (await call(env, `/api/scholarships/order-status?order=${order.id}`)).json()
    assert.equal(anon.status, 'confirmed')
    assert.equal(anon.downloadUrl, null, 'order id alone mints no download')
    assert.equal(anon.maskedEmail, undefined)
    assert.equal(anon.amountMinor, undefined)
    assert.equal(anon.ownershipVerified, false)

    const resend = await call(env, '/api/scholarships/resend-csv', { method: 'POST', body: { order: order.id } })
    assert.equal(resend.status, 403)

    const token = await signedOrderToken(env, { email: order.email, orderId: order.id, productId: 'database', expiresAt: Date.now() + 3600000 })
    const owned = await (await call(env, `/api/scholarships/order-status?order=${order.id}&token=${encodeURIComponent(token)}`)).json()
    assert.equal(owned.ownershipVerified, true)
    assert.match(owned.downloadUrl, /download\.csv\?token=/)
    const wrong = await signedOrderToken(env, { email: 'other@example.com', orderId: order.id, productId: 'database', expiresAt: Date.now() + 3600000 })
    const wrongStatus = await (await call(env, `/api/scholarships/order-status?order=${order.id}&token=${encodeURIComponent(wrong)}`)).json()
    assert.equal(wrongStatus.downloadUrl, null)
  } finally { globalThis.fetch = realFetch }
})

test('pending checkout link is mailbox-only for an unauthenticated email caller', async () => {
  const { db, env } = makeEnv()
  seedScholarshipOrder(db, { status: 'awaiting_payment' })
  const realFetch = globalThis.fetch
  const brevo = []
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('brevo.com')) { brevo.push(JSON.parse(init.body)); return Response.json({ messageId: 'msg_resume' }) }
    throw new Error('no new Bachs checkout expected')
  }
  try {
    const checkout = await (await call(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'buyer@example.com' },
    })).json()
    assert.equal(checkout.code, 'check_email')
    assert.equal(checkout.checkout_url, undefined)
    assert.equal(checkout.orderId, undefined)
    assert.equal(brevo.length, 1)
    assert.match(brevo[0].textContent, /sandbox\.bachs\.io\/checkout\/chk_1/)
  } finally { globalThis.fetch = realFetch }
})

test('offer counts are one generated source with no ambiguous fields', async () => {
  const { env } = makeEnv()
  const offer = await (await call(env, '/api/scholarships/offer')).json()
  assert.equal(offer.database.recordCount, offer.dataMetrics.shippedRecords)
  assert.equal(offer.bundle.recordCount, offer.dataMetrics.shippedRecords)
  assert.equal(offer.database.strictCoreCount, offer.dataMetrics.strictCoreCount)
  assert.equal(offer.database.verifiedCount, offer.dataMetrics.verifiedCount)
  assert.equal(offer.dataMetrics.buyerRecordCount, undefined)
  assert.equal(offer.dataMetrics.strictCoreCount, offer.dataMetrics.strictCoreBuyerCount)
  assert.ok(offer.dataMetrics.strictCoreShippedCount >= offer.dataMetrics.strictCoreCount)
  assert.equal(offer.dataMetrics.totalRoutes, offer.dataMetrics.shippedRecords)
  assert.equal(offer.dataMetrics.pastExactDeadlinesExcluded,
    offer.dataMetrics.shippedRecords - offer.dataMetrics.buyerRouteCount)
})

test('one pool: bundle, legacy, sprint and pending demand waitlist truthfully over cap', async () => {
  const { db, env } = makeEnv()
  seedOutcome(db, { id: 'out_job' })
  seedOutcome(db, { id: 'out_bundle', slug: 'scholarship-operator', scope_id: 'scholarship-full-access-applications', window_days: 14 })
  seedOutcome(db, { id: 'out_legacy', slug: 'grant-hunter-operator', scope_id: null, window_days: 7 })
  seedOutcome(db, { id: 'out_client', slug: 'client-acquisition-operator', scope_id: 'client-sprint-3d' })
  const { admission } = await poolAdmission(env, 'scholarship-operator', { forceFresh: true })
  assert.equal(admission.demand, 4)
  assert.equal(admission.overCap, false)
  assert.equal(admission.admitted, false)
  assert.equal(admission.waitlist, true)
  assert.equal(admission.placesOpen, 0)
  const offer = await (await call(env, '/api/scholarships/offer')).json()
  assert.equal(offer.capacity.remaining, 0)
  assert.equal(offer.capacity.waitlist, true)
  assert.equal(offer.capacity.pool.overCap, false)
  const reserve = await reservePoolCapacity(env, 'out_new', 'job-application-operator')
  assert.equal(reserve.ok, false, 'no fourth place is manufactured')

  const second = makeEnv()
  seedOutcome(second.db, { id: 'out_job2' })
  seedOutcome(second.db, { id: 'out_pending_bundle', slug: 'scholarship-operator', scope_id: 'scholarship-full-access-applications', status: 'awaiting_payment', payment_status: 'Unpaid', window_days: 14 })
  seedScholarshipOrder(second.db, {
    id: 'sch_pending', status: 'awaiting_payment', product_id: 'bundle',
    execution_order_id: 'out_pending_bundle', environment: 'live', amount_minor: 1490000,
  })
  const pending = await poolAdmission(second.env, 'scholarship-operator', { forceFresh: true })
  assert.equal(pending.admission.demand, 2, 'pending bundle reservation counts in the same pool')
  assert.equal(pending.admission.admitted, true, 'four-agent pool still has places')
})

test('refund replay, missing amount, partial refund and webhook dedupe', async () => {
  const { db, env } = makeEnv()
  const order = seedScholarshipOrder(db)
  seedEntitlement(db, order.id)
  const partial = await scholarshipPaymentEvent(env, { id: 'evt_partial', type: 'collection.refunded' },
    { status: 'REFUNDED', amount: '1000.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
  assert.equal(partial.partial, true)
  assert.equal(db.prepare('SELECT status FROM scholarship_orders WHERE id=?').get(order.id).status, 'paid')
  const missingRefund = await scholarshipPaymentEvent(env, { type: 'collection.refunded' },
    { status: 'REFUNDED', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
  assert.equal(missingRefund.applied, false)
  assert.equal(missingRefund.reason, 'refund_amount_missing')
  const refunded = await scholarshipPaymentEvent(env, { id: 'evt_refund', type: 'collection.refunded' },
    { status: 'REFUNDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
  assert.equal(refunded.refunded, true)
  const replay = await scholarshipPaymentEvent(env, { id: 'evt_success_replay', type: 'collection.succeeded' },
    { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
  assert.equal(replay.applied, false)
  assert.equal(replay.reason, 'refunded_terminal')
  assert.equal(db.prepare('SELECT status FROM scholarship_orders WHERE id=?').get(order.id).status, 'refunded')
  assert.equal(db.prepare('SELECT status FROM scholarship_entitlements WHERE order_id=?').get(order.id).status, 'revoked')

  db.prepare("INSERT INTO payment_events (id, provider_event_id, event_type, payload_json, verified) VALUES ('pe1','evt_seen','collection.succeeded','{}',1)").run()
  const dup = await scholarshipPaymentEvent(env, { id: 'evt_seen', type: 'collection.succeeded' },
    { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } })
  assert.equal(dup.duplicate, true)

  const pending = seedScholarshipOrder(db, { id: 'sch_pending2', status: 'awaiting_payment', payment_reference: 'ref_pending2' })
  const noAmount = await scholarshipPaymentEvent(env, { type: 'collection.succeeded' },
    { status: 'SUCCEEDED', currency: 'NGN', reference: pending.payment_reference, metadata: { scholarship_order_id: pending.id } })
  assert.equal(noAmount.applied, false)
  assert.equal(noAmount.reason, 'amount_missing')
  assert.equal(db.prepare('SELECT status FROM scholarship_orders WHERE id=?').get(pending.id).status, 'awaiting_payment')
})

test('execution refund replay cannot resurrect, refund request always sends explicit amount', async () => {
  const { db, env } = makeEnv()
  const outcome = seedOutcome(db, { id: 'out_refund' })
  const refunded = await executionsPaymentEvent(env, { id: 'evt_exec_refund', type: 'collection.refunded' },
    { status: 'REFUNDED', amount: '5000.00', currency: 'NGN', reference: outcome.payment_reference, checkout_id: outcome.provider_reference })
  assert.equal(refunded.applied, true, JSON.stringify(refunded))
  assert.equal(db.prepare('SELECT payment_status FROM outcome_orders WHERE id=?').get(outcome.id).payment_status, 'Refunded')
  const replay = await executionsPaymentEvent(env, { id: 'evt_exec_replay', type: 'collection.succeeded' },
    { status: 'SUCCEEDED', amount: '5000.00', currency: 'NGN', reference: outcome.payment_reference, checkout_id: outcome.provider_reference })
  assert.equal(replay.applied, false)
  assert.equal(replay.reason, 'refunded_terminal')
  assert.equal(db.prepare('SELECT payment_status FROM outcome_orders WHERE id=?').get(outcome.id).payment_status, 'Refunded')

  const second = makeEnv()
  const paid = seedOutcome(second.db, { id: 'drp_explicit1', payment_environment: 'sandbox' })
  second.db.prepare("UPDATE outcome_orders SET refund_due_minor = 500000, bachs_charge_id = 'chg_1' WHERE id = ?").run(paid.id)
  let refundBody = null
  const initiated = await initiateBachsRefund(second.env, paid.id, {
    fetchImpl: async (url, init) => { refundBody = JSON.parse(init.body); return Response.json({ data: { id: 'rfnd_1' } }) },
  })
  assert.equal(initiated.ok, true, JSON.stringify(initiated))
  assert.equal(refundBody.amount, '5000.00', 'full remaining refund still sends explicit amount')
})

test('scholarship reconcile heals a lost webhook only on verified Bachs truth', async () => {
  const { db, env } = makeEnv({ BREVO_API_KEY: '' })
  const order = seedScholarshipOrder(db, { status: 'awaiting_payment' })
  const healed = await reconcileScholarshipOrder(env, { ...order }, async () =>
    Response.json({ data: { status: 'completed', payment_status: 'paid', amount: '4900.00', currency: 'NGN', reference: order.payment_reference, metadata: { scholarship_order_id: order.id } } }))
  assert.equal(healed.status, 'paid')
  assert.equal(db.prepare('SELECT status FROM scholarship_entitlements WHERE order_id=?').get(order.id).status, 'active')

  const second = makeEnv({ BREVO_API_KEY: '' })
  const pending = seedScholarshipOrder(second.db, { status: 'awaiting_payment' })
  const notHealed = await reconcileScholarshipOrder(second.env, { ...pending }, async () =>
    Response.json({ data: { status: 'completed', payment_status: 'paid', currency: 'NGN', reference: pending.payment_reference } }))
  assert.equal(notHealed.status, 'awaiting_payment', 'missing amount never reconciles as paid')
})

test('order-status rate limit and D1 emergency health logic', async () => {
  const { db, env } = makeEnv()
  const order = seedScholarshipOrder(db)
  let last = null
  for (let i = 0; i < 61; i++) last = await call(env, `/api/scholarships/order-status?order=${order.id}`)
  assert.equal(last.status, 429)

  const emergency = makeEnv({ D1_EMERGENCY_UNTIL: new Date(Date.now() + 3600000).toISOString() })
  const health = await worker.fetch(new Request('https://dropimus.com/api/health'), emergency.env)
  assert.equal(health.status, 200, 'degraded-static buyer paths read healthy, not 503')
  assert.equal((await health.json()).ok, true)
  const noDb = await worker.fetch(new Request('https://dropimus.com/api/health'),
    { SESSION_SECRET: 'x', BACHS_API_KEY: 'sk_sandbox_x', VALUE_SEQUENCE_HOLDS: '0', ASSETS: emergency.env.ASSETS })
  assert.equal(noDb.status, 503)
})

test('bundle checkout waitlists when the one pool is full; database CSV stays open', async () => {
  const { db, env } = makeEnv()
  seedOutcome(db, { id: 'out_full1' })
  seedOutcome(db, { id: 'out_full2', slug: 'client-acquisition-operator', scope_id: 'client-sprint-3d' })
  seedOutcome(db, { id: 'out_full3', slug: 'grant-hunter-operator', scope_id: 'grant-sprint-3d' })
  seedOutcome(db, { id: 'out_full4', slug: 'job-application-operator', scope_id: 'job-sprint-3d' })
  const sha = async (v) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('')
  db.prepare("INSERT INTO buyer_accounts (id,email,name,password_hash,password_salt) VALUES ('buyer_1','bundle@example.com','Bundle Buyer','h','s')").run()
  db.prepare('INSERT INTO buyer_sessions (token_hash,account_id,expires_at) VALUES (?,?,?)')
    .run(await sha('bundle-session'), 'buyer_1', new Date(Date.now() + 86400000).toISOString())
  db.prepare(`INSERT INTO scholarship_feasibility (id,email,name,profile_json,feasible,ready_count,expires_at,top_match_ids_json)
    VALUES ('feas_bundle','bundle@example.com','Bundle Buyer','{}',1,12,?,'[]')`)
    .run(new Date(Date.now() + 86400000).toISOString())
  const realFetch = globalThis.fetch
  let bachsCalls = 0
  globalThis.fetch = async () => { bachsCalls += 1; return Response.json({ data: { checkout_id: 'chk_db', checkout_url: 'https://sandbox.bachs.io/checkout/chk_db' } }) }
  try {
    const bundle = await call(env, '/api/scholarships/checkout', {
      method: 'POST', headers: { cookie: 'dropimus_buyer=bundle-session' },
      body: { product: 'bundle', feasibilityId: 'feas_bundle' },
    })
    const bundleBody = await bundle.json()
    assert.equal(bundle.status, 409)
    assert.equal(bundleBody.waitlist, true)
    assert.equal(bundleBody.code, 'capacity_full')
    assert.equal(bachsCalls, 0, 'no checkout session is created over cap')
    const database = await (await call(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'csv@example.com' },
    })).json()
    assert.equal(database.ok, true)
    assert.ok(database.checkout_url, 'database-only CSV is not gated by execution capacity')
    assert.ok(database.orderToken, 'creator browser receives ownership token')
  } finally { globalThis.fetch = realFetch }
})
