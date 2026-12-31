# Phone eye preparation instrument

Status: preparation only, created 31 December 2026. No surface has
passed this instrument yet. Internal screenshots, desktop checks,
emulator checks and pushed code do not replace Victor walking the
live site on his own phone. Victor eye overrides every internal
score. This instrument is Gate 3 in
docs/launch-gate-preparation-instruments.md, actions V10 and V11.

Bachs is excluded from this pass. Walk checkout only up to the
payment step and stop. Do not pay, do not enter card details, and
do not treat a checkout session as a purchase. Success and download
surfaces are walked only if an existing entitlement already opens
them; if none does, mark those rows Not walked, no entitlement, and
the gate stays Open for those surfaces until the Bachs keys session
produces a real paid order.

## Before starting, exact setup

1. Use your own phone, the browser you normally use, on mobile
   data or your normal network. Note the phone model and network
   in the proof fields.
2. Close old tabs of the site, then open the live site fresh. A
   stale tab proves nothing about the current build.
3. Note the date and start time. Screenshots taken before this
   walk do not count.
4. Screenshot every surface below as you reach it. Name or note
   each screenshot with its route number, for example route 03
   scholarships. The proof field needs the filename or a clear
   reference Victor can reopen.
5. Mark pass or fail per surface immediately. A surface with any
   defect is fail, with the defect written in the defect log.
   Pass with defects is not a per-surface verdict; it belongs only
   in the overall verdict, with defects named.

## What fail looks like on any surface

- Blank screen, stuck skeleton, or content that never loads.
- Duplicate content, duplicate call to action, or the same block
  repeated.
- Text bleeding outside its card, clipped text, or overlapping
  elements.
- Colored side strips on cards. None, on any surface.
- Category pills not sitting over the white image area, or a black
  panel behind pills.
- A product page that reads as a second landing page instead of a
  product view.
- Counts, prices or claims that disagree between two surfaces.
- Any customer-facing mention of D1, database limits or internal
  infrastructure.
- Buttons, forms or dropdowns that do not respond, or respond with
  a native browser dropdown where a custom one is expected.
- Bottom navigation or app bar covering content, or content
  unreachable by scroll.

## Route script, in order

Walk in this order. For each route: open it, scroll to the bottom,
tap the main action once, screenshot, mark the verdict.

| # | Route or surface | Exact Victor action | Pass looks like | Screenshot proof | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | Landing | Open fresh, scroll full page, tap the main call to action | Hero understood at a glance, no blank or duplicate blocks, call to action lands on the right next surface |  | Open |
| 2 | How it works | Open, scroll full page | Steps clear in order, no repeated landing blocks |  | Open |
| 3 | Executions catalogue | Open, scroll, open one execution | Five executions only, product view not a second landing page, price and floor wording consistent |  | Open |
| 4 | Scholarships | Open, scroll full page | One scholarship image treatment, counts with verified split, no stale count, offers under the scholarship surface |  | Open |
| 5 | Scholarship feasibility | Run it with test facts, submit | Deciding facts asked once, result plain, missing fact named exactly if any, no official URL or full institution name shown prepayment |  | Open |
| 6 | Database offer and checkout start | Start checkout, stop before payment | Email-only start for database, price and currency correct, licence and refund links present, no payment entered |  | Open |
| 7 | Bundle offer | Open bundle preparation choice | Feasibility form only after choosing preparation, floors 10 researched, 10 screened, 10 prepared, submitted minimum 0 stated plainly |  | Open |
| 8 | Login and account creation | Request a code or open create-password, stop before sharing any code | Flow clear, one next step, no password asked by support or chat |  | Open |
| 9 | Dashboard Overview | Sign in with existing account if available, scroll | Overview treatment consistent, counts honest, prepared never reads as submitted, skeleton only while loading |  | Open |
| 10 | Dashboard Pursuit or order view | Open one order if available | Submitted only with receipt, prepared shows next action, owner and age, evidence visible on the order |  | Open |
| 11 | Account and support | Open support, start a case draft, do not send unless testing Gate 1 | Case form clear, thread visible after sending if tested, contact route plain |  | Open |
| 12 | Checkout success page | Only if an existing entitlement opens it, otherwise mark Not walked | Confirmation states the CSV is being emailed, resend path visible |  | Open |
| 13 | Download complete page | Only if an existing entitlement opens it, otherwise mark Not walked | Signed download works or fails plainly with a support path, watermark stated |  | Open |
| 14 | Refund policy surface | Open from checkout or footer link | Draft status honest until approved, no undecided bracket shown to buyers |  | Open |
| 15 | CSV licence surface | Open from checkout or footer link | Personal use and no redistribution plain |  | Open |
| 16 | Data methodology surface | Open, read counts section | Shipped, verified and strict counts labelled separately with dates |  | Open |
| 17 | Contact surface | Open | contact@dropimus.com shown, no unpublished SLA promised |  | Open |
| 18 | Terms and Privacy | Open both, scroll | Seller identity present or honestly absent, no placeholder text shown to buyers |  | Open |

Rows 12 and 13 marked Not walked keep Gate 3 Open for those
surfaces. They close only after a real paid order exists, which
needs the Bachs keys session excluded from this pass.

## Defect log

One row per defect. Severity: blocker means a buyer cannot
complete the surface purpose; major means wrong claim, wrong price
or broken trust signal; minor means visual defect with the purpose
still completable. Blockers and majors fail the overall verdict.

| # | Route | Defect in Victor words | Screenshot proof | Severity | Fixed and re-walked date |
| --- | --- | --- | --- | --- | --- |
| 1 |  |  |  |  |  |

## Proof fields and sign-off

- Phone model: [VICTOR TO COMPLETE]
- Browser and network: [VICTOR TO COMPLETE]
- Date and start time: [VICTOR TO COMPLETE]
- Build or live date observed, if shown: [VICTOR TO COMPLETE, or
  state not shown]
- Surfaces walked, count of 18: [VICTOR TO COMPLETE]
- Surfaces not walked and why: [VICTOR TO COMPLETE]
- Overall verdict, pass, pass with named defects, or fail:
  [VICTOR TO COMPLETE in own words]
- Date of verdict: [VICTOR TO COMPLETE]

Gate 3 passes only when every walked surface is pass, every defect
is fixed and re-walked, rows 12 and 13 are either passed on a real
entitlement or explicitly carried as Open into the Bachs keys
session, and the overall verdict field above is filled by Victor.
Until then Gate 3 is Open and phone eye is not claimed anywhere.
