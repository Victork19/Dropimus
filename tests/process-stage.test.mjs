import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
const executions=read('src/executions.tsx')
const css=read('src/v69.css')
const main=read('src/main.tsx')

test('process is a full-bleed immersive stage, not a card in the page',()=>{
  assert.ok(main.indexOf("import './v69.css'")>main.indexOf("import './v68.css'"))
  assert.match(css,/\.process-scene\{[^}]*width:100vw/)
  assert.match(css,/\.process-scene\{[^}]*height:100svh/)
  assert.match(css,/\.execution-step\{[^}]*flex:0 0 100vw/)
  assert.match(css,/\.execution-step\{[^}]*border-radius:0/)
  assert.doesNotMatch(css,/border-radius:34px/)
})

test('text held deep inside safe inset, never at the edge',()=>{
  assert.match(css,/padding:clamp\(140px,18vh,190px\) clamp\(56px,9vw,150px\)/)
  assert.match(css,/@media\(max-width:760px\)[\s\S]*\.execution-step\{\s*padding:128px 40px 118px/)
  assert.match(css,/font-size:clamp\(58px,7\.6vw,118px\)/)
})

test('depth layers and film-frame transitions',()=>{
  assert.match(css,/repeating-radial-gradient/)
  assert.match(css,/filter:blur\(var\(--panel-blur/)
  assert.match(css,/rotateY\(var\(--panel-rotate/)
  assert.match(executions,/--panel-blur/)
  assert.match(executions,/--ring-x/)
  assert.match(css,/\.process-hint/)
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/)
})
