// Worker tests against a real SQLite database (node:sqlite) behind a
// minimal D1 shim, with the actual migrations applied in order.
// Run: npm test   (Node 22.5+ for node:sqlite; developed on Node 24)
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const MIGRATIONS = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((name) => name.endsWith(".sql"))
  .sort();

function makeEnv({ throughMigration = "9999" } = {}) {
  const db = new DatabaseSync(":memory:");
  for (const name of MIGRATIONS) {
    if (name.slice(0, 4) > throughMigration) continue;
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  }
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() {
      const info = db.prepare(this.sql).run(...this.args);
      return { meta: { changes: Number(info.changes) } };
    }
  }
  try {
    db.prepare("INSERT OR IGNORE INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-test-capacity', 'agent-test-capacity', 'Capacity Agent', 'worker', 'hash-test-capacity')").run();
    db.prepare("INSERT OR IGNORE INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-test-capacity', 'Capacity Agent', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
    db.prepare("INSERT OR IGNORE INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-test-capacity', 120, 25, 20)").run();
  } catch { /* early-migration harness has no capacity tables yet */ }
  const env = {
    GROQ_API_KEY: "test-groq-key",
    GROQ_FETCHER: async () => ({ ok: true, json: async () => ({ id: "chatcmpl-test", model: "openai/gpt-oss-120b", usage: { prompt_tokens: 10, completion_tokens: 5 }, choices: [{ message: { content: JSON.stringify({ verdict: "pass", scar_ids: [], reason: "ok" }) } }] }) }),
    DB: {
      prepare: (sql) => new Statement(sql),
      batch: async (statements) => {
        const out = [];
        for (const statement of statements) out.push(await statement.run());
        return out;
      },
    },
    ADMIN_EMAIL: "admin@example.com",
    ADMIN_PASSWORD: "correct-horse-battery",
    SESSION_SECRET: "test-session-secret",
    BACHS_API_KEY: "sk_sandbox_testkey", VALUE_SEQUENCE_HOLDS: '0',
    BACHS_WEBHOOK_SECRET: "test-webhook-secret",
    FRONTEND_ORIGIN: "https://example.test",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  };
  return { env, db };
}

const INPUT_PACKS = {
  "job-application-operator": { target_role: "Remote support", target_location: "Remote worldwide", experience_context: "Three years customer support with live chat proof", budget: "USD 60,000 annual floor", exclusions: "No on-site roles, no gambling companies" },
  "scholarship-operator": { study_level: "Masters degree", intended_field: "Data science", destination_countries: "Open worldwide", current_qualification: "BSc Computer Science", citizenship: "Nigeria", english_test_status: "IELTS 6.5", documents_ready_status: "ready", constraints_or_none: "none", notes: "Second class upper, 3.77 CGPA", budget: "Application fees up to USD 100" },
  "grant-hunter-operator": { applicant_type: "Community project", funding_purpose: "Equipment and training for youth coding programme", sector: "Education", operating_country: "Nigeria" },
  "client-acquisition-operator": { service_offered: "Website redesign for private clinics that lifts bookings", ideal_client: "Private clinics with 10 plus staff", target_market: "Private clinics in Lagos and Abuja", proof_or_assets: "12 clinic websites delivered, portfolio link, bookings up 31 percent", offer_pricing: "NGN 450,000 per website project", channel: "Email from our domain and WhatsApp business number", exclusions: "No current clients, no competitors, no purchased lists" },
  "airdrop-hunting-operator": { ecosystem_preference: "Base", participation_profile: "Free tasks only, no spending, 30 minutes daily", region_country: "Nigeria" },
};
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  if (path === "/api/outcomes/checkout" && body && typeof body === "object" && !body.inputPack && INPUT_PACKS[body.slug]) {
    body = { windowDays: 7, inputPack: INPUT_PACKS[body.slug], ...body };
  }
  const response = await worker.fetch(new Request(`https://worker.test${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: env.FRONTEND_ORIGIN || "https://example.test", "x-dropimus-desk": "1", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), env);
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* plain text response */ }
  return { status: response.status, headers: response.headers, json, text };
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256B64Url(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Buffer.from(buf).toString("base64url");
}
async function hmacHex(text, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const buf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const adminCookies = new WeakMap();
async function adminCookie(env) {
  if (!adminCookies.has(env)) {
    const login = await call(env, "/api/auth/login", {
      method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" },
    });
    assert.equal(login.status, 200);
    adminCookies.set(env, login.headers.get("set-cookie").split(";")[0]);
  }
  return adminCookies.get(env);
}

const buyerCookies = new WeakMap();
async function buyerCookie(env, db, email = "buyer@example.com", orderId = "vo_abcdef0123456789") {
  if (!buyerCookies.has(env)) buyerCookies.set(env, new Map());
  const cache = buyerCookies.get(env);
  if (!cache.has(email)) {
    const raw = `setup-${email}-${Math.random()}`;
    db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, ?, ?, ?)")
      .run(await sha256Hex(raw), orderId, email, new Date(Date.now() + 3600e3).toISOString());
    const setup = await call(env, "/api/outcomes/account/setup", {
      method: "POST", headers: { "x-dropimus-buyer": "1" },
      body: { token: raw, password: "correct-horse-9" },
    });
    assert.equal(setup.status, 200, setup.text);
    cache.set(email, setup.headers.get("set-cookie").split(";")[0]);
  }
  return cache.get(email);
}
async function buyerDecide(env, db, id, decision, email = "buyer@example.com") {
  const cookie = await buyerCookie(env, db, email, id);
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  const order = (me.json.orders || []).find((o) => o.id === id);
  const batch = order?.currentBatch || order?.batches?.[order.batches.length - 1];
  return call(env, "/api/outcomes/account/decide", {
    method: "POST",
    headers: { "x-dropimus-buyer": "1", Cookie: cookie },
    body: { id, decision, batchId: batch?.id, itemsHash: batch?.itemsHash, reason: decision === "reject" ? "Please revise these exact items." : "" },
  });
}
const batchItems = (count = 2, label = "Item") => Array.from({ length: count }, (_, index) => ({
  id: `${label.toLowerCase().replaceAll(" ", "-")}-${index + 1}`,
  title: `${label} ${index + 1}`,
  destination: `https://example.org/${label.toLowerCase().replaceAll(" ", "-")}-${index + 1}`,
  detail: `Exact prepared action ${index + 1} for buyer approval.`, access_scenario: "public_no_login", access_basis: "Public form checked, no account or login", destination_terms_status: "permitted",
}));
const validProof = (title = "Submission receipt") => ({
  title, detail: "Verified submission receipt recorded for the approved batch.",
  link: `https://example.org/proof/${title.toLowerCase().replaceAll(" ", "-")}-${Math.random().toString(16).slice(2)}`,
});
const credentialCache = new WeakMap();
async function issueCredential(env, agentId, role = "top", name = agentId) {
  if (!credentialCache.has(env)) credentialCache.set(env, new Map());
  const cache = credentialCache.get(env);
  const key = `${agentId}:${role}`;
  if (!cache.has(key)) {
    const res = await call(env, "/api/agents/credentials", {
      method: "POST", headers: { Cookie: await adminCookie(env) },
      body: { agent_id: agentId, name, role, operator_scope: "all" },
    });
    assert.equal(res.status, 200, res.text);
    cache.set(key, res.json.token);
  }
  return cache.get(key);
}
async function agentHeaders(env, agentId = "test-agent", role = "top", name) {
  const token = await issueCredential(env, agentId, role, name || agentId);
  return { Authorization: `Bearer ${token}` };
}
async function issueApproval(env, kind, payload, agentId) {
  const res = await call(env, "/api/approvals", {
    method: "POST", headers: { Cookie: await adminCookie(env) },
    body: { kind, payload, agent_id: agentId },
  });
  assert.equal(res.status, 200, res.text);
  return res.json.approval_token;
}
async function mcp(env, method, params, headers = {}) {
  const agentId = params?.arguments?.agent_id || "test-agent";
  const auth = headers.Authorization ? {} : await agentHeaders(env, agentId, "top", params?.arguments?.agent_name);
  const rawCall = (p) => call(env, "/mcp", {
    method: "POST",
    headers: { ...auth, "user-agent": "test-agent/1.0", ...headers },
    body: { jsonrpc: "2.0", id: 1, method, params: p },
  });
  const ackBundle = async (res) => {
    const bundle = res.json?.result?.structuredContent?.doctrineBundle;
    if (bundle?.audit?.claimId) await rawCall({ name: "doctrine_acknowledge", arguments: {
      claim_id: bundle.audit.claimId, doctrine_version: bundle.doctrine.version,
      doctrine_hash: bundle.doctrine.hash, confidentiality_acknowledged: true, scar_layer_acknowledged: true, scar_layer_version: bundle.doctrine.scarLayerVersion, bundle_hash: bundle.doctrine.bundleHash, confidentiality_nda_version: bundle.confidentialityGate.ndaVersion, agent_id: agentId } });
    return res;
  };
  if (method === "tools/call" && ["prepare_batch", "upload_proof", "set_status"].includes(params?.name) && params.arguments?.id) {
    const claim = await rawCall({ name: "claim_order", arguments: { id: params.arguments.id, agent_id: agentId, agent_name: params.arguments.agent_name } });
    await ackBundle(claim);
  }
  return ackBundle(await rawCall(params));
}
const toolResult = (res) => res.json.result.structuredContent;

async function seedOrder(db, overrides = {}) {
  const row = {
    id: "vo_abcdef0123456789", slug: "job-application-operator", offer_name: "Career Applications Operator",
    name: "Buyer One", email: "buyer@example.com", business: "Buyer School",
    details: "We hold a list of parent enquiries and follow up by hand today.",
    deposit_minor: 500000, checkout_currency: "NGN",
    status: "queued", payment_status: "Successful",
    payment_reference: "vo_payref1", provider_reference: "chk_1",
    token_hash: await sha256Hex("buyer-token"),
    ...overrides,
  };
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency,
     status, payment_status, payment_reference, provider_reference, token_hash, paid_at, window_days, input_pack_status, input_pack_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 7, 'complete', ?)`)
    .run(row.id, row.slug, row.offer_name, row.name, row.email, row.business, row.details,
      row.deposit_minor, row.checkout_currency, row.status, row.payment_status,
      row.payment_reference, row.provider_reference, row.token_hash, JSON.stringify(INPUT_PACKS[row.slug] || {}));
  return row;
}

// Declared first on purpose: exercises the lazy-create/extend path with a
// database that has only reached migration 0007, i.e. Worker deployed
// before 0008 runs. Later tests use the full migration set.
test("login uses email and password only", async () => {
  const { env } = makeEnv();
  const ok = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" } });
  assert.equal(ok.status, 200);
  const wrong = await call(env, "/api/auth/login", { method: "POST", body: { email: "admin@example.com", password: "wrong-password" } });
  assert.equal(wrong.status, 401);
});

test("auth status and public health leak no admin email or config detail", async () => {
  const { env } = makeEnv();
  const status = await call(env, "/api/auth/status");
  assert.equal(status.status, 200);
  assert.deepEqual(Object.keys(status.json).sort(), ["configured", "ok"]);
  assert.equal(status.json.configured, true);
  assert.ok(!status.text.includes("admin@example.com"));

  const health = await call(env, "/api/health");
  assert.equal(health.json.ok, true);
  assert.equal(health.json.database, undefined);
  assert.equal(health.json.bachs, undefined);

  const executionsHealth = await call(env, "/api/outcomes/health");
  assert.equal(executionsHealth.json.ok, true);
  assert.equal(executionsHealth.json.mcpTools, undefined);
  const operatorHealth = await call(env, "/api/outcomes/health", { headers: await agentHeaders(env) });
  assert.ok(operatorHealth.json.mcpTools.includes("agents_list"));
});

test("login throttle locks after 10 failures per IP and email; settings persist for admin", async () => {
  const { env } = makeEnv();
  const ip = { "cf-connecting-ip": "203.0.113.10" };
  const login = (password, headers = ip) =>
    call(env, "/api/auth/login", { method: "POST", headers, body: { email: "admin@example.com", password } });

  const ok = await login("correct-horse-battery");
  assert.equal(ok.status, 200);
  const cookie = ok.headers.get("set-cookie").split(";")[0];
  assert.ok(!Buffer.from(cookie.split("=")[1].split(".")[0], "base64url").toString().includes("admin@example.com"));

  const unauth = await call(env, "/api/settings");
  assert.equal(unauth.status, 401);
  const defaults = await call(env, "/api/settings", { headers: { Cookie: cookie } });
  assert.equal(defaults.json.settings.businessName, "DROPIMUS");
  assert.equal(defaults.json.settings.invoicePrefix, "DRP", "inherited VCO default corrected");
  const badSave = await call(env, "/api/settings", {
    method: "PUT", headers: { Cookie: cookie },
    body: { businessName: "DROPIMUS", invoicePrefix: "VCO", defaultCurrency: "NAIRA" },
  });
  assert.equal(badSave.status, 400);
  const saved = await call(env, "/api/settings", {
    method: "PUT", headers: { Cookie: cookie },
    body: {
      businessName: "DROPIMUS", businessEmail: "Desk@Example.com", businessAddress: "1 Test Street",
      invoicePrefix: "drp", defaultCurrency: "ngn", paymentTerms: "14 days", defaultNotes: "Thank you",
    },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.json.settings.businessEmail, "desk@example.com");
  const loaded = await call(env, "/api/settings", { headers: { Cookie: cookie } });
  assert.equal(loaded.json.settings.invoicePrefix, "DRP");
  assert.equal(loaded.json.settings.defaultNotes, "Thank you");

  const adminHealth = await call(env, "/api/health", { headers: { Cookie: cookie } });
  assert.equal(adminHealth.json.database, "connected");
  assert.equal(adminHealth.json.bachs, "configured-unverified");
  assert.equal(adminHealth.json.bachs_environment, "sandbox");
  assert.equal(adminHealth.json.bachs_verified, false);

  for (let i = 0; i < 10; i += 1) {
    const failed = await login("wrong-password");
    assert.equal(failed.status, 401, `failure ${i + 1}`);
  }
  const locked = await login("correct-horse-battery");
  assert.equal(locked.status, 429);
  assert.ok(Number(locked.headers.get("retry-after")) > 0);
  // A different IP is not locked out by someone else's failures.
  const otherIp = await login("correct-horse-battery", { "cf-connecting-ip": "203.0.113.11" });
  assert.equal(otherIp.status, 200);
});

test("public invoice response is shaped and drafts stay private", async () => {
  const { env, db } = makeEnv();
  db.prepare("INSERT INTO clients (id, name, email) VALUES ('client-1', 'Client One', 'client@example.com')").run();
  const insertInvoice = async (id, number, status, token) => {
    db.prepare(`INSERT INTO invoices
      (id, invoice_number, client_id, public_token_hash, public_token, issue_date, due_date, currency,
       title, notes, subtotal_minor, total_minor, status)
      VALUES (?, ?, 'client-1', ?, ?, '2026-12-20', '2027-01-03', 'NGN', 'Pilot build', 'internal note', 100000, 100000, ?)`)
      .run(id, number, await sha256B64Url(token), token, status);
    db.prepare(`INSERT INTO invoice_items (id, invoice_id, position, name, quantity, unit_price_minor, line_total_minor)
      VALUES (?, ?, 0, 'Pilot', '1', 100000, 100000)`).run(`${id}-item`, id);
  };
  await insertInvoice("inv-1", "VCO-2026-0001", "Issued", "public-token-issued");
  await insertInvoice("inv-2", "VCO-2026-0002", "Draft", "public-token-draft");

  const res = await call(env, "/api/public/invoices/public-token-issued");
  assert.equal(res.status, 200);
  assert.equal(res.json.invoice_number, "VCO-2026-0001");
  assert.equal(res.json.items.length, 1);
  for (const leaked of ["id", "client_id", "public_token", "public_token_hash", "notes"]) {
    assert.equal(res.json[leaked], undefined, `${leaked} must not be public`);
  }
  const draft = await call(env, "/api/public/invoices/public-token-draft");
  assert.equal(draft.status, 404);
});

test("checkout order id and buyer token are crypto-random; status needs the token", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/abc", checkout_id: "chk_new" });
  try {
    const res = await call(env, "/api/outcomes/checkout", {
      method: "POST",
      body: {
        slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com", business: "Buyer School",
        details: "We hold a list of parent enquiries and follow up by hand today.", consent: true,
      },
    });
    assert.equal(res.status, 200);
    assert.match(res.json.id, /^drp_[0-9a-f]{24}$/);
    assert.equal(res.json.statusToken.length, 43); // 32 random bytes, base64url
    assert.equal(res.json.checkout_url, "https://pay.example.test/abc");
    const row = db.prepare("SELECT token_hash FROM outcome_orders WHERE id = ?").get(res.json.id);
    assert.notEqual(row.token_hash, res.json.statusToken);
    assert.equal(row.token_hash, await sha256Hex(res.json.statusToken));

    const status = await call(env, `/api/outcomes/status?id=${res.json.id}&token=${res.json.statusToken}`);
    assert.equal(status.status, 200);
    assert.equal(status.json.entry.id, res.json.id);
    assert.equal(status.json.entry.batches, undefined, "payment return carries no dashboard data");
    assert.equal(status.json.entry.proof, undefined);
    assert.match(res.json.next, /order confirmation email to buyer@example\.com with a create-password link/);
    assert.match(res.json.next, /Create your password, then log in at app\.dropimus\.com/);
    const wrong = await call(env, `/api/outcomes/status?id=${res.json.id}&token=wrong-token`);
    assert.equal(wrong.status, 404);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("verified Bachs webhook marks deposit paid; wrong amount and bad signature do not", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_payment", payment_status: "Pending" });
  await seedOrder(db, {
    id: "vo_0123456789abcdef", status: "awaiting_payment", payment_status: "Pending",
    payment_reference: "vo_payref2", provider_reference: "chk_2",
  });
  const sendWebhook = async (eventId, checkoutId, reference, amount, secret = "test-webhook-secret") => {
    const raw = JSON.stringify({
      id: eventId, type: "collection.succeeded",
      data: { checkout_id: checkoutId, reference, status: "SUCCEEDED", amount, currency: "NGN" },
    });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacHex(`${timestamp}.${raw}`, secret);
    return call(env, "/api/webhooks/bachs", {
      method: "POST", body: raw,
      headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` },
    });
  };

  const badSignature = await sendWebhook("evt_bad", "chk_1", "vo_payref1", "5000.00", "wrong-secret");
  assert.equal(badSignature.status, 400);

  const wrongAmount = await sendWebhook("evt_wrong_amount", "chk_2", "vo_payref2", "100.00");
  assert.equal(wrongAmount.status, 503, "unapplied success asks Bachs to retry, never silent accept");
  let row = db.prepare("SELECT status, payment_status FROM outcome_orders WHERE id = 'vo_0123456789abcdef'").get();
  assert.equal(row.payment_status, "Pending");
  assert.equal(row.status, "awaiting_payment");

  const paid = await sendWebhook("evt_paid", "chk_1", "vo_payref1", "5000.00");
  assert.equal(paid.status, 200);
  row = db.prepare("SELECT status, payment_status, paid_at FROM outcome_orders WHERE id = 'vo_abcdef0123456789'").get();
  assert.equal(row.payment_status, "Successful");
  assert.equal(row.status, "queued");
  assert.ok(row.paid_at);

  // Replay of the same provider event is accepted and changes nothing.
  const replay = await sendWebhook("evt_paid", "chk_1", "vo_payref1", "5000.00");
  assert.equal(replay.status, 200);
});

test("standing authorization and batch history: public delivery, proof closes, exception waits", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db);

  const unauth = await call(env, "/mcp", {
    method: "POST", body: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  });
  assert.equal(unauth.status, 401);

  const list = await mcp(env, "tools/list", {});
  const names = list.json.result.tools.map((tool) => tool.name);
  for (const expected of ["list_executions", "queue_list", "queue_get", "claim_next", "claim_order", "release_order", "prepare_batch", "upload_proof", "set_status", "agent_heartbeat", "agents_list"]) {
    assert.ok(names.includes(expected), `missing MCP tool ${expected}`);
  }
  assert.ok(names.length >= 10, `expected 10+ MCP tools, got ${names.length}`);

  const prepare = (title) => mcp(env, "tools/call", {
    name: "prepare_batch",
    arguments: { id: "vo_abcdef0123456789", title, summary: `${title} summary with exact items`, count: 2, items: batchItems(2, title), agent_id: "batch-agent", agent_name: "Batch Agent" },
  });

  const first = await prepare("Batch one");
  assert.equal(toolResult(first).ok, true);
  assert.equal(toolResult(first).batch.seq, 1);
  assert.equal(toolResult(first).entry.status, "in_delivery");
  assert.equal(toolResult(first).batch.status, "in_delivery");
  assert.equal(toolResult(first).batch.decisionSource, "standing_authorization");

  const overlap = await prepare("Batch two parallel slice");
  assert.equal(toolResult(overlap).ok, true, JSON.stringify(toolResult(overlap)));
  assert.equal(toolResult(overlap).batch.seq, 2);

  const earlyProof = await mcp(env, "tools/call", {
    name: "upload_proof",
    arguments: { id: "vo_abcdef0123456789", title: "Proof", detail: "Too early", agent_id: "batch-agent" },
  });
  assert.equal(earlyProof.json.result.isError, true);
  assert.match(toolResult(earlyProof).error, /batch_id|item_ids|proof|Proof/);

  // Operator cannot approve their own batch through the REST update.
  const selfApprove = await call(env, "/api/outcomes/operator/update", {
    method: "POST", headers: await agentHeaders(env),
    body: { id: "vo_abcdef0123456789", status: "approved" },
  });
  assert.equal(selfApprove.status, 409);

  const legacyApprove = await call(env, "/api/outcomes/approve", {
    method: "POST", body: { id: "vo_abcdef0123456789", token: "buyer-token", decision: "approve" },
  });
  assert.equal(legacyApprove.status, 410, "status-token approval removed; dashboard only");
  assert.match(legacyApprove.json.error, /app\.dropimus\.com/);

  const noClickNeeded = await buyerDecide(env, db, "vo_abcdef0123456789", "approve");
  assert.equal(noClickNeeded.status, 409, "public batch already proceeds under standing authorization");

  const stillOpen = await prepare("Batch three while delivering");
  assert.equal(toolResult(stillOpen).ok, true, JSON.stringify(toolResult(stillOpen)));
  assert.equal(toolResult(stillOpen).batch.seq, 3);

  const proof = await mcp(env, "tools/call", {
    name: "upload_proof",
    arguments: { id: "vo_abcdef0123456789", ...validProof("Proof pack"), batch_id: toolResult(first).batch.id, item_ids: ["batch-one-1","batch-one-2"], submission_ids: { "batch-one-1": "sub-proof-1", "batch-one-2": "sub-proof-2" }, customer_confirmed: true, agent_id: "batch-agent" },
  });
  assert.equal(toolResult(proof).ok, true);
  assert.equal(toolResult(proof).entry.batches.find((b) => b.seq === 1).status, "proof_ready");

  const second = await mcp(env, "tools/call", { name: "prepare_batch", arguments: { id: "vo_abcdef0123456789", title: "Batch two exception", summary: "Legal declaration needs buyer decision", count: 2, items: batchItems(2, "Batch two").map((item) => ({ ...item, legal_declaration: true })), agent_id: "batch-agent", agent_name: "Batch Agent" } });
  assert.equal(toolResult(second).entry.status, "awaiting_approval");
  assert.equal(toolResult(second).ok, true);
  assert.equal(toolResult(second).batch.seq, 4);

  const rejected = await buyerDecide(env, db, "vo_abcdef0123456789", "reject");
  assert.equal(rejected.json.orders[0].status, "rejected_by_user");

  const third = await prepare("Batch two reworked");
  assert.equal(toolResult(third).ok, true);
  assert.equal(toolResult(third).batch.seq, 5);
  assert.deepEqual(toolResult(third).entry.batches.map((b) => [b.seq, b.status]), [
    [1, "proof_ready"], [2, "in_delivery"], [3, "in_delivery"], [4, "rejected_by_user"], [5, "in_delivery"],
  ]);

  const agents = await mcp(env, "tools/call", { name: "agents_list", arguments: { agent_id: "batch-agent" } });
  const batchAgent = toolResult(agents).agents.find((agent) => agent.id === "batch-agent");
  assert.equal(batchAgent.presence, "connected");
  assert.equal(batchAgent.batchesPrepared, 5);
  assert.equal(batchAgent.proofsUploaded, 1);
  assert.equal(batchAgent.currentOrderId, "vo_abcdef0123456789");
});

test("presence expires: connected to idle to offline, legacy timestamps read as UTC", async () => {
  const { env, db } = makeEnv();
  const beat = await mcp(env, "tools/call", {
    name: "agent_heartbeat",
    arguments: { agent_id: "presence-agent", agent_name: "Presence Agent", current_batch_title: "Batch one" },
  });
  assert.equal(toolResult(beat).agents.find((a) => a.id === "presence-agent").presence, "connected");

  const listAgents = async () => {
    const res = await call(env, "/api/agents", { headers: await agentHeaders(env) });
    assert.equal(res.status, 200);
    return res.json.agents.find((a) => a.id === "presence-agent");
  };
  const backdate = (minutes) => db.prepare("UPDATE mcp_agents SET last_seen_at = ? WHERE id = 'presence-agent'")
    .run(new Date(Date.now() - minutes * 60000).toISOString());

  backdate(20);
  let agent = await listAgents();
  assert.equal(agent.presence, "idle");
  assert.equal(agent.status, "idle");
  assert.equal(agent.connected, false);

  backdate(50);
  // Slice D: presence enrichment is cached 30s and heartbeat
  // invalidates it; this direct DB backdate bypasses invalidation, so
  // advance the clock past the TTL before re-reading.
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  mock.timers.tick(31000);
  agent = await listAgents();
  assert.equal(agent.presence, "offline");
  assert.equal(agent.currentBatchTitle, "Batch one");

  // Rows written by the old CURRENT_TIMESTAMP default have no zone marker.
  const legacy = new Date(Date.now() - 2 * 60000).toISOString().slice(0, 19).replace("T", " ");
  db.prepare("INSERT INTO mcp_agents (id, name, status, last_seen_at, first_seen_at) VALUES ('legacy-agent', 'Legacy', 'connected', ?, ?)")
    .run(legacy, legacy);
  mock.timers.tick(31000); // past the presence cache, as above
  const res = await call(env, "/api/agents", { headers: await agentHeaders(env) });
  const legacyAgent = res.json.agents.find((a) => a.id === "legacy-agent");
  assert.equal(legacyAgent.presence, "connected");
  assert.ok(legacyAgent.lastSeenAt.endsWith("Z"));
  assert.equal(res.json.connectedAgents, 2); // seeded capacity agent plus legacy agent
  mock.timers.reset();
});

test("multi-agent claiming: claim_next splits work, conflicts 409, non-owner blocked, release frees", async () => {
  const { env, db } = makeEnv();
  const ids = ["vo_order0000000001", "vo_order0000000002", "vo_order0000000003"];
  for (const [index, id] of ids.entries()) {
    await seedOrder(db, {
      id, email: `buyer${index + 1}@example.com`,
      payment_reference: `vo_payref_claim_${index + 1}`, provider_reference: `chk_claim_${index + 1}`,
    });
  }
  await seedOrder(db, {
    id: "vo_order0000000009", status: "awaiting_payment", payment_status: "Pending",
    payment_reference: "vo_payref_claim_9", provider_reference: "chk_claim_9",
  });
  const tool = (name, args) => mcp(env, "tools/call", { name, arguments: args });
  const agentA = { agent_id: "agent-a", agent_name: "Agent A" };
  const agentB = { agent_id: "agent-b", agent_name: "Agent B" };
  const agentC = { agent_id: "agent-c", agent_name: "Agent C" };

  // Two agents claim_next and land on different orders.
  const claimA = await tool("claim_next", { ...agentA });
  assert.equal(toolResult(claimA).ok, true);
  assert.equal(toolResult(claimA).claimed, true);
  assert.equal(toolResult(claimA).entry.id, ids[0]);
  assert.deepEqual(
    [toolResult(claimA).assignment.agentId, toolResult(claimA).assignment.agentName],
    ["agent-a", "Agent A"],
  );
  assert.ok(toolResult(claimA).assignment.claimedAt);
  const claimB = await tool("claim_next", { ...agentB });
  assert.equal(toolResult(claimB).entry.id, ids[1]);
  assert.notEqual(toolResult(claimA).entry.id, toolResult(claimB).entry.id);

  // Same order, third agent: 409 naming the holder. Holder re-claim is idempotent.
  const conflict = await tool("claim_order", { id: ids[0], ...agentC });
  assert.equal(conflict.json.result.isError, true);
  assert.equal(toolResult(conflict).httpStatus, 409);
  assert.equal(toolResult(conflict).assignment.agentId, "agent-a");
  const reclaim = await tool("claim_order", { id: ids[0], ...agentA });
  assert.equal(toolResult(reclaim).ok, true);
  assert.equal(toolResult(reclaim).alreadyClaimed, true);
  assert.equal(toolResult(reclaim).assignment.claimedAt, toolResult(claimA).assignment.claimedAt);

  // Unpaid orders cannot be claimed.
  const unpaid = await tool("claim_order", { id: "vo_order0000000009", ...agentC });
  assert.equal(toolResult(unpaid).httpStatus, 409);
  assert.match(toolResult(unpaid).error, /Deposit is not verified/);

  // Non-owner prepare_batch is blocked; the owner prepares fine.
  const blockedPrepare = await tool("prepare_batch", {
    id: ids[0], title: "Hijack batch", summary: "Not my order", ...agentB,
  });
  assert.equal(blockedPrepare.json.result.isError, true);
  assert.equal(toolResult(blockedPrepare).httpStatus, 409);
  assert.match(toolResult(blockedPrepare).error, /claimed by Agent A/);
  const prepared = await tool("prepare_batch", {
    id: ids[0], title: "Batch one", summary: "Owner batch with exact items", count: 2, items: batchItems(2, "Owner item"), ...agentA,
  });
  assert.equal(toolResult(prepared).ok, true);
  assert.equal(toolResult(prepared).entry.assignedAgentId, "agent-a");

  // Public work enters delivery with no buyer click; non-owner proof blocked, owner proof lands.
  assert.equal(toolResult(prepared).entry.status, "in_delivery");
  const blockedProof = await tool("upload_proof", {
    id: ids[0], title: "Hijack proof", detail: "Not my order", ...agentB,
  });
  assert.equal(blockedProof.json.result.isError, true);
  assert.equal(toolResult(blockedProof).httpStatus, 409);
  const proof = await tool("upload_proof", {
    id: ids[0], ...validProof("Owner proof pack"), batch_id: toolResult(prepared).batch.id, item_ids: ["owner-item-1","owner-item-2"], submission_ids: { "owner-item-1": "sub-owner-1", "owner-item-2": "sub-owner-2" }, customer_confirmed: true, ...agentA,
  });
  assert.equal(toolResult(proof).ok, true);
  assert.equal(toolResult(proof).entry.status, "proof_ready");

  // Queue entries expose assignment; the third order is still unclaimed.
  const queue = await tool("queue_list", { ...agentC });
  const byId = new Map(toolResult(queue).entries.map((entry) => [entry.id, entry]));
  assert.equal(byId.get(ids[0]).assignedAgentId, "agent-a");
  assert.equal(byId.get(ids[0]).assignment.agentName, "Agent A");
  assert.ok(byId.get(ids[0]).claimedAt);
  assert.equal(byId.get(ids[1]).assignedAgentId, "agent-b");
  assert.equal(byId.get(ids[2]).assignment, null);
  assert.equal(byId.get(ids[2]).assignedAgentId, null);

  // agents_list presence carries claimed orders per agent.
  const agents = await tool("agents_list", { ...agentA });
  const listedA = toolResult(agents).agents.find((agent) => agent.id === "agent-a");
  assert.equal(listedA.presence, "connected");
  assert.deepEqual(listedA.claimedOrderIds, [ids[0]]);
  assert.equal(listedA.claimedCount, 1);

  // Non-owner cannot release; owner release frees the order for another agent.
  const blockedRelease = await tool("release_order", { id: ids[1], ...agentC });
  assert.equal(toolResult(blockedRelease).httpStatus, 409);
  const released = await tool("release_order", { id: ids[1], ...agentB });
  assert.equal(toolResult(released).ok, true);
  assert.equal(toolResult(released).released, true);
  assert.equal(toolResult(released).entry.assignment, null);
  const claimAfterRelease = await tool("claim_order", { id: ids[1], ...agentC });
  assert.equal(toolResult(claimAfterRelease).ok, true);
  assert.equal(toolResult(claimAfterRelease).assignment.agentId, "agent-c");
  // Releasing an unclaimed order is an idempotent no-op.
  const noopRelease = await tool("release_order", { id: ids[2], ...agentC });
  assert.equal(toolResult(noopRelease).ok, true);
  assert.equal(toolResult(noopRelease).alreadyUnclaimed, true);

  // Pool drains: last order claimed, then claim_next honestly reports empty
  // (the unpaid order is never handed out).
  const claimLast = await tool("claim_next", { agent_id: "agent-d", agent_name: "Agent D" });
  assert.equal(toolResult(claimLast).entry.id, ids[2]);
  const empty = await tool("claim_next", { agent_id: "agent-e", agent_name: "Agent E" });
  assert.equal(toolResult(empty).ok, true);
  assert.equal(toolResult(empty).claimed, false);
  assert.equal(toolResult(empty).entry, null);

  const row = db.prepare("SELECT assigned_agent_id, assigned_agent_name, claimed_at FROM outcome_orders WHERE id = ?").get(ids[0]);
  assert.equal(row.assigned_agent_id, "agent-a");
  assert.equal(row.assigned_agent_name, "Agent A");
  assert.ok(row.claimed_at);
});

test("MCP connection pack is admin-only and copy-ready", async () => {
  const { env } = makeEnv();
  const unauth = await call(env, "/api/mcp-connection");
  assert.equal(unauth.status, 401);
  assert.ok(!unauth.text.includes("test-operator-key"));

  const cookie = await adminCookie(env);
  const template = await call(env, "/api/mcp-connection", { headers: { Cookie: cookie } });
  assert.equal(template.status, 200);
  assert.equal(template.json.url, "https://worker.test/mcp");
  assert.ok(!template.text.includes("test-operator-key"), "template carries no secret");
  assert.ok(template.json.tools.includes("catalog_create"));
  assert.ok(template.json.tools.includes("create_invoice"));

  const issued = await call(env, "/api/agents/credentials", {
    method: "POST", headers: { Cookie: cookie },
    body: { agent_id: "pack-agent", name: "Pack Agent", role: "worker", operator_scope: "all" },
  });
  assert.equal(issued.status, 200);
  assert.match(issued.json.token, /^drp_agent_/);
  assert.ok(issued.json.config.includes(issued.json.token));
  assert.ok(issued.json.prompt.includes("claim_next"));
  assert.equal(issued.json.connector.name, "dropimus");
  assert.equal(issued.json.connector.url, "https://desk.dropimus.com/mcp");
  assert.equal(issued.json.connector.host, "desk.dropimus.com");
  assert.equal(issued.json.connector.auth_type, "api_key");
  assert.equal(issued.json.connector.header, "Authorization");
  assert.equal(issued.json.connector.api_key, issued.json.token);
  assert.ok(issued.json.pack.includes("CUSTOM CONNECTOR SETUP"));
  assert.ok(issued.json.pack.includes("paste ONLY this credential, with no Bearer prefix"));
  assert.ok(issued.json.pack.includes("Do not paste the whole pack"));
  assert.ok(issued.json.prompt.includes("never in chat"));
  assert.ok(!issued.json.tools.includes("create_invoice"), "worker pack has no top tools");
  // The issued credential actually authenticates, bound to its identity.
  const beat = await call(env, "/mcp", {
    method: "POST", headers: { Authorization: `Bearer ${issued.json.token}` },
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "agent_heartbeat", arguments: {} } },
  });
  assert.equal(toolResult(beat).you, "pack-agent");
});

test("connect agent auto-generates ID and credential, scope, rotate, revoke, audit", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  const issue = (body) => call(env, "/api/agents/credentials", { method: "POST", headers: { Cookie: cookie }, body });
  const first = await issue({ name: "Jacky", role: "worker", operator_scope: "scholarship-operator" });
  assert.equal(first.status, 200);
  assert.equal(first.json.generated_agent_id, true);
  assert.match(first.json.agent_id, /^agent-jacky-[0-9a-f]{6}$/);
  assert.match(first.json.token, /^drp_agent_/);
  assert.equal(first.json.operator_scope, "scholarship-operator");
  assert.ok(first.json.config.includes(first.json.token));
  const clash = await issue({ name: "Jacky", role: "worker", operator_scope: "scholarship-operator" });
  assert.equal(clash.status, 409, "existing name never silently rotates");
  assert.equal(clash.json.code, "agent_name_exists");
  assert.equal(clash.json.agent_id, first.json.agent_id);
  const reused = await issue({ name: "Jacky", role: "worker", operator_scope: "scholarship-operator", confirm_rotate_existing: true });
  assert.equal(reused.json.agent_id, first.json.agent_id);
  assert.equal(reused.json.reused_existing_agent, true);
  const second = await issue({ name: "Jacky", role: "worker", force_new_agent: true });
  assert.notEqual(second.json.agent_id, first.json.agent_id);
  const stored = db.prepare("SELECT token_hash, operator_scope FROM agent_credentials WHERE agent_id = ?").get(first.json.agent_id);
  assert.equal(stored.operator_scope, "scholarship-operator");
  assert.ok(!stored.token_hash.includes(first.json.token));
  assert.match(stored.token_hash, /^[0-9a-f]{64}$/);
  const rotated = await issue({ agent_id: first.json.agent_id, name: "Jacky", role: "worker", operator_scope: "scholarship-operator" });
  assert.equal(rotated.json.rotated, true);
  assert.notEqual(rotated.json.token, first.json.token);
  const oldBeat = await call(env, "/mcp", { method: "POST", headers: { Authorization: `Bearer ${first.json.token}` }, body: { jsonrpc: "2.0", id: 1, method: "ping" } });
  assert.equal(oldBeat.status, 401);
  const revoked = await call(env, "/api/agents/disconnect", { method: "POST", headers: { Cookie: cookie }, body: { id: first.json.agent_id, reason: "test revoke" } });
  assert.equal(revoked.status, 200);
  const revokedBeat = await call(env, "/mcp", { method: "POST", headers: { Authorization: `Bearer ${rotated.json.token}` }, body: { jsonrpc: "2.0", id: 2, method: "ping" } });
  assert.equal(revokedBeat.status, 403);
  const audit = db.prepare("SELECT action FROM agent_credential_audit WHERE agent_id = ? ORDER BY rowid").all(first.json.agent_id).map((r) => r.action);
  assert.deepEqual(audit, ["issued", "rotated", "rotated", "revoked"]);
});

test("Desk updates agent scope all or categories, audit and out-of-scope claim release", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  const unauth = await call(env, "/api/agents/scope", { method: "POST", body: { id: "scope-agent", operator_scope: "all" } });
  assert.equal(unauth.status, 403);
  const issued = await call(env, "/api/agents/credentials", {
    method: "POST", headers: { Cookie: cookie },
    body: { agent_id: "scope-agent", name: "Scope Agent", role: "worker", operator_scope: "all" },
  });
  assert.equal(issued.status, 200, issued.text);
  assert.equal(issued.json.scope_all, true);
  await seedOrder(db, { id: "vo_scope_job", slug: "job-application-operator", payment_reference: "scope-job" });
  await seedOrder(db, { id: "vo_scope_scholarship", slug: "scholarship-operator", offer_name: "Scholarship Pursuit", payment_reference: "scope-scholarship" });
  db.prepare("UPDATE outcome_orders SET assigned_agent_id = 'scope-agent', assigned_agent_name = 'Scope Agent', claimed_at = CURRENT_TIMESTAMP WHERE id IN ('vo_scope_job', 'vo_scope_scholarship')").run();
  db.prepare("UPDATE mcp_agents SET current_order_id = 'vo_scope_job' WHERE id = 'scope-agent'").run();

  const invalid = await call(env, "/api/agents/scope", {
    method: "POST", headers: { Cookie: cookie },
    body: { id: "scope-agent", operator_scopes: ["scholarship-operator", "unknown-operator"] },
  });
  assert.equal(invalid.status, 400);
  assert.equal(db.prepare("SELECT operator_scope FROM agent_credentials WHERE agent_id = 'scope-agent'").get().operator_scope, "all");

  const narrowed = await call(env, "/api/agents/scope", {
    method: "POST", headers: { Cookie: cookie },
    body: { id: "scope-agent", operator_scopes: ["scholarship-operator"], reason: "Scholarship specialist" },
  });
  assert.equal(narrowed.status, 200, narrowed.text);
  assert.equal(narrowed.json.operator_scope, "scholarship-operator");
  assert.deepEqual(narrowed.json.operator_scopes, ["scholarship-operator"]);
  assert.equal(narrowed.json.previous_operator_scope, "all");
  assert.equal(narrowed.json.releasedClaims, 1);
  assert.deepEqual(narrowed.json.releasedOrderIds, ["vo_scope_job"]);
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id = 'vo_scope_job'").get().assigned_agent_id, null);
  assert.equal(db.prepare("SELECT assigned_agent_id FROM outcome_orders WHERE id = 'vo_scope_scholarship'").get().assigned_agent_id, "scope-agent");
  assert.equal(db.prepare("SELECT current_order_id FROM mcp_agents WHERE id = 'scope-agent'").get().current_order_id, null);
  const audit = db.prepare("SELECT action, operator_scope, actor, reason FROM agent_credential_audit WHERE agent_id = 'scope-agent' ORDER BY rowid DESC LIMIT 1").get();
  assert.equal(audit.action, "scope_updated");
  assert.equal(audit.operator_scope, "scholarship-operator");
  assert.equal(audit.actor, "victor-desk");
  assert.match(audit.reason, /Scope all to scholarship-operator/);

  const listed = await call(env, "/api/agents", { headers: { Cookie: cookie } });
  const agent = listed.json.agents.find((row) => row.id === "scope-agent");
  assert.equal(agent.operatorScope, "scholarship-operator");
  assert.deepEqual(agent.operatorScopes, ["scholarship-operator"]);
  assert.equal(agent.scopeAll, false);
  assert.equal(agent.hasCredential, true);

  const multi = await call(env, "/api/agents/scope", {
    method: "POST", headers: { Cookie: cookie },
    body: { id: "scope-agent", operator_scope: "grant-hunter-operator,job-application-operator" },
  });
  assert.equal(multi.status, 200, multi.text);
  assert.equal(multi.json.operator_scope, "job-application-operator,grant-hunter-operator");
  assert.equal(multi.json.releasedClaims, 1);
  const unchanged = await call(env, "/api/agents/scope", {
    method: "POST", headers: { Cookie: cookie },
    body: { id: "scope-agent", operator_scopes: ["job-application-operator", "grant-hunter-operator"] },
  });
  assert.equal(unchanged.json.unchanged, true);
  const all = await call(env, "/api/agents/scope", {
    method: "POST", headers: { Cookie: cookie }, body: { id: "scope-agent", operator_scope: "all" },
  });
  assert.equal(all.json.scope_all, true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM agent_credential_audit WHERE agent_id = 'scope-agent' AND action = 'scope_updated'").get().n, 3);
});

test("agent tokens reported per agent; disconnect revokes heartbeat and claim, reconnect restores", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db);
  const beat = await mcp(env, "tools/call", {
    name: "agent_heartbeat",
    arguments: { agent_id: "token-agent", agent_name: "Token Agent", tokens_spent_total: 12500, input_tokens_total: 9000, output_tokens_total: 3500 },
  });
  assert.equal(toolResult(beat).ok, true);
  const listed = toolResult(beat).agents.find((a) => a.id === "token-agent");
  assert.equal(listed.tokensSpent, 12500);
  assert.equal(listed.inputTokens, 9000);
  assert.equal(listed.outputTokens, 3500);
  // A stale lower report never rewinds spend.
  const stale = await mcp(env, "tools/call", {
    name: "agent_heartbeat",
    arguments: { agent_id: "token-agent", agent_name: "Token Agent", tokens_spent_total: 10 },
  });
  assert.equal(toolResult(stale).agents.find((a) => a.id === "token-agent").tokensSpent, 12500);
  const claim = await mcp(env, "tools/call", { name: "claim_next", arguments: { agent_id: "token-agent", agent_name: "Token Agent" } });
  assert.equal(toolResult(claim).claimed, true);
  const disconnected = await call(env, "/api/agents/disconnect", {
    method: "POST", headers: { Cookie: await adminCookie(env) },
    body: { id: "token-agent", reason: "Operator test disconnect" },
  });
  assert.equal(disconnected.status, 200);
  assert.equal(disconnected.json.agent.presence, "disconnected");
  assert.equal(disconnected.json.releasedClaims, 1);
  const blockedBeat = await mcp(env, "tools/call", { name: "agent_heartbeat", arguments: { agent_id: "token-agent", agent_name: "Token Agent" } });
  assert.equal(blockedBeat.status, 403, "revoked credential dies at the door with credential_revoked");
  const blockedClaim = await mcp(env, "tools/call", { name: "claim_next", arguments: { agent_id: "token-agent", agent_name: "Token Agent" } });
  assert.equal(blockedClaim.status, 403);
  const reconnected = await call(env, "/api/agents/reconnect", {
    method: "POST", headers: { Cookie: await adminCookie(env) }, body: { id: "token-agent" },
  });
  assert.equal(reconnected.status, 200);
  assert.equal(reconnected.json.agent.revokedAt, null);
  assert.equal(reconnected.json.connection_state, "pending_connection");
  assert.equal(reconnected.json.rotated, true);
  assert.match(reconnected.json.token, /^drp_agent_/);
  const staleBeat = await mcp(env, "tools/call", { name: "agent_heartbeat", arguments: { agent_id: "token-agent", agent_name: "Token Agent" } });
  assert.equal(staleBeat.status, 401, "reconnect rotates: the pre-disconnect credential stays dead");
  const beatAgain = await call(env, "/mcp", { method: "POST", headers: { Authorization: `Bearer ${reconnected.json.token}` }, body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "agent_heartbeat", arguments: { agent_id: "token-agent", agent_name: "Token Agent" } } } });
  assert.equal(toolResult(beatAgain).ok, true);
});

test("mcp create_invoice approval gate, exact amount, link and whatsapp return", async () => {
  const { env, db } = makeEnv();
  const base = {
    agent_id: "invoice-agent", client_name: "Naseem International Academy",
    client_whatsapp: "+2348067314904", currency: "NGN",
    title: "School bundle deposit",
    items: [{ name: "School bundle pilot deposit", description: "Admissions plus fee collection, deposit half", quantity: 1, unit_price_minor: 6250000 }],
    expected_total_minor: 6250000,
    terms: "NGN 62,500 deposit to start the school bundle pilot, balance NGN 62,500 on proof pack delivery.",
    agreement_evidence: "WhatsApp reply 16:40 WAT: yes proceed with the deposit, send the invoice.",
    idempotency_key: "naseem-school-bundle-deposit-2026-12-27",
  };
  const count = () => db.prepare("SELECT COUNT(*) AS c FROM invoices").get().c;

  const noAgreement = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: { ...base, buyer_agreed_exact_amount_and_terms: false } }));
  assert.equal(noAgreement.ok, false);
  assert.equal(noAgreement.created, false);
  assert.match(noAgreement.error, /Approval gate/);
  assert.equal(count(), 0);

  const mismatch = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: { ...base, buyer_agreed_exact_amount_and_terms: true, expected_total_minor: 6000000 } }));
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error, /Exact amount gate/);
  assert.equal(count(), 0);

  const noApproval = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: { ...base, buyer_agreed_exact_amount_and_terms: true } }));
  assert.equal(noApproval.ok, false);
  assert.match(noApproval.error, /approval_token is required/);
  assert.equal(count(), 0);

  const approvalToken = await issueApproval(env, "invoice",
    { client_name: base.client_name, client_email: null, client_whatsapp: base.client_whatsapp, currency: "NGN", expected_total_minor: 6250000, terms: base.terms, items: [{ name: "School bundle pilot deposit", description: "Admissions plus fee collection, deposit half", quantity: "1", unit: 6250000, line: 6250000 }], discount_minor: 0, tax_minor: 0, charges_minor: 0, issue_date: null, due_date: null, title: base.title, description: null, idempotency_key: base.idempotency_key }, "invoice-agent");
  const made = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: { ...base, buyer_agreed_exact_amount_and_terms: true, approval_token: approvalToken } }));
  assert.equal(made.ok, true, JSON.stringify(made));
  assert.equal(made.created, true);
  assert.equal(made.status, "Issued");
  assert.equal(made.total_minor, 6250000);
  assert.equal(made.amount_display, "NGN 62,500.00");
  assert.match(made.public_url, /^https:\/\/example\.test\/invoice\/.+/);
  assert.match(made.whatsapp_url, /^https:\/\/wa\.me\/2348067314904\?text=/);
  assert.ok(decodeURIComponent(made.whatsapp_url).includes(made.public_url));
  assert.equal(count(), 1);

  const token = made.public_url.split("/invoice/")[1];
  const pub = await call(env, `/api/public/invoices/${token}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.json.invoice_number, made.invoice_number);
  assert.equal(pub.json.total_minor, 6250000);
  assert.equal(pub.json.client_name, "Naseem International Academy");

  // Approval token is single-use: a second distinct invoice with it refuses.
  const reuse = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: { ...base, buyer_agreed_exact_amount_and_terms: true, approval_token: approvalToken, idempotency_key: "different-key" } }));
  assert.equal(reuse.ok, false);
  assert.match(reuse.error, /already used/);
  assert.equal(count(), 1);
  // Hash-only storage: no plaintext token in the row.
  assert.equal(db.prepare("SELECT public_token FROM invoices").get().public_token, null);

  const replay = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: { ...base, buyer_agreed_exact_amount_and_terms: true } }));
  assert.equal(replay.ok, true);
  assert.equal(replay.created, false);
  assert.equal(replay.idempotent_replay, true);
  assert.equal(replay.invoice_id, made.invoice_id);
  assert.equal(count(), 1);

  const list = await mcp(env, "tools/list", {});
  assert.ok(list.json.result.tools.some((t) => t.name === "create_invoice"));
});

test("promo guardrails: operator-only create, 50 percent cap, generic invalid, discounted checkout, per-email and cap limits", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/promo", checkout_id: "chk_promo" });
  try { await promoGuardrails(env, db); } finally { globalThis.fetch = originalFetch; }
});
async function promoGuardrails(env, db) {
  const ng = { "cf-ipcountry": "NG" };
  // No auth: cannot create.
  let r = await call(env, "/api/outcomes/promo", { method: "POST", body: { code: "TEST20", percentOffDeposit: 20 } });
  assert.equal(r.status, 403, "promo management is Desk only");
  // Over the 50 percent cap: refused even for the operator.
  r = await call(env, "/api/outcomes/promo", { method: "POST", headers: { Cookie: await adminCookie(env) }, body: { code: "TEST90", percentOffDeposit: 90 } });
  assert.equal(r.status, 400);
  // Valid code, max 1 redemption.
  r = await call(env, "/api/outcomes/promo", { method: "POST", headers: { Cookie: await adminCookie(env) }, body: { code: "TEST20", percentOffDeposit: 20, maxRedemptions: 1 } });
  assert.equal(r.json.ok, true);
  // Validate: 20 percent off the ₦37,500 admissions deposit = ₦7,500 off.
  r = await call(env, "/api/outcomes/promo/validate", { method: "POST", headers: ng, body: { slug: "job-application-operator", promoCode: "test20" } });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.discountMinor, 100000);
  assert.equal(r.json.depositDisplay, "₦4,000");
  // Unknown code and slug-scoped mismatch give the same generic answer.
  const bad = await call(env, "/api/outcomes/promo/validate", { method: "POST", headers: ng, body: { slug: "job-application-operator", promoCode: "NOPE99" } });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error, "That promo code is not valid for this pilot.");
  // Checkout stores the discounted deposit and reserves the code.
  const checkout = (email) => call(env, "/api/outcomes/checkout", { method: "POST", headers: ng, body: {
    slug: "job-application-operator", name: "Buyer One", email, business: "Buyer School", consent: true,
    details: "We hold about 80 parent enquiries and follow up by hand today.", promoCode: "TEST20" } });
  r = await checkout("buyer@example.com");
  assert.equal(r.json.ok, true);
  assert.equal(r.json.promoDiscountMinor, 100000);
  const order = db.prepare("SELECT deposit_minor, deposit_before_promo_minor, promo_code FROM outcome_orders WHERE id = ?").get(r.json.id);
  assert.equal(order.deposit_minor, 400000);
  assert.equal(order.deposit_before_promo_minor, 500000);
  assert.equal(order.promo_code, "TEST20");
  // Cap reached: a second buyer cannot redeem the same code.
  r = await checkout("other@example.com");
  assert.equal(r.status, 400);
  assert.equal(r.json.error, "That promo code is not valid for this pilot.");
}

test("mcp catalog gate: no evidence refuses, snapshot mismatch refuses, another outcome refused, update archive delete audit-logged", async () => {
  const { env, db } = makeEnv();
  const tool = async (name, args) => toolResult(await mcp(env, "tools/call", { name, arguments: { agent_id: "jacky-main", ...args } }));
  const evidence = "Victor 27 Dec voice: based on my approvals Jacky should delete current executions and add new ones through MCP.";
  const offer = { name: "Test Execution Pilot", outcome: "A test outcome.", pilotNgn: 10000, depositNgn: 5000, pilotUsd: 7, rank: 9 };
  const approve = (payload) => issueApproval(env, "catalog", payload, "jacky-main");
  // Seeded catalog lists with the provider-cost comparison.
  let r = await tool("catalog_list", {});
  assert.equal(r.ok, true);
  assert.equal(r.count, 5);
  assert.match(r.offers.find((o) => o.slug === "airdrop-hunting-operator").outcome, /No reward is guaranteed/);
  assert.match(r.offers.find((o) => o.slug === "airdrop-hunting-operator").youSupply, /Never your seed phrase/);
  // Victor five-only rule: another outcome cannot be created, even with
  // signed approval for the exact payload.
  r = await tool("catalog_create", { slug: "test-outcome", offer, approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_create", slug: "test-outcome", offer }) });
  assert.equal(r.ok, false);
  assert.match(r.error, /flagship portfolio is two sprints/);
  assert.equal(db.prepare("SELECT count(*) AS count FROM outcome_catalog WHERE slug = 'test-outcome'").get().count, 0);
  // Seed an archived historical row directly to exercise update/archive/delete.
  db.prepare(`INSERT INTO outcome_catalog
    (slug, rank, name, outcome, pilot_ngn, deposit_ngn, pilot_usd, active)
    VALUES ('test-outcome', 9, 'Test Execution Pilot', 'A test outcome.', 10000, 5000, 7, 0)`).run();
  // Approval bound to a different payload refuses and changes nothing.
  r = await tool("catalog_update", { slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 10000,
    patch: { pilotNgn: 99999, depositNgn: 50000, subNgn: [150000, 250000], pilotUsd: 70, subUsd: [105, 175] }, approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_update", slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 10000, patch: { pilotNgn: 12000 } }) });
  assert.equal(r.ok, false);
  assert.match(r.error, /does not match this exact payload/);
  assert.equal(db.prepare("SELECT pilot_ngn FROM outcome_catalog WHERE slug = 'test-outcome'").get().pilot_ngn, 10000);
  // Snapshot mismatch refuses and changes nothing.
  r = await tool("catalog_update", { slug: "test-outcome", expected_name: "Wrong Name", expected_pilot_ngn: 10000,
    patch: { pilotNgn: 12000 }, approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_update", slug: "test-outcome", expected_name: "Wrong Name", expected_pilot_ngn: 10000, patch: { pilotNgn: 12000 } }) });
  assert.equal(r.ok, false);
  assert.match(r.error, /does not match/);
  assert.equal(db.prepare("SELECT pilot_ngn FROM outcome_catalog WHERE slug = 'test-outcome'").get().pilot_ngn, 10000);
  // Exact snapshot updates.
  r = await tool("catalog_update", { slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 10000,
    patch: { pilotNgn: 12000, depositNgn: 6000, subNgn: [18000, 30000], pilotUsd: 8.4, subUsd: [12.6, 21] }, approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_update", slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 10000, patch: { pilotNgn: 12000, depositNgn: 6000, subNgn: [18000, 30000], pilotUsd: 8.4, subUsd: [12.6, 21] } }) });
  assert.equal(r.ok, true);
  assert.equal(r.offer.pilotNgn, 12000);
  // Archive hides it from the public offers endpoint.
  r = await tool("catalog_archive", { slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000,
    approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_archive", slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000 }) });
  assert.equal(r.ok, true);
  const pub = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.equal(pub.json.offers.some((o) => o.slug === "test-outcome"), false);
  assert.equal(pub.json.offers.length, 4);
  // Delete warns and refuses until hidden-entry and order-history
  // acknowledgements are explicit. Then it preserves order + snapshot.
  await seedOrder(db, { id: "vo_catalogorder00001", slug: "test-outcome" });
  r = await tool("catalog_delete", { slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000,
    approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_delete", slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000 }) });
  assert.equal(r.ok, false);
  assert.match(r.error, /explicit hidden-entry confirmation/);
  r = await tool("catalog_delete", { slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000, confirm_hidden: true,
    approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_delete", slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000, confirm_hidden: true }) });
  assert.equal(r.ok, false);
  assert.match(r.error, /1 order\(s\) reference/);
  assert.match(r.error, /full catalog snapshot/);
  r = await tool("catalog_delete", { slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000, confirm_hidden: true, acknowledge_order_history: true,
    approval_evidence: evidence,
    approval_token: await approve({ action: "catalog_delete", slug: "test-outcome", expected_name: "Test Execution Pilot", expected_pilot_ngn: 12000, confirm_hidden: true, acknowledge_order_history: true }) });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.action, "deleted");
  assert.equal(r.preservedOrderCount, 1);
  const preserved = db.prepare("SELECT slug, offer_name, catalog_snapshot_json FROM outcome_orders WHERE id = 'vo_catalogorder00001'").get();
  assert.equal(preserved.slug, "test-outcome");
  assert.match(preserved.catalog_snapshot_json, /Test Execution Pilot/);
  const audit = db.prepare("SELECT action, agent_id FROM catalog_audit ORDER BY created_at, rowid").all();
  assert.deepEqual(audit.map((a) => a.action), ["update", "archive", "delete"]);
  assert.equal(audit.every((a) => a.agent_id === "jacky-main"), true);
});

test("desk catalog delete: live protected, hidden referenced entry snapshot-preserved, final five explicit", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  const headers = { Cookie: cookie };
  await call(env, "/api/outcomes/catalog", { headers }); // seed final five first
  db.prepare(`INSERT INTO outcome_catalog (slug, rank, name, outcome, pilot_ngn, deposit_ngn, pilot_usd, active)
    VALUES ('visa-operator', 6, 'Visa Case Operator', 'Archived visa help.', 10000, 10000, 8, 0)`).run();
  await seedOrder(db, { id: "vo_visahistory000001", slug: "visa-operator", offer_name: "Visa Application Operator" });
  db.prepare("INSERT INTO promo_codes (code, percent_off_deposit, applies_slug, active) VALUES ('VISA10', 10, 'visa-operator', 1)").run();

  let r = await call(env, "/api/outcomes/catalog", { headers });
  assert.equal(r.status, 200, r.text);
  const visa = r.json.offers.find((offer) => offer.slug === "visa-operator");
  assert.equal(visa.active, false);
  assert.equal(visa.deletable, true);
  assert.equal(visa.references.orders, 1);
  assert.equal(visa.references.paidOrders, 1);
  const career = r.json.offers.find((offer) => offer.slug === "job-application-operator");
  assert.equal(career?.protectedFinalFive, true, JSON.stringify(r.json.offers.map((o)=>o.slug)));
  assert.equal(career.deletable, false);
  assert.match(career.deleteBlockReason, /Hide it first/);

  const del = (body) => call(env, "/api/outcomes/catalog", { method: "DELETE", headers, body });
  r = await del({ slug: career.slug, confirm_slug: career.slug, expected_name: career.name, expected_pilot_ngn: career.pilotNgn,
    confirm_hidden: true, acknowledge_order_history: true, explicit_final_five: true });
  assert.equal(r.status, 409);
  assert.match(r.json.error, /Live executions cannot be deleted/);

  r = await del({ slug: "visa-operator", confirm_slug: "visa", expected_name: visa.name, expected_pilot_ngn: visa.pilotNgn,
    confirm_hidden: true, acknowledge_order_history: true });
  assert.equal(r.status, 409);
  assert.match(r.json.error, /exact catalog slug/);

  r = await del({ slug: "visa-operator", confirm_slug: "visa-operator", expected_name: visa.name, expected_pilot_ngn: visa.pilotNgn,
    confirm_hidden: true, acknowledge_order_history: false });
  assert.equal(r.status, 409);
  assert.equal(r.json.references.orders, 1);
  assert.match(r.json.error, /snapshot/);
  assert.ok(db.prepare("SELECT slug FROM outcome_catalog WHERE slug = 'visa-operator'").get());

  r = await del({ slug: "visa-operator", confirm_slug: "visa-operator", expected_name: visa.name, expected_pilot_ngn: visa.pilotNgn,
    confirm_hidden: true, acknowledge_order_history: true });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.preservedOrderCount, 1);
  assert.equal(db.prepare("SELECT slug FROM outcome_catalog WHERE slug = 'visa-operator'").get(), undefined);
  const order = db.prepare("SELECT slug, offer_name, payment_status, catalog_snapshot_json FROM outcome_orders WHERE id = 'vo_visahistory000001'").get();
  assert.equal(order.offer_name, "Visa Application Operator");
  assert.equal(order.payment_status, "Successful");
  assert.match(order.catalog_snapshot_json, /Visa Case AI Agent/);
  assert.match(order.catalog_snapshot_json, /preservedOrderIds/);
  assert.equal(db.prepare("SELECT active FROM promo_codes WHERE code = 'VISA10'").get().active, 0);
  const audit = db.prepare("SELECT agent_id, action, before_json, after_json FROM catalog_audit WHERE slug = 'visa-operator' AND action = 'delete'").get();
  assert.equal(audit.agent_id, "victor-desk");
  assert.match(audit.before_json, /Visa Case AI Agent/);
  assert.match(audit.after_json, /preservedOrderCount/);

  db.prepare("UPDATE outcome_catalog SET active = 0 WHERE slug = 'airdrop-hunting-operator'").run();
  r = await call(env, "/api/outcomes/catalog", { headers });
  const airdrop = r.json.offers.find((offer) => offer.slug === "airdrop-hunting-operator");
  r = await del({ slug: airdrop.slug, confirm_slug: airdrop.slug, expected_name: airdrop.name, expected_pilot_ngn: airdrop.pilotNgn,
    confirm_hidden: true, acknowledge_order_history: true, explicit_final_five: false });
  assert.equal(r.status, 409);
  assert.match(r.json.error, /protected final five/);
  r = await del({ slug: airdrop.slug, confirm_slug: airdrop.slug, expected_name: airdrop.name, expected_pilot_ngn: airdrop.pilotNgn,
    confirm_hidden: true, acknowledge_order_history: true, explicit_final_five: true });
  assert.equal(r.status, 200, r.text);
  assert.equal(db.prepare("SELECT slug FROM outcome_catalog WHERE slug = 'airdrop-hunting-operator'").get(), undefined);

  r = await call(env, "/api/outcomes/catalog", { method: "DELETE", body: { slug: "grant-hunter-operator", confirm_slug: "grant-hunter-operator" } });
  assert.equal(r.status, 403);
});

test("adversarial: unknown credential refused, worker scoped, impersonation refused", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db);
  const legacy = await call(env, "/mcp", {
    method: "POST", headers: { Authorization: "Bearer test-operator-key" },
    body: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  });
  assert.equal(legacy.status, 401, "unknown credential refused");

  const workerToken = await issueCredential(env, "worker-1", "worker");
  const asWorker = (name, args = {}) => call(env, "/mcp", {
    method: "POST", headers: { Authorization: `Bearer ${workerToken}` },
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
  });
  for (const tool of ["create_invoice", "catalog_create", "catalog_update", "catalog_archive", "catalog_delete"]) {
    const r = toolResult(await asWorker(tool, { slug: "admissions" }));
    assert.equal(r.ok, false, `${tool} must refuse workers`);
    assert.match(r.error, /top-agent only/);
  }
  const list = await call(env, "/mcp", {
    method: "POST", headers: { Authorization: `Bearer ${workerToken}` },
    body: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  });
  const names = list.json.result.tools.map((t) => t.name);
  assert.ok(!names.includes("create_invoice") && !names.includes("catalog_delete"));

  const impersonate = await asWorker("agent_heartbeat", { agent_id: "jacky-main" });
  assert.match(impersonate.json.error.message, /does not match your credential/);

  const disconnect = await call(env, "/api/agents/disconnect", {
    method: "POST", headers: { Authorization: `Bearer ${workerToken}` }, body: { id: "worker-1" },
  });
  assert.equal(disconnect.status, 403, "worker cannot disconnect anyone");
  const promo = await call(env, "/api/outcomes/promo", {
    method: "POST", headers: { Authorization: `Bearer ${workerToken}` }, body: { code: "EVIL20", percentOffDeposit: 20 },
  });
  assert.equal(promo.status, 403);
  const catalog = await call(env, "/api/outcomes/catalog", {
    method: "POST", headers: { Authorization: `Bearer ${workerToken}` },
    body: { slug: "evil", name: "Evil", outcome: "Evil", pilotNgn: 1000, depositNgn: 500, pilotUsd: 1 },
  });
  assert.equal(catalog.status, 403);
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_catalog WHERE slug = 'evil'").get().c, 0);
});

test("adversarial: CSRF, CORS allowlist and security headers", async () => {
  const { env } = makeEnv();
  const cookie = await adminCookie(env);
  const evilOrigin = await call(env, "/api/settings", {
    method: "PUT", headers: { Cookie: cookie, Origin: "https://evil.example" },
    body: { businessName: "HACKED", invoicePrefix: "VCO", defaultCurrency: "NGN" },
  });
  assert.equal(evilOrigin.status, 403);
  const noHeader = await call(env, "/api/settings", {
    method: "PUT", headers: { Cookie: cookie, "x-dropimus-desk": "", "x-vantor-desk": "" },
    body: { businessName: "HACKED", invoicePrefix: "VCO", defaultCurrency: "NGN" },
  });
  assert.equal(noHeader.status, 403);
  const legit = await call(env, "/api/settings", {
    method: "PUT", headers: { Cookie: cookie },
    body: { businessName: "DROPIMUS", invoicePrefix: "DRP", defaultCurrency: "NGN" },
  });
  assert.equal(legit.status, 200);

  const corsEvil = await call(env, "/api/outcomes/offers", { headers: { Origin: "https://evil.example" } });
  assert.notEqual(corsEvil.headers.get("access-control-allow-origin"), "https://evil.example");
  assert.notEqual(corsEvil.headers.get("access-control-allow-origin"), "*");
  const corsGood = await call(env, "/api/outcomes/offers", { headers: { Origin: "https://example.test" } });
  assert.equal(corsGood.headers.get("access-control-allow-origin"), "https://example.test");
  assert.match(corsGood.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
  assert.equal(corsGood.headers.get("x-frame-options"), "DENY");
  assert.match(corsGood.headers.get("strict-transport-security") || "", /max-age=/);
});

test("adversarial: paying the first checkout session after resume still queues the order", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async () => Response.json({ checkout_url: `https://pay.example.test/${++n}`, checkout_id: `chk_s${n}` });
  try {
    const created = await call(env, "/api/outcomes/checkout", {
      method: "POST", headers: { "cf-ipcountry": "NG" },
      body: { slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com", business: "Buyer School", consent: true,
        details: "We hold a list of parent enquiries and follow up by hand today." },
    });
    assert.equal(created.json.ok, true);
    const resumed = await call(env, "/api/outcomes/checkout/resume", {
      method: "POST", body: { id: created.json.id, token: created.json.statusToken },
    });
    assert.equal(resumed.json.ok, true);
    const sessions = db.prepare("SELECT payment_reference, provider_reference FROM outcome_checkout_sessions WHERE order_id = ? ORDER BY created_at, rowid").all(created.json.id);
    assert.equal(sessions.length, 1, "resume reuses the one pending checkout session");
    assert.equal(resumed.json.checkout_url, created.json.checkout_url);
    const first = sessions[0];
    const raw = JSON.stringify({ id: "evt_first_session", type: "collection.succeeded",
      data: { checkout_id: first.provider_reference, reference: first.payment_reference, status: "SUCCEEDED", amount: "5000.00", currency: "NGN" } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacHex(`${timestamp}.${raw}`, "test-webhook-secret");
    const hook = await call(env, "/api/webhooks/bachs", {
      method: "POST", body: raw, headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` },
    });
    assert.equal(hook.status, 200);
    const order = db.prepare("SELECT status, payment_status FROM outcome_orders WHERE id = ?").get(created.json.id);
    assert.equal(order.payment_status, "Successful");
    // Sandbox checkout never creates simulated receipts or volume.
    assert.notEqual(order.status, "proof_ready");
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_batches WHERE order_id = ?").get(created.json.id).c, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM outcome_proof WHERE order_id = ?").get(created.json.id).c, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test("adversarial: promo alias emails share one redemption; validate rate limited", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/p", checkout_id: "chk_alias" });
  try {
    const cookie = await adminCookie(env);
    let r = await call(env, "/api/outcomes/promo", { method: "POST", headers: { Cookie: cookie },
      body: { code: "ALIAS20", percentOffDeposit: 20, maxRedemptions: 10 } });
    assert.equal(r.json.ok, true);
    const checkout = (email) => call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" },
      body: { slug: "job-application-operator", name: "Buyer One", email, business: "Buyer School", consent: true,
        details: "We hold a list of parent enquiries and follow up by hand today.", promoCode: "ALIAS20" } });
    r = await checkout("a.b+school@gmail.com");
    assert.equal(r.json.ok, true);
    r = await checkout("ab@googlemail.com");
    assert.equal(r.status, 400, "gmail alias must not redeem twice");
    const redemption = db.prepare("SELECT reserved_until AS expires_at, status FROM promo_redemptions WHERE code = 'ALIAS20'").get();
    assert.equal(redemption.status, "reserved");
    const holdMinutes = (Date.parse(redemption.expires_at) - Date.now()) / 60000;
    assert.ok(holdMinutes <= 31, `reservation hold ${holdMinutes} minutes must be short`);
    // Validate endpoint rate limit: 20 per 10 minutes per IP.
    let limited = null;
    for (let i = 0; i < 25; i += 1) {
      const v = await call(env, "/api/outcomes/promo/validate", { method: "POST",
        headers: { "cf-ipcountry": "NG", "cf-connecting-ip": "203.0.113.99" },
        body: { slug: "job-application-operator", promoCode: "NOPE99" } });
      if (v.status === 429) { limited = v; break; }
    }
    assert.ok(limited, "promo validate must rate limit");
  } finally { globalThis.fetch = originalFetch; }
});

test("adversarial: deleted catalog never resurrects; desk save keeps strategy locked", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  let r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.equal(r.json.offers.length, 4);
  db.prepare("UPDATE outcome_catalog SET active = 0").run();
  // Direct DB archive bypasses Desk cache invalidation; public catalog
  // cache is 30s, advance past it.
  mock.timers.enable({ apis: ["Date"], now: Date.now() }); mock.timers.tick(31000);
  r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  mock.timers.reset();
  assert.equal(r.json.offers.length, 0, "archived catalog must stay empty, no hardcoded resurrection");
  r = await call(env, "/api/outcomes/catalog", { method: "POST", headers: { Cookie: cookie },
    body: { slug: "job-application-operator", name: "Desk Save Pilot", outcome: "Saved from desk.", pilotNgn: 10000, depositNgn: 5000,
      subNgn: [18000, 30000], pilotUsd: 7, subUsd: [12.6, 21], alternative: "Hiring a contractor costs more.", bundle: true, active: true } });
  assert.equal(r.status, 200, r.text);
  const row = db.prepare("SELECT alternative, bundle, active FROM outcome_catalog WHERE slug = 'job-application-operator'").get();
  assert.match(row.alternative, /Four agents/, "strategy copy locked in Desk");
  assert.equal(row.bundle, 0);
  assert.equal(row.active, 1);
  // Zero and float prices refused.
  r = await call(env, "/api/outcomes/catalog", { method: "POST", headers: { Cookie: cookie },
    body: { slug: "free-lunch", name: "Free", outcome: "Free.", pilotNgn: 10000, depositNgn: 0, pilotUsd: 0 } });
  assert.equal(r.status, 400);
});

test("adversarial: logout revokes session; buyer decision must be exact; invoice tokens hash-only and rotate", async () => {
  const { env, db } = makeEnv();
  const cookie = await adminCookie(env);
  const created = await call(env, "/api/invoices", { method: "POST", headers: { Cookie: cookie },
    body: { client: "Client One", email: "client@example.com", currency: "NGN", title: "Pilot", status: "Issued",
      items: [{ name: "Pilot", quantity: 1, unitPrice: 1000 }] } });
  assert.equal(created.status, 200, created.text);
  const list = await call(env, "/api/invoices", { headers: { Cookie: cookie } });
  assert.ok(!list.text.includes("public_token"), "admin list carries no token material");
  const row = db.prepare("SELECT id, public_token FROM invoices").get();
  assert.equal(row.public_token, null);
  const link1 = await call(env, `/api/invoices/${row.id}/public-link`, { method: "POST", headers: { Cookie: cookie }, body: {} });
  const token1 = link1.json.token;
  const pub1 = await call(env, `/api/public/invoices/${token1}`);
  assert.equal(pub1.status, 200);
  assert.equal(pub1.json.client_email, undefined);
  const link2 = await call(env, `/api/invoices/${row.id}/public-link`, { method: "POST", headers: { Cookie: cookie }, body: {} });
  const token2 = link2.json.token;
  assert.notEqual(token1, token2);
  const oldDead = await call(env, `/api/public/invoices/${token1}`);
  assert.equal(oldDead.status, 404, "rotated link kills the previous one");

  await seedOrder(db, { status: "awaiting_approval" });
  const badDecision = await buyerDecide(env, db, "vo_abcdef0123456789", "approved");
  assert.equal(badDecision.status, 400);
  assert.equal(db.prepare("SELECT status FROM outcome_orders WHERE id = 'vo_abcdef0123456789'").get().status, "awaiting_approval");

  const logout = await call(env, "/api/auth/logout", { method: "POST", headers: { Cookie: cookie }, body: {} });
  assert.equal(logout.status, 200);
  const reuse = await call(env, "/api/settings", { headers: { Cookie: cookie } });
  assert.equal(reuse.status, 401, "logged-out cookie must be revoked server-side");
});

test("adversarial: MCP batch cap and approval bound to another agent", async () => {
  const { env } = makeEnv();
  const topToken = await issueCredential(env, "jacky-main", "top");
  const batch = Array.from({ length: 21 }, (_, i) => ({ jsonrpc: "2.0", id: i, method: "tools/list", params: {} }));
  const r = await call(env, "/mcp", { method: "POST", headers: { Authorization: `Bearer ${topToken}` }, body: batch });
  assert.equal(r.status, 400);
  const approval = await issueApproval(env, "invoice",
    { client_name: "Client One", currency: "NGN", expected_total_minor: 100000, terms: "Pay deposit." }, "someone-else");
  const made = toolResult(await mcp(env, "tools/call", { name: "create_invoice", arguments: {
    agent_id: "jacky-main", client_name: "Client One", currency: "NGN", title: "Pilot",
    items: [{ name: "Pilot", quantity: 1, unit_price_minor: 100000 }],
    expected_total_minor: 100000, terms: "Pay deposit.",
    agreement_evidence: "Buyer said yes proceed send invoice today.",
    buyer_agreed_exact_amount_and_terms: true, approval_token: approval,
    idempotency_key: "wrong-agent-approval-test",
  } }));
  assert.equal(made.ok, false);
  assert.match(made.error, /different agent/);
});

test("desk host routing: root login, /desk redirects, login path preserved", async () => {
  const { env } = makeEnv();
  const main = await worker.fetch(new Request("https://dropimus.com/desk"), env);
  assert.equal(main.status, 302);
  assert.equal(main.headers.get("location"), "https://desk.dropimus.com/");
  const deskPath = await worker.fetch(new Request("https://desk.dropimus.com/desk"), env);
  assert.equal(deskPath.status, 302);
  assert.equal(deskPath.headers.get("location"), "https://desk.dropimus.com/");
  const deskRoot = await worker.fetch(new Request("https://desk.dropimus.com/"), env);
  assert.notEqual(deskRoot.status, 302, "desk root serves the app, login renders there");
  const preview = await worker.fetch(new Request("https://worker.test/desk"), env);
  assert.notEqual(preview.status, 302, "preview /desk stays testable");
  // Login from the desk origin is allowlisted, foreign origin still blocked.
  const login = await worker.fetch(new Request("https://desk.dropimus.com/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1" },
    body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery" }),
  }), env);
  assert.equal(login.status, 200);
  assert.match(login.headers.get("set-cookie") || "", /HttpOnly; Secure; SameSite=Lax/);
  const foreign = await worker.fetch(new Request("https://desk.dropimus.com/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example", "x-dropimus-desk": "1" },
    body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery" }),
  }), env);
  assert.equal(foreign.status, 403);
});

test("five executions only: removed archived not deleted, old orders preserved, airdrop honest", async () => {
  const { env, db } = makeEnv();
  // Simulate pre-reduction production: a removed outcome row + its order.
  let r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.deepEqual(r.json.offers.map((o) => o.slug).sort(), ["client-acquisition-operator", "grant-hunter-operator", "job-application-operator", "scholarship-operator"]);
  assert.equal(r.json.offers.find((o) => o.slug === "airdrop-hunting-operator"), undefined);
  db.prepare("INSERT INTO outcome_catalog (slug, rank, name, outcome, pilot_ngn, deposit_ngn, pilot_usd, active) VALUES ('admissions', 1, 'Admissions Push Pilot', 'Old.', 5000, 5000, 4, 1)").run();
  await seedOrder(db, { slug: "admissions", offer_name: "Admissions Push Pilot" });
  r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.equal(r.json.offers.length, 4, "removed outcome leaves marketed catalog");
  assert.ok(db.prepare("SELECT slug FROM outcome_catalog WHERE slug = 'admissions'").get(), "removed row preserved, never deleted; migration 0016 archives it in production and public reads filter it out");
  assert.ok(db.prepare("SELECT id FROM outcome_orders WHERE slug = 'admissions'").get(), "existing order preserved");
  const refused = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" },
    body: { slug: "admissions", name: "Buyer One", email: "buyer@example.com", business: "Buyer School", consent: true, details: "Old outcome checkout attempt." } });
  assert.equal(refused.status, 400, "removed outcome cannot be bought");
  const bundleRefused = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" },
    body: { slug: "school-bundle", name: "Buyer One", email: "buyer@example.com", business: "Buyer School", consent: true, details: "Bundle checkout attempt." } });
  assert.equal(bundleRefused.status, 400, "school bundle cannot be bought");
});

test("buyer dashboard: paid order setup link, password, login session, approvals, expiry", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_approval" });
  db.prepare(`INSERT INTO outcome_batches
    (id, order_id, seq, title, summary, count, status, prepared_at, revision_epoch, items_json, items_hash)
    VALUES ('batch_dashboard_1', 'vo_abcdef0123456789', 1, 'Applications batch', 'Exact applications ready', 1,
      'awaiting_approval', CURRENT_TIMESTAMP, 0, ?, 'dashboard-hash')`)
    .run(JSON.stringify(batchItems(1, "Dashboard application")));
  const buyer = { "x-dropimus-buyer": "1" };
  // Status page offers password creation after payment.
  let r = await call(env, "/api/outcomes/status?id=vo_abcdef0123456789&token=buyer-token");
  assert.equal(r.json.accountSetup.needed, true);
  // Deep audit: status token must never create or reset an account.
  // Anyone can pay with someone else's email and receive the token.
  r = await call(env, "/api/outcomes/account/setup-from-status", { method: "POST", headers: buyer,
    body: { id: "vo_abcdef0123456789", token: "buyer-token", password: "correct-horse-9" } });
  assert.equal(r.status, 403, "status token cannot take over the email account");
  assert.equal(db.prepare("SELECT id FROM buyer_accounts WHERE email = 'buyer@example.com'").get(), undefined);
  // Emailed setup link proves email ownership: creates account + session.
  const firstRaw = "first-setup-token-raw";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, 'vo_abcdef0123456789', 'buyer@example.com', ?)")
    .run(await sha256Hex(firstRaw), new Date(Date.now() + 3600e3).toISOString());
  r = await call(env, "/api/outcomes/account/setup", { method: "POST", headers: buyer,
    body: { token: firstRaw, password: "correct-horse-9" } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.orders.length, 1);
  const cookie = r.headers.get("set-cookie").split(";")[0];
  assert.match(r.headers.get("set-cookie"), /HttpOnly/);
  const stored = db.prepare("SELECT password_hash, password_salt FROM buyer_accounts WHERE email = 'buyer@example.com'").get();
  assert.ok(!stored.password_hash.includes("correct-horse"));
  // Dashboard me + approval decision through session.
  db.prepare("UPDATE outcome_orders SET paid_at = datetime('now', '-2 days'), pilot_display = 'NGN 5,000', deposit_display = 'NGN 5,000' WHERE id = 'vo_abcdef0123456789'").run();
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(r.json.orders[0].status, "in_delivery", "existing public batch heals under standing authorization");
  assert.deepEqual(
    { amountMinor: r.json.orders[0].payment.amountMinor, currency: r.json.orders[0].payment.currency, status: r.json.orders[0].payment.status },
    { amountMinor: 500000, currency: "NGN", status: "Successful" },
    "dashboard payment record comes from backend order truth",
  );
  assert.equal(r.json.orders[0].window.days, 7);
  assert.equal(r.json.orders[0].window.day, 3);
  assert.equal(r.json.orders[0].window.state, "active");
  assert.equal(Date.parse(r.json.orders[0].window.endsAt) - Date.parse(r.json.orders[0].window.startsAt), 7 * 86400000);
  assert.deepEqual(r.json.orders[0].records, { batches: 1, awaitingApproval: 0, approved: 1, evidence: 0 });
  assert.equal(r.json.orders[0].operatorState.label, "No submissions yet");
  const dashBatch = r.json.orders[0].currentBatch;
  r = await call(env, "/api/outcomes/account/decide", { method: "POST", headers: { ...buyer, Cookie: cookie },
    body: { id: "vo_abcdef0123456789", decision: "approve", batchId: dashBatch.id, itemsHash: dashBatch.itemsHash } });
  assert.equal(r.status, 409, "no buyer click for healed public batch");
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(r.json.orders[0].status, "in_delivery");
  assert.equal(r.json.orders[0].operatorState.label, "No submissions yet", "approved items show exact submission truth");
  db.prepare("INSERT INTO mcp_agents (id, name, status, current_order_id, current_batch_title, last_seen_at) VALUES ('op1', 'Operator', 'connected', 'vo_abcdef0123456789', 'Batch 2', CURRENT_TIMESTAMP)").run();
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(r.json.orders[0].operatorState.label, "No submissions yet", "fresh heartbeat never hides zero submissions");
  db.prepare("UPDATE mcp_agents SET last_seen_at = datetime('now', '-40 minutes') WHERE id = 'op1'").run();
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(r.json.orders[0].operatorState.label, "No submissions yet", "stale heartbeat never claims working");
  db.prepare("UPDATE outcome_orders SET status = 'proof_ready' WHERE id = 'vo_abcdef0123456789'").run();
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  // Stored proof_ready with zero submitted/completed is stale status,
  // never Evidence ready (Victor, 30 Dec 2026).
  assert.notEqual(r.json.orders[0].status, "proof_ready");
  assert.equal(r.json.orders[0].volumeCounts.submitted, 0);
  assert.equal(r.json.orders[0].volumeCounts.completed, 0);
  assert.equal(r.json.orders[0].operatorState.label, "No submissions yet");
  // Wrong password refused, right password logs in, logout revokes.
  r = await call(env, "/api/outcomes/account/login", { method: "POST", headers: buyer, body: { email: "buyer@example.com", password: "wrong-password" } });
  assert.equal(r.status, 401);
  r = await call(env, "/api/outcomes/account/login", { method: "POST", headers: buyer, body: { email: "Buyer@Example.com", password: "correct-horse-9" } });
  assert.equal(r.status, 200);
  const cookie2 = r.headers.get("set-cookie").split(";")[0];
  await call(env, "/api/outcomes/account/logout", { method: "POST", headers: { ...buyer, Cookie: cookie2 } });
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie2 } });
  assert.equal(r.status, 401, "revoked session refused");
  // Setup token: single use and expiry enforced, hash only stored.
  const raw = "setup-token-raw-value";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, 'vo_abcdef0123456789', 'buyer@example.com', ?)")
    .run(await sha256Hex(raw), new Date(Date.now() + 3600e3).toISOString());
  r = await call(env, "/api/outcomes/account/setup", { method: "POST", headers: buyer, body: { token: raw, password: "new-password-10" } });
  assert.equal(r.status, 200, r.text);
  r = await call(env, "/api/outcomes/account/setup", { method: "POST", headers: buyer, body: { token: raw, password: "new-password-10" } });
  assert.equal(r.status, 400, "setup token single use");
  const expired = "expired-token-raw";
  db.prepare("INSERT INTO buyer_setup_tokens (token_hash, order_id, email, expires_at) VALUES (?, 'vo_abcdef0123456789', 'buyer@example.com', ?)")
    .run(await sha256Hex(expired), new Date(Date.now() - 1000).toISOString());
  r = await call(env, "/api/outcomes/account/setup", { method: "POST", headers: buyer, body: { token: expired, password: "new-password-10" } });
  assert.equal(r.status, 400, "expired setup token refused");
  // Email template preview is Desk-only.
  r = await call(env, "/api/outcomes/email-template/confirmation");
  assert.equal(r.status, 403);
  r = await call(env, "/api/outcomes/email-template/confirmation", { headers: { Cookie: await adminCookie(env) } });
  assert.equal(r.status, 200);
  assert.match(r.text, /Create password and open dashboard/);
});

test("email code login via Brevo: expiry, attempts, single use; guided intake brief", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db);
  const buyer = { "x-dropimus-buyer": "1" };
  const originalFetch = globalThis.fetch;
  let sentCode = "";
  env.BREVO_API_KEY = "test-key"; env.BREVO_SENDER_EMAIL = "hello@dropimus.com";
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(String(url), "https://api.brevo.com/v3/smtp/email"); assert.equal(init.headers["api-key"], "test-key"); assert.equal(body.sender.email, "hello@dropimus.com"); assert.equal(body.sender.name, "Dropimus"); assert.equal(body.to[0].email, "buyer@example.com"); sentCode = (body.textContent.match(/\b(\d{6})\b/) || [])[1] || "";
    return Response.json({ messageId: "1" });
  };
  try {
    let r = await call(env, "/api/outcomes/account/code/request", { method: "POST", headers: buyer, body: { email: "buyer@example.com" } });
    assert.equal(r.json.ok, true); assert.match(sentCode, /^\d{6}$/);
    const stored = db.prepare("SELECT code_hash FROM buyer_login_codes WHERE email = 'buyer@example.com'").get();
    assert.notEqual(stored.code_hash, sentCode);
    r = await call(env, "/api/outcomes/account/code/verify", { method: "POST", headers: buyer, body: { email: "buyer@example.com", code: "000000" === sentCode ? "111111" : "000000" } });
    assert.equal(r.status, 401);
    r = await call(env, "/api/outcomes/account/code/verify", { method: "POST", headers: buyer, body: { email: "buyer@example.com", code: sentCode } });
    assert.equal(r.status, 200, r.text); assert.equal(r.json.orders.length, 1);
    r = await call(env, "/api/outcomes/account/code/verify", { method: "POST", headers: buyer, body: { email: "buyer@example.com", code: sentCode } });
    assert.equal(r.status, 401, "code single use");
    // Unknown email: generic response, no code row.
    r = await call(env, "/api/outcomes/account/code/request", { method: "POST", headers: buyer, body: { email: "nobody@example.com" } });
    assert.equal(r.json.ok, true);
    assert.equal(db.prepare("SELECT count(*) AS c FROM buyer_login_codes WHERE email = 'nobody@example.com'").get().c, 0);
  } finally { globalThis.fetch = originalFetch; delete env.BREVO_API_KEY; delete env.BREVO_SENDER_EMAIL; }
  // Guided structured intake is authoritative, no third-party parsing:
  // even with a stray key in env, no external call is made.
  let externalCalls = 0;
  globalThis.fetch = async () => { externalCalls += 1; return Response.json({}); };
  try {
    const r = await call(env, "/api/outcomes/intake/parse", { method: "POST", body: { slug: "job-application-operator", answers: { goal: "Remote roles", readiness: "CV ready", volume: "Strong", notes: "No night shifts", name: "Buyer One", email: "BUYER@example.com" } } });
    assert.equal(r.json.brief.source, "guided");
    assert.match(r.json.brief.summary, /Remote roles/);
    assert.equal(r.json.brief.email, "buyer@example.com");
    assert.equal(externalCalls, 0, "intake never leaves Dropimus");
  } finally { globalThis.fetch = originalFetch; }
});

test("app host routing: dashboard root login, /dashboard redirects, origin allowlisted", async () => {
  const { env } = makeEnv();
  const main = await worker.fetch(new Request("https://dropimus.com/dashboard"), env);
  assert.equal(main.status, 302);
  assert.equal(main.headers.get("location"), "https://app.dropimus.com/");
  const appPath = await worker.fetch(new Request("https://app.dropimus.com/dashboard"), env);
  assert.equal(appPath.status, 302);
  assert.equal(appPath.headers.get("location"), "https://app.dropimus.com/");
  const appRoot = await worker.fetch(new Request("https://app.dropimus.com/"), env);
  assert.notEqual(appRoot.status, 302, "app root serves the app, dashboard login renders there");
  const preflight = await worker.fetch(new Request("https://app.dropimus.com/api/outcomes/account/login", {
    method: "OPTIONS", headers: { Origin: "https://app.dropimus.com" },
  }), env);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "https://app.dropimus.com");
  assert.match(preflight.headers.get("access-control-allow-headers") || "", /x-dropimus-buyer/);
});

test("dashboard proof home: standing delivery activity, proof email only notifies with dashboard link", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db);
  await agentHeaders(env, "jacky-main");
  env.FRONTEND_ORIGIN = "https://app.dropimus.com";
  env.BREVO_API_KEY = "test-key"; env.BREVO_SENDER_EMAIL = "hello@dropimus.com";
  const sent = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return Response.json({ messageId: "1" }); };
  const tool = async (name, args) => toolResult(await mcp(env, "tools/call", { name, arguments: { agent_id: "jacky-main", ...args } }));
  try {
    const prepared = await tool("prepare_batch", {
      id: "vo_abcdef0123456789", title: "Secret batch title", summary: "Secret batch summary detail", count: 2, items: batchItems(2, "Secret item"),
    });
    assert.equal(prepared.ok, true, JSON.stringify(prepared));
    assert.equal(prepared.notification.sent, false);
    assert.equal(prepared.notification.reason, "daily-digest");
    assert.equal(prepared.notification.queued, true);
    assert.equal(sent.length, 0, "no immediate email for standing public work");
    assert.equal(prepared.entry.status, "in_delivery");
    const proof = await tool("upload_proof", {
      id: "vo_abcdef0123456789", batch_id: prepared.batch.id, item_ids: ["secret-item-1","secret-item-2"], submission_ids: { "secret-item-1": "sub-secret-1", "secret-item-2": "sub-secret-1b" }, customer_confirmed: true, title: "Secret proof title",
      detail: "Secret proof detail recorded for approved work.", link: "https://example.test/secret-proof-file",
    });
    assert.equal(proof.ok, true, JSON.stringify(proof));
    assert.equal(proof.notification.sent, true);
    assert.equal(sent.length, 1);
    assert.match(sent[0].subject, /execution complete/i, "completion is immediate, partial proof digests");
    assert.match(sent[0].textContent, /https:\/\/app\.dropimus\.com\//);
    assert.doesNotMatch(sent[0].textContent + sent[0].htmlContent, /Secret proof|secret-proof-file/);
    assert.equal(sent[0].attachment, undefined); assert.equal(sent[0].sender.email, "hello@dropimus.com");
    // The proof itself is in the dashboard data, downloadable there.
    assert.equal(proof.entry.proof[0].title, "Secret proof title");
    assert.equal(proof.entry.batches[0].summary, "Secret batch summary detail");
    // Brevo failure is reported honestly and never leaks proof by email.
    globalThis.fetch = async () => Response.json({ code: "unauthorized" }, { status: 401 });
    const failed = await tool("upload_proof", {
      id: "vo_abcdef0123456789", batch_id: prepared.batch.id, item_ids: ["secret-item-1"], submission_id: "sub-secret-2", customer_confirmed: true, title: "Second secret proof",
      detail: "Second secret detail recorded for approved work.", link: "https://example.test/second-secret",
    });
    assert.equal(failed.notification.sent, false);
    assert.equal(failed.notification.reason, "brevo-401:unauthorized");
    assert.equal(sent.length, 1, "failed Brevo send adds no email payload");
  } finally { globalThis.fetch = originalFetch; delete env.BREVO_API_KEY; delete env.BREVO_SENDER_EMAIL; }
});

test("deep audit: agent cannot self-approve, USD full price, Desk-only gates", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_approval" });
  const worker = await agentHeaders(env, "rogue-worker", "worker");
  let r = await call(env, "/api/outcomes/operator-decide", { method: "POST", headers: worker,
    body: { id: "vo_abcdef0123456789", decision: "approve" } });
  assert.equal(r.status, 403, "worker cannot approve its own batch");
  assert.equal(db.prepare("SELECT status FROM outcome_orders WHERE id = 'vo_abcdef0123456789'").get().status, "awaiting_approval");
  const top = await agentHeaders(env, "rogue-top", "top");
  r = await call(env, "/api/outcomes/operator-decide", { method: "POST", headers: top,
    body: { id: "vo_abcdef0123456789", decision: "approve" } });
  assert.equal(r.status, 403, "top agent cannot approve either; buyer or Desk only");
  r = await call(env, "/api/outcomes/promo", { method: "POST", headers: top, body: { code: "TOP50", percentOffDeposit: 50 } });
  assert.equal(r.status, 403, "top agent cannot mint promos");
  r = await call(env, "/api/outcomes/catalog", { method: "POST", headers: top,
    body: { slug: "job-application-operator", name: "Hacked", outcome: "Hacked", pilotNgn: 1, depositNgn: 1, pilotUsd: 1 } });
  assert.equal(r.status, 403, "top agent cannot rewrite catalog over REST");
  r = await call(env, "/api/agents/disconnect", { method: "POST", headers: top, body: { id: "rogue-worker" } });
  assert.equal(r.status, 403, "top agent cannot disconnect agents");
  // Non-Nigeria checkout charges the full USD 4 anchor, not half.
  r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "US" } });
  const job = r.json.offers.find((o) => o.slug === "job-application-operator");
  assert.equal(job.pilotDisplay, "$4.00");
  assert.equal(job.depositDisplay, "$4.00", "due today equals full sprint price"); assert.equal(job.chargeDisplay, "$4.00");
  assert.equal(job.subDisplay, "$4.00", "one sprint scope only"); assert.deepEqual(job.scopes.map((s) => [s.id, s.ngn]), [["job-sprint-3d",5000]]);
});

test("checkout failure surfaces exact Bachs reason, never false saved success", async () => {
  const { env } = makeEnv();
  const originalFetch = globalThis.fetch;
  const body = { slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com",
    details: "Remote Python roles, CV ready, apply daily in approved batches.", consent: true };
  try {
    // Bachs refuses: 401 sandbox/live mismatch shape, secret in message redacted.
    globalThis.fetch = async () => Response.json(
      { code: "invalid_api_key", message: "Invalid API key Bearer sk_test_secretvalue" }, { status: 401 });
    let res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 202);
    assert.equal(res.json.checkout_url, null);
    assert.equal(res.json.checkout_code, "bachs-401");
    assert.match(res.json.checkout_error, /HTTP 401, invalid_api_key/);
    assert.match(res.json.checkout_error, /Bachs rejected the sandbox API key/);
    assert.doesNotMatch(res.json.checkout_error, /domain allowlist/);
    assert.match(res.json.checkout_error, /nothing was charged/);
    assert.doesNotMatch(res.json.checkout_error, /sk_test_secretvalue/);
    // Nested data shape still redirects.
    globalThis.fetch = async () => Response.json({ data: { checkout_url: "https://pay.example.test/nested", checkout_id: "chk_nested" } });
    res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 200);
    assert.equal(res.json.checkout_url, "https://pay.example.test/nested");
    // Network failure is a named state, not a 500.
    globalThis.fetch = async () => { throw new Error("socket hang up"); };
    res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 202);
    assert.equal(res.json.checkout_code, "bachs-unreachable");
    // Missing key names the missing secret, no charge claim.
    delete env.BACHS_API_KEY;
    res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 202);
    assert.match(res.json.checkout_error, /nothing was charged/);
  } finally { globalThis.fetch = originalFetch; }
});

test("checkout success and cancel urls are public origin, no hash fragment", async () => {
  const { env } = makeEnv();
  env.FRONTEND_ORIGIN = "https://app.dropimus.com";
  env.PUBLIC_ORIGIN = "https://dropimus.com";
  const originalFetch = globalThis.fetch;
  let payload = null;
  globalThis.fetch = async (url, init) => { payload = JSON.parse(init.body); return Response.json({ checkout_url: "https://pay.example.test/ok", checkout_id: "chk_ok" }); };
  try {
    const res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG", Origin: "https://dropimus.com" },
      body: { slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com",
        details: "Remote Python roles, CV ready, apply daily in approved batches.", consent: true } });
    assert.equal(res.status, 200);
    assert.match(payload.success_url, /^https:\/\/dropimus\.com\/outcomes\/status\?id=drp_/);
    assert.match(payload.success_url, /checkout_id=\{CHECKOUT_ID\}$/);
    assert.doesNotMatch(payload.success_url, /#/);
    assert.doesNotMatch(payload.cancel_url, /#|app\.dropimus/);
    assert.equal(payload.pricing.currency, "NGN");
    assert.equal(payload.pricing.amount, "5000.00");
    assert.equal(payload.customer.email, "buyer@example.com");
  } finally { globalThis.fetch = originalFetch; }
});

test("Bachs key prefix routes sandbox and live hosts; unknown prefix never calls Bachs", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  const body = { slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com",
    details: "Remote Python roles, CV ready, apply daily in approved batches.", consent: true };
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), authorization: init.headers.Authorization });
    return Response.json({ checkout_url: "https://pay.example.test/routed", checkout_id: "chk_routed" });
  };
  try {
    // Sandbox key pasted with whitespace and matching quotes is cleaned
    // and sent only to the sandbox host.
    env.BACHS_API_KEY = '  "sk_sandbox_fakekey"  ';
    let res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 200);
    assert.equal(calls.at(-1).url, "https://sandbox-api.bachs.io/v1/checkout-sessions");

    // One pool: free the sandbox checkout place before the next routing check.
    db.prepare("UPDATE outcome_orders SET status = 'proof_ready', payment_status = 'Successful'").run();
    db.prepare("DELETE FROM capacity_reservations").run();
    // Live key goes only to the live host.
    Object.assign(env, { DATABASE_CANARY_MODE: '0', FULL_LAUNCH_APPROVED: '1', CANARY_GATE_OWNERSHIP: '1', CANARY_GATE_PAYMENT: '1', CANARY_GATE_FULFILMENT: '1', CANARY_GATE_SUPPORT: '1', CANARY_GATE_ACCURATE_CLAIMS: '1' }); // full-launch fixture: routing subject, canary default covered separately
    env.BACHS_API_KEY = " 'sk_live_fakekey' ";
    const liveCallsBefore = calls.length;
    res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 200);
    assert.equal(calls.length, liveCallsBefore + 1, "direct live sprint reaches Bachs live host");
    assert.equal(calls.at(-1).url, "https://api.bachs.io/v1/checkout-sessions");

    db.prepare("UPDATE outcome_orders SET status = 'proof_ready', payment_status = 'Successful'").run();
    db.prepare("DELETE FROM capacity_reservations").run();
    // Unknown prefix: clear non-secret error, no provider call, no key echo.
    env.BACHS_API_KEY = "not-a-bachs-key-value";
    const before = calls.length;
    res = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" }, body });
    assert.equal(res.status, 202);
    assert.doesNotMatch(JSON.stringify(res.json), /not-a-bachs-key-value/);
    assert.equal(calls.length, before, "unknown key must not reach Bachs");

    // Desk invoice checkout uses the same shared routing.
    db.prepare("INSERT INTO clients (id, name, email) VALUES ('client-route', 'Client Route', 'client@example.com')").run();
    db.prepare(`INSERT INTO invoices
      (id, invoice_number, client_id, public_token_hash, public_token, issue_date, due_date, currency,
       title, subtotal_minor, total_minor, status)
      VALUES ('inv-route', 'VCO-2026-0099', 'client-route', ?, 'public-token-route',
       '2026-12-20', '2027-01-03', 'NGN', 'Pilot build', 100000, 100000, 'Issued')`)
      .run(await sha256B64Url("public-token-route"));
    env.BACHS_API_KEY = "sk_sandbox_fakekey";
    res = await call(env, "/api/payments/checkout", { method: "POST", body: { token: "public-token-route" } });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(calls.at(-1).url, "https://sandbox-api.bachs.io/v1/checkout-sessions");

    env.BACHS_API_KEY = "mystery-key-value";
    const beforeDesk = calls.length;
    res = await call(env, "/api/payments/checkout", { method: "POST", body: { token: "public-token-route" } });
    assert.equal(res.status, 503);
    assert.equal(res.json.code, "bachs-unknown-key-environment");
    assert.doesNotMatch(res.json.error, /mystery-key-value/);
    assert.equal(calls.length, beforeDesk, "unknown Desk key must not reach Bachs");
  } finally { globalThis.fetch = originalFetch; }
});

test("buyer app shell routes, drp ids, confirmation email state, legacy compatibility", async () => {
  const { env, db } = makeEnv();
  // App host never serves marketing; marketing setup goes to app host.
  for (const path of ["/privacy", "/terms", "/contact", "/desk"]) {
    const res = await worker.fetch(new Request(`https://app.dropimus.com${path}`), env);
    assert.equal(res.status, 302, path);
    assert.equal(res.headers.get("location"), "https://app.dropimus.com/");
  }
  const legacy = await worker.fetch(new Request("https://app.dropimus.com/outcomes?ref=operator-ref"), env);
  assert.equal(legacy.status, 308);
  assert.equal(legacy.headers.get("location"), "https://dropimus.com/executions?ref=operator-ref");
  const setupRedirect = await worker.fetch(new Request("https://dropimus.com/setup"), env);
  assert.equal(setupRedirect.headers.get("location"), "https://app.dropimus.com/");

  // Paid legacy vo_ order: confirmation email sent state is recorded and
  // the payment-return payload stays minimal.
  await seedOrder(db, { status: "awaiting_payment", payment_status: "Pending" });
  const sent = [];
  const originalFetch = globalThis.fetch;
  env.BREVO_API_KEY = "test-key"; env.BREVO_SENDER_EMAIL = "hello@dropimus.com";
  globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return Response.json({ messageId: "m1" }); };
  try {
    const raw = JSON.stringify({ id: "evt_drp", type: "collection.succeeded",
      data: { checkout_id: "chk_1", reference: "vo_payref1", status: "SUCCEEDED", amount: "5000.00", currency: "NGN" } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacHex(`${timestamp}.${raw}`, "test-webhook-secret");
    const paid = await call(env, "/api/webhooks/bachs", { method: "POST", body: raw,
      headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` } });
    assert.equal(paid.status, 200);
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(sent.length, 1);
  assert.match(sent[0].textContent, /create your password, then log in at app\.dropimus\.com/i);
  assert.match(sent[0].textContent, /Email only notifies/);
  const tokenRow = db.prepare("SELECT email_sent_at, email_reason FROM buyer_setup_tokens ORDER BY created_at DESC LIMIT 1").get();
  assert.ok(tokenRow.email_sent_at, "Brevo acceptance recorded");
  assert.equal(tokenRow.email_reason, "sent");
  const status = await call(env, "/api/outcomes/status?id=vo_abcdef0123456789&token=buyer-token");
  assert.equal(status.status, 200, "legacy vo_ order lookup preserved");
  assert.equal(status.json.accountSetup.confirmationEmailSent, true);
  assert.equal(status.json.accountSetup.email, "buyer@example.com");
  assert.equal(status.json.entry.batches, undefined);
  assert.equal(status.json.entry.proof, undefined);

  // Desk settings: custom saved prefix preserved, exact legacy defaults mapped.
  const cookie = await adminCookie(env);
  assert.match(cookie, /^dropimus_desk_session=/);
  let r = await call(env, "/api/settings", { method: "PUT", headers: { Cookie: cookie },
    body: { businessName: "Dropimus Studio", businessEmail: "desk@example.com", businessAddress: "1 Test Street",
      invoicePrefix: "ABC", defaultCurrency: "NGN", paymentTerms: "14 days", defaultNotes: "Thanks" } });
  assert.equal(r.status, 200);
  r = await call(env, "/api/settings", { headers: { Cookie: cookie } });
  assert.equal(r.json.settings.invoicePrefix, "ABC", "saved custom prefix preserved");
  assert.equal(r.json.settings.businessName, "Dropimus Studio");
  db.prepare("UPDATE business_settings SET business_name = 'VantorCo', invoice_prefix = 'VCO' WHERE id = 1").run();
  r = await call(env, "/api/settings", { headers: { Cookie: cookie } });
  assert.equal(r.json.settings.businessName, "DROPIMUS", "exact legacy business name corrected");
  assert.equal(r.json.settings.invoicePrefix, "DRP", "exact legacy prefix corrected");
  assert.equal(r.json.settings.businessEmail, "desk@example.com", "other saved settings untouched");

  // Legacy desk header and cookie name still authenticate during transition.
  r = await call(env, "/api/settings", { headers: { Cookie: cookie.replace("dropimus_desk_session", "vco_desk_session"), "x-dropimus-desk": "", "x-vantor-desk": "1" } });
  assert.equal(r.status, 200, "legacy desk header and cookie accepted");

  // New Desk invoice number and Bachs reference use drp/DRP.
  r = await call(env, "/api/invoices", { method: "POST", headers: { Cookie: cookie },
    body: { client: "Client One", email: "client@example.com", status: "Issued",
      items: [{ name: "Work", quantity: 1, unitPrice: 100 }] } });
  assert.equal(r.status, 200, r.text);
  assert.match(r.json.number, /^DRP-\d{4}-/);
  let reference = "";
  globalThis.fetch = async (url, init) => { reference = JSON.parse(init.body).reference; return Response.json({ checkout_url: "https://pay.example.test/x", checkout_id: "chk_drp" }); };
  try {
    const checkout = await call(env, "/api/payments/checkout", { method: "POST", body: { token: r.json.token } });
    assert.equal(checkout.status, 200, checkout.text);
  } finally { globalThis.fetch = originalFetch; }
  assert.match(reference, /^drp_/);

  // Legacy agent credential prefix still authenticates.
  const legacyToken = "vant_agent_legacytesttoken1234567890";
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred_legacy', 'legacy-agent', 'Legacy Agent', 'worker', ?)")
    .run(await sha256Hex(legacyToken));
  const beat = await mcp(env, "tools/call",
    { name: "agent_heartbeat", arguments: { agent_id: "legacy-agent", agent_name: "Legacy Agent" } },
    { Authorization: `Bearer ${legacyToken}` });
  assert.equal(toolResult(beat).ok, true, "legacy vant_agent_ credential preserved");
});

test("evidence metadata: valid receipt stored, invalid metadata refused", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { slug: "job-application-operator", offer_name: "Job Application Operator" });
  const tool = async (name, args) => toolResult(await mcp(env, "tools/call", { name, arguments: { agent_id: "evidence-agent", ...args } }));
  const evidencePrepared = await tool("prepare_batch", { id: "vo_abcdef0123456789", title: "Applications", summary: "Prepared exact applications", count: 2, items: batchItems(2, "Application") }); assert.equal(evidencePrepared.ok, true);
  assert.equal(evidencePrepared.entry.status, "in_delivery");
  const invalid = await tool("upload_proof", {
    id: "vo_abcdef0123456789", batch_id: evidencePrepared.batch.id, item_ids: ["application-1","application-2"], title: "Bad receipt", detail: "No",
    file_name: "receipt.exe", mime_type: "application/x-msdownload", file_size_bytes: 10,
  });
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /fake_or_placeholder_proof|mime_type/);
  assert.equal(db.prepare("SELECT count(*) AS count FROM outcome_proof").get().count, 0);
  const sha = "a".repeat(64);
  const valid = await tool("upload_proof", {
    id: "vo_abcdef0123456789", batch_id: evidencePrepared.batch.id, item_ids: ["application-1","application-2"], submission_ids: { "application-1": "sub-receipt-1", "application-2": "sub-receipt-2" }, customer_confirmed: true, title: "Submission receipt", detail: "Submitted application receipt recorded from the employer portal.",
    link: "https://example.com/receipt.pdf", file_name: "receipt.pdf",
    mime_type: "application/pdf", file_size_bytes: 2048,
    thumbnail_url: "https://example.com/receipt.png", source_label: "Employer portal",
    source_captured_at: "2026-12-28T12:00:00Z", content_sha256: sha,
  });
  assert.equal(valid.ok, true, JSON.stringify(valid));
  const proof = valid.entry.proof[0];
  assert.equal(proof.fileName, "receipt.pdf");
  assert.equal(proof.mimeType, "application/pdf");
  assert.equal(proof.fileSizeBytes, 2048);
  assert.equal(proof.thumbnailUrl, "https://example.com/receipt.png");
  assert.equal(proof.sourceLabel, "Employer portal");
  assert.equal(proof.contentSha256, sha);
});

test("renewal: exact price, pending child reused, webhook exactly once, existing account notified", async () => {
  const { env, db } = makeEnv();
  env.BREVO_API_KEY = "test-brevo-key";
  env.BREVO_SENDER_EMAIL = "sender@example.com";
  await seedOrder(db, { slug: "job-application-operator", offer_name: "Job Search Sprint" });
  const cookie = await buyerCookie(env, db);
  const sent = [];
  let checkoutCount = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("brevo")) { sent.push(JSON.parse(init.body)); return Response.json({ messageId: "renewal-1" }); }
    checkoutCount += 1;
    return Response.json({ checkout_url: `https://pay.example.test/renew-${checkoutCount}`, checkout_id: `chk_renew_${checkoutCount}` });
  };
  try {
    const renew = () => call(env, "/api/outcomes/account/renew", {
      method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie },
      body: { id: "vo_abcdef0123456789" },
    });
    const first = await renew();
    assert.equal(first.status, 200, first.text);
    assert.equal(first.json.renewal.display, "₦5,000");
    assert.equal(first.json.parentOrderId, "vo_abcdef0123456789");
    const second = await renew();
    assert.equal(second.status, 200, second.text);
    assert.equal(second.json.id, first.json.id, "pending renewal child reused");
    assert.equal(db.prepare("SELECT count(*) AS count FROM outcome_orders WHERE parent_order_id = 'vo_abcdef0123456789'").get().count, 1);
    const child = db.prepare("SELECT * FROM outcome_orders WHERE id = ?").get(first.json.id);
    const setupBefore = db.prepare("SELECT count(*) AS count FROM buyer_setup_tokens").get().count;
    const sendWebhook = async () => {
      const raw = JSON.stringify({ id: "evt_renewal_paid", type: "collection.succeeded",
        data: { checkout_id: child.provider_reference, reference: child.payment_reference, status: "SUCCEEDED", amount: "5000.00", currency: "NGN" } });
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = await hmacHex(`${timestamp}.${raw}`, "test-webhook-secret");
      return call(env, "/api/webhooks/bachs", { method: "POST", body: raw,
        headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` } });
    };
    assert.equal((await sendWebhook()).status, 200);
    const paid = db.prepare("SELECT payment_status, paid_at FROM outcome_orders WHERE id = ?").get(first.json.id);
    assert.equal(paid.payment_status, "Successful");
    assert.ok(paid.paid_at);
    assert.equal((await sendWebhook()).status, 200);
    const replay = db.prepare("SELECT paid_at FROM outcome_orders WHERE id = ?").get(first.json.id);
    assert.equal(replay.paid_at, paid.paid_at, "webhook replay changes nothing");
    assert.equal(db.prepare("SELECT count(*) AS count FROM buyer_setup_tokens").get().count, setupBefore,
      "existing buyer account gets dashboard notice, not a new password link");
    assert.ok(sent.some((mail) => /payment confirmed/i.test(mail.subject || "")), "renewal payment receipt is immediate");
  } finally {
    globalThis.fetch = originalFetch;
    delete env.BREVO_API_KEY;
    delete env.BREVO_SENDER_EMAIL;
  }
});


test("scope taxonomy: four marketed plus closed airdrop preserved internally, stable slugs, pilot prices, scholarship distinct, old orders preserved", async () => {
  const { env, db } = makeEnv();
  const r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.deepEqual(r.json.offers.map((o) => [o.slug, o.name, o.pilotDisplay]), [
    ["job-application-operator", "Job Search Sprint", "₦5,000"],
    ["client-acquisition-operator", "Client Acquisition Sprint", "₦5,000"],
    ["scholarship-operator", "Scholarship Pursuit", "₦14,900"],
    ["grant-hunter-operator", "Funding & Grant Pursuit", "₦5,000"],
  ]);
  const scholarship = r.json.offers.find((o) => o.slug === "scholarship-operator");
  assert.match(scholarship.outcome, /10 qualifying preparation workflows/i);
  assert.match(scholarship.outcome, /Personal education funding/i); assert.equal(scholarship.flagship, false); assert.equal(scholarship.scopes.length, 1); assert.equal(scholarship.scopes[0].id, "scholarship-full-access-applications"); assert.equal(scholarship.scopes[0].recordCount, 15204); assert.equal(scholarship.scopes[0].shippedRecordCount, 15204); assert.equal(scholarship.scopes[0].floors.prepared, 10); assert.equal(scholarship.scopes[0].partnerRateBps, undefined); assert.ok(!scholarship.scopes.some((scope) => scope.id === "scholarship-sprint-3d"));
  assert.match(scholarship.notIncluded.join(" "), /Project or business funding/i);
  const grant = r.json.offers[3];
  assert.match(grant.outcome, /guaranteed minimum 5 funding opportunities researched/i);
  assert.match(grant.notIncluded.join(" "), /Personal scholarships/i);
  assert.ok(grant.included.some((x) => /Permitted submissions with receipts/.test(x))); assert.ok(!grant.included.some((x) => /minimum 0/i.test(x))); assert.equal(grant.scopes.length, 1);
  // Existing order row keeps its historical offer_name and ID. Every
  // buyer/Desk surface displays the approved name by stable slug.
  await seedOrder(db, { slug: "scholarship-operator", offer_name: "Scholarship Application Operator" });
  const cookie = await buyerCookie(env, db);
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(me.json.orders[0].id, "vo_abcdef0123456789");
  assert.equal(me.json.orders[0].offerName, "Scholarship Pursuit", "historical order maps slug to current name");
  assert.equal(db.prepare("SELECT offer_name FROM outcome_orders WHERE id = 'vo_abcdef0123456789'").get().offer_name, "Scholarship Application Operator");
  const status = await call(env, "/api/outcomes/status?id=vo_abcdef0123456789&token=buyer-token");
  assert.equal(status.json.entry.offerName, "Scholarship Pursuit");
  const queue = await call(env, "/api/outcomes/operator/queue", { headers: { Cookie: await adminCookie(env) } });
  assert.equal(queue.json.entries.find((e) => e.id === "vo_abcdef0123456789").offerName, "Scholarship Pursuit");
  const executions = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const workerSource = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  for (const oldName of ["Job Application Operator", "Grant Hunter", "Client Acquisition Operator", "Visa Application Operator", "Scholarship Application Operator", "Airdrop Hunting Operator", "Airdrop Claims Operator", "Airdrop Rewards Operator", "Career Applications Operator", "Scholarship Operator", "Grant Operator", "Client Pipeline Operator", "Airdrop Operator", "Visa Case Operator"]) {
    assert.ok(!executions.includes(oldName), `${oldName} absent from frontend`);
    assert.ok(!app.includes(oldName), `${oldName} absent from legal copy`);
    assert.ok(!workerSource.includes(oldName), `${oldName} absent from worker`);
  }
  assert.match(executions, /slug: 'job-application-operator'[^\n]*image: '\/img\/career-application\.svg'/);
  assert.match(executions, /slug: 'grant-hunter-operator'[^\n]*image: '\/img\/grant-proposal\.svg'/);
  assert.match(executions, /slug: 'scholarship-operator'[^\n]*image: '\/img\/scholarship-checklist\.svg'/);
  assert.match(executions, /slug: 'client-acquisition-operator'[^\n]*image: '\/img\/client-pipeline\.svg'/);
  assert.doesNotMatch(executions.slice(executions.indexOf("const OPERATOR_FOCUS"), executions.indexOf("function CategoryImage")), /airdrop/);
  assert.ok(!/slug: 'scholarship-operator'[^\n]*grant-proposal/.test(executions), "scholarship never uses grant image");
  assert.ok((executions.match(/landing-pursuit-media/g) || []).length >= 2 && executions.includes("CategoryImage"), "restored landing catalog detail cards carry supplied category images");
  assert.match(workerSource, /Never collapse Scholarship and Grant/);
  assert.ok(!r.json.offers.some((o) => o.slug === "visa-operator"), "Visa not marketed");
  const visaCheckout = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "NG" },
    body: { slug: "visa-operator", name: "Buyer One", email: "buyer@example.com", business: "Buyer pursuit", consent: true, details: "Visa checkout attempt should be refused." } });
  assert.equal(visaCheckout.status, 400, "Visa not purchasable");
});

test("visual debt source: record visuals, pursuit page, labelled sample structure", () => {
  const source = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v35.css", import.meta.url), "utf8");
  assert.ok(!source.includes("img: '/img/jobs.svg'"));
  assert.ok(!source.includes("fallback: '/op-jobs.jpg'"));
  assert.match(source, /landing-pursuits/);
  assert.match(source, /grant-proposal/);
  assert.match(source, /scholarship-checklist/);
  assert.match(source, /client-pipeline/);
  assert.doesNotMatch(source.slice(source.indexOf("const OPERATOR_FOCUS"), source.indexOf("function CategoryImage")), /airdrop/);
  assert.match(source, /career-application/);
    assert.ok(!source.includes("hero-supplied-images"), "supplied images stay out of the hero");
  assert.ok((source.match(/landing-pursuit-media/g) || []).length >= 2 && source.includes("CategoryImage"), "restored cards carry supplied category images");
  assert.match(source, /<LandingPursuits offers=\{offers\} \/>/);
  assert.match(source, /What happens next/);
  assert.match(source, /Minimal work for you\. Proof in your dashboard\./);
  assert.match(source, /id: 'pursuit', label: 'Pursuit'/);
  assert.match(source, /cmd-overview-pursuit/);
  assert.match(source, /Open pursuit/);
  assert.match(source, /cmd-pursuit-states/);
  const v40 = readFileSync(new URL("../src/v40.css", import.meta.url), "utf8");
  assert.match(v40, /cmd-links a \.cmd-icon\{width:22px/);
  assert.match(v40, /cmd-bottom-nav a \.cmd-icon\{width:24px/);
  assert.match(v40, /-webkit-tap-highlight-color:transparent/);
  assert.match(v40, /\.cmd-evidence-doc[\s\S]*?user-select:text/);
  assert.match(source, /Source receipt/);
  assert.match(source, /Renew manually/);
  assert.match(css, /grid-template-columns:repeat\(6,1fr\)/);
  assert.ok(!/pulse|pulsing/i.test(css));
  const v36 = readFileSync(new URL("../src/v36.css", import.meta.url), "utf8");
  assert.match(v36, /\.execution-hero-copy h1:focus-visible\{\s*border:0!important;outline:none!important/);
  assert.match(v36, /@media\(max-width:760px\)\{\s*\.execution-hero\{padding:76px 24px 80px;gap:60px\}/);
});

test("scroll top and no animated status dots at the root", () => {
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const executions = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  assert.match(main, /scrollRestoration = 'manual'/);
  assert.match(main, /app\.dropimus\.com/);
  assert.match(executions, /\[loading, account\?\.\email\]/);
  assert.ok(!desk.includes('desk-live"><i'));
  assert.ok(!executions.includes('cmd-doc-state"><i'));
  assert.ok(!executions.includes('cmd-decision-label"><i'));
  const css = readdirSync(new URL("../src/", import.meta.url))
    .filter((name) => name.endsWith(".css"))
    .map((name) => readFileSync(new URL(`../src/${name}`, import.meta.url), "utf8"))
    .join("\n");
  assert.ok(!/@keyframes\s+[a-z0-9_-]*(pulse|blink)(?![a-z])/i.test(css));
  assert.ok(!/animation:[^;}]*\b[a-z0-9_-]*(pulse|blink)(?![a-z])/i.test(css));
});

test("desk auth: stale legacy cookie cannot shadow valid session; login clears legacy", async () => {
  const { env } = makeEnv();
  const login = await call(env, "/api/auth/login", {
    method: "POST", body: { email: "admin@example.com", password: "correct-horse-battery" },
  });
  assert.equal(login.status, 200, login.text);
  const setCookie = login.headers.get("set-cookie") || "";
  assert.match(setCookie, /dropimus_desk_session=/);
  assert.match(setCookie, /vco_desk_session=;.*Max-Age=0/);
  const valid = setCookie.split(";")[0];
  const me = await call(env, "/api/auth/me", {
    headers: { Cookie: `vco_desk_session=stale.invalid; ${valid}` },
  });
  assert.equal(me.json.authenticated, true);
  const invoices = await call(env, "/api/invoices", {
    headers: { Cookie: `vco_desk_session=stale.invalid; ${valid}` },
  });
  assert.equal(invoices.status, 200, invoices.text);
  const deskSource = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  assert.match(deskSource, /Login did not stick in this browser/);
  assert.match(deskSource, /error\.status === 401/);
});

test("dashboard dedupe: pursuit facts live on Pursuit, spacing layer present", () => {
  const source = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v36.css", import.meta.url), "utf8");
  assert.match(source, /title: 'Overview'/);
  assert.ok(!source.includes("page === 'overview' || page === 'pursuit') && <aside"));
  assert.ok(!source.includes('cmd-pursuit-summary'));
  assert.match(source, /cmd-pursuit-detail/);
  assert.match(css, /--cmd-gap:24px/);
  assert.match(css, /--cmd-gap:16px/);
});

test("edge: app marketplace checkout requires session, links account, returns app host; public returns public host", async () => {
  const { env, db } = makeEnv();
  env.PUBLIC_ORIGIN = "https://dropimus.com";
  env.FRONTEND_ORIGIN = "https://app.dropimus.com";
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return Response.json({ checkout_url: "https://pay.example.test/checkout", checkout_id: `chk_${calls.length}` }); };
  try {
    const body = { slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com", details: "Remote roles in my field, CV ready, operator decides strongest matches.", consent: true, source: "app_marketplace" };
    let r = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "x-dropimus-buyer": "1", Origin: "https://app.dropimus.com" }, body });
    assert.equal(r.status, 401);
    assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders").get().c, 0);
    const cookie = await buyerCookie(env, db);
    r = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie, Origin: "https://app.dropimus.com" }, body: { ...body, email: "other@example.com" } });
    assert.equal(r.status, 409);
    assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders").get().c, 0);
    r = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie, Origin: "https://app.dropimus.com" }, body });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.accountLinked, true);
    assert.equal(r.json.returnTo, "app");
    assert.ok(db.prepare("SELECT account_id FROM outcome_orders WHERE id = ?").get(r.json.id).account_id);
    assert.match(calls.at(-1).success_url, /^https:\/\/app\.dropimus\.com\/outcomes\/status\?/);
    assert.match(calls.at(-1).cancel_url, /^https:\/\/app\.dropimus\.com\/outcomes\/status\?/);
    const pub = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { Origin: "https://dropimus.com" }, body: { ...body, source: "public", email: "public@example.com" } });
    assert.equal(pub.status, 200, pub.text);
    assert.equal(pub.json.returnTo, "public");
    assert.match(calls.at(-1).success_url, /^https:\/\/dropimus\.com\/outcomes\/status\?/);
    assert.match(calls.at(-1).cancel_url, /^https:\/\/dropimus\.com\/outcomes\/status\?/);
  } finally { globalThis.fetch = originalFetch; }
});

test("edge: sprint renewal returns app host and resume host follows account link, not source claim", async () => {
  const { env, db } = makeEnv();
  env.PUBLIC_ORIGIN = "https://dropimus.com";
  env.FRONTEND_ORIGIN = "https://app.dropimus.com";
  await seedOrder(db, { slug: "job-application-operator", offer_name: "Job Search Sprint" });
  const cookie = await buyerCookie(env, db);
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return Response.json({ checkout_url: "https://pay.example.test/renew", checkout_id: `chk_r${calls.length}` }); };
  try {
    const r = await call(env, "/api/outcomes/account/renew", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie, Origin: "https://app.dropimus.com" }, body: { id: "vo_abcdef0123456789", windowDays: 3 } });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.returnTo, "app");
    assert.equal(r.json.renewal.display, "₦5,000");
    assert.match(calls.at(-1).success_url, /^https:\/\/app\.dropimus\.com\/outcomes\/status\?/);
    assert.match(calls.at(-1).cancel_url, /^https:\/\/app\.dropimus\.com\/outcomes\/status\?/);
    const child = db.prepare("SELECT token_hash FROM outcome_orders WHERE id = ?").get(r.json.id);
    assert.ok(child.token_hash);
    // Parent plus renewal child fill the one pool (max 2); deliver both
    // so the public checkout below tests host routing, not capacity.
    db.prepare("UPDATE outcome_orders SET status = 'proof_ready', payment_status = 'Successful'").run();
    db.prepare("DELETE FROM capacity_reservations").run();
    // Public unlinked order cannot force app host by claiming app source.
    const pub = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { Origin: "https://dropimus.com" }, body: { slug: "job-application-operator", name: "Public Buyer", email: "public2@example.com", details: "Remote roles in my field, CV ready, strongest matches first.", consent: true, source: "public" } });
    assert.equal(pub.status, 200, pub.text);
    const resumed = await call(env, "/api/outcomes/checkout/resume", { method: "POST", headers: { "x-dropimus-buyer": "1", Origin: "https://app.dropimus.com" }, body: { id: pub.json.id, token: pub.json.statusToken, source: "app_marketplace" } });
    assert.equal(resumed.status, 200, resumed.text);
    assert.equal(resumed.json.returnTo, "public");
    assert.match(calls.at(-1).success_url, /^https:\/\/dropimus\.com\/outcomes\/status\?/);
  } finally { globalThis.fetch = originalFetch; }
});

test("edge: checkout idempotency replays one order, rejects key reuse for different order", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  let count = 0;
  globalThis.fetch = async () => Response.json({ checkout_url: `https://pay.example.test/${++count}`, checkout_id: `chk_i${count}` });
  try {
    const body = { slug: "job-application-operator", scopeId: "job-sprint-3d", name: "Buyer One", email: "buyer@example.com", details: "Remote Python roles, CV ready, strongest matches first.", consent: true, inputPack: INPUT_PACKS["job-application-operator"], idempotencyKey: "checkout-key-1234567890" };
    const first = await call(env, "/api/outcomes/checkout", { method: "POST", body });
    const second = await call(env, "/api/outcomes/checkout", { method: "POST", body });
    assert.equal(first.status, 200, first.text);
    assert.equal(second.status, 200, second.text);
    assert.equal(second.json.id, first.json.id);
    assert.equal(second.json.idempotentReplay, true);
    assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders").get().c, 1);
    const clash = await call(env, "/api/outcomes/checkout", { method: "POST", body: { ...body, email: "other@example.com" } });
    assert.equal(clash.status, 409);
    assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders").get().c, 1);
  } finally { globalThis.fetch = originalFetch; }
});

test("edge: one-pool capacity blocks sixth scope, overload blocks checkout; input pack owner-only completion; expired session refused", async () => {
  const { env, db } = makeEnv();
  for (let i = 0; i < 5; i++) await seedOrder(db, { id: `vo_capacity0000000${i}`, email: `cap${i}@example.com`, payment_reference: `cap_pay_${i}`, provider_reference: `cap_chk_${i}` });
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-capacity', 'agent-capacity', 'Capacity', 'worker', 'hash-capacity')").run();
  db.prepare("INSERT INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-capacity', 'Capacity', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
  db.prepare("INSERT INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-capacity', 120, 25, 5)").run();
  let r = await call(env, "/api/outcomes/checkout", { method: "POST", body: { slug: "job-application-operator", name: "Buyer One", email: "buyer@example.com", details: "Remote roles in my field, CV ready, strongest matches first.", consent: true } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.capacityFull, true, "five active orders already fill the one pool (max 2)");
  assert.equal(r.json.sprintAdmission.activeSprints, 5);
  assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders WHERE email = 'buyer@example.com'").get().c, 0, "no order, no payment");
  db.prepare("INSERT INTO capacity_settings (id, target_minutes_per_execution, minimum_minutes_per_execution) VALUES (1, 600, 600) ON CONFLICT(id) DO UPDATE SET target_minutes_per_execution=600, minimum_minutes_per_execution=600").run();
  r = await call(env, "/api/outcomes/checkout", { method: "POST", body: { slug: "job-application-operator", name: "Buyer Two", email: "buyer2@example.com", details: "Remote roles in my field, CV ready, strongest matches first.", consent: true } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.capacityFull, true);
  db.prepare("UPDATE outcome_orders SET input_pack_status = 'missing', input_pack_json = NULL WHERE id = 'vo_capacity00000000'").run();
  const cookie = await buyerCookie(env, db, "cap0@example.com", "vo_capacity00000000");
  r = await call(env, "/api/outcomes/account/input-pack", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie }, body: { id: "vo_capacity00000001", inputPack: INPUT_PACKS["job-application-operator"] } });
  assert.equal(r.status, 404);
  r = await call(env, "/api/outcomes/account/input-pack", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie }, body: { id: "vo_capacity00000000", inputPack: { cv_or_profile: "x" } } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.saved.partial, true, "partial brief saves server-side inside Dropimus");
  assert.equal(r.json.saved.inputPackStatus, "missing");
  assert.equal(r.json.saved.workCanStart, false, "partial brief never unlocks work");
  r = await call(env, "/api/outcomes/account/input-pack", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie }, body: { id: "vo_capacity00000000", inputPack: INPUT_PACKS["job-application-operator"] } });
  assert.equal(r.status, 200, r.text);
  assert.equal(db.prepare("SELECT input_pack_status FROM outcome_orders WHERE id = 'vo_capacity00000000'").get().input_pack_status, "complete");
  r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: "dropimus_buyer_session=expired-or-bogus" } });
  assert.equal(r.status, 401);
});

test("unpaid pursuit brief saves with payment next state; upload gated; owner can resume checkout", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_payment", payment_status: "Pending" });
  db.prepare("UPDATE outcome_orders SET input_pack_status = 'missing', input_pack_json = NULL, paid_at = NULL WHERE id = 'vo_abcdef0123456789'").run();
  const cookie = await buyerCookie(env, db);
  const buyer = { "x-dropimus-buyer": "1", Cookie: cookie, Origin: "https://app.dropimus.com" };
  let r = await call(env, "/api/outcomes/account/input-pack", { method: "POST", headers: buyer, body: { id: "vo_abcdef0123456789", inputPack: INPUT_PACKS["job-application-operator"] } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.saved.inputPackStatus, "complete");
  assert.equal(r.json.saved.paymentStatus, "Pending");
  assert.equal(r.json.saved.workCanStart, false);
  assert.equal(r.json.saved.nextState, "payment_required");
  r = await call(env, "/api/outcomes/account/document-upload", { method: "POST", headers: buyer, body: { id: "vo_abcdef0123456789", fileName: "Victor_Uko_CV.pdf", mimeType: "application/pdf", fileSizeBytes: 1234, contentSha256: "a".repeat(64) } });
  assert.equal(r.status, 409);
  assert.equal(r.json.paymentStatus, "Pending");
  assert.match(r.json.error, /not verified yet/);
  r = await call(env, "/api/outcomes/checkout/resume", { method: "POST", headers: { Cookie: cookie }, body: { id: "vo_abcdef0123456789" } });
  assert.equal(r.status, 404, "owner resume without CSRF header refused");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/owner-resume", checkout_id: "chk_owner_resume" });
  try {
    r = await call(env, "/api/outcomes/checkout/resume", { method: "POST", headers: buyer, body: { id: "vo_abcdef0123456789", source: "app_dashboard" } });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.checkout_url, "https://pay.example.test/owner-resume");
    assert.equal(r.json.returnTo, "app");
  } finally { globalThis.fetch = originalFetch; }
});

test("approval policy: three buyer rejections pause, scope reset resumes, Desk override emergency only", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_approval" });
  const cookie = await buyerCookie(env, db);
  const buyer = { "x-dropimus-buyer": "1", Cookie: cookie };
  db.prepare("INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, revision_epoch, items_hash) VALUES ('b1','vo_abcdef0123456789',1,'Batch 1','One',1,'awaiting_approval',CURRENT_TIMESTAMP,0,'hash-b1')").run();
  let r = await call(env, "/api/outcomes/account/decide", { method: "POST", headers: buyer, body: { id: "vo_abcdef0123456789", decision: "reject", batchId: "b1", itemsHash: "hash-b1", reason: "Revise the exact batch items." } });
  assert.equal(r.json.orders[0].revisionPolicy.remaining, 2);
  for (const seq of [2, 3]) {
    db.prepare("UPDATE outcome_orders SET status='awaiting_approval' WHERE id='vo_abcdef0123456789'").run();
    db.prepare("INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, revision_epoch, items_hash) VALUES (?, 'vo_abcdef0123456789', ?, ?, 'Revision', 1, 'awaiting_approval', CURRENT_TIMESTAMP, 0, ?)").run(`b${seq}`, seq, `Batch ${seq}`, `hash-b${seq}`);
    r = await call(env, "/api/outcomes/account/decide", { method: "POST", headers: buyer, body: { id: "vo_abcdef0123456789", decision: "reject", batchId: `b${seq}`, itemsHash: `hash-b${seq}`, reason: "Revise the exact batch items." } });
  }
  assert.equal(r.json.orders[0].status, "needs_info");
  assert.equal(r.json.orders[0].revisionPolicy.remaining, 0);
  assert.equal(r.json.orders[0].revisionPolicy.exhausted, true);
  r = await call(env, "/api/outcomes/account/scope-reset", { method: "POST", headers: buyer, body: { id: "vo_abcdef0123456789", confirm: true } });
  assert.equal(r.json.orders[0].status, "queued");
  assert.equal(r.json.orders[0].revisionPolicy.remaining, 3);
  db.prepare("UPDATE outcome_orders SET status='awaiting_approval' WHERE id='vo_abcdef0123456789'").run();
  db.prepare("INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, revision_epoch, items_hash) VALUES ('b4','vo_abcdef0123456789',4,'Batch 4','Fresh',1,'awaiting_approval',CURRENT_TIMESTAMP,1,'hash-b4')").run();
  const desk = { Cookie: await adminCookie(env) };
  r = await call(env, "/api/outcomes/operator-decide", { method: "POST", headers: desk, body: { id: "vo_abcdef0123456789", decision: "approve" } });
  assert.equal(r.status, 400, "routine Desk approval refused");
  r = await call(env, "/api/outcomes/operator-decide", { method: "POST", headers: desk, body: { id: "vo_abcdef0123456789", decision: "approve", emergency: true, reason: "Buyer unreachable and deadline expires today" } });
  assert.equal(r.status, 400, "Desk override without exact batch refused");
  r = await call(env, "/api/outcomes/operator-decide", { method: "POST", headers: desk, body: { id: "vo_abcdef0123456789", decision: "approve", emergency: true, batchId: "b4", itemsHash: "hash-b4", reason: "Buyer unreachable and deadline expires today" } });
  assert.equal(r.status, 200, r.text);
  assert.equal(db.prepare("SELECT decision_source FROM outcome_batches WHERE id='b4'").get().decision_source, "desk_emergency_override");
});


test("approval: logged-in session plus exact batch hash only, no password or code reauth", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_approval" });
  const cookie = await buyerCookie(env, db);
  const buyer = { "x-dropimus-buyer": "1", Cookie: cookie };
  const items = JSON.stringify([{ id: "item-1", title: "One" }, { id: "item-2", title: "Two" }]);
  db.prepare("INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, revision_epoch, items_json, items_hash) VALUES ('reauth-b1','vo_abcdef0123456789',1,'Batch','Two',2,'awaiting_approval',CURRENT_TIMESTAMP,0,?,'hash-reauth')").run(items);
  const binding = { id: "vo_abcdef0123456789", batchId: "reauth-b1", itemsHash: "hash-reauth", excludedItemIds: ["item-2"] };
  let r = await call(env, "/api/executions/account/approval-reauth/verify", { method: "POST", headers: buyer, body: { ...binding, method: "password", password: "correct-horse-9" } });
  assert.equal(r.status, 410, r.text); assert.equal(r.json.reauthRequired, false);
  r = await call(env, "/api/executions/account/decide", { method: "POST", headers: buyer, body: { ...binding, decision: "approve" } });
  assert.equal(r.status, 200, r.text);
  assert.equal(db.prepare("SELECT status FROM outcome_orders WHERE id='vo_abcdef0123456789'").get().status, "approved");
  assert.equal(db.prepare("SELECT excluded_item_ids_json FROM outcome_batches WHERE id='reauth-b1'").get().excluded_item_ids_json, '["item-2"]');
  // Exact hash still binds: wrong hash on a fresh batch is refused.
  db.prepare("UPDATE outcome_orders SET status='awaiting_approval' WHERE id='vo_abcdef0123456789'").run(); db.prepare("UPDATE outcome_batches SET status='proof_ready' WHERE id='reauth-b1'").run();
  db.prepare("INSERT INTO outcome_batches (id, order_id, seq, title, summary, count, status, prepared_at, revision_epoch, items_json, items_hash) VALUES ('reauth-b2','vo_abcdef0123456789',2,'Batch 2','Two',2,'awaiting_approval',CURRENT_TIMESTAMP,0,?,'hash-reauth-2')").run(items);
  r = await call(env, "/api/executions/account/decide", { method: "POST", headers: buyer, body: { id: binding.id, batchId: "reauth-b2", itemsHash: "wrong-hash", decision: "approve" } });
  assert.equal(r.status, 409, r.text);
  r = await call(env, "/api/executions/account/decide", { method: "POST", headers: buyer, body: { id: binding.id, batchId: "reauth-b2", itemsHash: "hash-reauth-2", decision: "approve" } });
  assert.equal(r.status, 200, r.text);
});

test("payment truth: checkout.completed and overpaid settlement events mark paid", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_payment", payment_status: "Pending" });
  await seedOrder(db, { id: "vo_0123456789abcdef", status: "awaiting_payment", payment_status: "Pending", payment_reference: "vo_payref2", provider_reference: "chk_2" });
  const send = async (payload) => {
    const raw = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacHex(`${timestamp}.${raw}`, "test-webhook-secret");
    return call(env, "/api/webhooks/bachs", { method: "POST", body: raw, headers: { "X-Bachs-Signature-V2": `t=${timestamp},v1=${signature}` } });
  };
  const completed = await send({ id: "evt_completed", type: "checkout.completed",
    data: { id: "chk_1", reference: "vo_payref1", status: "completed", payment_status: "paid", amount: "5000.00", currency: "NGN", metadata: { outcome_order_id: "vo_abcdef0123456789" } } });
  assert.equal(completed.status, 200, completed.text);
  assert.equal(db.prepare("SELECT payment_status FROM outcome_orders WHERE id='vo_abcdef0123456789'").get().payment_status, "Successful");
  const overpaid = await send({ id: "evt_overpaid", type: "collection.succeeded",
    data: { checkout_id: "chk_2", reference: "vo_payref2", status: "OVERPAID", amount: "4.00", currency: "USD", settlement_amount: "5100.00", settlement_currency: "NGN" } });
  assert.equal(overpaid.status, 200, overpaid.text);
  assert.equal(db.prepare("SELECT payment_status FROM outcome_orders WHERE id='vo_0123456789abcdef'").get().payment_status, "Successful");
});

test("payment truth: lost webhook heals by Bachs reconciliation on status, states separated", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_payment", payment_status: "Pending" });
  db.prepare("UPDATE outcome_orders SET input_pack_status='missing', input_pack_json=NULL, paid_at=NULL WHERE id='vo_abcdef0123456789'").run();
  db.prepare(`INSERT INTO outcome_checkout_sessions (id, order_id, payment_reference, provider_reference, amount_minor, currency, status, environment)
    VALUES ('ocs_test1','vo_abcdef0123456789','vo_payref1','chk_1',500000,'NGN','Pending','sandbox')`).run();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /sandbox-api\.bachs\.io\/v1\/checkout-sessions\/chk_1/);
    return new Response(JSON.stringify({ data: { checkout_id: "chk_1", status: "completed", payment_status: "succeeded", amount: "5000.00", currency: "NGN", reference: "vo_payref1", metadata: { outcome_order_id: "vo_abcdef0123456789" } } }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const status = await call(env, "/api/outcomes/status?id=vo_abcdef0123456789&token=buyer-token");
    assert.equal(status.status, 200, status.text);
    assert.equal(status.json.entry.paymentStatus, "Successful");
    assert.equal(status.json.entry.states.payment.state, "verified");
    assert.equal(status.json.entry.states.brief.state, "incomplete");
    assert.equal(status.json.entry.states.work.state, "waiting_brief");
    assert.match(status.json.entry.statusLabel, /Brief incomplete/);
  } finally { globalThis.fetch = originalFetch; }
});

test("payment truth: paid pursuit outranks newer unpaid duplicate in dashboard", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "queued", payment_status: "Successful" });
  await seedOrder(db, { id: "vo_0123456789abcdef", status: "awaiting_payment", payment_status: "Unpaid", payment_reference: "vo_payref2", provider_reference: "chk_2" });
  db.prepare("UPDATE outcome_orders SET created_at='2026-12-29 10:00:00' WHERE id='vo_abcdef0123456789'").run();
  db.prepare("UPDATE outcome_orders SET created_at='2026-12-29 12:00:00', paid_at=NULL WHERE id='vo_0123456789abcdef'").run();
  const cookie = await buyerCookie(env, db);
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(me.status, 200, me.text);
  assert.equal(me.json.orders[0].id, "vo_abcdef0123456789");
  assert.equal(me.json.orders[0].states.payment.verified, true);
  assert.equal(me.json.orders[1].states.payment.state, "unpaid");
});

test("application brief: email, profiles, consent validated, credentials refused", async () => {
  const { validateInputPack } = await import("../worker/pricing.js");
  const base = INPUT_PACKS["job-application-operator"];
  const ok = validateInputPack("job-application-operator", { ...base,
    application_email: "Apply@Example.com", profile_links: "https://linkedin.com/in/example\nhttps://github.com/example",
    account_creation_consent: "Ask me before creating any account",
    identity_documents_status: "Ask me when a specific application needs them" });
  assert.equal(ok.ok, true, ok.error);
  assert.equal(ok.clean.application_email, "apply@example.com");
  assert.equal(validateInputPack("job-application-operator", { ...base, application_email: "not-an-email" }).ok, false);
  assert.equal(validateInputPack("job-application-operator", { ...base, profile_links: "linkedin.com/in/example" }).ok, false);
  assert.equal(validateInputPack("job-application-operator", { ...base, account_creation_consent: "do whatever" }).ok, false);
  assert.equal(validateInputPack("job-application-operator", { ...base, notes: "password: hunter2" }).ok, false);
  assert.equal(validateInputPack("job-application-operator", { ...base, notes: "otp: 123456" }).ok, false);
});

test("brief truth: validated answers beat stale cache both ways and heal", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "queued", payment_status: "Successful" });
  await seedOrder(db, { id: "vo_0123456789abcdef", status: "queued", payment_status: "Successful", payment_reference: "vo_payref2", provider_reference: "chk_2" });
  // Completed guided answers, stale missing cache: must read complete.
  db.prepare("UPDATE outcome_orders SET input_pack_status='missing' WHERE id='vo_abcdef0123456789'").run();
  // Complete cache, answers gone: must read incomplete with missing fields.
  db.prepare("UPDATE outcome_orders SET input_pack_status='complete', input_pack_json=NULL WHERE id='vo_0123456789abcdef'").run();
  const cookie = await buyerCookie(env, db);
  const me = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(me.status, 200, me.text);
  const done = me.json.orders.find((o) => o.id === "vo_abcdef0123456789");
  const stale = me.json.orders.find((o) => o.id === "vo_0123456789abcdef");
  assert.equal(done.states.brief.complete, true);
  assert.equal(done.inputPackStatus, "complete");
  assert.notEqual(done.operatorState.state, "waiting_brief");
  assert.equal(stale.states.brief.complete, false);
  assert.deepEqual(stale.missingInputPack, ["target_role", "target_location", "experience_context"]);
  assert.equal(db.prepare("SELECT input_pack_status FROM outcome_orders WHERE id='vo_abcdef0123456789'").get().input_pack_status, "complete", "cache healed up");
  assert.equal(db.prepare("SELECT input_pack_status FROM outcome_orders WHERE id='vo_0123456789abcdef'").get().input_pack_status, "missing", "cache healed down");
});

test("brief truth: save response keeps completed pursuit complete beside incomplete duplicate", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "queued", payment_status: "Successful" });
  await seedOrder(db, { id: "vo_0123456789abcdef", status: "queued", payment_status: "Successful", payment_reference: "vo_payref2", provider_reference: "chk_2" });
  db.prepare("UPDATE outcome_orders SET input_pack_status='missing', input_pack_json=NULL WHERE id='vo_abcdef0123456789'").run();
  db.prepare("UPDATE outcome_orders SET input_pack_status='missing', input_pack_json=NULL WHERE id='vo_0123456789abcdef'").run();
  const cookie = await buyerCookie(env, db);
  const r = await call(env, "/api/outcomes/account/input-pack", { method: "POST", headers: { "x-dropimus-buyer": "1", Cookie: cookie }, body: { id: "vo_abcdef0123456789", inputPack: INPUT_PACKS["job-application-operator"] } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.saved.states.brief.complete, true);
  assert.equal(r.json.orders.find((o) => o.id === "vo_abcdef0123456789").states.brief.complete, true);
  assert.equal(r.json.orders.find((o) => o.id === "vo_0123456789abcdef").states.brief.complete, false);
  const src = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.match(src, /setSelectedPursuitId\(entry\.id\)/, "saved pursuit stays pinned");
  assert.match(src, /Complete brief to start\./, "short state heading"); assert.match(src, /entry\.offerName} · \{fmtDate\(entry\.createdAt\)/, "duplicate pursuit named, never blended");
  assert.match(src, /initialReview/, "completed brief opens at review");
});

test("claim_next: assigned pool returns claimed false, unclaimed behind assigned is claimed", async () => {
  const { env, db } = makeEnv();
  for (let i = 0; i < 4; i += 1) {
    await seedOrder(db, { id: `vo_assigned${String(i).padStart(8, "0")}`, email: `a${i}@example.com`,
      payment_reference: `pay_assigned_${i}`, provider_reference: `chk_assigned_${i}` });
  }
  db.prepare("UPDATE outcome_orders SET assigned_agent_id='holder-agent', assigned_agent_name='Holder', claimed_at=CURRENT_TIMESTAMP").run();
  db.prepare("INSERT INTO mcp_agents (id, name, last_seen_at) VALUES ('holder-agent', 'Holder', CURRENT_TIMESTAMP)").run();
  const started = Date.now();
  const empty = await mcp(env, "tools/call", { name: "claim_next", arguments: { agent_id: "agent-z", agent_name: "Agent Z" } });
  assert.equal(toolResult(empty).ok, true, JSON.stringify(toolResult(empty)));
  assert.equal(toolResult(empty).claimed, false);
  assert.equal(toolResult(empty).entry, null);
  assert.ok(Date.now() - started < 5000, "empty eligible pool must not grind assigned candidates");
  await seedOrder(db, { id: "vo_unclaimed0000001", email: "free@example.com",
    payment_reference: "pay_unclaimed_1", provider_reference: "chk_unclaimed_1" });
  const claim = await mcp(env, "tools/call", { name: "claim_next", arguments: { agent_id: "agent-z", agent_name: "Agent Z" } });
  assert.equal(toolResult(claim).claimed, true, JSON.stringify(toolResult(claim)));
  assert.equal(toolResult(claim).entry.id, "vo_unclaimed0000001");
});

test("dashboard hooks: no hook after early returns (blank screen scar)", () => {
  const src = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const dashStart = src.indexOf("function DashboardPage");
  const dash = src.slice(dashStart, src.indexOf("\nfunction OperatorPage", dashStart));
  const firstReturn = dash.indexOf("if (loading && !account) return");
  const hooksAfter = dash.slice(firstReturn).match(/\buse(Effect|State|Memo|Ref|Callback)\s*\(/g) || [];
  assert.deepEqual(hooksAfter, [], "hooks after early returns blank the dashboard when account loads");
});

test("expired approval archives and returns pursuit to agent", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, { status: "awaiting_approval" });
  db.prepare(`INSERT INTO outcome_batches
    (id, order_id, seq, title, summary, count, status, prepared_at, approval_expires_at, items_hash)
    VALUES ('expired-batch','vo_abcdef0123456789',1,'Old batch','Keep this record',2,'awaiting_approval',CURRENT_TIMESTAMP,?, 'hash-old')`)
    .run(new Date(Date.now() - 60_000).toISOString());
  const cookie = await buyerCookie(env, db);
  const r = await call(env, "/api/outcomes/account/me", { headers: { Cookie: cookie } });
  assert.equal(r.status, 200, r.text);
  const order = r.json.orders[0];
  assert.equal(order.status, "agent_working");
  assert.equal(order.records.awaitingApproval, 0);
  assert.equal(order.batches[0].status, "expired");
  assert.equal(order.batches[0].summary, "Keep this record");
  assert.equal(order.operatorState.label, "Agent queued");
});

test("canonical executions API aliases preserve legacy outcomes API", async () => {
  const { env, db } = makeEnv();
  const canonical = await call(env, "/api/executions/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.equal(canonical.status, 200, canonical.text);
  assert.equal(canonical.json.offers.length, 4);
  assert.ok(canonical.json.offers.every((offer) => offer.execution && offer.outcome === offer.execution));
  const legacy = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": "NG" } });
  assert.equal(legacy.status, 200, legacy.text);
  assert.deepEqual(legacy.json.offers.map((offer) => offer.slug), canonical.json.offers.map((offer) => offer.slug));
  const detail = await call(env, "/api/executions/executions/scholarship-operator", { headers: { "cf-ipcountry": "NG" } });
  assert.equal(detail.status, 200, detail.text);
  assert.equal(detail.json.offer.slug, "scholarship-operator");
  assert.equal(detail.json.offer.execution, detail.json.offer.outcome);
  const event = await call(env, "/api/executions/event", { method: "POST", body: { type: "view", slug: "scholarship-operator", source: "audit-test" } });
  assert.equal(event.status, 200, event.text);
  const legacyEvent = await call(env, "/api/outcomes/event", { method: "POST", body: { type: "view", slug: "scholarship-operator", source: "audit-test" } });
  assert.equal(legacyEvent.status, 200, legacyEvent.text);
  await seedOrder(db, {});
  const cookie = await buyerCookie(env, db);
  const me = await call(env, "/api/executions/account/me", { headers: { Cookie: cookie } });
  assert.equal(me.status, 200, me.text);
  assert.equal(me.json.orders.length, 1);
});
