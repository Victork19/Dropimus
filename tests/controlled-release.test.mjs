import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { CONTRACT_VERSION, SALE_MODE, scopeSnapshot, sprintAdmission, sprintEconomics, sprintRefund } from "../worker/pricing.js";
import { SEED_ROUTES, supplySnapshot, categoryReleaseGate, evaluateSaleGate } from "../worker/permission-registry.js";
import { summariseDeliveryOrders, evaluateFloorDelivery } from "../worker/delivery-measurement.js";
import { reviewWithGroq } from "../worker/groq-scar-reviewer.js";

const NOW = new Date("2026-12-30T12:00:00.000Z");

test("controlled release contract freezes conservative floors and zero submitted", () => {
  assert.equal(SALE_MODE, "open_capacity_controlled");
  assert.equal(CONTRACT_VERSION, "open-sprint-v1");
  const snap = scopeSnapshot("job-application-operator", "job-sprint-3d");
  assert.deepEqual(snap.floors, { researched: 10, screened: 5, prepared: 2, submitted: 0 });
  assert.equal(snap.floorsFrozenAtPurchase, true);
  assert.equal(snap.restrictedSupplyOrdinaryCheckout, false);
  assert.match(snap.zeroSubmittedAcknowledgement, /permitted, authorised routes/); assert.doesNotMatch(snap.zeroSubmittedAcknowledgement, /minimum 0/i);
  assert.deepEqual(snap.contractStages.map((s) => s.id), ["researched", "screened", "prepared", "submitted", "completed"]);
});

test("restricted supply is conditional relief-session supply, never ordinary checkout", () => {
  const jobs = supplySnapshot({ routes: SEED_ROUTES, category: "job-application-operator", buyerConfirmationCapacity: 10, now: NOW });
  assert.equal(jobs.guaranteedSupply, 0);
  assert.equal(jobs.ordinaryCheckoutSupply, 0);
  assert.equal(jobs.conditionalSupply, 18);
  assert.equal(jobs.conditionalUsable, 10);
  assert.equal(jobs.restrictedExcludedFromOrdinaryCheckout, 18);
  const clients = supplySnapshot({ routes: SEED_ROUTES, category: "client-acquisition-operator", buyerConfirmationCapacity: 10, now: NOW });
  assert.equal(clients.conditionalSupply, 13);
  assert.equal(clients.ordinaryCheckoutSupply, 0);
  const gate = evaluateSaleGate({ routes: SEED_ROUTES, category: "job-application-operator", promisedSubmittedFloor: 1, buyerConfirmationCapacity: 10, now: NOW });
  assert.equal(gate.decision, "deny");
});

test("category release needs three snapshots over seven days and launchable supply", () => {
  assert.equal(categoryReleaseGate([], NOW).generalSaleAllowed, false);
  const rows = [0, 3, 7].map((days) => ({ capturedAt: new Date(NOW.getTime() - (7 - days) * 86400000).toISOString(), guaranteedSupply: 0 }));
  assert.equal(categoryReleaseGate(rows, NOW).reason, "no_launchable_guaranteed_supply");
  rows.forEach((row) => { row.guaranteedSupply = 2; });
  assert.equal(categoryReleaseGate(rows, NOW).generalSaleAllowed, true);
});

test("workload admission four agents max four weight four", () => {
  assert.equal(sprintAdmission(3, 3, "job-application-operator").admitted, true);
  assert.equal(sprintAdmission(3, 3.2, "job-application-operator").admitted, false);
  assert.equal(sprintAdmission(4, 3.2, "airdrop-hunting-operator").admitted, false);
});

test("stage-weighted refund and economics suspension are explicit", () => {
  const refund = sprintRefund({ priceMinor: 500000, floors: { researched: 10, screened: 5, prepared: 2, submitted: 0 }, delivered: { researched: 10, screened: 5, prepared: 1, submitted: 0 } });
  assert.equal(refund.refundMinor, 125000);
  assert.equal(sprintEconomics({ priceMinor: 500000 }).decision, "unmeasured_no_general_sale");
  assert.equal(sprintEconomics({ priceMinor: 500000, tokenCostMinor: 400000, supportMinutes: 60, supportRateMinorPerMinute: 2000, paymentFeeMinor: 10000 }).decision, "suspend_category_negative_margin");
  const floor = evaluateFloorDelivery({ snapshot: scopeSnapshot("job-application-operator", "job-sprint-3d"), delivered: { researched: 10, screened: 5, prepared: 2, submitted: 0 }, priceMinor: 500000 });
  assert.equal(floor.floorMet, true); assert.equal(floor.refund.refundMinor, 0);
});

test("sandbox delivery never scores as paid delivery", () => {
  const summary = summariseDeliveryOrders([{ payment_environment: "sandbox", payment_status: "Successful", proof_recorded_at: "x", evidence_viewed_at: "x", completed_at: "x" }]);
  assert.equal(summary.score, 4);
  assert.equal(summary.completedPaidWindows, 0);
  assert.equal(summary.gates.twoPaidWindows, false);
});

test("groq wrong model is not trusted as reviewed", async () => {
  const r = await reviewWithGroq({ GROQ_API_KEY: "test", GROQ_MODEL: "openai/gpt-oss-120b" }, { action: "spend_or_generate", payload: {} },
    async () => ({ ok: true, status: 200, json: async () => ({ id: "x", model: "other-model", choices: [{ message: { content: JSON.stringify({ verdict: "pass", scar_ids: [] }) } }] }) }));
  assert.equal(r.reviewed, false);
  assert.equal(r.decision, "escalate");
  assert.equal(r.classification, "wrong_model");
});

test("migration 0048 creates append-only snapshots, admission codes and restricted routes", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0045_permission_registry_supply.sql", import.meta.url), "utf8"));
  db.exec(readFileSync(new URL("../migrations/0048_controlled_release_supply_delivery.sql", import.meta.url), "utf8"));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM permission_routes WHERE status='restricted'").get().n, 7);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM permission_routes WHERE status='launchable'").get().n, 0);
  db.prepare("INSERT INTO supply_snapshots (id, category, snapshot_json) VALUES ('s1','job-application-operator','{}')").run();
  assert.throws(() => db.prepare("UPDATE supply_snapshots SET category='x' WHERE id='s1'").run(), /append-only/);
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sprint_admission_codes'").get());
});

test("open checkout, buyer UI and Desk wire capacity, contract, delivery and measurement", () => {
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  for (const phrase of ["admissionCodeRow", "contractAcknowledgement !== CONTRACT_VERSION", "recordSupplySnapshot", "payment_verified", "brief_accepted", "agent_claimed", "batch_prepared", "proof_recorded", "evidence_viewed", "refund_recorded", "window_completed", "renewal_paid", "/api/desk/delivery", "/api/desk/admission-codes", "/api/desk/delivery/measurement"]) assert.ok(worker.includes(phrase), phrase);
  for (const phrase of ["No admission code", "standing authorisation", "Permitted submissions shown with receipts", "buyerConfirmationCapacity", "contractAcknowledgement"]) assert.ok(ui.includes(phrase), phrase);
  for (const phrase of ["Open capacity, controlled delivery", "Issue admission code", "Completed paid windows", "Sandbox never counts as paid proof"]) assert.ok(desk.includes(phrase), phrase);
});

test("audit P0 regressions: 3-day clock, sandbox isolation, refund idempotency", () => {
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const doctrine = readFileSync(new URL("../worker/doctrine.js", import.meta.url), "utf8");
  const metrics = readFileSync(new URL("../worker/metrics.js", import.meta.url), "utf8");
  assert.match(worker, /\[3,7,14,30\]/);
  assert.match(doctrine, /window_days IN \(3,7,14,30\)/);
  assert.match(metrics, /window_days IN \(3, 7, 14, 30\)/); // slice D: active-window days in SQL aggregate
  const pool = readFileSync(new URL("../worker/capacity-pool.js", import.meta.url), "utf8");
  assert.match(pool, /COALESCE\(payment_environment,'live'\) != 'sandbox'/);
  assert.match(worker, /refund_already_recorded/);
  assert.match(worker, /refund_amount_missing/);
  assert.match(worker, /refund_order_not_paid/);
});
