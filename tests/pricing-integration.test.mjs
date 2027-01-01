import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { scopeFor, scopeSnapshot } from "../worker/pricing.js";
import { buyerScopeSnapshot } from "../worker/executions.js";
import { routeMetaFor } from "../worker/route-meta.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort();
function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  class Statement { constructor(sql, args = []) { this.sql = sql; this.args = args; } bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const i = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(i.changes) } }; } }
  try {
    db.prepare("INSERT OR IGNORE INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES ('cred-test-capacity', 'agent-test-capacity', 'Capacity Agent', 'worker', 'hash-test-capacity')").run();
    db.prepare("INSERT OR IGNORE INTO mcp_agents (id, name, status, last_seen_at, first_seen_at, updated_at) VALUES ('agent-test-capacity', 'Capacity Agent', 'connected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").run();
    db.prepare("INSERT OR IGNORE INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions) VALUES ('agent-test-capacity', 120, 25, 20)").run();
  } catch {}
  return { db, env: { DB: { prepare: (sql) => new Statement(sql), batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct-horse-battery", SESSION_SECRET: "test-session-secret",
    BACHS_API_KEY: "sk_sandbox_test", VALUE_SEQUENCE_HOLDS: '0', BACHS_WEBHOOK_SECRET: "test-webhook-secret",
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) } } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, { method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "cf-ipcountry": "NG", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
const grantPack = { applicant_type: "Registered business", funding_purpose: "Equipment for studio", sector: "Media", operating_country: "Nigeria" };
const jobPack = { target_role: "Remote support", target_location: "Remote", experience_context: "Three years support" };

test("canonical offers expose Job and Client ₦5,000 sprints, scholarship only bundle scope", async () => {
  const { env } = makeEnv();
  const r = await call(env, "/api/outcomes/offers");
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.offers.length, 4);
  assert.equal(r.json.sprintAdmission.maxActiveSprints, 4);
  for (const offer of r.json.offers) {
    const expectedScopes = 1;
    assert.equal(offer.scopes.length, expectedScopes, offer.slug);
    assert.equal(offer.windows.length, expectedScopes, offer.slug);
    if (offer.slug === "scholarship-operator") {
      const bundle = offer.scopes.find((scope) => scope.id === "scholarship-full-access-applications");
      assert.equal(bundle.kind, "execution_bundle");
      assert.equal(bundle.ngn, 14900);
      assert.equal(bundle.recordCount, 15204); assert.equal(bundle.shippedRecordCount, 15204); assert.equal(bundle.floors.prepared, 10); assert.equal(bundle.floors.submitted, 0); assert.equal(bundle.partnerRateBps, undefined);
      assert.equal(bundle.purchasePath, "/scholarships");
    }
    const scholarship = offer.slug === "scholarship-operator";
    assert.equal(offer.flagship, ["job-application-operator","client-acquisition-operator"].includes(offer.slug), offer.slug);
    assert.equal(offer.scopes[0].kind, scholarship ? "execution_bundle" : "sprint", offer.slug);
    assert.equal(offer.scopes[0].ngn, scholarship ? 14900 : 5000, offer.slug);
    assert.equal(offer.scopes[0].days, scholarship ? 14 : 3, offer.slug);
    if (offer.flagship) { assert.equal(offer.scopes[0].floors, null, offer.slug); assert.deepEqual(offer.scopes[0].caps, {}, offer.slug); assert.equal(offer.scopes[0].buyerVolumeDisplay, "actual_counts_only", offer.slug); assert.equal(offer.windows[0].floors, null, offer.slug); assert.deepEqual(offer.windows[0].caps, {}, offer.slug); }
    else assert.equal(offer.scopes[0].floors.submitted, 0, offer.slug);
    assert.equal(offer.pilotNgn, scholarship ? 14900 : 5000, offer.slug);
    assert.deepEqual(offer.subNgn, scholarship ? [14900, 14900] : [5000, 5000], offer.slug);
    assert.equal(offer.pilotDisplay, scholarship ? "₦14,900" : "₦5,000", offer.slug);
    assert.equal(offer.subDisplay, scholarship ? "₦14,900" : "₦5,000", offer.slug);
    assert.ok(!offer.scopes.some((scope) => scope.id === "scholarship-sprint-3d"), offer.slug);
    assert.equal(offer.defaultScopeId, offer.scopes[0].id, offer.slug);
  }
});

test("checkout waitlists third sprint with no payment, sale gate recorded when admitted", async () => {
  const { env, db } = makeEnv();
  const seed = (id, slug, scope) => db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, status, payment_status, token_hash, scope_id, scope_name, window_days)
    VALUES (?, ?, 'Sprint', 'Seed Buyer', ?, 'Seed', 'Seed sprint order details here.', 500000, 'NGN', 'in_delivery', 'Successful', 'hash', ?, 'Sprint', 3)`)
    .run(id, slug, `${id}@example.com`, scope);
  seed("seed_sprint_1", "job-application-operator", "job-sprint-3d");
  seed("seed_sprint_2", "scholarship-operator", "scholarship-sprint-3d");
  seed("seed_sprint_3", "client-acquisition-operator", "client-sprint-3d");
  seed("seed_sprint_4", "job-application-operator", "job-sprint-3d");
  const body = { slug: "client-acquisition-operator", scopeId: "client-sprint-3d", name: "Buyer One", email: "buyer@real.test", details: "Client sprint for clinic websites.", consent: true, inputPack: { service_offered: "Website redesign for private clinics that lifts bookings", ideal_client: "Private clinics with 10 plus staff", target_market: "Private clinics in Lagos and Abuja", proof_or_assets: "12 clinic websites delivered, portfolio link, bookings up 31 percent", offer_pricing: "NGN 450,000 per website project", channel: "Email from our domain and WhatsApp business number", exclusions: "No current clients, no competitors, no purchased lists" } };
  const full = await call(env, "/api/outcomes/checkout", { method: "POST", body });
  assert.equal(full.status, 409, full.text);
  assert.equal(full.json.waitlist, true);
  assert.equal(full.json.sprintAdmission.admitted, false);
  assert.equal(full.json.sprintAdmission.activeSprints, 4);
  assert.match(full.json.error, /no payment is taken/);
  assert.equal(db.prepare("SELECT count(*) AS c FROM outcome_orders WHERE email = 'buyer@real.test'").get().c, 0, "no order, no payment");
  const offers = await call(env, "/api/outcomes/offers");
  assert.equal(offers.json.sprintAdmission.admitted, false);
  assert.ok(offers.json.offers.filter((o) => o.flagship).every((o) => o.availability.purchasable === false && o.availability.waitlist === true)); assert.equal(offers.json.offers.find((o) => o.slug === "grant-hunter-operator").availability.purchasable, false);
  db.prepare("UPDATE outcome_orders SET status = 'proof_ready', window_completed_at = CURRENT_TIMESTAMP WHERE id IN ('seed_sprint_2','seed_sprint_4')").run();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ checkout_url: "https://pay.example.test/sprint", checkout_id: "chk_sprint" });
  try {
    const ok = await call(env, "/api/outcomes/checkout", { method: "POST", body });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.scopeId, "client-sprint-3d");
    assert.equal(ok.json.depositDisplay, "₦5,000");
    assert.equal(ok.json.sprintAdmission.admitted, true);
    assert.equal(ok.json.saleGate.decision, "allow");
    assert.equal(ok.json.saleGate.promisedSubmittedFloor, 0);
    const decision = db.prepare("SELECT gate, category, promised_submitted_floor, decision FROM supply_gate_decisions ORDER BY created_at DESC, rowid DESC LIMIT 1").get();
    assert.equal(decision.gate, "sale");
    assert.equal(decision.category, "client-acquisition-operator");
    assert.equal(decision.promised_submitted_floor, 0);
    assert.equal(decision.decision, "allow");
  } finally { globalThis.fetch = originalFetch; }
});

test("fallback, legal and meta prices sync to the one sprint", () => {
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const legal = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const meta = readFileSync(new URL("../worker/index.js", import.meta.url), "utf8");
  for (const [name, text] of [["fallback", ui], ["legal", legal], ["meta", meta]]) {
    assert.doesNotMatch(text, /₦(?:6,500|7,500|12,500|15,000|18,000|20,000|25,000|30,000)(?![0-9,])|NGN (?:6,500|7,500|12,500|15,000|18,000|20,000|25,000|30,000)(?![0-9,])/, name);
  }
  assert.match(legal, /each one 3-day sprint for ₦5,000/); assert.match(legal, /shippedRoutesLabel[^`]*non-closed labelled scholarship routes \(\$\{verifiedShippedLabel\} verified; the strict core count is shown once, from the live offer API/); assert.doesNotMatch(legal, /1,434 strict/); assert.match(legal, /guaranteed minimum of 10 preparation workflows/); assert.doesNotMatch(legal, /1,465 verified|up to 10 qualifying/); assert.doesNotMatch(ui, /partnerRateBps|1,465 verified/);
  assert.match(legal, /Submissions and outreach happen only on permitted routes/); assert.doesNotMatch(legal, /submitted minimum|outreach sent minimum|minimum 0|Job 10 researched|Client 15 researched|submitted cap 20|outreach sent cap 20/i);
  assert.match(legal, /Refund equals price multiplied by the sum of frozen stage weight times shortfall ratio/);
  for (const id of ["job-sprint-3d", "scholarship-full-access-applications", "grant-sprint-3d", "client-sprint-3d"])
    assert.ok(ui.includes(id), id);
  assert.doesNotMatch(ui, /"id":"(?:job-search-shortlist|scholarship-discovery|grant-discovery|client-prospect-discovery|airdrop-monitoring-7)"/);
});

test("submission path wires permission gate and supply ledger", () => {
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  assert.match(worker, /evaluateSubmissionGate\(\{ route,/);
  assert.match(worker, /permission_route_id/);
  assert.match(worker, /INSERT OR IGNORE INTO supply_ledger/);
  assert.match(worker, /receipt_verified/);
  assert.match(worker, /stage_only/);
  assert.match(worker, /recordGateDecision\(env, \{ gate: "submission"/);
  assert.match(worker, /checkoutGate\(env, body\.slug, selectedWindow, body\)/);
});

test("geo pricing: local display by country, exact charge currency at checkout", async () => {
  const cases = [
    ["NG", "NGN", "₦5,000", "NGN", "₦5,000", false],
    ["GH", "GHS", null, "USD", "$4.00", true],
    ["GB", "GBP", null, "USD", "$4.00", true],
    ["KE", "KES", null, "USD", "$4.00", true],
    ["US", "USD", "$4.00", "USD", "$4.00", false],
    ["ZZ", "USD", "$4.00", "USD", "$4.00", false],
  ];
  for (const [country, currency, local, chargeCurrency, charge, indicative] of cases) {
    const { env } = makeEnv();
    const r = await call(env, "/api/outcomes/offers", { headers: { "cf-ipcountry": country } });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.currency, currency, country);
    assert.equal(r.json.sprintAdmission.maxActiveSprints, 4, country);
    for (const offer of r.json.offers) {
      const scholarship = offer.slug === "scholarship-operator";
      const expectedCharge = scholarship ? (country === "NG" ? "₦14,900" : "$12.00") : charge;
      const expectedLocal = scholarship && country === "NG" ? "₦14,900" : scholarship && local ? "$12.00" : local;
      assert.equal(offer.displayCurrency, currency, `${country} ${offer.slug}`);
      assert.equal(offer.chargeCurrency, chargeCurrency, `${country} ${offer.slug}`);
      assert.equal(offer.chargeDisplay, expectedCharge, `${country} ${offer.slug}`);
      assert.equal(offer.indicative, indicative, `${country} ${offer.slug}`);
      if (expectedLocal) assert.equal(offer.localDisplay, expectedLocal, `${country} ${offer.slug}`);
      else assert.notEqual(offer.localDisplay, expectedCharge, `${country} local indicative differs from charge`);
      assert.equal(offer.scopes[0].chargeDisplay, expectedCharge, `${country} scope charge`);
      if (country !== "NG") assert.doesNotMatch(offer.capText, /₦5,000/, `${country} capText geo`);
    }
    if (indicative) assert.match(r.json.note, /indicative rate\. Checkout charges USD: flagship sprints \$4\.00, scholarship database \$4\.00, scholarship bundle \$12\.00/);
  }
  // Checkout from Ghana charges USD 400 minor, stores charge display, keeps local indicative separate.
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  let bachsBody = null;
  globalThis.fetch = async (url, init) => { bachsBody = JSON.parse(init.body); return Response.json({ checkout_url: "https://pay.example.test/gh", checkout_id: "chk_gh" }); };
  try {
    const ok = await call(env, "/api/outcomes/checkout", { method: "POST", headers: { "cf-ipcountry": "GH" },
      body: { slug: "job-application-operator", scopeId: "job-sprint-3d", name: "Buyer One", email: "buyer@real.test", details: "Remote support roles sprint.", consent: true, inputPack: jobPack } });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.chargeCurrency, "USD");
    assert.equal(ok.json.chargeDisplay, "$4.00");
    assert.equal(ok.json.depositDisplay, "$4.00");
    assert.equal(ok.json.displayCurrency, "GHS");
    assert.notEqual(ok.json.localDisplay, "$4.00");
    const row = db.prepare("SELECT deposit_minor, checkout_currency, deposit_display, country, currency FROM outcome_orders WHERE id = ?").get(ok.json.id);
    assert.equal(row.deposit_minor, 400);
    assert.equal(row.checkout_currency, "USD");
    assert.equal(row.deposit_display, "$4.00");
    assert.equal(row.country, "GH");
    assert.equal(row.currency, "GHS");
    assert.equal(bachsBody.pricing.currency, "USD");
    assert.equal(Number(bachsBody.pricing.amount), 4);
  } finally { globalThis.fetch = originalFetch; }
  const legal = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(legal, /Outside Nigeria the sprint is charged at the USD 4\.00 anchor/);
  assert.match(legal, /indicative conversions only/);
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /7-day operating window/);
  assert.match(ui, /selectedWindow\?\.chargeDisplay/);
});

test("Job and Client buyer copy shows actual counts, internal floors stay for refunds", async () => {
  const { env } = makeEnv();
  const r = await call(env, "/api/outcomes/offers");
  assert.equal(r.status, 200, r.text);
  const banned = /\b(?:10|15) (?:roles |prospects )?researched\b|minimum (?:10|15|8|5|2)\b|caps of (?:60|25|20|10)\b|submitted cap 20|outreach sent cap 20|submitted minimum|outreach sent minimum|minimum 0|guaranteed minimum (?:10|15)/i;
  for (const slug of ["job-application-operator", "client-acquisition-operator"]) {
    const offer = r.json.offers.find((item) => item.slug === slug);
    assert.ok(offer, slug);
    assert.doesNotMatch(JSON.stringify(offer), banned, slug);
    assert.match(offer.execution, /agent keeps working through the window/i, slug);
    assert.match(offer.execution, /actual work and proof/i, slug);
    assert.doesNotMatch(routeMetaFor(`/executions/${slug}`).description, banned, slug);
    const snap = scopeSnapshot(slug, offer.scopes[0].id);
    assert.equal(snap.version, 8, slug);
    assert.equal(snap.buyerVolumeDisplay, "actual_counts_only", slug);
    assert.ok(snap.floors.researched > 0, `${slug} internal floor retained`);
    assert.ok(snap.caps.researched > snap.floors.researched, `${slug} internal cap retained`);
    const buyerSnap = buyerScopeSnapshot({ slug, scope_snapshot_json: JSON.stringify(snap) });
    assert.equal(buyerSnap.floors, null, slug);
    assert.deepEqual(buyerSnap.caps, {}, slug);
    assert.equal(buyerSnap.refundStageWeights, undefined, slug);
    assert.doesNotMatch(JSON.stringify(buyerSnap), banned, slug);
  }
  assert.deepEqual(scopeFor("job-application-operator", "job-sprint-3d").floors, { researched: 10, screened: 5, prepared: 2, submitted: 0 });
  assert.deepEqual(scopeFor("client-acquisition-operator", "client-sprint-3d").floors, { researched: 15, qualified: 8, prepared: 5, submitted: 0 });
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const positioning = readFileSync(new URL("../src/positioning.ts", import.meta.url), "utf8");
  assert.doesNotMatch(positioning, /Minimum 10 roles|15 prospects|15 researched|submitted cap 20|outreach sent cap 20/i);
  assert.match(ui, /Agent works through the full sprint/); assert.doesNotMatch(ui + positioning, /submitted minimum|outreach sent minimum|minimum 0/i);
  assert.match(ui, /Actual work counts are shown below/);
});
