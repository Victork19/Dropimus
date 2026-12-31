import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import {
  handleScholarships, scholarshipPaymentEvent, initiateScholarshipRefund,
} from '../worker/scholarships.js'
import { checkRateLimit } from '../worker/executions.js'
import { ACCESS_MODES } from '../worker/pricing.js'

const migrations = readdirSync(new URL('../migrations/', import.meta.url))
  .filter((name) => name.endsWith('.sql')).sort()

function makeEnv(extra = {}) {
  const db = new DatabaseSync(':memory:')
  for (const name of migrations) {
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'))
  }
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args }
    bind(...args) { return new Statement(this.sql, args) }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null }
    async all() { return { results: db.prepare(this.sql).all(...this.args) } }
    async run() {
      const info = db.prepare(this.sql).run(...this.args)
      return { meta: { changes: Number(info.changes) } }
    }
  }
  const env = {
    DB: {
      prepare: (sql) => new Statement(sql),
      batch: async (statements) => {
        const out = []
        for (const statement of statements) out.push(await statement.run())
        return out
      },
    },
    SESSION_SECRET: 'loop2-unit-test-secret',
    BACHS_API_KEY: 'sk_sandbox_loop2_unit_test', VALUE_SEQUENCE_HOLDS: '0',
    BREVO_API_KEY: 'brevo-loop2-test',
    BREVO_SENDER_EMAIL: 'hello@dropimus.com',
    ...extra,
  }
  return { db, env }
}

const call = (env, path, { method = 'GET', body, admin = false } = {}) => handleScholarships(
  new Request(`https://dropimus.com${path}`, {
    method,
    headers: {
      'content-type': 'application/json', origin: 'https://dropimus.com',
      'x-dropimus-buyer': '1', 'cf-ipcountry': 'NG', 'cf-connecting-ip': '203.0.113.44',
    },
    body: body ? JSON.stringify(body) : undefined,
  }), env, new URL(`https://dropimus.com${path}`), {}, admin)

function seedOrder(db, over = {}) {
  const order = {
    id: 'sch_loop2_1', email: 'buyer@example.com', name: 'Buyer', amount_minor: 490000,
    currency: 'NGN', status: 'paid', environment: 'sandbox',
    payment_reference: 'drp_sch_loop2_ref', provider_reference: 'chk_loop2',
    product_id: 'database', partner_code: null, commission_minor: 0,
    commission_status: 'not_earned', ...over,
  }
  db.prepare(`INSERT INTO scholarship_orders
    (id,feasibility_id,email,name,amount_minor,currency,status,environment,payment_reference,
     provider_reference,product_id,checkout_url,partner_code,commission_minor,commission_status,paid_at)
    VALUES (?,'feas_loop2',?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(order.id, order.email, order.name, order.amount_minor, order.currency, order.status,
      order.environment, order.payment_reference, order.provider_reference, order.product_id,
      'https://sandbox.bachs.io/checkout/chk_loop2', order.partner_code, order.commission_minor,
      order.commission_status, order.status === 'paid' ? new Date().toISOString() : null)
  return order
}

function seedEntitlement(db, orderId, email = 'buyer@example.com') {
  db.prepare(`INSERT INTO scholarship_entitlements
    (id,order_id,email,status,activated_at,expires_at,product_id)
    VALUES (?,?,?,'active',?,?,'database')`)
    .run(`ent_${orderId}`, orderId, email, new Date().toISOString(),
      new Date(Date.now() + 86400000).toISOString())
}

test('P0: attacker pre-seeded pending checkout token dies on resume and payment, mailbox token works', async () => {
  const { db, env } = makeEnv()
  const realFetch = globalThis.fetch
  const bachsBodies = []
  const brevoBodies = []
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('brevo.com')) {
      brevoBodies.push(JSON.parse(init.body))
      return Response.json({ messageId: 'msg_loop2' })
    }
    bachsBodies.push(JSON.parse(init.body))
    return Response.json({ data: { checkout_id: 'chk_preseed', checkout_url: 'https://sandbox.bachs.io/checkout/chk_preseed' } })
  }
  try {
    const attacker = await (await call(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'victim@example.com', name: 'Victim' },
    })).json()
    assert.equal(attacker.ok, true)
    assert.ok(attacker.orderToken, 'creator receives the current-generation token')
    const preseedSuccessToken = new URL(bachsBodies[0].success_url).searchParams.get('token')
    assert.ok(preseedSuccessToken && preseedSuccessToken !== attacker.orderToken)
    assert.equal(JSON.stringify(attacker).includes(preseedSuccessToken), false,
      'success generation is never returned to the checkout creator')

    const victim = await (await call(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'victim@example.com' },
    })).json()
    assert.equal(victim.code, 'check_email')
    assert.equal(victim.orderToken, undefined)
    assert.equal(brevoBodies.length, 1, 'resume link goes to the mailbox only')
    const resumeText = brevoBodies[0].textContent
    const deliveryLine = resumeText.split('\n').find((line) => line.startsWith('After payment'))
    const mailboxSuccessToken = new URL(deliveryLine.split(': ').slice(1).join(': ')).searchParams.get('token')
    assert.ok(mailboxSuccessToken)
    assert.notEqual(mailboxSuccessToken, attacker.orderToken)
    assert.notEqual(mailboxSuccessToken, preseedSuccessToken)

    const attackerBeforePay = await (await call(env,
      `/api/scholarships/order-status?order=${attacker.orderId}&token=${attacker.orderToken}`)).json()
    assert.equal(attackerBeforePay.ownershipVerified, false, 'resume rotation kills the pre-seed token before payment')
    assert.equal(attackerBeforePay.downloadUrl, null)

    const row = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(attacker.orderId)
    const paid = await scholarshipPaymentEvent(env,
      { id: 'evt_loop2_pay', type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', charge_id: 'chg_loop2',
        reference: row.payment_reference, metadata: { scholarship_order_id: row.id } })
    assert.equal(paid.applied, true)
    const paidRow = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(row.id)
    assert.equal(paidRow.bachs_charge_id, 'chg_loop2', 'charge id stored for Desk refunds')

    const attackerAfterPay = await (await call(env,
      `/api/scholarships/order-status?order=${row.id}&token=${attacker.orderToken}`)).json()
    assert.equal(attackerAfterPay.status, 'confirmed')
    assert.equal(attackerAfterPay.ownershipVerified, false)
    assert.equal(attackerAfterPay.downloadUrl, null)
    assert.equal(attackerAfterPay.maskedEmail, undefined)
    assert.equal(attackerAfterPay.amountMinor, undefined)

    const attackerResend = await call(env, '/api/scholarships/resend-csv', {
      method: 'POST', body: { order: row.id, token: attacker.orderToken },
    })
    assert.equal(attackerResend.status, 403)

    const mailbox = await (await call(env,
      `/api/scholarships/order-status?order=${row.id}&token=${mailboxSuccessToken}`)).json()
    assert.equal(mailbox.ownershipVerified, true, 'mailbox success generation is promoted by payment')
    assert.match(mailbox.downloadUrl, /download\.csv\?token=/)
  } finally { globalThis.fetch = realFetch }
})

test('legitimate creator token works before payment and success token works after', async () => {
  const { db, env } = makeEnv()
  const realFetch = globalThis.fetch
  const bachsBodies = []
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('brevo.com')) return Response.json({ messageId: 'msg_loop2b' })
    bachsBodies.push(JSON.parse(init.body))
    return Response.json({ data: { checkout_id: 'chk_legit', checkout_url: 'https://sandbox.bachs.io/checkout/chk_legit' } })
  }
  try {
    const checkout = await (await call(env, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'legit@example.com', name: 'Legit' },
    })).json()
    assert.equal(checkout.ok, true)
    const successToken = new URL(bachsBodies[0].success_url).searchParams.get('token')
    const pending = await (await call(env,
      `/api/scholarships/order-status?order=${checkout.orderId}&token=${checkout.orderToken}`)).json()
    assert.equal(pending.ownershipVerified, true)
    const row = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(checkout.orderId)
    await scholarshipPaymentEvent(env,
      { id: 'evt_loop2_legit', type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN',
        reference: row.payment_reference, metadata: { scholarship_order_id: row.id } })
    const creatorAfter = await (await call(env,
      `/api/scholarships/order-status?order=${row.id}&token=${checkout.orderToken}`)).json()
    assert.equal(creatorAfter.ownershipVerified, false, 'payment rotates away from the creator token')
    const successAfter = await (await call(env,
      `/api/scholarships/order-status?order=${row.id}&token=${successToken}`)).json()
    assert.equal(successAfter.ownershipVerified, true)
    assert.match(successAfter.downloadUrl, /download\.csv\?token=/)
    // Webhook replay must not rotate again and kill the success token.
    await scholarshipPaymentEvent(env,
      { id: 'evt_loop2_legit_replay', type: 'collection.succeeded' },
      { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN',
        reference: row.payment_reference, metadata: { scholarship_order_id: row.id } })
    const successReplay = await (await call(env,
      `/api/scholarships/order-status?order=${row.id}&token=${successToken}`)).json()
    assert.equal(successReplay.ownershipVerified, true)
  } finally { globalThis.fetch = realFetch }
})

test('rate limits fail closed on paid paths', async () => {
  const broken = { DB: { prepare() { throw new Error('d1 down') } } }
  assert.equal(await checkRateLimit(broken, 'paid', 'x', 5, 60, 1, { failClosed: true }), false)
  assert.equal(await checkRateLimit({}, 'paid', 'y', 5, 60, 1, { failClosed: true }), false)
  assert.equal(await checkRateLimit({}, 'free', 'z', 5, 60), true, 'non-paid paths keep the memory fallback')

  const { db, env } = makeEnv()
  const realFetch = globalThis.fetch
  let bachsCalls = 0
  globalThis.fetch = async () => { bachsCalls += 1; return Response.json({}) }
  const guarded = {
    ...env,
    DB: {
      prepare(sql) {
        if (String(sql).includes('rate_limits')) throw new Error('rate store down')
        return env.DB.prepare(sql)
      },
      batch: env.DB.batch,
    },
  }
  try {
    const response = await call(guarded, '/api/scholarships/checkout', {
      method: 'POST', body: { product: 'database', email: 'limited@example.com' },
    })
    assert.equal(response.status, 429, 'paid checkout refuses when the rate store fails')
    assert.equal(bachsCalls, 0)
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM scholarship_orders').get().c, 0)
  } finally { globalThis.fetch = realFetch }
})

test('scholarship partial refunds accumulate until cumulative full revokes and claws back', async () => {
  const { db, env } = makeEnv()
  const order = seedOrder(db, {
    partner_code: 'PARTNER40', commission_minor: 196000,
    commission_status: 'pending_delivery_refund_window',
  })
  seedEntitlement(db, order.id)
  const first = await scholarshipPaymentEvent(env,
    { id: 'evt_refund_partial_1', type: 'refund.paid' },
    { amount: '2000.00', currency: 'NGN', reference: 'ref_partial_1',
      metadata: { scholarship_order_id: order.id } })
  assert.equal(first.partial, true)
  assert.equal(first.refundedMinor, 200000)
  let row = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(order.id)
  assert.equal(row.status, 'paid')
  assert.equal(row.refunded_minor, 200000)
  assert.equal(row.commission_status, 'clawback_pending')
  assert.equal(db.prepare('SELECT status FROM scholarship_entitlements WHERE order_id = ?').get(order.id).status, 'active')

  const duplicate = await scholarshipPaymentEvent(env,
    { id: 'evt_refund_partial_1', type: 'refund.paid' },
    { amount: '2000.00', currency: 'NGN', reference: 'ref_partial_1',
      metadata: { scholarship_order_id: order.id } })
  assert.equal(duplicate.duplicate, true, 'redelivered partial never counts twice')
  row = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(order.id)
  assert.equal(row.refunded_minor, 200000)

  const second = await scholarshipPaymentEvent(env,
    { id: 'evt_refund_partial_2', type: 'refund.paid' },
    { amount: '2900.00', currency: 'NGN', reference: 'ref_partial_2',
      metadata: { scholarship_order_id: order.id } })
  assert.equal(second.refunded, true, 'cumulative partials reaching the paid amount are a full refund')
  assert.equal(second.refundedMinor, 490000)
  row = db.prepare('SELECT * FROM scholarship_orders WHERE id = ?').get(order.id)
  assert.equal(row.status, 'refunded')
  assert.equal(row.refunded_minor, 490000)
  assert.equal(row.commission_status, 'clawed_back')
  assert.equal(db.prepare('SELECT status FROM scholarship_entitlements WHERE order_id = ?').get(order.id).status, 'revoked')
})

test('Desk database refund initiation: explicit amount, idempotency, one live attempt', async () => {
  const { db, env } = makeEnv()
  const order = seedOrder(db, {
    partner_code: 'PARTNER40', commission_minor: 196000,
    commission_status: 'pending_delivery_refund_window',
  })
  seedEntitlement(db, order.id)

  const nonAdmin = await call(env, '/api/scholarships/admin/refund', {
    method: 'POST', body: { orderId: order.id, amountMinor: 200000, confirm: true },
  })
  assert.equal(nonAdmin.status, 401)
  const unconfirmed = await call(env, '/api/scholarships/admin/refund', {
    method: 'POST', admin: true, body: { orderId: order.id, amountMinor: 200000 },
  })
  assert.equal(unconfirmed.status, 400)

  let refundPosts = 0
  const refundBodies = []
  const fetchImpl = async (url, init) => {
    if (String(url).includes('/v1/checkout-sessions/')) {
      return Response.json({ data: { charge_id: 'chg_from_session' } })
    }
    refundPosts += 1
    refundBodies.push(JSON.parse(init.body))
    return Response.json({ data: { id: 'refund_loop2_1', status: 'processing' } })
  }
  const missingAmount = await initiateScholarshipRefund(env, order.id, { fetchImpl })
  assert.equal(missingAmount.ok, false)
  assert.equal(refundPosts, 0, 'no amount, no Bachs call')
  const tooMuch = await initiateScholarshipRefund(env, order.id, { amountMinor: 490001, fetchImpl })
  assert.equal(tooMuch.ok, false)
  assert.equal(refundPosts, 0)

  const initiated = await initiateScholarshipRefund(env, order.id, { amountMinor: 200000, fetchImpl })
  assert.equal(initiated.ok, true)
  assert.equal(initiated.refund.status, 'processing')
  assert.equal(refundPosts, 1)
  assert.equal(refundBodies[0].amount, '2000.00', 'explicit amount always sent')
  assert.equal(refundBodies[0].charge_id, 'chg_from_session')
  assert.equal(refundBodies[0].reference, refundBodies[0].idempotency_key)
  assert.equal(db.prepare('SELECT bachs_charge_id FROM scholarship_orders WHERE id = ?').get(order.id).bachs_charge_id,
    'chg_from_session')

  const replay = await initiateScholarshipRefund(env, order.id, { amountMinor: 200000, fetchImpl })
  assert.equal(replay.idempotentReplay, true)
  assert.equal(refundPosts, 1, 'same live attempt is never resent')
  const conflict = await initiateScholarshipRefund(env, order.id, { amountMinor: 100000, fetchImpl })
  assert.equal(conflict.ok, false)
  assert.equal(conflict.status, 409)
  assert.equal(refundPosts, 1)

  const landed = await scholarshipPaymentEvent(env,
    { id: 'evt_refund_loop2_paid', type: 'refund.paid' },
    { id: 'refund_loop2_1', amount: '2000.00', currency: 'NGN',
      reference: refundBodies[0].reference, metadata: { scholarship_order_id: order.id } })
  assert.equal(landed.partial, true)
  assert.equal(db.prepare('SELECT refunded_minor FROM scholarship_orders WHERE id = ?').get(order.id).refunded_minor, 200000)
  assert.equal(db.prepare('SELECT status FROM refund_requests WHERE order_id = ?').get(order.id).status, 'paid')

  const bundle = seedOrder(db, { id: 'sch_loop2_bundle', product_id: 'bundle', payment_reference: 'drp_bundle_ref' })
  const bundleResult = await initiateScholarshipRefund(env, bundle.id, { amountMinor: 100000, fetchImpl })
  assert.equal(bundleResult.ok, false)
  assert.match(bundleResult.error, /execution refund queue/)
  assert.equal(refundPosts, 1, 'bundle refund never double-initiates here')
})

test('migration shape: new columns once on fresh chain, 0059 rerun-safe pre-runtime', () => {
  const { db } = makeEnv()
  const columns = db.prepare('PRAGMA table_info(scholarship_orders)').all().map((row) => row.name)
  for (const name of ['token_version', 'success_token_version', 'refunded_minor', 'bachs_charge_id']) {
    assert.equal(columns.filter((column) => column === name).length, 1, `${name} exists exactly once`)
  }
  const bare = new DatabaseSync(':memory:')
  bare.exec(`CREATE TABLE scholarship_orders
    (id TEXT PRIMARY KEY, status TEXT, refunded_at TEXT, paid_at TEXT)`)
  const sql0059 = readFileSync(new URL('../migrations/0059_scholarship_token_rotation_refunds.sql', import.meta.url), 'utf8')
  bare.exec(sql0059)
  bare.exec(sql0059)
  assert.doesNotMatch(sql0059.replace(/^--.*$/gm, ''), /ALTER TABLE/i, 'no bare add-column that can block a push-only deploy')
})

test('copy and hygiene: two-lane access, shared-pool capacity, gitignore, CSP, legal gutter, docs', () => {
  assert.match(ACCESS_MODES.customer_account.detail, /public no-login items are agent-submitted/i)
  assert.match(ACCESS_MODES.customer_account.detail, /sign in yourself/i)
  assert.match(ACCESS_MODES.organisation_authorised.detail, /public no-login items are agent-submitted/i)
  assert.match(ACCESS_MODES.organisation_authorised.detail, /authorised representative approves declarations/i)

  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  const scholarshipsPage = read('src/scholarships.tsx')
  const scholarshipsWorker = read('worker/scholarships.js')
  assert.match(scholarshipsPage, /10-place cohort that shares one execution pool/)
  assert.doesNotMatch(scholarshipsPage, /of 10 preparation places left/)
  assert.match(scholarshipsWorker, /10-place preparation cohort fills\. Cohort places also draw on the one shared execution pool/)
  assert.match(read('src/App.tsx'), /10-place cohort drawing on the one shared execution pool/)

  const gitignore = read('.gitignore')
  assert.match(gitignore, /^\.dev\.vars$/m)
  assert.match(gitignore, /^\.env\.\*$/m)
  assert.doesNotMatch(read('public/_headers'), /workers\.dev/)

  const main = read('src/main.tsx')
  assert.ok(main.indexOf('v118.css') > main.indexOf('v117.css'), 'v118 imported last')
  const v117 = read('src/v117.css')
  assert.match(v117, /--route-gutter/)
  assert.match(v117, /\.route-masthead\{padding-inline:var\(--route-gutter\)/)
  assert.match(v117, /\.route-main\{[^}]*padding-inline:var\(--route-gutter\)/)
  assert.match(v117, /\.route-footer\{padding-inline:var\(--route-gutter\)/)

  const docs = read('docs/dropimus-desk-production.md')
  assert.doesNotMatch(docs, /does not yet contain the server-side Desk API/)
  assert.doesNotMatch(docs, /still require the server integration/)
  assert.match(docs, /Live verification still owed/)
  assert.match(docs, /implemented/)
})
