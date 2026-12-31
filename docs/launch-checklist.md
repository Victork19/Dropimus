# Launch checklist

Status: reconciled 31 December 2026 from the master go-live audit.
Every box below is open until evidence is linked beside it. A tick
without proof is a documentation failure. Verdict at audit: NO-GO for
public paid go-live, GO for waitlist and controlled internal proof only.

## P0 before taking public money

- [ ] Paid CSV disclosure chain fixed and regression tested:
  unauthenticated email to order to signed download path closed, rate
  limits on scholarship checkout paths, live verification recorded.
  Owner: Jacky.
- [ ] Bachs live proof: live key and webhook secret pair confirmed or
  rotated, one controlled live transaction and refund or void path with
  exact Victor approval and amount cap. Owner: Victor plus Jacky.
- [ ] Capacity truth: one pool or explicit separate pools decided by
  Victor, stale active sprint overage cleared honestly, bundle places
  aligned. Owner: Victor rule, Jacky enforcement.
- [ ] Scholarship count single source: every count generated from the
  shipped dataset, strict core 1,434 versus 1,433 resolved, future
  deadline figure reconciled. Owner: Jacky.
- [ ] Refund state safety: refunded orders cannot be resurrected by
  success replay, amount required and checked, explicit refund amount
  always sent. Owner: Jacky.
- [ ] Victor phone eye: landing, How it works, scholarships, dashboard,
  download complete page. Internal screenshots do not replace it.
  Owner: Victor.
- [ ] Support mailbox proof: contact@dropimus.com monitored, owner role
  Jacky ops, response targets approved by Victor, escalation tested.
  Owner: Victor plus Jacky.

## Documents before public paid launch

- [ ] CSV licence approved by Victor and legal, linked at checkout:
  docs/csv-licence.md.
- [ ] Partner agreement and one-page pack approved, 40 percent finally
  confirmed by Victor: docs/partner-agreement.md,
  docs/partner-pack-one-page.md. Partner outreach only after agreement
  and one paid proof.
- [ ] Support runbook approved: docs/support-runbook.md.
- [ ] Fulfilment runbook in use with minutes recorded:
  docs/fulfilment-runbook.md.
- [ ] Incident owner role Jacky ops, Victor escalation, paging channel
  confirmed by Victor: docs/incident-response.md.
- [ ] Legal identity block completed by Victor and legal, same text in
  Terms, Privacy, refund, licence, partner and checkout:
  docs/legal-identity.md.
- [ ] Standalone refund policy approved and linked from checkout:
  docs/refund-policy.md.
- [ ] Data methodology approved and counts generated:
  docs/data-methodology.md.
- [ ] Operator terms legal review complete before any external operator
  reliance: docs/operator-data-handling-terms.md remains draft until
  then.
- [ ] Desk MFA decision, antivirus decision, legal review, queue watcher
  decision. Owner: Victor.

## Controlled launch sequence, after P0

1. Database first, capped, counts shown with verified split.
2. Bundle capped at 10, submitted minimum 0.
3. Sprints waitlist only until capacity opens, personalised floor locked
   before payment where offered.
4. First paid external window measured: minutes, hard errors, refund
   exposure, buyer outcome. No scale claim before that.
5. Re-audit trigger: first completed paid external order, or any change
   to counts, prices, partner rate or capacity.

## Loop 1 remaining external gates

Do not tick these from code alone: mailbox MX, SPF, inbound and
outbound proof, named responder and response target; Bachs live key
and webhook secret pair plus one controlled live purchase and refund
or void under exact cap; Victor phone eye on landing, How it works,
scholarships, dashboard Overview, download complete, refunds, licence,
methodology and contact; legal identity facts and qualified review;
Desk MFA, incident paging channel and queue watcher decision; honest
clearing or expiry of stale active capacity; first completed paid
external window with measured minutes, hard errors, refund exposure
and buyer outcome.

