import test from 'node:test'
import assert from 'node:assert/strict'
import { waitingActionsFromOrders, waitingActionFor } from '../src/waiting-actions.js'
import { validateStructuredNeedsInfo, assessNeedsInfoAsk } from '../src/needs-info-policy.js'

const order = (items) => ({ id: 'drp_test1', offerName: 'Job Search & Applications', batches: [{ id: 'b1', seq: 1, items }] })

test('sign-in items become actionable cards with honest session truth', () => {
  const cards = waitingActionsFromOrders([order([
    { id: 'i1', title: 'SoftBee role', destination: 'https://djinni.co/jobs/1', detail: 'Prepared answers from CV.', item_status: 'awaiting_customer_auth', customer_action: 'Sign in to Djinni to apply.', deadline_at: '2027-01-10' },
    { id: 'i2', title: 'Public role', destination: 'https://example.com', item_status: 'prepared' },
    { id: 'i3', title: 'Gates Cambridge', destination: 'https://www.gatescambridge.org/apply', item_status: 'awaiting_customer_auth' },
  ])])
  assert.equal(cards.length, 2)
  assert.equal(cards[0].kind, 'sign_in')
  assert.equal(cards[0].linkLabel, 'Open and sign in')
  assert.equal(cards[0].doneLabel, 'Done, I signed in')
  assert.match(cards[0].after, /does not share your session/)
  assert.match(cards[0].after, /8 minutes/)
  assert.match(cards[0].after, /final-submit pack/)
  assert.equal(cards[0].skipLabel, 'Skip, replace this one')
  assert.match(cards[1].step, /Sign in or create your account/)
})

test('confirmation step is one minute and resumes agent', () => {
  const card = waitingActionFor({ status: 'awaiting_customer_action', customer_action: 'Confirm travel 3 to 4 weeks a year.', destination: 'https://automattic.com/work-with-us' })
  assert.equal(card.kind, 'confirm')
  assert.equal(card.estimate, 'About 1 minute')
})

test('genuine confirmation needs-info is allowed, derivable still blocked', () => {
  const ok = validateStructuredNeedsInfo([{ category: 'genuine_confirmation', kind: 'confirmation', label: 'Travel confirmation', question: 'Confirm you can travel 3 to 4 weeks a year for this role?' }], { hasDocuments: true })
  assert.equal(ok.ok, true, ok.errors.join('; '))
  assert.equal(assessNeedsInfoAsk('1) Confirm travel overlap for GiveDirectly?').genuine, true)
  const bad = validateStructuredNeedsInfo([{ category: 'genuine_confirmation', kind: 'confirmation', label: 'Salary confirm', question: 'Confirm your desired salary range?' }], { hasDocuments: true })
  assert.equal(bad.ok, false)
})
