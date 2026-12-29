import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const executions = read('src/executions.tsx')
const css = read('src/v59.css')
const main = read('src/main.tsx')

test('hero copy is Victor exact refinement copy', () => {
  assert.match(executions, /An AI agent executes over your paid period\./)
  assert.match(executions, /You review the work\. You approve what happens next\./)
  assert.match(executions, /href="\/executions\/">Explore executions<\/a>/)
  assert.match(executions, /className="hero-text-link" href="#how">Discover how it works<\/a>/)
  const hero = executions.slice(executions.indexOf('<section className="execution-hero">'), executions.indexOf('</section>', executions.indexOf('<section className="execution-hero">')))
  assert.doesNotMatch(hero, /works your pursuit daily|Nothing moves without your approval|Hire an AI agent/)
})

test('hero grade keeps asset, kills olive cast, citron stays accent only', () => {
  assert.match(executions, /<GrainientBackground className="hero-section-grainient" \/>/)
  assert.match(css, /\.hero-section-grainient::after\{[^}]*background:#4055E8;mix-blend-mode:color/)
  assert.match(css, /rgba\(9,10,13,\.94\) 100%/)
  assert.doesNotMatch(css, /#D7E64B/)
  assert.ok(main.indexOf("import './v59.css'") > main.indexOf("import './v58.css'"))
})

test('mobile headline reduced about 7 percent, rhythm deliberate', () => {
  assert.match(css, /@media\(max-width:760px\)\{[\s\S]*\.execution-hero-copy h1\{font-size:clamp\(50px,14\.4vw,61px\)/)
  assert.match(css, /\.execution-hero \.execution-lede\{[^}]*margin-top:48px/)
  assert.match(css, /\.execution-hero \.execution-actions\{margin-top:40px/)
  assert.match(css, /\.operators-scene\{padding-top:clamp\(104px,10vw,148px\)!important\}/)
})
