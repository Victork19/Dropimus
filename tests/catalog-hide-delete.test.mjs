import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
test('catalog row Hide button hides live entry, delete only for hidden', () => {
  const desk = read('src/desk.tsx'), worker = read('worker/executions.js')
  assert.ok(desk.includes('catalog-hide-button'))
  assert.ok(desk.includes('toggleVisibility'))
  assert.ok(desk.includes("offer.active ? 'Hide' : 'Show'"))
  assert.ok(desk.includes('active: nextActive'))
  assert.ok(desk.includes('expectedSnapshot: offer'))
  assert.ok(desk.includes('disabled={offer.active || saving || deleting || Boolean(toggling)}'))
  assert.ok(worker.includes('Live executions cannot be deleted. Hide this execution first'))
  assert.ok(worker.includes('confirmations.confirm_hidden !== true'))
  assert.ok(worker.includes('deletable: !offer.active'))
})
