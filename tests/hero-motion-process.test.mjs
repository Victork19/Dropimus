import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
const grainient=read('src/grainient-background.tsx')
const executions=read('src/executions.tsx')
const css=read('src/v68.css')
const main=read('src/main.tsx')

test('hero grainient visibly moves, citron and ultramarine flow',()=>{
  assert.match(grainient,/timeSpeed: 0\.62/)
  assert.match(grainient,/warpSpeed: 3\.4/)
  assert.match(grainient,/colorBalance: 0\.2/)
  assert.match(grainient,/saturation: 1\.42/)
  assert.match(css,/\.hero-section-grainient::after\{opacity:\.16!important\}/)
  assert.match(css,/saturate\(1\.3\)/)
  assert.ok(main.indexOf("import './v68.css'")>main.indexOf("import './v67.css'"))
})

test('process horizontal cinematic: snap, depth, ghost, counter',()=>{
  assert.match(executions,/snapTo: 1 \/ \(panels\.length - 1\)/)
  assert.match(executions,/--panel-scale/)
  assert.match(executions,/--ghost-x/)
  assert.match(executions,/process-count/)
  assert.match(executions,/data-ghost=\{String\(i \+ 1\)/)
  assert.match(css,/content:attr\(data-ghost\)/)
  assert.match(css,/-webkit-text-stroke/)
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/)
  assert.match(css,/@media\(max-width:760px\)/)
})
