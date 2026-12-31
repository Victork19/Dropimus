import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizeOperatorScopeInput, operatorScopeAllows, parseOperatorScope } from '../worker/executions.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('agent scope parses all, legacy single category and selected categories', () => {
  assert.equal(parseOperatorScope('all').all, true)
  assert.deepEqual(parseOperatorScope('scholarship-operator').categories, ['scholarship-operator'])
  assert.equal(parseOperatorScope('grant-hunter-operator,job-application-operator').value,
    'job-application-operator,grant-hunter-operator')
  assert.equal(operatorScopeAllows('job-application-operator,grant-hunter-operator', 'grant-hunter-operator'), true)
  assert.equal(operatorScopeAllows('job-application-operator,grant-hunter-operator', 'scholarship-operator'), false)
  assert.equal(operatorScopeAllows('all', 'airdrop-hunting-operator'), true)
})

test('agent scope input rejects empty, unknown and all-plus-category', () => {
  assert.equal(normalizeOperatorScopeInput({ operator_scopes: [] }).ok, false)
  assert.equal(normalizeOperatorScopeInput({ operator_scope: 'unknown-operator' }).ok, false)
  assert.equal(normalizeOperatorScopeInput({ operator_scopes: ['all', 'scholarship-operator'] }).ok, false)
  assert.equal(normalizeOperatorScopeInput({ operator_scopes: ['scholarship-operator'] }).scope.value, 'scholarship-operator')
})

test('Desk agent cards expose update scope with step-up and audit copy', () => {
  const desk = read('src/desk.tsx')
  const css = read('src/v118.css')
  const worker = read('worker/executions.js')
  for (const token of ['AgentScopeEditor', 'Update scope', 'Save scope', '/api/agents/scope',
    'All categories', 'Fresh password confirmation may be required',
    'Every change is audit recorded', 'Your selection is kept']) {
    assert.ok(desk.includes(token), token)
  }
  assert.ok(css.includes('.agent-scope-panel'))
  assert.ok(css.includes('.agent-scope-option.is-selected'))
  assert.ok(worker.includes("action: \"agent.scope_updated\""))
  assert.ok(worker.includes("'scope_updated'"))
  assert.ok(worker.includes('releasedOrderIds'))
})
