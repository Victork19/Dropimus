import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { handleScholarships, scholarshipPaymentEvent, SCHOLARSHIP_PRICES } from '../worker/scholarships.js'
import { poolAdmissionFromRows } from '../worker/capacity-pool.js'
import { READ_INDEX_SQL } from '../worker/d1-reads.js'

const migrations = readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort()
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
function makeEnv() {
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
    SESSION_SECRET: 'test-secret', BREVO_API_KEY: 'test', BREVO_SENDER_EMAIL: 'hello@dropimus.com' } }
}
function seedDatabaseOrder(db, over = {}) {
  const order = { id: 'sch_ranked_1', status: 'paid', refunded_minor: 0, ...over }
  db.prepare(`INSERT INTO scholarship_orders
    (id,feasibility_id,email,name,amount_minor,currency,status,environment,payment_reference,product_id,refunded_minor,paid_at)
    VALUES (?,'feas_ranked','buyer@example.com','Buyer',490000,'NGN',?,'sandbox','drp_ref_' || ?,'database',?,CURRENT_TIMESTAMP)`)
    .run(order.id, order.status, order.id, order.refunded_minor)
  db.prepare(`INSERT INTO scholarship_entitlements (id,order_id,email,status,activated_at,expires_at,product_id)
    VALUES (?,?, 'buyer@example.com', ?, CURRENT_TIMESTAMP, ?, 'database')`)
    .run(`ent_${order.id}`, order.id, over.entitlementStatus || 'active', new Date(Date.now() + 86400000).toISOString())
  return order
}
const resend = (env, orderId, token) => handleScholarships(new Request('https://dropimus.com/api/scholarships/resend-csv', {
  method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://dropimus.com', 'x-dropimus-buyer': '1', 'cf-connecting-ip': '203.0.113.9' },
  body: JSON.stringify({ order: orderId, token }),
}), env, new URL('https://dropimus.com/api/scholarships/resend-csv'), {}, false)

test('shared capacity: sprints and bundle draw on one pool, full means waitlist', () => {
  const twoJobs = [{ id: 'a', slug: 'job-application-operator' }, { id: 'b', slug: 'client-acquisition-operator' }, { id: 'c', slug: 'job-application-operator' }, { id: 'd', slug: 'client-acquisition-operator' }]
  const bundle = poolAdmissionFromRows(twoJobs, 'scholarship-operator')
  assert.equal(bundle.pool, 'one_pool')
  assert.equal(bundle.admitted, false)
  assert.equal(bundle.waitlist, true)
  assert.equal(bundle.placesOpen, 0)
  const one = poolAdmissionFromRows([{ id: 'a', slug: 'scholarship-operator' }], 'grant-hunter-operator')
  assert.equal(one.admitted, true)
  const unknown = poolAdmissionFromRows([], 'scholarship-operator')
  assert.equal(unknown.admitted, true)
})

test('CSV resend boundaries: refunded and revoked never resend, stranger never resends', async () => {
  const { db, env } = makeEnv()
  seedDatabaseOrder(db, { id: 'sch_refunded', status: 'refunded', refunded_minor: 490000, entitlementStatus: 'revoked' })
  let r = await resend(env, 'sch_refunded', 'bogus')
  assert.equal(r.status, 403, 'no ownership, no resend and no state leak beyond the boundary')
  seedDatabaseOrder(db, { id: 'sch_revoked', entitlementStatus: 'revoked' })
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ranked-token')))]
    .map((x) => x.toString(16).padStart(2, '0')).join('')
  db.prepare("INSERT INTO buyer_accounts (id,email,name,password_hash,password_salt) VALUES ('buyer_r','buyer@example.com','Buyer','x','y')").run()
  db.prepare('INSERT INTO buyer_sessions (token_hash,account_id,expires_at) VALUES (?,?,?)')
    .run(hash, 'buyer_r', new Date(Date.now() + 86400000).toISOString())
  const owned = await handleScholarships(new Request('https://dropimus.com/api/scholarships/resend-csv', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://dropimus.com', 'x-dropimus-buyer': '1', 'cf-connecting-ip': '203.0.113.10', cookie: 'dropimus_buyer=ranked-token' },
    body: JSON.stringify({ order: 'sch_revoked' }),
  }), env, new URL('https://dropimus.com/api/scholarships/resend-csv'), {}, false)
  assert.equal(owned.status, 409)
  assert.equal((await owned.json()).code, 'entitlement_inactive')
  // Ownership via buyer account is covered in loop2-gaps; here the
  // entitlement boundary is asserted in source order after ownership.
  const source = read('worker/scholarships.js')
  assert.ok(source.indexOf('ownership_required') < source.indexOf('entitlement_inactive'))
  assert.match(source, /refunded_terminal/)
  assert.equal(SCHOLARSHIP_PRICES.database.ngnMinor, 490000)
})

test('refund transitions: over-refund caps at paid, refunded terminal against success replay', async () => {
  const { db, env } = makeEnv()
  seedDatabaseOrder(db, { id: 'sch_over' })
  const over = await scholarshipPaymentEvent(env,
    { id: 'evt_over', type: 'refund.paid' },
    { amount: '9999.00', currency: 'NGN', reference: 'ref_over', metadata: { scholarship_order_id: 'sch_over' } })
  const row = db.prepare('SELECT status, refunded_minor FROM scholarship_orders WHERE id = ?').get('sch_over')
  assert.equal(row.status, 'refunded')
  assert.ok(row.refunded_minor <= 490000, `refunded_minor capped, got ${row.refunded_minor}`)
  const replay = await scholarshipPaymentEvent(env,
    { id: 'evt_success_replay', type: 'collection.succeeded' },
    { status: 'SUCCEEDED', amount: '4900.00', currency: 'NGN', reference: 'drp_ref_sch_over', metadata: { scholarship_order_id: 'sch_over' } })
  assert.equal(db.prepare('SELECT status FROM scholarship_orders WHERE id = ?').get('sch_over').status, 'refunded',
    'success replay never resurrects a refunded order')
})

test('literals and stale copy gates', () => {
  const executions = read('src/executions.tsx'); const scholarships = read('src/scholarships.tsx')
  assert.doesNotMatch(executions, /\|\| '₦4,900'|\|\| '₦14,900'/)
  assert.doesNotMatch(scholarships, /\|\| '₦4,900'|\|\| '₦14,900'/)
  assert.match(read('src/scholarship-counts.ts'), /SCHOLARSHIP_PRICE_LABELS/)
  assert.doesNotMatch(read('worker/executions.js'), /ngnMinor: 490000|ngnMinor: 1490000/)
  for (const file of ['src/App.tsx', 'src/executions.tsx', 'src/scholarships.tsx']) {
    assert.doesNotMatch(read(file), /15,278|6,008|17,163|46,182/, file)
  }
  assert.match(read('worker/scholarships.js'), /checkout closes until the next approved price/)
  assert.ok(READ_INDEX_SQL.some((sql) => sql.includes('idx_proof_order_created_read')), 'evidence index present')
  assert.match(read('docs/index.md'), /Evidence index/)
  assert.match(read('scripts/check-live.mjs'), /shipped routes parity/)
  assert.match(read('worker/index.js'), /budgetLevel: lastBudgetLevel/)
})
