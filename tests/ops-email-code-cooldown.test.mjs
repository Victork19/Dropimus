import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ui=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const worker=readFileSync(new URL('../worker/executions.js',import.meta.url),'utf8')
const index=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8')
test('send fresh code disables with visible 60 second countdown',()=>{
 assert.match(ui,/approvalCodeCooldowns/)
 assert.match(ui,/Send fresh code in \$\{approvalCodeCooldown\(entry\.id\)\}s/)
 assert.match(ui,/disabled=\{Boolean\(approvalReauth\.busy \|\| approvalCodeCooldown\(entry\.id\) > 0\)\}/)
})
test('server enforces approval code resend rate limit',()=>{
 assert.match(worker,/approval-reauth-request-60s.*1, 60/)
 assert.match(worker,/retryAfterSeconds: 60/)
 assert.match(worker,/Wait \$\{retryAfterSeconds\} seconds before requesting another approval code/)
})
test('watchdog records Desk ops only and sends no email',()=>{
 const scheduled=index.slice(index.indexOf('async scheduled'),index.indexOf('async function handleRequest'))
 assert.match(scheduled,/runWatchdog\(env\)/)
 assert.doesNotMatch(scheduled,/brevo|ADMIN_EMAIL|Dropimus Ops|ops alert/i)
})
