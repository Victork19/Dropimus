import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { valueHoldsActive, scholarshipProductGate, sprintPurchasingGate, VALUE_SCORE_LADDER, DISTRIBUTION_CANARY } from '../worker/value-sequence.js'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('value holds: airdrop killed, upgrade closed, bundle frozen, sprints waitlist', () => {
  const env = {}
  assert.equal(valueHoldsActive(env), true)
  assert.equal(sprintPurchasingGate(env, 'airdrop-hunting-operator').code, 'value_hold_airdrop_killed')
  assert.equal(sprintPurchasingGate(env, 'airdrop-hunting-operator').waitlist, false)
  assert.equal(sprintPurchasingGate(env, 'job-application-operator').code, 'value_hold_sprint_waitlist')
  assert.equal(scholarshipProductGate(env, 'upgrade').code, 'value_hold_upgrade_closed')
  assert.equal(scholarshipProductGate(env, 'bundle').code, 'value_hold_bundle_frozen')
  assert.equal(scholarshipProductGate(env, 'database').ok, true, 'database stays canary-gated, not value-held')
})

test('value holds bypass is sandbox-only, never live or unknown', () => {
  assert.equal(valueHoldsActive({ VALUE_SEQUENCE_HOLDS: '0', BACHS_API_KEY: 'sk_sandbox_x' }), false)
  assert.equal(valueHoldsActive({ VALUE_SEQUENCE_HOLDS: '0', BACHS_API_KEY: 'sk_live_x' }), true)
  assert.equal(valueHoldsActive({ VALUE_SEQUENCE_HOLDS: '0', BACHS_API_KEY: 'unknown' }), true)
  assert.equal(valueHoldsActive({ VALUE_SEQUENCE_HOLDS: '0' }), true)
})

test('score ladder and distribution canary are proof instruments, not claims', () => {
  assert.equal(VALUE_SCORE_LADDER[0].from, 4.0)
  assert.ok(VALUE_SCORE_LADDER.some((s) => s.to === 8.0))
  assert.equal(DISTRIBUTION_CANARY.maxInvitedBuyers, 5)
  assert.equal(DISTRIBUTION_CANARY.simultaneousUnverifiedOrders, 1)
  assert.equal(DISTRIBUTION_CANARY.publicTraffic, false)
  const doc = read('docs/value-sequence-8.md')
  assert.match(doc, /No pricing change, no spend, no canary/)
  assert.match(doc, /at most 5 invited buyers/)
  assert.match(doc, /Prepared is never submitted/)
})
