import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const v86=readFileSync(new URL('../src/v86.css',import.meta.url),'utf8')
const v90=readFileSync(new URL('../src/v90.css',import.meta.url),'utf8')
const pillCss=readFileSync(new URL('../src/status-pill.css',import.meta.url),'utf8')
const executions=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8')
test('approval consequences are light surface with dark readable text',()=>{
 assert.match(v86,/\.cmd-page--approvals \.cmd-authority\{[^}]*background:#FFFFFF!important[^}]*color:#090A0D!important/)
 assert.match(v86,/\.cmd-authority dt\{[^}]*color:#4055E8!important/)
 assert.match(v86,/\.cmd-authority dd\{[^}]*color:#090A0D!important/)
 assert.doesNotMatch(v86,/\.cmd-authority\{[^}]*background:#1C1C1C/)
 assert.ok(main.indexOf("import './v86.css'")>main.indexOf("import './v85.css'"))
})
test('revision policy and approval records own light contrast pairs',()=>{
 assert.match(v86,/\.cmd-revision-policy\{[^}]*padding:16px!important[^}]*background:#FFFFFF!important[^}]*color:#090A0D!important/)
 assert.match(v86,/\.cmd-batch-items li,[\s\S]*background:#FFFFFF!important;[\s\S]*color:#090A0D!important/)
})
test('dark surfaces keep white and citron text pairs',()=>{
 assert.match(v86,/\.cmd-empty-state,[\s\S]*\.execution-capacity-banner\{[^}]*background:#090A0D!important;[^}]*color:#FFFFFF!important/)
 assert.match(v86,/\.execution-capacity-banner h3\{color:#D7E64B!important\}/)
})

test('Successful badge text is acid citron on black, never ultramarine',()=>{
 assert.match(executions,/Payment details[\s\S]*?tone=\{\['Successful', 'Free'\][\s\S]*?\? 'dark'/)
 assert.match(pillCss,/\.drp-status-pill--dark\{background:#090A0D!important;border-color:#090A0D!important;color:#D7E64B!important/)
 assert.match(v90,/\.cmd-paywindow>header \.drp-status-pill--dark\{[\s\S]*?background:#090A0D!important;[\s\S]*?color:#D7E64B!important/)
 assert.doesNotMatch(v90,/\.drp-status-pill--dark[^}]*color:#4055E8/)
 assert.ok(main.indexOf("import './v90.css'")>main.indexOf("import './v89.css'"))
})
test('dark surface accent text stays citron with white body copy',()=>{
 assert.match(v90,/a\.drp-status-pill--primary:hover,[\s\S]*?color:#D7E64B!important/)
 assert.match(v90,/\.dropimus-toast\.success strong\{color:#D7E64B!important\}/)
 assert.match(v90,/\.cmd-stay-success h3\{color:#FFFFFF!important\}/)
})
