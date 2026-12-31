// Deployed parity (loop 2, asset gate loop 3): compare live public
// surfaces with generated repo truth and with the local build. Run
// after push; pushed is not live until this passes. Read-only GETs,
// no auth, no spend. A live shell referencing different hashed assets
// than dist/index.html means the pushed build is not the live build,
// so that is a FAIL, never a warning.
import { readFileSync } from 'node:fs'
import { scholarshipRecords, scholarshipDataMetrics } from '../worker/scholarships.js'
import { compareBuildAssets } from './live-parity.mjs'

const base = (process.env.DROPIMUS_LIVE_BASE || 'https://dropimus.com').replace(/\/$/, '')
const records = await scholarshipRecords()
const generated = scholarshipDataMetrics(records, new Date())
let failed = false
const check = (label, ok, detail) => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${detail}`); if (!ok) failed = true }

const health = await fetch(`${base}/api/health`).then((r) => r.json()).catch(() => null)
check('health', Boolean(health?.ok), JSON.stringify(health))

const offer = await fetch(`${base}/api/scholarships/offer`).then((r) => r.json()).catch(() => null)
const metrics = offer?.dataMetrics || offer?.metrics || {}
check('shipped routes parity', Number(metrics.shippedRecords) === generated.shippedRecords,
  `live ${metrics.shippedRecords} generated ${generated.shippedRecords}`)
check('verified parity', Number(metrics.verifiedCount) === generated.verifiedCount,
  `live ${metrics.verifiedCount} generated ${generated.verifiedCount}`)
check('strict shipped parity', Number(metrics.strictCoreShippedCount) === generated.strictCoreShippedCount,
  `live ${metrics.strictCoreShippedCount} generated ${generated.strictCoreShippedCount}`)

const home = await fetch(`${base}/`).then((r) => r.text()).catch(() => '')
check('landing shell', home.includes('Dropimus'), `${home.length} bytes`)
check('landing og basics',
  home.includes('property="og:title"') && home.includes('property="og:image"')
    && home.includes('property="og:url"') && home.includes('name="twitter:card"'),
  'og:title, og:image, og:url and twitter:card present')

let localShell = ''
try {
  localShell = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')
} catch {
  check('build asset parity', false, 'dist/index.html missing, run npm run build before check-live')
}
if (localShell) {
  const assets = compareBuildAssets(localShell, home)
  check('build asset parity', assets.ok,
    assets.ok
      ? `live and local shells reference ${assets.local.join(', ')}`
      : `asset mismatch, local only [${assets.missingLive.join(', ') || 'none'}], `
        + `live only [${assets.extraLive.join(', ') || 'none'}]; pushed build is not live or dist is stale`)
  for (const asset of assets.live) {
    const status = await fetch(`${base}${asset}`, { method: 'HEAD' })
      .then((r) => r.status).catch(() => 0)
    check(`live asset ${asset}`, status === 200, `HEAD ${status}`)
  }
}

process.exit(failed ? 1 : 0)
