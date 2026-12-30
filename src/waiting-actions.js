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
  const step = kind === 'sign_in'
    ? `Open ${host}, sign in, paste the prepared answers, and submit it there.`
    : displayText(actionText)
      || (kind === 'confirm' ? 'Confirm this one detail.' : 'Complete this one step.')
  return {
    kind,
    step,
    host,
    link: /^https?:\/\//.test(destination) ? destination : '',
    linkLabel: kind === 'sign_in' ? 'Open and complete' : 'Open application',
    prepared: displayText(item?.detail) || 'Your agent already prepared this application from your brief and documents.',
    after: kind === 'sign_in'
      ? 'Tap Done, I submitted here. It records as customer submitted in Evidence, and your agent moves to the next item without resubmitting this one.'
      : 'Agent picks this up first within about 8 minutes, then submits or returns the exact next step.',
    estimate: kind === 'sign_in' ? 'About 3 minutes' : 'About 1 minute',
    deadline: clean(item?.deadlineAt || item?.deadline_at) || null,
    doneLabel: kind === 'sign_in' ? 'Done, I submitted' : 'Done',
    action: kind === 'sign_in' ? 'customer_submitted' : 'done',
    needsConfirmation: kind === 'sign_in',
    skipLabel: 'Skip, replace this one',
  }
}

export function waitingActionsFromOrders(orders = []) {
  const out = []
  const seen = new Set()
  for (const order of orders || []) {
    const batches = [...(order?.batches || [])].sort((a, b) => Number(a?.seq || 0) - Number(b?.seq || 0))
    for (const batch of batches) {
      const excluded = new Set((batch?.excludedItemIds || []).map(String))
      for (const item of batch?.items || []) {
        const status = clean(item?.item_status || item?.status)
        if (!['awaiting_customer_auth', 'awaiting_customer_action'].includes(status)) continue
        if (excluded.has(String(item?.id))) continue
        const key = `${order.id}:${item?.id || item?.destination || item?.title}`
        if (seen.has(key)) continue
        seen.add(key)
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
    }
  }
  return out
}
