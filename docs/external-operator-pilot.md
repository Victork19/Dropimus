# External operator pilot

Internal Desk model only. There is no operator dashboard and no public commission promise. An operator earns only under a recorded agreement, and Desk settlement stays blocked until agreement status is `agreed`.

## Separate facts

Every order records these independently:

- `acquired_by_operator_id`: whose attributed link or server-persisted attribution acquired the buyer. Null means Dropimus marketing or direct.
- `assigned_to_operator_id`: whose associated agent was assigned to execute. Null means a Dropimus agent or no assignment yet.
- `completed_by_operator_id`: whose associated agent completed the work, recorded on validated proof and finalised in the ledger when the paid window ends. Null means a Dropimus agent completed it.

Assignment can change through fallback or stale-claim takeover without rewriting acquisition. Completion can differ from the first assignee. Compensation follows acquisition and completion, never assignment alone.

## Server-persisted attribution

Attribution is not browser-only:

1. Browsing `dropimus.com/executions/<slug>?ref=<operator-ref>` sets a 90-day HttpOnly `dropimus_attribution` cookie from the Worker. The execution view/share event endpoint also sets it.
2. Account creation stores the ref and resolved operator on `buyer_accounts`. A setup link inherits the paid order attribution first, then the browsing cookie. Email-code account creation does the same. Login attaches a browsing ref only when the account has no stored attribution.
3. Checkout precedence is explicit checkout ref, then server cookie, then stored account attribution. The resolved ref, source, acquired-by operator and rate snapshot attach to the order.
4. Renewal inherits the parent attribution unless a new valid ref is supplied.

Browser localStorage may help share links, but it is not the authority.

## Approved capabilities, availability and capacity

Each Desk operator record carries:

- approved capability slugs, limited to the five marketed executions;
- availability: `available`, `paused` or `unavailable`;
- capacity: 0 to 100 Desk-set active assigned windows;
- associated agent IDs, with one agent belonging to at most one operator;
- executing and referral rates in basis points;
- agreement status and note.

An attributed purchase prioritises an eligible associated agent for 45 minutes. Eligible means active operator, available, approved for that execution, under operator capacity, credential not revoked and credential scope matches.

If the acquired-by operator is inactive, paused or unavailable, not approved for the capability, at capacity, or has no eligible associated agent, another eligible agent takes the execution immediately. The order records `assignment_fallback_reason`, for example `operator_unavailable`, `capability_not_approved`, `operator_capacity_full` or `no_associated_agent`. An agent whose own operator is ineligible for that execution cannot claim it.

Global Dropimus capacity is dynamic: connected eligible agents, Desk daily allocation, active demand and queue ETA decide availability. There is no fixed five-window, Client Acquisition, or Scholarship plus Grant ceiling. Waitlist opens only on true overload.

## Earnings matrix

Allocations use gross customer payment before costs, processor fees, refunds and deductions. Refunds are reported separately in Desk and do not reduce the allocation base. Rates snapshot onto the order at checkout or renewal.

| Acquisition | Completion | Operator allocation | Dropimus allocation |
| --- | --- | ---: | ---: |
| His link (`acquired_by` = operator) | His agent (`completed_by` = same operator) | 70% executing | 30% |
| His link | Your agent (`completed_by` = null or another operator) | 15% referral to acquired-by operator | 85%, unless another operator completed and receives the executing allocation under the mutually exclusive rule below |
| Your marketing (`acquired_by` = null) | His agent | 70% executing | 30% |
| Your marketing | Your agent | 0% | 100% |

Compensation is mutually exclusive per order: one operator allocation only, never executing plus referral. If acquired-by and completed-by are different operators, completed-by receives the executing allocation and acquired-by does not also receive referral. The 15% referral case applies when the acquired-by operator's agent does not complete and no other external operator completes.

Default rates are executing 7000 bps and referral 1500 bps. Desk can configure rates per operator; existing orders keep their snapshot.

## Ledger and Desk settlement

The Desk execution ledger accrues only verified live paid executions whose paid window has ended. Sandbox, test, free, unpaid and legacy unknown-environment orders do not accrue.

Each ledger row shows order, kind, acquired-by, assigned-to, completed-by, fallback reason, currency, gross allocation base, refund reported, net reported, rate, operator share, Dropimus share, paid, outstanding, held and status. Totals are by operator and currency and are never blended across currencies.

Manual settlement is recorded in Desk with amount, currency, method, reference and note. It allocates to oldest outstanding accrued entries first, refuses over-settlement, is idempotent by operator, currency and reference, and is blocked until agreement status is `agreed`. Held entries remain visible but are not outstanding for settlement.

## Pilot operating rules

- Create the operator in Desk before sharing their ref.
- Approve only capabilities the operator can actually execute.
- Keep availability and capacity current; stale availability causes fallback, not buyer delay.
- Associate only agents controlled by that operator.
- Do not promise commission publicly or in share copy.
- Settlement is manual through Desk after completion and agreement.
- Scope access and evidence rules do not change: permitted public
  no-login routes submit under standing authorisation from paid scope
  plus accepted brief, account-required routes stage one clear buyer
  step then Done I submitted, proof lives in the dashboard, email only
  notifies. Operator terms remain draft pending legal review, see
  docs/operator-data-handling-terms.md.
