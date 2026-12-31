import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { shapeAgent } from '../worker/executions.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const now = Date.parse('2026-12-31T16:00:00.000Z')
const base = { id: 'agent-x-1', name: 'X', role: 'worker', first_seen_at: '2026-12-31T15:00:00.000Z',
  last_seen_at: '1970-01-01T00:00:00.000Z', calls: 0, last_method: '', has_credential: 1,
  credential_issued_at: '2026-12-31T15:00:00.000Z', credential_last_used_at: null, credential_revoked_at: null }

test('generated keys are pending, never connected or offline', () => {
  const agent = shapeAgent({ ...base }, now)
  assert.equal(agent.presence, 'pending_connection')
  assert.equal(agent.connectionState, 'pending_connection')
  assert.equal(agent.connected, false)
  assert.equal(agent.pendingConnection, true)
  assert.equal(agent.lastSeenAt, null)
  assert.equal(agent.secondsAgo, null)
})

test('first MCP call turns pending into connected, then idle and offline by age', () => {
  const used = { ...base, credential_last_used_at: '2026-12-31T15:59:00.000Z',
    last_seen_at: '2026-12-31T15:59:00.000Z', calls: 1, last_method: 'agent_heartbeat' }
  assert.equal(shapeAgent(used, now).presence, 'connected')
  assert.equal(shapeAgent({ ...used, last_seen_at: '2026-12-31T15:30:00.000Z' }, now).presence, 'idle')
  assert.equal(shapeAgent({ ...used, last_seen_at: '2026-12-31T14:00:00.000Z' }, now).presence, 'offline')
})

test('rotated keys are pending again until the new credential is used', () => {
  const rotated = { ...base, calls: 40, last_method: 'agent_heartbeat',
    last_seen_at: '2026-12-31T15:59:00.000Z',
    credential_issued_at: '2026-12-31T15:59:30.000Z', credential_last_used_at: null }
  assert.equal(shapeAgent(rotated, now).presence, 'pending_connection')
})

test('disconnected wins over age and pending', () => {
  assert.equal(shapeAgent({ ...base, revoked_at: '2026-12-31T15:30:00.000Z' }, now).presence, 'disconnected')
  assert.equal(shapeAgent({ ...base, credential_revoked_at: '2026-12-31T15:30:00.000Z' }, now).presence, 'disconnected')
})

test('Desk copy and controls tell the lifecycle truth', () => {
  const desk = read('src/desk.tsx')
  const worker = read('worker/executions.js')
  for (const token of ['Pending first call', 'Keys generated. Not connected yet',
    'Generating keys does not connect an agent', 'Revoke generated keys',
    'Delete permanently', 'Nothing was changed. Confirm your password above',
    'Reconnect allowed, pending first call']) {
    assert.ok(desk.includes(token), token)
  }
  for (const token of ['pending_connection', 'connection_state', 'credential_issued_at',
    'agent.deleted', '"deleted"', 'wasDisconnected']) {
    assert.ok(worker.includes(token), token)
  }
  assert.ok(!worker.includes("ON CONFLICT(id) DO UPDATE SET name = excluded.name, revoked_at = NULL"),
    'issuing keys must not silently un-revoke a disconnected agent')
})
