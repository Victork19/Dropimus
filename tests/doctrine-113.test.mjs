import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { DECISION_STACK, bundleHashFor, SHARED_RULES } from "../worker/doctrine.js";
import { validateScarAction, SCAR_REGISTRY } from "../worker/scar-layer.js";
import { redactedActionSummary } from "../worker/groq-scar-reviewer.js";
test("safety before value and bundle hash binds content", async () => {
  assert.ok(DECISION_STACK.indexOf("safety_legitimacy") < DECISION_STACK.indexOf("value"));
  const a = await bundleHashFor("job-application-operator"); const b = await bundleHashFor("scholarship-operator");
  assert.match(a, /^[0-9a-f]{64}$/); assert.notEqual(a,b);
});
test("proof description alone refused, artifact passes", () => {
  assert.equal(validateScarAction("upload_proof",{title:"Submitted",detail:"Submitted to destination, confirmation received today"}).ok,false);
  assert.equal(validateScarAction("upload_proof",{title:"Submitted",detail:"Submitted to destination, confirmation received today",link:"https://example.com/confirm/1",batch_id:"b1",item_ids:["i1"],submission_id:"sub-1234"}).ok,true);
});
test("groq summary structured only", () => {
  const s=redactedActionSummary("needs_info",{note:"Jane Doe born 1 Jan, employer SecretCo"},{slug:"job-application-operator",needsInfoCategories:["date_of_birth"]});
  assert.doesNotMatch(JSON.stringify(s),/Jane|SecretCo|agentSummary|noteCategoryText/);
});
test("durable ack wiring and registry ids", () => {
  const ex=readFileSync("worker/executions.js","utf8"); const doc=readFileSync("worker/doctrine.js","utf8");
  assert.match(ex,/scar_ack_at/); assert.match(ex,/bundle_hash/); assert.match(doc,/scar_layer_version.*TEXT/);
  assert.ok(SCAR_REGISTRY.some(s=>s.id==="doctrine_ack_before_heartbeat"));
  assert.ok(SCAR_REGISTRY.some(s=>s.id==="groq_reviewer_unavailable"));
});
