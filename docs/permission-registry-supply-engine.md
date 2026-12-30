# Permission Registry and Submitted-Supply Engine

Date: 30 Dec 2026. Scope: registry, gates, ledger and Desk data contract only. No pricing, no UI.

## Rule

Terms unknown = not permitted. Submitted = receipt verified. Agent capability and permitted conversion are measured separately, because agents can research, prepare and stage far more than employers currently permit to be submitted.

## Statuses

- `launchable`: evidenced employer permission, permitted terms, unexpired evidence, no buyer-only step. Agent may submit under standing buyer authorisation. Only launchable supply feeds a guaranteed submitted floor.
- `restricted`: expressly permitted route with a named buyer step, such as exact review, a confirmation link inside a window, an own-words answer or a buyer-only assessment. Agent may prepare and stage. Nothing counts as submitted until the buyer step happens and a receipt is verified.
- `blocked`: prohibited, unknown, expired, revoked or unevidenced. Counts zero for sale and is refused at submission.

Effective status is computed at read time in `classifyRoute`, so expired evidence demotes a route to blocked even if its stored status was never updated. The migration also enforces the launchable and restricted evidence requirements with table checks.

## Schema

Migration `0045_permission_registry_supply.sql`:

- `permission_routes`: category, employer, role, channel, endpoint, evidence URL, status, terms status, permission basis, employer permission reference, evidence captured and expiry, last verified, buyer action and window, per-buyer cap and window, rate cap, constraints, data fields, retention, revocation contact.
- `permission_route_evidence`: appendable evidence records per route with kind, URL, capture, expiry, hash, summary, verifier.
- `supply_ledger`: append-only events, staged, buyer confirmation requested, buyer step completed, submitted, receipt verified, blocked, expired, replaced. `counted_as_submitted` can only be 1 for `receipt_verified` with a receipt reference, enforced in code and by table check. Updates and deletes abort.
- `supply_gate_decisions`: sale and submission gate outcomes with promised floor, guaranteed and conditional supply, decision and reasons.

## API and Desk contract

Admin-only, wired in `worker/index.js`:

- `GET /api/desk/permission-registry` returns contract `dropimus.permission_registry.desk.v1`: totals by status, ledger summary, per-category sale gate at floor 20 and supply score, and every route with effective status, evidence expiry, buyer action, caps, constraints and block reasons. No pricing fields.
- `POST /api/desk/permission-registry/gate/sale` with `category`, `promisedSubmittedFloor`, `buyerConfirmationCapacity`. Returns 200 allow or 409 deny with guaranteed supply, conditional supply, max honest guaranteed floor and max conditional with buyer steps.
- `POST /api/desk/permission-registry/gate/submission` with `routeId`, `buyerAuthorization`, `buyerStepCompleted`, `priorSubmissionsInWindow`. Returns allow, stage_only for restricted routes awaiting the buyer step, or 409 deny.
- `POST /api/desk/permission-registry/ledger` appends a ledger event. `receipt_verified` without `receiptRef` is refused.

Wired 30 Dec 2026 pricing-lane integration: checkout in `worker/executions.js` calls `sprintAdmission` (max 2 active sprints, third buyer waitlists with no payment) and the sale gate with the sprint submitted floor of 0 before creating an order, recording the decision in `supply_gate_decisions`. The proof/submission path calls the submission gate for any batch item naming `permission_route_id`, refuses stage-only or blocked routes as submitted, records the gate decision, and appends the supply ledger event (`receipt_verified` only with a submission receipt reference, otherwise `submitted` counted as zero, restricted routes `buyer_confirmation_requested`). Items without a registry route keep the existing public-permitted gate.

## Seeded verified routes, 30 Dec 2026

All three are restricted, capped at one matched submission per buyer, evidence expires 13 Jan 2027:

1. We The Flywheel, Operating Partner Nigeria, employer MCP. Agent stage returns pending confirmation. Buyer confirms by private email link within 30 minutes, then takes the 50 minute assessment personally. Apply once per role. Email and general form applications do not reach the hiring team.
2. LocIn, Growth Engineer, remote anywhere, employer application API. Agent shows the exact application and waits for buyer OK including storage consent, deleted 12 months after last update. Why answer 40 to 3000 characters, CV PDF or DOCX up to 5 MB base64. One role open.
3. NimbleBrain, careers MCP, roles listed live. Buyer own-words answer 50 to 300 words, agent may tighten and never write it. Submit tool only returns a confirmation link, buyer confirms within one hour plus human check. Public resume link required. One application per email per 60 days.

No fake volume: guaranteed supply from seed is 0, conditional supply is at most 3 for a buyer who matches all three roles and completes every buyer step inside its window. A 20 submitted floor is denied by the sale gate today.

## Submitted Supply Score

`submittedSupplyScore` scores 0 to 100 against a target floor: guaranteed launchable supply 55 points, restricted supply with committed buyer capacity 20, evidence freshness 10, channel diversity 5, verified receipts 10. Seed state at floor 20 with buyer capacity 3 scores in the teens, weakest term guaranteed launchable supply. The score rises only when employer permissions land, evidence stays fresh and receipts verify.

## Agent capability conversion, not undervalued

`agentCapabilityConversion` takes discovered, matched, prepared, permitted, staged, buyer steps completed and submitted verified, and reports each stage rate plus the bottleneck stage. Agents control discovery, matching, preparation and staging, and that throughput is high: the 30 Dec audit found a discovery pool of about 983 Nigeria or worldwide roles, and the Flywheel route was staged the same day it was cleared. What converts poorly is prepared to permitted, because most employers have not granted agent submission, and staged to buyer step on restricted routes, because employers require buyer confirmation. Reading a low submitted count as low agent capability is the error this measurement prevents. Supply work should target employer permission partnerships and buyer confirmation capacity, not more agent effort.

Realistic submitted expectation from the audit, unchanged by this engine: jobs 8 to 18 submitted in 3 days cold start for a typical matched profile, 20 to 40 only with a pre-cleared registry of permissioned employers in the buyer role family. This engine is how that registry is built, gated and proven.
