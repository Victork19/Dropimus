// SCAR external_submission_unrecorded, Victor 30 Dec 2026:
// "This should never ever happen again." Real Scale Army, Supabase and
// 7layers submissions existed while Job dashboard showed submitted 0
// because recording into Dropimus was skipped. Unrecorded equals not done.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateScarAction, SCAR_REGISTRY, SCAR_LAYER_VERSION } from "../worker/scar-layer.js";
import { DOCTRINE_VERSION, DOCTRINE_HASH } from "../worker/doctrine-identity.js";
import { SHARED_RULES } from "../worker/doctrine.js";
import { recordingWarnings } from "../worker/executions.js";

const hasScar = (result) => result.blockers.some((b) => b.scarId === "external_submission_unrecorded");

test("Doctrine 1.26 SCAR 1.10 carry the never-again recording rule", () => {
  assert.equal(DOCTRINE_VERSION, "1.27.0");
  assert.equal(SCAR_LAYER_VERSION, "1.10.0");
  assert.match(DOCTRINE_HASH, /^[a-f0-9]{64}$/);
  const scar = SCAR_REGISTRY.find((s) => s.id === "external_submission_unrecorded");
  assert.ok(scar, "scar registered");
  assert.equal(scar.enforcement, "runtime");
  assert.match(scar.correction, /same work slice/);
  assert.match(scar.correction, /unrecorded equals not done/i);
  assert.ok(SHARED_RULES.some((r) => /External submission recording, never again/.test(r)
    && /before reporting submitted to anyone/.test(r)), "shared rule in Doctrine bundle");
});

test("prepare_batch refuses submission claims without submission_id binding", () => {
  const unrecorded = validateScarAction("prepare_batch", { items: [{
    id: "scale-army", title: "AI-Native Full-Stack Developer, Scale Army",
    destination: "https://jobs.ashbyhq.com/scale-army/x/application",
    detail: "Ashby confirmation: application submitted, acknowledgement received.",
    item_status: "approved", access_scenario: "public_no_login",
    access_basis: "public form", destination_terms_status: "unknown",
  }] });
  assert.equal(unrecorded.ok, false);
  assert.ok(hasScar(unrecorded));

  const submittedNoId = validateScarAction("prepare_batch", { items: [{
    id: "x", title: "Role", destination: "https://example.com/apply",
    detail: "Prepared draft ready.", item_status: "submitted",
  }] });
  assert.equal(submittedNoId.ok, false);
  assert.ok(hasScar(submittedNoId));

  const recorded = validateScarAction("prepare_batch", { items: [{
    id: "scale-army", title: "AI-Native Full-Stack Developer, Scale Army",
    destination: "https://jobs.ashbyhq.com/scale-army/x/application",
    detail: "Ashby confirmation: application submitted, acknowledgement received.",
    item_status: "submitted", submission_id: "ashby-f920dd2b",
    access_scenario: "public_no_login", access_basis: "public form",
    destination_terms_status: "unknown",
  }] });
  assert.equal(recorded.ok, true, JSON.stringify(recorded.blockers));

  const preparedOnly = validateScarAction("prepare_batch", { items: [{
    id: "y", title: "Role", destination: "https://example.com/apply",
    detail: "Prepared draft, not yet sent.", item_status: "prepared",
  }] });
  assert.equal(preparedOnly.ok, true, JSON.stringify(preparedOnly.blockers));
});

test("upload_proof submission claims must bind batch, items and submission_id", () => {
  const unbound = validateScarAction("upload_proof", {
    title: "Scale Army confirmation",
    detail: "Application submitted, confirmation received from destination.",
    link: "https://jobs.ashbyhq.com/scale-army/x", proof_kind: "submission",
  });
  assert.equal(unbound.ok, false);
  assert.ok(hasScar(unbound));

  const bound = validateScarAction("upload_proof", {
    title: "Scale Army confirmation",
    detail: "Application submitted, confirmation received from destination.",
    link: "https://jobs.ashbyhq.com/scale-army/x", proof_kind: "submission",
    batch_id: "b7", item_ids: ["scale-army"], submission_id: "ashby-f920dd2b",
  });
  assert.equal(bound.ok, true, JSON.stringify(bound.blockers));

  const research = validateScarAction("upload_proof", {
    title: "Route research evidence",
    detail: "Destination terms and eligibility evidence recorded for review.",
    link: "https://example.com/terms", batch_id: "b1", item_ids: ["r1"],
    submission_id: "terms-check-2026-12-30", proof_kind: "evidence",
  });
  assert.equal(research.ok, true, JSON.stringify(research.blockers));
});

test("submitted cannot be reported or outcome-recorded without Dropimus record", () => {
  const report = validateScarAction("completion_report",
    { text: "Submitted Scale Army application, confirmation https://example.com/x" });
  assert.equal(report.ok, false);
  assert.ok(hasScar(report));

  const recordedReport = validateScarAction("completion_report",
    { text: "Submitted Scale Army, recorded into Dropimus, proof id 27c79abc, Evidence lists it." });
  assert.equal(recordedReport.ok, true, JSON.stringify(recordedReport.blockers));

  const outcome = validateScarAction("record_item_outcome", { outcome: "submitted" });
  assert.equal(outcome.ok, false);
  assert.ok(hasScar(outcome));
});

test("recordingWarnings surfaces unrecorded receipts, silent when recorded", () => {
  const unrecorded = recordingWarnings(
    [{ id: "b7", seq: 7, items: [{
      id: "scale-army", title: "Scale Army role",
      detail: "Confirmation received, application submitted.", item_status: "approved",
    }] }],
    [],
  );
  assert.equal(unrecorded.length, 1);
  assert.equal(unrecorded[0].scarId, "external_submission_unrecorded");

  const recorded = recordingWarnings(
    [{ id: "b7", seq: 7, items: [{
      id: "scale-army", title: "Scale Army role",
      detail: "Confirmation received, application submitted.",
      item_status: "submitted", submission_id: "ashby-f920dd2b",
    }] }],
    [{ id: "p1", title: "Scale Army confirmation",
      detail: "Application submitted, confirmation received.",
      itemIds: ["scale-army"], submissionId: "ashby-f920dd2b" }],
  );
  assert.equal(recorded.length, 0);

  const orphanProof = recordingWarnings(
    [{ id: "b1", seq: 1, items: [{ id: "r1", title: "Researched", item_status: "evidence_recorded" }] }],
    [{ id: "p2", title: "Receipt", detail: "Application submitted, confirmation received.",
      itemIds: ["missing"], submissionId: "real-1234" }],
  );
  assert.equal(orphanProof.length, 1);

  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  assert.ok(worker.includes("recordingWarnings: recordingWarnings(batches, proof)"),
    "order payload carries recording warnings for Desk");
});
