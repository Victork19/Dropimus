import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BUNDLE, assessFeasibility, bundleIntakePack, bundleTerms, buyerRecords,
  decidingFactsMissing, handleScholarships, maskedRecord, scholarshipDataMetrics,
  scholarshipRecords,
} from '../worker/scholarships.js'
import {
  SCHOLARSHIP_BUNDLE_CONTRACT, scopeFor, scopeSnapshot, sprintRefund, validateInputPack,
} from '../worker/pricing.js'

const NOW = new Date('2026-12-30T21:30:00Z')
const completeProfile = {
  level: 'masters', field: 'engineering_technology', countries: [],
  citizenship: 'Nigeria', currentQualification: 'BSc Engineering', englishTest: 'IELTS 6.5', documentsReady: true,
  constraints: 'none', currentQualification: 'BSc Engineering, Second Class Upper',
}
const record = (overrides = {}) => ({
  id: 'sch_test', title: 'Secret Named Scholarship', institution: 'Secret University',
  country: 'United Kingdom', levels: ['masters'], fields: ['engineering_technology'],
  deadlineRaw: '2027-03-01', deadlineDate: '2027-03-01',
  applicationState: 'future_deadline_or_window_stated', funding: 'full',
  coverage: ['tuition', 'stipend_living'], eligibility: 'International applicants incl Nigerian citizens',
  dependencyType: 'account_or_portal', accountRequired: true,
  officialUrl: 'https://secret.example/apply', lastChecked: '2026-12-30',
  qualityFlags: [], verificationStrength: 'official', completenessScore: 0.9,
  ...overrides,
})
const many = (n, overrides = {}) => Array.from({ length: n }, (_, i) => record({ id: `sch_${i}`, ...overrides }))

test('data claim equals data: past exact deadlines leave the buyer count, metrics restate completeness', async () => {
  const records = await scholarshipRecords()
  const metrics = scholarshipDataMetrics(records, NOW)
  assert.equal(metrics.shippedRecords, 15204)
  assert.equal(metrics.strictPastExactDeadlinesExcluded, 31)
  assert.equal(metrics.buyerRecordCount, undefined, 'ambiguous buyerRecordCount is gone')
  assert.equal(metrics.strictCoreCount, 1434)
  assert.equal(metrics.strictCoreBuyerCount, 1434)
  assert.equal(metrics.strictCoreShippedCount, 1465)
  assert.equal(metrics.buyerRouteCount, buyerRecords(records, NOW).length)
  assert.equal(metrics.pastExactDeadlinesExcluded, metrics.shippedRecords - metrics.buyerRouteCount)
  assert.equal(buyerRecords(records, NOW).filter((r) => r.strictCore).length, 1434)
  assert.equal(BUNDLE.recordCount, 15204)
  assert.equal(metrics.strictDeadline.futureExact, 54)
  assert.equal(metrics.strictFutureExactDeadlineCount, 54)
  assert.ok(metrics.futureExactDeadlineCount > 54, 'all-route future deadlines are a separate named count')
  assert.equal(metrics.deadline.noExactDate, 1380)
  assert.equal(metrics.level.empty, 413)
  assert.equal(metrics.field.empty, 1034)
  assert.equal(metrics.bothLevelAndFieldClassified, 242)
  assert.equal(metrics.country.present + metrics.country.empty, 1434)
  assert.equal(metrics.funding.present + metrics.funding.empty, 1434)
  assert.equal(metrics.dependency.accountOrPortal, 1197)
  assert.equal(metrics.dependency.noAccountStated, 27)
  assert.equal(metrics.qualifyingClassifiedReady, 212)
  const terms = bundleTerms(metrics)
  assert.match(terms.headline, /15,204/)
  assert.doesNotMatch(terms.headline + terms.dataClaim, /strict-classified|live, strict/)
  assert.match(terms.dataClaim, /1,294 closed-flagged excluded/)
})

test('offer API restates live metrics and buyer count; demo is masked prepayment', async () => {
  const offer = await (await handleScholarships(
    new Request('https://dropimus.com/api/scholarships/offer'), {},
    new URL('https://dropimus.com/api/scholarships/offer'), {},
  )).json()
  assert.equal(offer.bundle.recordCount, offer.database.recordCount)
  assert.equal(offer.database.recordCount, 15204)
  assert.equal(offer.bundle.recordCount, 15204)
  assert.ok(offer.dataMetrics.deadline && offer.dataMetrics.field && offer.dataMetrics.level
    && offer.dataMetrics.country && offer.dataMetrics.funding && offer.dataMetrics.dependency)
  const demo = await (await handleScholarships(
    new Request('https://dropimus.com/api/scholarships/demo'), {},
    new URL('https://dropimus.com/api/scholarships/demo'), {},
  )).json()
  assert.equal(demo.masked, true)
  assert.ok(demo.records.length > 0)
  assert.ok(demo.records.every((r) => r.masked && !('officialUrl' in r) && !/https?:\/\//.test(JSON.stringify(r))))
  const forbidden = /plannedPriceMinor|partnerRateBps|commissionRateBps|commissionMinor|rate_bps|refundStageWeights|shippedRecordCount/
  assert.doesNotMatch(JSON.stringify(offer), forbidden)
  const me = await (await handleScholarships(
    new Request('https://dropimus.com/api/scholarships/me'), {},
    new URL('https://dropimus.com/api/scholarships/me'), {},
  )).json()
  assert.doesNotMatch(JSON.stringify(me), forbidden)
  const stmt = (sql) => ({ bind: () => stmt(sql), run: async () => ({}),
    all: async () => ({ results: [{ name: 'kind' }, { name: 'execution_order_id' }, { name: 'top_match_ids_json' }] }),
    first: async () => sql.includes('rate_limits') ? { count: 1 }
      : sql.includes('scholarship_partner_codes')
      ? { code: 'PARTNER1', rate_bps: 4000 }
      : sql.includes('COUNT(*)') ? { count: 0 } : null })
  const env = { DB: { prepare: stmt, batch: async () => [] } }
  const feasibility = await (await handleScholarships(
    new Request('https://dropimus.com/api/scholarships/feasibility', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Buyer', email: 'buyer@example.com', partnerCode: 'PARTNER1', ...completeProfile }),
    }), env, new URL('https://dropimus.com/api/scholarships/feasibility'), {},
  )).json()
  assert.deepEqual(feasibility.partner, { code: 'PARTNER1', recognised: true })
  assert.doesNotMatch(JSON.stringify(feasibility), forbidden)
})

test('feasibility hard gates: deciding facts, empty level/field, deadline, citizenship, English, documents, constraints', () => {
  assert.deepEqual(decidingFactsMissing({ level: 'masters' }), ['currentQualification', 'citizenship', 'englishTest', 'documentsReady', 'constraints'])
  assert.equal(assessFeasibility(many(12), { level: 'masters' }, NOW).feasible, false)
  assert.equal(assessFeasibility(many(12), completeProfile, NOW).feasible, true)
  // Empty level or field never passes, even for any-field profiles.
  assert.equal(assessFeasibility(many(12, { fields: [] }), { ...completeProfile, field: '' }, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(many(12, { levels: [] }), completeProfile, NOW).applicationReadyCount, 0)
  // Deadline under 7 days and past deadlines fail.
  assert.equal(assessFeasibility(many(12, { deadlineDate: '2027-01-03', deadlineRaw: '2027-01-03' }), completeProfile, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(many(12, { deadlineDate: '2026-12-01', deadlineRaw: '2026-12-01' }), completeProfile, NOW).applicationReadyCount, 0)
  // Citizenship restriction and exclusion bite.
  assert.equal(assessFeasibility(many(12, { eligibility: 'Ghanaian citizens only' }), completeProfile, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(many(12, { eligibility: 'International, excluding Nigerian citizens' }), completeProfile, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(many(12, { eligibility: 'Nigerian citizens only' }), completeProfile, NOW).applicationReadyCount, 12)
  // English requirement unmet fails; medium of instruction satisfies.
  const english = many(12, { eligibility: 'International. IELTS proof of English required.' })
  assert.equal(assessFeasibility(english, { ...completeProfile, englishTest: 'none yet' }, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(english, { ...completeProfile, englishTest: 'English medium of instruction' }, NOW).applicationReadyCount, 12)
  // Documents not ready excludes exact deadlines under 30 days.
  const soon = many(12, { deadlineDate: '2027-01-20', deadlineRaw: '2027-01-20' })
  assert.equal(assessFeasibility(soon, { ...completeProfile, documentsReady: false }, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(soon, completeProfile, NOW).applicationReadyCount, 12)
  // Constraints bite: fully funded only, no account, no application fee.
  assert.equal(assessFeasibility(many(12, { coverage: ['tuition'] }), { ...completeProfile, constraints: 'fully funded only' }, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(many(12), { ...completeProfile, constraints: 'no portal, public form only' }, NOW).applicationReadyCount, 0)
  assert.equal(assessFeasibility(many(12, { eligibility: 'International. Application fee of $50 required.' }),
    { ...completeProfile, constraints: 'cannot pay application fee' }, NOW).applicationReadyCount, 0)
})

test('fit ranking orders by fit before deadline; prepayment matches are masked', () => {
  const weakSoon = record({ id: 'weak', deadlineDate: '2027-01-10', deadlineRaw: '2027-01-10', coverage: [], completenessScore: 0.7, eligibility: 'Applicants' })
  const strongLater = record({ id: 'strong', deadlineDate: '2027-06-01', deadlineRaw: '2027-06-01', completenessScore: 1 })
  const filler = many(10, { coverage: [], completenessScore: 0.7, eligibility: 'Applicants' })
  const result = assessFeasibility([weakSoon, strongLater, ...filler], completeProfile, NOW)
  assert.equal(result.topMatches[0].id, 'strong')
  assert.ok(result.topMatches[0].fitScore > result.topMatches.at(-1).fitScore)
  for (const match of result.topMatches) {
    assert.equal(match.masked, true)
    assert.ok(!('officialUrl' in match))
    assert.doesNotMatch(JSON.stringify(match), /Secret Named Scholarship|Secret University|secret\.example/)
  }
  assert.doesNotMatch(JSON.stringify(maskedRecord(record())), /Secret|https?:\/\//)
})

test('generic masters no longer returns hundreds of ready routes on real data', async () => {
  const records = await scholarshipRecords()
  const generic = assessFeasibility(records, { level: 'masters' }, NOW)
  assert.equal(generic.feasible, false)
  assert.equal(generic.applicationReadyCount, 0)
  const complete = assessFeasibility(records, completeProfile, NOW)
  assert.equal(complete.feasible, true)
  assert.equal(complete.applicationReadyCount, 46)
  assert.ok(complete.topMatches.every((m) => m.masked && !('officialUrl' in m)))
})

test('bundle prepared floor 10 with refund weight, submitted floor 0, preparation workflows in terms and code', () => {
  const scope = scopeFor('scholarship-operator', 'scholarship-full-access-applications')
  assert.deepEqual(scope.floors, { researched: 10, screened: 10, prepared: 10, submitted: 0 })
  assert.equal(scope.recordCount, 15204)
  assert.match(scope.name, /Preparation Workflows/)
  assert.match(scope.deliverable, /10 qualifying preparation workflows/)
  assert.match(scope.deliverable, /permitted submissions with receipts/i); assert.doesNotMatch(scope.deliverable, /minimum 0/i)
  const snapshot = scopeSnapshot('scholarship-operator', 'scholarship-full-access-applications')
  assert.deepEqual(snapshot.floors, scope.floors)
  assert.deepEqual(snapshot.refundStageWeights, { researched: 0.1, screened: 0.1, prepared: 0.8 })
  assert.equal(snapshot.refundPolicy, SCHOLARSHIP_BUNDLE_CONTRACT.refundPolicy)
  // Prepared zero with researched/screened met refunds 80% of NGN 14,900.
  const refund = sprintRefund({ priceMinor: 1490000, floors: scope.floors, delivered: { researched: 10, screened: 10, prepared: 0, submitted: 0 }, stageWeights: snapshot.refundStageWeights })
  assert.equal(refund.refundMinor, 1192000)
  assert.equal(sprintRefund({ priceMinor: 1490000, floors: scope.floors, delivered: { researched: 10, screened: 10, prepared: 10, submitted: 0 }, stageWeights: snapshot.refundStageWeights }).refundMinor, 0)
  const terms = bundleTerms()
  assert.ok(terms.applications.includes(SCHOLARSHIP_BUNDLE_CONTRACT.applicationsTerm))
  assert.ok(terms.refund.includes(SCHOLARSHIP_BUNDLE_CONTRACT.refundPolicy))
  assert.ok(scope.deliverable.includes(SCHOLARSHIP_BUNDLE_CONTRACT.applicationsTerm))
})

test('brief deciding facts validation and intake continuity contract', () => {
  const shallow = validateInputPack('scholarship-operator', {
    study_level: 'Masters degree', intended_field: 'Engineering', destination_countries: 'Open worldwide',
    current_qualification: 'BSc Engineering',
  })
  assert.equal(shallow.ok, false)
  assert.deepEqual(shallow.missing, ['citizenship', 'english_test_status', 'documents_ready_status', 'constraints_or_none'])
  const intake = bundleIntakePack(completeProfile, { id: 'feas_1', email: 'buyer@example.com', topMatchIds: ['sch_1'] })
  assert.equal(intake.complete, true)
  assert.deepEqual(intake.missing, [])
  assert.equal(intake.pack.citizenship, 'Nigeria')
  assert.equal(intake.pack.english_test_status, 'IELTS 6.5')
  assert.equal(intake.pack.documents_ready_status, 'ready')
  assert.equal(intake.pack.constraints_or_none, 'none')
  assert.equal(intake.pack.current_qualification, 'BSc Engineering, Second Class Upper')
  assert.deepEqual(intake.pack.scholarship_bundle.topMatchIds, ['sch_1'])
  // Without current qualification, intake names exactly that missing fact.
  const partial = bundleIntakePack({ ...completeProfile, currentQualification: '' }, { email: 'buyer@example.com' })
  assert.equal(partial.complete, false)
  assert.deepEqual(partial.missing, ['current_qualification'])
  // Feasibility-style keys validate directly in the brief.
  assert.equal(validateInputPack('scholarship-operator', {
    study_level: 'masters', intended_field: 'engineering_technology', destination_countries: ['Canada'],
    current_qualification: 'BSc Engineering', citizenship: 'Nigeria', englishTest: 'IELTS 6.5',
    documentsReady: false, constraints: 'none',
  }).ok, true)
})
