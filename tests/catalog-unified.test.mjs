import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const v60 = readFileSync(new URL('../src/v60.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')
const catalog = executions.slice(executions.indexOf('function CatalogPage'), executions.indexOf('function DetailPage'))

test('unified catalog: one component, one card system for public and Buy more', () => {
  assert.match(catalog, /catalog-v4/)
  assert.match(catalog, /catalog-public/)
  assert.match(catalog, /catalog-app/)
  assert.ok(main.indexOf('v60.css') > main.indexOf('v59.css'), 'v60 loads last')
  // Card anatomy is scoped to the shared class only, never one variant.
  for (const selector of ['catalog-operator{', 'catalog-operator h2', 'catalog-prices{', 'catalog-prices span{', 'catalog-hire{', 'catalog-index{']) {
    assert.match(v60, new RegExp(`\\.catalog-v4 \\.${selector.replace('{', '\\{')}`), `shared rule ${selector}`)
  }
  assert.doesNotMatch(v60, /\.catalog-app \.catalog-operator|\.catalog-public \.catalog-operator/)
  assert.doesNotMatch(v60, /border-radius:999|border-radius:50%/, 'no price pills')
})

test('unified catalog: exact five outcome categories, scope prices, windows and caps', () => {
  for (const name of ['Job Search & Applications', 'Scholarship Pursuit', 'Funding & Grant Pursuit', 'Client Acquisition', 'Airdrop Eligibility & Monitoring']) {
    assert.match(executions, new RegExp(name))
  }
  for (const price of ['₦5,000', '₦12,500', '₦15,000', '₦25,000', '₦30,000 to ₦50,000', '₦7,500', '₦20,000', '₦30,000', '₦6,500', '₦10,000', '₦18,000']) {
    assert.ok(executions.includes(price), `price ${price}`)
  }
  assert.match(catalog, /capLine\(scope\.caps\)/, 'caps render per scope')
  assert.match(executions, /monitoringBatches: 'monitoring batches'/)
  assert.match(catalog, /Caps are maximum ceilings/)
  assert.equal((catalog.match(/catalog-hire/g) || []).length, 1, 'one action in the shared component')
  assert.match(v60, /font-size:23px!important/, 'mobile title matches Buy more par on both surfaces')
})
