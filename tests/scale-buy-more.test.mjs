import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
const css=read('src/v70.css')
const main=read('src/main.tsx')
const v69=read('src/v69.css')

test('overview Buy more is a real primary button affordance',()=>{
  assert.ok(main.indexOf("import './v70.css'")>main.indexOf("import './v69.css'"))
  assert.match(css,/\.cmd-head-buy\{[^}]*background:#4055E8/)
  assert.match(css,/\.cmd-head-buy\{[^}]*cursor:pointer/)
  assert.match(css,/\.cmd-head-buy\{[^}]*min-height:48px/)
  assert.match(css,/\.cmd-head-buy:hover/)
  assert.match(css,/\.cmd-head-buy:active\{[^}]*scale\(\.97\)/)
  assert.match(css,/\.cmd-head-buy:focus-visible/)
})

test('React Bits scale restraint outside hero and process stage',()=>{
  assert.match(css,/\.cmd-head h1,[\s\S]*font-size:clamp\(30px,3\.2vw,40px\)!important/)
  assert.match(css,/\.scene-head h2,[\s\S]*font-size:clamp\(34px,4vw,52px\)!important/)
  assert.match(css,/\.catalog-operator h3\{font-size:clamp\(21px,2\.2vw,26px\)!important/)
  assert.doesNotMatch(css,/execution-hero-copy h1/)
  assert.match(v69,/font-size:clamp\(58px,7\.6vw,118px\)/)
})
