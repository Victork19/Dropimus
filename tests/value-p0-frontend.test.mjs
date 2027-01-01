import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateInputPack } from '../worker/pricing.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const executions = read('src/executions.tsx')
const scholarships = read('src/scholarships.tsx')
const skeleton = read('src/skeleton.tsx')
const main = read('src/main.tsx')
const css = read('src/v105.css')
const catalog = executions.slice(executions.indexOf('function CatalogPage'), executions.indexOf('function DetailPage'))
const detail = executions.slice(executions.indexOf('function DetailPage'), executions.indexOf('function DetailBlock'))
const start = executions.slice(executions.indexOf('function StartPage'), executions.indexOf('function PaymentReturnPage'))
const overview = executions.slice(executions.indexOf('function OverviewValue'), executions.indexOf('function DashboardPage'))

test('simple offers, legal truth in disclosure, submitted floor 0', () => {
  assert.match(catalog, /Choose your execution\./)
  assert.match(catalog, /SimpleBullets/)
  assert.match(catalog, /Tell the agent what you need\. Proof lands in your dashboard\./)
  assert.match(catalog, /Flagship/); assert.doesNotMatch(catalog, /floors first|Queue overloaded|SampleProof|PromiseBand/)
  assert.match(detail, /TermsDisclosure/)
  assert.match(detail, /scope\.display/); assert.doesNotMatch(detail, /'₦14,900'/)
  assert.match(start, /SimpleBullets/)
  assert.match(executions, /Terms, clock and refunds/)
  assert.match(executions, /Caps are ceilings, not quotas/)
  assert.doesNotMatch(executions, /submitted minimum|outreach sent minimum|minimum 0/i)
  assert.match(executions, /records database access ceiling, not researched for you/)
})

test('overview derives floor clock next action owner age, refund is server state only', () => {
  for (const field of ['entry.scopeSnapshot', 'entry.workLedger?.funnel', 'entry.window', 'entry.refund', 'entry.operatorState?.lastActivityAt']) {
    assert.ok(overview.includes(field), field)
  }
  assert.match(overview, /Next action · \{next\.owner\} · \{ageLabel\(next\.since\)\}/)
  assert.match(overview, /owner: 'You'/)
  assert.match(overview, /owner: 'AI agent'/)
  assert.match(overview, /Clock not started/)
  assert.match(overview, /Frozen floors are shown below\. Refund state appears here at window close\./)
  assert.doesNotMatch(overview, /Refund exposure now:|queues it automatically|refundStageWeights/)
  assert.match(overview, /Submitted floor 0, cap/)
  assert.match(overview, /receipt recorded only/)
  assert.match(overview, /Refund queued:/); assert.doesNotMatch(overview, /requested by email/)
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
    budget: '₦800,000 monthly minimum', exclusions: 'Remote only, no gambling',
  })
  assert.equal(job.ok, true, job.error || '')
  assert.equal(job.clean.budget, '₦800,000 monthly minimum')
  assert.equal(job.clean.exclusions, 'Remote only, no gambling')
})

test('public redacted sample proof has copy sections, sample label and no fake traction', () => {
  assert.match(executions, /Sample · redacted/)
  assert.match(executions, /Sample only\. Not a customer pack\./)
  for (const label of ['Why this fits', 'Prepared answer', 'Check before submitting', 'Receipt state']) {
    assert.ok(executions.includes(label), label)
  }
  assert.match(executions, /aria-label=\{`Copy sample \$\{label\}`\}/)
  assert.match(executions, /Prepared is not submitted/)
  assert.match(executions, /Prepared is not submitted/)
  assert.doesNotMatch(catalog, /<SampleProof \/>/)
  assert.doesNotMatch(scholarships, /<SampleProof \/>|Stop guessing|Your routes, ranked/)
  assert.doesNotMatch(executions, /customers submitted|paid windows completed|success rate/i)
})

test('scholarship claim restates exact API metrics with honest dated fallback', () => {
  assert.match(scholarships, /offer\?\.dataMetrics/)
  assert.match(scholarships, /metrics\?\.totalRoutes/)
  assert.match(scholarships, /totalRoutes/)
  assert.match(scholarships, /metrics\.deadline\?\.futureExact/)
  assert.match(scholarships, /metrics\.dependency\?\.accountOrPortal/)
  assert.match(scholarships, /shippedRoutesLabel[^`]*from \$\{inventoryTotalLabel\} inventory, \$\{closedExcludedLabel\} closed-flagged excluded/)
  assert.match(scholarships, /We do not call every record live, strict-classified or verified today/)
  assert.match(scholarships, /10 preparation workflows\. Permitted submissions shown with receipts/); assert.doesNotMatch(scholarships, /minimum 0/i)
  assert.doesNotMatch(scholarships, /Demo records|12 masked demo/)
  assert.match(scholarships, /Pay/)
  assert.match(scholarships, /Email for your CSV/)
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
  assert.match(scholarships, /drp_scholarship_intake/)
  assert.match(scholarships, /drp_scholarship_intake/)
  assert.match(scholarships, /missingDecidingFacts/)
})

test('flagship executions present', () => {
  assert.doesNotMatch(executions, /Flagship first|floors first|Queue overloaded/)
  for (const slug of ['job-application-operator', 'scholarship-operator', 'grant-hunter-operator', 'client-acquisition-operator', 'airdrop-hunting-operator']) {
    assert.ok(executions.includes(slug), slug)
  }
})

test('overview skeleton matches the value strip and v104 preserves tokens without dots', () => {
  assert.match(skeleton, /cmd-overview-value sk-overview-value/)
  assert.match(skeleton, /cmd-overview-value-head/)
  assert.match(skeleton, /cmd-floor-rows/)
  assert.match(skeleton, /sk-floor-bar-shape/)
  assert.ok(main.trimEnd().endsWith("import './v119.css'") && main.indexOf('./v118.css') < main.indexOf('./v119.css'))
  assert.match(css, /Geist/)
  assert.match(css, /#4055E8/)
  assert.match(css, /#D7E64B/)
  assert.match(css, /#090A0D/)
  assert.doesNotMatch(css, /radial-gradient|dotted|dot-pattern/)
})

test('scholarships is a product view with two cards and no side strips', () => {
  assert.match(scholarships, /Scholarship database/)
  assert.match(scholarships, /Database CSV/)
  assert.match(scholarships, /Database \+ Preparation/)
  assert.match(scholarships, /sch-umbrella-image/)
  assert.equal((scholarships.match(/<img /g) || []).length, 1, 'one scholarship umbrella image only')
  assert.doesNotMatch(scholarships, /funding\.svg/)
  assert.match(scholarships, /noValidate/)
  assert.match(scholarships, /Paying/)
  assert.match(scholarships, /Enter a valid email/)
  assert.match(scholarships, /open secure checkout/)
  assert.match(scholarships, /Please retry shortly/)
  assert.doesNotMatch(scholarships, /D1|free tier|emergency_degrade/i)
  assert.doesNotMatch(scholarships, /Stop guessing|Start applying|Your routes, ranked|Demo records/)
  const v112 = read('src/v112.css')
  assert.match(v112, /no colored side strips/i)
  assert.doesNotMatch(v112, /border-(left|right):\s*(?:[3-9]|[0-9]{2,})px/)
})

test('checkout success page confirms honestly with polling and download', () => {
  assert.match(scholarships, /Payment confirmed/)
  assert.match(scholarships, /Waiting for payment confirmation/)
  assert.match(scholarships, /Payment failed or expired/)
  assert.match(scholarships, /Check your inbox and spam folder/)
  assert.match(scholarships, /Download CSV now/)
  assert.match(scholarships, /Upgrade to preparation/)
  assert.match(scholarships, /order-status/)
  const worker = read('worker/scholarships.js')
  assert.match(worker, /payment=success/)
  assert.match(worker, /maskedEmail/)
  assert.match(worker, /csvEmailSent/)
})
