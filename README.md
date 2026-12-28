# Dropimus

Consumer opportunity operator. Drop your CV or profile, an agent searches and applies daily inside your operating window, and every action lands in a ledger you can inspect.

Cloned from the VantorCo codebase on 28 Dec 2026 and renamed to Dropimus. Consumer operators: job applications, scholarships, grants, visa. Pricing: NGN 5,000 per 7-day operating window, NGN 9,000 for 14 days, NGN 15,000 for 30 days.

Notes before deploy:
- The API is served by the same Dropimus Worker as the three production hosts. The legacy `x-vantor-desk` header remains for compatibility with existing clients.
- The production hosts are `dropimus.com` for the public landing page, `app.dropimus.com` for the buyer app, and `desk.dropimus.com` for the admin Desk. Create those Worker custom domains, set secrets in Cloudflare, and use `npm run deploy:cloudflare` as the deploy command. Do not enter `npx wrangler deploy:cloudflare`; `deploy:cloudflare` is an npm script, not a Wrangler subcommand.
- Logo mark asset carried over unchanged, brand text is Dropimus. Victor eye needed on logo.
- Contact email contact@dropimus.com.
- Payment and email secrets are Worker secrets, not frontend variables: `BACHS_API_KEY`, `BACHS_WEBHOOK_SECRET`, `ZEPTO_MAIL_TOKEN`, and `ZEPTO_FROM_EMAIL`. Optional `ZEPTO_FROM_NAME` defaults to `Dropimus`; `ZEPTO_API_URL` defaults to `https://cpaas.zoho.com`. Set `BACHS_API_BASE_URL=https://sandbox-api.bachs.io` while testing; production defaults to `https://api.bachs.io`.
- Use Bachs sandbox credentials for staging/testing and configure the Bachs webhook URL as `https://app.dropimus.com/api/webhooks/bachs` (or the Worker custom-domain equivalent). Use Brevo's transactional API with a verified `contact@dropimus.com` sender.
- No DNS change made. dropimus.com still serves the old site until Victor switches it.

Run: npm install, npm test, npm run build.
