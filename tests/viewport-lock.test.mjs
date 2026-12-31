import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
test('viewport allows zoom for accessibility', () => {
  const html = read('index.html')
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/)
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1|minimum-scale=1/)
  const main = read('src/main.tsx')
  assert.doesNotMatch(main, /viewport-lock/)
  assert.match(main, /accessibility\.css/)
  assert.match(read('src/accessibility.css'), /:focus-visible/)
})
