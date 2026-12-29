import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const executions = read('src/executions.tsx')
const grainient = read('src/grainient-background.tsx')
const css = read('src/v58.css')

test('honestui, motion and lucide-react are dependencies', () => {
  assert.ok(pkg.dependencies.honestui)
  assert.ok(pkg.dependencies.motion)
  assert.ok(pkg.dependencies['lucide-react'])
})

test('motion is lazy, reduced-motion aware, used in app bar and dashboard', () => {
  assert.match(executions, /LazyMotion features=\{loadMotionFeatures\}/)
  assert.match(executions, /MotionConfig reducedMotion="user"/)
  assert.match(executions, /m\.a .*whileTap/)
  assert.match(executions, /m\.main key=\{page\}/)
  assert.match(executions, /m\.button .*cmd-approve/)
  assert.match(read('src/motion-features.ts'), /domAnimation/)
})

test('lucide icons replace hand-drawn dashboard icons', () => {
  assert.match(executions, /from 'lucide-react'/)
  assert.match(executions, /shield: ShieldCheck/)
  assert.match(executions, /grid: LayoutGrid/)
  assert.doesNotMatch(executions, /const paths = \{/)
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
  assert.equal((executions.match(/<GrainientBackground/g) || []).length, 4)
  assert.match(executions, /<section className="execution-hero">\s*<GrainientBackground className="hero-section-grainient" \/>/)
  assert.doesNotMatch(executions, /SilkCanvas|silk-canvas/)
  const recordStart = executions.indexOf('<m.aside className="hero-record"')
  const recordEnd = executions.indexOf('</m.aside>', recordStart)
  assert.doesNotMatch(executions.slice(recordStart, recordEnd), /GrainientBackground/)
  assert.doesNotMatch(executions, /FluidBackground|fluid-background/)
  assert.equal(existsSync(new URL('../src/fluid-background.tsx', import.meta.url)), false)
  assert.equal(existsSync(new URL('../src/vendor/fluid', import.meta.url)), false)
  assert.match(executions, /hero-record/)
  assert.match(executions, /login-identity/)
  assert.match(css, /\.execution-hero>\.hero-section-grainient/)
  assert.match(css, /\.hero-record\{background-image:url\('\/vendor\/grainient-bluerays-prior\.svg'\)!important/)
  assert.doesNotMatch(css, /\.hero-record>\.grainient-bg/)
  assert.match(css, /\.login-identity>\.grainient-bg/)
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/)
})
