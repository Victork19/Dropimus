// Slice B buyer dashboard P0s, 31 Dec 2026 sequential cleanup.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { waitingActionsFromOrders, waitingActionFor } from '../src/waiting-actions.js'
import { evidenceSummary } from '../src/evidence-summary.js'

const tsx = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')

test('1 waiting cards never resurrect a completed item from an older batch', () => {
  const order = (laterStatus) => ({
    id: 'o1', offerName: 'Job Search & Applications',
    batches: [
      { id: 'b1', seq: 1, items: [{ id: 'i1', title: 'Role', destination: 'https://example.com/1', detail: 'Answer: ready.', item_status: 'awaiting_customer_auth', customer_action: 'Sign in to apply.' }] },
      { id: 'b2', seq: 2, items: [{ id: 'i1', title: 'Role', destination: 'https://example.com/1', item_status: laterStatus }] },
    ],
  })
  for (const done of ['submitted', 'replaced', 'blocked']) {
    assert.equal(waitingActionsFromOrders([order(done)]).length, 0, done)
  }
  const stillWaiting = waitingActionsFromOrders([order('awaiting_customer_action')])
  assert.equal(stillWaiting.length, 1)
  assert.equal(stillWaiting[0].batchId, 'b2', 'latest version is the card')
})

test('8 missing preparation is not invented and carries no time promise', () => {
  const card = waitingActionFor({ status: 'awaiting_customer_auth', destination: 'https://example.com/apply', customer_action: 'Sign in to apply.' })
  assert.equal(card.hasPrepared, false)
  assert.equal(card.prepared, '')
  assert.deepEqual(card.preparedSections, [])
  assert.match(card.step, /goes back to your agent to prepare/)
  assert.doesNotMatch(`${card.step} ${card.after} ${card.estimate}`, /about 3 minutes|about 8 minutes|already prepared/)
  assert.match(tsx, /No prepared answers are recorded for this item yet\. This goes back to your agent to prepare/)
  assert.doesNotMatch(tsx, /within about 8 minutes/)
})

test('2 approve and reject stay disabled without exact items plus hash', () => {
  assert.match(tsx, /const decisionReady = \(entry: any\) => \{ const batch = entry\.currentBatch \|\| entry\.preparedBatch; return Array\.isArray\(batch\?\.items\) && batch\.items\.length > 0 && Boolean\(batch\.itemsHash\) \}/)
  assert.match(tsx, /cmd-approve t-press" disabled=\{Boolean\(deciding\) \|\| !decisionReady\(entry\)\}/)
  assert.match(tsx, /cmd-reject t-press" disabled=\{Boolean\(deciding\) \|\| !decisionReady\(entry\)\}/)
  assert.match(tsx, /\{!decisionReady\(entry\) && <p role="alert">Exact batch items and batch hash are required before you can approve or reject\./)
})

test('3 unpaid orders keep a Finish payment button on Overview, Pursuit and Account', () => {
  assert.match(tsx, /const finishPaymentButton = \(entry: any\) => !isPaidOrder\(entry\) && <button[^>]*onClick=\{\(\) => void payForOrder\(entry\)\}>/)
  assert.equal((tsx.match(/\{finishPaymentButton\(entry\)\}/g) || []).length, 3, 'overview card, pursuit next step, account payment card')
  assert.match(tsx, /<small>Next step<\/small><h3>Finish payment<\/h3>/)
  const overviewAt = tsx.indexOf('<OverviewValue entry={entry}')
  assert.ok(tsx.indexOf('{finishPaymentButton(entry)}', overviewAt) > overviewAt)
  const accountAt = tsx.indexOf('cmd-account-payment" aria-label="Payment and operating window"')
  assert.ok(tsx.indexOf('{finishPaymentButton(entry)}', accountAt) > accountAt)
})

test('4 buyer never sees the private storage key', () => {
  assert.match(tsx, /return `Uploaded document: \$\{file\.name\}`/)
  assert.doesNotMatch(tsx, /Uploaded document: \$\{file\.name\} \(private R2 key/)
  assert.match(tsx, /stripPrivateStorageKey = \(value: unknown\) => String\(value \|\| ''\)\.replace\(/)
  assert.match(tsx, /merged\[key\] = stripPrivateStorageKey\(merged\[key\]\)/, 'saved briefs stripped when rendering')
})

test('5 completed never exceeds submitted: replied without receipt is unrecorded only', () => {
  const unbound = evidenceSummary([{
    id: 'o1', offerName: 'Job Search & Applications', proof: [],
    batches: [{ id: 'b1', seq: 1, items: [{ id: 'i1', title: 'Role', destination: 'https://example.com', item_status: 'replied' }] }],
  }])
  assert.equal(unbound.submittedCount, 0)
  assert.equal(unbound.completedCount, 0)
  assert.equal(unbound.unrecordedSubmittedCount, 1)
  const bound = evidenceSummary([{
    id: 'o1', offerName: 'Job Search & Applications',
    proof: [{ id: 'p1', batchId: 'b1', itemIds: ['i1'], submissionId: 'sub-1', proofKind: 'submission' }],
    batches: [{ id: 'b1', seq: 1, items: [{ id: 'i1', title: 'Role', destination: 'https://example.com', item_status: 'replied', submission_id: 'sub-1' }] }],
  }])
  assert.equal(bound.submittedCount, 1)
  assert.equal(bound.completedCount, 1)
  assert.match(tsx, /const isEvidenceReady = \(entry: any\) => entry\.status === 'proof_ready'\s+&& \(evidenceTruth\.byOrder\[entry\.id\]\?\.submittedCount \|\| 0\) > 0/)
})

test('6 sandbox payment does not hide real receipt-bound work from buyer Evidence', () => {
  const sandboxOrder = {
    id: 'o-sandbox', offerName: 'Job Search & Applications', sandbox: true, paymentEnvironment: 'sandbox',
    proof: [{ id: 'p1', batchId: 'b1', itemIds: ['i1'], submissionId: 'sub-1', proofKind: 'submission' }],
    batches: [{ id: 'b1', seq: 1, items: [
      { id: 'i1', title: 'Sent', destination: 'https://example.com/1', item_status: 'submitted', submission_id: 'sub-1' },
      { id: 'i2', title: 'Ready', destination: 'https://example.com/2', item_status: 'prepared' },
    ] }],
  }
  const liveOrder = {
    id: 'o-live', offerName: 'Job Search & Applications',
    proof: [{ id: 'p2', batchId: 'b2', itemIds: ['i3'], submissionId: 'sub-2', proofKind: 'submission' }],
    batches: [{ id: 'b2', seq: 1, items: [
      { id: 'i3', title: 'Live sent', destination: 'https://example.com/3', item_status: 'submitted', submission_id: 'sub-2' },
    ] }],
  }
  const summary = evidenceSummary([sandboxOrder, liveOrder])
  assert.equal(summary.submittedCount, 2, 'real work counts on sandbox-paid and live orders')
  assert.equal(summary.preparedCount, 1, 'real prepared work counts')
  assert.equal(summary.completedCount, 2, 'receipt-bound completed work counts')
  assert.equal(summary.byOrder['o-sandbox'].sandbox, true, 'labelled test order')
  assert.equal(summary.byOrder['o-sandbox'].submittedCount, 1)
  assert.equal(summary.byOrder['o-sandbox'].preparedCount, 1)
  assert.equal(summary.byOrder['o-sandbox'].completedCount, 1)
})

test('7 absent server refund shows frozen floors, no recomputed amount or queueing promise', () => {
  assert.match(tsx, /Frozen floors are shown below\. Refund state appears here at window close\./)
  assert.doesNotMatch(tsx, /queues it automatically|Refund exposure now:|refund due on the current floor count/)
  assert.match(tsx, /case 'queued':/, 'server refund states still render')
})
