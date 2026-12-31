import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker, { STEP_UP_MAX_AGE_MS, sensitiveDeskMutation } from '../worker/index.js'

const migrations = readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort()
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
async function sha(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
function makeEnv() {
  const db = new DatabaseSync(':memory:')
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'))
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args }
    bind(...args) { return new Statement(this.sql, args) }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null }
    async all() { return { results: db.prepare(this.sql).all(...this.args) } }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } } }
  }
  return { db, env: {
    DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o } },
    ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'correct-horse-battery', SESSION_SECRET: 'test-session-secret',
    BREVO_API_KEY: 'test-brevo', BREVO_SENDER_EMAIL: 'hello@dropimus.com',
    FRONTEND_ORIGIN: 'https://app.dropimus.com', PUBLIC_ORIGIN: 'https://dropimus.com', DESK_ORIGIN: 'https://desk.dropimus.com',
    ASSETS: { fetch: async () => new Response('asset', { status: 404 }) },
  } }
}
async function call(env, path, { method = 'GET', body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://desk.dropimus.com${path}`, {
    method, headers: { 'Content-Type': 'application/json', Origin: 'https://desk.dropimus.com', 'x-dropimus-desk': '1', 'x-dropimus-buyer': '1', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env)
  const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
  return { status: r.status, headers: r.headers, json, text }
}
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function adminCookie(env, db, authAgeMs) {
  const jti = `jti-${authAgeMs}-${Math.random()}`
  db.prepare('INSERT INTO admin_sessions (jti, expires_at) VALUES (?, ?)')
    .run(jti, new Date(Date.now() + 86400000).toISOString())
  const payload = b64(new TextEncoder().encode(JSON.stringify({
    sub: 'admin', jti, iat: Date.now() - authAgeMs, authAt: Date.now() - authAgeMs, exp: Date.now() + 86400000 })))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))
  return `dropimus_desk_session=${payload}.${sig}`
}

test('step-up: 15 minutes, deny by default for Desk and doctrine mutations', async () => {
  assert.equal(STEP_UP_MAX_AGE_MS, 15 * 60 * 1000)
  const post = (path) => sensitiveDeskMutation(new Request(`https://desk.dropimus.com${path}`, { method: 'POST' }), path)
  for (const path of ['/api/doctrine/control', '/api/executions/catalog', '/api/settings', '/api/invoices',
    '/api/desk/refunds/initiate', '/api/desk/operators', '/api/agents', '/api/agents/scope', '/api/approvals',
    '/api/scholarships/admin/refund', '/api/desk/brand-new-mutation', '/api/executions/operator/update']) {
    assert.equal(post(path), true, path)
  }
  for (const path of ['/api/auth/login', '/api/auth/step-up', '/api/webhooks/bachs',
    '/api/executions/account/support-cases', '/api/executions/checkout', '/api/scholarships/checkout']) {
    assert.equal(post(path), false, path)
  }
  const { env, db } = makeEnv()
  const stale = await adminCookie(env, db, 16 * 60 * 1000)
  for (const [path, body] of [['/api/doctrine/control', { action: 'pause_agent', agent_id: 'nobody' }],
    ['/api/executions/catalog', { action: 'support_case_status', id: 'x', status: 'open' }],
    ['/api/agents/scope', { id: 'scope-agent', operator_scope: 'all' }],
    ['/api/desk/brand-new-mutation', {}]]) {
    const r = await call(env, path, { method: 'POST', body, headers: { Cookie: stale } })
    assert.equal(r.status, 403, path)
    assert.equal(r.json.code, 'step_up_required', path)
  }
  const fresh = await adminCookie(env, db, 60 * 1000)
  const allowed = await call(env, '/api/doctrine/control', { method: 'POST',
    body: { action: 'pause_agent', agent_id: 'nobody' }, headers: { Cookie: fresh } })
  assert.notEqual(allowed.json?.code, 'step_up_required', 'fresh confirmation passes the gate')
  const me = await call(env, '/api/auth/me', { headers: { Cookie: stale } })
  assert.equal(me.json.stepUpFresh, false)
})

test('support thread: scholarship link, Desk reply email, buyer reply, resolution email, reopen', async () => {
  const { env, db } = makeEnv()
  const emails = []
  const realFetch = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('brevo.com')) { emails.push(JSON.parse(init.body)); return Response.json({ messageId: 'msg_support' }) }
    return realFetch(url, init)
  }
  try {
    db.prepare("INSERT INTO buyer_accounts (id, email, name, password_hash, password_salt) VALUES ('buyer_s','buyer@example.com','Buyer','x','y')").run()
    db.prepare('INSERT INTO buyer_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
      .run(await sha('buyer-token'), 'buyer_s', new Date(Date.now() + 86400000).toISOString())
    db.prepare(`INSERT INTO scholarship_orders (id, feasibility_id, email, name, amount_minor, currency, status, environment, payment_reference, product_id)
      VALUES ('sch_support_1','feas_s','buyer@example.com','Buyer',490000,'NGN','paid','sandbox','drp_sch_support','database')`).run()
    const buyer = { Cookie: 'dropimus_buyer=buyer-token' }
    const created = await call(env, '/api/executions/account/support-cases', { method: 'POST', headers: buyer,
      body: { category: 'csv', message: 'My CSV email never arrived after payment.' } })
    assert.equal(created.status, 201, created.text)
    assert.equal(created.json.case.scholarshipOrderId, 'sch_support_1', 'csv case links the scholarship order')
    const caseId = created.json.case.id

    const admin = { Cookie: await adminCookie(env, db, 60 * 1000) }
    const deskList = await call(env, '/api/executions/catalog', { headers: admin })
    assert.equal(deskList.json.supportUnread, 1, 'open case counts toward the Desk badge')
    assert.equal(deskList.json.supportCases[0].scholarshipOrderId, 'sch_support_1')

    const replied = await call(env, '/api/executions/catalog', { method: 'POST', headers: admin,
      body: { action: 'support_case_reply', id: caseId, message: 'Resent your CSV link. Check spam, then reply here.' } })
    assert.equal(replied.json.ok, true, replied.text)
    assert.equal(replied.json.emailSent, true)
    assert.equal(emails.length, 1)
    assert.match(emails[0].subject, /reply on your case/)
    assert.match(emails[0].textContent, /sch_support_1/)

    const buyerList = await call(env, '/api/executions/account/support-cases', { headers: buyer })
    assert.equal(buyerList.json.cases[0].replies.length, 1, 'Desk reply is buyer visible')
    assert.equal(buyerList.json.cases[0].replies[0].author, 'desk')
    assert.equal(buyerList.json.unread, 1)

    const buyerReply = await call(env, '/api/executions/account/support-cases/reply', { method: 'POST', headers: buyer,
      body: { id: caseId, message: 'Found it in spam, thank you.' } })
    assert.equal(buyerReply.status, 201, buyerReply.text)
    const deskList2 = await call(env, '/api/executions/catalog', { headers: admin })
    assert.equal(deskList2.json.supportCases[0].unread, 1, 'buyer reply is unread in Desk')
    assert.equal(deskList2.json.supportCases[0].replies.length, 2)

    const resolved = await call(env, '/api/executions/catalog', { method: 'POST', headers: admin,
      body: { action: 'support_case_status', id: caseId, status: 'resolved' } })
    assert.equal(resolved.json.emailSent, true, 'resolution emails the buyer')
    assert.match(emails.at(-1).subject, /resolved/)

    await call(env, '/api/executions/account/support-cases/reply', { method: 'POST', headers: buyer,
      body: { id: caseId, message: 'Actually the link expired again.' } })
    const reopened = db.prepare('SELECT status FROM support_cases WHERE id = ?').get(caseId)
    assert.equal(reopened.status, 'open', 'buyer reply reopens a resolved case')
  } finally { globalThis.fetch = realFetch }
})

test('cookies are Lax and logout clears PII storage in source', async () => {
  const { env } = makeEnv()
  const login = await call(env, '/api/auth/login', { method: 'POST',
    body: { email: 'admin@example.com', password: 'correct-horse-battery' } })
  assert.match(login.headers.get('set-cookie') || '', /SameSite=Lax/)
  assert.doesNotMatch(read('worker/index.js') + read('worker/executions.js'), /SameSite=None/)
  const executions = read('src/executions.tsx')
  assert.match(executions, /clearPiiStorage\(\)/)
  assert.match(read('src/storage-privacy.ts'), /PII_DRAFT_TTL_MS = 7/)
  assert.match(executions, /readExpiring/)
  assert.match(read('src/scholarships.tsx'), /writeExpiring\(sessionStorage, 'drp_scholarship_intake'/)
})

test('frontend gates: lazy executions, modal trap, Desk support section, no em dash in Desk', () => {
  assert.match(read('src/App.tsx'), /ExecutionsPage = lazy/)
  assert.doesNotMatch(read('src/App.tsx'), /import \{ ExecutionsPage \}/)
  const desk = read('src/desk.tsx')
  assert.doesNotMatch(desk, /—|–/, 'no em or en dash anywhere in Desk source')
  assert.match(desk, /function SupportView/)
  assert.match(desk, /supportUnread/)
  assert.match(desk, /useModalFocus/)
  assert.match(read('src/scholarships.tsx'), /useModalFocus/)
  assert.match(read('src/modal-focus.ts'), /Escape/)
  assert.match(read('src/modal-focus.ts'), /opener\.focus/)
  assert.match(read('src/executions.tsx'), /support-cases\/reply/)
})

test('docs and CI gates: draft legal labels, counts, bundle, audit', () => {
  for (const file of ['docs/csv-licence.md', 'docs/partner-agreement.md', 'docs/partner-pack-one-page.md',
    'docs/refund-policy.md', 'docs/operator-data-handling-terms.md']) {
    assert.match(read(file).slice(0, 400), /DRAFT/, file)
  }
  assert.match(read('docs/legal-identity.md').slice(0, 400), /PLACEHOLDERS ONLY/)
  const ci = read('.github/workflows/ci.yml')
  for (const step of ['npm test', 'npm run build', 'check-bundle', 'check-counts', 'npm audit']) assert.match(ci, new RegExp(step.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(read('docs/launch-checklist.md'), /Loop 2 implemented/)
  assert.match(read('docs/launch-checklist.md'), /Still owner decisions/)
})
