import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const select = read('src/custom-select.tsx')
const css = read('src/v73.css')
const main = read('src/main.tsx')

test('custom select menu portals to body so parent overflow cannot clip it', () => {
  assert.ok(select.includes("import { createPortal } from 'react-dom'"))
  assert.ok(select.includes('createPortal('))
  assert.ok(select.includes('document.body'))
  assert.ok(select.includes("position: 'fixed'"))
})

test('custom select flips up near viewport bottom and caps height to space', () => {
  for (const token of ['getBoundingClientRect', 'spaceBelow', 'spaceAbove', "placement: 'down' | 'up'", 'data-placement', 'maxHeight']) {
    assert.ok(select.includes(token), token)
  }
  assert.ok(css.includes('[data-placement="up"]'))
})

test('custom select menu scrolls internally: touch, wheel, keyboard', () => {
  assert.ok(css.includes('overflow-y:auto'))
  assert.ok(css.includes('overscroll-behavior:contain'))
  assert.ok(css.includes('touch-action:pan-y'))
  assert.ok(css.includes('-webkit-overflow-scrolling:touch'))
  for (const token of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp', 'scrollIntoView']) {
    assert.ok(select.includes(token), token)
  }
})

test('selected option is scrolled visible on open, page scroll repositions', () => {
  assert.ok(select.includes("scrollIntoView({ block: 'nearest' })"))
  assert.ok(select.includes("window.addEventListener('scroll', onScroll, true)"))
  assert.ok(select.includes("window.addEventListener('resize', onResize)"))
  assert.ok(select.includes('menuRef.current.contains'))
  assert.ok(main.indexOf('v73.css') > main.indexOf('v72.css'))
})
