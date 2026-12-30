import { genuineNeedsInfo } from './needs-info.js'
// Approvals inbox truth (Victor, 29 Dec 2026): only the current,
// unexpired batch on a pursuit is a live decision. Everything else is
// history and must not clutter the default page. Records are never
// deleted or hidden from search: decided, expired and superseded
// batches stay in the collapsed archive with their full summary.

const DECIDED = new Set(['approved', 'in_delivery', 'proof_ready', 'rejected_by_user', 'completed', 'fulfilled'])
const SUPERSEDED = new Set(['superseded', 'cancelled', 'canceled', 'withdrawn', 'replaced'])

function timeOf(value) {
  if (!value) return NaN
  const text = String(value)
  return Date.parse(text.includes('T') ? text : `${text.replace(' ', 'T')}Z`)
}

export function isCurrentApproval(entry, now = Date.now()) {
  const batch = entry?.currentBatch || (entry?.batches || [])[entry.batches.length - 1]
  if (!entry || entry.status !== 'awaiting_approval' || !batch || batch.status !== 'awaiting_approval') return false
  const expires = timeOf(batch.approvalExpiresAt)
  return Number.isNaN(expires) || expires > now
}

export function approvalCategory(entry, batch, now = Date.now()) {
  if (!batch) return 'superseded'
  const batches = entry?.batches || []
  const latest = batches[batches.length - 1]
  const isLatest = latest && (latest.id ? latest.id === batch.id : latest.seq === batch.seq)
  if (batch.status === 'awaiting_approval') {
    const expires = timeOf(batch.approvalExpiresAt)
    if (!Number.isNaN(expires) && expires <= now) return 'expired'
    if (isLatest && entry?.status === 'awaiting_approval') return 'pending'
    return 'superseded'
  }
  if (DECIDED.has(batch.status)) return 'decided'
  if (batch.status === 'expired') return 'expired'
  if (SUPERSEDED.has(batch.status)) return 'superseded'
  // Unknown historical states stay archived, never promoted to a live
  // decision and never dropped from the record.
  return 'superseded'
}

const SIM_TEXT = /SANDBOX[ -]SIMULATED|sandbox\.example\.org|SANDBOX-SIM-/i
function isSimulatedItem(item) {
  return item?.simulation?.simulated === true || SIM_TEXT.test(`${item?.title || ''} ${item?.detail || ''} ${item?.destination || ''} ${item?.outcome_reason || ''} ${item?.simulation?.submissionId || item?.submission_id || ''}`)
}
function itemIsSubmitted(item) {
  const status = item?.item_status || item?.status
  if (['submitted', 'replied'].includes(status)) return true
  if (status !== 'evidence_recorded') return false
  const id = String(item?.submission_id || item?.submissionId || '')
  return item?.submission_recorded === true || (id && !/^SANDBOX-SIM-/.test(id))
}
export function approvalCategoryLabel(category, batch) {
  if (batch?.decisionSource === 'desk_emergency_override') return batch.status === 'rejected_by_user' ? 'Emergency Desk override rejected, not you' : 'Emergency Desk override approved, not you'
  if (category === 'pending') return 'Decision needed'
  if (category === 'expired') return 'Expired, agent must re-prepare'
  if (category === 'superseded') return 'Superseded'
  if (batch?.status === 'rejected_by_user') return 'Rejected by you'
  if (batch?.status === 'proof_ready') {
    const submitted = (batch.items || []).filter((item) => !isSimulatedItem(item) && itemIsSubmitted(item)).length
    return submitted > 0 ? 'Evidence ready' : 'Closed, no submissions'
  }
  if (batch?.status === 'in_delivery') return 'In delivery'
  return batch?.decisionSource === 'standing_authorization' ? 'Standing authorization' : 'Approved'
}

export function approvalRecords(orders, now = Date.now()) {
  const records = []
  for (const entry of orders || []) {
    for (const rawBatch of entry.batches || []) {
      const items = (rawBatch.items || []).filter((item) => !isSimulatedItem(item))
      if (rawBatch.decisionSource === 'sandbox_simulation' || SIM_TEXT.test(rawBatch.title || '') || ((rawBatch.items || []).length && !items.length)) continue
      const batch = items.length === (rawBatch.items || []).length ? rawBatch : { ...rawBatch, items, count: items.length,
        title: SIM_TEXT.test(rawBatch.title || '') ? `Batch ${rawBatch.seq || ''}`.trim() : rawBatch.title,
        summary: SIM_TEXT.test(rawBatch.summary || '') ? '' : rawBatch.summary }
      const category = approvalCategory(entry, batch, now)
      const itemText = (batch.items || []).map((item) => [item.title, item.destination, item.recipient, item.detail].filter(Boolean).join(' ')).join(' ')
      records.push({
        key: `${entry.id}:${batch.id || batch.seq}`,
        entry,
        batch,
        category,
        label: approvalCategoryLabel(category, batch),
        sortAt: Math.max(timeOf(batch.decidedAt) || 0, timeOf(batch.proofAt) || 0, timeOf(batch.preparedAt) || 0),
        searchText: [entry.offerName, entry.slug, entry.id, batch.seq, batch.title, batch.summary, batch.status, batch.decisionReason, itemText]
          .filter((value) => value !== null && value !== undefined)
          .join(' ')
          .toLowerCase(),
      })
    }
  }
  return records.sort((a, b) => b.sortAt - a.sortAt || Number(b.batch.seq || 0) - Number(a.batch.seq || 0))
}

export function approvalCounts(records, orders = []) {
  const counts = { pending: 0, decided: 0, expired: 0, superseded: 0, history: 0, needsInfo: 0 }
  for (const record of records || []) {
    counts[record.category] += 1
    if (record.category !== 'pending') counts.history += 1
  }
  counts.needsInfo = new Set((orders || []).filter((entry) => genuineNeedsInfo(entry).genuine).map((entry) => `${entry.slug || entry.id}:${[...(genuineNeedsInfo(entry).blocking || [])].sort().join(',')}`)).size
  return counts
}

export function filterApprovalRecords(records, { filter = 'pending', query = '', pursuitId = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase()
  return (records || []).filter((record) => {
    if (filter === 'history' && record.category === 'pending') return false
    if (filter !== 'history' && filter !== 'all' && record.category !== filter) return false
    if (pursuitId && record.entry.id !== pursuitId) return false
    if (needle && !record.searchText.includes(needle)) return false
    return true
  })
}

export function entryMatchesApprovalSearch(entry, query = '', pursuitId = '') {
  if (pursuitId && entry.id !== pursuitId) return false
  const needle = String(query || '').trim().toLowerCase()
  if (!needle) return true
  const batch = entry.currentBatch || entry.preparedBatch || {}
  const itemText = (batch.items || []).map((item) => [item.title, item.destination, item.recipient, item.detail].filter(Boolean).join(' ')).join(' ')
  return [entry.offerName, entry.slug, entry.id, entry.status, entry.operatorNote, batch.title, batch.summary, itemText]
    .filter(Boolean).join(' ').toLowerCase().includes(needle)
}
