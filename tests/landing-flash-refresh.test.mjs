import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import crypto from 'node:crypto'
import { stripPrerenderedLanding } from '../worker/route-meta.js'
const index=fs.readFileSync('index.html','utf8'), headers=fs.readFileSync('public/_headers','utf8'), worker=fs.readFileSync('worker/index.js','utf8')
test('dashboard and Desk refresh never paint prerendered landing',()=>{
 const script=index.match(/<script>(document\.documentElement\.dataset\.route=[^<]+)<\/script>/)?.[1]; assert.ok(script)
 const hash=crypto.createHash('sha256').update(script).digest('base64'); assert.ok(headers.includes(`'sha256-${hash}'`),'CSP must allow exact route guard, old inline script was CSP-blocked')
 assert.match(index,/\[data-prerendered-landing\]\{display:none\}/); assert.match(index,/html\[data-route='landing'\] \[data-prerendered-landing\]\{display:block\}/)
 assert.doesNotMatch(index,/replaceChildren/); assert.match(worker,/stripPrerenderedLanding\(html\)/)
 const stripped=stripPrerenderedLanding(index.replace('/src/main.tsx','/assets/main.js'))
 assert.doesNotMatch(stripped,/hero-line-a|data-prerendered-landing="true"/); assert.match(stripped,/<div id="root"><\/div><script type="module"/)
 assert.doesNotMatch(index,/skeleton/i)
})
