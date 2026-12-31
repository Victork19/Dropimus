# Dropimus docs index

Status key: draft means pending Victor approval, legal review, or both,
as stated in the file. No draft here is buyer-facing proof.

- csv-licence.md: draft, Victor and legal.
- partner-agreement.md: draft, 40 percent pending Victor final, legal.
- partner-pack-one-page.md: draft, do not send until Victor approves.
- support-runbook.md: internal draft, SLA pending Victor and mailbox
  proof.
- fulfilment-runbook.md: internal operating draft.
- incident-response.md: owner role Jacky ops, Victor escalation, paging
  channel pending Victor.
- legal-identity.md: placeholders only, Victor facts and legal review.
- refund-policy.md: standalone draft, Victor and legal.
- data-methodology.md: draft, strict count generated reconciliation owed.
- launch-checklist.md: open blockers with owners, proof required to tick.
- scholarship-bundle-operations.md: current shipped counts and bundle
  operations.
- operator-data-handling-terms.md: draft, legal review required before
  reliance.
- executions-marketplace.md and external-operator-pilot.md: marketplace
  and pilot operations, scope access model as in fulfilment-runbook.md.
- retention-and-launch-checklist.md: retention schedule, launch items
  superseded by launch-checklist.md where they overlap.


## Canonical source map, loop 1

One topic, one canonical doc. Other docs link here instead of restating
operative rules. Draft status above still applies; code alignment is
not Victor approval or legal approval.

| Topic | Canonical doc | Code source | Approval gate |
| --- | --- | --- | --- |
| Scholarship counts | data-methodology.md | worker/scholarship-data.js, scholarshipDataMetrics, src/scholarship-counts.ts | Victor |
| CSV licence and retained CSV | csv-licence.md | worker/scholarships.js terms | Victor and legal |
| Refunds, bundle and upgrade | refund-policy.md | worker/scholarships.js, worker/executions.js | Victor and legal |
| Partner scope and 40 percent | partner-agreement.md | partnerCommissionEligible in worker/scholarships.js | Victor and legal, PARTNER_PROGRAM_APPROVED=1 |
| Partner one-page summary | partner-pack-one-page.md | summary only, agreement controls | Do not send until Victor approves |
| Bundle operations, minutes, pause, tranche, QA | scholarship-bundle-operations.md | worker/scholarships.js, worker/executions.js | Victor |
| Support cases and waitlist | support-runbook.md | support_cases, sendWaitlistNotifications | Mailbox proof, responder, target |
| Fulfilment | fulfilment-runbook.md | Doctrine and execution state | Victor |
| Launch blockers | launch-checklist.md | live endpoints and proof links | Owners named there |
| Legal identity | legal-identity.md | placeholders only | Victor facts and legal review |

Counts rule: shipped routes, verified shipped, buyer routes after past
exact deadlines, strict shipped and strict buyer are separate labels.
Never blend shipped counts with total inventory or honest-live counts.
