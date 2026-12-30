// Victor explicit policy, 30 Dec 2026: public no-login permitted by
// default, browser cursor execution, listed stops only. Sandbox paid
// test shows labelled simulated submitted volume end to end and never
// counts as real paid proof.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { evidenceSummary } from "../src/evidence-summary.js";
import { validateScarAction } from "../worker/scar-layer.js";
import { buildSandboxSimulation, isSandboxOrder } from "../worker/sandbox-simulation.js";

const MIGRATIONS = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((name) => name.endsWith(".sql")).sort();

function makeEnv(bachsKey = "sk_sandbox_test") {
  const db = new DatabaseSync(":memory:");
  for (const name of MIGRATIONS) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  try {
    db.prepare("INSERT OR IGNORE INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-test-capacity', 'agent-test-capacity', 'Capacity Agent', 'worker', 'hash-test-capacity')").run();
    db.prepare("INSERT OR IGNORE INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-test-capacity', 'Capacity Agent', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
    db.prepare("INSERT OR IGNORE INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-test-capacity', 120, 25, 20)").run();
  } catch { /* capacity tables absent */ }
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const info = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(info.changes) } }; }
  }
  const env = {
    DB: { prepare: (sql) => new Statement(sql),
      batch: async (statements) => { const out = []; for (const s of statements) out.push(await s.run()); return out; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery",
    SESSION_SECRET: "test-session-secret", BACHS_API_KEY: bachsKey,
    BACHS_WEBHOOK_SECRET: "test-webhook-secret", FRONTEND_ORIGIN: "https://example.test",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  };
  return { env, db };
}

async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const response = await worker.fetch(new Request(`https://worker.test${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: "https://example.test", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), env);
  const text = await response.text();
  let json = null; try { json = JSON.parse(text); } catch { /* plain */ }
  return { status: response.status, headers: response.headers, json, text };
}

async function hmacHex(text, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const buf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const JOB_PACK = { target_role: "Remote support", target_location: "Remote worldwide", experience_context: "Three years customer support with live chat proof" };

async function checkoutAndPay(env, db, email = "buyer@example.com") {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/1", checkout_id: "chk_sim" });
  try {
    const created = await call(env, "/api/outcomes/checkout", {
      method: "POST", headers: { "cf-ipcountry": "NG" },
      body: { slug: "job-application-operator", name: "Buyer One", email, business: "Buyer School",
        consent: true, windowDays: 7, inputPack: JOB_PACK,
        details: "We hold a list of parent enquiries and follow up by hand today." },
    });
    assert.equal(created.json.ok, true, created.text);
    const session = db.prepare("SELECT payment_reference, provider_reference FROM outcome_checkout_sessions WHERE order_id = ?").get(created.json.id);
    const raw = JSON.stringify({ id: "evt_sim", type: "collection.succeeded",
      data: { checkout_id: session.provider_reference, reference: session.payment_reference, status: "SUCCEEDED", amount: "5000.00", currency: "NGN" } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacHex(`${timestamp}.${raw}`, "test-webhook-secret");
    const hook = await call(env, "/api/webhooks/bachs", { method: "POST", body: raw,
      headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` } });
    assert.equal(hook.status, 200, hook.text);
    return created;
  } finally { globalThis.fetch = originalFetch; }
}

test("sandbox paid test: labelled simulated submitted volume end to end", async () => {
  const { env, db } = makeEnv();
  const created = await checkoutAndPay(env, db);
  assert.equal(created.json.sandbox, true);
  assert.equal(created.json.sandboxLabel, "SANDBOX SIMULATED");
  const order = db.prepare("SELECT status, payment_status, payment_environment FROM outcome_orders WHERE id = ?").get(created.json.id);
  assert.equal(order.payment_status, "Successful");
  assert.equal(order.payment_environment, "sandbox");
  assert.equal(order.status, "proof_ready");
  const batches = db.prepare("SELECT title, items_json FROM outcome_batches WHERE order_id = ?").all(created.json.id);
  assert.equal(batches.length, 1);
  assert.match(batches[0].title, /SANDBOX SIMULATED/);
  const items = JSON.parse(batches[0].items_json);
  assert.ok(items.length >= 1 && items.length <= 5);
  assert.ok(items.every((i) => i.item_status === "submitted"
    && i.access_scenario === "public_no_login"
    && i.destination_terms_status === "unknown"
    && i.simulation?.simulated === true
    && i.simulation?.countsAsRealPaidProof === false
    && i.destination.includes("sandbox.example.org")));
  const proofs = db.prepare("SELECT title, source_label, verification_state, submission_id, verified_at FROM outcome_proof WHERE order_id = ?").all(created.json.id);
  assert.equal(proofs.length, items.length);
  assert.ok(proofs.every((p) => p.source_label === "SANDBOX SIMULATED"
    && p.verification_state === "sandbox_simulated"
    && p.submission_id.startsWith("SANDBOX-SIM-")
    && p.verified_at === null));
  // Evidence submitted count shows the simulated volume, split from real.
  const summary = evidenceSummary([{ id: created.json.id, offerName: "Job Search & Applications",
    sandbox: true, paymentEnvironment: "sandbox",
    proof: proofs.map((p, i) => ({ id: `p${i}`, itemIds: [items[i].id], submissionId: p.submission_id, verificationState: p.verification_state })),
    batches: [{ id: "b1", seq: 1, items }] }]);
  assert.equal(summary.submittedCount, items.length);
  assert.equal(summary.simulatedSubmittedCount, items.length);
  assert.equal(summary.realSubmittedCount, 0);
  // Never supply ledger, never real paid proof.
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM supply_ledger").get().c, 0);
});

test("live paid order never simulates, test email alone never simulates", async () => {
  const { env, db } = makeEnv("sk_live_test");
  const created = await checkoutAndPay(env, db, "buyer@example.com");
  assert.equal(created.json.sandbox, false);
  const order = db.prepare("SELECT status, payment_environment FROM outcome_orders WHERE id = ?").get(created.json.id);
  assert.equal(order.payment_environment, "live");
  assert.notEqual(order.status, "proof_ready");
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_batches WHERE order_id = ? AND title LIKE 'SANDBOX SIMULATED%'").get(created.json.id).c, 0);
  assert.equal(isSandboxOrder({ payment_environment: "live", is_test: 1, email: "buyer@example.com" }), false);
  assert.equal(isSandboxOrder({ payment_environment: "sandbox" }), true);
});

test("simulation volume is bounded and clearly labelled", () => {
  const sim = buildSandboxSimulation({ id: "vo_abcdef0123456789", slug: "job-application-operator" },
    { caps: { submitted: 20 }, floors: { prepared: 2 } });
  assert.equal(sim.count, 5);
  assert.match(sim.batchTitle, /SANDBOX SIMULATED/);
  assert.ok(sim.proofs.every((p) => /never counts as real paid proof/.test(p.detail)));
});

test("scar gates: permission hunt and simulated-as-real are blocked", () => {
  const hunt = validateScarAction("prepare_batch", { items: [
    { access_scenario: "public_no_login", destination_terms_status: "unknown", item_status: "awaiting_terms_check" }] });
  assert.equal(hunt.ok, false);
  assert.ok(hunt.blockers.some((b) => b.scarId === "permission_hunt_public_default"));
  const ready = validateScarAction("prepare_batch", { items: [
    { access_scenario: "public_no_login", destination_terms_status: "unknown", item_status: "approved" }] });
  assert.equal(ready.ok, true);
  const fakeProof = validateScarAction("upload_proof",
    { title: "SANDBOX SIMULATED receipt", detail: "simulated submission" }, { sandbox: false });
  assert.equal(fakeProof.ok, false);
  assert.ok(fakeProof.blockers.some((b) => b.scarId === "sandbox_simulated_as_real_proof"));
});

test("existing awaiting_terms public items heal to ready on Desk read", async () => {
  const { env, db } = makeEnv();
  const login = await call(env, "/api/auth/login", { method: "POST",
    body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(login.status, 200, login.text);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const items = [
    { id: "h1", title: "Role H1", destination: "https://h.example/apply", detail: "Prepared draft",
      access_scenario: "public_no_login", destination_terms_status: "unknown",
      eligibility_status: "eligible", agent_submit_allowed: false, item_status: "awaiting_terms_check" },
    { id: "h2", title: "Role H2", destination: "https://i.example/apply", detail: "Prepared draft",
      access_scenario: "public_no_login", destination_terms_status: "prohibited",
      eligibility_status: "eligible", agent_submit_allowed: false, item_status: "awaiting_terms_check" },
    { id: "h3", title: "Role H3", destination: "https://j.example/apply", detail: "Prepared draft",
      access_scenario: "public_no_login", destination_terms_status: "unknown", captcha: true,
      eligibility_status: "eligible", agent_submit_allowed: false, item_status: "awaiting_terms_check" },
  ];
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, deposit_display, checkout_currency, token_hash, status, payment_status, payment_environment, operator_note)
    VALUES ('vo_heal0000000001','job-application-operator','Job Search & Applications','Buyer','buyer@example.com','School','Details',500000,'NGN 5,000','NGN','hash','in_delivery','Successful','live','3 ready to submit · 3 terms check · 0 replaced.')`).run();
  db.prepare(`INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, items_json)
    VALUES ('batch-heal-1','vo_heal0000000001',1,'Batch','Summary',3,'in_delivery',CURRENT_TIMESTAMP,?)`).run(JSON.stringify(items));
  const queue = await call(env, "/api/outcomes/operator/queue", { headers: { Cookie: cookie } });
  assert.equal(queue.status, 200, queue.text);
  const healed = JSON.parse(db.prepare("SELECT items_json FROM outcome_batches WHERE id = 'batch-heal-1'").get().items_json);
  const byId = Object.fromEntries(healed.map((i) => [i.id, i]));
  assert.equal(byId.h1.item_status, "approved");
  assert.equal(byId.h1.agent_submit_allowed, true);
  assert.match(byId.h1.next_action, /browser cursor/);
  assert.equal(byId.h2.item_status, "awaiting_terms_check", "explicit prohibition never heals to ready");
  assert.equal(byId.h3.item_status, "awaiting_terms_check", "CAPTCHA never heals to ready");
  const note = db.prepare("SELECT operator_note FROM outcome_orders WHERE id = 'vo_heal0000000001'").get().operator_note;
  assert.ok(!note.includes("terms check"), note);
});

test("buyer and Desk copy carry public-default, never unknown-terms parking", () => {
  for (const path of ["../src/App.tsx", "../src/executions.tsx", "../src/desk.tsx"]) {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    assert.ok(!source.includes("Unknown terms do not move"), path);
    assert.ok(!source.includes("Terms unknown means not permitted"), path);
    assert.ok(!source.includes("terms check"), path);
  }
  const doctrine = readFileSync(new URL("../worker/doctrine.js", import.meta.url), "utf8");
  assert.match(doctrine, /browser cursor is the execution route/);
  assert.match(doctrine, /SANDBOX SIMULATED/);
});
