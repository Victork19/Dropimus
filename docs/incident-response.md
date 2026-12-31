# Incident response

Status: owner role assigned by Lane B tasking, paging channel still to be
confirmed by Victor. No legal identity is asserted here; see
docs/legal-identity.md.

## Owner and escalation

- Incident owner role: Jacky ops. First responder, containment, timeline,
  buyer-impact assessment and closure recommendation.
- Escalation: Victor. Decisions on customer notification wording where
  legal risk is material, regulator or payment-provider notification,
  refunds outside policy, public statements, spend, key rotation approval
  where a paid or irreversible step is involved, and incident closure.
- Paging: [VICTOR TO CONFIRM paging channel and hours. Until confirmed,
  Jacky ops raises Victor in the main chat immediately for severity 1
  and severity 2, and records that paging is unproven in the launch
  checklist. Do not invent a phone number or on-call rota.]
- Legal advice: [VICTOR TO NAME adviser or route. No adviser is named in
  the audit evidence.]

## Severity

- Severity 1: cross-customer data exposure, paid download disclosure,
  credential leak, payment state corruption, or buyers charged without
  access at scale. Contain first, page Victor immediately.
- Severity 2: single-buyer access or payment failure with a pattern
  risk, provider outage affecting checkout or email, D1 budget
  exhaustion affecting buyer paths. Same-day owner action, Victor
  informed same day.
- Severity 3: isolated defect with workaround and no data or money
  impact. Normal fix queue with a dated owner.

## First hour, all incidents

1. Stop the harm: pause affected offer, slug, code path or claims.
2. Revoke affected agent credentials, signed links or sessions. Release
   affected claims so work can be reassigned honestly.
3. Preserve audit, orders, batches, proof and logs. Do not edit evidence.
   Do not copy exposed customer content into incident notes, logs,
   screenshots or chat.
4. Identify scope from records: orders, accounts, documents, timestamps,
   provider references. Category and containment only in flags.
5. Rotate service credentials if exposure is plausible. Never rotate a
   customer password for them; use customer-led reset where needed.
6. Notify Victor with severity, scope, containment and decision needed.
   Notify affected customers with facts, impact, containment and next
   step. Notify regulators or payment provider where legally or
   contractually required, on Victor decision with legal advice.
7. Fix root cause, add regression test, retest customer isolation and
   access controls before reopening.
8. Record timeline, decisions, notifications and residual risk. Close
   only with Victor approval.

## Playbooks

### Paid download or signed link disclosure

Revoke or expire affected links, pause CSV checkout if disclosure is
ongoing, identify which orders were exposed from logs without downloading
buyer files, rotate signing secret if plausible, notify affected buyers,
offer refund where access control failed materially, regression test
unauthenticated email-to-order-to-download paths before reopening.

### Cross-customer access or operator misuse

Pause affected execution, release claims, suspend operator access,
quarantine documents, preserve audit, assess every order the operator or
agent touched, notify affected buyers, settlement held pending review.

### Bachs payment or webhook failure

Stop claiming payment from redirects. Reconcile order state against
Bachs records, check webhook signature and environment, sandbox versus
live, amount and currency match, refund replay and duplicate events.
No manual paid marking without provider evidence. Victor approves any
live test transaction and amount cap in advance.

### Brevo email failure

Check sender verification, quota and bounce state. Payment and delivery
email is exempt from digest conservation. Resend through the product
resend path, read back delivery state, and use dashboard proof as the
record. A queued email is not delivery proof.

### D1 or Cloudflare budget or outage

Protect buyer payment, download and dashboard paths first. Reduce
non-essential reads, pause harvest or merge jobs that consume budget,
state plainly which buyer paths are degraded, and never show buyers
internal database-limit wording. Record budget state and reset time.

### Credential leak

Revoke first, then assess use from audit, rotate the pair where a secret
pair exists, force re-acknowledgement of Doctrine where agent credentials
changed, and never paste replacement secrets into chat or docs.

## Confidentiality breach rule

Agents stop, contain and flag with report_confidentiality_breach:
category, channel and containment only. Never repeat exposed customer
content in the flag, logs, screenshots or chat.
