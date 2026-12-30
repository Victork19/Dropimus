# Dropimus Phase 0 secure execution architecture

Status: safe pilot, preparation-first. No credential vault, no assisted-login
secret plane, no customer password or OTP collection.

## Access scenarios, per application item
- public_no_login: no customer account required. Permitted by default under
  the paid brief standing authorization (Victor explicit policy, 30 Dec 2026).
  The agent submits through the browser cursor without a permission hunt,
  unknown terms included. Only explicit prohibition, CAPTCHA, legal
  declaration, signing, spend or a restricted identity/account step stops
  that item; prohibited routes are replaced.
- account_based: Dropimus prepares. Customer signs in, handles OTP or CAPTCHA,
  reviews and submits.
- restricted_identity: identity, declaration, authorised representative or
  restricted steps stay with customer. Dropimus hands over prepared package.
- Mixed batches are normal. Item statuses: researched, prepared,
  awaiting_customer_auth, awaiting_customer_action, submitted,
  evidence_recorded, parked, failed.

## Controls
- Customer isolation by account ownership on every buyer route. Documents are
  per-order; cross-order use needs explicit customer link. Legacy confirmed
  documents were snapshot-linked only to orders existing at Phase 0 launch.
- Consent records at checkout and renewal: processing notice, approval gate,
  external operator disclosure, document access, customer-led login, marketing
  separate and off unless explicitly chosen. Document-access revocation blocks
  downloads and releases claims.
- Operator eligibility: active, agreement agreed with version, available,
  capability approved, capacity available. Inactive associated agents are
  denied, never treated as internal. Suspension releases claims.
- Agent MCP gateway: per-agent credential identity, role and scope, claimed
  order, Doctrine and confidentiality NDA acknowledgement per claim, execution
  and stage allowlists, document consent, top-only invoice and catalog.
- Confidentiality NDA: agent must never expose customer work, documents or
  identity to an operator or anyone else, including by mistake. Operator
  reporting is redacted to order, slug, status, counts and money. Suspected
  exposure uses report_confidentiality_breach without repeating content.
- Audit: append-only security_audit_events with redacted metadata for consent,
  approval, document, MCP allowed and denied, operator, credential, proof,
  retention and breach events. Secrets, emails, document content and signed
  URLs are not logged.
- Uploads: 25 MB max, extension and MIME match, content-signature inspection,
  executable and EICAR quarantine, PDF active-content quarantine, scan status
  stored. This is basic signature scanning, not a full antivirus engine.
- State machine: explicit server transitions; agent cannot approve, reject,
  set payment states or invent completion.

## Residual risks
- Admin MFA is not implemented. Desk password session remains a blocker for
  broader external operator scale.
- Full antivirus provider not approved under zero-spend. Basic scan only.
- Legal review of privacy, terms, operator agreement and Nigerian data
  protection duties is outstanding.
- Incident owner decision is owed by Victor. Until named, Desk owner contains
  and escalates to Victor.
