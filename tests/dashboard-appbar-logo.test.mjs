import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('dashboard app bar logo has explicit responsive size', async () => {
  const css = await readFile(new URL('../src/v118.css', import.meta.url), 'utf8')
  assert.match(css, /\.buyer-app \.cmd-brand \.mark,[\s\S]*height:34px!important/)
  assert.match(css, /@media\(max-width:760px\)[\s\S]*\.buyer-app \.cmd-brand \.mark,[\s\S]*height:30px!important/)
  assert.match(css, /\.buyer-app \.cmd-bar\{[\s\S]*min-height:64px!important/)
})
