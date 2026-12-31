// SCAR sandbox_simulated_as_real_proof, Victor 30 Dec 2026:
// "The user should never ever see some fake sandbox whatever."
// Enforceable gate across every buyer surface. If simulated work can
// be created, counted, labelled or rendered for a buyer, this fails.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { evidenceSummary, itemIsSubmitted } from "../src/evidence-summary.js";
import { approvalRecords, approvalCategoryLabel } from "../src/approval-records.js";
import { validateScarAction } from "../worker/scar-layer.js";
import { publicFirstSummary } from "../worker/public-first.js";

const SIM_ITEM = {
  id: "sandbox-sim-1",
  title: "SANDBOX SIMULATED public form submission 1",
  destination: "https://sandbox.example.org/public-form/1",
  detail: "SANDBOX SIMULATED receipt",
  item_status: "submitted",
  access_scenario: "public_no_login",
  simulation: { simulated: true, label: "SANDBOX SIMULATED", submissionId: "SANDBOX-SIM-x-1" },
};
const SIM_PROOF = {
  id: "p-sim", title: "SANDBOX SIMULATED receipt", detail: "simulated receipt",
  itemIds: ["sandbox-sim-1"], submissionId: "SANDBOX-SIM-x-1",
  verificationState: "sandbox_simulated", sourceLabel: "SANDBOX SIMULATED",
};

test("production has no simulated-receipt builder or creation path", () => {
  const files = [
    ...readdirSync(new URL("../worker/", import.meta.url)).filter((n) => n.endsWith(".js")).map((n) => `../worker/${n}`),
    ...readdirSync(new URL("../src/", import.meta.url)).filter((n) => /\.(js|ts|tsx)$/.test(n)).map((n) => `../src/${n}`),
  ];
  for (const path of files) {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    assert.ok(!source.includes("buildSandboxSimulation"), `${path} must not build simulated receipts`);
    assert.ok(!source.includes("runSandboxSimulation"), `${path} must not run simulation`);
    assert.ok(!/INSERT INTO outcome_(batches|proof)[^;]*sandbox_simulat/i.test(source), `${path} must not insert simulated rows`);
    assert.ok(!source.includes("simulated public form receipts show"), `${path} must not promise simulated receipts`);
  }
});

test("evidence summary: simulated stripped, evidence_recorded alone never submitted", () => {
  const summary = evidenceSummary([{
    id: "o1", offerName: "Scholarship Pursuit", sandbox: true, paymentEnvironment: "sandbox",
    proof: [SIM_PROOF, { id: "p-research", title: "Route research", itemIds: ["cybersure"], submissionId: null }],
    batches: [
      { id: "b-sim", seq: 1, title: "SANDBOX SIMULATED submitted volume", items: [SIM_ITEM] },
      { id: "b-real", seq: 2, items: [
        { id: "cybersure", title: "CYBERSURE", destination: "https://example.edu/apply", item_status: "evidence_recorded" },
        { id: "mixed-sim", title: "SANDBOX SIMULATED mixed", destination: "https://sandbox.example.org/2", item_status: "submitted" },
      ] },
    ],
  }]);
  assert.equal(summary.submittedCount, 0);
  assert.equal(summary.completedCount, 0);
  assert.equal(summary.preparedCount, 0, "research evidence is not prepared volume");
  assert.equal(summary.proofRecordCount, 1, "simulated proof excluded, real research proof kept");
  assert.equal(summary.submitted.length, 0);
  assert.equal(itemIsSubmitted({ item_status: "evidence_recorded" }), false);
  assert.equal(itemIsSubmitted({ item_status: "evidence_recorded" }, { submissionId: "SANDBOX-SIM-1" }), false);
  assert.equal(itemIsSubmitted({ item_status: "evidence_recorded" }, { submissionId: "real-123" }), true);
  assert.equal(itemIsSubmitted({ item_status: "submitted" }), false, "status alone is not a receipt");
  assert.equal(itemIsSubmitted({ id: "i1", item_status: "submitted", submission_id: "real-123" },
    { itemIds: ["i1"], submissionId: "real-123", proofKind: "submission" }), true);
});

test("approvals surface: simulated batches gone, evidence alone not Evidence ready", () => {
  const order = { id: "o1", offerName: "Job Search & Applications", status: "proof_ready", batches: [
    { id: "b-sim", seq: 1, title: "SANDBOX SIMULATED submitted volume", status: "proof_ready", items: [SIM_ITEM] },
    { id: "b-ev", seq: 2, title: "Batch 2", status: "proof_ready", items: [
      { id: "e1", title: "Researched role", destination: "https://a.example", item_status: "evidence_recorded" }] },
    { id: "b-mixed", seq: 3, title: "Batch 3", summary: "SANDBOX SIMULATED summary", status: "proof_ready", items: [
      SIM_ITEM, { id: "r1", title: "Real role", destination: "https://b.example", item_status: "submitted" }] },
  ] };
  const records = approvalRecords([order]);
  assert.equal(records.length, 2, "simulated batch removed from buyer approvals");
  assert.ok(!JSON.stringify(records.map((r) => r.batch)).includes("SANDBOX SIMULATED"));
  assert.equal(records.find((r) => r.batch.id === "b-ev").label, "Closed, no submissions");
  assert.equal(records.find((r) => r.batch.id === "b-mixed").label, "Evidence ready");
  assert.equal(approvalCategoryLabel("decided", { status: "proof_ready", items: [SIM_ITEM] }), "Closed, no submissions");
});

test("scar gate refuses simulated prepare_batch and upload_proof on every order", () => {
  const prep = validateScarAction("prepare_batch", { items: [SIM_ITEM] });
  assert.equal(prep.ok, false);
  assert.ok(prep.blockers.some((b) => b.scarId === "sandbox_simulated_as_real_proof"));
  for (const sandbox of [true, false]) {
    const proof = validateScarAction("upload_proof",
      { title: "Receipt", detail: "Destination confirmed the submission in full.", link: "https://sandbox.example.org/x",
        batch_id: "b1", item_ids: ["i1"], submission_id: "SANDBOX-SIM-1" }, { sandbox });
    assert.equal(proof.ok, false);
    assert.ok(proof.blockers.some((b) => b.scarId === "sandbox_simulated_as_real_proof"));
  }
});

test("public-first counts: evidence_recorded alone is not public submitted", () => {
  const summary = publicFirstSummary([
    { id: "e1", title: "Researched", destination: "https://a.example", access_scenario: "public_no_login",
      destination_terms_status: "unknown", item_status: "evidence_recorded" },
    { id: "s1", title: "Sent", destination: "https://b.example", access_scenario: "public_no_login",
      destination_terms_status: "unknown", item_status: "submitted",
      submission_recorded: true, submission_id: "sent-1" },
  ]);
  assert.equal(summary.submitted, 1);
  assert.equal(summary.publicSubmitted, 1);
});

test("external real submissions recorded increment submitted and Evidence, sim and research never do", () => {
  const real = ["Scale Army", "Supabase", "7layers"].map((name, i) => ({
    id: `external-${i + 1}`, title: `${name} application`,
    destination: `https://example.com/${i + 1}`, item_status: "submitted",
    submission_recorded: true, submission_id: `real-${i + 1}`,
    access_scenario: "public_no_login", destination_terms_status: "unknown",
  }));
  const summary = evidenceSummary([{
    id: "job-order", offerName: "Job Search & Applications",
    proof: real.map((item, i) => ({ id: `proof-${i + 1}`, title: `${item.title} confirmation`,
      itemIds: [item.id], submissionId: item.submission_id })),
    batches: [
      { id: "b-sim", seq: 1, items: [SIM_ITEM] },
      { id: "b-real", seq: 2, items: [...real,
        { id: "research", title: "Researched role", destination: "https://example.com/research",
          item_status: "evidence_recorded", access_scenario: "public_no_login" }] },
    ],
  }]);
  assert.equal(summary.submittedCount, 3);
  assert.equal(summary.completedCount, 3);
  assert.equal(summary.preparedCount, 0, "research evidence never inflates prepared");
  assert.deepEqual(summary.submitted.map((i) => i.title).sort(),
    ["7layers application", "Scale Army application", "Supabase application"]);
  assert.equal(summary.byOrder["job-order"].submittedCount, 3);
  assert.equal(itemIsSubmitted(SIM_ITEM), false);
  const pub = publicFirstSummary([SIM_ITEM, ...real]);
  assert.equal(pub.submitted, 3, "internal public summary excludes simulated submitted");
  assert.equal(pub.publicSubmitted, 3);
  assert.equal(pub.total, 3);
});

test("buyer UI never labels evidence_recorded as completed submission", () => {
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.ok(!ui.includes("item.status === 'evidence_recorded'"), "submitted list label derives from completed flag");
  assert.ok(ui.includes("item.completed ? 'Completed, evidence recorded' : 'Submitted'"));
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  assert.ok(!worker.includes('count(["submitted", "evidence_recorded", "replied"])'));
  assert.ok(!worker.includes('c("submitted") + c("evidence_recorded")'));
  assert.ok(worker.includes("evidence_recorded alone is never a submission"));
  const health = readFileSync(new URL("../worker/agent-health.js", import.meta.url), "utf8");
  assert.ok(worker.includes("staleTakeoverDecision(") && health.includes("meaningfulDeadlineMinutes"),
    "heartbeat lease renewal cannot block an order with no meaningful progress forever");
  assert.ok(worker.includes("!isSimulatedItem(i)"),
    "internal itemTruth excludes simulated items");
});
