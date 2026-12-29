import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { approvalCounts, approvalRecords, filterApprovalRecords, isCurrentApproval } from '../src/approval-records.js'

const now = Date.parse('2026-12-29T16:00:00Z')
const orders = [
  {
    id: 'drp_current', offerName: 'Scholarship AI Agent', slug: 'scholarship-operator', status: 'awaiting_approval',
    batches: [
      { id: 'b1', seq: 1, title: 'Old approved batch', summary: 'First pass', status: 'proof_ready', preparedAt: '2026-12-20T10:00:00Z', decidedAt: '2026-12-20T11:00:00Z' },
      { id: 'b2', seq: 2, title: 'Rejected quantum batch', summary: 'Wrong level', status: 'rejected_by_user', decisionReason: 'Masters only', preparedAt: '2026-12-27T10:00:00Z', decidedAt: '2026-12-27T11:00:00Z' },
      { id: 'b3', seq: 3, title: 'Current quantum batch', summary: 'Three scholarships', status: 'awaiting_approval', approvalExpiresAt: '2027-01-01T15:47:57Z', preparedAt: '2026-12-29T15:47:57Z', items: [{ title: 'CYBERSURE', destination: 'Erasmus Mundus' }] },
    ],
    currentBatch: null,
  },
  {
    id: 'drp_expired', offerName: 'Career Applications AI Agent', slug: 'job-application-operator', status: 'awaiting_approval',
    batches: [
      { id: 'b4', seq: 1, title: 'Stale role batch', summary: 'Deadline passed', status: 'awaiting_approval', approvalExpiresAt: '2026-12-28T10:00:00Z', preparedAt: '2026-12-25T10:00:00Z' },
    ],
    currentBatch: null,
  },
  {
    id: 'drp_superseded', offerName: 'Grant AI Agent', slug: 'grant-hunter-operator', status: 'agent_working',
    batches: [
      { id: 'b5', seq: 1, title: 'Replaced grant batch', summary: 'Old scope', status: 'awaiting_approval', approvalExpiresAt: '2027-01-02T10:00:00Z', preparedAt: '2026-12-28T10:00:00Z' },
      { id: 'b6', seq: 2, title: 'Approved grant batch', summary: 'New scope', status: 'approved', preparedAt: '2026-12-29T10:00:00Z', decidedAt: '2026-12-29T11:00:00Z' },
    ],
    currentBatch: null,
  },
]
for (const order of orders) order.currentBatch = order.batches[order.batches.length - 1]

test('approvals default truth: only current unexpired batch is pending', () => {
  const records = approvalRecords(orders, now)
  assert.deepEqual(approvalCounts(records, orders), { pending: 1, decided: 3, expired: 1, superseded: 1, history: 5, needsInfo: 0 })
  assert.equal(isCurrentApproval(orders[0], now), true)
  assert.equal(isCurrentApproval(orders[1], now), false)
  assert.deepEqual(filterApprovalRecords(records, { filter: 'pending' }).map((r) => r.batch.id), ['b3'])
  assert.equal(filterApprovalRecords(records, { filter: 'history' }).length, 5)
})

test('approvals archive: filter, search and pursuit keep every record findable', () => {
  const records = approvalRecords(orders, now)
  assert.deepEqual(filterApprovalRecords(records, { filter: 'expired' }).map((r) => r.batch.id), ['b4'])
  assert.deepEqual(filterApprovalRecords(records, { filter: 'superseded' }).map((r) => r.batch.id), ['b5'])
  assert.deepEqual(filterApprovalRecords(records, { filter: 'history', query: 'masters only' }).map((r) => r.batch.id), ['b2'])
  assert.deepEqual(filterApprovalRecords(records, { filter: 'history', pursuitId: 'drp_superseded' }).map((r) => r.batch.id), ['b6', 'b5'])
  assert.deepEqual(filterApprovalRecords(records, { filter: 'all', query: 'cybersure' }).map((r) => r.batch.id), ['b3'])
})

test('approvals page wiring: pending first, history collapsed, no per-pursuit batch dump', () => {
  const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/v77.css', import.meta.url), 'utf8')
  assert.match(executions, /approvalFilter, setApprovalFilter\] = useState<ApprovalFilter>\('pending'\)/)
  assert.match(executions, /aria-expanded=\{approvalHistoryVisible\}/)
  assert.match(executions, /Search approvals/)
  assert.match(executions, /All pursuits/)
  assert.match(executions, /Approval history/)
  assert.doesNotMatch(executions, /page === 'approvals' && <section className="cmd-ledger cmd-ledger--batches"/)
  assert.match(css, /cmd-approvals-toolbar/)
  assert.match(css, /@media\(max-width:640px\)/)
})

test("short state copy and Geist typography", () => {
  const src = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v77.css", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(src, /Complete brief to start\./);
  assert.match(src, /cmd-missing-brief/);
  assert.doesNotMatch(src, /Payment verified\. Complete your brief/);
  assert.doesNotMatch(src, /Work has not started yet because this pursuit brief is incomplete/);
  assert.match(css, /--display:"Geist"/);
  assert.match(css, /--mono:"Geist Mono"/);
  assert.match(html, /family=Geist:wght@100\.\.900/);
  assert.doesNotMatch(html, /fontshare|Clash|General Sans|IBM\+Plex/);
  const allCss = readdirSync(new URL('../src/', import.meta.url)).filter((name) => name.endsWith('.css')).map((name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(allCss, /Clash Display|General Sans|IBM Plex Mono|Instrument Sans|Instrument Serif|Manrope|Satoshi|Outfit|Fraunces/);
});
