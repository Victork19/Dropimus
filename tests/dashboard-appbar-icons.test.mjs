import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/v46.css', import.meta.url), 'utf8')

test('dashboard app bar icons labels and touch targets are visibly larger', () => {
  assert.match(css, /cmd-links a \.cmd-icon\{\s*width:28px!important;height:28px!important/)
  assert.match(css, /cmd-links a\{[^}]*min-height:56px[^}]*font-size:15\.5px!important/)
  assert.match(css, /cmd-bottom-nav a \.cmd-icon\{\s*width:30px!important;height:30px!important/)
  assert.match(css, /cmd-bottom-nav a\{[^}]*min-height:68px!important[^}]*font-size:11\.5px!important/)
})
