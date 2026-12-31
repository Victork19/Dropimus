import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { handleScholarships, scholarshipPaymentEvent, signedDownloadToken } from '../worker/scholarships.js'
import { handleExecutions } from '../worker/executions.js'
import { canaryMode, canaryGateState, databaseCheckoutGate, otherPurchasingGate, CANARY_GATES } from '../worker/canary.js'

const migrations = readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort()
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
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
  return { db, env: { DB: { prepare: (sql) => new Statement(sql),
    batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o } },
    SESSION_SECRET: 'canary-test-secret', BACHS_API_KEY: 'sk_sandbox_canary_test', ...extra } }
}
const call = (env, path, body, headers = {}) => handleScholarships(new Request(`https://dropimus.com${path}`, {
  method: body ? 'POST' : 'GET',
  headers: { 'content-type': 'application/json', origin: 'https://dropimus.com',
    'x-dropimus-buyer': '1', 'cf-connecting-ip': '203.0.113.20', 'cf-ipcountry': 'NG', ...headers },
  body: body ? JSON.stringify(body) : undefined,
}), env, new URL(`https://dropimus.com${path}`), {}, false)
const allGates = Object.fromEntries(CANARY_GATES.map((gate) => [gate.env, '1']))

test('canary mode: live defaults to database-only, gates 0/5, sandbox unchanged', () => {
  const live = { BACHS_API_KEY: 'sk_live_example' }
  assert.equal(canaryMode(live).active, true)
  assert.equal(canaryGateState(live).passed, 0)
  assert.equal(databaseCheckoutGate(live).ok, false)
  assert.equal(databaseCheckoutGate(live).code, 'canary_not_enabled')
  assert.equal(otherPurchasingGate(live, 'Sprints').ok, false)
  assert.equal(canaryMode({ BACHS_API_KEY: 'sk_sandbox_example' }).active, false)
  assert.equal(databaseCheckoutGate({ BACHS_API_KEY: 'sk_sandbox_example' }).ok, true)
  // Full launch is an external decision: mode off alone never opens it.
  assert.equal(canaryMode({ ...live, DATABASE_CANARY_MODE: '0' }).active, true)
  assert.equal(canaryMode({ ...live, DATABASE_CANARY_MODE: '0', FULL_LAUNCH_APPROVED: '1', ...allGates }).active, false)
  assert.match(read('docs/canary-gate-register.md'), /0\/10 gates passed\. Canary not enabled/)
})

test('other purchasing disabled server-side in canary: bundle, upgrade, sprints, partners', async () => {
  const { db, env } = makeEnv({ DATABASE_CANARY_MODE: '1' })
  for (const product of ['bundle', 'upgrade']) {
    const r = await call(env, '/api/scholarships/checkout', { product, email: 'buyer@example.com' })
    assert.equal(r.status, 409, product)
    const body = await r.json()
    assert.equal(body.code, product === 'upgrade' ? 'value_hold_upgrade_closed' : 'value_hold_bundle_frozen'); assert.equal(body.waitlist, true)
  }
  const database = await call(env, '/api/scholarships/checkout', { product: 'database', email: 'buyer@example.com' })
  assert.equal(database.status, 409, 'database waitlist until gates pass and canary enabled')
  assert.equal((await database.json()).code, 'canary_not_enabled')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM scholarship_orders').get().n, 0, 'no order created while disabled')

  const sprint = await handleExecutions(new Request('https://dropimus.com/api/executions/checkout', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://dropimus.com', 'cf-connecting-ip': '203.0.113.21' },
    body: JSON.stringify({ slug: 'job-application-operator' }),
  }), env, new URL('https://dropimus.com/api/executions/checkout'), {}, false)
  assert.equal(sprint.status, 409)
  assert.ok(['canary_database_only','value_hold_sprint_waitlist'].includes((await sprint.json()).code))

  const partner = await handleScholarships(new Request('https://dropimus.com/api/scholarships/partner-codes', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: 'PARTNER40', partnerName: 'Partner' }),
  }), { ...env, PARTNER_PROGRAM_APPROVED: '1' }, new URL('https://dropimus.com/api/scholarships/partner-codes'), {}, true)
  assert.equal(partner.status, 409)
  assert.equal((await partner.json()).code, 'canary_database_only')

  const offer = await (await call(env, '/api/scholarships/offer')).json()
  assert.equal(offer.database.purchasable, false); assert.equal(offer.database.waitlist, true)
  assert.equal(offer.bundle.purchasable, false); assert.equal(offer.bundle.waitlist, true)
  assert.equal(offer.canary.active, true); assert.equal(offer.canary.gatesPassed, 0)
  // Accurate claims: counts generated, labelled sets never blended.
  assert.equal(offer.dataMetrics.shippedRecords, 15204)
  assert.equal(offer.dataMetrics.verifiedCount, 6004)
  assert.equal(offer.dataMetrics.strictCoreShippedCount, 1465)
})

test('one-order canary: first database checkout claims, second waits, refund never reopens', async () => {
  const { db, env } = makeEnv({ DATABASE_CANARY_MODE: '1', DATABASE_CANARY_ENABLED: '1', ...allGates })
  const realFetch = globalThis.fetch
  let sessions = 0
  globalThis.fetch = async () => { sessions += 1
    return Response.json({ data: { checkout_id: `chk_canary_${sessions}`, checkout_url: `https://sandbox.bachs.io/checkout/chk_canary_${sessions}` } }) }
  try {
    const first = await (await call(env, '/api/scholarships/checkout',
      { product: 'database', email: 'first@example.com', partnerCode: 'PARTNER40' })).json()
    assert.equal(first.ok, true, JSON.stringify(first))
    assert.equal(first.amountMinor, 490000)
    const order = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(first.orderId)
    assert.equal(order.partner_code, null, 'partner stripped in canary')
    assert.equal(order.commission_minor, 0)

    const second = await call(env, '/api/scholarships/checkout', { product: 'database', email: 'second@example.com' })
    assert.equal(second.status, 409)
    assert.equal((await second.json()).waitlist, true)
    assert.equal(sessions, 1, 'second buyer never reaches Bachs')

    const retry = await (await call(env, '/api/scholarships/checkout',
      { product: 'database', email: 'first@example.com' })).json()
    assert.equal(retry.ok, true, 'same buyer retry keeps the claimed place')

    const paid = await scholarshipPaymentEvent(env, { id: 'evt_canary_paid', type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: order.payment_reference,
        metadata: { scholarship_order_id: order.id } })
    assert.equal(paid.applied, true)
    assert.equal(db.prepare("SELECT status FROM canary_slots WHERE id = 'database_canary'").get().status, 'consumed')

    const refund = await scholarshipPaymentEvent(env, { id: 'evt_canary_refund', type: 'refund.paid' },
      { amount: '4900.00', currency: 'NGN', reference: 'ref_canary', metadata: { scholarship_order_id: order.id } })
    assert.equal(refund.refunded, true)
    assert.equal(db.prepare('SELECT status FROM scholarship_orders WHERE id = ?').get(order.id).status, 'refunded')

    const third = await call(env, '/api/scholarships/checkout', { product: 'database', email: 'third@example.com' })
    assert.equal(third.status, 409, 'refund does not reopen the one-order canary')
    assert.equal(sessions, 1)
  } finally { globalThis.fetch = realFetch }
})

test('CSV ownership: negative downloads refused, paid buyer positive', async () => {
  const { db, env } = makeEnv()
  const seed = (id, status, entitlementStatus) => {
    db.prepare(`INSERT INTO scholarship_orders
      (id,feasibility_id,email,name,amount_minor,currency,status,environment,payment_reference,product_id,refunded_minor,paid_at)
      VALUES (?,'feas_canary','buyer@example.com','Buyer',490000,'NGN',?,'sandbox','drp_ref_' || ?,'database',0,CURRENT_TIMESTAMP)`)
      .run(id, status, id)
    db.prepare(`INSERT INTO scholarship_entitlements (id,order_id,email,status,activated_at,expires_at,product_id)
      VALUES (?,?, 'buyer@example.com', ?, CURRENT_TIMESTAMP, ?, 'database')`)
      .run(`ent_${id}`, id, entitlementStatus, new Date(Date.now() + 86400000).toISOString())
  }
  const download = (token) => call(env, `/api/scholarships/download.csv${token ? `?token=${encodeURIComponent(token)}` : ''}`)
  const tokenFor = (orderId, email = 'buyer@example.com') => signedDownloadToken(env,
    { email, orderId, productId: 'database', expiresAt: Date.now() + 3600000 })

  assert.equal((await download(null)).status, 401, 'no token')
  assert.equal((await download('bogus.token')).status, 401, 'bogus token')
  seed('sch_unpaid', 'awaiting_payment', 'active')
  assert.equal((await download(await tokenFor('sch_unpaid'))).status, 403, 'unpaid order')
  seed('sch_refunded_csv', 'refunded', 'revoked')
  assert.equal((await download(await tokenFor('sch_refunded_csv'))).status, 403, 'refunded and revoked')
  seed('sch_paid_csv', 'paid', 'active')
  assert.equal((await download(await tokenFor('sch_paid_csv', 'stranger@example.com'))).status, 403, 'wrong email')
  const ok = await download(await tokenFor('sch_paid_csv'))
  assert.equal(ok.status, 200)
  assert.equal(ok.headers.get('x-dropimus-record-count'), '15204')
  const csv = await ok.text()
  assert.match(csv, /buyer@example\.com/, 'watermark names the buyer')
  assert.equal(csv.trim().split('\n').length, 15206, 'header plus 15204 routes plus watermark footer')
})
