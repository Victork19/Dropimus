# Flagship cohort launch

Status 1 January 2027. Umbrella: Dropimus turns serious opportunities
into documented execution.

## Portfolio

- Job Search Sprint. Buyer: professional actively looking for work.
  Promise: research, screen, tailor and prepare suitable applications
  over three days, receipts where public submission is permitted.
  Never promise interviews, employment, salary or private login-only
  portal applications. Proof: researched, screened, prepared, actual
  submissions with receipts, blocked buyer-action items.
- Client Acquisition Sprint. Buyer: freelancer, consultant, agency or
  small business with a defined offer. Promise: qualified prospect
  research, tailored outreach preparation and documented outreach where
  permitted. Never promise clients, meetings, revenue or replies.
  Proof: target-market definition, qualified prospects, personalisation
  notes, outreach drafts, outreach sent with evidence, responses and
  next actions. Strongest intake gate: if offer, price, ideal customer
  and proof cannot be explained, the sprint should not start.
- Scholarship Pursuit: non-flagship. Database only NGN 4,900 or USD 4,
  or Full Access + Preparation Workflows NGN 14,900 or USD 12 with 90
  days database access plus 10 qualifying preparation workflows over 14
  days, submitted minimum 0. The standalone NGN 5,000 Scholarship
  Preparation Sprint was removed 1 January 2027 for new purchases and
  renewals to protect the bundle; existing paid orders keep fulfilment
  and refund rights. Never promise admission, funding, visa approval or
  guaranteed submission.
- Grant: non-flagship during cohort. New purchases and renewals paused.
  Existing orders keep fulfilment and refund rights. Paid Airdrop killed.

## Pricing

Keep NGN 5,000 / USD 4 for each flagship 3-day sprint during validation.
No complicated tiers. One sprint, duration, scope, measurable floor,
refund formula and next action. Raise price only after cohort cost and
repeat demand are measured. Client may later justify more; not assumed.
Scholarship bundle economics remain unproven until fulfilment minutes,
cost, support and refund data exist. The removed standalone sprint must
not return without measured bundle economics and Victor approval.

## Controlled cohort proof

Phase 1 cap: 5 unique paid customers per flagship offer, 10 total.
Existing cohort customers may repeat or upgrade. New unique buyer six is
refused before payment with waitlist next action. Sandbox, test and
database-only, bundle and removed scholarship sprint purchases never count as flagship cohort.

Targets for evidence someone will pay 8.5/10: 10 paid, at least 8
completed, at least 80 percent floors delivered, refund rate below 10
percent, no uncontained privacy or payment incident, at least 3 repeat,
referral or upgrade customers, at least 2 usable case studies per offer,
measured fulfilment minutes and cost per order.

Record per completed customer: paid amount, supplied inputs, delivered
work, genuinely submitted work, blocked items and why, refund exposure,
support time, fulfilment minutes and cost, would buy again, referral,
upgrade, case-study permission, quote and status, outcome.

## Launch sequence

Phase 1 controlled proof: 3 to 5 customers each, separately capped,
capacity controlled. Phase 2 publish one anonymised case study per
offer only with buyer permission and quote: starting brief, work
performed, evidence, blocked items, what buyer received, buyer quote.
Phase 3 expand only what repeats, rework high support or refund offers,
pause uneconomic floors, raise price only after measured cost and demand.
Expansion beyond cap needs cohort targets plus explicit Victor approval.

## Production readiness

Target 8.5/10 controllable readiness: tests green, build and bundle
budgets green, counts and snapshot decay checked, deployed parity after
every push, health fails on missing or invalid Bachs, schema tables
checked. External gates still open until proof exists: one real Bachs
payment, one real refund or void, support mailbox MX/SPF and responder,
legal identity and reviewed terms/privacy/refund/CSV licence/operator
documents, Victor phone eye, Desk MFA and incident ownership, measured
real capacity, CI remote run if workflow permission blocks it.

## MCP readiness

MCP is infrastructure, not headline product. Current layer is audience-
bound per-agent credential authorization, not OAuth 2.1. Controls:
hash-only token storage, explicit category scope, tool scopes, expiry,
environment separation, audience and host checks, external top forbidden,
per-credential and per-tool rate limits, replay protection for mutating
tools, claim ownership, Doctrine acknowledgement, proof gates, audit
logging, approval tokens bound to exact agent and payload, revocation
and tombstone on delete.

Customer-data tool review: queue_list and queue_get redacted unless own
claimed and Doctrine acknowledged, top internal only for broader view;
claim tools redacted before acknowledgement; heartbeat own claims for
workers; document download claimed, acknowledged, consent checked,
short-lived signed URL; prepare_batch and upload_proof claimed and
acknowledged; create_invoice and catalog writes top internal only with
approval token.

Revocation drill: issue worker credential with one category, tool scopes,
environment and expiry; claim test order, acknowledge, read full entry,
download test document; disconnect in Desk and record time; assert
initialize, tools/list, queue_get, REST queue, REST update and heartbeat
fail revoked or disconnected; assert claims released, Doctrine revoked,
audit complete; reconnect and assert old credential 401, new pending,
scope preserved, no claims inherited; rotate planned and assert old dead
immediately; record elapsed time target under 60 seconds excluding
already issued presigned URLs as residual window. External operator
scale stays gated until drill record, Desk MFA and incident ownership.
