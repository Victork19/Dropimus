import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const css = readFileSync(new URL('../src/v41.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')

test('outcome chips inset safely from every graphic edge', () => {
  assert.match(css, /left:28px!important;right:28px!important;bottom:26px!important/)
  assert.match(css, /left:24px!important;right:24px!important;bottom:22px!important/)
})

test('supplied outcome images fully contained, never cropped', () => {
  assert.match(css, /object-fit:contain!important/)
  assert.doesNotMatch(css, /object-fit:cover/)
  assert.match(css, /bottom:116px!important/)
  assert.match(css, /bottom:108px!important/)
  for (const name of ['career-application','scholarship-checklist','grant-proposal','client-pipeline','airdrop-wallet']) {
    assert.ok(existsSync(new URL(`../public/img/${name}.svg`, import.meta.url)), name)
  }
})

test('v41 loads after v40', () => {
  assert.ok(main.indexOf("v41.css") > main.indexOf("v40.css"))
})
