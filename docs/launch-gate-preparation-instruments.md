# Launch gate preparation instruments

Status: preparation only, created 31 December 2026. Nothing in this
file passes a gate. Every status below starts Open and stays Open
until Victor completes the exact action named and the proof field
beside it is filled with evidence he can check: a screenshot, a
message id, a read-back state, a dated decision in his words, or a
linked register row. A tick without proof is a documentation failure.

This file is the instrument, not the result. It prepares nine gates:
support, legal, phone eye, capacity, scholarship brief, idle,
receipts, refund and agent health. Canonical policy text stays in
the docs named per gate. This file only collects decisions and proof.

## Bachs excluded from this pass, keys later

Bachs is deliberately excluded from this preparation pass. No live
key, no webhook secret, no key rotation, no controlled live
transaction and no live refund or void test is done, requested or
recorded here. Those stay open in docs/canary-gate-register.md rows
3 and 4 and in docs/launch-checklist.md, to be scheduled by Victor
as a separate keys session with an exact amount cap. Never paste a
Bachs key or webhook secret into this file, into chat, or into any
proof field. When the keys session happens, record only that the
pair was confirmed or rotated, the date, and the transaction and
refund references, never the secret values.

Consequence, stated plainly: even if all nine gates below pass,
public paid go-live and the database canary stay NO-GO until the
Bachs gates also pass. Passing this file is necessary preparation,
not launch approval.

## How to use this instrument

1. Work one gate at a time, in the order Victor chooses. The exact
   Victor actions are numbered V1 to V28 in the summary below and
   repeated inside each gate.
2. Fill the proof field at the moment of the action, not from
   memory later. Blank proof field means the gate is Open, whatever
   was said in chat.
3. Victor eye overrides internal scores and internal screenshots.
   Phone eye proof means screenshots from Victor's own phone.
4. No buyer personal data in proof fields. Order ids and message
   ids are allowed. Buyer documents, salary, brief details and
   evidence never go in this file or in Victor chat.
5. A failed check is recorded as failed with the defect named. It
   is not softened to partial, and it blocks its gate until fixed
   and re-proven.

## Exact Victor actions, summary in working order

Support, docs/support-runbook.md:

- V1. Confirm who holds access to contact@dropimus.com and that it
  is monitored daily. Name the responder role.
- V2. Send one test email to contact@dropimus.com from an outside
  address, confirm it arrives, reply to it, confirm the reply
  arrives back. Record message ids and times.
- V3. Approve or change the proposed response targets, business
  days, hours and timezone, and decide whether they publish as a
  buyer SLA or stay internal.
- V4. Confirm the ownership proof standard for changing a buyer
  email or moving access.
- V5. Confirm the escalation and paging channel for payment,
  access, legal and incident cases.

Legal, docs/legal-identity.md:

- V6. State the operating seller and trading name exactly.
- V7. State registration position exactly, or confirm unregistered
  on legal advice. Neither Dropimus nor VantorCo was CAC-registered
  as confirmed by Victor on 20 December 2026. Do not fill by
  inference.
- V8. Approve the legal notices address, governing law and
  jurisdiction, buyer age rule, data controller and tax treatment,
  each with legal input.
- V9. Name the qualified legal reviewer, send the handoff packet
  listed in docs/legal-identity.md, and record the review outcome.

Phone eye, docs/phone-eye-preparation.md:

- V10. Walk every route in the phone-eye script on your own phone,
  screenshot each surface, mark pass or fail per surface.
- V11. Give the overall phone-eye verdict in your words: pass,
  pass with named defects, or fail. No verdict, no gate.

Capacity, docs/fulfilment-runbook.md:

- V12. Decide one shared pool or explicit separate pools across
  sprints and the scholarship bundle.
- V13. Confirm the caps: audited caps are max 2 active sprints and
  bundle capacity 10. Confirm or change the numbers.
- V14. Decide how stale active capacity is cleared or expired, and
  approve the waitlist behaviour when full.

Scholarship brief, docs/scholarship-bundle-operations.md:

- V15. Run the feasibility flow as a buyer and confirm the deciding
  facts asked are the right ones and no answered question reopens.
- V16. Confirm the bundle floors as the sold unit: 10 researched,
  10 screened, 10 prepared, submitted minimum 0, submitted cap 10.
- V17. Confirm prepayment masking: no official URLs, no full
  scholarship or institution names before payment.

Idle, docs/fulfilment-runbook.md:

- V18. Set the maximum age a prepared item may sit idle before it
  must be submitted, replaced or removed from the count.
- V19. Approve the idle display rule: every prepared idle item
  shows exact next action, owner and age, or it does not count.

Receipts, docs/fulfilment-runbook.md and docs/index.md evidence
index:

- V20. Confirm the receipts rule: submitted counts only with a
  receipt recorded in the order in the same work slice, dashboard
  and email receipts must agree, sandbox work never counts.
- V21. Review one real order end to end: submitted count against
  receipt count, mismatch must be zero.

Refund, docs/refund-policy.md:

- V22. Decide the cancel-before-start cut-off.
- V23. Decide bundle refund interaction with a downloaded CSV, and
  the upgrade-only refund rule.
- V24. Approve the exact sprint shortfall formula wording and the
  account-required shortfall rule, with legal input.
- V25. Approve or refuse any processing-time wording. Default is
  to quote no bank timeline Dropimus does not control.

Agent health, docs/executions-marketplace.md:

- V26. Confirm heartbeat thresholds: 8-minute cadence, active
  within 12 minutes, idle to 45 minutes, then offline.
- V27. Confirm the offline rule during a paid window: missed
  deadline releases that claim and returns it for reassignment,
  agents are never suspended from work, put on probation or cooled
  off an order, health strikes inform Operator live only.
- V28. Confirm who watches agent health and who reassigns, by role.

## Gate 1, support

Canonical doc: docs/support-runbook.md, preparation instrument
appended there. Pass rule: mailbox proven in both directions,
named responder, approved targets, ownership standard confirmed,
escalation test completed. Any one missing keeps the gate Open.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Mailbox holder and responder | V1 | Name or role, monitoring cadence | Open |
| Inbound test | V2 | Message id, sent time, received time | Open |
| Outbound reply test | V2 | Message id, reply time, received-back time | Open |
| MX and SPF state | V2 support | Read-back result and date checked | Open |
| Response targets | V3 | Approved text, business days, hours, timezone | Open |
| SLA publish decision | V3 | Publish or internal only, in Victor words | Open |
| Ownership proof standard | V4 | Approved standard text | Open |
| Escalation channel | V5 | Channel named, test message id and time | Open |

Fail rule: support silence on the test, or no named responder,
stops paid launch preparation for every offer that takes money.

## Gate 2, legal

Canonical doc: docs/legal-identity.md, decision worksheet appended
there. Pass rule: every placeholder replaced by a Victor fact or a
legal-confirmed statement, qualified review completed, and the same
identity text ready for Terms, Privacy, refund, licence, partner
and checkout. Draft text is not approval.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Operating seller and trading name | V6 | Exact text approved | Open |
| Registration position | V7 | Exact text, legal advice noted | Open |
| Legal notices address | V8 | Approved address, publication consent | Open |
| Governing law and jurisdiction | V8 | Exact text | Open |
| Buyer age rule | V8 | Exact text | Open |
| Data controller and regime | V8 | Controller name, regime per buyer group | Open |
| Retention schedule | V8 | Confirmed days per record type | Open |
| Subprocessor list | V8 | Complete list, purposes, regions | Open |
| Tax treatment | V8 | NGN and USD sales, partner payouts | Open |
| Legal reviewer | V9 | Reviewer name or firm, date engaged | Open |
| Review outcome | V9 | Outcome text and date, changes required | Open |

Fail rule: any placeholder still bracketed, or review not done,
keeps scaled public launch and partner recruitment no-go.

## Gate 3, phone eye

Canonical instrument: docs/phone-eye-preparation.md. Pass rule:
every route in the script walked on Victor's phone, screenshot per
surface, pass or fail marked per surface, overall verdict in Victor
words. Internal screenshots, desktop checks and pushed code do not
replace this gate. Checkout is walked only up to the payment step
and stopped there in this pass, because Bachs is excluded.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Device and date | V10 | Phone model, date, network used | Open |
| Per-surface verdicts | V10 | Screenshot filename and pass or fail per route | Open |
| Defect log | V10 | Each defect, route, screenshot, severity | Open |
| Overall verdict | V11 | Victor words, dated | Open |

Fail rule: any blank screen, duplicate content, text bleed or
unusable route is a fail for that surface until fixed and re-walked.

## Gate 4, capacity

Canonical docs: docs/fulfilment-runbook.md,
docs/scholarship-bundle-operations.md. Audited starting point: max
2 active sprints, bundle capacity 10, submitted minimum 0 unless a
personalised floor was locked before payment, floors and caps
frozen at purchase. Pass rule: pool rule decided, caps confirmed,
stale capacity cleared honestly, places-open read-back matches the
decision, waitlist behaviour confirmed.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Pool rule | V12 | One shared pool or separate pools, in Victor words | Open |
| Sprint cap | V13 | Number confirmed | Open |
| Bundle cap | V13 | Number confirmed | Open |
| Stale capacity clearing | V14 | Order ids cleared or expired, date, no buyer data | Open |
| Places open read-back | V14 | Places open per offer, screenshot or read-back, date | Open |
| Waitlist behaviour | V14 | Approved behaviour when full, first come, no place reserved | Open |

Fail rule: places sold beyond confirmed capacity, or stale active
orders inflating or blocking places without a recorded decision,
keeps the gate Open. Capacity is never raised from this file; the
minutes review in the fulfilment runbook governs any raise.

## Gate 5, scholarship brief

Canonical doc: docs/scholarship-bundle-operations.md. Brief keys:
study_level, intended_field, destination_countries,
current_qualification, citizenship, english_test_status,
documents_ready_status, constraints_or_none. Feasibility hard gates
run before payment, feasibility expires after 7 days, missing facts
are named exactly instead of reopening answered questions. Pass
rule: Victor walks feasibility as a buyer, deciding facts and
floors confirmed, masking confirmed, one missing-fact example seen
naming the exact field.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Feasibility walk | V15 | Screenshots, date, facts entered were test facts | Open |
| Deciding facts list | V15 | Confirmed list or changes required | Open |
| Brief carry-over | V15 | Brief keys read back complete, no reopened question | Open |
| Missing-fact example | V15 | Exact missing field named, screenshot | Open |
| Floors as sold unit | V16 | 10 researched, 10 screened, 10 prepared, submitted 0 to 10, confirmed or changed | Open |
| Prepayment masking | V17 | No official URL or full name seen prepayment, screenshot | Open |
| Feasibility expiry | V15 | 7-day expiry confirmed or changed | Open |

Fail rule: a hard eligibility gate overridden to keep a sale, or
official URLs or full names visible prepayment, fails the gate.

## Gate 6, idle

Canonical doc: docs/fulfilment-runbook.md close rule. Prepared is
not submitted and prepared sitting idle must never read as
achievement. Pass rule: maximum idle age set by Victor, and an
audit read-back showing every prepared idle item with exact next
action, owner and age, zero unexplained idle items.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Maximum idle age | V18 | Threshold in hours or days, in Victor words | Open |
| Idle display rule | V19 | Approved rule text | Open |
| Prepared idle audit | V19 support | Prepared count, oldest age, date of read-back | Open |
| Unexplained idle items | V19 support | Count, must be zero to pass | Open |
| Over-threshold actions | V18 support | Items submitted, replaced or removed, order ids only | Open |

Fail rule: any prepared item older than the threshold with no next
action, owner and age shown is removed from the count and the gate
stays Open until the audit is clean.

## Gate 7, receipts

Canonical docs: docs/fulfilment-runbook.md record rule,
docs/index.md evidence index. Submitted counts only with a receipt
recorded in the order in the same work slice, before it is reported
to anyone. Unrecorded equals not done. Email only notifies, proof
lives on the order. Sandbox and simulated work never reaches the
buyer view or the count. Pass rule: rule confirmed by Victor and
one real order reconciled with zero mismatch between submitted
count, receipt count and dashboard state.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Receipts rule | V20 | Confirmed text or changes required | Open |
| Order reconciled | V21 | Order id, date reviewed, no buyer data | Open |
| Submitted count | V21 | Number read back from dashboard | Open |
| Receipt count | V21 | Number of receipts on the order | Open |
| Mismatch count | V21 | Must be zero to pass | Open |
| Same-slice recording | V21 | Submission time against recording time per item | Open |
| Sandbox exclusion | V21 | Confirmation no sandbox item in buyer view or count | Open |

Fail rule: dashboard zero while real submissions exist, or any
submitted count without a receipt, fails the gate and the count is
corrected before anything is reported as submitted.

## Gate 8, refund

Canonical doc: docs/refund-policy.md, draft pending Victor and
legal. This gate collects decisions only. No live refund is
executed in this pass because Bachs is excluded; the live refund or
void proof stays in canary register row 4 for the keys session.
Pass rule: every bracketed decision in the refund policy decided,
exact wording approved, publication and checkout link confirmed as
the next step after legal review.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Cancel-before-start cut-off | V22 | Exact cut-off text | Open |
| Bundle refund and downloaded CSV | V23 | Approved rule text | Open |
| Upgrade-only refund rule | V23 | Approved rule text | Open |
| Sprint shortfall formula wording | V24 | Exact published wording per sprint | Open |
| Account-required shortfall rule | V24 | Approved rule text, legal input noted | Open |
| Processing-time wording | V25 | Approved wording or explicit none | Open |
| Chargeback pause wording | V24 | Legal-confirmed text | Open |
| Publication step | V22 support | Where linked from checkout, date published | Open |

Fail rule: an undecided bracket in the refund policy keeps the
policy a draft. It is not linked from checkout as final text until
Victor and legal approve the exact words.

## Gate 9, agent health

Canonical doc: docs/executions-marketplace.md. Agents heartbeat on
authenticated MCP calls, 8-minute cadence, active within 12
minutes, idle to 45 minutes, then offline. Agents acknowledge the
current Doctrine bundle before heartbeat. Agents are capacity, never
suspended from work, put on probation or cooled off an order; a
missed deadline releases that claim and returns it for reassignment,
health strikes inform Operator live only. Pass rule:
thresholds and offline rule confirmed, watcher and reassigner named
by role, one health read-back recorded, one offline drill result
recorded honestly or marked not done.

| Proof field | Victor action | Evidence to record | Status |
| --- | --- | --- | --- |
| Heartbeat thresholds | V26 | Confirmed numbers or changes required | Open |
| Doctrine acknowledgement | V26 support | Bundle version acknowledged, read-back date | Open |
| Offline and reassign rule | V27 | Approved rule text | Open |
| Health watcher role | V28 | Role named | Open |
| Reassigner role | V28 | Role named | Open |
| Health read-back | V28 support | Agent count by state, last heartbeat times, date | Open |
| Offline drill | V27 support | Drill result and date, or explicitly not done | Open |

Fail rule: an agent offline during a paid window with no release
and reassignment recorded fails the gate for that window. Health
visibility without reassignment is not fulfilment.

## Gate summary, all Open at creation

| Gate | Canonical doc | Victor actions | Status |
| --- | --- | --- | --- |
| Support | docs/support-runbook.md | V1 to V5 | Open |
| Legal | docs/legal-identity.md | V6 to V9 | Open |
| Phone eye | docs/phone-eye-preparation.md | V10 to V11 | Open |
| Capacity | docs/fulfilment-runbook.md | V12 to V14 | Open |
| Scholarship brief | docs/scholarship-bundle-operations.md | V15 to V17 | Open |
| Idle | docs/fulfilment-runbook.md | V18 to V19 | Open |
| Receipts | docs/fulfilment-runbook.md | V20 to V21 | Open |
| Refund | docs/refund-policy.md | V22 to V25 | Open |
| Agent health | docs/executions-marketplace.md | V26 to V28 | Open |
| Bachs keys and live payment | docs/canary-gate-register.md rows 3 and 4 | Excluded, keys later | Open |

Overall verdict field, to be filled only after every proof field
above is filled: [VICTOR TO COMPLETE: preparation verdict, date,
and whether the Bachs keys session is scheduled. Until then the
verdict is NO-GO for public paid go-live.]
