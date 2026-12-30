// Groq SCAR reviewer. Deterministic gates run first and always win.
// Groq is second review on a redacted action summary only. Customer
// documents, names, emails, destinations, drafts and proof content
// never leave Dropimus in this call.
import { SCAR_REGISTRY, SCAR_LAYER_VERSION } from "./scar-layer.js";

export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";
export const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const HIGH_RISK = new Set(["prepare_batch", "upload_proof", "needs_info", "spend_or_generate", "operator_report"]);
const ACTIONS = new Set([...HIGH_RISK, "agent_output", "set_status", "heartbeat_report", "completion_report", "public_copy"]);
const SLUGS = new Set(["job-application-operator","scholarship-operator","grant-hunter-operator","client-acquisition-operator","airdrop-hunting-operator"]);
const STATUSES = new Set(["queued","agent_working","awaiting_approval","approved","in_delivery","proof_ready","needs_info","rejected_by_user"]);
const NEEDS_CATEGORIES = new Set(["date_of_birth","legal_identity","payment_authorisation","specific_document","account_auth","personal_detail"]);
const enumOrNull = (value, allowed) => allowed.has(value) ? value : null;

export function groqReviewerStatus(env = {}) {
  const configured = Boolean(String(env.GROQ_API_KEY || "").trim());
  return {
    provider: "groq",
    configured,
    active: false,
    status: configured ? "configured_unverified" : "not_configured",
    model: String(env.GROQ_MODEL || GROQ_DEFAULT_MODEL).trim() || GROQ_DEFAULT_MODEL,
    secretEnv: "GROQ_API_KEY",
    modelEnv: "GROQ_MODEL",
    mode: "deterministic_first_groq_second_redacted_summary",
    highRiskWhenUnavailable: "fail_closed_escalate",
    lowRiskWhenUnavailable: "continue_deterministic",
    note: configured
      ? "Groq reviewer configured, unverified until a live synthetic proof is recorded. Deterministic SCAR gates still run first."
      : "Groq reviewer not configured. Deterministic SCAR gates only. Add GROQ_API_KEY as a Worker secret to activate second review.",
  };
}

const scrub = (value, max = 500) => String(value || "")
  .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
  .replace(/https?:\/\/\S+/g, "[url]")
  .replace(/\+?\d[\d\s-]{7,}\d/g, "[number]")
  .replace(/\b[0-9a-f]{24,}\b/gi, "[id]")
  .slice(0, max);

export function redactedActionSummary(action, payload = {}, context = {}) {
  const items = (Array.isArray(payload.items) ? payload.items : []).filter((i) => i && typeof i === "object");
  return {
    action: enumOrNull(action, ACTIONS),
    classification: HIGH_RISK.has(action) ? "high_risk" : "low_risk",
    scarLayerVersion: SCAR_LAYER_VERSION,
    pursuitSlug: enumOrNull(context.slug, SLUGS),
    orderStatus: enumOrNull(context.orderStatus, STATUSES),
    targetStatus: enumOrNull(payload.status, STATUSES),
    risk: HIGH_RISK.has(action) ? "high" : "low",
    counts: {
      items: items.length,
      publicNoLogin: items.filter((i) => i.access_scenario === "public_no_login").length,
      accountBased: items.filter((i) => i.access_scenario === "account_based").length,
      restrictedIdentity: items.filter((i) => i.access_scenario === "restricted_identity").length,
      termsPermitted: items.filter((i) => i.destination_terms_status === "permitted").length,
      termsUnknownOrProhibited: items.filter((i) => i.destination_terms_status && i.destination_terms_status !== "permitted").length,
      expiredDeadlines: items.filter((i) => i.deadline_at && Date.parse(i.deadline_at) < Date.now()).length,
    },
    flags: {
      hasNote: Boolean(payload.note),
      hasProofLink: Boolean(payload.link),
      hasStoredProof: Boolean(payload.storage_key || payload.storageKey),
      hasSubmissionId: Boolean(payload.submission_id),
      customerConfirmed: payload.customer_confirmed === true,
      hasBatchId: Boolean(payload.batch_id || payload.batchId),
      proofItemCount: Array.isArray(payload.item_ids) ? payload.item_ids.length : 0,
      needsInfoSourceCheckedCount: Array.isArray(payload.needsInfoFields) ? payload.needsInfoFields.filter((f) => f?.source_checked === true).length : 0,
      needsInfoFieldCount: Array.isArray(payload.needsInfoFields) ? payload.needsInfoFields.length : 0,
      needsInfoUploadCount: Array.isArray(payload.needsInfoFields) ? payload.needsInfoFields.filter((f) => f?.kind === 'upload').length : 0,
      needsInfoSpecificDocumentCount: Array.isArray(payload.needsInfoFields) ? payload.needsInfoFields.filter((f) => f?.category === 'specific_document').length : 0,
      needsInfoNamedItemCount: Array.isArray(payload.needsInfoFields) ? payload.needsInfoFields.filter((f) => f?.item_id).length : 0,
      deterministicGatePassed: context.deterministicGatePassed === true,
      proofDetailAtLeast20: String(payload.detail || '').trim().length >= 20,
      proofBoundEvidence: Boolean((payload.link && payload.batch_id && Array.isArray(payload.item_ids) && payload.item_ids.length && String(payload.submission_id || '').trim().length >= 4) || (payload.storage_key && payload.content_sha256 && Number(payload.file_size_bytes) > 0 && payload.mime_type)),
      needsInfoDuplicateCategoryCount: Array.isArray(payload.needsInfoFields) ? payload.needsInfoFields.length - new Set(payload.needsInfoFields.map((f) => f?.category)).size : 0,
      publicLaneExhausted: payload.public_lane?.exhausted === true || payload.publicLane?.exhausted === true,
      publicLaneSourcesChecked: Array.isArray(payload.public_lane?.sources_checked) ? payload.public_lane.sources_checked.length : 0,
      unknownAccessScenarioCount: items.filter((i) => i.access_scenario && !["public_no_login","account_based","restricted_identity"].includes(i.access_scenario)).length,

    },
    // Structured enums and counts only. No free text leaves Dropimus.
    needsInfoCategories: Array.isArray(context.needsInfoCategories) ? context.needsInfoCategories.filter((c) => NEEDS_CATEGORIES.has(c)) : [],
    deterministicScarIds: (Array.isArray(context.deterministicBlockers) ? context.deterministicBlockers : []).map((b) => typeof b === "string" ? b : b?.scarId).filter((id) => SCAR_REGISTRY.some((s) => s.id === id)),
  };
}

export async function reviewWithGroq(env = {}, input = {}, fetcher = env.GROQ_FETCHER || globalThis.fetch) {
  const status = groqReviewerStatus(env);
  let summary;
  try { summary = redactedActionSummary(input.action, input.payload || {}, input.context || {}); }
  catch { return { ...status, reviewed: false, unavailable: true, decision: "escalate", classification: "malformed_summary",
    scarIds: ["groq_reviewer_unavailable"], reason: "Reviewer summary malformed. Fail closed, escalate to Desk." }; }
  if (!ACTIONS.has(input.action)) return { ...status, reviewed: false, unavailable: true, decision: "escalate",
    classification: "unknown_action", scarIds: ["groq_reviewer_unavailable"],
    reason: "Unknown reviewer action. Fail closed, escalate to Desk.", summary };
  const highRisk = summary.risk === "high";
  if (!status.configured) {
    return { ...status, reviewed: false, unavailable: true,
      decision: highRisk ? "escalate" : "pass_low_risk_deterministic", classification: "not_configured",
      scarIds: highRisk ? ["groq_reviewer_unavailable"] : [],
      reason: highRisk ? "Groq reviewer mandatory for high-risk actions and not configured. Fail closed, escalate to Desk." : "Groq not configured. Low-risk continues deterministic.", summary };
  }
  if (!highRisk && !input.forceReview) {
    return { ...status, decision: "pass_low_risk_deterministic", classification: "low_risk_deterministic", reviewed: false, summary };
  }
  const registry = SCAR_REGISTRY.map((s) => `${s.id}: ${s.title}. Gate: ${s.gate}`).join("\n");
  const startedAt = Date.now();
  const transport = fetcher !== fetch ? "injected_fetcher" : "live_fetch";
  try {
    const response = await fetcher(GROQ_ENDPOINT, {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${String(env.GROQ_API_KEY).trim()}`,
      },
      body: JSON.stringify({
        model: status.model,
        temperature: 0,
        max_completion_tokens: 2000,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are the Dropimus SCAR reviewer. Deterministic gates already passed. Review only the redacted action summary. Return JSON only: {"verdict":"pass|block|escalate","scar_ids":["..."],"reason":"short"}. If verdict pass scar_ids must be exactly []. If verdict block or escalate scar_ids must contain at least one listed id. Block only for a clear repeat of a listed scar. Deterministic gate facts in flags are authoritative: bound proof evidence defeats completion_without_proof, and source-checked specific-document uploads are genuine buyer action, not derivable questions. Escalate when risk is high and evidence in the summary is insufficient. Never invent customer facts.\nSCAR registry:\n${registry}`,
          },
          { role: "user", content: JSON.stringify(summary) },
        ],
      }),
    });
    if (!response?.ok) { let detail = ""; try { const body = await response.json(); detail = scrub(`${body?.error?.code || ""} ${body?.error?.message || ""}`, 240); } catch {} const e = new Error(`Groq HTTP ${response?.status || "unavailable"} ${detail}`.trim()); e.classification = response?.status === 429 ? "rate_limited" : response?.status >= 500 ? "provider_unavailable" : "provider_rejected"; e.httpStatus = response?.status || null; throw e; }
    let data; try { data = await response.json(); } catch { const e = new Error("Groq response malformed JSON"); e.classification = "malformed_response"; throw e; }
    const content = data?.choices?.[0]?.message?.content;
    let parsed; try { parsed = typeof content === "string" ? JSON.parse(content) : content; } catch { const e = new Error("Groq verdict malformed JSON"); e.classification = "malformed_verdict"; throw e; }
    const verdict = ["pass", "block", "escalate"].includes(parsed?.verdict) ? parsed.verdict : null;
    if (!verdict) { const e = new Error("Groq verdict invalid"); e.classification = "invalid_verdict"; throw e; }
    const validIds = new Set(SCAR_REGISTRY.map((s) => s.id));
    const rawIds = Array.isArray(parsed.scar_ids) ? parsed.scar_ids : null;
    if (!rawIds || rawIds.some((id) => typeof id !== "string" || !validIds.has(id))) {
      const e = new Error("Groq returned unknown SCAR id"); e.classification = "invalid_scar_id"; throw e;
    }
    const scarIds = [...new Set(rawIds)];
    if ((verdict === "pass" && scarIds.length) || (verdict !== "pass" && !scarIds.length)) {
      const e = new Error("Groq verdict and SCAR ids inconsistent"); e.classification = "inconsistent_verdict"; throw e;
    }
    if (!data?.id || data?.model !== status.model) {
      const e = new Error("Groq response identity mismatch"); e.classification = "invalid_response_identity"; throw e;
    }
    const providerResponseIdSha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(data.id))))].map((b) => b.toString(16).padStart(2, "0")).join("");
    // Deterministic facts outrank model inference. Groq sees enums only;
    // it must not invent completion_without_proof when bound evidence is
    // present, nor buyer-effort scars for source-checked document uploads.
    let finalVerdict = verdict, finalScarIds = scarIds
    if (input.action === 'upload_proof' && summary.flags.proofBoundEvidence && summary.flags.proofDetailAtLeast20) {
      finalScarIds = scarIds.filter((id) => !['completion_without_proof','fake_or_placeholder_proof','prepared_called_submitted'].includes(id))
      if (!finalScarIds.length) finalVerdict = 'pass'
    }
    if (input.action === 'needs_info' && summary.flags.needsInfoFieldCount > 0
      && summary.flags.needsInfoSpecificDocumentCount === summary.flags.needsInfoFieldCount
      && summary.flags.needsInfoUploadCount === summary.flags.needsInfoFieldCount
      && summary.flags.needsInfoSourceCheckedCount === summary.flags.needsInfoFieldCount) {
      finalScarIds = scarIds.filter((id) => !['cv_first_no_work_questions','known_data_reasked','duplicate_asks','duplicate_contradictory_needs_cards'].includes(id))
      if (!finalScarIds.length) finalVerdict = 'pass'
    }
    return {
      ...status,
      reviewed: true,
      classification: "reviewed",
      proof: { provider: "groq", transport, requestedModel: status.model, responseModel: data.model,
        providerResponseIdSha256, httpStatus: response.status || 200, latencyMs: Date.now() - startedAt,
        usage: { promptTokens: Number(data.usage?.prompt_tokens || 0), completionTokens: Number(data.usage?.completion_tokens || 0) },
        reviewedAt: new Date().toISOString() },
      scarIds: finalScarIds, decision: finalVerdict,
      reason: finalVerdict === "pass" ? "Groq reviewed redacted summary and passed deterministic evidence checks." : "Groq reviewed redacted summary and returned listed SCAR ids.", reasonCode: finalVerdict,
      summary,
    };
  } catch (error) {
    return {
      ...status,
      reviewed: false,
      unavailable: true,
      decision: highRisk ? "escalate" : "pass_low_risk_deterministic",
      scarIds: highRisk ? ["groq_reviewer_unavailable"] : [],
      reason: highRisk
        ? "Groq reviewer configured but unavailable. High-risk action fails closed and escalates to Desk."
        : "Groq reviewer unavailable. Low-risk action continues on deterministic gates.",
      classification: error?.classification || (error?.name === "TimeoutError" || error?.name === "AbortError" ? "timeout" : "unavailable"),
      proof: { provider: "groq", transport, requestedModel: status.model, httpStatus: error?.httpStatus || null,
        latencyMs: Date.now() - startedAt, reviewedAt: new Date().toISOString() },
      error: scrub(error?.message || "Groq unavailable", 160),
      summary,
    };
  }
}
