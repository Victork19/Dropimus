import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8')
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8')
test('landing paints real content instantly, never route skeleton',()=>{
 assert.match(app,/fallback=\{<LandingInstant \/>\}/)
 assert.match(app,/path === '\/'.*LandingInstant.*ExecutionsPage mode="landing"/)
 assert.doesNotMatch(app,/path === '\/'.*RouteLoading/)
 assert.match(index,/data-prerendered-landing="true"/)
 assert.match(index,/You buy execution\./)
 assert.match(index,/We show the work\./)
 assert.doesNotMatch(index,/route-loading|skeleton/i)
})
