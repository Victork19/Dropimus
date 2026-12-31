import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const css = readFileSync(new URL('../src/v41.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')
const v42 = readFileSync(new URL('../src/v42.css', import.meta.url), 'utf8')
const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')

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

test('closed Airdrop is absent from buyer catalog visuals', () => {
  assert.match(v42, /transform:none!important/)
  assert.match(v42, /op-supplied-airdrop-hunting-operator img/)
  assert.match(v42, /top:36px!important/)
  assert.match(v42, /width:calc\(100% - 72px\)!important/)
  assert.match(v42, /height:calc\(100% - 148px\)!important/)
  assert.doesNotMatch(executions.slice(executions.indexOf('const OPERATOR_FOCUS'), executions.indexOf('function CategoryImage')), /airdrop/)
  assert.doesNotMatch(executions, /op-supplied-visual img.*scale: 1\.16/s)
  assert.ok(existsSync(new URL('../public/img/airdrop-wallet-v2.svg', import.meta.url)))
  assert.ok(main.indexOf('v42.css') > main.indexOf('v41.css'))
})

test('catalog one action per outcome category, no supplied images, resource language present', () => {
  const catalog = executions.slice(executions.indexOf('function CatalogPage'), executions.indexOf('function DetailPage'))
  assert.equal((catalog.match(/catalog-hire/g) || []).length, 1)
  assert.doesNotMatch(catalog, /See details|op-supplied-visual|airdrop-wallet|career-application/)
  assert.doesNotMatch(catalog, /GridBackground/)
  assert.match(catalog, /Start with the database\./)
  assert.doesNotMatch(catalog, /Flagship|floors first/)
  assert.doesNotMatch(executions, /masthead-cta|ledger-cta/)
  const v43 = readFileSync(new URL('../src/v48.css', import.meta.url), 'utf8')
  assert.match(v43, /#4055E8/)
  assert.match(v43, /grainient-bluerays-01/)
  assert.ok(main.indexOf('v48.css') > main.indexOf('v47.css'))
})
