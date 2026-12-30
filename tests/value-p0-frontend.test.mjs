import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateInputPack } from '../worker/pricing.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const executions = read('src/executions.tsx')
const scholarships = read('src/scholarships.tsx')
const skeleton = read('src/skeleton.tsx')
const main = read('src/main.tsx')
const css = read('src/v104.css')
const catalog = executions.slice(executions.indexOf('function CatalogPage'), executions.indexOf('function DetailPage'))
const detail = executions.slice(executions.indexOf('function DetailPage'), executions.indexOf('function DetailBlock'))
const start = executions.slice(executions.indexOf('function StartPage'), executions.indexOf('function PaymentReturnPage'))
const overview = executions.slice(executions.indexOf('function OverviewValue'), executions.indexOf('function DashboardPage'))

test('floors first, caps ceilings, submitted floor 0 on catalog detail and checkout', () => {
  assert.ok(catalog.indexOf('Guaranteed floors first: {floorLine(scope.floors)}') < catalog.indexOf('capLine(scope.caps)'), 'catalog floors before caps')
  assert.match(catalog, /Caps are ceilings, not quotas/)
  assert.match(catalog, /Submitted minimum is 0 in every scope/)
  assert.ok(detail.indexOf('<ScopeFloorCap scope={scope} />') < detail.indexOf('{scope.deliverable}'), 'detail floors before deliverable prose')
  assert.ok(start.indexOf('<ScopeFloorCap scope={scope} />') < start.indexOf('{scope.deliverable}'), 'checkout floors before deliverable prose')
  assert.match(executions, /records database access ceiling, not researched for you/)
  assert.match(start, /Guaranteed floors first<\/dt>/)
  assert.match(start, /Caps, ceilings only/)
})

test('overview derives floor clock next action owner age and refund exposure client-side', () => {
  for (const field of ['entry.scopeSnapshot', 'entry.workLedger?.funnel', 'entry.window', 'entry.payment?.amountMinor', 'entry.operatorState?.lastActivityAt']) {
    assert.ok(overview.includes(field), field)
  }
  assert.match(overview, /Next action · \{next\.owner\} · \{ageLabel\(next\.since\)\}/)
  assert.match(overview, /owner: 'You'/)
  assert.match(overview, /owner: 'AI agent'/)
  assert.match(overview, /Clock not started/)
  assert.match(overview, /exposure if the window ended now/)
  assert.match(overview, /Submitted floor 0, cap/)
  assert.match(overview, /receipt recorded only/)
  assert.match(overview, /refundStageWeights/)
  assert.match(overview, /prepared: 0\.5/)
  assert.match(overview, /Refund payout is requested by email/)
  assert.match(executions, /<OverviewValue entry=\{entry\} submittedCount=\{evidenceTruth\.byOrder\[entry\.id\]\?\.submittedCount \|\| 0\}/, 'submitted reads Evidence count')
  assert.doesNotMatch(executions, /cmd-overview-explain/, 'no duplicate explain block beside next action')
})

test('brief deciding facts are required in UI and persist through validation', () => {
  for (const key of ['budget', 'exclusions', 'citizenship', 'english_test_status', 'documents_ready_status', 'constraints_or_none', 'registration_status', 'funding_amount', 'channel']) {
    assert.match(executions, new RegExp(`key: '${key}'`), key)
  }
  assert.match(executions, /What salary floor must we respect\?/)
  assert.match(executions, /Work authorisation and deal-breakers\?/)
  assert.match(executions, /Grade, GPA or degree class\?/)
  assert.match(executions, /Registration status\?/)
  assert.match(executions, /Authorised channel and sending identity\?/)
  assert.match(executions, /Spend limit for tasks\?/)
  const scholarship = validateInputPack('scholarship-operator', {
    study_level: 'Masters degree', intended_field: 'Engineering', destination_countries: 'Canada',
    current_qualification: 'BSc Engineering, Second Class Upper', citizenship: 'Nigeria',
    english_test_status: 'IELTS 6.5', documents_ready_status: 'ready', constraints_or_none: 'none',
    notes: 'Second Class Upper, 3.77 CGPA', budget: 'Full funding only',
  })
  assert.equal(scholarship.ok, true, scholarship.error || '')
  assert.equal(scholarship.clean.citizenship, 'Nigeria')
  assert.equal(scholarship.clean.budget, 'Full funding only')
  const job = validateInputPack('job-application-operator', {
    target_role: 'Remote support', target_location: 'Remote worldwide',
    experience_context: 'Three years customer support with live chat proof',
    budget: 'NGN 800,000 monthly minimum', exclusions: 'Remote only, no gambling',
  })
  assert.equal(job.ok, true, job.error || '')
  assert.equal(job.clean.budget, 'NGN 800,000 monthly minimum')
  assert.equal(job.clean.exclusions, 'Remote only, no gambling')
})

test('public redacted sample proof has copy sections, sample label and no fake traction', () => {
  assert.match(executions, /Sample proof · redacted/)
  assert.match(executions, /not a customer pack, not traction, and no completed paid window is claimed/)
  for (const label of ['Why this fits', 'Prepared answer', 'Check before submitting', 'Receipt state']) {
    assert.ok(executions.includes(label), label)
  }
  assert.match(executions, /aria-label=\{`Copy sample \$\{label\}`\}/)
  assert.match(executions, /Prepared is not submitted/)
  assert.match(executions, /customer submitted, never as agent proof/)
  assert.match(catalog, /<SampleProof \/>/)
  assert.match(scholarships, /<SampleProof \/>/)
  assert.doesNotMatch(executions, /customers submitted|paid windows completed|success rate/i)
})

test('scholarship claim restates exact API metrics with honest dated fallback', () => {
  assert.match(scholarships, /offer\?\.dataMetrics/)
  assert.match(scholarships, /metrics\?\.buyerRecordCount/)
  assert.match(scholarships, /pastExactDeadlinesExcluded/)
  assert.match(scholarships, /metrics\.deadline\?\.futureExact/)
  assert.match(scholarships, /metrics\.dependency\?\.accountOrPortal/)
  assert.match(scholarships, /1,434 in the 30 Dec 2026 audit count \(1,465 shipped minus 31 past exact deadlines\)/)
  assert.match(scholarships, /We do not call every record live, strict-classified or verified today/)
  assert.match(scholarships, /minimum 10 preparation workflows, submitted minimum 0/)
  assert.match(scholarships, /masked 12-record sample, no official URLs before payment/)
  assert.match(scholarships, /Official page after payment/)
  assert.doesNotMatch(scholarships, /Search 1,465 live, strict-classified, verified/)
})

test('bundle intake continuity fields carry deciding facts into the paid brief', () => {
  for (const field of ['currentQualification', 'grade', 'budget', 'deadlineWindow', 'documentsMissing', 'ownWordsReady', 'intakeContinuity']) {
    assert.ok(scholarships.includes(field), field)
  }
  assert.match(scholarships, /name="citizenship" required/)
  assert.match(scholarships, /name="englishTest" required/)
  assert.match(scholarships, /name="constraints" required/)
  assert.match(scholarships, /carry into your Scholarship Pursuit brief after payment/)
  assert.match(scholarships, /drp_scholarship_intake/)
  assert.match(scholarships, /missingDecidingFacts/)
})

test('flagship hierarchy keeps all five executions', () => {
  assert.match(executions, /const FLAGSHIP_SLUG = 'scholarship-operator'/)
  assert.match(executions, /Flagship first · Five categories kept/)
  assert.match(executions, /is-flagship/)
  for (const slug of ['job-application-operator', 'scholarship-operator', 'grant-hunter-operator', 'client-acquisition-operator', 'airdrop-hunting-operator']) {
    assert.ok(executions.includes(slug), slug)
  }
  assert.match(css, /\.catalog-operator\.is-flagship\{border-left:6px solid #D7E64B/)
})

test('overview skeleton matches the value strip and v104 preserves tokens without dots', () => {
  assert.match(skeleton, /cmd-overview-value sk-overview-value/)
  assert.match(skeleton, /cmd-overview-value-head/)
  assert.match(skeleton, /cmd-floor-rows/)
  assert.match(skeleton, /sk-floor-bar-shape/)
  assert.ok(main.trimEnd().endsWith("import './v104.css'"))
  assert.match(css, /Geist/)
  assert.match(css, /#4055E8/)
  assert.match(css, /#D7E64B/)
  assert.match(css, /#090A0D/)
  assert.doesNotMatch(css, /radial-gradient|dotted|dot-pattern/)
})
