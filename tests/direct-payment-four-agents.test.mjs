import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SPRINT_CAPACITY } from '../worker/pricing.js'
import { sprintPurchasingGate, scholarshipProductGate } from '../worker/value-sequence.js'
import { canaryMode, databaseCheckoutGate, otherPurchasingGate } from '../worker/canary.js'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
test('Victor direct payment: four agents, buy pay email dashboard, no request confirm',()=>{
 assert.equal(SPRINT_CAPACITY.maxActiveSprints,4); assert.equal(SPRINT_CAPACITY.maxWorkloadWeight,4)
 assert.equal(sprintPurchasingGate({},'job-application-operator').ok,true)
 assert.equal(scholarshipProductGate({},'bundle').ok,true)
 assert.equal(canaryMode({BACHS_API_KEY:'sk_live_x'}).active,false)
 assert.equal(databaseCheckoutGate({BACHS_API_KEY:'sk_live_x'}).ok,true)
 assert.equal(otherPurchasingGate({BACHS_API_KEY:'sk_live_x'}).ok,true)
 const executions=read('src/executions.tsx'); const index=read('worker/index.js')
 assert.match(executions,/DirectScholarshipCheckout/)
 assert.match(executions,/scope=database-only/)
 assert.doesNotMatch(executions,/agent confirms your place/)
 assert.match(index,/PUBLIC_BUYER_MUTATIONS/)
 assert.match(index,/Desk cookie is Domain=\.dropimus\.com/)
})
