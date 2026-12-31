# Support runbook

Status: internal draft. Response targets below are proposed internal
targets pending Victor approval and proof that contact@dropimus.com is
monitored. Do not publish them as a buyer SLA until both are true.
31 December 2026 audit: support mailbox monitoring unproven, owner and
SLA were open blockers.

## Channel and ownership

- Channel: contact@dropimus.com. Proof lives in the dashboard, email only
  notifies, so support answers point back to the order or dashboard state
  rather than creating a second record in email.
- First owner role: Jacky ops. Escalation: Victor for refunds outside
  policy, legal or regulator contact, press, chargeback strategy, pricing
  exceptions and any incident in docs/incident-response.md.
- Never ask a buyer for a password, one-time code, recovery code, seed
  phrase, private key or full card details. Never route buyer documents,
  salary, brief details or evidence into Victor chat or to an operator
  outside the assigned order.

## Proposed response targets, pending Victor approval

- Payment taken but no access, CSV not received, download failed:
  acknowledge same business day, resolve or escalate within 48 hours.
  The 48-hour material access error refund clock in the refund policy
  runs from buyer report, so timestamp the first report.
- Refund request: acknowledge within 1 business day with the decision
  path and what is needed, normally order id only.
- Account access, wrong currency, feasibility rejection: acknowledge
  within 1 business day.
- Everything else: acknowledge within 2 business days.
- [VICTOR TO CONFIRM: business days and hours, timezone for the clock,
  and whether these targets become a published SLA.]

## Triage scripts

### CSV not received or download failed

1. Confirm order id and buyer email from the order record, not from a
   forwarded screenshot alone.
2. Check payment state is verified successful, not merely redirected.
   Redirect alone never counts as paid.
3. Check delivery email state and signed link expiry. Use the resend
   path once, then read back delivery state. Do not mint or send a
   download link to a different email without ownership proof.
   [VICTOR TO CONFIRM ownership proof standard for email change.]
4. If access still fails, start the 48-hour clock note, escalate to
   Jacky ops, and offer the refund path if not corrected in time.
5. Record outcome on the order. A resend click is not proof of receipt.

### Wrong currency or wrong amount

1. Read back the order amount, currency and Bachs state. Do not rely on
   the buyer screenshot alone.
2. If charged wrongly or twice, follow docs/refund-policy.md double
   charge and payment error path. Escalate to Victor before any manual
   adjustment outside Bachs.

### Refund request

1. Identify product, order id, start state, download or use state, floor
   locked before payment if any, and shortfall if any.
2. Apply docs/refund-policy.md exactly. No ad hoc discount or partial
   refund outside policy without Victor approval.
3. Execute through Bachs where the original payment came through Bachs,
   record refund state on the order in the same slice, and note partner
   commission clawback where a partner code was used.
4. Tell the buyer what was refunded, to which rail, and that bank or
   processor timing is outside Dropimus control. [VICTOR TO CONFIRM any
   processing-time wording before quoting days.]

### Feasibility rejection, bundle

1. Point to the exact hard gate that failed, in plain language, without
   exposing masked match data or official URLs prepayment.
2. Offer only real options: correct the deciding fact if it was wrong,
   database only, waitlist, or refund if payment was taken and work
   cannot start. Never override a hard eligibility gate to keep a sale.

### Account access

1. Use the existing email-code or create-password flow. Support never
   sets or receives a buyer password.
2. If the buyer email itself is wrong, apply the ownership proof standard
   above. When in doubt, escalate to Victor and do not move access.

## Close-out

Every support case ends with: order id, issue category, action taken,
read-back state, refund amount if any, and next owner if unresolved.
Unresolved payment or access cases are reviewed daily until closed.

## Loop 1 support cases and waitlist

Signed-in buyers create support cases in Account. Cases are stored in
support_cases, listed back to the buyer, and worked in Desk Catalog
with open, in_progress, resolved and closed states. No response-time
SLA is published until mailbox proof, named responder and target exist.
Waitlist email is sent only when shared pool admission is verified and
places are open, oldest waiting first, at most places open. The email
says first come, no place reserved or guaranteed, no payment taken.
Resend outcomes are newly_sent, already_sent, cooldown, limit_reached
or failed; duplicate suppression must never read as a new email sent.

## Preparation instrument, Gate 1 support

Added 31 December 2026. Preparation only: completing the steps
below is the proof, writing them here passes nothing. Master gate
file: docs/launch-gate-preparation-instruments.md, actions V1 to
V5. Bachs is excluded from this pass; a support test never involves
a payment, a card, or a refund execution.

Mailbox proof test, exact steps:

1. Victor confirms who holds access to contact@dropimus.com and
   the monitoring cadence. Record name or role. (V1)
2. From an outside address not on the dropimus.com domain, send one
   test email to contact@dropimus.com with a unique subject line
   containing the date. Record sent time. (V2)
3. Confirm arrival in the mailbox, including checking spam or junk
   once. Record received time and message id. Arrival in spam is
   recorded as arrival in spam, not as a pass. (V2)
4. Reply from contact@dropimus.com to the outside address. Record
   reply time and message id. (V2)
5. Confirm the reply arrives at the outside address. Record
   received-back time. Check MX and SPF read-back the same day and
   record the result and date. (V2)
6. Victor approves or changes the proposed response targets,
   business days, hours and timezone, and decides publish as SLA
   or internal only. Record the approved text. (V3)
7. Victor confirms the ownership proof standard for changing a
   buyer email or moving access. Record the standard text. Until
   confirmed, support does not move access. (V4)
8. Send one escalation test through the confirmed paging channel
   for a payment or access case. Record channel, message id, sent
   time and acknowledgement time. (V5)

Proof fields, all Open until filled with evidence:

| Proof field | Evidence to record | Status |
| --- | --- | --- |
| Mailbox holder and responder role | Name or role, monitoring cadence | Open |
| Inbound test | Subject, message id, sent and received times | Open |
| Spam or junk check | Result stated plainly | Open |
| Outbound reply test | Message id, reply and received-back times | Open |
| MX and SPF read-back | Result and date checked | Open |
| Response targets | Approved text, days, hours, timezone | Open |
| SLA publish decision | Publish or internal only, Victor words, date | Open |
| Ownership proof standard | Approved standard text | Open |
| Escalation test | Channel, message id, sent and ack times | Open |

Pass rule: every row filled, inbound and outbound both proven,
named responder, approved targets. Fail rule: test mail lost, in
spam without a fix, or no named responder keeps Gate 1 Open and
blocks paid launch preparation. No response-time SLA is published
before this table passes.

