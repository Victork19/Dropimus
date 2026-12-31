import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'
const desk=readFileSync(new URL('../src/desk.tsx',import.meta.url),'utf8')
const css=readFileSync(new URL('../src/v92.css',import.meta.url),'utf8')
const worker=readFileSync(new URL('../worker/executions.js',import.meta.url),'utf8')
test('desk logo dark on light glass, queue text cannot bleed',()=>{
 assert.ok(desk.includes('href={DESK_HOME}><Mark tone="dark"'))
 assert.ok(css.includes('.execution-queue-main *')); assert.ok(css.includes('overflow-wrap:anywhere')); assert.ok(css.includes('word-break:break-all'))
})
test('live AI activity exact states heartbeat claim batch',()=>{
 for(const t of ['Working now','Waiting on buyer','Stale, no heartbeat','Stale approved delivery, escalate takeover','Blocked on Doctrine acknowledgement','Last heartbeat:','Details, batch and proof','Buyer requests land here','refreshes about every 2 minutes']) assert.ok(desk.includes(t),t)
})
test('daily allocation scheduler defaults fairness controls',()=>{
 for(const t of ['dailyMinutesPerExecution: 120','sliceMinutes: 25','Capacity and time settings','Deadline inside 24 hours, planned double slices','Minutes per execution per day','/api/desk/agent-allocations']) assert.ok(desk.includes(t),t)
 assert.ok(worker.includes('agent_allocation_settings')); assert.ok(worker.includes('Agent allocations are Desk only'))
})
