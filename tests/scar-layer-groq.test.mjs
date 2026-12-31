import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SCAR_REGISTRY, SCAR_CATEGORIES, validateScarAction } from "../worker/scar-layer.js";
import { groqReviewerStatus, redactedActionSummary, reviewWithGroq, GROQ_DEFAULT_MODEL } from "../worker/groq-scar-reviewer.js";

test("scar registry is versioned, categorized and comprehensive", () => {
  assert.ok(SCAR_REGISTRY.length >= 55);
  assert.equal(new Set(SCAR_REGISTRY.map((s) => s.id)).size, SCAR_REGISTRY.length);
  for (const category of SCAR_CATEGORIES) assert.ok(SCAR_REGISTRY.some((s) => s.category === category), category);
  for (const scar of SCAR_REGISTRY) {
    assert.ok(scar.correction.length > 30, scar.id);
    assert.ok(scar.gate.length > 20, scar.id);
    assert.doesNotMatch(`${scar.title} ${scar.correction} ${scar.gate}`, /[—–]/);
  }
});

test("deterministic scar gates block repeat mistakes", () => {
  assert.equal(validateScarAction("needs_info", { note: "1) Years of Python experience?" }, { hasDocuments: true }).ok, false);
  assert.equal(validateScarAction("health_penalty", { suspended: true }).ok, false);
  assert.equal(validateScarAction("health_penalty", { probation: true }).ok, false);
  assert.equal(validateScarAction("health_penalty", { cooldownMinutes: 30 }).ok, false);
  assert.equal(validateScarAction("health_penalty", { workAccess: "closed" }).ok, false);
  assert.equal(validateScarAction("set_status", { status: "approved" }).ok, false);
  assert.equal(validateScarAction("upload_proof", { title: "Sample proof", detail: "placeholder" }).ok, false);
  assert.equal(validateScarAction("spend_or_generate", {}, {}).ok, false);
  assert.equal(validateScarAction("completion_report", { text: "Done and live" }).ok, false);
  assert.equal(validateScarAction("operator_report", { text: "buyer email: person@example.com" }).ok, false);
  assert.equal(validateScarAction("public_copy", { text: "Built from Owerri, Nigeria" }).ok, false);
  assert.equal(validateScarAction("agent_output", { text: "Guaranteed job outcome" }).ok, false);
  assert.equal(validateScarAction("heartbeat_report", { current_order_id: "drp_1" }).ok, false);
  assert.equal(validateScarAction("heartbeat_report", { current_order_id: "drp_1", doctrine_acknowledged_current: true }).ok, false);
});

test("groq missing key is advisory on recording work and fails closed only on spend", async () => {
  const status = groqReviewerStatus({});
  assert.equal(status.configured, false);
  assert.equal(status.active, false);
  assert.equal(status.secretEnv, "GROQ_API_KEY");
  assert.equal(status.model, GROQ_DEFAULT_MODEL);
  const result = await reviewWithGroq({}, { action: "prepare_batch", payload: { items: [] } });
  assert.equal(result.decision, "pass_advisory_deterministic"); assert.deepEqual(result.scarIds, []);
  const spend = await reviewWithGroq({}, { action: "spend_or_generate", payload: {} });
  assert.equal(spend.decision, "escalate"); assert.deepEqual(spend.scarIds, ["groq_reviewer_unavailable"]);
  assert.equal(result.reviewed, false);
});

test("groq summary redacts customer details", () => {
  const summary = redactedActionSummary("prepare_batch", {
    title: "Batch for person@example.com https://example.com/private",
    items: [{ title: "Secret customer role", destination: "https://example.com/apply", detail: "private draft", access_scenario: "public_no_login", destination_terms_status: "permitted" }],
  }, { slug: "job-application-operator", orderStatus: "agent_working" });
  const text = JSON.stringify(summary);
  assert.doesNotMatch(text, /person@example|example\.com|Secret customer|private draft/);
  assert.equal(summary.counts.items, 1);
  assert.equal(summary.counts.publicNoLogin, 1);
});

test("groq mock pass block escalate and unavailable policy", async () => {
  const env = { GROQ_API_KEY: "test-key", GROQ_MODEL: "openai/gpt-oss-120b" };
  const mock = (verdict) => async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer test-key");
    const body = JSON.parse(options.body);
    assert.equal(body.model, "openai/gpt-oss-120b");
    assert.doesNotMatch(options.body, /customer@example|private draft/);
    return { ok: true, json: async () => ({ id: "chatcmpl-test", model: "openai/gpt-oss-120b", usage: { prompt_tokens: 10, completion_tokens: 5 }, choices: [{ message: { content: JSON.stringify({ verdict, scar_ids: verdict === "pass" ? [] : ["cv_first_no_work_questions"], reason: "Repeat question" }) } }] }) };
  };
  const payload = { title: "Batch", items: [{ title: "Role", detail: "private draft", destination: "customer@example.com" }] };
  const passed = await reviewWithGroq(env, { action: "prepare_batch", payload }, mock("pass"));
  assert.equal(passed.decision, "pass"); assert.equal(passed.classification, "reviewed");
  assert.equal(passed.proof.transport, "injected_fetcher"); assert.ok(passed.proof.providerResponseIdSha256);
  const blocked = await reviewWithGroq(env, { action: "prepare_batch", payload }, mock("block"));
  assert.equal(blocked.decision, "pass");
  assert.deepEqual(blocked.scarIds, []);
  const unavailableHigh = await reviewWithGroq(env, { action: "prepare_batch", payload }, async () => { throw new Error("down"); });
  assert.equal(unavailableHigh.decision, "pass_advisory_deterministic");
  const unavailableLow = await reviewWithGroq(env, { action: "agent_output", payload: { text: "status" }, forceReview: true }, async () => { throw new Error("down"); });
  assert.equal(unavailableLow.decision, "pass_low_risk_deterministic");
});

test("doctrine desk brand and ui scar wiring", () => {
  const doctrine = readFileSync("worker/doctrine.js", "utf8");
  const executions = readFileSync("worker/executions.js", "utf8");
  const desk = readFileSync("src/desk.tsx", "utf8");
  const app = readFileSync("src/App.tsx", "utf8");
  const landing = readFileSync("src/executions.tsx", "utf8");
  const main = readFileSync("src/main.tsx", "utf8");
  assert.match(doctrine, /scarLayer: scarLayerSummary\(\)/);
  assert.match(doctrine, /groqReviewer: groqReviewerStatus\(env\)/);
  assert.match(executions, /scar_layer_acknowledged/);
  assert.match(executions, /reviewWithGroq/);
  assert.match(executions, /same breath as the claim itself/);
  assert.match(executions, /scar_doctrine_ack_before_heartbeat/);
  assert.match(doctrine, /requiredImmediately: true/);
  assert.match(desk, /SCAR Layer/);
  assert.match(desk, /Groq not configured/);
  assert.match(desk, /desk-executions-view/);
  assert.doesNotMatch(app + landing, /Dropimus<small>EXECUTIONS<\/small>/);
  assert.match(main, /v96\.css/);
  assert.doesNotMatch(landing, /Updates automatically/);
});

test("groq rotating inapplicable scars cannot block prepare_batch", async () => {
  for (const scar of ["approved_public_submit_delay", "public_batch_approval_friction", "completion_without_proof"]) {
    const fetcher = async () => ({ ok: true, json: async () => ({ id: "chatcmpl-test", model: "openai/gpt-oss-120b", usage: {}, choices: [{ message: { content: JSON.stringify({ verdict: "block", scar_ids: [scar], reason: "rotating" }) } }] }) });
    const result = await reviewWithGroq({ GROQ_API_KEY: "test" }, { action: "prepare_batch", payload: { items: [{ access_scenario: "public_no_login", destination_terms_status: "unknown", eligibility_status: "unknown" }] }, context: { slug: "scholarship-operator", deterministicGatePassed: true } }, fetcher);
    assert.equal(result.decision, "pass", scar);
    assert.deepEqual(result.scarIds, []);
    assert.equal(result.summary.flags.deterministicGatePassed, true);
  }
});
