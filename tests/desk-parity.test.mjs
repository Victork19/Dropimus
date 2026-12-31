import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const css = readFileSync(new URL('../src/v91.css', import.meta.url), 'utf8')
const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')
test('desk parity layer imported before how editorial layer', () => {
  assert.ok(main.trimEnd().endsWith("import './v118.css'") && main.indexOf('./v117.css') < main.indexOf('./v118.css'))
  assert.ok(main.indexOf("import './v103.css'") < main.indexOf("import './v104.css'"))
  assert.ok(main.indexOf("import './v97.css'") < main.indexOf("import './v101.css'"))
})
test('desk glass, grainient, Geist and palette', () => {
  for (const token of ['Geist','backdrop-filter:blur(22px)','rgba(215,230,75','rgba(64,85,232','#090A0D']) assert.ok(css.includes(token), token)
})
test('desk sticky glass search on queue agents invoices', () => {
  assert.ok(css.includes('.desk-sticky-tools{position:sticky'))
  assert.ok(desk.includes('Search queue, buyer or status'))
  assert.ok(desk.includes('Search agents or presence'))
  assert.ok((desk.match(/desk-sticky-tools/g) || []).length >= 3)
})
test('desk no duplicate intro headings, header status pill', () => {
  assert.ok(css.includes('.control-intro h2,.catalog-intro h2{display:none}'))
  assert.ok(css.includes('.settings-intro h2{display:none}'))
  assert.ok(desk.includes("agents connected</StatusPill>") || desk.includes('agents connected'))
})
test('desk cards gaps and contrast owned', () => {
  assert.ok(css.includes('gap:18px'))
  assert.ok(css.includes('.desk-panel-head{'))
  assert.ok(!css.includes('background:#090A0D!important;color:#090A0D'))
})
