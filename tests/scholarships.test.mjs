import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  BUNDLE, accessExpiry, assessFeasibility, commissionFor, facetsFor,
  filterRecords, handleScholarships, isAccessActive, scholarshipRecords,
} from '../worker/scholarships.js'

test('bundle maths and 90 day access', () => {
  assert.equal(BUNDLE.priceMinor, 1490000)
  assert.equal(commissionFor(), 596000)
  assert.equal(BUNDLE.priceMinor - commissionFor(), 894000)
  assert.equal(accessExpiry('2026-12-30T00:00:00.000Z'), '2027-03-30T00:00:00.000Z')
  assert.equal(isAccessActive({ status: 'active', expires_at: '2027-03-30T00:00:00.000Z' }, new Date('2027-03-29T00:00:00Z')), true)
  assert.equal(isAccessActive({ status: 'active', expires_at: '2027-03-30T00:00:00.000Z' }, new Date('2027-03-31T00:00:00Z')), false)
})

test('embedded database is exactly 1548 unique records with facets', async () => {
  const records = await scholarshipRecords()
  assert.equal(records.length, 1548)
  assert.equal(new Set(records.map((r) => r.id)).size, 1548)
  assert.ok(records.every((r) => r.officialUrl.startsWith('http')))
  const facets = facetsFor(records)
  assert.ok(facets.levels.some((f) => f.value === 'masters'))
  assert.ok(facets.countries.length > 20)
})

test('search filters and feasibility gate', async () => {
  const records = await scholarshipRecords()
  const masters = filterRecords(records, { level: 'masters' })
  assert.ok(masters.length > 100)
  assert.ok(masters.every((r) => r.levels.includes('masters')))
  const feasible = assessFeasibility(records, { level: 'masters' })
  assert.equal(feasible.feasible, true)
  assert.equal(feasible.topMatches.length, 10)
  const impossible = assessFeasibility(records, { level: 'masters', countries: ['No Such Country'] })
  assert.equal(impossible.feasible, false)
  assert.equal(impossible.applicationReadyCount, 0)
})

test('public demo is capped and full search requires entitlement', async () => {
  const demo = await handleScholarships(
    new Request('https://dropimus.com/api/scholarships/demo'),
    {}, new URL('https://dropimus.com/api/scholarships/demo'), {},
  )
  const demoData = await demo.json()
  assert.equal(demo.status, 200)
  assert.ok(demoData.records.length <= 12)
  const search = await handleScholarships(
    new Request('https://app.dropimus.com/api/scholarships/search'),
    {}, new URL('https://app.dropimus.com/api/scholarships/search'), {},
  )
  assert.equal(search.status, 401)
})

test('listing, migration and webhook wiring are present', async () => {
  const [app, worker, migration, page] = await Promise.all([
    readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../worker/index.js', import.meta.url), 'utf8'),
    readFile(new URL('../migrations/0052_scholarship_bundle.sql', import.meta.url), 'utf8'),
    readFile(new URL('../src/scholarships.tsx', import.meta.url), 'utf8'),
  ])
  assert.match(app, /ScholarshipsPage/)
  assert.match(worker, /scholarshipPaymentEvent/)
  assert.match(worker, /api\/scholarships/)
  assert.match(migration, /scholarship_entitlements/)
  assert.match(page, /NGN 14,900/)
  assert.match(page, /Feasibility before payment|Check feasibility before payment/)
  assert.doesNotMatch(page, /1,565|10,216 fully funded/)
})
