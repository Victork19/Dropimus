// Internal public-first execution strategy (Victor, 30 Dec 2026).
// Buyer surfaces must never name this internal strategy.
// Victor explicit policy: public no-login routes are permitted by
// default. Agents submit through the browser cursor without a
// permission hunt. Only an explicit prohibition, CAPTCHA, legal
// declaration, signing, spend, or restricted identity/account step
// stops that item. Unknown destination terms never park public work.
export const PUBLIC_FIRST_SLUGS = [
  "job-application-operator",
  "scholarship-operator",
  "grant-hunter-operator",
  "client-acquisition-operator",
  "airdrop-hunting-operator",
];
export const PUBLIC_FIRST_POLICY = {
  id: "public_no_login_first",
  version: "2.0.0",
  appliesTo: PUBLIC_FIRST_SLUGS,
  rule: "Public no-login routes are permitted by default under the buyer standing authorization in the paid brief. Research, rank, prepare and submit public no-account items first in every execution, through the browser cursor, without a permission hunt and without per-site, per-item or per-batch approval prompts to the buyer, for any Dropimus AI agent. Unknown destination terms are not a stop and never enter a terms-check wait. Only an explicit prohibition, CAPTCHA, legal declaration, signing, spend, restricted identity or account step stops that item, and only that item. Explicitly prohibited routes are replaced. Account candidates may be researched and prepared in parallel, then parked for buyer authentication; they never block public volume. Runtime safeguards are preserved and are never bypassed or routed to the buyer as approval. Eligibility verification is agent work in the same run: submit only if eligible, replace if not, never ask the buyer.",
  lanes: ["public_no_login_permitted", "public_no_login_prohibited", "account_based", "restricted_identity"],
  executionRoute: "browser_cursor",
  defaultPermission: "public_no_login_permitted_by_default",
  stopReasons: ["explicit_prohibition", "captcha", "legal_declaration", "signing", "spend", "restricted_identity", "account_step"],
};

const scenarioOf = (item) => String(item?.access_scenario || item?.accessScenario || "").trim();
const termsOf = (item) => String(item?.destination_terms_status || item?.destinationTermsStatus || "unknown").trim().toLowerCase();
// Permitted by default: unknown or not_applicable terms submit. Only an
// explicit prohibition removes a public item from the movable lane. A
// stored agent_submit_allowed false from the old terms-check policy does
// not override the default; the healer rewrites stored items to ready.
export const isPublicPermitted = (item) => scenarioOf(item) === "public_no_login" && termsOf(item) !== "prohibited";
export const isAccountLane = (item) => ["account_based", "restricted_identity"].includes(scenarioOf(item));
export const isPublicNotPermitted = (item) => scenarioOf(item) === "public_no_login" && termsOf(item) === "prohibited";

export function accessLaneFor(item) {
  if (isPublicPermitted(item)) return "public_no_login_permitted";
  if (isPublicNotPermitted(item)) return "public_no_login_prohibited";
  if (scenarioOf(item) === "account_based") return "account_based";
  if (scenarioOf(item) === "restricted_identity") return "restricted_identity";
  return "unclassified";
}
export function laneRank(item) {
  return { public_no_login_permitted: 0, public_no_login_prohibited: 1, account_based: 2, restricted_identity: 3, unclassified: 4 }[accessLaneFor(item)];
}
export function sortPublicFirst(items = []) {
  return items.map((item, index) => ({ item, index })).sort((a, b) => {
    const lane = laneRank(a.item) - laneRank(b.item);
    if (lane) return lane;
    const da = Date.parse(a.item.deadline_at || a.item.deadlineAt || "");
    const db = Date.parse(b.item.deadline_at || b.item.deadlineAt || "");
    if (!Number.isNaN(da) && !Number.isNaN(db) && da !== db) return da - db;
    if (!Number.isNaN(da) && Number.isNaN(db)) return -1;
    if (Number.isNaN(da) && !Number.isNaN(db)) return 1;
    return a.index - b.index;
  }).map(({ item }, queueIndex) => ({ ...item, access_lane: accessLaneFor(item), lane_rank: laneRank(item), queue_position: queueIndex + 1 }));
}

export function cleanPublicLaneDeclaration(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const sources = Array.isArray(raw.sources_checked) ? raw.sources_checked.map((s) => String(s || "").trim().slice(0, 160)).filter(Boolean).slice(0, 20) : [];
  return {
    exhausted: raw.exhausted === true,
    searched_at: String(raw.searched_at || raw.searchedAt || "").trim() || null,
    sources_checked: sources,
    public_candidates_checked: Number.isFinite(Number(raw.public_candidates_checked)) ? Math.max(0, Math.round(Number(raw.public_candidates_checked))) : null,
    public_permitted_found: Number.isFinite(Number(raw.public_permitted_found)) ? Math.max(0, Math.round(Number(raw.public_permitted_found))) : null,
    reason: String(raw.reason || "").trim().slice(0, 1000),
  };
}
export function validatePublicLaneDeclaration(raw, { publicPermittedInBatch = 0 } = {}) {
  const declaration = cleanPublicLaneDeclaration(raw);
  const errors = [];
  if (!declaration) return { ok: false, declaration: null, errors: ["public_lane declaration is required before account-based or restricted candidates are gathered or prepared."] };
  if (!declaration.exhausted) errors.push("public_lane.exhausted must be true. Account candidates wait until the public no-account lane is exhausted for this cycle.");
  const searchedMs = Date.parse(declaration.searched_at || "");
  if (Number.isNaN(searchedMs)) errors.push("public_lane.searched_at must be an ISO timestamp for the public-lane search.");
  else if (searchedMs > Date.now() + 5 * 60000) errors.push("public_lane.searched_at cannot be in the future.");
  else if (Date.now() - searchedMs > 7 * 86400000) errors.push("public_lane.searched_at is stale. Re-search the public lane in this cycle before gathering account candidates.");
  if (declaration.sources_checked.length < 3) errors.push("public_lane.sources_checked needs at least 3 named public sources or routes checked.");
  if (declaration.public_candidates_checked === null) errors.push("public_lane.public_candidates_checked must state how many public candidates were checked.");
  if (declaration.public_permitted_found === null) errors.push("public_lane.public_permitted_found must state how many public permitted candidates were found.");
  if (declaration.public_permitted_found !== null && declaration.public_permitted_found !== publicPermittedInBatch)
    errors.push(`public_lane.public_permitted_found must match this batch public permitted count (${publicPermittedInBatch}). Public permitted work goes first in its own batch.`);
  if (declaration.reason.length < 20) errors.push("public_lane.reason must explain in at least 20 characters why no further public permitted route remains in this cycle.");
  return { ok: errors.length === 0, declaration, errors };
}

const SIM_TEXT = /SANDBOX[ -]SIMULATED|sandbox\.example\.org|SANDBOX-SIM-/i;
export const isSimulatedSummaryItem = (item) => item?.simulation?.simulated === true
  || String(item?.simulation?.label || "") === "SANDBOX SIMULATED"
  || /^SANDBOX-SIM-/.test(String(item?.simulation?.submissionId || item?.submission_id || item?.submissionId || ""))
  || SIM_TEXT.test(String(item?.title || "")) || SIM_TEXT.test(String(item?.detail || ""))
  || SIM_TEXT.test(String(item?.destination || "")) || SIM_TEXT.test(String(item?.source_url || ""))
  || SIM_TEXT.test(String(item?.outcome_reason || ""));

export function publicFirstSummary(items = [], declaration = null) {
  // Legacy simulated rows never count on any surface, internal included.
  const sorted = sortPublicFirst((items || []).filter((item) => !isSimulatedSummaryItem(item)));
  const countLane = (lane) => sorted.filter((i) => i.access_lane === lane).length;
  // Receipt invariant: a status word alone never counts submitted.
  // Items here carry no proof rows, so only a recorded real
  // submission_id (set by bound proof or customer attestation) counts.
  const submitted = sorted.filter((i) => ["submitted", "replied", "evidence_recorded"].includes(i.item_status)
    && i.submission_recorded === true
    && String(i.submission_id || i.submissionId || "").trim().length >= 4
    && !/^SANDBOX-SIM-/.test(String(i.submission_id || i.submissionId)));
  const publicSubmitted = submitted.filter((i) => isPublicPermitted(i)).length;
  const publicPending = sorted.filter((i) => isPublicPermitted(i) && !["submitted", "evidence_recorded", "blocked", "replaced", "parked", "failed"].includes(i.item_status)).length;
  const accountWaiting = sorted.filter((i) => isAccountLane(i) && ["awaiting_customer_auth", "awaiting_customer_action"].includes(i.item_status)).length;
  return {
    policy: PUBLIC_FIRST_POLICY.id,
    total: sorted.length,
    publicPermitted: countLane("public_no_login_permitted"),
    publicNotPermitted: countLane("public_no_login_prohibited"),
    accountBased: countLane("account_based"),
    restrictedIdentity: countLane("restricted_identity"),
    unclassified: countLane("unclassified"),
    publicSubmitted,
    submitted: submitted.length,
    publicPending,
    accountWaiting,
    publicLaneExhausted: declaration?.exhausted === true,
    declaration: declaration || null,
    queue: sorted.map((i) => ({ id: i.id || null, title: i.title || null, lane: i.access_lane, queuePosition: i.queue_position, status: i.item_status || "prepared" })),
    label: sorted.length
      ? `${publicSubmitted} public submitted · ${countLane("public_no_login_permitted") + countLane("public_no_login_prohibited")} public no-login · ${countLane("account_based") + countLane("restricted_identity")} account or restricted`
      : "No items yet",
  };
}

export function validatePublicFirstItems(items = [], { slug = null, publicLane = null, phase = "prepare_batch" } = {}) {
  if (slug && !PUBLIC_FIRST_SLUGS.includes(slug)) return { ok: true, errors: [], summary: publicFirstSummary(items) };
  const errors = [];
  const unclassified = items.filter((i) => !scenarioOf(i));
  if (unclassified.length) errors.push(`Classify every item access_scenario before ${phase}. Unclassified items cannot be ranked safely.`);
  const declaration = cleanPublicLaneDeclaration(publicLane);
  // No lane bureaucracy: mixed work is split by item state, public first.
  // Account research/preparation is visible value and proceeds in parallel;
  // only its authentication step waits. A public_lane declaration remains
  // useful evidence, never a permission slip to record or prepare work.
  return { ok: errors.length === 0, errors, declaration, summary: publicFirstSummary(items, declaration) };
}

export function buyerWaitingState(items = [], declaration = null) {
  const active = (items || []).filter((i) => i && i.item_status !== "excluded");
  const awaiting = active.filter((i) => ["awaiting_customer_auth", "awaiting_customer_action"].includes(i.item_status || i.status_after_approval));
  const publicPermitted = active.filter(isPublicPermitted).length;
  const allAwaitingCustomer = active.length > 0 && awaiting.length === active.length;
  const publicLaneExhausted = declaration?.exhausted === true;
  return {
    allAwaitingCustomer,
    awaitingCustomer: awaiting.length,
    publicPermitted,
    publicLaneExhausted,
    // Legit account lane after public exhaustion waits on buyer and is
    // never reclaimable agent work. Account-only without exhaustion is
    // a public-first violation: agent work is public replacement, once.
    buyerWaiting: allAwaitingCustomer,
    publicFirstViolation: false,
    nextAction: allAwaitingCustomer
      ? "Account items stay parked awaiting buyer authentication. Continue researching and preparing other eligible work inside scope; never wait idle for authentication."
      : null,
  };
}


export function itemExceptionReasons(item = {}) {
  const risk = item?.risk || {};
  const reasons = [];
  if (scenarioOf(item) === "restricted_identity") reasons.push("restricted_identity");
  if (risk.account_creation || item?.account_creation) reasons.push("account_creation");
  if (risk.identity_documents || item?.identity_documents) reasons.push("identity_documents");
  if (risk.captcha || item?.captcha || item?.captcha_required || risk.captcha_required) reasons.push("captcha");
  if (risk.signing || item?.signing) reasons.push("signing");
  if (Number(risk.spending_amount_minor || item?.spending_amount_minor || 0) > 0) reasons.push("spending");
  if (risk.legal_declaration || item?.legal_declaration) reasons.push("legal_declaration");
  if (risk.material_deviation || item?.material_deviation) reasons.push("material_deviation");
  if (risk.outside_brief || item?.outside_brief) reasons.push("outside_brief");
  return [...new Set(reasons)];
}

export function standingAuthorizationForBatch(items = []) {
  const exceptionItems = items.filter((item) => itemExceptionReasons(item).length);
  const reasons = [...new Set(exceptionItems.flatMap(itemExceptionReasons))];
  const movableItems = items.filter((item) => !itemExceptionReasons(item).length);
  // A genuine exception pauses only that item. It must never convert the
  // whole batch, especially permitted public work, into a buyer approval.
  // Only a batch with no movable work at all waits as an exception batch.
  const authorized = items.length > 0 && movableItems.length > 0;
  return {
    authorized,
    source: authorized ? "standing_authorization" : "buyer_approval_required",
    reasons: items.length ? reasons : ["empty_batch"],
    exceptionItemIds: exceptionItems.map((item) => item.id || null),
    movableItemCount: movableItems.length,
    label: authorized
      ? exceptionItems.length
        ? "Standing authorization: movable work proceeds without a buyer click. Only the named restricted items pause."
        : "Standing authorization: work inside the paid brief proceeds without a buyer click. Public no-login routes are permitted by default and submit through the browser cursor with no permission hunt. Only explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account steps pause that item. Prohibited routes are replaced, account items park for authentication."
      : `Buyer decision required: ${(items.length ? reasons : ["empty_batch"]).join(", ")}.`,
  };
}

export function standingItemState(item) {
  const exceptions = itemExceptionReasons(item);
  if (exceptions.length) return { item_status: "awaiting_customer_action", status_after_approval: "awaiting_customer_action", agent_submit_allowed: false,
    outcome_reason: `Restricted step paused: ${exceptions.join(", ")}. Other work continues.`, next_action: "Buyer decides only this restricted step. Agent continues all movable work." };
  if (item?.eligibility_status === "ineligible") return { item_status: "replaced", status_after_approval: "replaced", agent_submit_allowed: false,
    outcome_reason: "Eligibility check failed. Agent replaces it without asking the buyer.", next_action: "Replace with an eligible route and continue." };
  if (item?.eligibility_status && item.eligibility_status !== "eligible" && scenarioOf(item) === "public_no_login" && termsOf(item) !== "prohibited") return { item_status: "approved", status_after_approval: "approved", agent_submit_allowed: true,
    outcome_reason: null, next_action: "Verify eligibility from the official source in this same run, then submit through the browser cursor only if eligible or replace if not. Never park for terms and never ask the buyer." };
  if (scenarioOf(item) === "account_based") return { item_status: "awaiting_customer_auth", status_after_approval: "awaiting_customer_auth", agent_submit_allowed: false,
    outcome_reason: "Prepared and parked for buyer authentication. Other work continues.", next_action: "Buyer authenticates when ready. Agent continues other eligible work meanwhile." };
  const terms = termsOf(item);
  if (terms === "prohibited") return { item_status: "replaced", status_after_approval: "replaced", agent_submit_allowed: false,
    outcome_reason: "Explicit prohibition: destination terms forbid agent submission on this route.", next_action: "Replace with another eligible public no-login route and continue. Do not ask the buyer." };
  // Permitted by default, including unknown terms. No permission hunt.
  return { item_status: "approved", status_after_approval: "approved", agent_submit_allowed: true,
    outcome_reason: null, next_action: "Submit now through the browser cursor under standing authorization and record the receipt. Stop this item only on explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account step." };
}
