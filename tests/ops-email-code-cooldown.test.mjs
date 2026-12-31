import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ui=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const worker=readFileSync(new URL('../worker/executions.js',import.meta.url),'utf8')
const index=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8')
test('login code client shows 60 second countdown and daily cap without enumeration',()=>{
 assert.match(ui,/loginCodeCooldown/)
 assert.match(ui,/Send another code in \$\{loginCodeCooldown\}s/)
 assert.match(ui,/Up to 3 login code requests per day/)
 assert.doesNotMatch(ui,/loginCodeTrialsRemaining|trialsRemaining/)
})
test('approval has no password or code reauth in client',()=>{
 assert.doesNotMatch(ui,/approvalReauth|requestApprovalCode|Confirm approval/)
 assert.match(ui,/onClick=\{\(\) => decide\(entry, 'approve'\)\}/)
})
test('server enforces login code cap and approval no reauth',()=>{
 assert.match(worker,/AUTH_CODE_MAX_TRIALS = 3/)
 assert.match(worker,/AUTH_CODE_COOLDOWN_SECONDS = 60/)
 assert.match(worker,/AUTH_CODE_WINDOW_SECONDS = 86400/)
 assert.doesNotMatch(worker,/trialsRemaining/)
 assert.match(worker,/reauthRequired: false/)
 assert.doesNotMatch(worker,/approval-reauth-request-60s/)
})
test('watchdog records Desk ops only and sends no email',()=>{
 const scheduled=index.slice(index.indexOf('async scheduled'),index.indexOf('async function handleRequest'))
 assert.match(scheduled,/runWatchdog\(env\)/)
 assert.doesNotMatch(scheduled,/brevo|ADMIN_EMAIL|Dropimus Ops|ops alert/i)
})
