import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const executions=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
test('process stage retired, simple steps only',()=>{assert.match(executions,/simple-process/);assert.doesNotMatch(executions,/execution-step|data-ghost|process-hint/)})
