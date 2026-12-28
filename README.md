# Dropimus

Consumer opportunity operator. Drop your CV or profile, an agent searches and applies daily inside your operating window, and every action lands in a ledger you can inspect.

Cloned from the VantorCo codebase on 28 Dec 2026 and renamed to Dropimus. Consumer operators: job applications, scholarships, grants, visa. Pricing: NGN 5,000 per 7-day operating window, NGN 9,000 for 14 days, NGN 15,000 for 30 days.

Notes before deploy:
- API endpoint still points at vantor.ukovictor8.workers.dev until a Dropimus worker and D1 database are deployed. The x-vantor-desk header name is kept to match that live backend.
- wrangler.toml names worker and database dropimus and frontend origin dropimus.pages.dev. Create those resources, set secrets in Cloudflare, and use `npm run deploy:cloudflare` as the deploy command. Do not enter `npx wrangler deploy:cloudflare`; `deploy:cloudflare` is an npm script, not a Wrangler subcommand.
- Logo mark asset carried over unchanged, brand text is Dropimus. Victor eye needed on logo.
- Contact email bigvik.dev@gmail.com unchanged.
- No DNS change made. dropimus.com still serves the old site until Victor switches it.

Run: npm install, npm test, npm run build.
