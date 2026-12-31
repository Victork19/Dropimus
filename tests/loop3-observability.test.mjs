import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { structuredErrorEvent, templatedRoute, logStructuredError } from '../worker/observability.js'
import { applyRouteMeta, routeMetaFor } from '../worker/route-meta.js'
import { extractBuildAssets, compareBuildAssets } from '../scripts/live-parity.mjs'
import { snapshotDecay, decayVerdict } from '../scripts/data-refresh.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('check-live fails on build asset mismatch, passes on parity', () => {
  const local = '<script src="/assets/main-AAA111.js"></script><link href="/assets/main-BBB222.css">'
  const same = '<link href="/assets/main-BBB222.css"><script src="https://dropimus.com/assets/main-AAA111.js?v=1"></script>'
  const stale = '<script src="/assets/main-OLD999.js"></script><link href="/assets/main-BBB222.css">'
  assert.deepEqual(extractBuildAssets(local), ['/assets/main-AAA111.js', '/assets/main-BBB222.css'])
  assert.equal(compareBuildAssets(local, same).ok, true)
  const mismatch = compareBuildAssets(local, stale)
  assert.equal(mismatch.ok, false)
  assert.deepEqual(mismatch.missingLive, ['/assets/main-AAA111.js'])
  assert.deepEqual(mismatch.extraLive, ['/assets/main-OLD999.js'])
  assert.equal(compareBuildAssets('', same).ok, false, 'missing local build never passes')
  assert.match(read('scripts/check-live.mjs'), /build asset parity/)
  assert.match(read('scripts/check-live.mjs'), /asset mismatch/)
})

test('structured errors carry no PII: no message, query, email, token or id', () => {
  const secret = 'buyer@example.com drp_order_1234567890abcdef Bearer abcdefghijklmnop'
  const error = new Error(`insert failed for ${secret}`)
  const event = structuredErrorEvent({
    error, code: 'executions_route_failed', status: 500, method: 'POST',
    pathname: '/api/public/invoices/tok_1234567890abcdefghij?email=buyer@example.com',
    requestId: 'req_0123456789abcdef0123',
  })
  const line = JSON.stringify(event)
  assert.equal(event.event, 'dropimus_error')
  assert.equal(event.route, '/api/public/invoices/:id')
  assert.equal(event.errorName, 'Error')
  for (const leaked of ['buyer@example.com', 'drp_order', 'Bearer', 'tok_1234', 'insert failed', '?email']) {
    assert.ok(!line.includes(leaked), `log line leaked ${leaked}`)
  }
  assert.equal(templatedRoute('/api/executions/offers'), '/api/executions/offers')
  assert.equal(templatedRoute('/executions/job-application-operator'), '/executions/job-application-operator')
  assert.equal(templatedRoute('/api/agents/12345/heartbeat'), '/api/agents/:id/heartbeat')
  assert.equal(templatedRoute('/x/550e8400-e29b-41d4-a716-446655440000'), '/x/:id')
  const lines = []
  logStructuredError({ error, pathname: '/api/health' }, { error: (value) => lines.push(value) })
  assert.equal(JSON.parse(lines[0]).route, '/api/health')
  // The old unstructured catch that logged path plus raw message is gone.
  assert.doesNotMatch(read('worker/executions.js'), /executions route failed", path/)
  assert.match(read('worker/index.js'), /logStructuredError/)
})

test('snapshot decay audit warns past age or decay thresholds', () => {
  const base = { shippedRecords: 15204, verifiedCount: 6004, futureExactDeadlineCount: 4000, strictFutureExactDeadlineCount: 54 }
  const fresh = snapshotDecay({
    snapshot: { label: '2026-12-30', asOfMs: Date.parse('2026-12-30T12:00:00Z') },
    atSnapshot: { ...base, buyerRouteCount: 14000, strictCoreCount: 1434 },
    now: { ...base, buyerRouteCount: 13990, strictCoreCount: 1433, asOfMs: Date.parse('2026-12-31T12:00:00Z') },
  })
  assert.equal(fresh.ageDays, 1)
  assert.equal(fresh.buyerLost, 10)
  assert.equal(decayVerdict(fresh).refreshDue, false)
  const stale = snapshotDecay({
    snapshot: { label: '2026-12-30', asOfMs: Date.parse('2026-12-30T12:00:00Z') },
    atSnapshot: { ...base, buyerRouteCount: 14000, strictCoreCount: 1434 },
    now: { ...base, buyerRouteCount: 13000, strictCoreCount: 1300, asOfMs: Date.parse('2027-02-01T12:00:00Z') },
  })
  const verdict = decayVerdict(stale)
  assert.equal(verdict.refreshDue, true)
  assert.ok(verdict.reasons.some((reason) => reason.includes('snapshot age')))
  assert.ok(verdict.reasons.some((reason) => reason.includes('decay')))
  assert.match(read('docs/data-refresh.md'), /snapshot decay/i)
  assert.match(read('docs/data-refresh.md'), /do not quote snapshot counts as current/)
  assert.match(read('.github/workflows/ci.yml'), /data-refresh\.mjs/)
})

test('OG/meta basics for known public routes, nothing for unknown', () => {
  const shell = read('index.html')
  for (const tag of ['og:site_name', 'og:title', 'og:description', 'og:url', 'og:image', 'twitter:card', 'twitter:title', 'twitter:image']) {
    assert.ok(shell.includes(tag), `index.html missing ${tag}`)
  }
  const scholarships = applyRouteMeta(shell, '/scholarships')
  assert.match(scholarships, /<title>Scholarship Pursuit · Dropimus<\/title>/)
  assert.match(scholarships, /property="og:url" content="https:\/\/dropimus\.com\/scholarships"/)
  assert.equal((scholarships.match(/property="og:title"/g) || []).length, 1, 'no duplicate og:title')
  assert.equal((scholarships.match(/name="twitter:title"/g) || []).length, 1, 'no duplicate twitter:title')
  const execution = applyRouteMeta(shell, '/executions/job-application-operator')
  assert.match(execution, /Job Search &amp; Applications execution · Dropimus/)
  assert.match(execution, /og:url" content="https:\/\/dropimus\.com\/executions\/job-application-operator"/)
  assert.equal(routeMetaFor('/dashboard'), null)
  assert.equal(routeMetaFor('/executions/not-a-real-slug'), null)
  assert.equal(applyRouteMeta(shell, '/dashboard'), shell, 'unknown route shell untouched')
  // New route copy states no price and no snapshot count.
  for (const path of ['/', '/executions', '/scholarships', '/contact']) {
    assert.doesNotMatch(routeMetaFor(path).description, /₦|USD|\d{2,}/, `${path} meta must not carry price or count`)
  }
})
