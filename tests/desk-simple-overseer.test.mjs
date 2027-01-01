import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort())
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const info = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(info.changes) } }; }
  }
  return { db, env: {
    DB: { prepare: (sql) => new Statement(sql), batch: async (s) => { const o = []; for (const x of s) o.push(await x.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery",
    SESSION_SECRET: "test-secret-for-desk-simple-overseer-123456",
    FRONTEND_ORIGIN: "https://desk.dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const response = await worker.fetch(new Request(`https://worker.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await response.text(); let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: response.status, headers: response.headers, json, text };
}

test("Desk overseer assigns, reassigns, unassigns and clears CAPTCHA", async () => {
  const { env, db } = makeEnv();
  const login = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(login.status, 200, login.text);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const issue = async (name) => {
    const r = await call(env, "/api/agents/credentials", { method: "POST", headers: { Cookie: cookie }, body: { name, role: "worker", operator_scope: "all" } });
    assert.equal(r.status, 200, r.text); return r.json.agent_id;
  };
  const jacky = await issue("Jacky"); const beans = await issue("Beans");
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, status, payment_status, token_hash, deposit_display, pilot_display)
    VALUES ('drp_simple123','job-search','Job Search','Buyer','buyer@example.com','Buyer','Apply for roles',500000,'NGN','queued','Successful','x','NGN 5,000','NGN 5,000')`).run();
  const items = [{ id: "item-1", title: "Apply role", destination: "https://example.com/apply", detail: "Submit", captcha: true,
    risk: { captcha: true }, agent_submit_allowed: false, item_status: "awaiting_customer_action" }];
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('batch-1','drp_simple123',1,'Batch','Summary',1,'in_delivery',CURRENT_TIMESTAMP,?)`).run(JSON.stringify(items));

  const denied = await call(env, "/api/desk/assign-agent", { method: "POST", body: { orderId: "drp_simple123", agentId: jacky } });
  assert.equal(denied.status, 403, denied.text);
  const assigned = await call(env, "/api/desk/assign-agent", { method: "POST", headers: { Cookie: cookie }, body: { orderId: "drp_simple123", agentId: jacky } });
  assert.equal(assigned.status, 200, assigned.text);
  assert.equal(assigned.json.assignment.agentId, jacky);
  const reassigned = await call(env, "/api/desk/assign-agent", { method: "POST", headers: { Cookie: cookie }, body: { orderId: "drp_simple123", agentId: beans } });
  assert.equal(reassigned.json.previousAgentId, jacky);
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id='drp_simple123'").get().assigned_agent_id, beans);

  const cleared = await call(env, "/api/desk/captcha-unblock", { method: "POST", headers: { Cookie: cookie },
    body: { orderId: "drp_simple123", batchId: "batch-1", itemId: "item-1" } });
  assert.equal(cleared.status, 200, cleared.text);
  const saved = JSON.parse(db.prepare("SELECT items_json FROM outcome_batches WHERE id='batch-1'").get().items_json)[0];
  assert.equal(saved.captcha, false); assert.equal(saved.risk.captcha, false);
  assert.equal(saved.item_status, "approved"); assert.equal(saved.agent_submit_allowed, true);

  const unassigned = await call(env, "/api/desk/assign-agent", { method: "POST", headers: { Cookie: cookie }, body: { orderId: "drp_simple123", agentId: null } });
  assert.equal(unassigned.json.assignment, null);
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id='drp_simple123'").get().assigned_agent_id, null);
});

test("Desk home is Requests, internal concepts collapsed, polling unchanged", () => {
  const desk = read("src/desk.tsx");
  assert.match(desk, /useState<DeskView>\('executions'\)/);
  assert.match(desk, />Requests <b>/);
  assert.match(desk, />Needs you</);
  assert.match(desk, /desk-nav-more/);
  assert.match(desk, /Capacity and time settings/);
  assert.match(desk, /Mark CAPTCHA cleared/);
  assert.match(desk, /Choose the agent/);
  assert.doesNotMatch(desk, /One-pool capacity/);
  assert.doesNotMatch(desk, /Live AI activity/);
  assert.match(desk, /120000/);
});
