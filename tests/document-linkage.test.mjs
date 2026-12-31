import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement { constructor(sql, args = []) { this.sql = sql; this.args = args; } bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; } }
  return { db, env: { DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    BACHS_API_KEY: "sk_sandbox_test", VALUE_SEQUENCE_HOLDS: '0', BACHS_WEBHOOK_SECRET: "test-webhook-secret",
    R2_ACCOUNT_ID: "a".repeat(32), R2_BUCKET: "dropimus-private", R2_ACCESS_KEY_ID: "test-key-id", R2_SECRET_ACCESS_KEY: "test-secret-key",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) } } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, { method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "cf-ipcountry": "NG", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
function seedOrder(db, id, accountId) {
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency,
    status, payment_status, payment_reference, token_hash, paid_at, window_days, input_pack_json, input_pack_status, account_id)
    VALUES (?, 'job-application-operator', 'Job Search & Applications', 'Buyer', 'buyer@real.test', 'Jobs',
    'Remote roles.', 500000, 'NGN', 'queued', 'Successful', ?, 'hash', CURRENT_TIMESTAMP, 7, ?, 'complete', ?)`)
    .run(id, `ref_${id}`, JSON.stringify({ target_role: "Remote support", target_location: "Remote", experience_context: "Three years remote support experience" }), accountId);
}

test("Legacy CV confirmed before Phase 0 stays linked on existing duplicate order and MCP downloadable, no re-upload", async () => {
  const { env, db } = makeEnv();
  await call(env, "/api/outcomes/offers");
  db.prepare("INSERT INTO buyer_accounts (id, email, name, password_hash, password_salt) VALUES ('acct_cv','buyer@real.test','Buyer','h','s')").run();
  seedOrder(db, "drp_cvorder00001", "acct_cv");
  seedOrder(db, "drp_cvorder00002", "acct_cv");
  const key = "orders/drp_cvorder00001/input/123e4567-e89b-12d3-a456-426614174000-CV.pdf";
  db.prepare(`INSERT INTO buyer_document_uploads (id, order_id, account_id, storage_key, file_name, mime_type, file_size_bytes, content_sha256, status)
    VALUES ('doc_cv1','drp_cvorder00001','acct_cv',?,'CV.pdf','application/pdf',12345,?,'confirmed')`)
    .run(key, "a".repeat(64));
  // Desk issues agent credential, agent claims the other duplicate order.
  const login = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const issued = await call(env, "/api/agents/credentials", { method: "POST", headers: { Cookie: cookie, "x-dropimus-desk": "1" },
    body: { agent_id: "cv-agent", name: "cv-agent", role: "worker", operator_scope: "all" } });
  assert.equal(issued.status, 200, issued.text);
  const mcp = (name, args) => call(env, "/mcp", { method: "POST", headers: { Authorization: `Bearer ${issued.json.token}` },
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } } });
  const claim = await mcp("claim_order", { id: "drp_cvorder00002", agent_id: "cv-agent" });
  const claimed = claim.json.result.structuredContent;
  assert.equal(claimed.ok, true, claim.text);
  assert.equal(claimed.entry.redactedUntilAcknowledged, true, "customer data redacted before ack");
  assert.equal(claimed.entry.inputDocuments, undefined);
  const bundle = claimed.doctrineBundle;
  const ack = await mcp("doctrine_acknowledge", { id: "drp_cvorder00002", agent_id: "cv-agent",
    doctrine_version: bundle.doctrine.version, doctrine_hash: bundle.doctrine.hash, confidentiality_acknowledged: true, scar_layer_acknowledged: true, scar_layer_version: bundle.doctrine.scarLayerVersion, bundle_hash: bundle.doctrine.bundleHash, confidentiality_nda_version: bundle.confidentialityGate.ndaVersion, claim_id: bundle.audit.claimId });
  assert.equal(ack.json.result.structuredContent.ok, true, ack.text);
  const gotEntry = (await mcp("queue_get", { id: "drp_cvorder00002", agent_id: "cv-agent" })).json.result.structuredContent.entry;
  assert.equal(gotEntry.inputDocuments.length, 1, "acknowledged entry must list the existing CV");
  assert.equal(gotEntry.inputDocuments[0].fileName, "CV.pdf");
  assert.equal(gotEntry.inputDocuments[0].attachment.document_id, "doc_cv1");
  assert.equal(gotEntry.inputDocuments[0].sameOrder, false);
  const download = await mcp("request_input_document_download", { id: "drp_cvorder00002", storage_key: key, agent_id: "cv-agent" });
  const got = download.json.result.structuredContent;
  assert.equal(got.ok, true, download.text);
  assert.match(got.downloadUrl, /CV\.pdf/);
});

test("upload confirm route and frontend confirm are wired, insert never swallowed", () => {
  const workerSource = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.match(workerSource, /document-upload\/confirm/);
  assert.match(workerSource, /verifyStoredObject\(env, \{ key: doc\.storage_key/);
  assert.match(workerSource, /entry\.inputDocuments|inputDocumentsFor\(env, row\)/);
  assert.doesNotMatch(workerSource, /INSERT INTO buyer_document_uploads[\s\S]{0,600}\.run\(\)\.catch\(\(\) => \{\}\)/);
  assert.match(ui, /document-upload\/confirm/);
  assert.match(ui, /No re-upload needed/);
});
