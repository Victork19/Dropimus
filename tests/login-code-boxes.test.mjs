import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('login email code uses six boxes with paste, auto-advance and backspace', () => {
  const executions = read('src/executions.tsx')
  const css = read('src/v118.css')
  assert.match(executions, /function SixDigitCode/)
  assert.match(executions, /Array\.from\(\{ length: 6 \}/)
  assert.match(executions, /onPaste=\{\(event\) => handlePaste\(index, event\)\}/)
  assert.match(executions, /event\.clipboardData\.getData\('text'\)/)
  assert.match(executions, /focusBox\(index \+ incoming\.length\)/)
  assert.match(executions, /event\.key === 'Backspace' && !digits\[index\] && index > 0/)
  assert.match(executions, /aria-label=\{`Digit \$\{index \+ 1\} of 6`\}/)
  assert.match(executions, /<SixDigitCode value=\{code\} onChange=\{setCode\}/)
  assert.match(css, /grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/)
})

test('login password form has no stray agent dashboard proof note', () => {
  assert.doesNotMatch(read('src/executions.tsx'), /login-form-note/)
  assert.doesNotMatch(read('src/v118.css'), /login-form-note/)
  assert.doesNotMatch(read('src/executions.tsx'), /The agent does the work\. Your dashboard shows the proof\./)
})
