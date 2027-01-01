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

test('direct payment mode: no canary gate in live or sandbox', () => {
  const live = { BACHS_API_KEY: 'sk_live_example' }
  assert.equal(canaryMode(live).active, false)
  assert.equal(databaseCheckoutGate(live).ok, true)
  assert.equal(otherPurchasingGate(live, 'Sprints').ok, true)
  assert.equal(canaryMode({ BACHS_API_KEY: 'sk_sandbox_example' }).active, false)
})

test('direct purchasing open: database and bundle pay without request confirm', async () => {
  const { env } = makeEnv()
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => Response.json({ data: { checkout_id: 'chk_direct', checkout_url: 'https://sandbox.bachs.io/checkout/chk_direct' } })
  try {
    const database = await (await call(env, '/api/scholarships/checkout', { product: 'database', email: 'buyer@example.com' })).json()
    assert.equal(database.ok, true, JSON.stringify(database)); assert.ok(database.checkout_url)
    const bundle = await (await call(env, '/api/scholarships/checkout', { product: 'bundle', name: 'Bundle Buyer', email: 'bundle@example.com' })).json()
    assert.equal(bundle.ok, true, JSON.stringify(bundle)); assert.ok(bundle.checkout_url)
    const offer = await (await call(env, '/api/scholarships/offer')).json()
    assert.equal(offer.database.purchasable, true); assert.equal(offer.bundle.purchasable, true)
    assert.equal(offer.canary.active, false)
    assert.equal(offer.dataMetrics.shippedRecords, 15204)
  } finally { globalThis.fetch = realFetch }
})

test('direct database: second buyer also pays, no one-order slot', async () => {
  const { env } = makeEnv()
  const realFetch = globalThis.fetch; let sessions = 0
  globalThis.fetch = async () => { sessions += 1; return Response.json({ data: { checkout_id: `chk_direct_${sessions}`, checkout_url: `https://sandbox.bachs.io/checkout/chk_direct_${sessions}` } }) }
  try {
    const first = await (await call(env, '/api/scholarships/checkout', { product: 'database', email: 'first@example.com' })).json()
    const second = await (await call(env, '/api/scholarships/checkout', { product: 'database', email: 'second@example.com' })).json()
    assert.equal(first.ok, true); assert.equal(second.ok, true); assert.equal(sessions, 2)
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
