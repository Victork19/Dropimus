// Bundle budget (loop 2). Fails CI when a chunk or the total grows past
// the budget. Budgets sit just above the 31 Dec 2026 build so growth is
// a deliberate decision, not drift. CSS purge is deliberately not done:
// Vite collapses the layered CSS into one asset, and removing selectors
// without visual regression proof risks Victor's approved UI.
import { readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
const dir = new URL('../dist/assets/', import.meta.url)
const budgets = [
  [/^main-.*\.js$/, 1_050_000, 'main JS (landing shell)'],
  [/^executions-.*\.js$/, 620_000, 'executions/dashboard JS (lazy)'],
  [/^desk-.*\.js$/, 180_000, 'desk JS (lazy)'],
  [/^scholarships-.*\.js$/, 60_000, 'scholarships JS (lazy)'],
  [/^main-.*\.css$/, 680_000, 'main CSS (collapsed layers)'],
]
let failed = false
const files = readdirSync(dir)
for (const [pattern, budget, label] of budgets) {
  const match = files.find((name) => pattern.test(name))
  if (!match) { console.error(`MISSING ${label}: no asset matches ${pattern}`); failed = true; continue }
  const size = statSync(new URL(match, dir)).size
  const gz = gzipSync(readFileSync(new URL(match, dir))).length
  const ok = size <= budget
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${match} ${size} bytes, gzip ${gz}, budget ${budget}`)
  if (!ok) failed = true
}
const totalJs = files.filter((n) => n.endsWith('.js')).reduce((sum, n) => sum + statSync(new URL(n, dir)).size, 0)
console.log(`total JS ${totalJs} bytes across ${files.filter((n) => n.endsWith('.js')).length} chunks`)
if (totalJs > 2_100_000) { console.error('FAIL total JS budget 2100000'); failed = true }
process.exit(failed ? 1 : 0)
