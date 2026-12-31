import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyCapacityRow, briefAsksFromMissing, preparedReplacementPlan, heartbeatRecovery, receiptRefundProof } from "../worker/execution-cleanup.js";
import { evidenceSummary } from "../src/evidence-summary.js";
import { genuineNeedsInfo } from "../src/needs-info.js";

const now = Date.parse("2026-12-31T14:00:00Z");
test("capacity clears only terminal, refund, expiry or window close", () => {
  // proof_ready alone never clears: only the window_completed_at marker does.
  assert.equal(classifyCapacityRow({ status: "proof_ready", payment_status: "Successful" }, now).consuming, true);
  assert.equal(classifyCapacityRow({ status: "proof_ready", payment_status: "Successful" }, now).reason, "proof_ready_window_open");
  assert.equal(classifyCapacityRow({ status: "proof_ready", payment_status: "Successful", window_completed_at: "2026-12-31T13:00:00Z" }, now).consuming, false);
  assert.equal(classifyCapacityRow({ status: "in_delivery", payment_status: "Successful", refund_status: "initiating" }, now).consuming, false);
  assert.equal(classifyCapacityRow({ status: "awaiting_payment", expires_at: "2026-12-31T13:00:00Z" }, now).reason, "pending_checkout_expired");
  const brief = classifyCapacityRow({ status: "queued", payment_status: "Successful", scope_snapshot_json: "{}" }, now);
  assert.equal(brief.consuming, true);
  assert.equal(brief.reason, "brief_blocked_not_started");
  assert.equal(classifyCapacityRow({ status: "rejected_by_user", payment_status: "Successful", execution_started_at: "2026-12-31T10:00:00Z", window_days: 3 }, now).reason, "revision_owed");
});
test("brief asks structured inside Dropimus only", () => {
  const fields = briefAsksFromMissing(["citizenship", "documents", "english_test", "constraints"], "scholarship-operator");
  assert.equal(fields.length, 3);
  assert.ok(fields.every((f) => f.channel === "dropimus_only" && f.source_checked));
  assert.equal(fields[1].kind, "upload");
});
test("idle prepared replacement plan and deficit", () => {
  const plan = preparedReplacementPlan([
    { id: "old", title: "Old", status: "approved", preparedAt: "2026-12-30T12:00:00Z" },
    { id: "bad", title: "Bad", status: "prepared", preparedAt: "2026-12-31T13:00:00Z", destination_terms_status: "prohibited" },
  ], now);
  assert.equal(plan[0].idleState, "replace_or_submit");
  assert.ok(plan.some((i) => i.idleState === "replace_now"));
  const summary = evidenceSummary([{ id: "o1", batches: [{ id: "b1", seq: 1, preparedAt: "2026-12-30T12:00:00Z", items: [
    { id: "r1", title: "Replaced", destination: "https://a.example", item_status: "replaced" },
    { id: "r2", title: "Replaced 2", destination: "https://b.example", item_status: "replaced" },
    { id: "n1", title: "Replacement", destination: "https://c.example", item_status: "prepared", replaces_item_id: "r1" },
  ] }], proof: [] }], { now });
  assert.equal(summary.replacementDeficit, 1);
  assert.equal(summary.prepared[0].idleState, "replace_or_submit");
});
test("heartbeat alone earns no recovery points", () => {
  const r = heartbeatRecovery({ last_seen_at: "2026-12-31T13:59:00Z", last_work_at: "2026-12-31T12:00:00Z" }, now);
  assert.equal(r.connected, true);
  assert.equal(r.recoveryPoints, 0);
  assert.match(r.nextAction, /meaningful work/);
});
test("receipt refund instruments separate attestation", () => {
  const proof = receiptRefundProof({ refund_status: "queued", due_at: "2027-01-02T00:00:00Z" }, [
    { proofKind: "submission", submissionId: "sub-1" },
    { proofKind: "customer_attested", submissionId: "customer_attested:b:i" },
  ]);
  assert.equal(proof.receiptBoundSubmitted, 1);
  assert.equal(proof.customerAttestedSeparate, 1);
  assert.equal(proof.refundStatus, "queued");
});
test("structured needs fields render without note parsing", () => {
  const entry = { status: "needs_info", operatorNote: "Please confirm: (1) Something vague.",
    openNeedsInfo: { status: "open", fields: [{ category: "genuine_confirmation", kind: "choice", label: "Travel", question: "Can you travel?", item_id: "i1" }] },
    inputDocuments: [], inputPack: { target_role: "Engineer" } };
  const result = genuineNeedsInfo(entry);
  assert.equal(result.fields[0].kind, "choice");
  assert.equal(result.fields[0].label, "Travel");
});
test("cleanup sweep wired cron and partial brief save", () => {
  const index = readFileSync(new URL("../worker/index.js", import.meta.url), "utf8");
  const executions = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  assert.match(index, /sweepExecutionCleanup\(env\)/);
  assert.match(executions, /brief_incomplete_inside_dropimus/);
  assert.match(executions, /openNeedsInfo/);
});
