import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
test('catalog row Hide button hides live entry, delete only for hidden', () => {
  const desk = read('src/desk.tsx'), worker = read('worker/executions.js')
  assert.ok(desk.includes('catalog-hide-button'))
  assert.ok(desk.includes('toggleVisibility'))
  assert.ok(desk.includes("offer.active ? 'Hide' : 'Show'"))
  assert.ok(desk.includes('active: nextActive'))
  assert.ok(desk.includes('expectedSnapshot: offer'))
  assert.ok(desk.includes('disabled={offer.active || saving || deleting || Boolean(toggling)}'))
  assert.ok(worker.includes('Live executions cannot be deleted. Hide this execution first'))
  assert.ok(worker.includes('confirmations.confirm_hidden !== true'))
  assert.ok(worker.includes('deletable: !offer.active'))
})

// Regression 1 Jan 2027: Victor Hide did nothing. Desk offers carry
// enrichment (references, protectedFinalFive, deletable, deleteBlockReason)
// and no updatedAt, while the worker compared the posted expectedSnapshot
// to the bare canonical row with raw JSON.stringify, so every Hide, Show
// and Edit save refused 409 "changed since loaded". This drives the exact
// frontend payload through a real Desk session.
import { readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker from '../worker/index.js'

test('desk session Hide then Show with exact frontend payload', async () => {
  const db = new DatabaseSync(':memory:')
  const migrations = readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort()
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
    ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'correct-horse-battery', SESSION_SECRET: 'test-session-secret',
    FRONTEND_ORIGIN: 'https://desk.dropimus.com',
    ASSETS: { fetch: async () => new Response('asset', { status: 404 }) },
  }
  const call = async (path, { method = 'GET', body, cookie } = {}) => {
    const r = await worker.fetch(new Request(`https://desk.dropimus.com${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: 'https://desk.dropimus.com', 'x-dropimus-desk': '1', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env)
    const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
    return { status: r.status, headers: r.headers, json, text }
  }
  const login = await call('/api/auth/login', { method: 'POST', body: { email: 'admin@example.com', password: 'correct-horse-battery' } })
  assert.equal(login.status, 200, login.text)
  const cookie = login.headers.get('set-cookie').split(';')[0]

  let r = await call('/api/executions/catalog', { cookie })
  assert.equal(r.status, 200, r.text)
  const offer = r.json.offers.find((o) => o.slug === 'grant-hunter-operator')
  assert.equal(offer.active, true)
  assert.ok(offer.updatedAt, 'Desk offer carries updatedAt concurrency token')
  assert.ok(offer.references, 'Desk offer carries enrichment that broke the old compare')

  // Exact toggleVisibility payload from src/desk.tsx.
  r = await call('/api/executions/catalog', { method: 'POST', cookie,
    body: { ...offer, active: false, expectedUpdatedAt: offer.updatedAt, expectedSnapshot: offer } })
  assert.equal(r.status, 200, r.text)
  assert.equal(r.json.ok, true)
  assert.equal(db.prepare("SELECT active FROM outcome_catalog WHERE slug = 'grant-hunter-operator'").get().active, 0)

  r = await call('/api/executions/catalog', { cookie })
  const hidden = r.json.offers.find((o) => o.slug === 'grant-hunter-operator')
  assert.equal(hidden.active, false)
  assert.equal(hidden.deletable, true)

  // Stale concurrency token still refuses and changes nothing.
  r = await call('/api/executions/catalog', { method: 'POST', cookie,
    body: { ...hidden, active: true, expectedUpdatedAt: '2000-01-01 00:00:00', expectedSnapshot: hidden } })
  assert.equal(r.status, 409, r.text)
  assert.equal(db.prepare("SELECT active FROM outcome_catalog WHERE slug = 'grant-hunter-operator'").get().active, 0)

  // Show again with the fresh payload.
  r = await call('/api/executions/catalog', { method: 'POST', cookie,
    body: { ...hidden, active: true, expectedUpdatedAt: hidden.updatedAt, expectedSnapshot: hidden } })
  assert.equal(r.status, 200, r.text)
  assert.equal(db.prepare("SELECT active FROM outcome_catalog WHERE slug = 'grant-hunter-operator'").get().active, 1)

  // No Desk session, no hide.
  r = await call('/api/executions/catalog', { method: 'POST',
    body: { ...hidden, active: false, expectedSnapshot: hidden } })
  assert.equal(r.status, 403, r.text)
})
