// Value sequence holds (ChatGPT value verdict, 31 Dec 2026).
//
// Value delivery scored 4.0/10 because the guaranteed layer was
// researched/screened/prepared, which free tools already give, while
// submitted floor is 0 and zero paid external windows exist. The
// sequence therefore narrows what may take money until buyer proof
// exists. These holds are market-facing and unconditional in live
// mode. They are NOT a pricing change and they do NOT enable the
// database canary: database checkout still needs every canary gate.
//
// - Paid Airdrop: killed. Existing paid orders keep fulfilment and
//   refund rights; no new paid airdrop order or renewal is sold.
// - Scholarship Upgrade: not purchasable. Existing upgrade
//   entitlements keep access; database buyers join the waitlist.
// - Flagship cohort (Victor pasted plan, 1 Jan 2027): Job Search,
//   Scholarship Preparation and Client Acquisition are direct-pay,
//   separately capped at 5 unique paid customers per offer.
// - Funding & Grant Pursuit: non-flagship, paused for new purchases
//   and renewals during the cohort. Existing orders keep rights.
// - Scholarship database: lead product or add-on. Preparation is the
//   flagship service. Direct payment remains Victor order.
//
// Internal proof: VALUE_SEQUENCE_HOLDS=0 disables holds only when
// Bachs is not live, so sandbox regression tests can still exercise
// checkout mechanics. In live or unknown mode the flag is ignored: a stray env
// var can never reopen a killed offer to real buyers.
import { resolveBachsConfig } from './bachs.js'

export const VALUE_HOLDS = Object.freeze({
  airdrop: Object.freeze({ state: 'killed_paid', code: 'value_hold_airdrop_killed',
    label: 'Paid Airdrop is closed',
    error: 'Paid Airdrop is closed. No payment was taken. Existing paid orders keep their fulfilment and refund rights.' }),
  upgrade: Object.freeze({ state: 'not_purchasable', code: 'value_hold_upgrade_closed',
    label: 'Upgrade is request execution only',
    error: 'The database upgrade is not purchasable right now. No payment was taken and no place is guaranteed. Request execution instead.' }),
  bundle: Object.freeze({ state: 'frozen_scaling', code: 'value_hold_bundle_frozen',
    label: 'Preparation places are frozen',
    error: 'Database + Preparation scaling is frozen while buyer proof is measured. No payment was taken and no place is guaranteed. Request execution instead.' }),
  grant: Object.freeze({ state: 'paused_flagship_cohort', code: 'flagship_cohort_grant_paused',
    label: 'Grant is paused during the flagship cohort',
    error: 'Funding & Grant Pursuit is non-flagship and paused for new purchases during the controlled Job, Scholarship Preparation and Client cohort. No payment was taken. Existing paid Grant orders keep fulfilment and refund rights.' }),
})

export function valueHoldsActive(env) {
  if (String(env?.VALUE_SEQUENCE_HOLDS || '') === '0'
    && resolveBachsConfig(env).environment === 'sandbox') return false
  return true
}

const gate = (env, hold) => valueHoldsActive(env)
  ? { ok: false, waitlist: hold.state !== 'killed_paid', ...hold }
  : { ok: true }

export function scholarshipProductGate(env, product) {
  // Victor direct-payment order, 1 Jan 2027: buy execution, pay,
  // email, dashboard. No request, no agent place confirmation.
  return { ok: true }
}

export function sprintPurchasingGate(env, slug) {
  if (slug === 'airdrop-hunting-operator') return gate(env, VALUE_HOLDS.airdrop)
  if (slug === 'grant-hunter-operator') return gate(env, VALUE_HOLDS.grant)
  return { ok: true }
}

// Buyer-proof instruments: every score step names the external
// evidence that earns it. Code can prepare the instrument; only a
// real buyer, a real payment rail and a real support mailbox can
// fill it. Nothing here is a score claim.
export const VALUE_SCORE_LADDER = Object.freeze([
  { from: 4.0, to: 5.0, proof: 'Database canary gates pass live: Bachs live purchase and refund, support mailbox reply, Victor phone eye, legal identity. One external buyer pays, receives the correct watermarked CSV, downloads it.' },
  { from: 5.0, to: 6.0, proof: 'Private distribution canary of at most 5 invited buyers completes with zero hard errors, refund path exercised or explicitly waived by buyer, support first response inside target.' },
  { from: 6.0, to: 7.0, proof: 'Ten paid external buyers, zero hard errors, median fulfilment minutes and support minutes recorded per order, refund rate under 4 percent, positive contribution after fees.' },
  { from: 7.0, to: 8.0, proof: 'One paid execution window completes with receipt-bound submitted items or buyer-submitted prepared sections, deadline owned, outcome recorded, testimonial permission granted.' },
  { from: 8.0, to: 9.0, proof: 'Repeat purchase or partner channel produces paid buyers without manual rescue; median bundle under 4 hours partner, sprint under 3.27 hours direct; outcome rate by source published internally.' },
  { from: 9.0, to: 9.9, proof: 'Retention, refund, support load and distribution cost stay inside targets across at least 50 paid buyers; submitted floor personalised from proven supply and met or refunded automatically.' },
])

export const DISTRIBUTION_CANARY = Object.freeze({
  maxInvitedBuyers: 5,
  simultaneousUnverifiedOrders: 1,
  product: 'database',
  partnerTraffic: false,
  publicTraffic: false,
  requires: Object.freeze(['canary gates passed', 'Victor exact approval', 'support responder named', 'refund owner named']),
})
