# Dropimus Executions marketplace

Scope access consistency note, 31 December 2026: two flagship 3-day sprints, Scholarship Pursuit non-flagship database + bundle, Grant non-flagship paused. Standalone scholarship sprint removed 1 January 2027 for new purchases and renewals; existing paid orders protected.
Older longer-window, extra-outcome or per-batch-approval copy is stale.
See docs/fulfilment-runbook.md for the scope access model.

Marketing and checkout live on dropimus.com. The buyer dashboard is a
separate app shell at app.dropimus.com (create password, login,
approvals, evidence, files, tracking) with no landing masthead or
footer. Desk is separate at desk.dropimus.com. Flagship portfolio 1 Jan 2027: Job Search Sprint and Client Acquisition Sprint. Scholarship Pursuit is non-flagship database + bundle; standalone sprint removed for new purchases and renewals, existing paid orders protected. Grant is non-flagship paused for new purchases; paid Airdrop killed. Visa is archived inactive and not purchasable; existing Visa orders are preserved.
Scholarship is personal education funding with profile and documents
supplied once for multiple eligible applications. Grant is project,
business or nonprofit funding, not personal study funding. Slugs, order
IDs and prices remain stable. Nigeria sees naira prices;
other countries see the USD anchor.

## Direct checkout, not invoice

Marketplace buyers never get a desk invoice. Flow:

1. Buyer picks an outcome, submits intake at `/api/outcomes/checkout`.
2. Order is stored in D1 `outcome_orders` as `awaiting_payment`.
3. A Bachs checkout session is created for the full 3-day sprint window,
   reusing the desk Bachs contract and `BACHS_API_KEY`. New order IDs
   and references use `drp_`; legacy `vo_` orders remain payable.
4. Buyer pays on Bachs. The existing verified webhook
   `POST /api/webhooks/bachs` calls `outcomesPaymentEvent`, which matches
   amount and currency, then marks `payment_status` Successful and status
   `queued`. Redirect alone never counts as paid.
5. Unpaid buyers resume from the payment return page:
   `POST /api/outcomes/checkout/resume`.
6. After payment is verified, the order confirmation email is sent to
   the buyer email with a create-password link. The buyer creates a
   password, then logs in at app.dropimus.com. Work starts only after
   verified payment. Scope access: permitted public no-login routes
   submit under standing authorisation from paid scope plus accepted
   brief, account-required routes stage one clear buyer step then Done
   I submitted, restricted steps stay with the buyer. Email only
   notifies; proof lives in the dashboard.

## Routes

- `GET /api/outcomes/health` public ok check; database, checkout, AI agent and MCP detail only with AI agent auth or an admin session.
- `GET /api/outcomes/locale` country currency pricing.
- `GET /api/outcomes/offers` offers with localised prices.
- `POST /api/outcomes/checkout` intake plus deposit checkout.
- `POST /api/outcomes/checkout/resume` new checkout for an unpaid order.
- `GET /api/outcomes/status?id=&token=` buyer dashboard data.
- `POST /api/outcomes/approve` buyer approve or reject.
- `GET /api/outcomes/operator/queue` AI agent queue, per-agent credential.
- `POST /api/outcomes/operator/update` AI agent update, per-agent credential.
- `GET /api/outcomes/catalog` and `POST /api/outcomes/catalog` authenticated catalog management for adding products and changing prices.
- `POST /mcp` AI agent MCP, per-agent credential Bearer or .

Scope access model, buyer-facing: paid scope plus accepted brief is
standing authorisation for permitted public no-login submission, so no
per-item batch approval is promised for those routes. Account-required
items stage one clear buyer step, then Done I submitted. Genuine personal
confirmations are structured asks inside Dropimus. Prepared is not
submitted, submitted counts only with a receipt recorded in the same
work slice, submitted minimum 0 unless a personalised floor was locked
before payment. Implementation must match this model and the live Terms;
any code path still requiring per-batch approval for permitted public
routes is a consistency defect to verify, not copy to repeat. AI agent
updates cannot set buyer decisions or payment states.

## Unified Control Room

Desk and Executions share one authenticated workspace at `/desk`. The sidebar
contains invoices, the Executions queue, connected MCP agents, and settings.
MCP agents heartbeat on every authenticated MCP call and appear in the
Agents check and work every 8 minutes. Agents view presence is connected
within 12 minutes (8-minute cadence plus grace), idle to 45, then offline,
computed on read so stale agents expire, current order and batch,
and batches/proofs counters. The registry is stored in D1 by
`migrations/0006_control_room_agents.sql`, extended with presence columns,
batch history and login throttling by
`migrations/0008_agent_presence_batches_login_throttle.sql`. The Worker
lazy-creates the batch table and heartbeats into the older agent columns
until 0008 runs, so deploying the Worker before the migration degrades
presence detail instead of breaking work. Agents should pass the same `agent_id` on every call
for a durable named presence.

## MCP tools

`list_outcomes`, `queue_list`, `queue_get`, `claim_next`, `claim_order`,
`release_order`, `prepare_batch`, `upload_proof`, `set_status`,
`agent_heartbeat`, `agents_list` (11 tools). Connect the AI agent agent from Desk, Agents, Copy connection pack. That
copies the endpoint, config JSON and a working prompt in one pack. The agent
heartbeats first on an 8-minute recurring schedule, then appears in the Desk, which refreshes every 15 seconds. MCP runs the queue, batch
preparation and proof. It never creates invoices or checkout sessions.

Multi-agent claiming (`migrations/0009_outcome_order_claiming.sql`):
`claim_next` atomically claims the oldest unclaimed paid order with work
to do, `claim_order` claims a specific order (409 naming the holder when
another agent has it, idempotent for the holder), and `release_order`
returns it to the pool. While an order is claimed, only the claiming
agent may `prepare_batch` or `upload_proof` for it, so agents must pass
the same stable `agent_id` on every call. Queue entries expose
`assignment` / `assignedAgentId` / `assignedAgentName` / `claimedAt`, and
`agents_list` shows each agent's claimed order ids beside its presence.
Deploying the Worker before 0009 is safe: claiming answers a clear 503
and queue, prepare and proof keep working unclaimed.

## Secrets

- per-agent credential: set in the existing desk Worker production secrets (the
  workers.dev Worker that already holds the Bachs secrets), not on Pages.
  Until set, AI agent dashboard and MCP honestly return not-configured.
- `BACHS_API_KEY`, `BACHS_WEBHOOK_SECRET`: already set on that desk Worker
  and reused as-is. Bachs keys are environment-bound and routed by prefix
  in `worker/bachs.js`: `sk_sandbox_...` keys call
  `sandbox-api.bachs.io`, `sk_live_...` keys call `api.bachs.io`, for both
  execution checkout and Desk invoice checkout. A sandbox key sent to the
  live host returns HTTP 401 even though the secret is present. Health
  therefore reports `configured-unverified` plus the recognised
  environment, never valid or ready, until Bachs accepts a checkout. An
  unrecognised key prefix fails before any provider call. If
  `BACHS_API_KEY` is missing, intake is still stored and checkout reports
  not-configured instead of faking payment.
- `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`: required Worker secrets for
  transactional email through Brevo (free plan, 300 emails per day).
  `BREVO_SENDER_EMAIL` must be a verified Brevo sender. Optional:
  `BREVO_SENDER_NAME` (defaults to Dropimus). Email only notifies;
  proof, evidence and files stay in the buyer dashboard.

## Deploy

Push to `main`. Cloudflare Workers Builds runs `npm run build` then
`npm run deploy:cloudflare`, which applies D1 migrations (including
`0005_outcomes.sql`) before `wrangler deploy`. Desk, invoices, admin auth
and existing Bachs invoice checkout are preserved; only an Executions nav
link, executions route dispatch and the webhook payment-event hook were added.

Verify after deploy: `/outcomes/` renders on Pages, and on the desk Worker
host `<VITE_API_BASE_URL>/api/outcomes/health` shows database connected and
checkout bachs-direct, `<VITE_API_BASE_URL>/api/outcomes/locale` shows naira
pricing from Nigeria, MCP `tools/list` answers with the per-agent credential.
A 200 HTML response from dropimus.pages.dev/api/... is the Pages SPA
fallback, not the API. Do not report that as API proof.
