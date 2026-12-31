import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/v118.css', import.meta.url), 'utf8')

test('Desk password step-up is a closable modal sheet, not an inline panel', () => {
  assert.match(desk, /className="desk-stepup-backdrop"/)
  assert.match(desk, /className="desk-stepup-sheet"[^>]*role="dialog"[^>]*aria-modal="true"/)
  assert.match(desk, /aria-label="Close password confirmation"/)
  assert.match(desk, /event\.target === event\.currentTarget\) closeStepUp\(\)/)
  assert.match(desk, /event\.key === 'Escape'\) closeStepUp\(\)/)
  assert.match(desk, /document\.body\.style\.overflow = 'hidden'/)
  assert.doesNotMatch(desk, /className="inline-form desk-panel" onSubmit=\{submitStepUp\}/)
})

test('step-up sheet is sized, scrollable and above Desk chrome', () => {
  assert.match(css, /\.desk-stepup-backdrop\{[^}]*position:fixed;inset:0;z-index:1200/)
  assert.match(css, /\.desk-stepup-sheet\{[^}]*width:min\(460px,100%\);max-height:calc\(100dvh - 40px\);overflow-y:auto/)
  assert.match(css, /@media\(max-width:640px\)\{[^}]*\.desk-stepup-backdrop\{place-items:end center;padding:12px\}/)
  assert.match(css, /\.desk-stepup-sheet\{[^}]*max-height:calc\(100dvh - 24px\)/)
})

test('Desk toast and connect controls cannot stretch into a black slab', () => {
  assert.match(css, /\.desk-shell \.dropimus-toast,\.desk-shell \.desk-toast\{[^}]*max-height:min\(40dvh,320px\);overflow-y:auto/)
  assert.match(css, /\.desk-shell \.connect-agent-body label\.agent-scope-option\{display:flex!important\}/)
  assert.match(css, /agent-scope-option input\[type="checkbox"\]\{[^}]*width:17px!important;[^}]*height:17px!important;[^}]*max-height:17px/)
  assert.match(css, /label\.connect-url input\{[^}]*height:52px;min-height:52px;max-height:52px/)
})
