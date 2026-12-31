# Scholarship bundle operations

Current shipped database, snapshot 30 December 2026: 15,204 non-closed
deduplicated routes, 6,004 verified. Source 16,498 records minus 1,294
closed-flagged. Strict core: GENERATED COUNT RULE, generate from the
shipped dataset by one source before quoting. Audit 31 December 2026
found 1,434 in the shipped claim and 1,433 in one live payload field, so
the strict figure is under reconciliation and the larger number must not
be picked by hand. See docs/data-methodology.md. Never quote 15,278,
6,008, 17,163 or 46,182 as a buyer-facing scholarship claim. Beans
slices 52 and 53 are not in this snapshot.

The database is delivered as a personal watermarked CSV with a signed
download link under docs/csv-licence.md, draft pending Victor and legal.
Any older text below denying CSV export, or presenting only the strict
set as the buyer database, is superseded by this header and must not be
used as buyer copy.

Scope access: permitted public no-login routes submit under standing
authorisation from paid scope plus accepted brief. Account-required
routes stage one clear buyer step, then Done I submitted. Prepared is
not submitted, submitted counts only with a receipt recorded in the same
work slice, submitted minimum 0.

---

Historical strict-set note, superseded by header above: strict records checked 30 December 2026, generated count reconciliation owed.
1,465 records ship in worker data; 31 past exact deadlines are excluded
from the buyer count, search, demo, facets and feasibility, and the
offer API restates live completeness counts on every request
(deadline, level, field, country, funding, dependency) so the claim
equals the data as deadlines pass. At snapshot: 54 future exact
deadlines, 1,380 no exact deadline date, 413 empty level, 1,034 empty
field, 242 both level and field classified, 1,197 account-or-portal
dependent, 27 stating no account, 212 qualifying classified ready.
83 records are held from the
buyer-facing database for recheck (76 official-source-gathered with the
URL check stopped, 3 listing-seen not individually checked, 4
historical-closed-evidence). Held records are never counted, searched,
demoed or sold. The held list and recheck queue process live with the
MVP data files; a record returns only after an official-page recheck
upgrades its verification evidence, then worker data and every count
are regenerated in the same commit.

## Guest account creation

Feasibility first. A feasible guest creates the account with the
existing email-code login: request a code for the feasibility email,
enter it on the scholarships page, and the account is created (or the
existing account is signed in) with a session cookie. No password is
collected for the bundle. Checkout then requires that signed-in
account and the feasibility email must match it.

## Partner codes

Admin creates codes with POST /api/scholarships/partner-codes
(Desk session). Rate is fixed at 4000 bps. Commission on NGN 14,900 is
NGN 5,960, status pending_delivery_refund_window after the paid
webhook, due 28 days after payment, clawed back on refund. Internal
proof codes must be created with test true (kind internal_test),
labelled test in every report, and disabled with
POST /api/scholarships/partner-codes/disable after proof. No partner
outreach is authorised by creating a test code.

## Bachs checkout

Checkout sessions are created against the environment of the
configured Bachs key: sandbox keys use sandbox-api.bachs.io, live keys
use api.bachs.io. The checkout response reports the environment.
Never pay a live session as a test. A sandbox session plus a signed
webhook simulation in tests proves entitlement grant, commission
pending state and refund revoke without spend. If only a live key is
configured, session creation is the furthest safe proof and payment
stays untransacted until Victor approves a real purchase.

## Fulfilment minutes

Every paid bundle order gets one scholarship_fulfilment_minutes row,
written by admin POST /api/scholarships/admin/fulfilment with whole
minutes per stage: intake, matching, recheck, application, essay,
submission, revision, support. Total is recomputed server-side.
Record minutes at the end of each work slice, not from memory at
delivery. Read back with GET /api/scholarships/admin/fulfilment,
optionally with orderId. Review total minutes against NGN 14,900
minus any partner commission before raising capacity above 10.

## Deadline alerts and watermark

Saved routes with an exact deadline in the next 30 days appear as
in-product deadline alerts (GET /api/scholarships/alerts) in the
entitled database view. No email alert is promised. Records without
an exact date show deadline text only, never a countdown. Entitled record views and the delivered CSV carry a personal-use
watermark tied to the buyer. CSV export is the shipped database product
under docs/csv-licence.md, draft pending Victor and legal.

## Execution integration

Full Access + Applications is a Scholarship Pursuit execution scope
(scholarship-full-access-applications), not a separate product.
/scholarships is only the landing and feasibility route into that
execution purchase. Checkout creates a linked outcome_orders
execution order (slug scholarship-operator) carrying the partner
attribution; the paid webhook marks that execution order Successful
and queued, and the entitlement points at it. Database access, saved
routes, deadline alerts and the top-10 matches render on the
execution order in the dashboard Overview and Pursuit views with the
same card treatment as every other pursuit. Decisions and proof use
the existing dashboard batch and evidence system on the same order.

## Value P0 contract (30 Dec 2026)

The sold unit is 10 qualifying preparation workflows over 14 days:
guaranteed minimum 10 researched, 10 screened, 10 prepared. Submitted
cap 10, minimum explicitly 0, because no-account supply is not proven
at qualifying scale. Submission happens only where permitted and counts
only with a receipt; sign-in routes stage one clear buyer step, then Done I submitted.
Refund weights sum to 1: researched 0.1, screened 0.1, prepared 0.8.
Refund = NGN 14,900 x (0.1 x researched shortfall/10 + 0.1 x screened
shortfall/10 + 0.8 x prepared shortfall/10). Terms in
worker/scholarships.js and pricing in worker/pricing.js read the same
SCHOLARSHIP_BUNDLE_CONTRACT, so terms and code cannot drift.

Feasibility hard gates, all before payment: deciding facts required
(level, citizenship, English status, documents status, constraints or
explicit none), empty level or field records fail, exact deadlines must
be at least 7 days away (past deadlines never count), citizenship
restrictions and exclusions fail, unmet English requirements fail,
documents not ready excludes exact deadlines under 30 days, and stated
constraints (fully funded only, no application fee, no portal, online
only) fail non-matching routes. Matches rank by fit score, then
deadline. Prepayment matches and the demo are masked: no official URLs,
no full scholarship or institution names.

Intake continuity: feasibility answers carry into the execution input
pack under the brief keys (study_level, intended_field,
destination_countries, current_qualification, citizenship,
english_test_status, documents_ready_status, constraints_or_none).
Checkout stores input_pack_status complete only when
validateInputPack passes; otherwise it names the exact missing facts
(for example current_qualification when feasibility did not collect it)
instead of reopening answered questions.

## Loop 1 minutes, pause, tranche and QA

Minutes are measured by stage where the fulfilment record supports it:
intake, matching, recheck, application, essay, submission, revision and
support for scholarship preparation. Sprint economics use measured
completed windows only; unknown minutes stay unknown, never estimated.
Pause rules: buyer document, account sign-in, CAPTCHA, signing,
spending, legal and own-words steps pause that item, not public work
that can proceed. Customer delay pauses or delays the clock under the
disclosed policy. Tranche rule: floors are the contract for the whole
window, work is shown in batches as it lands, and a missed floor is
assessed at window end against frozen refund weights. QA: one material
hard error is corrected or replaced; submitted counts only with a
recorded receipt; prepared is not submitted.

