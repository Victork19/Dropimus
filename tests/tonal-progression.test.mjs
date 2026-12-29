import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
const css=read('src/v62.css'), main=read('src/main.tsx'), outcomes=read('src/outcomes.tsx')
test('tonal progression: dark continuation to light, one shader',()=>{
  assert.match(css,/\.operators-scene\{[^}]*#090A0D 0%/)
  assert.match(css,/#4055E8 0 3px/)
  assert.match(css,/\.process-scene\{[^}]*#262626 100%/)
  assert.match(css,/\.faq-scene\{[^}]*#FFFFFF 240px/)
  assert.equal((outcomes.match(/hero-section-grainient/g)||[]).length,1)
  assert.ok(main.indexOf("import './v62.css'")>main.indexOf("import './v61.css'"))
  assert.doesNotMatch(css,/\.buyer-app|\.cmd-/)
})
