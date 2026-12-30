import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const desk = readFileSync(new URL('../src/desk.tsx', import.meta.url), 'utf8')
const pill = readFileSync(new URL('../src/status-pill.tsx', import.meta.url), 'utf8')
const pillCss = readFileSync(new URL('../src/status-pill.css', import.meta.url), 'utf8')
const v84 = readFileSync(new URL('../src/v84.css', import.meta.url), 'utf8')

test('Account keeps top-right Buy more and removes the in-card duplicate', () => {
  assert.match(executions, /page === 'account' && <StatusPill tone="primary" href="#\/dashboard\/marketplace">Buy more<\/StatusPill>/)
  const account = executions.slice(executions.indexOf("page === 'account' && <section"))
  assert.doesNotMatch(account.slice(0, 900), /Buy more executions/)
  assert.match(account.slice(0, 900), /Get help/)
})

test('duplicate CTA audit: overview empty state and Desk invoices do not repeat header actions', () => {
  assert.match(executions, /page !== 'overview' && <a className="cmd-approve" href="#\/dashboard\/marketplace">Buy an execution<\/a>/)
  assert.equal((desk.match(/>New invoice</g) || []).length, 1)
  assert.doesNotMatch(desk, /Create first invoice|＋ New invoice/)
})

test('one StatusPill component owns waiting, header, state and Desk status shape', () => {
  assert.match(pill, /export function StatusPill/)
  assert.match(pillCss, /\.drp-status-pill\{[^}]*min-height:40px[^}]*padding:9px 14px[^}]*border-radius:999px/)
  assert.match(executions, /<StatusPill tone="action" href="#\/dashboard\/approvals">\{pendingActionCount\} waiting on you<\/StatusPill>/)
  assert.match(executions, /<StatusPill tone=\{pendingActionCount \? 'action' : 'neutral'\}>/)
  assert.doesNotMatch(executions, /cmd-head-status|cmd-head-buy/)
  assert.doesNotMatch(desk, /className=\{`status |className="status/)
  assert.ok((desk.match(/<StatusPill/g) || []).length >= 9)
})

test('Approvals header does not duplicate the waiting count in subtitle', () => {
  assert.match(executions, /approvals: \{ kicker: 'Only when needed', title: 'Decisions', sub: pendingActionCount \? 'Only restricted steps are waiting\. Public work continues\.'/)
  assert.doesNotMatch(executions, /Nothing sends without/)
  assert.equal((executions.match(/Nothing sends without approval\./g) || []).length, 0)
})

test('dashboard View availability stays in authenticated dashboard shell', () => {
  assert.match(executions, /#\/dashboard\/marketplace\/execution\/\$\{offer\.slug\}/)
  assert.match(executions, /marketplaceRoute\.kind === 'detail'/)
  assert.match(executions, /<DetailPage offer=\{offer\} currencyNote=\{currencyNote\} onNavigate=\{onNavigate\} variant="app" accountEmail=\{account\.email\} \/>/)
  assert.match(executions, /inApp \? '← Back to Buy more'/)
  assert.match(executions, /#\/dashboard\/marketplace\/start\/\$\{offer\.slug\}/)
  assert.doesNotMatch(executions, /canonicalExecutionUrl\(offer, variant === 'app'/)
})

test('dashboard outbound help preserves the dashboard tab', () => {
  assert.match(executions, /href=\{`\$\{site\}\/contact`\} target="_blank" rel="noopener noreferrer"><CmdIcon name="help" \/><span>Help<\/span>/)
  assert.match(executions, /href="https:\/\/dropimus\.com\/contact" target="_blank" rel="noopener noreferrer">Get help/)
})

test('How it works text owns the full second grid column', () => {
  assert.match(executions, /<li><div><b>Choose a scope<\/b><span>Discovery, preparation, managed execution or monitoring/)
  assert.match(v84, /\.execution-process li\{[^}]*grid-template-columns:44px minmax\(0,1fr\)!important[^}]*writing-mode:horizontal-tb!important/)
  assert.match(v84, /\.execution-process li>div\{min-width:0;width:100%;writing-mode:horizontal-tb!important\}/)
})

test('approval details send shows clean Sent toast with integrated check and auto-dismiss', () => {
  assert.match(executions, /title: 'Sent', detail: 'Your AI agent has your details\.'/)
  assert.match(executions, /title: decision === 'approve' \? 'Approved' : 'Sent back'/)
  assert.match(executions, /packNotice\.type === 'success' \? <Check \/>/)
  assert.match(executions, /setTimeout\(\(\) => setPackNotice\(null\), packNotice\.type === 'error' \? 8000 : 5000\)/)
  assert.match(executions, /onMouseEnter=\{\(\) => setToastPaused\(true\)\}/)
  assert.match(executions, /aria-label="Dismiss notification"/)
})

test('consistent card gaps on every dashboard page', () => {
  assert.match(v84, /--drp-card-gap:18px/)
  assert.match(v84, /\.buyer-app \.cmd-page>\*\+\*\{margin-top:var\(--drp-card-gap\)!important\}/)
  assert.match(v84, /\.buyer-app \.cmd-stream,\.buyer-app \.cmd-pursuit-detail\{[^}]*display:grid!important;gap:var\(--drp-card-gap\)!important/)
  assert.match(v84, /@media\(max-width:640px\)\{\.buyer-app\{--drp-card-gap:16px\}\}/)
})
