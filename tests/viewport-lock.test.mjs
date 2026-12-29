import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('viewport meta locks scale on every host serving the shared index', () => {
  const html = read('index.html')
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no/)
})

test('pinch, gesture, ctrl-wheel and zoom shortcuts are guarded without blocking scroll or typing', () => {
  const lock = read('src/viewport-lock.ts')
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) assert.match(lock, new RegExp(type))
  assert.match(lock, /event\.touches\.length > 1/)
  assert.match(lock, /event\.ctrlKey \|\| event\.metaKey/)
  assert.doesNotMatch(lock, /touches\.length >= 1/)
  const main = read('src/main.tsx')
  assert.match(main, /import '\.\/viewport-lock'/)
  assert.match(main, /import '\.\/v75\.css'/)
  assert.match(read('src/v75.css'), /touch-action: manipulation/)
})
