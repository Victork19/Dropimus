import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { canonicalBundleManifest, bundleHashFor, isCurrentAcknowledgement, DOCTRINE_VERSION } from "../worker/doctrine.js";
import { SCAR_REGISTRY, scarLayerSummary } from "../worker/scar-layer.js";
import { validateStructuredNeedsInfo } from "../worker/needs-info-policy.js";
import { redactedActionSummary, reviewWithGroq } from "../worker/groq-scar-reviewer.js";
test("1.14 manifest complete and ack authoritative", async () => {
  assert.equal(DOCTRINE_VERSION, "1.27.0");
  const m = canonicalBundleManifest("job-application-operator");
  for (const k of ["scar","sharedRules","decisionStack","pack","ndaStatement","tools","injectionPatterns","capacity","agentHealthGate","groqPolicy","acknowledgement"]) assert.ok(m[k], k);
  const hash = await bundleHashFor("job-application-operator");
  const claim = { id:"claim_1", ack_claim_id:"claim_1", state:"acknowledged", doctrine_version:"1.27.0", doctrine_hash:m.doctrineHash, confidentiality_ack_at:"x", confidentiality_nda_version:m.ndaVersion, scar_layer_version:m.scarVersion, scar_ack_at:"x", bundle_hash:hash, operator_slug:"job-application-operator", order_id:"drp_1", agent_id:"agent_1", ack_order_id:"drp_1", ack_agent_id:"agent_1", ack_operator_slug:"job-application-operator", ack_doctrine_version:"1.27.0", ack_doctrine_hash:m.doctrineHash, ack_bundle_hash:hash };
  assert.equal(await isCurrentAcknowledgement(claim), true);
  assert.equal(await isCurrentAcknowledgement({...claim, ack_claim_id:null}), false);
  assert.equal(await isCurrentAcknowledgement({...claim, bundle_hash:"0".repeat(64)}), false);
});
test("scar manifest honest enforcement counts", () => {
  const s = scarLayerSummary(); assert.ok(s.enforcementCounts.runtime < s.count);
  assert.match(s.rule, /only runtime rows claim direct blocking/);
  assert.ok(SCAR_REGISTRY.some(x=>x.enforcement==="integration"));
});
test("structured needs-info enums only blocking", () => {
  assert.equal(validateStructuredNeedsInfo([{category:"date_of_birth",kind:"date",label:"Date of birth",question:"What is your date of birth for the age limit?"}]).ok, true);
  assert.equal(validateStructuredNeedsInfo([{category:"salary",kind:"text",label:"Salary",question:"What salary do you want for this role?"}]).ok, false);
  assert.equal(validateStructuredNeedsInfo([]).ok, false);
});
test("groq summary enum classification, no free text", async () => {
  const s = redactedActionSummary("needs_info", { note:"Jane SecretCo", status:"evil" }, { slug:"evil", orderStatus:"evil", needsInfoCategories:["date_of_birth","salary"], deterministicBlockers:["cv_first_no_work_questions","evil"] });
  assert.equal(s.classification,"advisory_recording"); assert.equal(s.pursuitSlug,null); assert.deepEqual(s.needsInfoCategories,["date_of_birth"]);
  assert.doesNotMatch(JSON.stringify(s),/Jane|SecretCo|evil/);
  const r = await reviewWithGroq({}, {action:"needs_info",payload:{note:"Jane"}}, async()=>{throw new Error("must not call")});
  assert.equal(r.decision,"pass_advisory_deterministic"); assert.deepEqual(r.scarIds,[]);
});
test("migration and proof/capacity wiring fail closed", () => {
  assert.match(readFileSync("migrations/0040_doctrine_authoritative_ack.sql","utf8"),/doctrine_acknowledgements/);
  const ex=readFileSync("worker/executions.js","utf8"), doc=readFileSync("worker/doctrine.js","utf8");
  assert.match(ex,/Proof must name batch_id/); assert.match(ex,/Proof must name item_ids/);
  assert.match(doc,/poolDemand/); assert.match(doc,/one_pool/); assert.doesNotMatch(doc,/slugActiveCount/); assert.match(doc,/Doctrine migration incomplete/);
  assert.match(ex,/needs_info_fields/);
});
