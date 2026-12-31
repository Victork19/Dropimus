import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { csvCell, partnerCommissionEligible, christmasWindowState } from '../worker/scholarships.js'
const read=(p)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8')
test('csv formula injection cells are neutralised',()=>{
  for(const v of ['=cmd','+cmd','-cmd','@cmd','\tcmd','\rcmd']) assert.ok(csvCell(v).includes("'"),v)
  assert.equal(csvCell('plain'),'plain')
})
test('partner gate: approval, bundle scope, self referral, internal sandbox',()=>{
  const partner={code:'P',kind:'partner',partner_email:'partner@example.com'}
  assert.equal(partnerCommissionEligible({},partner,{product:'bundle',buyerEmail:'b@example.com',environment:'live'}).eligible,false)
  assert.equal(partnerCommissionEligible({PARTNER_PROGRAM_APPROVED:'1'},partner,{product:'bundle',buyerEmail:'b@example.com',environment:'live'}).eligible,true)
  assert.equal(partnerCommissionEligible({PARTNER_PROGRAM_APPROVED:'1'},partner,{product:'database',buyerEmail:'b@example.com',environment:'live'}).eligible,false)
  assert.equal(partnerCommissionEligible({PARTNER_PROGRAM_APPROVED:'1'},partner,{product:'upgrade',buyerEmail:'b@example.com',environment:'live'}).eligible,false)
  assert.equal(partnerCommissionEligible({PARTNER_PROGRAM_APPROVED:'1'},partner,{product:'bundle',buyerEmail:'partner@example.com',environment:'live'}).eligible,false)
  const internal={code:'T',kind:'internal_test',partner_email:'t@example.com'}
  assert.equal(partnerCommissionEligible({},internal,{product:'database',buyerEmail:'b@example.com',environment:'sandbox'}).eligible,true)
  assert.equal(partnerCommissionEligible({},internal,{product:'database',buyerEmail:'b@example.com',environment:'live'}).eligible,false)
})
test('christmas cliff boundary',()=>{
  assert.equal(christmasWindowState(new Date('2027-01-05T22:59:58Z')).open,true)
  assert.equal(christmasWindowState(new Date('2027-01-05T23:00:00Z')).open,false)
})
test('frontend counts one source, no prompts, route split, support and step-up UI',()=>{
  const counts=read('src/scholarship-counts.ts')
  assert.match(counts,/shippedRoutes: 15204/)
  for(const f of ['src/App.tsx','src/executions.tsx','src/scholarships.tsx']){
    const s=read(f); assert.doesNotMatch(s,/window\.prompt/,f); assert.match(s,/scholarship-counts/,f)
  }
  assert.doesNotMatch(read('src/desk.tsx'),/window\.prompt/)
  assert.match(read('src/App.tsx'),/DeskRouter = lazy/)
  assert.match(read('src/App.tsx'),/ScholarshipsPage = lazy/)
  assert.match(read('src/executions.tsx'),/support-cases/)
  assert.match(read('src/executions.tsx'),/sessions\/revoke-all/)
  assert.match(read('src/desk.tsx'),/step-up/)
  assert.match(read('src/desk.tsx'),/support_case_status/)
  assert.match(read('src/custom-select.tsx'),/tabIndex=\{-1\}/)
  assert.match(read('src/custom-select.tsx'),/aria-required/)
})
test('docs canonical source and gates',()=>{
  const idx=read('docs/index.md')
  assert.match(idx,/Canonical source map/)
  assert.match(idx,/PARTNER_PROGRAM_APPROVED=1/)
  assert.match(read('docs/refund-policy.md'),/already downloaded CSV cannot be recalled/)
  assert.match(read('docs/support-runbook.md'),/already_sent/)
})
