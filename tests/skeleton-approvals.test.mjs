import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const outcomes = readFileSync(new URL('../src/outcomes.tsx', import.meta.url), 'utf8')
const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const skeleton = readFileSync(new URL('../src/skeleton.tsx', import.meta.url), 'utf8')
const v66 = readFileSync(new URL('../src/v66.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')

test('skeleton loading only, no spinner or loading text', () => {
  for (const banned of [
    'Loading your dashboard', 'Checking your payment', 'Loading price',
    'Checking code', 'Loading queue', 'Opening secure checkout',
    'Checking secure workspace', 'Loading verified metrics',
    'Loading Operator Doctrine', 'Loading invoice', 'Loading saved settings',
    'dropimus-spinner', 'dash-skeleton',
  ]) {
    assert.ok(!outcomes.includes(banned), `outcomes still has ${banned}`)
    assert.ok(!desk.includes(banned), `desk still has ${banned}`)
  }
  assert.ok(!/'[A-Za-z ]+…'/.test(desk), 'desk busy ellipsis label remains')
  assert.ok(!/'[A-Za-z ]+…'/.test(outcomes), 'outcomes busy ellipsis label remains')
  for (const name of ['DashboardSkeleton', 'PaymentSkeleton', 'DeskSkeleton', 'MetricsSkeleton', 'DoctrineSkeleton', 'InvoiceSkeleton', 'SettingsSkeleton', 'QueueSkeleton', 'BusySkeleton', 'ToastSkeleton']) {
    assert.ok(skeleton.includes(`function ${name}`), `missing ${name}`)
  }
  assert.ok(outcomes.includes('<DashboardSkeleton page={page} />'))
  assert.ok(outcomes.includes('<PaymentSkeleton />'))
  assert.ok(desk.includes('<DeskSkeleton />'))
  assert.ok(main.includes("import './v66.css'"))
})

test('approvals redesign, revision meter and clear state', () => {
  assert.ok(outcomes.includes('cmd-approvals-clear'))
  assert.ok(outcomes.includes('cmd-decision-agent'))
  assert.ok(v66.includes('.cmd-page--approvals .cmd-revision-policy i.available'))
  assert.ok(v66.includes('.cmd-page--approvals .cmd-decision-actions'))
  assert.ok(v66.includes('background:rgba(255,255,255,.88)!important'))
})

test('side strips removed from catalog and dashboard', () => {
  assert.ok(v66.includes('.catalog-v4 .catalog-operator'))
  assert.ok(v66.includes('border-left:1px solid rgba(9,10,13,.14)!important'))
  assert.ok(v66.includes('.buyer-app .cmd-row:hover{box-shadow:none!important'))
})

test('active AI agent card clean, no white line', () => {
  assert.ok(v66.includes('.buyer-app .cmd-operator{'))
  assert.ok(v66.includes('box-shadow:0 20px 48px rgba(9,10,13,.10)!important'))
  assert.ok(v66.includes('.buyer-app .cmd-operator-orb{'))
  assert.ok(v66.includes('border:0!important;box-shadow:none!important'))
})
