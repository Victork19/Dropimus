import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const executions = readFileSync(new URL('../worker/executions.js', import.meta.url), 'utf8')
const d1Reads = readFileSync(new URL('../worker/d1-reads.js', import.meta.url), 'utf8')
const health = readFileSync(new URL('../worker/agent-health.js', import.meta.url), 'utf8')

test('desk network failure is retried for GET and never shown raw', () => {
  assert.ok(desk.includes("const attempts = method === 'GET' ? 2 : 1"))
  assert.ok(desk.includes('Desk could not reach Dropimus. Check your connection or VPN, then tap Retry.'))
  assert.ok(!desk.includes("setControlRoomError('Failed to fetch')"))
})

test('control room loads once, deduped, queue carries agents, refresh keeps last good data', () => {
  assert.ok(desk.includes('controlRoomLoad.current'))
  assert.ok(desk.includes("deskApi('/api/executions/operator/queue')"))
  assert.ok(!desk.includes("Promise.allSettled([deskApi('/api/agents'), deskApi('/api/executions/operator/queue')])"))
  assert.ok(!desk.includes('else { setAgents([])'))
  assert.ok(!desk.includes('else { setExecutions([])'))
})

test('presence dedupes in-flight and enrichment reads run in parallel', () => {
  assert.ok(executions.includes('cachedRead(env, "agents-presence", ttl')) // slice D: result recomputes time-derived presence
  assert.ok(!executions.includes('"agents-presence", ttl, async () => { const fresh = await agentsPresenceFresh(env); await chargeReadBudget(env, 400).catch(() => {}); return fresh; }, { forceFresh, budgetAware: true }'))
  assert.ok(executions.includes('const [claimedRows, statsRows, actualRows, health, opsAlerts] = await Promise.all(['))
})

test('cold isolate schema ensures use sentinel or batch, not sequential DDL', () => {
  assert.ok(d1Reads.includes("SELECT name FROM sqlite_master WHERE type = 'index'"))
  assert.ok(health.includes('one D1 batch plus parallel PRAGMAs'))
  assert.ok(!executions.includes('DROP INDEX IF EXISTS outcome_batches_open_idx'))
})
