// Actionable waiting-on-you steps (Victor, 30 Dec 2026).
// An item agents cannot complete alone must never sit as a vague
// "waiting" count. It becomes one exact step the buyer can do in
// minutes, with the prepared work shown and an honest resume path.
//
// Honest session truth: signing in on the buyer's phone does NOT
// transfer that session to the agent. Tapping "Done, I signed in"
// moves the item back to agent-ready and requeues the order at
// priority; the queue watcher claims it within about 8 minutes and
// the agent rechecks the route. If the application is now reachable
// (account created, public application ID unlocked) the agent fills
// the prepared answers, submits and records the receipt in the same
// slice. If the site still needs the buyer's own session, the item
// returns as one final-submit step with a copy-paste pack, never as
// idle waiting and never asking for a password or OTP.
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
  const step = displayText(actionText)
    || (kind === 'sign_in' ? `Sign in or create your account on ${host}.`
      : kind === 'confirm' ? 'Confirm this one detail.'
      : 'Complete this one step.')
  return {
    kind,
    step,
    host,
    link: /^https?:\/\//.test(destination) ? destination : '',
    linkLabel: kind === 'sign_in' ? 'Open and sign in' : 'Open application',
    prepared: displayText(item?.detail) || 'Your agent already prepared this application from your brief and documents.',
    after: kind === 'sign_in'
      ? 'Your session stays yours, never shared. Agent rechecks in about 8 minutes, submits if reachable, else sends a final-submit pack.'
      : 'Agent picks this up first within about 8 minutes, then submits or returns the exact next step.',
    estimate: kind === 'sign_in' ? 'About 2 minutes' : 'About 1 minute',
    deadline: clean(item?.deadlineAt || item?.deadline_at) || null,
    doneLabel: kind === 'sign_in' ? 'Done, I signed in' : 'Done',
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
