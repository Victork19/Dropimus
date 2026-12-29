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

test('queue overload is a prominent banner with disabled exact Buy CTA and honest waitlist', () => {
  assert.match(executions, /execution-capacity-banner" role="status" aria-label="Queue overloaded, waitlist open"/)
  assert.match(executions, /execution-buy--disabled" disabled aria-disabled="true">Buy \{selectedScope\?\.name\} · \{selectedScope\?\.display\} · Closed/)
  assert.match(executions, /No payment will be taken and no place is guaranteed/)
  assert.match(executions, /Join the waitlist/)
  assert.doesNotMatch(executions, /className="execution-closed"/)
})

test('capacity waitlist is honest: no payment, no guaranteed place', () => {
  assert.match(executions, /Join the waitlist/)
  assert.match(executions, /No payment is taken and no place is guaranteed/)
  assert.match(executions, /See other executions/)
  assert.match(executions, /Checkout is closed only while the connected-agent queue is overloaded/)
  assert.match(executions, /Queue overloaded right now/)
})

test('catalog capacity label is a visible chip, not lost small text', () => {
  assert.match(executions, /catalog-capacity-chip/)
  assert.match(v85, /\.catalog-capacity-chip\{[^}]*background:#090A0D!important;color:#D7E64B!important/)
  assert.match(v85, /\.execution-capacity-banner\{[^}]*background:#090A0D/)
})

test('needs-info text outranks legacy white decision paragraph rule', () => {
  assert.match(v85, /\.cmd-page--approvals \.cmd-decision \.needs-info-why-line\{[^}]*color:rgba\(9,10,13,\.78\)!important/)
  assert.match(v85, /\.cmd-page--approvals \.cmd-decision \.needs-info-progress\{[^}]*color:#4055E8!important/)
})
