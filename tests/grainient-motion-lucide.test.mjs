import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const outcomes = read('src/outcomes.tsx')
const grainient = read('src/grainient-background.tsx')
const css = read('src/v58.css')

test('honestui, motion and lucide-react are dependencies', () => {
  assert.ok(pkg.dependencies.honestui)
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

test('grainient hero motion tuned visible, Victor 29 Dec', () => {
  const exact = {
    color1: "'#4055E8'",
    color2: "'#000000'",
    color3: "'#D7E64B'",
    timeSpeed: '0.62',
    colorBalance: '0.2',
    warpStrength: '1',
    warpFrequency: '7.8',
    warpSpeed: '3.4',
    warpAmplitude: '50',
    blendAngle: '-1',
    blendSoftness: '0.3',
    rotationAmount: '500',
    noiseScale: '2',
    grainAmount: '0.08',
    grainScale: '2.3',
    grainAnimated: 'true',
    contrast: '1.38',
    gamma: '1',
    saturation: '1.42',
    centerX: '0',
    centerY: '0',
    zoom: '0.9',
  }
  for (const [key, value] of Object.entries(exact)) {
    assert.match(grainient, new RegExp(`${key}: ${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},`), key)
  }
  assert.match(grainient, /import\('honestui\/shaders'\)/)
  assert.match(grainient, /mod\.Grainient/)
})

test('grainient is lazy, still on low power, old fluid removed', () => {
  assert.match(grainient, /prefers-reduced-motion: reduce/)
  assert.match(grainient, /saveData/)
  assert.match(grainient, /hardwareConcurrency/)
  assert.match(grainient, /IntersectionObserver/)
  assert.match(grainient, /rootMargin: '240px'/)
  assert.equal((outcomes.match(/<GrainientBackground/g) || []).length, 4)
  assert.match(outcomes, /<section className="outcome-hero">\s*<GrainientBackground className="hero-section-grainient" \/>/)
  assert.doesNotMatch(outcomes, /SilkCanvas|silk-canvas/)
  const recordStart = outcomes.indexOf('<m.aside className="hero-record"')
  const recordEnd = outcomes.indexOf('</m.aside>', recordStart)
  assert.doesNotMatch(outcomes.slice(recordStart, recordEnd), /GrainientBackground/)
  assert.doesNotMatch(outcomes, /FluidBackground|fluid-background/)
  assert.equal(existsSync(new URL('../src/fluid-background.tsx', import.meta.url)), false)
  assert.equal(existsSync(new URL('../src/vendor/fluid', import.meta.url)), false)
  assert.match(outcomes, /hero-record/)
  assert.match(outcomes, /login-identity/)
  assert.match(css, /\.outcome-hero>\.hero-section-grainient/)
  assert.match(css, /\.hero-record\{background-image:url\('\/vendor\/grainient-bluerays-prior\.svg'\)!important/)
  assert.doesNotMatch(css, /\.hero-record>\.grainient-bg/)
  assert.match(css, /\.login-identity>\.grainient-bg/)
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/)
})
