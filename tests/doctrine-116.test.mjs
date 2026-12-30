import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { doctrineBundle, verifiedSkillBodies, OPERATOR_PACKS } from "../worker/doctrine.js";
import { validateScarAction } from "../worker/scar-layer.js";
import { reviewWithGroq } from "../worker/groq-scar-reviewer.js";

test("skill bodies delivered exact and hash verified", async () => {
  for (const slug of Object.keys(OPERATOR_PACKS)) {
    const preAck = await doctrineBundle({}, { id: "drp_test", slug }, { id: "agent_test", name: "Test", role: "top" }, "claim_test", new Date().toISOString());
    assert.ok(preAck.skills.every((skill) => skill.body === undefined && skill.bodyWithheldUntilAcknowledgement));
    const bundle = await doctrineBundle({}, { id: "drp_test", slug }, { id: "agent_test", name: "Test", role: "top" }, "claim_test", new Date().toISOString(), { includeSkillBodies: true });
    assert.ok(bundle.skills.length);
    for (const skill of bundle.skills) {
      assert.ok(skill.body.length > 100, skill.name);
      assert.equal(createHash("sha256").update(skill.body).digest("hex"), skill.sha256);
      assert.equal(skill.bodyBytes, Buffer.byteLength(skill.body));
    }
  }
  assert.ok((await verifiedSkillBodies("job-application-operator")).length);
});

test("caller ack boolean and arbitrary proof refused", () => {
  assert.equal(validateScarAction("heartbeat_report", { current_order_id: "x", doctrine_acknowledged_current: true }).ok, false);
  assert.equal(validateScarAction("heartbeat_report", { current_order_id: "x" }, { persistedAcknowledgement: true }).ok, true);
  assert.equal(validateScarAction("upload_proof", { title: "Submitted role", detail: "Destination confirmed receipt with reference details.", link: "https://example.com/anything" }).ok, false);
  assert.equal(validateScarAction("set_status", { status: "proof_ready", proof: true }).ok, false);
  assert.equal(validateScarAction("set_status", { status: "proof_ready", proof: { title: "Submitted", detail: "Destination confirmed receipt with reference details.", link: "https://example.com/receipt", batch_id: "b1", item_ids: ["i1"], submission_id: "sub-1234" } }).ok, true);
});

test("groq classifications fail closed", async () => {
  const env = { GROQ_API_KEY: " test-key " };
  const cases = [
    [async () => ({ ok: false, status: 429, text: async () => "" }), "rate_limited"],
    [async () => ({ ok: false, status: 500, text: async () => "" }), "provider_unavailable"],
    [async () => ({ ok: false, status: 400, text: async () => "" }), "provider_rejected"],
    [async () => ({ ok: true, status: 200, json: async () => ({ id: "x", model: "openai/gpt-oss-120b", choices: [{ message: { content: "not json" } }] }) }), "malformed_verdict"],
    [async () => ({ ok: true, status: 200, json: async () => ({ id: "x", model: "openai/gpt-oss-120b", choices: [{ message: { content: JSON.stringify({ verdict: "block", scar_ids: ["invented_scar"] }) } }] }) }), "invalid_scar_id"],
    [async () => ({ ok: true, status: 200, json: async () => ({ id: "x", model: "other", choices: [{ message: { content: JSON.stringify({ verdict: "pass", scar_ids: [] }) } }] }) }), "invalid_response_identity"],
  ];
  for (const [fetcher, classification] of cases) {
    const r = await reviewWithGroq(env, { action: "upload_proof", payload: { batch_id: "b", item_ids: ["i"] } }, fetcher);
    assert.equal(r.decision, "escalate", classification);
    assert.equal(r.classification, classification);
    assert.equal(r.reviewed, false);
  }
});

test("116 wiring source gates", () => {
  const ex = readFileSync("worker/executions.js", "utf8");
  const desk = readFileSync("src/desk.tsx", "utf8");
  assert.match(ex, /groq_self_test/); assert.match(ex, /recordGroqReview/);
  assert.match(ex, /noteReadback/); assert.match(ex, /needsInfoHistory/);
  assert.match(ex, /desk_emergency_override/); assert.match(desk, /configured, unverified/);
  assert.doesNotMatch(desk, /Groq active/);
});
