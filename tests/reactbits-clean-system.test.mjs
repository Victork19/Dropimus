import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/v78.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')

test('React Bits cleanliness system is final layer', () => {
  assert.ok(main.indexOf("./v78.css") > main.indexOf("./v77.css"))
  assert.match(css, /--rb-width:1276px/)
  assert.match(css, /--rb-gutter:24px/)
  assert.match(css, /min-height:44px!important;height:44px;padding:0 20px!important/)
  assert.match(css, /border-radius:var\(--rb-radius\)!important;font-size:15px!important/)
  assert.match(css, /font-weight:500!important/)
  assert.match(css, /\.cmd-page--approvals \.cmd-decision/)
  assert.match(css, /\.guided-pack\{/)
  assert.match(css, /\.desk-sidebar\{width:232px/)
  assert.match(css, /@media\(max-width:768px\)/)
})
