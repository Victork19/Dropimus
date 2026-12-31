import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const v85 = readFileSync(new URL('../src/v85.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')

test('approvals toolbar is opaque and in flow, never sticky translucent overlap', () => {
  assert.match(v85, /\.cmd-approvals-toolbar\{[^}]*position:static!important/)
  assert.match(v85, /\.cmd-approvals-toolbar\{[^}]*background:#FFFFFF!important/)
  assert.match(main, /import '\.\/v85\.css'/)
})

test('decision cards render full opacity, no fade blur reveal washout', () => {
  assert.match(v85, /\.cmd-decision\.t-panel-slide\{[^}]*animation:none!important;opacity:1!important;filter:none!important/)
  assert.match(v85, /\.cmd-page--approvals \.cmd-decision\{[^}]*min-height:0!important/)
})

test('capacity full once with waitlist, no duplicate banner', () => {
  assert.match(executions, /Preparation and sprints waitlist only\. No payment taken\./)
  assert.match(executions, /Waitlist takes no payment and guarantees no place/)
  assert.doesNotMatch(executions, /Queue overloaded|execution-capacity-banner/)
})

test('capacity waitlist is honest in disclosure', () => {
  assert.match(executions, /Join waitlist/)
  assert.match(executions, /Waitlist takes no payment and guarantees no place/)
  assert.doesNotMatch(executions, /Queue overloaded/)
})

test('catalog capacity label is a visible chip, not lost small text', () => {
  assert.match(executions, /capacity-state/)
  assert.match(v85, /\.catalog-capacity-chip\{[^}]*background:#090A0D!important;color:#D7E64B!important/)
  assert.match(v85, /\.execution-capacity-banner\{[^}]*background:#090A0D/)
})

test('needs-info text outranks legacy white decision paragraph rule', () => {
  assert.match(v85, /\.cmd-page--approvals \.cmd-decision \.needs-info-why-line\{[^}]*color:rgba\(9,10,13,\.78\)!important/)
  assert.match(v85, /\.cmd-page--approvals \.cmd-decision \.needs-info-progress\{[^}]*color:#4055E8!important/)
})
