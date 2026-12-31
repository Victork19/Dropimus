import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { standingAuthorizationForBatch, standingItemState } from "../worker/public-first.js";
import { scrubBuyerValue, BUYER_FORBIDDEN_COPY } from "../worker/buyer-copy.js";
import { genuineNeedsInfo, dedupeApprovalOrders } from "../src/needs-info.js";
import { approvalCounts } from "../src/approval-records.js";
import { DOCTRINE_VERSION, DOCTRINE_HASH } from "../worker/doctrine-identity.js";
import { SCAR_LAYER_VERSION, SCAR_REGISTRY, validateScarAction } from "../worker/scar-layer.js";

const pub = (patch = {}) => ({ id: "p1", title: "Public", destination: "https://example.org", access_scenario: "public_no_login", destination_terms_status: "permitted", eligibility_status: "eligible", ...patch });

test("standing authorization classifier: public submits by default, prohibited replaces, exceptions wait", () => {
  assert.equal(standingAuthorizationForBatch([pub()]).authorized, true);
  assert.equal(standingItemState(pub()).item_status, "approved");
  assert.equal(standingItemState(pub()).agent_submit_allowed, true);
  assert.equal(standingItemState(pub({ destination_terms_status: "unknown" })).item_status, "approved");
  assert.equal(standingItemState(pub({ destination_terms_status: "unknown" })).agent_submit_allowed, true);
  assert.match(standingItemState(pub({ destination_terms_status: "unknown" })).next_action, /browser cursor/);
  assert.equal(standingItemState(pub({ destination_terms_status: "prohibited" })).item_status, "replaced");
  for (const patch of [
    { access_scenario: "account_based" },
    { eligibility_status: "unconfirmed" },
    { risk: { level: "high" } },
  ]) assert.equal(standingAuthorizationForBatch([pub(patch)]).authorized, true, JSON.stringify(patch));
  assert.equal(standingItemState(pub({ access_scenario: "account_based" })).item_status, "awaiting_customer_auth");
  assert.equal(standingItemState(pub({ eligibility_status: "unconfirmed" })).item_status, "approved");
  for (const patch of [
    { access_scenario: "restricted_identity" },
    { identity_documents: true },
    { captcha: true },
    { account_creation: true },
    { signing: true },
    { spending_amount_minor: 100 },
    { legal_declaration: true },
    { material_deviation: true },
    { outside_brief: true },
  ]) assert.equal(standingAuthorizationForBatch([pub(patch)]).authorized, false, JSON.stringify(patch));
  const mixed = standingAuthorizationForBatch([pub(), pub({ id: "s1", signing: true })]);
  assert.equal(mixed.authorized, true);
  assert.deepEqual(mixed.exceptionItemIds, ["s1"]);
  assert.equal(standingAuthorizationForBatch([]).authorized, false);
});

test("buyer scrubber removes internal strategy and stale approval promises from stored records", () => {
  const shaped = scrubBuyerValue({
    note: "FirstSeen public-first: Nothing sends without approval.",
    batch: { publicFirst: { policy: "public_no_login_first", label: "2 public submitted" } },
  });
  const text = JSON.stringify(shaped);
  assert.doesNotMatch(text, BUYER_FORBIDDEN_COPY);
  assert.equal(shaped.batch.publicFirst, undefined);
  assert.equal(shaped.batch.noAccountSummary.label, "2 public submitted");
  assert.equal(shaped.batch.noAccountSummary.policy, undefined);
});

test("buyer source surfaces ban internal strategy and nothing-sends copy", () => {
  for (const file of ["src/App.tsx", "src/executions.tsx", "src/approval-records.js", "src/needs-info.js"]) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /FirstSeen|public-first|Nothing sends without/i, file);
  }
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.match(ui, /Submitted volume/);
  assert.match(ui, /standing authorization/);
  assert.match(ui, /title: 'Decisions'/);
});

test("duplicate Scholarship needs cards collapse to one genuine card and truthful badge", () => {
  const stale = { id: "s1", slug: "scholarship-operator", status: "needs_info", updatedAt: "2026-12-30T10:00:00Z", operatorNote: "Nothing needed. Nothing sends without approval.", inputDocuments: [], inputPack: { field: "AI" } };
  const derivable = { id: "s2", slug: "scholarship-operator", status: "needs_info", updatedAt: "2026-12-30T11:00:00Z", operatorNote: "1) Years of Python experience? 2) Desired salary?", inputDocuments: [{ fileName: "cv.pdf" }], inputPack: { field: "AI" } };
  const genuine = { id: "s3", slug: "scholarship-operator", status: "needs_info", updatedAt: "2026-12-30T12:00:00Z", operatorNote: "1) Date of birth, required by the named award age limit", inputDocuments: [], inputPack: { field: "AI" } };
  assert.equal(genuineNeedsInfo(stale).genuine, false);
  assert.equal(genuineNeedsInfo(derivable).genuine, false);
  assert.equal(genuineNeedsInfo(genuine).genuine, true);
  const deduped = dedupeApprovalOrders([stale, derivable, genuine]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].id, "s3");
  assert.equal(approvalCounts([], [stale, derivable]).needsInfo, 0);
  assert.equal(approvalCounts([], [stale, derivable, genuine]).needsInfo, 1);
});

test("scope reset remains one genuine buyer action after revision exhaustion", () => {
  const entry = { id: "r1", slug: "job-application-operator", status: "needs_info", operatorNote: "Buyer used the third revision round. Work paused for scope reset.", inputDocuments: [], inputPack: {} };
  assert.equal(genuineNeedsInfo(entry).genuine, true);
});

test("Desk flow map covers orders agents Doctrine SCAR Groq lanes submissions proof blockers drilldown aging", () => {
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v99.css", import.meta.url), "utf8");
  for (const label of ["Orders", "Agents", "Doctrine + SCAR", "Groq", "Public lane", "Account lane", "Submissions", "Blockers", "Live orchestration", "Click a node to drill down", "Intake", "Guardrails", "Lanes", "Outcome", "Open workspace"]) assert.ok(desk.includes(label), label);
  assert.match(desk, /aging|ageLabel|formatAge/i);
  assert.match(css, /\.flow-map/);
  assert.match(css, /dashboard Overview is exact visual par/);
  assert.doesNotMatch(css, /border-top:\s*[2-9]px|flow-arrow|alternating/);
  assert.match(css, /#4055E8/);
  assert.match(css, /#D7E64B/);
});

test("Doctrine 1.22 SCAR 1.8 identity and runtime buyer-copy gates", () => {
  assert.equal(DOCTRINE_VERSION, "1.27.0");
  assert.equal(SCAR_LAYER_VERSION, "1.10.0");
  assert.match(DOCTRINE_HASH, /^[a-f0-9]{64}$/);
  for (const id of ["internal_strategy_buyer_surface", "public_batch_approval_friction", "duplicate_contradictory_needs_cards", "retention_inconsistency", "desk_orchestration_blindness", "per_site_approval_prompt", "permission_hunt_public_default", "sandbox_simulated_as_real_proof"]) {
    assert.ok(SCAR_REGISTRY.some((scar) => scar.id === id), id);
  }
  assert.equal(validateScarAction("public_copy", { text: "FirstSeen public-first" }).ok, false);
  assert.equal(validateScarAction("agent_output", { text: "Nothing sends without approval" }).ok, false);
});

test("distilled positioning, Desk operator only, no landing blur or horizontal theatre", () => {
  const positioning = readFileSync(new URL("../src/positioning.ts", import.meta.url), "utf8");
  const executions = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/positioning.css", import.meta.url), "utf8");
  for (const phrase of [
    "You buy execution. We show the work.",
    "Public volume moves first. Restricted steps stage for one relief session. Submitted counts only with receipts.",
    "Prepared", "Submitted", "Completed",
    "Spend less time searching. Put more opportunities within reach.",
    "Stop searching. Start pursuing.",
    "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    "Spend less time hunting for clients. Focus on winning business.",
  ]) assert.ok(positioning.includes(phrase), phrase);
  // Airdrop is closed to new buyers: its monitoring positioning must not return.
  assert.ok(!positioning.includes("Stay ahead of opportunities. Let us handle the monitoring."));
  // Buyer copy budget: no rendered positioning string may become a wall.
  for (const match of positioning.matchAll(/'([^'\n]{121,})'/g)) assert.fail(`positioning wall: ${match[1].slice(0, 80)}`);
  assert.doesNotMatch(desk, /from '\.\/positioning'|You buy execution|PROMISE_TABLE|CATEGORY_POSITIONING/);
  assert.match(desk, /Buyer requests land here/); assert.match(desk, /Needs you/);
  assert.doesNotMatch(executions, /process-count|process-hint|data-ghost|panel-blur|Nothing moves|before anything sends/);
  assert.match(executions, /landing-how/);
  assert.match(executions, /Public applications move/);
  assert.doesNotMatch(css, /backdrop-filter|filter:\s*blur|border-top:\s*[1-9]|rgba\(64,\s*85,\s*232/);
  assert.match(css, /dashboard Overview is visual par/);
  assert.match(css, /\.faq-scene \.acc-stack\{display:flex;flex-direction:column/);
  for (const source of [executions, app]) assert.doesNotMatch(source, /\bFirstSeen\b|public-first|Nothing sends without/i);
});
