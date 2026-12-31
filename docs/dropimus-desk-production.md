# Dropimus Desk production handoff

The `/desk` and `/invoice/{token}` surfaces are implemented in the Vite app and use the same design language as the existing Dropimus site. The server side is implemented in the same repository: the Worker entrypoint (`worker/index.js`), the executions and scholarship handlers (`worker/executions.js`, `worker/scholarships.js`), the D1 binding in `wrangler.toml`, Desk session authentication, and the Bachs integration (checkout sessions, signed webhooks, reconciliation and refunds) are all in code and covered by the test suite. What remains is live verification, listed below, not implementation.

## GitHub → Cloudflare Workers deployment

The repository now includes `wrangler.toml` and a Worker entrypoint for Cloudflare Workers Builds. In Cloudflare:

1. Push this repository to GitHub with the production branch named `main`.
2. Open **Workers & Pages → Create application → Workers → Connect to Git** and authorize GitHub.
3. Select the repository and set the Worker name to `dropimus`. The name must match `name` in `wrangler.toml`.
4. Set the root directory to `/`, the build command to `npm run build`, and the deploy command to `npm run deploy:cloudflare`. This applies the versioned D1 migrations to the remote `dropimus` database before deploying the Worker.
5. Save and deploy. Future pushes to the connected branch will build and deploy automatically.

The `assets` configuration deploys the Vite `dist` output as Worker Static Assets and enables SPA fallback for direct visits to `/desk` and `/invoice/...`. Cloudflare's current Git integration supports connecting a Worker through **Settings → Builds → Connect** and redeploying on pushes. [Workers Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) and [SPA static assets](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/).

For the public website only, Cloudflare Pages is also valid: use `npm run build` and `dist` in the Pages Git setup. Do not create both a Pages project and a Worker for the same hostname unless you intentionally configure routing between them.

## Implemented, and what still owes live verification

Implemented in code, with tests against SQLite and the real migrations:

1. Worker entrypoint with D1 binding and versioned migrations in `migrations/`, applied in filename order. Runtime schema ensures mirror the newest columns for push-only deploys, guarded by PRAGMA checks so a migration never re-adds a column the runtime already created.
2. Invoice reads and writes, token generation, totals, authentication and payment state are server-side. Public invoice tokens are stored as hashes; the raw token is returned once when a link is issued or rotated.
3. Administrator session flow with password verification, HttpOnly Secure cookie, CSRF protection and rate limiting. Paid checkout paths fail closed when the rate-limit store is unavailable.
4. Bachs integration: checkout sessions routed by key prefix (`sk_sandbox_` to the sandbox host, `sk_live_` to the live host), signed webhook verification, amount and currency checks before any paid transition, server-side reconciliation for lost webhooks, explicit-amount refunds with idempotency references, and scholarship order-token rotation on resume-email and payment so a pre-seeded pending checkout token cannot claim a paid order.
5. Production secrets live in Cloudflare, never in the client bundle: `BACHS_API_KEY`, `BACHS_WEBHOOK_SECRET`, `SESSION_SECRET`, admin credentials and email keys.

Live verification still owed before public paid go-live (see docs/launch-checklist.md for the full gate list):

- Bachs live key and webhook secret pair confirmed or rotated, then one controlled live transaction and refund or void path with exact Victor approval and amount cap. Presence of a secret is reported as `configured-unverified`, never as Bachs having accepted it.
- The deployed Worker, D1 persistence and webhook delivery verified on the production hostnames after a push, including the scholarship CSV email and download on a real phone.
- Victor phone eye on landing, How it works, scholarships, dashboard and the download complete page.

## Current UI behavior

The Desk UI is functional against the Worker API: it creates drafts, issues invoices, calculates totals, rotates public invoice links, filters the register, renders print-ready public invoice pages, and carries the refund queue including database-only scholarship refunds initiated from Desk with an explicit amount and confirmation. A payment is claimed only after a verified Bachs webhook or server-side reconciliation; provider configuration errors are surfaced exactly, never as a false saved success.

## Verification

`npm run build` passes and `npm test` runs the full Worker and source test suite (approval gate, batch sequence and overlap, webhook amount match, buyer and scholarship order tokens, refund accumulation and initiation, MCP tools and presence expiry, login throttle, shaped public invoice, settings, migration chain) against SQLite with the real migrations applied. Those tests prove the code paths; they do not prove the live Bachs account, the deployed D1 database, webhook delivery to the production hostname, or mobile browser rendering. That live verification is still owed and is listed above.

After binding D1 and adding `BACHS_API_KEY`, verify the deployment at `/api/health`. Public callers get only `{ ok, version }` (HTTP 503 when a required binding is missing); the signed-in admin also gets `database: "connected"` and `bachs: "configured-unverified"` with `bachs_environment` (`sandbox` or `live`, routed by the `sk_sandbox_` / `sk_live_` key prefix) and `bachs_verified: false`, which the Desk Settings view shows. Presence of the secret is never reported as Bachs having accepted it. `/api/auth/status` likewise returns only whether admin auth is configured, never the admin email or which secrets are set.
