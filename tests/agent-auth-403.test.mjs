import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizeAgentToken, authenticateOperatorDetailed } from '../worker/executions.js'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const req = (headers) => new Request('https://desk.dropimus.com/mcp', { method: 'POST', headers })
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
  .map((b) => b.toString(16).padStart(2, '0')).join('')
async function envWith(row, agent = null) {
  const hash = row ? await sha(row._token) : null
  return { DB: { prepare(sql) { return { bind(...args) { return {
    async first() {
      if (sql.includes('agent_credentials')) return row && args[0] === hash ? row : null
      if (sql.includes('mcp_agents')) return agent
      return null
    },
    async run() { return {} },
  } } } } } }
}

test('connector token shapes normalise', () => {
  assert.equal(normalizeAgentToken('Bearer drp_agent_x'), 'drp_agent_x')
  assert.equal(normalizeAgentToken('Bearer Bearer drp_agent_x'), 'drp_agent_x')
  assert.equal(normalizeAgentToken('Authorization: Bearer drp_agent_x'), 'drp_agent_x')
  assert.equal(normalizeAgentToken('"drp_agent_x"'), 'drp_agent_x')
})

test('unknown rotated credential is 401 credential_unknown', async () => {
  const env = await envWith(null)
  const r = await authenticateOperatorDetailed(req({ authorization: 'Bearer drp_agent_old' }), env)
  assert.equal(r.error.httpStatus, 401)
  assert.equal(r.error.code, 'credential_unknown')
})

test('revoked credential is 403 credential_revoked with agent id', async () => {
  const row = { _token: 'drp_agent_revoked', id: 'c1', agent_id: 'agent-jarvis-960647', name: 'Jarvis', role: 'worker', operator_scope: 'scholarship-operator', revoked_at: '2026-12-31' }
  const r = await authenticateOperatorDetailed(req({ authorization: 'Bearer Bearer drp_agent_revoked' }), await envWith(row))
  assert.equal(r.error.httpStatus, 403)
  assert.equal(r.error.code, 'credential_revoked')
  assert.equal(r.error.agentId, 'agent-jarvis-960647')
})

test('disconnected agent is 403, active scholarship scope authenticates', async () => {
  const row = { _token: 'drp_agent_live', id: 'c2', agent_id: 'agent-jarvis-960647', name: 'Jarvis', role: 'worker', operator_scope: 'scholarship-operator', revoked_at: null }
  const blocked = await authenticateOperatorDetailed(req({ 'x-api-key': 'drp_agent_live' }),
    await envWith(row, { revoked_at: '2026-12-31', revoke_reason: 'Disconnected from Desk' }))
  assert.equal(blocked.error.code, 'agent_disconnected')
  const ok = await authenticateOperatorDetailed(req({ authorization: 'Bearer drp_agent_live' }), await envWith(row))
  assert.equal(ok.auth.agentId, 'agent-jarvis-960647')
  assert.equal(ok.auth.operatorScope, 'scholarship-operator')
})

test('MCP handler surfaces auth code and scope', () => {
  const worker = read('worker/executions.js')
  for (const token of ['credential_unknown', 'credential_revoked', 'agent_disconnected', 'operatorScopes: parseOperatorScope'])
    assert.ok(worker.includes(token), token)
})

test('pack and issuance prevent duplicate agent credential mismatch', () => {
  const worker = read('worker/executions.js')
  const index = read('worker/index.js')
  for (const token of ['REPLACING AN OLD CREDENTIAL', 'VERIFY BEFORE SCHEDULING', 'agent_id_mismatch',
    'reused_existing_agent', 'force_new_agent', 'credentialIssuedAt'])
    assert.ok(worker.includes(token), token)
  assert.ok(index.includes('x-api-key'))
  assert.ok(index.includes('mcp-protocol-version'))
})
