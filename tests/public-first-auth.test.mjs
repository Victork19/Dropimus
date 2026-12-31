import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validatePublicFirstItems, sortPublicFirst, publicFirstSummary, PUBLIC_FIRST_SLUGS } from '../worker/public-first.js'
import { DOCTRINE_VERSION, canonicalBundleManifest } from '../worker/doctrine.js'
import { SCAR_LAYER_VERSION, SCAR_REGISTRY } from '../worker/scar-layer.js'
const pub=(id='p1')=>({id,title:'Public '+id,destination:'https://example.org/'+id,access_scenario:'public_no_login',destination_terms_status:'permitted',deadline_at:'2027-01-10'})
const acct=(id='a1')=>({id,title:'Account '+id,destination:'https://example.org/'+id,access_scenario:'account_based',destination_terms_status:'permitted'})
test('FirstSeen public-first covers all five executions',()=>{
 assert.deepEqual(PUBLIC_FIRST_SLUGS,['job-application-operator','scholarship-operator','grant-hunter-operator','client-acquisition-operator','airdrop-hunting-operator'])
 for(const slug of PUBLIC_FIRST_SLUGS){const b=canonicalBundleManifest(slug);assert.match(JSON.stringify(b),/FirstSeen public-first/);assert.match(JSON.stringify(b),/Account candidates may be researched and prepared in parallel/)}
 assert.equal(DOCTRINE_VERSION,'1.27.0');assert.equal(SCAR_LAYER_VERSION,'1.10.0')
 assert.ok(SCAR_REGISTRY.some(x=>x.id==='account_before_public_exhausted'))
 assert.ok(SCAR_REGISTRY.some(x=>x.id==='auth_code_trial_abuse'))
 assert.ok(SCAR_REGISTRY.some(x=>x.id==='approval_reauth_excessive'))
})
test('mixed public and account batch splits per item, account never blocks public volume',()=>{
 const r=validatePublicFirstItems([pub(),acct()],{slug:'job-application-operator'})
 assert.equal(r.ok,true,r.errors.join(' '));assert.equal(r.summary.publicNoLogin ?? r.summary.publicNotPermitted + r.summary.publicPermitted,1)
})
test('account-only research and preparation records without declaration bureaucracy',()=>{
 let r=validatePublicFirstItems([acct()],{slug:'grant-hunter-operator'})
 assert.equal(r.ok,true,r.errors.join(' '))
 r=validatePublicFirstItems([acct()],{slug:'grant-hunter-operator',publicLane:{exhausted:true,searched_at:new Date().toISOString(),sources_checked:['A','B','C'],public_candidates_checked:12,public_permitted_found:0,reason:'Public permitted lane searched and exhausted for this batch.'}})
 assert.equal(r.ok,true,r.errors.join(' '))
})
test('public-first sorting and submitted public metrics',()=>{
 const sorted=sortPublicFirst([acct('a'),pub('p2'),pub('p1')])
 assert.deepEqual(sorted.map(x=>x.id),['p2','p1','a']);assert.equal(sorted[0].queue_position,1)
 const summary=publicFirstSummary([{...pub(),item_status:'submitted',submission_recorded:true,submission_id:'sub-p1'},{...pub('p2'),item_status:'prepared'}])
 assert.equal(summary.publicSubmitted,1);assert.match(summary.label,/1 public submitted/)
})
test('server and dashboard wire public-first, supersede, code cap, no reauth',()=>{
 const worker=readFileSync(new URL('../worker/executions.js',import.meta.url),'utf8')
 const ui=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
 assert.match(worker,/validatePublicFirstItems/);assert.match(worker,/agent_superseded_before_approval/)
 assert.match(worker,/publicSubmitted/);assert.match(worker,/AUTH_CODE_MAX_TRIALS = 3/)
 assert.doesNotMatch(ui,/FirstSeen|public-first|Nothing sends without/);assert.match(ui,/Submitted volume|submitted total/)
 assert.doesNotMatch(ui,/approvalReauth/)
})
import { buyerWaitingState } from '../worker/public-first.js'
test('buyer-waiting account lane parks while other work continues',()=>{
 const items=[acct('a1'),acct('a2')].map(i=>({...i,item_status:'awaiting_customer_auth'}))
 assert.equal(buyerWaitingState(items,{exhausted:true}).buyerWaiting,true)
 const v=buyerWaitingState(items,null);assert.equal(v.buyerWaiting,true);assert.equal(v.publicFirstViolation,false);assert.match(v.nextAction,/Continue researching/)
 const worker=readFileSync(new URL('../worker/executions.js',import.meta.url),'utf8')
 assert.match(worker,/buyer-waiting is never reclaimable/)
 assert.match(worker,/buyer-waiting is never reclaimable/); assert.match(readFileSync(new URL('../worker/public-first.js',import.meta.url),'utf8'),/mixed work is split by item state/)
 const doctrine=readFileSync(new URL('../worker/doctrine.js',import.meta.url),'utf8')
 assert.match(doctrine,/Deterministic claim id/)
 assert.match(doctrine,/loadedStale/)
})
