import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
const outcomes=read('src/outcomes.tsx')
const css=read('src/v72.css')
const main=read('src/main.tsx')

test('mobile stage paints GPU transform/opacity only, no blur vars',()=>{
  assert.ok(main.indexOf("import './v72.css'")>main.indexOf("import './v71.css'"))
  assert.match(outcomes,/mobileStage = window\.matchMedia\('\(max-width: 760px\)'\)/)
  assert.match(outcomes,/panel\.style\.transform = `translate3d\(0,0,0\) scale\(/)
  assert.match(outcomes,/ignoreMobileResize: true/)
  assert.match(outcomes,/delay: 0\.12/)
})

test('dead backdrop blur killed, mobile filter and perspective off',()=>{
  assert.match(css,/\.process-scene \.outcome-step\{\s*backdrop-filter:none!important/)
  assert.match(css,/@media\(max-width:760px\)[\s\S]*filter:none!important/)
  assert.match(css,/perspective:none/)
  assert.match(css,/will-change:transform,opacity/)
})

test('desktop cinematic treatment preserved',()=>{
  assert.match(outcomes,/--panel-blur', `\$\{depth \* 9\}px`/)
  assert.match(outcomes,/--panel-rotate', `\$\{offset \* -11\}deg`/)
  assert.doesNotMatch(css,/min-width/)
})
