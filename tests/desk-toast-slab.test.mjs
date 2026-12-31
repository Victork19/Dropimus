import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const v118 = readFileSync(new URL('../src/v118.css', import.meta.url), 'utf8')
const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')

test('desk toast has one vertical offset only, never stretched slab', () => {
  assert.match(v118, /\.desk-shell \.desk-toast\{\s*top:86px;bottom:auto;height:auto/)
  assert.match(v118, /@media\(max-width:760px\)\{\s*\.desk-shell \.desk-toast\{\s*top:auto;bottom:20px;left:16px;right:16px;height:auto;/)
})

test('generated agent id card is readable, not black on black', () => {
  assert.match(v118, /\.desk-shell \.connect-generated-id\{\s*background:#FFFFFF;color:#090A0D/)
  assert.match(v118, /\.desk-shell \.connect-generated-id strong\{color:#090A0D\}/)
})

test('desk notice auto-dismisses', () => {
  assert.match(desk, /setTimeout\(\(\) => setNotice\(''\), 6000\)/)
})
