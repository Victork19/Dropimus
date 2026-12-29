import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const outcomes = read('src/outcomes.tsx')
const fluid = read('src/fluid-background.tsx')
const vendorData = read('src/vendor/fluid/generated/data.js')
const vendorMount = read('src/vendor/fluid/mount.js')

test('motion and lucide-react are dependencies', () => {
  assert.ok(pkg.dependencies.motion)
  assert.ok(pkg.dependencies['lucide-react'])
})

test('motion is lazy, reduced-motion aware, used in app bar and dashboard', () => {
  assert.match(outcomes, /LazyMotion features=\{loadMotionFeatures\}/)
  assert.match(outcomes, /MotionConfig reducedMotion="user"/)
  assert.match(outcomes, /m\.a .*whileTap/)
  assert.match(outcomes, /m\.main key=\{page\}/)
  assert.match(outcomes, /m\.button .*cmd-approve/)
  assert.match(read('src/motion-features.ts'), /domAnimation/)
})

test('lucide icons replace hand-drawn dashboard icons', () => {
  assert.match(outcomes, /from 'lucide-react'/)
  assert.match(outcomes, /shield: ShieldCheck/)
  assert.match(outcomes, /grid: LayoutGrid/)
  assert.doesNotMatch(outcomes, /const paths = \{/)
})

test('fluid background is MIT vendored, pruned palette, lazy', () => {
  assert.ok(existsSync(new URL('../src/vendor/fluid/LICENSE', import.meta.url)))
  assert.match(read('src/vendor/fluid/LICENSE'), /MIT License/)
  assert.match(fluid, /import\('\.\/vendor\/fluid\/index\.js'\)/)
  assert.match(fluid, /colors: \['#090A0D', '#4055E8', '#4055E8', '#FFFFFF'\]/)
  assert.match(fluid, /respectReducedMotion: true/)
  assert.match(fluid, /saveData/)
  assert.doesNotMatch(vendorData, /#(?:[0-9a-f]{6})/i && /#(?!090A0D|4055E8|FFFFFF|D7E64B)[0-9a-f]{6}/i)
})

test('fluid performance caps and surfaces', () => {
  assert.match(vendorMount, /MAX_PIXEL_COUNT = 1280 \* 720/)
  assert.match(vendorMount, /now - this\._last < 33/)
  assert.equal((outcomes.match(/<FluidBackground \/>/g) || []).length, 2)
  assert.match(outcomes, /hero-record/)
  assert.match(outcomes, /login-identity/)
})
