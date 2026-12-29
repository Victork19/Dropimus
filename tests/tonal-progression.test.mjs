import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
const css=read('src/v63.css'), main=read('src/main.tsx'), outcomes=read('src/outcomes.tsx'), grainient=read('src/grainient-background.tsx')
test('light fluid sections: no seam, no black tonal sections, citron visible',()=>{
  assert.match(outcomes,/landing-flow[\s\S]*flow-grainient[^>]*variant="light"/)
  assert.match(grainient,/DROPIMUS_LIGHT_GRAINIENT_SETTINGS[\s\S]*color2: '#FFFFFF'[\s\S]*color3: '#D7E64B'/)
  assert.match(css,/\.landing-flow>\.flow-grainient\{[\s\S]*position:sticky/)
  assert.match(css,/rgba\(215,230,75,\.42\)/)
  assert.match(css,/rgba\(64,85,232,\.30\)/)
  assert.doesNotMatch(css,/3px|#090A0D 0%|#161616|#262626 100%/)
  assert.equal((outcomes.match(/hero-section-grainient/g)||[]).length,1)
  assert.ok(main.indexOf("import './v63.css'")>main.indexOf("import './v61.css'"))
  assert.doesNotMatch(main,/v62\.css/)
})
test('dashboard light grainient, hero dissolve, integrated FAQ',()=>{
  const v64=read('src/v64.css')
  assert.match(outcomes,/dashboard-grainient[^>]*variant="light"/)
  assert.match(v64,/\.buyer-app>\.dashboard-grainient\{[\s\S]*position:fixed/)
  assert.match(v64,/\.hero-flow-dissolve\{[\s\S]*#DCE2FF 100%/)
  assert.match(v64,/\.landing-flow \.faq-scene \.acc\{[\s\S]*background:transparent!important[\s\S]*border-radius:0!important[\s\S]*box-shadow:none!important/)
  assert.ok(main.indexOf("import './v64.css'")>main.indexOf("import './v63.css'"))
})
