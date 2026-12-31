import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { sendDailyApprovalReminders, sendDailyEmailDigests, queueEmailDigest, sendDashboardNotification, EMAIL_POLICY } from '../worker/executions.js'
function makeEnv(){
 const db=new DatabaseSync(':memory:')
 for(const n of readdirSync(new URL('../migrations/',import.meta.url)).filter(x=>x.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(`../migrations/${n}`,import.meta.url),'utf8'))
 class S{constructor(sql,a=[]){this.sql=sql;this.args=a}bind(...a){return new S(this.sql,a)}async first(){return db.prepare(this.sql).get(...this.args)??null}async all(){return{results:db.prepare(this.sql).all(...this.args)}}async run(){const i=db.prepare(this.sql).run(...this.args);return{meta:{changes:Number(i.changes)}}}}
 return{env:{DB:{prepare:s=>new S(s)},BREVO_API_KEY:'test',BREVO_SENDER_EMAIL:'noreply@dropimus.com'},db}
}
function seed(db,id,email){
 db.prepare(`INSERT INTO outcome_orders (id,slug,offer_name,name,email,business,details,deposit_minor,checkout_currency,token_hash,status,payment_status,input_pack_status,window_days) VALUES (?,?,?,?,?,'B','d',500000,'NGN','h','awaiting_approval','Successful','complete',7)`).run(id,'job-application-operator','Career','Buyer',email)
 db.prepare(`INSERT INTO outcome_batches (id,order_id,seq,title,summary,count,status,prepared_at,revision_epoch,approval_expires_at) VALUES (?,?,1,'Batch','S',1,'awaiting_approval',CURRENT_TIMESTAMP,0,'2027-01-01T00:00:00Z')`).run('b-'+id,id)
}
test('one end-of-day approval digest per user, no repeats',async()=>{
 const{env,db}=makeEnv();seed(db,'drp_1','a@example.com');seed(db,'drp_2','a@example.com');seed(db,'drp_3','b@example.com')
 let calls=0;const old=globalThis.fetch;globalThis.fetch=async()=>{calls++;return{ok:true}}
 try{
  assert.equal((await sendDailyApprovalReminders(env,new Date('2026-12-29T18:04:00Z'))).sent,0,'before 20:00 Lagos no email')
  const first=await sendDailyApprovalReminders(env,new Date('2026-12-29T19:04:00Z'));assert.equal(first.sent,2);assert.equal(calls,2)
  const again=await sendDailyApprovalReminders(env,new Date('2026-12-29T19:12:00Z'));assert.equal(again.sent,0);assert.equal(calls,2)
 }finally{globalThis.fetch=old}
})
test('reminder quota guard reserves Brevo capacity for transactional mail',async()=>{
 const{env,db}=makeEnv();seed(db,'drp_9','c@example.com')
 db.prepare("INSERT INTO email_quota_counters(bucket,count) VALUES('brevo:day:2026-12-29',240)").run()
 let calls=0;const old=globalThis.fetch;globalThis.fetch=async()=>{calls++;return{ok:true}}
 try{const r=await sendDailyApprovalReminders(env,new Date('2026-12-29T19:04:00Z'));assert.equal(r.sent,0);assert.equal(calls,0)}finally{globalThis.fetch=old}
})
test('immediate approval email removed, ops email remains zero',()=>{
 const ex=readFileSync(new URL('../worker/executions.js',import.meta.url),'utf8')
 const ix=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8')
 assert.match(ex,/approval-digest-end-of-day/)
 assert.doesNotMatch(ex,/sendDashboardNotification\(env, fresh, "proof"\)/,'no immediate proof email')
 assert.match(ex,/daily-digest/)
 assert.deepEqual(EMAIL_POLICY.immediateKinds,['payment','buyer_action','completion','refund','auth','transactional'])
 assert.doesNotMatch(ix.slice(ix.indexOf('async scheduled'),ix.indexOf('async function handleRequest')),/brevo|ADMIN_EMAIL|Dropimus Ops/i)
})

test('proof and prepared queue deduped, one combined digest email per user',async()=>{
 const{env,db}=makeEnv();seed(db,'drp_5','d@example.com')
 const order={id:'drp_5',email:'d@example.com',name:'Buyer',slug:'job-application-operator',offer_name:'Career'}
 let calls=0;const old=globalThis.fetch;globalThis.fetch=async()=>{calls++;return{ok:true}}
 try{
  const q1=await queueEmailDigest(env,order,'proof',{title:'New evidence recorded',detail:'3 item(s)',dedupeKey:'proof:p1',now:new Date('2026-12-29T10:00:00Z')})
  const q2=await queueEmailDigest(env,order,'proof',{title:'New evidence recorded',dedupeKey:'proof:p1',now:new Date('2026-12-29T10:05:00Z')})
  const q3=await sendDashboardNotification(env,order,'prepared',{dedupeKey:'prepared:b1',now:new Date('2026-12-29T10:10:00Z')})
  assert.equal(q1.queued,true);assert.equal(q2.duplicate,true);assert.equal(q3.queued,true);assert.equal(calls,0,'no immediate evidence email')
  const digest=await sendDailyEmailDigests(env,new Date('2026-12-29T19:04:00Z'))
  assert.equal(digest.sent,1);assert.equal(calls,1,'approval plus proof plus prepared in one email')
  assert.equal(db.prepare("SELECT COUNT(*) c FROM email_digest_queue WHERE status='sent'").get().c,2)
  const again=await sendDailyEmailDigests(env,new Date('2026-12-29T19:10:00Z'))
  assert.equal(again.sent,0);assert.equal(calls,1,'one digest per user per day')
 }finally{globalThis.fetch=old}
})
test('immediate payment deduped and per-user daily cap enforced',async()=>{
 const{env,db}=makeEnv()
 const order={id:'drp_6',email:'e@example.com',name:'Buyer',slug:'job-application-operator',offer_name:'Career'}
 let calls=0;const old=globalThis.fetch;globalThis.fetch=async()=>{calls++;return{ok:true}}
 try{
  assert.equal((await sendDashboardNotification(env,order,'payment',{dedupeKey:'payment:drp_6'})).sent,true)
  assert.equal((await sendDashboardNotification(env,order,'payment',{dedupeKey:'payment:drp_6'})).duplicate,true)
  for(let i=0;i<4;i++) assert.equal((await sendDashboardNotification(env,order,'buyer_action',{dedupeKey:'buyer-action:'+i})).sent,true)
  const capped=await sendDashboardNotification(env,order,'completion',{dedupeKey:'completion:drp_6'})
  assert.equal(capped.sent,false);assert.equal(capped.reason,'brevo-per-user-daily-cap')
  assert.equal(calls,5,'payment delivery exempt from per-user cap, other non-auth capped at 4')
 }finally{globalThis.fetch=old}
})
