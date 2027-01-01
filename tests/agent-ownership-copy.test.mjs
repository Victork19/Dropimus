import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('buyer copy never says the buyer owns the agent', () => {
  for (const file of ['src/executions.tsx', 'src/App.tsx', 'src/waiting-actions.js', 'index.html', 'worker/executions.js', 'worker/pricing.js']) {
    assert.doesNotMatch(read(file), /\byour (AI )?agent\b/i, file)
  }
  assert.match(read('src/executions.tsx'), /The agent<br \/>completes the task\./)
  assert.match(read('index.html'), /The agent<br>completes the task\./)
})
