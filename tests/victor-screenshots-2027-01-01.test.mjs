import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const desk = fs.readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const executions = fs.readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const worker = fs.readFileSync(new URL('../worker/executions.js', import.meta.url), 'utf8')
const css = fs.readFileSync(new URL('../src/v119.css', import.meta.url), 'utf8')
const main = fs.readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')

test('Desk Overview loads Doctrine and never fakes Groq off or model unknown', () => {
  assert.match(desk, /setView\('overview'\); loadInvoices\(\); void loadMetrics\(\); void loadDelivery\(\); void loadDoctrine\(\)/)
  assert.match(desk, /doctrineLoading=\{doctrineLoading\} doctrineError=\{doctrineError\}/)
  assert.doesNotMatch(desk, /model unknown/)
  assert.doesNotMatch(desk, /groqReviewer\?\.configured \? 'Ready' : 'Off'/)
  assert.match(desk, /Not configured/)
  assert.match(desk, /Loading Groq status/)
})

test('Evidence orders heal by signed-in email, stale account id cannot hide submissions', () => {
  assert.match(worker, /lower\(email\) = lower\(\?\) AND \(account_id IS NULL OR account_id != \?\)/)
  assert.match(worker, /WHERE account_id = \? OR lower\(email\) = lower\(\?\)/)
})

test('Execution detail has no square over price, no black capacity pill, database choice present', () => {
  assert.match(main, /v119\.css/)
  assert.match(css, /label\.selected::after\{content:none!important/)
  assert.match(css, /\.capacity-state,[\s\S]*background:#FFFFFF!important;color:#090A0D!important/)
  assert.doesNotMatch(executions, /Capacity is full right now\. Request execution here/)
  assert.match(executions, /Tell the agent what you need\. No payment now/)
  assert.match(executions, /className="request-note">No payment now/)
  assert.doesNotMatch(executions, /<p className="capacity-state">No payment is taken/)
  assert.match(executions, /database-scope-card/)
  assert.match(executions, /Database only/)
})

test('landing prerender paints styled first, Desk refreshes on return', () => {
  const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(index, /Critical landing paint/)
  assert.match(index, /html,body\{margin:0;background:#090A0D/)
  assert.match(desk, /const due = returned \? 30000 : 120000/)
  assert.match(desk, /addEventListener\('focus', onReturn\)/)
})
