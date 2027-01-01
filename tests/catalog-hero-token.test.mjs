import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
test('waitlist rows use own grid, hero copy top aligned, token cause plain',()=>{
 const css=read('src/v119.css'), desk=read('src/desk.tsx'), worker=read('worker/executions.js')
 assert.ok(css.includes('.catalog-row.waitlist-row{grid-template-columns:minmax(0,1fr) auto'))
 assert.ok(desk.includes('catalog-row waitlist-row'))
 assert.ok(css.includes('.landing-page .execution-hero-copy{align-self:start'))
 assert.ok(css.includes('white-space:nowrap'))
 assert.ok(css.includes('column-gap:clamp(64px,6vw,96px)'))
 assert.ok(css.includes('font-size:clamp(44px,5.2vw,76px)'))
 assert.ok(desk.includes('Dropimus sees MCP calls, not the agent model usage'))
 assert.ok(worker.includes('ask your operator to wire the runtime usage total'))
})
