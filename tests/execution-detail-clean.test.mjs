import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('execution detail text is compact for every pursuit', () => {
  const executions = read('src/executions.tsx')
  const css = read('src/v119.css')
  assert.match(executions, /Database, or database \+ preparation/)
  assert.match(executions, /Paused during the controlled cohort/)
  assert.match(executions, /<details className="flagship-more">/)
  assert.match(executions, /Limits, refund and cohort/)
  assert.doesNotMatch(executions, /flagship-umbrella/)
  assert.doesNotMatch(executions, /Standalone sprint closed to new purchases and renewals\. Existing paid orders keep fulfilment and refund rights\. Database and bundle remain open\./)
  assert.match(css, /\.flagship-detail h2\{[^}]*font-size:20px/)
  assert.match(css, /\.flagship-detail p,\.flagship-detail li\{font-size:15px/)
  assert.match(css, /\.flagship-grid,\.flagship-more-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/)
})
