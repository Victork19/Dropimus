import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OPERATOR_PACKS, SHARED_RULES, doctrineBundle } from "../worker/doctrine.js";
import { DOCTRINE_VERSION } from "../worker/doctrine-identity.js";
import { PUBLIC_FIRST_POLICY } from "../worker/public-first.js";
import { SCAR_LAYER_VERSION, SCAR_REGISTRY } from "../worker/scar-layer.js";
import { CONSENT_DEFINITIONS } from "../worker/security.js";

test("standing authorization covers all agents without per-site or per-batch buyer prompts", () => {
  assert.equal(DOCTRINE_VERSION, "1.27.0");
  assert.equal(SCAR_LAYER_VERSION, "1.10.0");
  assert.deepEqual(Object.keys(OPERATOR_PACKS).sort(), [
    "airdrop-hunting-operator",
    "client-acquisition-operator",
    "grant-hunter-operator",
    "job-application-operator",
    "scholarship-operator",
  ]);
  for (const pack of Object.values(OPERATOR_PACKS)) {
    assert.match(pack.hardRules.join(" "), /standing authorization/i, pack.name);
  }
  const rules = SHARED_RULES.join("\n");
  assert.match(rules, /every Dropimus AI agent and every execution category/);
  assert.match(rules, /without per-site, per-item or per-batch approval prompts to the buyer/);
  assert.match(rules, /runtime or browser site-permission prompt is an operator safeguard, not buyer approval/);
  assert.match(rules, /never bypass it/);
  assert.match(PUBLIC_FIRST_POLICY.rule, /any Dropimus AI agent/);
  assert.match(CONSENT_DEFINITIONS.standing_authorization, /per-site, per-item or per-batch/);
  assert.ok(SCAR_REGISTRY.some((scar) => scar.id === "per_site_approval_prompt"));
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(app, /any Dropimus AI agent under standing authorization, without per-site or per-batch approval/);
});

test("task contract exposes standing authorization and preserves exception safeguards", async () => {
  const bundle = await doctrineBundle({}, {
    id: "drp_test",
    slug: "job-application-operator",
    status: "in_delivery",
    payment_status: "successful",
  }, { id: "agent_test" }, "claim_test", "2026-12-30T13:10:00.000Z");
  assert.equal(bundle.taskContract.approvalRequired, false);
  assert.equal(bundle.taskContract.exceptionApprovalRequired, true);
  assert.deepEqual(bundle.taskContract.standingAuthorization, {
    appliesToAllAgents: true,
    permittedPublicNoLogin: true,
    perSitePrompt: false,
    perItemPrompt: false,
    perBatchPrompt: false,
    exceptions: ["account_based", "restricted_identity", "material_deviation", "spend", "signing", "legal_declaration", "outside_brief"],
    runtimeSafeguardsPreserved: true,
  });
});
