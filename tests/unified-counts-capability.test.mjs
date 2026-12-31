import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceSummary } from "../src/evidence-summary.js";

const orders = [
  { id: "o1", offerName: "Job Search & Applications", proof: [{ id: "p1", itemIds: ["a"], submissionId: "s1" }], batches: [
    { id: "b1", seq: 1, items: [
      { id: "a", title: "Role A", destination: "https://a.example/apply", item_status: "prepared", access_scenario: "public_no_login", destination_terms_status: "permitted" },
      { id: "b", title: "Role B", destination: "https://b.example/apply", item_status: "prepared", access_scenario: "public_no_login", destination_terms_status: "permitted" },
      { id: "c", title: "Role C", destination: "https://c.example/apply", item_status: "prepared", access_scenario: "account_based", destination_terms_status: "unknown" },
      { id: "d", title: "Role D", destination: "https://d.example/apply", item_status: "awaiting_terms_check", access_scenario: "public_no_login", destination_terms_status: "unknown" },
    ]},
    { id: "b2", seq: 2, items: [
      { id: "a", title: "Role A", destination: "https://a.example/apply", item_status: "replied", access_scenario: "public_no_login", destination_terms_status: "permitted", outcome_at: "2026-12-30T10:00:00Z" },
    ]},
  ]},
  { id: "o2", offerName: "Scholarship Pursuit", proof: [{ id: "p2", batchId: "b3", itemIds: ["e"], submissionId: "grant-e-1", proofKind: "submission" }], batches: [
    { id: "b3", seq: 1, items: [
      { id: "e", title: "Grant E", destination: "https://e.example/apply", item_status: "submitted", access_scenario: "public_no_login", destination_terms_status: "permitted", outcome_at: "2026-12-29T10:00:00Z" },
    ]},
  ]},
];

test("one submitted count and truthful capability across pursuits", () => {
  const s = evidenceSummary(orders);
  assert.equal(s.submittedCount, 2); // replied counts, deduped across batches
  assert.equal(s.byOrder.o1.submittedCount, 1);
  assert.equal(s.byOrder.o2.submittedCount, 1);
  assert.equal(s.byOrder.o1.submittedCount + s.byOrder.o2.submittedCount, s.submittedCount);
  assert.equal(s.preparedCount, 2); // agent-ready only, awaiting_terms_check is not prepared volume
  assert.equal(s.publicReadyCount, 2); // Role B plus legacy Role D: public unknown heals to ready
  assert.equal(s.accountWaitingCount, 1);
  assert.equal(s.termsCheckCount, 0);
  assert.equal(s.submitted.length, s.submittedCount); // hero list matches hero count
});

test("buyer and Desk surfaces read the single source, no rival counters", () => {
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  assert.ok(!ui.includes("cumulativeSubmitted"), "Overview/Pursuit must not use server cumulative counter");
  assert.ok(ui.includes("evidenceTruth.submittedCount"));
  assert.ok(ui.includes("evidenceTruth.byOrder[entry.id]"));
  assert.ok(desk.includes("evidenceSummary(executions)"));
  assert.ok(desk.includes("truth.submittedCount"));
  assert.ok(!desk.includes("['submitted', 'evidence_recorded'].includes"), "Desk must not exclude replied");
});

test("catalogue fallback cannot sell stale scopes and account copy is one rule", () => {
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.ok(ui.includes("FALLBACK_OFFERS"));
  assert.ok(ui.includes("scopes: []"));
  assert.ok(ui.includes("hidden rather than showing stale structure"));
  assert.ok(!ui.includes("last published structure"));
  assert.ok(!ui.includes("Create application accounts with my application email"));
  assert.ok(ui.includes("never sign in as you"));
  assert.ok(ui.includes("HOW_CONCRETE"));
  assert.ok(ui.includes("Public no-login work is permitted by default and moves"));
  assert.ok(!ui.includes("Can move now without you"), "volume card clutter removed");
  assert.ok(ui.includes("cmd-volume-card"));
  assert.ok(!ui.includes("Same count as Overview and Evidence"));
  assert.ok(!ui.includes("Prepared work is never counted as submitted"));
});
