# Scholarship bundle operations

Published database: 1,465 clean records. 83 records are held from the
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
an exact date show deadline text only, never a countdown. Entitled
record views carry a personal-use watermark tied to the account
email. There is no raw export.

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
