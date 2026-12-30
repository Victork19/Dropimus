import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const executions = read('src/executions.tsx')
const css = read('src/v61.css')
const main = read('src/main.tsx')

test('hero composition: one centre axis, no pin, no white gap', () => {
  assert.doesNotMatch(executions, /pin: window\.innerWidth/, 'hero pin removed at root')
  assert.equal((executions.match(/anticipatePin/g) || []).length, 1, 'only the process horizontal pin, never the hero')
  assert.match(css, /\.execution-hero-copy\{align-self:center/)
  assert.match(css, /\.execution-hero \.hero-record\{[^}]*align-self:center;justify-self:end;margin-top:0/)
  assert.match(css, /\.executions-shell\{background:#090A0D\}/)
  assert.match(css, /\.operators-scene\{[^}]*margin-top:-1px;/)
  assert.match(css, /padding-top:clamp\(56px,6vw,72px\)!important/)
  assert.ok(main.indexOf("import './v61.css'") > main.indexOf("import './v60.css'"))
})

test('hero composition preserves copy, background and card', () => {
  assert.match(executions, /<GrainientBackground className="hero-section-grainient" \/>/)
  assert.match(executions, /An AI agent executes over your paid period\./)
  assert.match(executions, /Explore executions/)
  assert.match(executions, /Work submitted\.<br \/>Proof shown\./)
  assert.doesNotMatch(css, /#D7E64B/, 'no new citron surface')
})
