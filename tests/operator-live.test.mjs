import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
async function sha(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; }
  }
  return { db, env: {
    DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}

test("operator live is Desk only and shows exact approval wait, CAPTCHA encounter, age, unblock, blockers and proof", async () => {
  const { env, db } = makeEnv();
  const now = new Date().toISOString();
  const prepared = new Date(Date.now() - 42 * 60000).toISOString();
  const expires = new Date(Date.now() + 60 * 60000).toISOString();
  db.prepare(`INSERT INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at)
    VALUES ('agent-live', 'Jacky', 'connected', ?, ?, ?)`)
    .run(now, now, now);
  const pack = { target_role: "Full-stack engineer", target_location: "Remote worldwide", experience_context: "Five years Python FastAPI React" };
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, status, payment_status, token_hash, paid_at, window_days, input_pack_status, input_pack_json, assigned_agent_id, assigned_agent_name, claimed_at, lease_expires_at, last_progress_at, operator_note)
    VALUES ('drp_live000001', 'job-application-operator', 'Job Search & Applications', 'Buyer Name', 'buyer@example.com', 'Pursuit', 'Private brief', 500000, 'NGN', 'awaiting_approval', 'Successful', ?, CURRENT_TIMESTAMP, 7, 'complete', ?, 'agent-live', 'Jacky', ?, ?, ?, 'Restricted account step')`)
    .run(await sha("token"), JSON.stringify(pack), prepared, expires, prepared);
  const items = [
    { id: "item-1", title: "Restricted role", destination: "example.com", item_status: "awaiting_customer_auth", access_scenario: "account_based", outcome_reason: "Buyer sign-in required", next_action: "Buyer signs in and submits prepared sections", outcome_at: prepared },
    { id: "item-2", title: "Public role", destination: "jobs.example.com", item_status: "approved", access_scenario: "public_no_login" },
  ];
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, agent_id, agent_name, prepared_at, items_json, items_hash, approval_expires_at)
    VALUES ('batch-live', 'drp_live000001', 1, 'Restricted roles', 'Exact approval', 2, 'awaiting_approval', 'agent-live', 'Jacky', ?, ?, 'hash-live', ?)`)
    .run(prepared, JSON.stringify(items), expires);
  const captchaAt = new Date(Date.now() - 18 * 60000).toISOString();
  const captchaItems = [
    { id: "captcha-item-1", title: "Public role behind CAPTCHA", destination: "careers.example.com/apply/123", item_status: "awaiting_customer_action", access_scenario: "public_no_login", captcha: true, outcome_reason: "CAPTCHA appeared on the exact application form after the prepared answers were entered.", next_action: "Buyer opens careers.example.com/apply/123, completes the CAPTCHA themselves, then confirms Done I submitted in Dropimus.", outcome_at: captchaAt },
    { id: "captcha-other-1", title: "Other public role", destination: "jobs.example.com/456", item_status: "approved", access_scenario: "public_no_login" },
  ];
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, agent_id, agent_name, prepared_at, items_json, items_hash, approval_expires_at)
    VALUES ('batch-captcha', 'drp_live000001', 0, 'Public applications first', 'CAPTCHA exact item', 2, 'closed', 'agent-live', 'Jacky', ?, ?, 'hash-captcha', ?)`)
    .run(captchaAt, JSON.stringify(captchaItems), expires);
  db.prepare(`INSERT INTO outcome_proof (id, order_id, title, detail, link, batch_id, submission_id, verification_state, created_at)
    VALUES ('proof-live', 'drp_live000001', 'Submitted public role', 'Receipt recorded', 'https://example.com/receipt', 'batch-live', 'sub-live', 'receipt_verified', ?)`)
    .run(prepared);

  const unauth = await call(env, "/api/desk/operator-live");
  assert.equal(unauth.status, 403, unauth.text);

  const login = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(login.status, 200, login.text);
  const cookie = { Cookie: login.headers.get("set-cookie").split(";")[0] };
  await call(env, "/api/agents", { headers: cookie });
  db.prepare(`UPDATE mcp_agents SET current_action = 'Waiting approval', last_method = 'tools/call:prepare_batch', last_work_action = 'prepare_batch', last_work_order_id = 'drp_live000001', last_work_at = ?, current_order_id = 'drp_live000001', current_batch_title = 'Restricted roles', current_batch_status = 'awaiting_approval' WHERE id = 'agent-live'`).run(prepared);
  // Slice D: presence is cached briefly (5s); heartbeat and Desk
  // mutations invalidate it, but this direct DB seed bypasses both, so
  // advance the clock past the TTL before reading operator live.
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  mock.timers.tick(6000);
  const live = await call(env, "/api/desk/operator-live", { headers: cookie });
  mock.timers.reset();
  assert.equal(live.status, 200, live.text);
  assert.equal(live.json.summary.waitingApproval, 1);
  const agent = live.json.agents.find((a) => a.id === "agent-live");
  assert.match(agent.currentlyDoing, /Waiting approval/);
  assert.equal(agent.assignment.orderId, "drp_live000001");
  assert.equal(agent.assignment.execution, "Job Search & Applications");
  assert.equal(agent.waitingApproval.exactApprovalNeeded[0].title, "Restricted role");
  assert.ok(agent.waitingApproval.ageSeconds >= 42 * 60);
  assert.match(agent.waitingApproval.unblockAction, /buyer approves or rejects/i);
  assert.equal(agent.waitingApproval.deliveryContinues, true);
  assert.equal(agent.blockers.length, 1);
  assert.equal(live.json.summary.captchaEncounters, 1);
  assert.equal(live.json.summary.agentsWithCaptcha, 1);
  assert.equal(agent.captchaEncounters.length, 1);
  assert.equal(agent.captchaEncounters[0].execution, "Job Search & Applications");
  assert.equal(agent.captchaEncounters[0].orderId, "drp_live000001");
  assert.equal(agent.captchaEncounters[0].batchId, "batch-captcha");
  assert.equal(agent.captchaEncounters[0].itemId, "captcha-item-1");
  assert.equal(agent.captchaEncounters[0].destination, "careers.example.com/apply/123");
  assert.equal(agent.captchaEncounters[0].state, "encountered");
  assert.ok(agent.captchaEncounters[0].ageSeconds >= 18 * 60);
  assert.match(agent.captchaEncounters[0].unblockAction, /completes the CAPTCHA themselves/i);
  assert.equal(agent.captchaEncounters[0].deliveryContinues, true);
  assert.ok(agent.captchaEncounters[0].otherWorkCount >= 1);
  assert.match(agent.captchaEncounters[0].otherWorkAction, /continues .* other permitted/i);
  assert.equal(agent.assignment.captchaEncounters[0].itemId, "captcha-item-1");
  assert.equal(agent.assignment.proof.latest[0].submissionId, "sub-live");
  assert.equal(agent.lastAction.action, "prepare_batch");
  assert.ok(!live.text.includes("buyer@example.com"));
  assert.ok(!live.text.includes("Private brief"));
});

test("Desk operator live page preserves design language and approval unblock action", () => {
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/control-room.css", import.meta.url), "utf8");
  assert.match(desk, /Needs you/);
  assert.match(desk, /Waiting approval/);
  assert.match(desk, /exactApprovalNeeded/);
  assert.match(desk, /CAPTCHA encounters/);
  assert.match(desk, /Health notices/);
  assert.match(desk, /healthNotice/);
  assert.match(desk, /CAPTCHA encountered/);
  assert.match(desk, /captchaEncounters/);
  assert.match(desk, /otherWorkAction/);
  assert.match(desk, /Open requests|Clear in Requests/);
  assert.match(css, /operator-approval-wait/);
  assert.match(css, /operator-captcha-wait/);
  assert.match(css, /var\(--acid\)/);
});
