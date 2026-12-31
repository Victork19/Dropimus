import test from "node:test";
import assert from "node:assert/strict";
import { evidenceSummary } from "../src/evidence-summary.js";

// Victor 30 Dec 2026: prepared sitting idle inflates capability.
// Only submitted + receipt + evidence is the good signal. Prepared
// counts agent-owned ready work only; waiting-on-buyer and research
// evidence never count as prepared.
test("prepared counts only agent-ready work, waiting and research excluded", () => {
  const order = { id: "o1", offerName: "Job Search & Applications", proof: [{ id: "p1", batchId: "b1", itemIds: ["d"], submissionId: "ashby-1", proofKind: "submission" }], batches: [{ id: "b1", seq: 1, items: [
    { id: "a", title: "GiveDirectly", destination: "https://job-boards.greenhouse.io/x", item_status: "approved", access_scenario: "public_no_login" },
    { id: "b", title: "SoftBee", destination: "https://openabroad.org/x", item_status: "awaiting_customer_auth", access_scenario: "account_based" },
    { id: "c", title: "CYBERSURE", destination: "https://ntnu.edu/x", item_status: "evidence_recorded" },
    { id: "d", title: "Scale Army", destination: "https://jobs.ashbyhq.com/x", item_status: "submitted", submission_id: "ashby-1" },
  ] }] };
  const s = evidenceSummary([order]);
  assert.equal(s.preparedCount, 1);
  assert.equal(s.waitingOnYouCount, 1);
  assert.equal(s.submittedCount, 1);
  assert.equal(s.byOrder.o1.preparedCount, 1);
  assert.equal(s.byOrder.o1.waitingOnYouCount, 1);
});
