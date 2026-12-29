import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/v45.css', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8')

test('legal and contact routes use landing MENU access panel, not legacy route nav', () => {
  assert.match(app, /nav executions-nav route-masthead/)
  assert.match(app, /masthead-inline/)
  assert.match(app, /nav-menu-btn/)
  assert.match(app, /menu-divider/)
  assert.match(app, /route-masthead-menu/)
  assert.doesNotMatch(app, /className=\{`route-nav/)
  assert.doesNotMatch(app, /Route navigation/)
})

test('route masthead responsive panel is scoped and imported last', () => {
  assert.match(main, /v44\.css'\nimport '\.\/v45\.css'\nimport '\.\/v46\.css'/)
  assert.match(css, /\.route-shell \.route-masthead\{/)
  assert.match(css, /@media\(max-width:1080px\)/)
  assert.match(css, /@media\(max-width:760px\)/)
  assert.match(css, /max-height:calc\(100svh - 68px\)/)
  assert.match(css, /grid-template-columns:1fr/)
})
