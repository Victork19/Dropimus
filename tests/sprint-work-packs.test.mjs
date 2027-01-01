import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CATALOG_STRATEGY, OPERATOR_PRICING, LADDER_HYPOTHESES, SPRINT_CAPACITY,
  sprintAdmission, sprintRefund, scopeSnapshot, scopeFor,
} from "../worker/pricing.js";

const SPRINTS = {
  "job-application-operator": ["job-sprint-3d", { researched: 60, screened: 25, prepared: 10, submitted: 20 }, { researched: 10, screened: 5, prepared: 2, submitted: 0 }],
  "scholarship-operator": ["scholarship-sprint-3d", { researched: 30, screened: 12, prepared: 10, submitted: 10 }, { researched: 10, screened: 10, prepared: 10, submitted: 0 }],
  "grant-hunter-operator": ["grant-sprint-3d", { researched: 20, screened: 8, prepared: 2, submitted: 2 }, { researched: 5, screened: 2, prepared: 1, submitted: 0 }],
  "client-acquisition-operator": ["client-sprint-3d", { researched: 60, qualified: 25, prepared: 20, submitted: 20 }, { researched: 15, qualified: 8, prepared: 5, submitted: 0 }],
  "airdrop-hunting-operator": ["airdrop-sprint-3d", { researched: 25, eligibilityChecked: 15, prepared: 5, monitoringBatches: 9, submitted: 5 }, { researched: 10, eligibilityChecked: 5, prepared: 1, monitoringBatches: 3, submitted: 0 }],
};

test("Job and Client sell ₦5,000 sprints, scholarship sprint removed legacy only", () => {
  assert.deepEqual(Object.keys(CATALOG_STRATEGY).sort(), Object.keys(SPRINTS).sort());
  for (const [slug, [id, caps, floors]] of Object.entries(SPRINTS)) {
    const entry = CATALOG_STRATEGY[slug];
    assert.equal(entry.defaultScopeId, slug === "scholarship-operator" ? "scholarship-full-access-applications" : id, slug);
    const purchasable = entry.scopes.filter((s) => s.purchasable);
    assert.equal(purchasable.length, slug === "scholarship-operator" ? 1 : ["grant-hunter-operator","airdrop-hunting-operator"].includes(slug) ? 0 : 1, `${slug}: purchasable scopes`); if (slug === "scholarship-operator") assert.equal(purchasable[0].id, "scholarship-full-access-applications");
    const sprint = entry.scopes.find((s) => s.id === id);
    assert.equal(sprint.id, id); assert.equal(sprint.kind, "sprint");
    assert.equal(sprint.ngn, 5000); assert.equal(sprint.days, 3);
    assert.deepEqual(sprint.caps, caps, slug);
    assert.deepEqual(sprint.floors, floors, slug);
    assert.equal(sprint.floors.submitted, 0, `${slug}: submitted distinct cap, no false floor`);
    for (const [stage, floor] of Object.entries(floors)) assert.ok(floor <= caps[stage], `${slug} ${stage} floor within cap`);
    assert.deepEqual(OPERATOR_PRICING[slug].windows.map((w) => w.id), slug === "scholarship-operator" ? ["scholarship-full-access-applications"] : ["grant-hunter-operator","airdrop-hunting-operator"].includes(slug) ? [] : [id], `${slug} windows`);
  }
});

test("ladder hypotheses and legacy scopes are retained but not sold", () => {
  for (const entry of Object.values(CATALOG_STRATEGY)) {
    for (const scope of entry.scopes.filter((s) => s.kind !== "sprint" && s.kind !== "execution_bundle")) {
      assert.equal(scope.purchasable, false, scope.id);
      assert.equal(scope.validationState, "hypothesis_not_sold", scope.id);
    }
    assert.ok(entry.legacyWindows.length >= 3, "legacy windows preserved for old orders");
  }
  assert.ok(LADDER_HYPOTHESES.length >= 3);
  for (const rung of LADDER_HYPOTHESES) {
    assert.equal(rung.purchasable, false, rung.id);
    assert.equal(rung.validationState, "hypothesis_not_sold", rung.id);
    assert.ok(rung.gate.length > 20, rung.id);
  }
  // Existing scope ids, prices and caps survive for snapshot history.
  assert.equal(scopeFor("job-application-operator", "job-search-shortlist").ngn, 5000);
  assert.deepEqual(scopeFor("job-application-operator", "job-search-shortlist").caps, { researched: 30, screened: 10, recommended: 5 });
  assert.equal(scopeFor("grant-hunter-operator", "grant-discovery").ngn, 15000);
  assert.equal(scopeFor("airdrop-hunting-operator", "airdrop-monitoring-7").ngn, 6500);
});

test("four agents max 4 active, fifth buyer no payment while full", () => {
  assert.equal(SPRINT_CAPACITY.maxActiveSprints, 4);
  assert.equal(sprintAdmission(0).admitted, true);
  assert.equal(sprintAdmission(3).admitted, true);
  const full = sprintAdmission(4);
  assert.equal(full.admitted, false); assert.equal(full.waitlist, true);
  assert.match(full.reason, /no payment is taken/);
  assert.equal(sprintAdmission(9).admitted, false);
});

test("refund formula binds floors only, submitted never counts", () => {
  const floors = SPRINTS["job-application-operator"][2];
  // Floors met, zero submitted: no refund. Submitted is not floored.
  assert.equal(sprintRefund({ floors, delivered: { researched: 10, screened: 5, prepared: 2, submitted: 0 } }).refundNgn, 0);
  // Prepared at half its floor: frozen prepared weight 0.5 normalized across stages, refund quarter price.
  const half = sprintRefund({ floors, delivered: { researched: 60, screened: 25, prepared: 1, submitted: 20 } });
  assert.equal(half.refundFraction, 0.25); assert.equal(half.refundNgn, 1250);
  assert.deepEqual(half.missed.map((m) => m.stage), ["prepared"]);
  // Nothing controllable delivered: full refund even if submitted claimed.
  assert.equal(sprintRefund({ floors, delivered: { submitted: 20 } }).refundNgn, 5000);
  // Over-delivery never creates a negative refund.
  assert.equal(sprintRefund({ floors, delivered: { researched: 99, screened: 99, prepared: 99 } }).refundNgn, 0);
});

test("new sprint snapshot carries floors, refund and capacity truth", () => {
  const snap = scopeSnapshot("scholarship-operator", "scholarship-sprint-3d");
  assert.equal(snap.version, 8); assert.equal(snap.contractVersion, "open-sprint-v1"); assert.equal(snap.floorsFrozenAtPurchase, true); assert.equal(snap.ngn, 5000); assert.equal(snap.days, 3);
  assert.deepEqual(snap.floors, SPRINTS["scholarship-operator"][2]);
  assert.equal(snap.submittedFloor, 0);
  assert.match(snap.refundPolicy, /frozen stage weights/);
  assert.equal(snap.sprintCapacity.maxActiveSprints, 4);
  assert.equal(snap.validationState, "removed_existing_orders_only"); assert.equal(snap.purchasable, false); assert.equal(snap.renewable, false);
});

test("positioning states sprint, actual counts and submitted truth without walls", () => {
  const positioning = readFileSync(new URL("../src/positioning.ts", import.meta.url), "utf8");
  for (const phrase of [
    "₦5,000. 3 days. Open while capacity lasts, four agents carrying substantial work.",
    "The agent works through the full sprint. Actual counts and proof land in your dashboard.",
    "Permitted submissions are shown with receipts.",
    "Roles researched and screened for fit",
    "Prospects researched and qualified",
    "Agent works through the full sprint",
  ]) assert.ok(positioning.includes(phrase), phrase);
  assert.doesNotMatch(positioning, /submitted minimum|outreach sent minimum|minimum 0|guaranteed (job|scholarship|grant|client|airdrop|outcome)|20 to 40 submitted|in volume, and show/);
  for (const match of positioning.matchAll(/'([^'\n]{121,})'/g)) assert.fail(`positioning wall: ${match[1].slice(0, 80)}`);
});
