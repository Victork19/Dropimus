import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ui=readFileSync(new URL('../src/executions.tsx',import.meta.url),'utf8')
const css=readFileSync(new URL('../src/v87.css',import.meta.url),'utf8')
const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8')

test('overview search field is outside the no-wrap filter strip',()=>{
 assert.match(ui,/cmd-overview-search-toggle/)
 assert.match(ui,/aria-expanded=\{overviewSearchOpen\}/)
 assert.match(ui,/aria-controls="overview-execution-search"/)
 const filtersStart=ui.indexOf('<div className="cmd-overview-filters"')
 const filtersEnd=ui.indexOf('</div>\n    {overviewSearchOpen',filtersStart)
 const searchStart=ui.indexOf('<div className="cmd-overview-search"',filtersStart)
 assert.ok(filtersStart>=0 && filtersEnd>filtersStart && searchStart>filtersEnd)
 assert.doesNotMatch(ui,/<details className="cmd-overview-search">/)
})

test('overview search stays visible above the mobile keyboard',()=>{
 assert.match(ui,/overviewSearchRef\.current\?\.focus\(\{ preventScroll: true \}\)/)
 assert.match(ui,/window\.visualViewport\?\.addEventListener\('resize', keepSearchVisible\)/)
 assert.match(ui,/rect\.bottom > viewportHeight - 104/)
 assert.match(css,/\.cmd-overview-search input\{[^}]*position:static!important;/s)
 assert.match(ui,/window\.scrollBy\(\{ top: rect\.top - stickyTop/)
 assert.match(css,/\.cmd-overview-controls\{[^}]*position:sticky;[^}]*top:68px;[^}]*background:#FFFFFF;/s)
 assert.match(css,/\.cmd-overview-controls \.cmd-overview-search\{[^}]*position:static!important;/s)
 assert.match(css,/\.cmd-overview-search input\{[^}]*min-height:44px!important;[^}]*font:500 16px/s)
 assert.match(main,/import '\.\/v87\.css'/)
})

test('overview search filters, clears and Escape closes',()=>{
 assert.match(ui,/o\.slug.*o\.status.*paymentStatus/)
 assert.match(ui,/aria-label="Clear search"/)
 assert.match(ui,/e\.key === 'Escape'.*setOverviewQuery\(''\).*setOverviewSearchOpen\(false\)/)
})
