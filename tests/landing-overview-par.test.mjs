import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
test('landing has no dashboard skeleton, washed reveal, blur, horizontal or boxy process',()=>{
 const index=read('index.html'), ui=read('src/executions.tsx'), css=read('src/v97.css')
 assert.match(index,/data-prerendered-landing="true"/); assert.doesNotMatch(index,/route-loading|skeleton/i)
 assert.doesNotMatch(index,/aria-hidden="true" style=|#E5E5E5|drp_boot_retry/)
 const landing=ui.slice(ui.indexOf('function LandingPursuits'),ui.indexOf('const RELIEF'))
 assert.doesNotMatch(landing,/scroll-reveal|simple-steps|approval-doc|PromiseBand|process-rail|panel-blur/)
 assert.match(landing,/landing-pursuit-card/)
 assert.match(landing,/simple-how/)
 assert.doesNotMatch(landing,/landing-how-panel/)
 assert.match(landing,/Brief once/)
 assert.doesNotMatch(css,/backdrop-filter|filter:\s*blur|border-top:\s*[1-9]px solid #D7E64B/)
 assert.match(css,/dashboard Overview is visual par/)
 assert.match(css,/\.landing-pursuit-card\{[^}]*opacity:1!important/)
})
test('executions catalogue one large card anatomy, no strips or alternating index colours',()=>{
 const css=read('src/v97.css')
 assert.match(css,/\.catalog-v4 \.catalog-scopes span\{border-top:0!important\}/)
 assert.match(css,/catalog-operator:nth-child\(2\) \.catalog-index\{background:#090A0D!important;color:#D7E64B!important/)
 assert.match(css,/@media\(max-width:640px\)[\s\S]*\.catalog-v4 \.catalog-prices\{grid-template-columns:1fr!important/)
 assert.match(css,/#4055E8/); assert.match(css,/#D7E64B/)
})
