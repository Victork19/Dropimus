import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const executions = readFileSync(new URL('../worker/executions.js', import.meta.url), 'utf8')

test('Desk Agents view refreshes on open, never sits on stale empty state', () => {
  assert.ok(desk.includes("onClick={() => { setView('agents'); void loadControlRoom() }}"))
  assert.ok(desk.includes("onClick={() => { setView('executions'); void loadControlRoom() }}"))
})

test('agent cards lead the Agents view, connect and approvals below', () => {
  const view = desk.slice(desk.indexOf('function AgentsView'))
  const grid = view.indexOf('aria-label="Agents"')
  const connect = view.indexOf('<ConnectAgentPanel')
  const approvals = view.indexOf('<ApprovalsPanel')
  assert.ok(grid > -1 && connect > grid && approvals > grid)
})

test('presence failure is flagged, never a false empty registry', () => {
  assert.ok(executions.includes('agentsError: Boolean(presenceRaw.error)'))
  assert.ok(executions.includes('opsAlerts: [], error: true'))
  assert.ok(desk.includes('payload.agentsError || presence.error'))
  assert.ok(desk.includes("deskApi('/api/agents')"))
  assert.ok(desk.includes('Agents could not be loaded just now'))
})
