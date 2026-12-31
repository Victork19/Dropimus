import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { waitingActionsFromOrders, waitingActionFor, displayText, parsePreparedSections } from '../src/waiting-actions.js'
import { validateStructuredNeedsInfo, assessNeedsInfoAsk } from '../src/needs-info-policy.js'
import { customerSubmittedItem, customerAttestedSubmissionId, isCustomerAttestedItem, recordingWarnings } from '../worker/executions.js'
import { evidenceSummary } from '../src/evidence-summary.js'

const order = (items) => ({ id: 'drp_test1', offerName: 'Job Search & Applications', batches: [{ id: 'b1', seq: 1, items }] })

test('sign-in items: buyer completes there, no agent-recheck promise', () => {
  const cards = waitingActionsFromOrders([order([
    { id: 'i1', title: 'SoftBee role', destination: 'https://djinni.co/jobs/1', detail: 'Prepared answers from CV.', item_status: 'awaiting_customer_auth', customer_action: 'Sign in to Djinni to apply.', deadline_at: '2027-01-10' },
    { id: 'i2', title: 'Public role', destination: 'https://example.com', item_status: 'prepared' },
    { id: 'i3', title: 'Gates Cambridge', destination: 'https://www.gatescambridge.org/apply', item_status: 'awaiting_customer_auth' },
  ])])
  assert.equal(cards.length, 2)
  assert.equal(cards[0].kind, 'sign_in')
  assert.equal(cards[0].step, 'Open djinni.co, sign in, paste the prepared answers, and submit it there.')
  assert.equal(cards[0].linkLabel, 'Open and complete')
  assert.equal(cards[0].doneLabel, 'Done, I submitted')
  assert.equal(cards[0].action, 'customer_submitted')
  assert.equal(cards[0].needsConfirmation, true)
  assert.match(cards[0].after, /customer submitted in Evidence/)
  assert.match(cards[0].after, /without resubmitting/)
  assert.doesNotMatch(cards[0].after, /8 minutes|recheck|final-submit/)
  assert.equal(cards[0].skipLabel, 'Skip, replace this one')
})

test('customer_submitted records attested, idempotent, warnings clean, evidence labelled', () => {
  const at = '2026-12-30T19:40:00.000Z'
  const submissionId = customerAttestedSubmissionId('b1', 'i1')
  const item = customerSubmittedItem(
    { id: 'i1', title: 'SoftBee role', destination: 'https://djinni.co/jobs/1', item_status: 'awaiting_customer_auth' },
    { at, confirmation: 'REF-123', submissionId })
  assert.equal(item.item_status, 'submitted')
  assert.notEqual(item.item_status, 'prepared', 'never flips agent-ready')
  assert.equal(item.submission_source, 'customer_attested')
  assert.equal(item.submission_actor, 'customer')
  assert.equal(item.agent_submit_allowed, false)
  assert.equal(item.customer_confirmation_reference, 'REF-123')
  assert.equal(isCustomerAttestedItem(item), true)
  const proof = [{ id: 'p1', batchId: 'b1', itemIds: ['i1'], submissionId, sourceLabel: 'Customer submitted', verificationState: 'customer_attested', title: 'Customer submitted: SoftBee role', detail: 'Customer submitted and attested in Dropimus.' }]
  assert.deepEqual(recordingWarnings([{ id: 'b1', seq: 1, items: [item] }], proof), [])
  const summary = evidenceSummary([{ id: 'drp_test1', offerName: 'Job Search & Applications', proof, batches: [{ id: 'b1', seq: 1, items: [item] }] }])
  assert.equal(summary.submittedCount, 1)
  assert.equal(summary.submitted[0].submissionSource, 'customer_attested')
  const worker = readFileSync(new URL('../worker/executions.js', import.meta.url), 'utf8')
  assert.match(worker, /action === "customer_submitted" && isCustomerAttestedItem\(existing\)[\s\S]*?duplicate: true/, 'double tap idempotent')
  assert.match(worker, /Sign-in items are completed by you on that site/, 'old done flip refused for auth')
})

test('confirmation step carries no time promise and resumes agent', () => {
  const card = waitingActionFor({ status: 'awaiting_customer_action', customer_action: 'Confirm travel 3 to 4 weeks a year.', destination: 'https://automattic.com/work-with-us' })
  assert.equal(card.kind, 'confirm')
  assert.equal(card.estimate, 'One detail to confirm')
  assert.doesNotMatch(card.after, /about \d+ minutes/)
})

test('genuine confirmation needs-info is allowed, derivable still blocked', () => {
  const ok = validateStructuredNeedsInfo([{ category: 'genuine_confirmation', kind: 'confirmation', label: 'Travel confirmation', question: 'Confirm you can travel 3 to 4 weeks a year for this role?' }], { hasDocuments: true })
  assert.equal(ok.ok, true, ok.errors.join('; '))
  assert.equal(assessNeedsInfoAsk('1) Confirm travel overlap for GiveDirectly?').genuine, true)
  const bad = validateStructuredNeedsInfo([{ category: 'genuine_confirmation', kind: 'confirmation', label: 'Salary confirm', question: 'Confirm your desired salary range?' }], { hasDocuments: true })
  assert.equal(bad.ok, false)
})

test('rendered prepared text never carries em or en dashes', () => {
  assert.equal(displayText('end to end — React – Python'), 'end to end, React, Python')
  const card = waitingActionFor({ status: 'awaiting_customer_auth', destination: 'https://djinni.co/x', detail: 'Built it — end to end – shipped.', customer_action: 'Sign in — then apply.' })
  assert.doesNotMatch(card.prepared, /[—–]/)
  assert.doesNotMatch(card.step, /[—–]/)
})

test('waiting card markup is compact, collapsed, single citron primary', () => {
  const tsx = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/v103.css', import.meta.url), 'utf8')
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')
  assert.match(tsx, /<details className="cmd-waiting-prepared"><summary>View prepared answers<span>/)
  assert.doesNotMatch(tsx, /cmd-waiting-meta"><div>/)
  assert.match(tsx, /className="cmd-waiting-primary"/)
  assert.match(tsx, /className=\{card\.link \? 'cmd-waiting-done'/)
  assert.match(tsx, /className="cmd-waiting-skip"/)
  assert.ok(main.trimEnd().endsWith("import './v118.css'") && main.indexOf('./v117.css') < main.indexOf('./v118.css'), 'v118 support layer imported last, v117 legal gutter before it')
  assert.ok(main.indexOf("import './v108.css'") < main.indexOf("import './v109.css'") && main.indexOf("import './v109.css'") < main.indexOf("import './v114.css'"))
  assert.match(css, /\.cmd-waiting-card\{[^}]*background:#FFFFFF/)
  assert.match(css, /\.cmd-waiting-skip\{[^}]*color:rgba\(9,10,13,\.66\)/)
  assert.match(css, /padding-bottom:148px/)
  assert.match(tsx, /Copy all prepared answers/)
  assert.match(tsx, /aria-label=\{`Copy \$\{section\.label\}`\}/, 'each section has an accessible copy icon')
  assert.match(tsx, /cmd-prepared-section/, 'prepared answers render as sections, not one text wall')
  assert.match(tsx, /is-copied/, 'copied state feedback')
  assert.match(tsx, /execCommand\('copy'\)/, 'clipboard fallback')
  assert.match(css, /\.cmd-prepared-copy\.is-copied\{[^}]*background:#D7E64B/)
  assert.match(tsx, /Confirmation text or reference \(optional\)/)
  assert.match(tsx, /waitingItemAction\(card, card\.action\)/)
  assert.doesNotMatch(tsx, /Done, I signed in|Open and sign in|Agent rechecking/)
})

test('prepared answers parse into copyable sections', () => {
  assert.deepEqual(
    parsePreparedSections('MATCH: React and Python fit.\n\nDRAFT: I build end to end.\nCV attached.\n\nRISK: Confirm salary if asked.'),
    [
      { label: 'Why this fits', text: 'React and Python fit.' },
      { label: 'Application answer', text: 'I build end to end.\nCV attached.' },
      { label: 'Check before submitting', text: 'Confirm salary if asked.' },
    ])
  assert.deepEqual(
    parsePreparedSections('Full name: Ada Lovelace\nEmail: ada@example.com\n\nWhy this role?\nBecause systems.'),
    [
      { label: 'Full name', text: 'Ada Lovelace' },
      { label: 'Email', text: 'ada@example.com' },
      { label: 'Why this role?', text: 'Because systems.' },
    ])
  assert.deepEqual(parsePreparedSections('Just one paragraph answer.'),
    [{ label: 'Prepared answer', text: 'Just one paragraph answer.' }])
  assert.deepEqual(parsePreparedSections('{"full_name":"Ada","cover_letter":"Hello"}'),
    [{ label: 'full name', text: 'Ada' }, { label: 'Cover letter', text: 'Hello' }])
  const card = waitingActionFor({ status: 'awaiting_customer_auth', destination: 'https://example.com', detail: 'Name: Ada\n\nAnswer: Ready.' })
  assert.equal(card.preparedSections.length, 2)
})
