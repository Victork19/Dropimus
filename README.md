# Dropimus

Consumer opportunity operator. Drop your CV or profile, an agent searches and applies daily inside your operating window, and every action lands in a ledger you can inspect.

Cloned from the VantorCo codebase on 28 Dec 2026 and renamed to Dropimus. Consumer operators: job applications, scholarships, grants, visa. Pricing: NGN 5,000 per 7-day operating window, NGN 9,000 for 14 days, NGN 15,000 for 30 days.

Notes before deploy:
- The API is served by the same Dropimus Worker as the three production hosts. The legacy `x-vantor-desk` header remains for compatibility with existing clients.
- The production hosts are `dropimus.com` for the public landing page, `app.dropimus.com` for the buyer app, and `desk.dropimus.com` for the admin Desk. Create those Worker custom domains, set secrets in Cloudflare, and use `npm run deploy:cloudflare` as the deploy command. Do not enter `npx wrangler deploy:cloudflare`; `deploy:cloudflare` is an npm script, not a Wrangler subcommand.
- Logo mark asset carried over unchanged, brand text is Dropimus. Victor eye needed on logo.
- Contact email bigvik.dev@gmail.com unchanged.
- No DNS change made. dropimus.com still serves the old site until Victor switches it.

Run: npm install, npm test, npm run build.
