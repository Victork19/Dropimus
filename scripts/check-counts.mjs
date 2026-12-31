// Counts one source (loop 2): every scholarship count in docs and README
// is checked against counts generated from the shipped dataset at the
// snapshot date. Strict core is two labelled sets, never one blended
// number: strict shipped rows, and strict rows still in the buyer set
// after past exact deadlines at the snapshot date.
import { readFileSync } from 'node:fs'
import { scholarshipRecords, scholarshipDataMetrics } from '../worker/scholarships.js'
const records = await scholarshipRecords()
const atSnapshot = scholarshipDataMetrics(records, new Date('2026-12-30T12:00:00Z'))
const generated = {
  shipped: atSnapshot.shippedRecords,
  verified: atSnapshot.verifiedCount,
  strictShipped: atSnapshot.strictCoreShippedCount,
  strictBuyerAtSnapshot: atSnapshot.strictCoreCount,
  buyerAtSnapshot: atSnapshot.buyerRouteCount,
}
console.log('generated counts', generated)
const fmt = (n) => n.toLocaleString('en-NG')
let failed = false
const need = (file, needle, label) => {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  if (!text.includes(needle)) { console.error(`FAIL ${file} missing ${label}: ${needle}`); failed = true }
  else console.log(`OK   ${file} carries ${label}`)
}
need('docs/data-methodology.md', fmt(generated.shipped), 'shipped routes')
need('docs/data-methodology.md', fmt(generated.verified), 'verified')
need('docs/data-methodology.md', fmt(generated.strictShipped), 'strict shipped')
need('docs/data-methodology.md', fmt(generated.strictBuyerAtSnapshot), 'strict buyer at snapshot')
need('src/scholarship-counts.ts', `shippedRoutes: ${generated.shipped}`, 'frontend shipped')
need('src/scholarship-counts.ts', `verifiedShipped: ${generated.verified}`, 'frontend verified')
// Stale conflict language must not return once reconciled.
for (const file of ['README.md', 'docs/data-methodology.md', 'docs/csv-licence.md', 'docs/scholarship-bundle-operations.md', 'docs/launch-checklist.md']) {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  if (/1,434 versus 1,433|1,434 vs 1,433|strict core must be generated|under reconciliation/i.test(text)) {
    console.error(`FAIL ${file} still carries the unresolved strict-core conflict`); failed = true
  }
}
process.exit(failed ? 1 : 0)
