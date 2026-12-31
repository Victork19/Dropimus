import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const worker = fs.readFileSync(new URL('../worker/executions.js', import.meta.url), 'utf8')
test('nested scope and window purchasable follows availability holds', () => {
  assert.match(worker, /catalogPurchasable: Boolean\(scope\.purchasable\), purchasable: Boolean\(scope\.purchasable && availability\.purchasable\)/)
  assert.equal((worker.match(/catalogPurchasable:/g)||[]).length,4)
})
test('MCP list_executions reports purchasing holds including killed paid airdrop', () => {
  assert.match(worker, /Paid Airdrop is killed for new orders/)
  assert.match(worker, /valueHold: hold\.ok \? null : hold\.state/)
})
