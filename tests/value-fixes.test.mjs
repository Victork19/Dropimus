// Value fixes, 31 Dec 2026: window-close refund sweep with idempotent
// recompute until initiating, receipt invariant with proof_kind and
// batch guard, distinct floor stages, prepared single source with
// idle next action owner age, buyer refund state wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  sweepWindowCloseRefunds, assessRefundDue, queueRefundDue,
  deliveredFromLedger, proofKindOf, buyerRefund,
} from "../worker/executions.js";
import { recordWorkItem, workLedgerFor } from "../worker/orchestration.js";
import { evidenceSummary, itemIsSubmitted } from "../src/evidence-summary.js";
import { validateScarAction } from "../worker/scar-layer.js";

const migrations = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((n) => n.endsWith(".sql")).sort();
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
    DB: { prepare: (sql) => new Statement(sql),
      batch: async (ss) => { const o = []; for (const s of ss) o.push(await s.run()); return o; } },
    SESSION_SECRET: "test-session-secret",
  } };
}
function seedOrder(db, id, slug, { floors, dueAt, refundStatus = "none", refundDueMinor = 0 } = {}) {
  const started = new Date(Date.parse(dueAt) - 3 * 86400000).toISOString();
  db.prepare(`INSERT INTO outcome_orders
    (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency,
     status, payment_status, payment_environment, is_test, token_hash, paid_at, window_days,
     scope_snapshot_json, input_pack_status, execution_started_at, due_at,
     refund_status, refund_due_minor)
    VALUES (?, ?, ?, 'Buyer', ?, 'Pursuit', 'Brief.', 500000, 'NGN', 'in_delivery', 'Successful',
     'live', 0, 'token-hash', ?, 3, ?, 'complete', ?, ?, ?, ?)`)
    .run(id, slug, slug, `${id}@example.com`, started,
      JSON.stringify({ floors, refundStageWeights: { researched: 0.25, screened: 0.25, qualified: 0.25, eligibilityChecked: 0.25, prepared: 0.5, monitoringBatches: 0.25 } }),
      started, dueAt, refundStatus, refundDueMinor);
}

test("1 window-close sweep queues floor refund, recomputes idempotently, cancels on late delivery, locks at initiating", async () => {
  const { env, db } = makeEnv();
  const dueAt = new Date(Date.now() - 3600000).toISOString();
  seedOrder(db, "drp_sweep0000001", "job-application-operator",
    { floors: { researched: 10, screened: 5, prepared: 2, submitted: 0 }, dueAt });
  seedOrder(db, "drp_sweep0000002", "job-application-operator",
    { floors: { researched: 10, screened: 5, prepared: 2, submitted: 0 },
      dueAt: new Date(Date.now() + 86400000).toISOString() });

  const first = await sweepWindowCloseRefunds(env);
  assert.equal(first.checked, 1, "only the ended window is swept");
  assert.equal(first.queued, 1);
  let row = db.prepare("SELECT refund_status, refund_due_minor, refund_sla_due_at FROM outcome_orders WHERE id = 'drp_sweep0000001'").get();
  assert.equal(row.refund_status, "queued");
  assert.equal(row.refund_due_minor, 500000, "zero controllable work is a full refund");
  assert.equal(Date.parse(row.refund_sla_due_at), Date.parse(dueAt) + 48 * 3600000,
    "SLA runs from window close, not sweep discovery");
  let requests = db.prepare("SELECT * FROM refund_requests WHERE order_id = 'drp_sweep0000001'").all();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].amount_minor, 500000);
  const requestId = requests[0].id;

  const second = await sweepWindowCloseRefunds(env);
  assert.equal(second.queued, 1);
  requests = db.prepare("SELECT * FROM refund_requests WHERE order_id = 'drp_sweep0000001'").all();
  assert.equal(requests.length, 1, "recompute is idempotent: one queued request");
  assert.equal(requests[0].id, requestId);
  assert.equal(requests[0].amount_minor, 500000);

  // Late delivery meets every floor: recompute cancels the queue.
  for (let i = 1; i <= 10; i += 1)
    await recordWorkItem(env, { orderId: "drp_sweep0000001", item: { id: `r${i}`, title: `Role ${i}`, destination: `https://example.com/${i}` }, stage: i <= 5 ? "screened" : "researched" });
  for (let i = 1; i <= 2; i += 1)
    await recordWorkItem(env, { orderId: "drp_sweep0000001", item: { id: `r${i}`, title: `Role ${i}`, destination: `https://example.com/${i}` }, stage: "prepared" });
  const third = await sweepWindowCloseRefunds(env);
  assert.equal(third.cancelled, 1, JSON.stringify(third));
  row = db.prepare("SELECT refund_status, refund_due_minor FROM outcome_orders WHERE id = 'drp_sweep0000001'").get();
  assert.equal(row.refund_status, "none");
  assert.equal(row.refund_due_minor, 0);
  requests = db.prepare("SELECT status FROM refund_requests WHERE order_id = 'drp_sweep0000001'").all();
  assert.deepEqual(requests.map((r) => r.status), ["cancelled"]);

  // Once initiating, the amount is locked against recompute.
  seedOrder(db, "drp_sweep0000003", "job-application-operator",
    { floors: { researched: 10, screened: 5, prepared: 2, submitted: 0 }, dueAt,
      refundStatus: "initiating", refundDueMinor: 250000 });
  db.prepare(`INSERT INTO refund_requests (id, order_id, amount_minor, currency, status, reason)
    VALUES ('rfr_lock1', 'drp_sweep0000003', 250000, 'NGN', 'initiating', 'desk_initiated')`).run();
  const locked = await assessRefundDue(env, "drp_sweep0000003");
  assert.equal(locked.locked, true);
  assert.equal(locked.refundDueMinor, 250000, "initiating amount never recomputes");
  const direct = await queueRefundDue(env,
    db.prepare("SELECT * FROM outcome_orders WHERE id = 'drp_sweep0000003'").get(), 500000);
  assert.equal(direct.locked, true);
  assert.equal(db.prepare("SELECT amount_minor FROM refund_requests WHERE id = 'rfr_lock1'").get().amount_minor, 250000);

  const index = readFileSync(new URL("../worker/index.js", import.meta.url), "utf8");
  assert.match(index, /sweepExecutionCleanup\(env\)/, "cron cleanup runs refund sweep once"); assert.doesNotMatch(index, /cron_window_close_refund_sweep_failed/, "no duplicate refund sweep");
});

test("2 receipt invariant: bound proof or separate attestation, proof_kind, batch guard", () => {
  const item = { id: "i1", item_status: "submitted", submission_id: "sub-1" };
  assert.equal(itemIsSubmitted(item), false, "status alone never counts");
  assert.equal(itemIsSubmitted(item, { itemIds: ["i1"], submissionId: "sub-1", proofKind: "evidence" }), false,
    "evidence proof never counts submitted");
  assert.equal(itemIsSubmitted(item, { itemIds: ["i1"], submissionId: "sub-1", proofKind: "submission" }), true);
  assert.equal(itemIsSubmitted(item, { itemIds: ["i1"], submissionId: "other-9", proofKind: "submission" }), false,
    "mismatched receipt id does not bind");
  const attested = { id: "i2", item_status: "submitted", submission_id: "customer_attested:b1:i2", submission_source: "customer_attested" };
  assert.equal(itemIsSubmitted(attested,
    { itemIds: ["i2"], submissionId: "customer_attested:b1:i2", proofKind: "customer_attested" }), true);
  assert.equal(proofKindOf({ sourceLabel: "Customer submitted", submissionId: "x-1" }), "customer_attested");
  assert.equal(proofKindOf({ submissionId: "x-1" }), "submission");
  assert.equal(proofKindOf({}), "evidence");

  const summary = evidenceSummary([{ id: "o1", offerName: "Job", proof: [
      { id: "p1", batchId: "b1", itemIds: ["i1"], submissionId: "sub-1", proofKind: "submission" },
      { id: "p2", batchId: "b1", itemIds: ["i2"], submissionId: "customer_attested:b1:i2", proofKind: "customer_attested" },
    ], batches: [{ id: "b1", seq: 1, items: [item, attested,
      { id: "i3", title: "Unrecorded", destination: "https://x.example", item_status: "submitted" }] }] }]);
  assert.equal(summary.submittedCount, 2);
  assert.equal(summary.agentSubmittedCount, 1, "agent receipt counted separately");
  assert.equal(summary.customerAttestedCount, 1, "attestation counted separately");
  assert.equal(summary.unrecordedSubmittedCount, 1, "status without receipt surfaced, not counted");

  // Batch guard at the scar gate: one id cannot cover two items.
  const shared = validateScarAction("upload_proof", {
    title: "Receipts", detail: "Destination confirmed both submissions in full.",
    link: "https://example.com/receipt", batch_id: "b1",
    item_ids: ["i1", "i2"], submission_id: "sub-1", proof_kind: "submission",
  });
  assert.equal(shared.ok, false);
  assert.ok(shared.blockers.some((b) => /distinct submission_id per item/.test(b.message)));
  const perItem = validateScarAction("upload_proof", {
    title: "Receipts", detail: "Destination confirmed both submissions in full.",
    link: "https://example.com/receipt", batch_id: "b1",
    item_ids: ["i1", "i2"], proof_kind: "submission",
    submission_ids: { i1: "sub-1", i2: "sub-2" },
  });
  assert.equal(perItem.ok, true, JSON.stringify(perItem.blockers));
});

test("3 floor stage truth: monitoring, qualified and eligibility distinct from screened", async () => {
  const { env, db } = makeEnv();
  const dueAt = new Date(Date.now() - 3600000).toISOString();
  seedOrder(db, "drp_floor0000001", "client-acquisition-operator",
    { floors: { researched: 2, qualified: 2, prepared: 1, submitted: 0 }, dueAt });
  // Screened work must not satisfy the qualified floor.
  for (let i = 1; i <= 2; i += 1)
    await recordWorkItem(env, { orderId: "drp_floor0000001", item: { id: `c${i}`, title: `Prospect ${i}`, destination: `https://example.com/c${i}` }, stage: "screened" });
  await recordWorkItem(env, { orderId: "drp_floor0000001", item: { id: "c1", title: "Prospect 1", destination: "https://example.com/c1" }, stage: "prepared" });
  let assessed = await assessRefundDue(env, "drp_floor0000001");
  assert.equal(assessed.delivered.screened, 2);
  assert.equal(assessed.delivered.qualified, 0, "screened is not qualified");
  assert.ok(assessed.missed.some((m) => m.stage === "qualified"));
  assert.ok(assessed.refundDueMinor > 0);
  for (let i = 1; i <= 2; i += 1)
    await recordWorkItem(env, { orderId: "drp_floor0000001", item: { id: `c${i}`, title: `Prospect ${i}`, destination: `https://example.com/c${i}` }, stage: "qualified" });
  assessed = await assessRefundDue(env, "drp_floor0000001");
  assert.equal(assessed.delivered.qualified, 2);
  assert.equal(assessed.floorMet, true);
  assert.equal(assessed.refundDueMinor, 0);
  assert.equal(assessed.cancelled, true, "queued refund cancels when qualified floor lands");

  seedOrder(db, "drp_floor0000002", "airdrop-hunting-operator",
    { floors: { researched: 1, eligibilityChecked: 1, prepared: 1, monitoringBatches: 3, submitted: 0 }, dueAt });
  await recordWorkItem(env, { orderId: "drp_floor0000002", item: { id: "a1", title: "Programme", destination: "https://example.com/a" }, stage: "screened" });
  assessed = await assessRefundDue(env, "drp_floor0000002");
  assert.equal(assessed.delivered.eligibilityChecked, 0, "screened is not eligibility-checked");
  assert.equal(assessed.delivered.monitoringBatches, 0, "no checks recorded, none invented");
  await recordWorkItem(env, { orderId: "drp_floor0000002", item: { id: "a1", title: "Programme", destination: "https://example.com/a" }, stage: "eligibility_checked" });
  await recordWorkItem(env, { orderId: "drp_floor0000002", item: { id: "a1", title: "Programme", destination: "https://example.com/a" }, stage: "prepared" });
  for (let i = 1; i <= 3; i += 1)
    await recordWorkItem(env, { orderId: "drp_floor0000002",
      item: { id: `check-${i}`, check_id: `check-${i}`, title: "Programme monitoring", destination: "https://example.com/a" },
      stage: "monitoring" });
  const ledger = await workLedgerFor(env, "drp_floor0000002");
  assert.equal(ledger.funnel.monitoringBatches, 3, "each dated check counts once");
  assert.deepEqual(deliveredFromLedger(ledger),
    { researched: 1, screened: 1, qualified: 0, eligibilityChecked: 1, prepared: 1, monitoringBatches: 3, submitted: 0 });
  assessed = await assessRefundDue(env, "drp_floor0000002");
  assert.equal(assessed.floorMet, true);
  assert.equal(assessed.refundDueMinor, 0);
});

test("4 prepared single source: idle list carries next action, owner and age", () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const summary = evidenceSummary([{ id: "o1", offerName: "Job", proof: [], batches: [
    { id: "b1", seq: 1, preparedAt: "2026-12-30T12:00:00Z", items: [
      { id: "p1", title: "Old role", destination: "https://a.example", item_status: "approved",
        access_scenario: "public_no_login", next_action: "Submit and record receipt." },
      { id: "p2", title: "New role", destination: "https://b.example", item_status: "prepared",
        access_scenario: "public_no_login", prepared_at: "2026-12-31T11:00:00Z" },
      { id: "w1", title: "Sign-in role", destination: "https://c.example",
        item_status: "awaiting_customer_auth", access_scenario: "account_based" },
    ] }] }], { now });
  assert.equal(summary.preparedCount, 2);
  assert.equal(summary.prepared.length, summary.preparedCount, "count and list are one source");
  assert.equal(summary.byOrder.o1.preparedCount, 2);
  assert.equal(summary.byOrder.o1.prepared.length, 2);
  const [oldest, newest] = summary.prepared;
  assert.equal(oldest.title, "Old role", "oldest idle first");
  assert.equal(oldest.ageHours, 24);
  assert.equal(oldest.owner, "AI agent");
  assert.equal(oldest.nextAction, "Submit and record receipt.");
  assert.equal(newest.ageHours, 1);
  assert.ok(newest.nextAction.length > 10, "derived next action when none recorded");
  assert.equal(summary.waitingOnYouCount, 1, "waiting stays out of prepared");

  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.match(ui, /preparedItems=\{evidenceTruth\.byOrder\[entry\.id\]\?\.prepared/,
    "overview tile reads the same prepared source as Evidence");
  assert.ok(!ui.includes("Number(delivered.prepared || 0)"),
    "overview tile no longer reads the cumulative ledger as current prepared");
  assert.match(ui, /Oldest prepared:/);
  assert.match(ui, /Prepared, not sent yet/);
});

test("5 buyer refund state wiring: server state rendered, no email request", () => {
  const queued = buyerRefund({ deposit_minor: 500000, checkout_currency: "NGN",
    refund_due_minor: 125000, refund_status: "queued",
    refund_sla_due_at: new Date(Date.now() + 3600000).toISOString() });
  assert.equal(queued.status, "queued");
  assert.equal(queued.outstandingMinor, 125000);
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  for (const phrase of ["Refund queued:", "Refund initiated:", "Refund partially paid:",
    "Refund paid:", "Refund needs Dropimus reconciliation:",
    "No email or request is needed from you", "entry.refund"])
    assert.ok(ui.includes(phrase), `buyer refund wiring missing: ${phrase}`);
  assert.ok(!ui.includes("requested by email to contact@dropimus.com"),
    "buyer is never told to email for a refund the system queues itself");
  assert.ok(!ui.includes("apiRefund.refundMinor"),
    "client no longer waits for a refund field the API never sends");
});
