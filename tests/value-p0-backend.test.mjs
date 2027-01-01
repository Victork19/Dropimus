import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { capacityState, reserveCapacity } from "../worker/doctrine.js";
import { initiateBachsRefund, assessRefundDue, refundQueue, executionsPaymentEvent, publicCapacity, handleExecutions } from "../worker/executions.js";
import { economicsStopGates, recordDeliveryEvent, deliverySummary } from "../worker/delivery-measurement.js";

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
    BACHS_API_KEY: "sk_sandbox_testkey1234567890", VALUE_SEQUENCE_HOLDS: '0',
    FRONTEND_ORIGIN: "https://app.dropimus.com", PUBLIC_ORIGIN: "https://dropimus.com", DESK_ORIGIN: "https://desk.dropimus.com",
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
  } };
}
async function call(env, path, { method = "GET", body, headers = {} } = {}) {
  const r = await worker.fetch(new Request(`https://worker.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: "https://desk.dropimus.com", "x-dropimus-desk": "1", "cf-ipcountry": "NG", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, headers: r.headers, json, text };
}
async function seedAgent(db, id) {
  db.prepare("INSERT INTO agent_credentials (id, agent_id, name, role, token_hash) VALUES (?, ?, ?, 'worker', ?)")
    .run(`cred_${id}`, id, id, await sha(`token-${id}`));
  const seen = new Date().toISOString();
  db.prepare(`INSERT INTO mcp_agents (id, name, status, current_action, last_method, last_seen_at, first_seen_at, updated_at)
    VALUES (?, ?, 'connected', '', 'notifications/initialized', ?, ?, ?)`).run(id, id, seen, seen, seen);
  db.prepare(`INSERT INTO agent_allocation_settings (agent_id, daily_minutes_per_execution, slice_minutes, max_concurrent_executions)
    VALUES (?, 120, 25, 5)`).run(id);
}
async function seedOrder(db, id, slug, overrides = {}) {
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency,
     status, payment_status, payment_environment, is_test, token_hash, paid_at, window_days,
     scope_id, scope_snapshot_json, input_pack_status, assigned_agent_id, assigned_agent_name,
     refund_due_minor, refund_status, bachs_charge_id, partner_commission_minor)
    VALUES (?, ?, ?, 'Buyer One', ?, 'Pursuit', 'Brief supplied.', 500000, 'NGN',
     ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 3, ?, ?, 'complete', ?, ?, ?, ?, ?, ?)`)
    .run(id, slug, slug, overrides.email || `${id}@example.com`,
      overrides.status || "in_delivery", overrides.paymentStatus || "Successful",
      overrides.environment || "live", overrides.isTest ? 1 : 0,
      await sha(overrides.token || "token"), overrides.scopeId || null,
      overrides.snapshot ? JSON.stringify(overrides.snapshot) : null,
      overrides.assignedAgentId || null, overrides.assignedAgentName || null,
      overrides.refundDueMinor || 0, overrides.refundStatus || "none",
      overrides.chargeId || null, overrides.partnerCommissionMinor || 0);
}

test("one pool: legacy active orders count against sprint admission, public capacity strips agent internals", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-secret-name");
  await seedOrder(db, "drp_pool00000001", "job-application-operator");
  await seedOrder(db, "drp_pool00000002", "grant-hunter-operator");
  await seedOrder(db, "drp_pool00000003", "client-acquisition-operator");
  await seedOrder(db, "drp_pool00000004", "job-application-operator");
  const capacity = await capacityState(env, null, "job-application-operator");
  assert.equal(capacity.poolDemand, 4);
  assert.equal(capacity.eligibleSupplyBySlug, undefined, "supply is counted once, never per slug");
  assert.ok(capacity.poolPlacesOpen >= 0);
  const pub = publicCapacity(capacity, { admitted: false, activeSprints: 4, maxActiveSprints: 4 });
  assert.deepEqual(Object.keys(pub).sort(), ["label", "maxActiveSprints", "placesOpen", "purchasable", "state", "waitlist"]);
  const offers = await call(env, "/api/outcomes/offers");
  assert.equal(offers.status, 200, offers.text);
  assert.equal(offers.json.sprintAdmission.activeSprints, 4);
  assert.equal(offers.json.sprintAdmission.admitted, false);
  assert.equal(offers.json.capacity.placesOpen, 0);
  assert.ok(offers.json.offers.every((o) => o.availability.purchasable === false && o.availability.waitlist === true));
  for (const forbidden of ["agent-secret-name", "dynamicCapacity", "supplyMinutesPerDay", "eligibleSupplyBySlug", "bySlug", "lastSeenAt", "queuePosition", "partnerRateBps"])
    assert.ok(!offers.text.includes(forbidden), `public offers leak ${forbidden}`);
  const reservation = await reserveCapacity(env, "drp_poolreserve1", "job-application-operator", 30, { poolLimit: 4 });
  assert.equal(reservation.ok, false, "parallel sprint checkout cannot race past the pool cap");
});

test("buyer status payload: refund status SLA clawback present, agent internals stripped", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_buyer0000001", "job-application-operator", {
    assignedAgentId: "agent-secret-id", assignedAgentName: "Secret Agent Name",
    refundDueMinor: 125000, refundStatus: "queued", partnerCommissionMinor: 200000,
  });
  db.prepare("UPDATE outcome_orders SET partner_clawback_minor = 50000, partner_clawback_status = 'pending', refund_sla_due_at = ? WHERE id = ?")
    .run(new Date(Date.now() + 3600000).toISOString(), "drp_buyer0000001");
  const r = await call(env, "/api/outcomes/status?id=drp_buyer0000001&token=token");
  assert.equal(r.status, 200, r.text);
  assert.ok(!r.text.includes("Secret Agent Name"), r.text);
  assert.ok(!r.text.includes("agent-secret-id"), r.text);
  assert.ok(!r.text.includes("operatorFacts"), r.text);
  const order = r.json.order || r.json.entry || r.json;
  assert.equal(order.refund.status, "queued");
  assert.equal(order.refund.outstandingMinor, 125000);
  assert.equal(order.refund.sla.initiateWithinHours, 48);
  assert.equal(order.refund.clawback.clawbackMinor, 50000);
  assert.equal(order.refund.clawback.status, "pending");
});

test("refund assess queues floor shortfall; Bachs initiation is idempotent with mock fetch, webhook pays and claws back", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_refund000001", "job-application-operator", {
    status: "proof_ready", environment: "sandbox", isTest: true,
    snapshot: { floors: { researched: 10, screened: 5, prepared: 2, submitted: 0 } },
    chargeId: "chg_test_123", partnerCommissionMinor: 200000,
  });
  const assessed = await assessRefundDue(env, "drp_refund000001");
  assert.equal(assessed.ok, true, JSON.stringify(assessed));
  assert.equal(assessed.refundDueMinor, 500000, "zero controllable work is a full refund");
  assert.equal(assessed.queued, true);
  let queue = await refundQueue(env);
  assert.equal(queue.queue.length, 1);
  assert.equal(queue.queue[0].refund.status, "queued");
  assert.equal(queue.exposureMinorByCurrency.NGN, 500000);

  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body), auth: options.headers.Authorization });
    return Response.json({ data: { id: "rfd_test_1", status: "processing" } });
  };
  const initiated = await initiateBachsRefund(env, "drp_refund000001", { amountMinor: 250000, fetchImpl });
  assert.equal(initiated.ok, true, JSON.stringify(initiated));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://sandbox-api.bachs.io/v1/refunds");
  assert.equal(calls[0].body.charge_id, "chg_test_123");
  assert.equal(calls[0].body.amount, "2500.00");
  assert.ok(calls[0].body.reference.startsWith("drp_refund_"));
  assert.equal(calls[0].body.idempotency_key, calls[0].body.reference);
  assert.ok(!JSON.stringify(initiated).includes("sk_sandbox"), "key never returned");
  const replay = await initiateBachsRefund(env, "drp_refund000001", { amountMinor: 250000, fetchImpl });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(calls.length, 1, "processing refund is never sent twice");
  let row = db.prepare("SELECT refund_status, partner_clawback_minor, partner_clawback_status FROM outcome_orders WHERE id = 'drp_refund000001'").get();
  assert.equal(row.refund_status, "processing");
  assert.equal(row.partner_clawback_minor, 200000, "clawback exposure covers the full amount still due");
  assert.equal(row.partner_clawback_status, "pending");

  const paid = await executionsPaymentEvent(env,
    { id: "evt_refund_paid_1", type: "refund.paid" },
    { id: "rfd_test_1", charge_id: "chg_test_123", reference: calls[0].body.reference, amount: "2500.00", currency: "NGN", status: "success" });
  assert.equal(paid.applied, true, JSON.stringify(paid));
  row = db.prepare("SELECT refunded_minor, refund_status, partner_clawback_status FROM outcome_orders WHERE id = 'drp_refund000001'").get();
  assert.equal(row.refunded_minor, 250000);
  assert.equal(row.refund_status, "partially_paid");
  assert.equal(row.partner_clawback_status, "pending", "remaining due keeps clawback pending");
  queue = await refundQueue(env);
  assert.equal(queue.queue[0].refund.outstandingMinor, 250000);
});

test("refund initiation refuses without charge id and never calls Bachs", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_refund000002", "job-application-operator", {
    environment: "sandbox", isTest: true, refundDueMinor: 100000, refundStatus: "queued",
  });
  let called = 0;
  const result = await initiateBachsRefund(env, "drp_refund000002", {
    fetchImpl: async () => { called += 1; return Response.json({}, { status: 404 }); },
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, "charge-id-missing");
  assert.equal(result.refund.status, "manual_required");
  assert.equal(called, 0, "no Bachs call at all without a charge or checkout session");
  const row = db.prepare("SELECT refund_status FROM outcome_orders WHERE id = 'drp_refund000002'").get();
  assert.equal(row.refund_status, "manual_required");
});

test("economics recording and stop gates: median, hard error, 48h start, cleared cohort", async () => {
  const now = new Date().toISOString();
  const rows = [300, 320, 280].map((m) => ({ slug: "job-application-operator", completed_at: now, fulfilment_minutes: m, hard_error_count: 0, start_delay_hours: 2 }));
  const gate = economicsStopGates(rows);
  assert.equal(gate.salesPaused, true);
  assert.equal(gate.medianFulfilmentMinutes, 300);
  assert.ok(gate.reasons[0].startsWith("median_fulfilment_300m"));
  assert.equal(economicsStopGates(rows.slice(0, 2)).salesPaused, false, "median gate needs 3 completed");
  assert.equal(economicsStopGates([{ completed_at: now, fulfilment_minutes: 60, hard_error_count: 1 }]).salesPaused, true);
  assert.equal(economicsStopGates([{ completed_at: now, fulfilment_minutes: 60, start_delay_hours: 49 }]).salesPaused, true);
  assert.equal(economicsStopGates(rows, { clearedAt: new Date(Date.now() + 1000).toISOString() }).salesPaused, false,
    "Desk-cleared cohort does not re-trip");

  const { env, db } = makeEnv();
  await seedOrder(db, "drp_econ00000001", "job-application-operator", { status: "proof_ready" });
  const recorded = await recordDeliveryEvent(env, {
    orderId: "drp_econ00000001", type: "window_completed", environment: "live", isTest: false,
    idempotencyKey: "econ-1",
    measurement: { floorMet: true, stageMinutes: { researched: 90, screened: 60, prepared: 120, support: 30 },
      partnerCommissionMinor: 50000, paymentFeeMinor: 7500, hardErrorCount: 0, startDelayHours: 3 },
  });
  assert.equal(recorded, true);
  const measurement = db.prepare("SELECT fulfilment_minutes, stage_minutes_json, partner_commission_minor, payment_fee_minor FROM delivery_measurements WHERE order_id = 'drp_econ00000001'").get();
  assert.equal(measurement.fulfilment_minutes, 300, "stage minutes sum to fulfilment minutes");
  assert.equal(JSON.parse(measurement.stage_minutes_json).prepared, 120);
  assert.equal(measurement.partner_commission_minor, 50000);
  assert.equal(measurement.payment_fee_minor, 7500);
  const summary = await deliverySummary(env);
  assert.equal(summary.economics.medianFulfilmentMinutes, 300);
});

test("economics gate pauses sales for the measured category only in public offers", async () => {
  const { env, db } = makeEnv();
  await seedAgent(db, "agent-econ-test");
  for (let i = 1; i <= 3; i += 1) {
    const id = `drp_econpause00${i}`;
    await seedOrder(db, id, "job-application-operator", { status: "proof_ready" });
    // Completed window: marker stamped, so capacity is clear and
    // only the economics gate pauses this category.
    db.prepare("UPDATE outcome_orders SET window_completed_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    db.prepare(`INSERT INTO delivery_measurements (order_id, environment, is_test, completed_at, fulfilment_minutes, hard_error_count, start_delay_hours)
      VALUES (?, 'live', 0, CURRENT_TIMESTAMP, 300, 0, 2)`).run(id);
  }
  const offers = await call(env, "/api/outcomes/offers");
  assert.equal(offers.status, 200, offers.text);
  const job = offers.json.offers.find((o) => o.slug === "job-application-operator");
  const grant = offers.json.offers.find((o) => o.slug === "grant-hunter-operator");
  assert.equal(job.availability.purchasable, false);
  assert.equal(job.availability.state, "economics_paused");
  assert.equal(grant.availability.purchasable, true, JSON.stringify(grant.availability));
});

test("desk refund endpoints require Desk auth and exact confirm", async () => {
  const { env, db } = makeEnv();
  await seedOrder(db, "drp_deskrefund01", "job-application-operator", { refundDueMinor: 100000, refundStatus: "queued" });
  // Direct handler call: worker/index.js routing for /api/desk/* is
  // coordinator-owned integration (delivery/admission routes have the
  // same pre-existing forwarding gap).
  const direct = async (path, { method = "GET", body, admin = false } = {}) => {
    const url = new URL(`https://worker.test${path}`);
    const r = await handleExecutions(new Request(url, { method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body) }), env, url, {}, admin);
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
    return { status: r.status, json, text };
  };
  const denied = await direct("/api/desk/refunds");
  assert.equal(denied.status, 403, denied.text);
  const queue = await direct("/api/desk/refunds", { admin: true });
  assert.equal(queue.status, 200, queue.text);
  assert.equal(queue.json.queue.length, 1);
  const unconfirmed = await direct("/api/desk/refunds/initiate", { method: "POST", admin: true, body: { orderId: "drp_deskrefund01" } });
  assert.equal(unconfirmed.status, 400);
  assert.match(unconfirmed.json.error, /Nothing was sent to Bachs/);
});
