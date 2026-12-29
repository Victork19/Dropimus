import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const worker = read('worker/executions.js')
const desk = read('src/desk.tsx')

test('token spend is cumulative reported only, unknown explicit, never estimated', () => {
  assert.ok(worker.includes('tokens_spent = MAX(tokens_spent, ?)'))
  assert.ok(worker.includes('input_tokens = MAX(input_tokens, ?)'))
  assert.ok(worker.includes('output_tokens = MAX(output_tokens, ?)'))
  assert.ok(worker.includes('tokensKnown: Boolean(row.tokens_reported_at)'))
  assert.ok(worker.includes('tokenReporting'))
  assert.ok(worker.includes('tokensSpentTotal: null'))
  assert.ok(desk.includes("'Not reported'"))
  assert.ok(desk.includes('never estimated'))
  assert.ok(!desk.includes('per-task estimates'))
  assert.ok(!desk.includes('Per-task estimate'))
})
