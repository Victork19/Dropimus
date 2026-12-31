import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const index = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8')
const wrangler = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')
const executions = readFileSync(new URL('../worker/executions.js', import.meta.url), 'utf8')

test('D1 degrade is Desk data paused, never backend disconnected or false zero', () => {
  assert.ok(index.includes("code: 'd1_emergency_degrade'"))
  assert.ok(index.includes('Desk data is paused until the daily reset'))
  assert.ok(index.includes('Backend is connected, requests and agents are not deleted'))
  assert.ok(!index.includes('D1 emergency degrade until the daily reset. Buyer'))
  assert.ok(desk.includes("payload.code === 'd1_emergency_degrade'"))
  assert.ok(desk.includes('deskPausedMessage(payload.retryAfterUtc)'))
  assert.ok(desk.includes('Desk data paused, backend connected'))
  assert.ok(desk.includes('Requests paused, not empty.'))
  assert.ok(desk.includes('Agents paused, not disconnected.'))
  assert.ok(desk.includes('Needs you paused, not empty.'))
  assert.ok(desk.includes('not zero, data paused'))
  assert.ok(desk.includes("deskPausedUntil && !executions.length ? 'Paused'"))
  assert.ok(desk.includes("deskPausedUntil && !agents.length ? 'Paused'"))
})

test('pause guard removed in config, authenticated Desk never paused', () => {
  assert.ok(wrangler.includes('D1_KNOWN_USAGE_FLOOR = "0"'))
  assert.ok(wrangler.includes('D1_EMERGENCY_UNTIL = ""'))
  assert.ok(!wrangler.includes('2027-01-01T00:00:00Z'))
  assert.ok(index.includes('an authenticated Desk session is never paused'))
  assert.ok(!executions.includes('Desk data is paused'))
  assert.ok(executions.includes('desk_data_unavailable'))
  assert.ok(index.includes('Boolean(await sessionFor(request, env))'))
  assert.ok(index.includes('Unauthenticated and agent reads keep the guard'))
  for (const path of ['/api/auth/login', '/api/webhooks/bachs', '/api/scholarships/download.csv']) {
    assert.ok(index.includes(path), path)
  }
})

import { readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker from '../worker/index.js'

test('authenticated Desk unpause returns requests and agents, unauthenticated stays paused', async () => {
  const db = new DatabaseSync(':memory:')
  for (const name of readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort())
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'))
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args }
    bind(...args) { return new Statement(this.sql, args) }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null }
    async all() { return { results: db.prepare(this.sql).all(...this.args) } }
    async run() { const info = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(info.changes) } } }
  }
  const future = new Date(Date.now() + 3600000).toISOString()
  const env = {
    DB: { prepare: (sql) => new Statement(sql), batch: async (s) => { const o = []; for (const x of s) o.push(await x.run()); return o } },
    ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'correct-horse-battery',
    SESSION_SECRET: 'test-session-secret-at-least-32-chars-long',
    FRONTEND_ORIGIN: 'https://desk.dropimus.com', DESK_ORIGIN: 'https://desk.dropimus.com',
    D1_EMERGENCY_UNTIL: future,
    D1_KNOWN_USAGE_DAY: new Date().toISOString().slice(0, 10), D1_KNOWN_USAGE_FLOOR: '4500000',
    ASSETS: { fetch: async () => new Response('asset', { status: 404 }) },
  }
  const call = async (path, { method = 'GET', body, headers = {} } = {}) => {
    const response = await worker.fetch(new Request(`https://desk.dropimus.com${path}`, {
      method, headers: { 'Content-Type': 'application/json', Origin: 'https://desk.dropimus.com', 'x-dropimus-desk': '1', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env)
    const text = await response.text(); let json = null
    try { json = JSON.parse(text) } catch {}
    return { status: response.status, headers: response.headers, json, text }
  }
  const login = await call('/api/auth/login', { method: 'POST', body: { email: 'admin@example.com', password: 'correct-horse-battery' } })
  assert.equal(login.status, 200, login.text)
  assert.match(login.headers.get('set-cookie') || '', /Domain=\.dropimus\.com/)
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0]
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, status, payment_status, token_hash, deposit_display, pilot_display)
    VALUES ('drp_unpause1','job-search','Job Search','Buyer','buyer@example.com','Buyer','Apply',500000,'NGN','queued','Successful','x','NGN 5,000','NGN 5,000')`).run()
  db.prepare(`INSERT INTO mcp_agents (id, name, last_seen_at, first_seen_at, calls, last_method)
    VALUES ('agent-jacky-1','Jacky',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,5,'agent_heartbeat')`).run()
  const queue = await call('/api/executions/operator/queue', { headers: { Cookie: cookie } })
  assert.equal(queue.status, 200, queue.text)
  assert.equal(queue.json.entries.length, 1)
  assert.equal(queue.json.agents.agents.length, 1)
  const agents = await call('/api/agents', { headers: { Cookie: cookie } })
  assert.equal(agents.status, 200, agents.text)
  assert.equal(agents.json.agents.length, 1)
  for (const path of ['/api/executions/operator/queue', '/api/agents']) {
    const denied = await call(path)
    assert.equal(denied.status, 503, path)
    assert.equal(denied.json.code, 'd1_emergency_degrade', path)
  }
})
