# Fulfilment runbook

Status: internal operating draft, consistent with the 31 December 2026
audit. Capacity and floors frozen at purchase govern each order. Current
audited caps: max 2 active sprints, bundle capacity 10, submitted
minimum 0 unless a personalised floor was locked before payment. Do not
raise capacity or promise submitted volume from this runbook.

## Scope access model (applies everywhere in these docs)

- Paid scope plus an accepted brief is standing authorisation for permitted
  public, no-login routes. Agents submit those without per-item buyer or
  operator approval, where the destination terms permit it.
- Account-required routes never block the window. The item is prepared with
  one clear step the buyer completes themselves in their own session, then
  the buyer taps Done I submitted. Dropimus does not promise an agent
  recheck of a session it cannot access.
- Restricted steps stay with the buyer: passwords, one-time codes, recovery
  codes, seed phrases, private keys, identity verification and payment
  credentials are never requested or handled by agents.
- Prepared is not submitted. Submitted counts only with a receipt recorded
  in the order in the same work slice. Submitted minimum is 0 unless a
  personalised floor was locked before payment for that buyer.
- No outcome is guaranteed: no job, admission, award, grant, client,
  revenue or allocation.

## Universal flow, every execution

1. Claim: only a paid, queued order with an accepted brief is claimed.
   Unpaid, refunded, sandbox and test orders never enter buyer counts.
2. Match: match buyer facts to inventory. Hard eligibility gates fail
   closed. Never invent eligibility, credentials, metrics or documents.
3. Prepare: prepare answers from buyer documents. Decide trivial or
   derivable choices with judgement, choosing the higher or better
   reasonable option. Ask the buyer only genuine personal confirmations,
   inside Dropimus as structured asks, never as chat interruptions.
4. Submit: permitted public no-login routes submit under standing
   authorisation. Account-required routes stage one clear buyer step,
   then Done I submitted. Restricted steps stay with the buyer.
5. Record: a real external submission is recorded into its order in the
   same work slice, before it is reported to anyone. Unrecorded equals
   not done. Simulated or sandbox work never reaches the buyer view.
6. Evidence: receipt or confirmation evidence on the order. Prepared,
   waiting on buyer and submitted are separate counts, never blended.
7. Close: window ends with counts, shortfall against any locked floor,
   refund exposure and next step stated plainly. Prepared items left
   idle show exact next action, owner and age, or are submitted,
   replaced or removed from the count.

## Per execution notes

- Job Search Sprint: role fit and eligibility first, tailored
  answers from the CV, no fake employment or skills. Salary within brief
  or standard range is decided by agents, not asked.
- Scholarship Pursuit bundle: 10 qualifying workflows researched, screened and prepared over 14 days. Direct payment first, brief in dashboard, refund or reduced scope if fewer than 10 qualify after complete brief. Standalone sprint removed for new purchases and renewals; existing paid orders keep fulfilment and refund rights.
  Submitted cap 10, minimum 0. Deadline ownership named per item, exact
  deadlines checked on the official source before preparation counts.
- Funding and Grant Pursuit: non-flagship, new purchases paused during cohort, existing orders protected. Project, business or nonprofit funding, not personal study funding. Account-first routes stage the buyer step
  early so the window is not lost waiting.
- Client Acquisition Sprint: strongest gate. Exact offer, price, ideal customer, concrete proof, authorised channel and exclusions required before outreach. No invented case studies, metrics or testimonials.
- Airdrop: paid offer killed for new orders; existing orders only.
  Never promise an allocation, token value or eligibility outcome.
  Wallet secrets are never requested.

## Minutes, cost and stop gates

- Record fulfilment minutes per stage at the end of each work slice, not
  from memory at delivery. Bundle stages: intake, matching, recheck,
  application, essay, submission, revision, support. Apply the same
  discipline to sprints until a sprint-specific record exists.
- Review minutes against price minus any partner commission before
  raising bundle capacity above 10 or sprint capacity above 2.
- Pause triggers from the audit, treated as binding until Victor changes
  them: median fulfilment over 240 minutes after 3 buyers, any hard
  eligibility error, or a submitted floor miss. Pause new sales in the
  affected offer, finish or refund in-flight orders honestly, escalate
  to Victor.
- Replacement rule: blocked, ineligible or account-stuck items are
  replaced where inventory allows, never counted as submitted, and the
  replacement is recorded on the order.

## Inventory refresh

- Counts are frozen at purchase and in shipped data. New harvest slices
  do not change a buyer claim until merged, deduplicated, regenerated
  and restated in docs/data-methodology.md in the same change.
- Never blend shipped CSV counts with total inventory or honest-live
  counts. See docs/data-methodology.md.

## Loop 1 prepared unit, intake expiry and floor-first rule

Prepared unit by category: job application pack, scholarship
application pack, funding draft pack, client contact-ready outreach
pack, airdrop claim and monitoring pack. Prepared means drafted and
checked, not submitted. Floors lead copy; caps are ceilings. Submitted
minimum is 0 unless a personalised floor was locked before payment.
Scholarship feasibility expires after 7 days. Execution clock starts
after payment, complete intake, required documents, authorisation and
accepted brief. Buyer delay pauses or delays the clock under disclosed
policy. Renewal is manual; unused time and caps do not roll over.

