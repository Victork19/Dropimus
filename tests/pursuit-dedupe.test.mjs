import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const executions = readFileSync(new URL('../src/executions.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/v54.css', import.meta.url), 'utf8')

test('pursuit page: one selected pursuit, one status, one next action', () => {
  assert.match(executions, /cmd-pursuit-switcher/)
  assert.match(executions, /page === 'pursuit' \? \[orders\.find/)
  assert.match(executions, /Selected pursuit/)
  assert.equal((executions.match(/cmd-pursuit-action/g) || []).length, 3, 'input, approval and evidence are mutually exclusive branches')
  assert.ok(!executions.includes('Pursuit record</p><span className="cmd-identity-state"'), 'status chip duplicate removed')
  assert.ok(!executions.includes('<RecordComposition columns={['), 'record composition recount removed from Pursuit')
  assert.doesNotMatch(executions, /cmd-record-links/)
  assert.doesNotMatch(executions, /cmd-latest-activity/)
  assert.ok(!/cmd-facts-card[\s\S]{0,500}<dt>Order<\/dt>/.test(executions), 'order id not repeated in facts')
  assert.ok(!/cmd-facts-card[\s\S]{0,500}<dt>Window<\/dt>/.test(executions), 'window not repeated in facts')
})

test('pursuit page: responsive containment and strict palette layer', () => {
  assert.match(css, /@media\(max-width:640px\)/)
  assert.match(css, /grid-template-columns:1fr/)
  assert.match(css, /overflow-wrap:anywhere/)
  assert.match(css, /#4055E8/)
  assert.ok(!/#[0-9a-f]{6}/i.test(css.replaceAll('#4055E8','').replaceAll('#090A0D','').replaceAll('#FFFFFF','').replaceAll('#444444','').replaceAll('#555555','').replaceAll('#666666','')))
})

test('dashboard metric cards: no unexplained decorative UI under the number', () => {
  const library = readFileSync(new URL('../src/library-components.tsx', import.meta.url), 'utf8')
  assert.ok(!library.includes('{children && <footer>'), 'metric card footer slot removed at root')
  assert.ok(!executions.includes('cmd-ticks'), 'batch tick decoration removed')
  assert.ok(!executions.includes("<em style={{ width: pendingCount"), 'approvals bar decoration removed')
})

test('buy more app catalog: no repeated hero, five AI agents, one hire each', () => {
  const v55 = readFileSync(new URL('../src/v55.css', import.meta.url), 'utf8')
  assert.match(executions, /catalog-app-account/)
  assert.match(executions, /variant !== 'app' && <section className="catalog-intro">/)
  assert.equal((executions.match(/className="button catalog-hire"/g) || []).length, 1)
  assert.match(v55, /#4055E8/)
  assert.match(v55, /@media\(max-width:520px\)/)
  assert.match(v55, /\.catalog-app \.catalog-operator h2\{font-size:23px!important/)
  assert.match(v55, /border-radius:0!important;background:transparent!important/)
  assert.doesNotMatch(v55, /border-radius:999|border-radius:50%/)
})

test("approvals policy UI and AI agent naming", async () => {
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const executions = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v56.css", import.meta.url), "utf8");
  assert.match(app + executions, /Five AI agents|AI agent executes/);
  assert.match(executions, /Hire an AI agent/);
  assert.match(executions, /Job Search & Applications/);
  assert.doesNotMatch(app + executions, />Operators<|Hire an operator|Hire this operator|Five operators|Operator working|Operator status|Your operator|your operator|An operator works/);
  assert.match(executions, /of 3 remaining/);
  assert.match(executions, /Reset scope and resume/);
  assert.match(desk, /Buyer decision is primary for exceptions/);
  assert.match(desk, /Emergency override only/);
  assert.doesNotMatch(desk, /Victor override approve/);
  assert.match(css, /cmd-page--approvals \.cmd-row\{[^}]*margin:0/);
});
