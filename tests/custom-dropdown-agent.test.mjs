import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const srcFiles = readdirSync(new URL('../src', import.meta.url)).filter((f) => f.endsWith('.tsx'))
const allSrc = srcFiles.map((f) => read(`src/${f}`)).join('\n')
const desk = read('src/desk.tsx')
const worker = read('worker/executions.js')
const select = read('src/custom-select.tsx')
const css = read('src/v47.css')
const main = read('src/main.tsx')

test('zero native select anywhere user-facing', () => {
  assert.equal((allSrc.match(/<select\b/g) || []).length, 0)
  assert.ok((allSrc.match(/CustomSelect/g) || []).length >= 8)
})

test('custom dropdown is accessible keyboard listbox with selected state', () => {
  for (const token of ['aria-haspopup="listbox"', 'aria-expanded', 'role="listbox"', 'role="option"', 'aria-selected', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'aria-activedescendant']) {
    assert.ok(select.includes(token), token)
  }
  assert.ok(css.includes('user-select:none'))
  assert.ok(css.includes('::selection'))
  assert.ok(css.includes('.custom-select-option.is-selected'))
  assert.ok(main.indexOf('v47.css') > main.indexOf('v46.css'))
})

test('Desk connect agent has no manual agent ID field', () => {
  const panel = desk.slice(desk.indexOf('function ConnectAgentPanel'), desk.indexOf('function ApprovalsPanel'))
  assert.ok(!panel.includes('placeholder="jacky-main"'))
  assert.ok(!panel.includes('Agent id<input'))
  assert.ok(panel.includes('Generate agent ID and credential'))
  assert.ok(panel.includes('AI agent scope'))
  assert.ok(panel.includes('Copy MCP config JSON'))
  assert.ok(panel.includes('Rotate credential'))
  assert.ok(panel.includes('Disconnect agent'))
  assert.ok(panel.includes('Pending first call · generated agent ID'))
})

test('worker auto-generates unique agent ID and drp_agent credential, hash only, audit', () => {
  assert.ok(worker.includes('const generatedAgentId = !agentId'))
  assert.ok(worker.includes('agent-" + (slugId(name)'))
  assert.ok(worker.includes('randomHex(3)'))
  assert.ok(worker.includes('drp_agent_${environment') && worker.includes('randomToken(32)'))
  assert.ok(worker.includes('token_hash'))
  assert.ok(worker.includes('agent_credential_audit'))
  assert.ok(worker.includes('existingCredential ? "rotated" : "issued"'))
  assert.ok(worker.includes('disconnect ? "revoked" : "reconnected"'))
  assert.ok(!worker.includes('agent_id is required (at least 3 characters)'))
})

test('operator scope is stored and enforced on claim', () => {
  assert.ok(worker.includes('operator_scope'))
  assert.ok(worker.includes('operatorScopeAllows(identity.operatorScope, freshRow.slug)'))
  assert.ok(worker.includes('scopeClause'))
  assert.ok(read('migrations/0023_agent_auto_id_scope_audit.sql').includes('operator_scope'))
})
