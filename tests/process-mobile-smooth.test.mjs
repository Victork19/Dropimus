import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const executions=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const css=readFileSync(new URL('../src/positioning.css',import.meta.url),'utf8')
test('process simple vertical, no blur or pin',()=>{assert.match(executions,/simple-steps/);assert.doesNotMatch(executions,/--panel-blur|anticipatePin|process-count/);assert.doesNotMatch(css,/backdrop-filter|filter:\s*blur/)})
