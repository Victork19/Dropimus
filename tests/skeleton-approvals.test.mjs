import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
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
    assert.ok(!executions.includes(banned), `executions still has ${banned}`)
    assert.ok(!desk.includes(banned), `desk still has ${banned}`)
  }
  assert.ok(!/'[A-Za-z ]+…'/.test(desk), 'desk busy ellipsis label remains')
  assert.ok(!/'[A-Za-z ]+…'/.test(executions), 'executions busy ellipsis label remains')
  for (const name of ['DashboardSkeleton', 'PaymentSkeleton', 'DeskSkeleton', 'MetricsSkeleton', 'DoctrineSkeleton', 'InvoiceSkeleton', 'SettingsSkeleton', 'QueueSkeleton', 'BusySkeleton', 'ToastSkeleton']) {
    assert.ok(skeleton.includes(`function ${name}`), `missing ${name}`)
  }
  assert.ok(executions.includes('<DashboardSkeleton page={page} />'))
  assert.ok(executions.includes('<PaymentSkeleton />'))
  assert.ok(desk.includes('<DeskSkeleton />'))
  assert.ok(main.includes("import './v66.css'"))
})

test('approvals redesign, revision meter and clear state', () => {
  assert.ok(executions.includes('cmd-approvals-clear'))
  assert.ok(executions.includes('cmd-decision-agent'))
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

test('catalog strand removed, no shadow pooling between cards', () => {
  const v67 = readFileSync(new URL('../src/v67.css', import.meta.url), 'utf8')
  assert.ok(v67.includes('.buyer-app .cmd-page--marketplace .catalog-operator'))
  assert.ok(v67.includes('box-shadow:none!important'))
  assert.ok(v67.includes('border:1px solid rgba(255,255,255,.55)!important'))
  assert.ok(main.includes("import './v67.css'"))
})

test('skeleton maps exact UI structure per page', () => {
  for (const cls of [
    'cmd-head sk-head-exact', 'cmd-metrics', 'sk-metric-exact',
    'cmd-overview-pursuit', 'cmd-order cmd-order--pursuit', 'cmd-dossier cmd-dossier--pursuit',
    'cmd-pursuit-card cmd-brief-card', 'cmd-decision sk-decision-exact',
    'cmd-approvals-toolbar', 'cmd-approval-history', 'cmd-ledger cmd-ledger--evidence',
    'cmd-evidence-grid', 'cmd-ledger cmd-ledger--activity', 'cmd-timeline sk-timeline-exact',
    'catalog-operator sk-catalog-card-exact', 'catalog-prices sk-prices-exact',
    'catalog-hire sk-hire-shape', 'cmd-account sk-account-exact',
    'cmd-paywindow cmd-account-payment', 'cmd-renewal sk-renewal-exact',
  ]) assert.ok(skeleton.includes(cls), `skeleton missing exact structure ${cls}`)
  for (const page of ['overview', 'pursuit', 'approvals', 'evidence', 'activity', 'marketplace', 'account']) {
    assert.ok(skeleton.includes(`page === '${page}'`), `skeleton missing page ${page}`)
  }
  assert.ok(!executions.includes('sk-nav-item'), 'app bar must not use a skeleton')
  assert.ok(!executions.includes('sk-bottom-item'), 'bottom nav must not use a skeleton')
  assert.ok(!executions.includes('navSkeleton'), 'shell nav must not have a loading state')
})

test('citron accents restored, approvals black ultramarine citron', () => {
  const v67 = readFileSync(new URL('../src/v67.css', import.meta.url), 'utf8')
  assert.match(v67, /cmd-page--approvals \.cmd-decision:not\(\.dark\)[^}]*background:#090A0D/)
  assert.match(v67, /cmd-decision-preview\{background:#4055E8/)
  assert.match(v67, /cmd-approve\{background:#D7E64B/)
  assert.match(v67, /cmd-page--overview \.cmd-kicker[^}]*#D7E64B/)
  assert.match(v67, /cmd-page--approvals \.cmd-kicker[^}]*#4055E8/)
  assert.match(v67, /arc-metric-card\.is-hot \.arc-metric-top i\{background:#D7E64B/)
  assert.match(v67, /catalog-tag::before[^}]*#D7E64B/)
  assert.doesNotMatch(v67, /cmd-head:not\(\.cmd-head--light\) \.cmd-kicker/)
})
