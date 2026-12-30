import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const src = await readFile(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const css = await readFile(new URL('../src/v95.css', import.meta.url), 'utf8')
const main = await readFile(new URL('../src/main.tsx', import.meta.url), 'utf8')
test('dashboard content is visible on first load without lazy motion', () => {
  assert.match(src, /<m\.main key=\{page\} className=\{`cmd-page cmd-page--\$\{page\}`\} initial=\{false\}/)
  assert.doesNotMatch(src, /cmd-page--\$\{page\}`\} initial=\{\{ opacity: 0/)
  assert.match(css, /\.buyer-app \.cmd-page\{opacity:1!important;visibility:visible!important\}/)
  assert.match(main, /v95\.css/)
})
test('dashboard account load cannot hang blank forever', () => {
  assert.match(src, /account\/me'\), \{ credentials: 'include', signal: AbortSignal\.timeout\(30000\) \}/)
  // Silent poll failure must never replace a loaded dashboard with
  // the connection error (Victor, 30 Dec 2026).
  assert.match(src, /else if \(!silent\) setLoadError/)
  assert.match(src, /attempt < 1/)
  assert.match(src, /if \(loading && !account\) return <DashboardSkeleton page=\{page\} \/>/)
  assert.match(src, /loadError && !account/)
})
