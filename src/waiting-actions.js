// Actionable waiting-on-you steps (Victor, 30 Dec 2026).
// An item agents cannot complete alone must never sit as a vague
// "waiting" count. It becomes one exact step the buyer can do in
// minutes, with the prepared work shown and an honest resume path.
//
// Honest session truth (Victor, 30 Dec 20:36 WAT): the agent cannot
// access the buyer's session and the site does not pass it to
// Dropimus, so for sign-in items the buyer completes the application
// themselves on that site with the prepared answers, then taps
// "Done, I submitted". That records a customer-attested submission
// in Evidence in the same slice and the agent moves to the next
// item, never resubmitting this one. No fake agent-recheck promise.
// A local build with an included Chromium browser is a later build,
// not now. Never ask for a password or OTP.
const clean = (v) => String(v || '').trim()
// Rendered buyer text never carries em/en dashes (Victor rule).
export const displayText = (v) => clean(v).replace(/\s*[\u2014\u2013]\s*/g, ', ')

// Prepared answers are pasted field by field on the destination site,
// so one text wall forces manual selection. Parse the structure the
// agent already wrote (labelled fields, questions, headings, MATCH /
// DRAFT / RISK blocks, JSON) into copyable sections. Unstructured text
// falls back to paragraphs, then to a single section. Section text is
// the answer only, ready to paste into that field.
const SECTION_LABEL = /^([A-Za-z][A-Za-z0-9 /&()'’.-]{0,58}?):[ \t]*(.*)$/
const isSectionLabel = (label) => {
  const words = label.trim().split(/\s+/)
  return words.length <= 7 && !/[.!?]$/.test(label.trim()) && !/^https?$/i.test(label.trim())
}
const titleCaseLabel = (label) => label.trim().replace(/\s+/g, ' ')
  .replace(/^MATCH$/i, 'Why this fits').replace(/^DRAFT$/i, 'Application answer')
  .replace(/^RISK$/i, 'Check before submitting').replace(/^COVER( LETTER)?$/i, 'Cover letter')

export function parsePreparedSections(value) {
  const text = displayText(value).replace(/\r\n?/g, '\n').trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const rows = Object.entries(parsed).filter(([, v]) => clean(v))
        .map(([label, v]) => ({ label: titleCaseLabel(label.replaceAll('_', ' ')), text: clean(Array.isArray(v) ? v.join(', ') : v) }))
      if (rows.length) return rows
    }
  } catch { /* not JSON, parse as text below */ }
  const sections = []
  const push = (label, body) => {
    const cleanBody = clean(body)
    if (cleanBody) sections.push({ label: titleCaseLabel(label), text: cleanBody })
  }
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean)
    if (!lines.length) continue
    let current = null
    const flush = () => { if (current) push(current.label, current.lines.join('\n')); current = null }
    for (const line of lines) {
      const heading = line.match(/^#{1,4}\s+(.+)$/) || line.match(/^\*\*(.+?)\*\*:?[ \t]*(.*)$/)
      const numbered = line.match(/^(?:Q\s*)?(\d{1,2})[.)]\s+(.{3,140}?\?)[ \t]*(.*)$/)
      const labelled = line.match(SECTION_LABEL)
      if (heading && isSectionLabel(heading[1])) {
        flush(); current = { label: heading[1], lines: heading[2] ? [heading[2]] : [] }
      } else if (numbered) {
        flush(); current = { label: numbered[2], lines: numbered[3] ? [numbered[3]] : [] }
      } else if (labelled && isSectionLabel(labelled[1]) && (labelled[2] || lines.length > 1)) {
        flush(); current = { label: labelled[1], lines: labelled[2] ? [labelled[2]] : [] }
      } else if (line.endsWith('?') && line.length <= 160) {
        flush(); current = { label: line, lines: [] }
      } else if (current) {
        current.lines.push(line)
      } else {
        current = { label: '', lines: [line] }
      }
    }
    flush()
  }
  if (!sections.length) return [{ label: 'Prepared answer', text }]
  if (sections.length === 1 && !sections[0].label) return [{ label: 'Prepared answer', text: sections[0].text }]
  return sections.map((section, index) => ({
    label: section.label || `Answer ${index + 1}`,
    text: section.text,
  }))
}

export function waitingActionFor(item) {
  const status = clean(item?.status || item?.item_status)
  const actionText = clean(item?.customerAction || item?.customer_action || item?.nextAction || item?.next_action)
  const reason = clean(item?.outcomeReason || item?.outcome_reason || item?.accessBasis || item?.access_basis)
  const hay = `${actionText} ${reason} ${item?.accessScenario || item?.access_scenario || ''}`.toLowerCase()
  const destination = clean(item?.destination)
  const host = clean(item?.destinationLabel) || (() => { try { return new URL(destination).hostname.replace(/^www\./, '') } catch { return destination } })()
  const isAuth = status === 'awaiting_customer_auth' || /sign in|log in|create (an )?account|sign up|register|account/.test(hay)
  const isConfirm = /confirm|travel|overlap|own words|why /.test(hay) && !isAuth
  const kind = isAuth ? 'sign_in' : isConfirm ? 'confirm' : 'action'
  const prepared = displayText(item?.detail)
  const hasPrepared = Boolean(prepared)
  const step = kind === 'sign_in'
    ? hasPrepared
      ? `Open ${host}, sign in, paste the prepared answers, and submit it there.`
      : `Open ${host} and sign in. No prepared answers are recorded for this item yet, so this goes back to your agent to prepare before you submit.`
    : displayText(actionText)
      || (kind === 'confirm' ? 'Confirm this one detail.' : 'Complete this one step.')
  return {
    kind,
    step,
    host,
    link: /^https?:\/\//.test(destination) ? destination : '',
    linkLabel: kind === 'sign_in' ? 'Open and complete' : 'Open application',
    prepared,
    hasPrepared,
    preparedSections: parsePreparedSections(prepared),
    after: kind === 'sign_in'
      ? 'Tap Done, I submitted here. It records as customer submitted in Evidence, and your agent moves to the next item without resubmitting this one.'
      : 'Your agent picks this up next, then submits or returns the exact next step.',
    estimate: kind === 'sign_in' ? 'Your step on the site' : 'One detail to confirm',
    deadline: clean(item?.deadlineAt || item?.deadline_at) || null,
    doneLabel: kind === 'sign_in' ? 'Done, I submitted' : 'Done',
    action: kind === 'sign_in' ? 'customer_submitted' : 'done',
    needsConfirmation: kind === 'sign_in',
    skipLabel: 'Skip, replace this one',
  }
}

export function waitingActionsFromOrders(orders = []) {
  // Latest version of each item wins first (slice B P0): an awaiting
  // version in an older batch must never resurrect after a later batch
  // records the same item submitted, replaced or blocked. Only emit a
  // waiting card when the latest status is still awaiting.
  const latestByItem = new Map()
  for (const order of orders || []) {
    const batches = [...(order?.batches || [])].sort((a, b) => Number(a?.seq || 0) - Number(b?.seq || 0))
    for (const batch of batches) {
      const excluded = new Set((batch?.excludedItemIds || []).map(String))
      for (const item of batch?.items || []) {
        const key = `${order.id}:${item?.id || item?.destination || item?.title}`
        latestByItem.set(key, { key, order, batch, item, excluded: excluded.has(String(item?.id)) })
      }
    }
  }
  const out = []
  for (const { key, order, batch, item, excluded } of latestByItem.values()) {
    const status = clean(item?.item_status || item?.status)
    if (!['awaiting_customer_auth', 'awaiting_customer_action'].includes(status)) continue
    if (excluded) continue
    out.push({
      key,
      orderId: order.id,
      pursuitName: order.offerName || 'Pursuit',
      batchId: batch?.id || null,
      itemId: item?.id || null,
      title: displayText(item?.title) || 'Application',
      status,
      ...waitingActionFor(item),
    })
  }
  return out
}
