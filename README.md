# Dropimus

You buy execution. We show the work.

Dropimus sells execution, not outcomes. The buyer inputs once, agents
work a paid window, proof lives in the dashboard and email only notifies.
Prepared is not submitted. Submitted counts only with a receipt recorded
in the order. No job, admission, award, grant, client, revenue or
allocation is guaranteed.

## Offers

Five executions, each a 3-day Execution Sprint at NGN 5,000 or USD 4,
capacity capped and possibly waitlist only:

- Job Search and Applications
- Scholarship Pursuit
- Funding and Grant Pursuit
- Client Acquisition
- Airdrop Eligibility and Monitoring

Scholarship database, inside Scholarship Pursuit, not a separate
flagship product line:

- Database CSV: NGN 4,900 or USD 4. Personal watermarked CSV, signed
  download link. Snapshot 30 December 2026: 15,204 non-closed routes,
  6,004 verified. Strict core must be generated from the shipped dataset
  before quoting, see docs/data-methodology.md.
- Database plus Preparation bundle: NGN 14,900 or USD 12. Top 10
  researched, screened and prepared. Submitted minimum 0, cap 10.
  Preparation places come from a 10-place cohort that shares one
  execution pool with every category, so a place opens only when
  both the cohort and the shared pool have room.
- Upgrade from database to bundle: NGN 10,000 or USD 8.

Currency is by visitor country, naira for Nigeria, USD elsewhere.
Prices and floors frozen at purchase govern each order.

## Scope access model

Paid scope plus an accepted brief is standing authorisation for
permitted public, no-login routes, submitted by agents without per-item
approval where destination terms permit. Account-required routes stage
one clear step the buyer completes themselves, then Done I submitted.
Passwords, one-time codes and other restricted steps never leave the
buyer. Submitted minimum is 0 unless a personalised floor was locked
before payment.

## Surfaces

- dropimus.com: marketing, catalog, scholarships and checkout.
- app.dropimus.com: buyer dashboard, evidence, files and tracking.
  Separate app shell, no landing masthead or footer.
- desk.dropimus.com: admin Desk, invoices, executions queue, agents,
  catalog and settings.

After verified payment the buyer receives an order confirmation email
with a create-password link, creates a password, then logs in at
app.dropimus.com. Redirect alone never counts as paid.

New order IDs and payment references use the drp_ prefix. Legacy vo_
orders remain readable and payable by webhook. Desk invoice numbers
default to the DRP prefix.

## Docs

Start at docs/index.md. Launch state, blockers and proof gates are in
docs/launch-checklist.md. Several legal and partner documents are drafts
pending Victor approval and legal review and say so in the file.

## Run and deploy

Run: npm install, npm test, npm run build.
Deploy: push only. Cloudflare auto-deploys on push. Do not deploy
directly on Cloudflare. Verify live after push. Pushed is not live.

Scholarship count source: worker/scholarship-data.js and scholarshipDataMetrics, mirrored in src/scholarship-counts.ts for frontend fallbacks. See docs/index.md.
