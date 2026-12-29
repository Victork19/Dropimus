# Dropimus incident response, Phase 0

Owner: decision owed by Victor. Interim: Desk owner contains, Victor decides
customer and regulator notification with legal advice where required.

## Triggers
Confidentiality breach flag, quarantined malware, credential leak, cross-customer
access, operator misuse, signed URL exposure, audit anomaly, payment mismatch.

## First hour
1. Stop execution: pause affected slug or release affected claims.
2. Revoke agent credential and Doctrine claims. Suspend operator if involved.
3. Block affected files: quarantine documents, revoke document links.
4. Preserve audit: do not edit security_audit_events, batches, proof or logs.
5. Identify scope from audit: orders, accounts, documents, tools, timestamps.
   Do not copy exposed content into incident notes.
6. Rotate service credentials if exposure is plausible. Never rotate customer
   passwords for them; force customer-led reset where needed.
7. Notify affected customers with facts, impact, containment and next step.
   Notify regulators or payment provider where legally or contractually required.
8. Patch root cause, add regression test, retest customer isolation and MCP
   allowlist before reopening.
9. Record timeline, decisions, notifications and residual risk. Close only with
   Victor approval.

## Confidentiality breach rule
Agents stop, contain and flag with report_confidentiality_breach: category,
channel and containment only. Never repeat exposed customer content in the flag,
logs, screenshots or chat.
