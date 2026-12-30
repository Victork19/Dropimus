import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  SEED_ROUTES, classifyRoute, evaluateSaleGate, evaluateSubmissionGate,
  summariseLedger, submittedSupplyScore, agentCapabilityConversion,
  deskSupplyContract, handlePermissionRegistry,
} from "../worker/permission-registry.js";

const NOW = new Date("2026-12-30T12:00:00.000Z");
const AUTH = { grantedAt: "2026-12-30T00:00:00.000Z", expiresAt: "2027-01-06T00:00:00.000Z", revokedAt: null };

test("seed routes are verified restricted supply, never launchable volume", () => {
  assert.equal(SEED_ROUTES.length, 7);
  for (const route of SEED_ROUTES) {
    assert.equal(classifyRoute(route, NOW).status, "restricted", route.id);
    assert.ok(route.per_buyer_cap >= 1, route.id);
    assert.ok(route.evidence_url && route.evidence_expires_at, route.id);
    assert.ok(route.constraints.length >= 4, route.id);
  }
  const byId = Object.fromEntries(SEED_ROUTES.map((r) => [r.id, r]));
  assert.equal(byId["we-the-flywheel-operating-partner-nigeria"].buyer_action_window_minutes, 30);
  assert.match(byId["locin-growth-engineer"].buyer_action, /12 months/);
  assert.equal(byId["nimblebrain-careers-mcp"].per_buyer_window_days, 60);
  assert.equal(byId["nimblebrain-careers-mcp"].buyer_action_window_minutes, 60);
});

test("unknown terms, missing permission and expired evidence all block", () => {
  const base = { ...SEED_ROUTES[0], status: "launchable", terms_status: "permitted", buyer_action_required: 0 };
  assert.equal(classifyRoute(base, NOW).status, "launchable");
  assert.equal(classifyRoute({ ...base, terms_status: "unknown" }, NOW).status, "blocked");
  assert.equal(classifyRoute({ ...base, permission_basis: "unknown" }, NOW).status, "blocked");
  assert.equal(classifyRoute({ ...base, evidence_url: null }, NOW).status, "blocked");
  assert.equal(classifyRoute(base, new Date("2027-01-14T00:00:00.000Z")).status, "blocked");
  assert.ok(classifyRoute(base, new Date("2027-01-14T00:00:00.000Z")).reasons.includes("evidence_expired"));
});

test("sale gate refuses a submitted floor the registry cannot prove", () => {
  const gate = evaluateSaleGate({ routes: SEED_ROUTES, category: "job-application-operator", promisedSubmittedFloor: 20, buyerConfirmationCapacity: 3, now: NOW });
  assert.equal(gate.decision, "deny");
  assert.equal(gate.guaranteedSupply, 0);
  assert.equal(gate.conditionalSupply, 18);
  assert.equal(gate.maxHonestGuaranteedFloor, 0);
  assert.equal(gate.maxConditionalWithBuyerSteps, 3); assert.equal(gate.ordinaryCheckoutSupply, 0); assert.equal(gate.restrictedExcludedFromOrdinaryCheckout, 18);
  const noCapacity = evaluateSaleGate({ routes: SEED_ROUTES, promisedSubmittedFloor: 0, buyerConfirmationCapacity: 0, now: NOW });
  assert.equal(noCapacity.conditionalUsable, 0);
});

test("submission gate stages restricted routes and refuses blocked ones", () => {
  const restricted = evaluateSubmissionGate({ route: SEED_ROUTES[0], buyerAuthorization: AUTH, buyerStepCompleted: false, now: NOW });
  assert.equal(restricted.decision, "stage_only");
  assert.equal(restricted.mayStage, true);
  assert.equal(restricted.mayRecordSubmitted, false);
  const confirmed = evaluateSubmissionGate({ route: SEED_ROUTES[0], buyerAuthorization: AUTH, buyerStepCompleted: true, now: NOW });
  assert.equal(confirmed.decision, "allow");
  const capped = evaluateSubmissionGate({ route: SEED_ROUTES[2], buyerAuthorization: AUTH, buyerStepCompleted: true, priorSubmissionsInWindow: 1, now: NOW });
  assert.equal(capped.decision, "deny");
  const unknown = evaluateSubmissionGate({ route: { ...SEED_ROUTES[0], terms_status: "unknown" }, buyerAuthorization: AUTH, buyerStepCompleted: true, now: NOW });
  assert.equal(unknown.decision, "deny");
  const noAuth = evaluateSubmissionGate({ route: SEED_ROUTES[0], buyerAuthorization: null, buyerStepCompleted: true, now: NOW });
  assert.equal(noAuth.decision, "deny");
});

test("ledger counts submitted only on verified receipt", () => {
  const summary = summariseLedger([
    { event_type: "staged" },
    { event_type: "buyer_confirmation_requested" },
    { event_type: "submitted" },
    { event_type: "receipt_verified", receipt_ref: null },
    { event_type: "receipt_verified", receipt_ref: "conf-123" },
  ]);
  assert.equal(summary.submittedClaimed, 1);
  assert.equal(summary.submittedVerified, 1);
  assert.equal(summary.awaitingBuyerStep, 1);
});

test("supply score is honest at seed and capability is not undervalued", () => {
  const score = submittedSupplyScore({ routes: SEED_ROUTES, category: "job-application-operator", buyerConfirmationCapacity: 3, targetFloor: 20, now: NOW });
  assert.equal(score.guaranteedSupply, 0);
  assert.ok(score.score < 25, `seed score ${score.score} must stay low`);
  assert.equal(score.weakestTerm, "guaranteed_launchable_supply");
  // Audit funnel: agents prepare at volume, permission converts little.
  const conversion = agentCapabilityConversion({ discovered: 983, matched: 80, prepared: 60, permitted: 18, staged: 18, buyerStepsCompleted: 12, submittedVerified: 12 });
  assert.equal(conversion.agentControlledThroughput, 60);
  assert.equal(conversion.bottleneck, "discovery_to_match");
  const permissionBound = agentCapabilityConversion({ discovered: 200, matched: 100, prepared: 90, permitted: 9, staged: 9, buyerStepsCompleted: 9, submittedVerified: 9 });
  assert.equal(permissionBound.bottleneck, "prepared_to_permitted");
  assert.match(permissionBound.reading, /permission supply/);
});

test("desk contract carries statuses, expiry and constraints with no pricing", () => {
  const contract = deskSupplyContract({ routes: SEED_ROUTES, buyerConfirmationCapacity: 3, now: NOW });
  assert.equal(contract.contract, "dropimus.permission_registry.desk.v1");
  assert.deepEqual(contract.totals, { routes: 7, launchable: 0, restricted: 7, blocked: 0 });
  assert.equal(contract.routes[0].evidenceExpiresAt, "2027-01-13T00:00:00.000Z");
  assert.ok(!JSON.stringify(contract).match(/price|ngn|usd/i));
});

test("migration seeds the same routes and enforces launchable and ledger checks", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0045_permission_registry_supply.sql", import.meta.url), "utf8"));
  const rows = db.prepare("SELECT id, status, terms_status, per_buyer_cap FROM permission_routes ORDER BY id").all();
  assert.equal(rows.length, 3);
  assert.ok(rows.every((r) => r.status === "restricted" && r.per_buyer_cap === 1));
  assert.throws(() => db.prepare(`INSERT INTO permission_routes (id, category, employer_name, role_title, channel_type, status, terms_status, permission_basis)
    VALUES ('x','job-application-operator','X','Y','form','launchable','unknown','unknown')`).run());
  assert.throws(() => db.prepare(`INSERT INTO supply_ledger (id, route_id, event_type, counted_as_submitted, idempotency_key)
    VALUES ('l1','locin-growth-engineer','submitted',1,'k1')`).run());
  db.prepare(`INSERT INTO supply_ledger (id, route_id, event_type, counted_as_submitted, receipt_ref, idempotency_key)
    VALUES ('l2','locin-growth-engineer','receipt_verified',1,'conf-1','k2')`).run();
  assert.throws(() => db.prepare("UPDATE supply_ledger SET event_type='staged' WHERE id='l2'").run(), /append-only/);
});

test("api is admin only and sale gate denies unproven floors over http shape", async () => {
  const url = new URL("https://desk.dropimus.com/api/desk/permission-registry");
  const denied = await handlePermissionRegistry(new Request(url), {}, url, {}, false);
  assert.equal(denied.status, 401);
  const ok = await handlePermissionRegistry(new Request(url), {}, url, {}, true);
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.totals.restricted, 7);
  const gateUrl = new URL("https://desk.dropimus.com/api/desk/permission-registry/gate/sale");
  const gate = await handlePermissionRegistry(new Request(gateUrl, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category: "job-application-operator", promisedSubmittedFloor: 20, buyerConfirmationCapacity: 3 }),
  }), {}, gateUrl, {}, true);
  assert.equal(gate.status, 409);
  assert.equal((await gate.json()).gate.maxConditionalWithBuyerSteps, 3);
});
