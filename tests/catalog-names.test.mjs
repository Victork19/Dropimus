import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { orderDisplayName } from '../worker/executions.js';
test('historical orders map slug to current approved name', () => {
  assert.equal(orderDisplayName({ slug: 'job-application-operator', offer_name: 'Career Applications AI Agent' }), 'Job Search Sprint');
  assert.equal(orderDisplayName({ slug: 'scholarship-operator', offer_name: 'Scholarship AI Agent', scope_snapshot_json: JSON.stringify({ outcomeName: 'Scholarship AI Agent' }) }), 'Scholarship Pursuit');
  assert.equal(orderDisplayName({ slug: 'scholarship-operator', scope_id: 'scholarship-sprint-3d', offer_name: 'Scholarship Pursuit' }), 'Scholarship Preparation Sprint');
  assert.equal(orderDisplayName({ slug: 'grant-hunter-operator', offer_name: 'Grant Hunter AI Agent' }), 'Funding & Grant Pursuit');
  assert.equal(orderDisplayName({ slug: 'client-acquisition-operator', offer_name: 'Client Pipeline AI Agent' }), 'Client Acquisition Sprint');
  assert.equal(orderDisplayName({ slug: 'airdrop-hunting-operator', offer_name: 'Airdrop Hunting AI Agent' }), 'Airdrop Eligibility & Monitoring');
});
test('names single source, no legacy product labels customer-facing', async () => {
  const names = await readFile(new URL('../src/names.ts', import.meta.url), 'utf8');
  for (const n of ['Job Search Sprint','Scholarship Pursuit','Funding & Grant Pursuit','Client Acquisition Sprint','Airdrop Eligibility & Monitoring']) assert.ok(names.includes(n));
  for (const f of ['../src/App.tsx','../src/executions.tsx']) { const s = await readFile(new URL(f, import.meta.url), 'utf8');
    assert.ok(s.includes("from './names'"), f);
    assert.doesNotMatch(s, /Career Applications AI Agent|Scholarship AI Agent|Grant Hunter AI Agent|Client Pipeline AI Agent|Airdrop Hunting AI Agent|5 AI agents/); }
  const ex = await readFile(new URL('../src/executions.tsx', import.meta.url), 'utf8');
  assert.match(ex, /2 flagship sprints/); assert.doesNotMatch(ex, /Scholarship Preparation Sprint/);
});
