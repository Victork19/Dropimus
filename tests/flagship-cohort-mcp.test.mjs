import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FLAGSHIP_UMBRELLA, FLAGSHIP_SLUGS, FLAGSHIP_OFFERS, NON_FLAGSHIP_GRANT, clientIntakeIssues, cohortTargets } from '../worker/flagship.js'
import { CATALOG_STRATEGY, scopeFor, scopeSnapshot, validateInputPack } from '../worker/pricing.js'
import { parseOperatorScope, operatorScopeAllows } from '../worker/executions.js'
import { MCP_AUDIENCE, credentialEnvironmentFromToken, credentialExpiry, parseToolScopes, toolScopeFor } from '../worker/mcp-security.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('two flagship portfolio order, umbrella, pricing and scholarship bundle floor', () => {
  assert.equal(FLAGSHIP_UMBRELLA, 'Dropimus turns serious opportunities into documented execution.')
  assert.deepEqual([...FLAGSHIP_SLUGS], ['job-application-operator','client-acquisition-operator'])
  for (const slug of FLAGSHIP_SLUGS) {
    const scope = scopeFor(slug, FLAGSHIP_OFFERS[slug].cohortScopeIds[0])
    assert.equal(scope.ngn, 5000); assert.equal(scope.usd, 4); assert.equal(scope.days, 3)
    assert.equal(CATALOG_STRATEGY[slug].flagship, true)
  }
  assert.equal(CATALOG_STRATEGY['scholarship-operator'].flagship, false)
  assert.equal(CATALOG_STRATEGY['scholarship-operator'].defaultScopeId, 'scholarship-full-access-applications')
  assert.deepEqual(scopeFor('scholarship-operator','scholarship-full-access-applications').floors, { researched: 10, screened: 10, prepared: 10, submitted: 0 })
  assert.equal(scopeFor('scholarship-operator','scholarship-full-access-applications').ngn, 14900)
  assert.equal(scopeFor('scholarship-operator','scholarship-sprint-3d').purchasable, false)
  assert.equal(scopeFor('scholarship-operator','scholarship-sprint-3d').renewable, false)
  assert.equal(scopeSnapshot('scholarship-operator','scholarship-sprint-3d').version, 7)
})

test('grant non-flagship paused, existing rights preserved in copy', () => {
  assert.equal(NON_FLAGSHIP_GRANT.flagship, false)
  assert.equal(scopeFor('grant-hunter-operator','grant-sprint-3d').purchasable, false)
  assert.equal(scopeFor('grant-hunter-operator','grant-sprint-3d').renewable, false)
  assert.match(read('src/executions.tsx'), /Existing Grant orders keep fulfilment and refund rights/)
})

test('client strongest intake gate rejects vague and accepts concrete', () => {
  const vague = { service_offered: 'marketing', ideal_client: 'everyone', target_market: 'worldwide', proof_or_assets: 'none', offer_pricing: 'negotiable', channel: 'online', exclusions: 'none' }
  assert.ok(clientIntakeIssues(vague).length >= 6)
  const concrete = {
    service_offered: 'Website redesign for private clinics that lifts bookings',
    ideal_client: 'Private clinics with 10 plus staff',
    target_market: 'Private clinics in Lagos and Abuja',
    proof_or_assets: '12 clinic websites delivered, portfolio link, bookings up 31 percent',
    offer_pricing: 'NGN 450,000 per website project',
    channel: 'Email from hello at our domain and WhatsApp business number',
    exclusions: 'No current clients, no competitors, no purchased lists',
  }
  assert.deepEqual(clientIntakeIssues(concrete), [])
  assert.equal(validateInputPack('client-acquisition-operator', concrete, '').ok, true)
  assert.equal(validateInputPack('client-acquisition-operator', vague, '').ok, false)
})

test('deciding facts and consent canonicalisation', () => {
  const job = validateInputPack('job-application-operator', {
    target_role: 'Remote Python engineer', target_location: 'Remote worldwide', experience_context: 'Six years FastAPI and React delivery',
    budget: 'USD 60,000 annual floor', exclusions: 'No on-site roles, no gambling companies',
    account_creation_consent: 'Prepare account-based applications for me to sign in and submit',
  }, '')
  assert.equal(job.ok, true)
  assert.equal(job.clean.account_creation_consent, 'Use only accounts I already have')
})

test('cohort targets calculate proof honestly', () => {
  const records = []
  for (const slug of FLAGSHIP_SLUGS) for (let i = 0; i < 5; i++) records.push({
    slug, customerKey: `${slug}-${i}`, paid: true, completed: i < 4, floorMet: i < 4,
    refundMinor: 0, repeat: i < 2, referral: false, upgrade: false,
    caseStudyUsable: i < 2, fulfilmentMinutes: 120, fulfilmentCostComplete: true,
  })
  const result = cohortTargets(records, [])
  assert.equal(result.summary.paidCustomers, 10)
  assert.equal(result.summary.completedWindows, 8)
  assert.equal(result.targets.paidPerOffer, true); assert.equal(result.targets.paidTotal, true); assert.equal(result.targets.completedWindows, true)
  assert.equal(result.targets.caseStudies2PerOffer, true)
  assert.equal(result.expansionStillRequiresVictorApproval, true)
})

test('mcp scope fail closed, audience, expiry, environment and tool scopes', () => {
  assert.deepEqual(parseOperatorScope(''), { all: false, categories: [], value: '' })
  assert.equal(operatorScopeAllows('', 'job-application-operator'), false)
  assert.equal(MCP_AUDIENCE, 'https://desk.dropimus.com/mcp')
  assert.equal(credentialEnvironmentFromToken('drp_agent_prod_abc'), 'production')
  assert.equal(credentialEnvironmentFromToken('drp_agent_test_abc'), 'test')
  assert.ok(Date.parse(credentialExpiry({ external: true, days: 90 })) <= Date.now() + 31 * 86400000)
  assert.deepEqual(parseToolScopes('[]', 'worker'), [])
  assert.equal(toolScopeFor('create_invoice'), 'invoice:create')
  const worker = read('worker/executions.js')
  for (const token of ['credential_expired','credential_host_mismatch','credential_audience_mismatch','credential_environment_mismatch','credential_external_top_forbidden','idempotency_key_required','mcp.auth_failed','mcp.tool_outcome','agent_tombstones','approval token is not bound to an agent']) assert.ok(worker.includes(token) || read('worker/mcp-security.js').includes(token), token)
})

test('frontend flagship order, detail, feedback, desk cohort and docs', () => {
  const executions = read('src/executions.tsx')
  const focus = executions.slice(executions.indexOf('const OPERATOR_FOCUS'), executions.indexOf('function CategoryImage'))
  assert.ok(focus.indexOf("slug: 'job-application-operator'") < focus.indexOf("slug: 'client-acquisition-operator'"))
  assert.ok(focus.indexOf("slug: 'client-acquisition-operator'") < focus.indexOf("slug: 'scholarship-operator'"))
  assert.ok(focus.indexOf("slug: 'scholarship-operator'") < focus.indexOf("slug: 'grant-hunter-operator'"))
  assert.match(focus, /Pursuit · Database \+ preparation/)
  for (const token of ['FlagshipDetail','Who it is for','Never promised','Proof you receive','Example deliverable','Refund example','Controlled cohort','CohortFeedback','Would you buy again','case study']) assert.ok(executions.includes(token), token)
  assert.match(executions, /Choose your pursuit\./)
  assert.match(executions, /Job Search and Client Acquisition are the two flagship sprints/)
  const landing = executions.slice(executions.indexOf('function LandingPursuits'), executions.indexOf('const HOW_STAGE_WORDS'))
  assert.doesNotMatch(landing, /ScholarshipChoices|Non-flagship\. Database and bundle/)
  assert.match(landing, /Choose access/)
  const desk = read('src/desk.tsx')
  for (const token of ['Flagship controlled cohort proof','Paid customers','Publish anonymised','Record incident','MCP:']) assert.ok(desk.includes(token), token)
  const doc = read('docs/flagship-cohort-launch.md')
  for (const token of ['Phase 1','Phase 2','Phase 3','Revocation drill','not OAuth 2.1','Victor approval']) assert.ok(doc.includes(token), token)
})


test('removed scholarship sprint guards protect bundle and paid orders', () => {
  const worker = read('worker/executions.js')
  assert.ok((worker.match(/scope_removed/g) || []).length >= 4, 'promo, waitlist, checkout and unpaid resume guards')
  assert.match(worker, /existing paid orders keep fulfilment and refund rights/)
  assert.match(worker, /scholarship-database-access/)
  const scholarships = read('src/scholarships.tsx')
  assert.doesNotMatch(scholarships, /openRequest\('scholarship-sprint-3d'\)/)
  assert.match(scholarships, /openRequest\('scholarship-database-access'\)/)
  const executions = read('src/executions.tsx')
  assert.match(executions, /2 flagship sprints/)
  assert.doesNotMatch(executions, /Scholarship Preparation Sprint/)
})
