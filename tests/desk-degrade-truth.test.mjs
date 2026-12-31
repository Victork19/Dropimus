import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const index = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8')
const wrangler = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')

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

test('emergency guard config is dated and buyer paths stay allowed', () => {
  assert.ok(wrangler.includes('D1_KNOWN_USAGE_FLOOR = "4500000"'))
  assert.ok(wrangler.includes('D1_EMERGENCY_UNTIL = "2027-01-01T00:00:00Z"'))
  assert.ok(wrangler.includes('D1_DESK_UNPAUSE_UNTIL = "2027-01-01T00:00:00Z"'))
  assert.ok(index.includes("p === '/api/executions/operator/queue'"))
  assert.ok(index.includes('Boolean(await sessionFor(request, env))'))
  assert.ok(index.includes('Cron, MCP'))
  for (const path of ['/api/auth/login', '/api/webhooks/bachs', '/api/scholarships/download.csv']) {
    assert.ok(index.includes(path), path)
  }
})
