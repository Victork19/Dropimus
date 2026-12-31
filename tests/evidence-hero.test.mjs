import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceSummary } from "../src/evidence-summary.js";

const order = {
  id: "drp_evidence1",
  offerName: "Job Search & Applications",
  records: { evidence: 3 },
  proof: [
    {
      id: "proof-1",
      title: "Acme receipt",
      itemIds: ["item-submitted"],
      submissionId: "sub-123",
      verifiedAt: "2026-12-30T10:00:00Z",
      hasStoredFile: true,
    },
    { id: "proof-2", title: "Gamma receipt", itemIds: ["item-sent"], submissionId: "sub-456", proofKind: "submission", uploadedAt: "2026-12-30T11:00:00Z" },
    { id: "proof-3", title: "Terms check", itemIds: [], uploadedAt: "2026-12-30T12:00:00Z" },
  ],
  batches: [
    {
      id: "batch-1",
      seq: 1,
      items: [
        {
          id: "item-submitted",
          title: "Senior Engineer",
          destination: "https://acme.example/apply",
          item_status: "prepared",
        },
        {
          id: "item-prepared",
          title: "Platform Engineer",
          destination: "https://beta.example/apply",
          item_status: "approved",
        },
        {
          id: "item-blocked",
          title: "Blocked role",
          destination: "https://blocked.example/apply",
          item_status: "blocked",
        },
      ],
    },
    {
      id: "batch-2",
      seq: 2,
      items: [
        {
          id: "item-submitted",
          title: "Senior Engineer",
          destination: "https://acme.example/apply",
          item_status: "evidence_recorded",
          outcome_at: "2026-12-30T09:30:00Z",
        },
        {
          id: "item-sent",
          title: "Full-stack Engineer",
          destination: "Gamma Labs",
          item_status: "submitted",
          submission_id: "sub-456",
          outcome_at: "2026-12-29T09:30:00Z",
        },
      ],
    },
  ],
};

test("Evidence hero counts submitted destinations, not proof files", () => {
  const summary = evidenceSummary([order]);
  assert.equal(summary.submittedCount, 2);
  assert.equal(summary.preparedCount, 1);
  assert.equal(summary.completedCount, 2, "both submitted items carry bound receipts");
  assert.equal(summary.proofRecordCount, 3);
  assert.deepEqual(
    summary.submitted.map((item) => [item.title, item.destinationLabel, item.submittedAt]),
    [
      ["Senior Engineer", "acme.example", "2026-12-30T09:30:00Z"],
      ["Full-stack Engineer", "Gamma Labs", "2026-12-29T09:30:00Z"],
    ],
  );
  assert.equal(summary.submitted[0].proof.id, "proof-1");
  assert.equal(summary.submitted[0].proof.submissionId, "sub-123");
  assert.equal(summary.submitted[1].proof.id, "proof-2", "submitted always carries its bound receipt");
});

test("Evidence page leads with submitted volume and keeps states distinct", () => {
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v100.css", import.meta.url), "utf8");
  for (const phrase of [
    "Applications submitted for you",
    "applications submitted",
    "Submitted work, recorded honestly.",
    "Prepared",
    "Submitted",
    "Completed",
    "Not sent yet, agent to send next",
    "Sent, receipt recorded",
    "Evidence recorded",
    "cmd-submitted-list",
    "Open proof",
    "Receipt pending",
  ]) assert.ok(ui.includes(phrase), phrase);
  assert.match(css, /dashboard Overview is exact visual par/);
  assert.match(css, /\.cmd-evidence-hero-count strong/);
  assert.match(css, /#4055E8/);
  assert.match(css, /#D7E64B/);
  assert.doesNotMatch(css, /border-top:\s*[2-9]px|backdrop-filter|filter:\s*blur/);
  for (const clutter of ["Proof files are receipts", "Can move now without you", "Same count as Overview", "Prepared work is never counted"]) assert.ok(!ui.includes(clutter), clutter);
  const volume = readFileSync(new URL("../src/v102.css", import.meta.url), "utf8");
  assert.match(volume, /cmd-volume-card/);
  assert.doesNotMatch(volume, /border-top:\s*[2-9]px/);
});
