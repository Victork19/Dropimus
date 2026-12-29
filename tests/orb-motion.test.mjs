import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const executions = await readFile(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const css = await readFile(new URL('../src/v34.css', import.meta.url), 'utf8')
const engine = await readFile(new URL('../src/vendor/horizonx/plasma-orb.engine.js', import.meta.url), 'utf8')

test('login orb flows internally at calm idle and landing has no orb', () => {
  const idleOrbs = executions.match(/<PlasmaOrb state="idle"[^>]+>/g) || []
  assert.equal(idleOrbs.length, 1)
  assert.doesNotMatch(executions, /hero-record-orb/)
  for (const orb of idleOrbs) {
    assert.match(orb, /energy=\{0\.54\}/)
    assert.match(orb, /swirl=\{0\.4\}/)
    assert.match(orb, /speed=\{0\.72\}/)
    assert.doesNotMatch(orb, /\bpaused\b/)
    assert.match(orb, /interactive=\{false\}/)
  }
})

test('dashboard orb is calm unless truthfully working, then stronger and faster', () => {
  assert.match(executions, /state\.state === 'working'[\s\S]*?energy: 0\.86, swirl: 1, glow: 0\.58, speed: 1\.35, center: '#4055E8'[\s\S]*?plasma: '#D7E64B', accent: '#FFFFFF'/)
  assert.match(executions, /state\.state === 'waiting_approval'[\s\S]*?energy: 0\.56, swirl: 0\.34, glow: 0\.4, speed: 0\.68/)
  assert.match(executions, /energy: 0\.52, swirl: 0\.38, glow: 0\.42, speed: 0\.66/)
  assert.doesNotMatch(executions, /paused=\{state\.state !== 'working'\}/)
})

test('orb shell stays stationary and reduced motion stops internal time', () => {
  assert.match(css, /\.hero-record-orb,\.login-orb,\.cmd-operator-orb\{[^}]*animation:none!important;[^}]*transform:none!important;/)
  assert.match(engine, /const running = \(\) => values\.animate && values\.speed > 0 && !reducedMotion\.matches/)
  assert.match(engine, /if \(run\) \{\s*cur\.time \+=/)
  assert.match(engine, /cur\.spin \+=/)
})
