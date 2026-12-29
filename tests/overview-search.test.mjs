import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ui=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const css=readFileSync(new URL('../src/v86.css',import.meta.url),'utf8')
test('overview search icon expands in flow and focuses input',()=>{
 assert.match(ui,/cmd-overview-search-toggle/)
 assert.match(ui,/aria-expanded=\{overviewSearchOpen\}/)
 assert.match(ui,/overviewSearchRef\.current\?\.focus\(\)/)
 assert.match(css,/\.cmd-overview-search\{[^}]*flex:1 1 100%/)
 assert.doesNotMatch(ui,/<details className="cmd-overview-search">/)
})
test('overview search filters, clears and Escape closes',()=>{
 assert.match(ui,/o\.slug.*o\.status.*paymentStatus/)
 assert.match(ui,/aria-label="Clear search"/)
 assert.match(ui,/e\.key === 'Escape'.*setOverviewQuery\(''\).*setOverviewSearchOpen\(false\)/)
})
