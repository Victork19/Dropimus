import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const executions=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const css=readFileSync(new URL('../src/v101.css',import.meta.url),'utf8')
test('how it works is editorial sequence, never generic SaaS panel or cards',()=>{
 assert.match(executions,/how-editorial/)
 assert.match(executions,/how-sequence/)
 assert.match(readFileSync(new URL('../src/positioning.ts',import.meta.url),'utf8'),/Public volume moves/)
 assert.doesNotMatch(executions,/landing-how-panel|execution-step|data-ghost|process-hint/)
 assert.doesNotMatch(css,/backdrop-filter|filter:\s*blur|border-radius:\s*(2[4-9]|30)px/)
 assert.match(css,/\.how-sequence li\.is-public\.is-active \.how-copy strong\{color:#D7E64B\}/)
 assert.match(css,/prefers-reduced-motion/)
})
