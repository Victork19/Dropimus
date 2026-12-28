# Dropimus

Consumer opportunity operator. Choose one of six outcomes, hire an
operator for a 7-day window, approve anything sent in your name, and
inspect activity, evidence and files in your dashboard.

Surfaces:

- `dropimus.com` marketing and checkout. Payment return only at
  `/outcomes/status` for Bachs success/cancel and unpaid retry.
- `app.dropimus.com` buyer dashboard app: create password, login,
  approvals, evidence, files and tracking. Separate app shell, no
  landing masthead or footer.
- `desk.dropimus.com` admin Desk: invoices, outcomes queue, agents,
  catalog and settings.

After payment is verified, the buyer receives an order confirmation
email with a create-password link, creates a password, then logs in at
app.dropimus.com. Email only notifies; proof lives in the dashboard.

New order IDs and payment references use the `drp_` prefix. Legacy
`vo_` orders and references remain readable and payable by webhook.
Desk invoice numbers default to the `DRP` prefix; a saved custom
prefix in Desk settings is preserved.

Run: `npm install`, `npm test`, `npm run build`.
Deploy: `npm run deploy:cloudflare` applies D1 migrations before the
Worker deploy. Do not deploy the Worker ahead of migration 0017 and
then apply it later; the Worker also adds the confirmation-email
columns defensively, which would make a later plain ALTER fail.
