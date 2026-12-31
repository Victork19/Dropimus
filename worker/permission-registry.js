import { cachedRead } from "./d1-reads.js";
// Dropimus permission registry and submitted-supply engine.
//
// Victor explicit policy (30 Dec 2026): public no-login routes are
// permitted by default. Agents submit through the browser cursor
// without a permission hunt; unknown terms never block a public route.
// Only explicit prohibition or revocation, CAPTCHA, legal declaration,
// signing, spend, or a restricted identity/account step stops an item.
// Explicit conditional routes keep their named buyer step: a route that
// itself requires buyer review, confirmation, own-words answer,
// assessment or account action stays restricted until that step happens.
//
// Submission permission and sale guarantee stay separate numbers: a
// public-default route may be submitted, but only evidenced, unexpired,
// permitted launchable supply counts toward a guaranteed sale floor.
// Agent capability is measured separately from conversion.
//
// Statuses:
//   launchable - agent may submit under standing buyer authorisation.
//   restricted - agent may prepare/stage; a named buyer step must
//                happen before anything counts as submitted.
//   blocked    - explicitly prohibited/revoked, or account/restricted
//                route without evidenced permission. Refused at
//                submission and counts as 0 for sale floors.

export const REGISTRY_STATUSES = ["launchable", "restricted", "blocked"];
export const TERMS_STATUSES = ["permitted", "conditional", "unknown", "prohibited"];
export const PERMISSION_BASES = [
  "explicit_agent_route",
  "written_employer_permission",
  "public_posting_instruction",
  "unknown",
  "prohibited",
];

// Verified seed routes, checked 30 Dec 2026. All three are expressly
// agent routes and all three still require a buyer step, so all three
// are restricted, none is launchable, and none is generic volume: each
// is one role, one buyer, capped. Evidence expires 14 days after capture
// and must be re-verified before the route feeds any promise again.
export const SEED_ROUTES = [
  {
    id: "we-the-flywheel-operating-partner-nigeria", access_scenario: "public_no_login",
    category: "job-application-operator",
    employer_name: "We The Flywheel",
    role_title: "Operating Partner, Nigeria",
    role_scope: "Nigeria, fluent English, contract 10 to 40 hrs/week",
    channel_type: "mcp",
    endpoint_url: "https://wetheflywheel.com/careers/mcp",
    evidence_url: "https://wetheflywheel.com/en/careers/",
    status: "restricted",
    terms_status: "conditional",
    permission_basis: "explicit_agent_route",
    employer_permission_ref: "Employer careers page invites agent application through its MCP without sign-in for supported roles",
    evidence_captured_at: "2026-12-30T00:00:00.000Z",
    evidence_expires_at: "2027-01-13T00:00:00.000Z",
    last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Employer careers page read plus live agent stage returning pending_confirmation on 30 Dec 2026",
    buyer_action_required: 1,
    buyer_action: "Buyer reviews and confirms through the private email link within 30 minutes, then takes the 50 minute assessment personally",
    buyer_action_window_minutes: 30,
    per_buyer_cap: 1,
    per_buyer_window_days: null,
    rate_cap_per_day: null,
    constraints: [
      "Apply once per role",
      "Agent stage returns pending_confirmation and is not submitted until the buyer confirms by private email link within 30 minutes",
      "Assessment is buyer only, 50 minutes, timer keeps running if the tab closes",
      "Applications by email or general contact form do not reach the hiring team",
      "Supported roles only through the MCP route",
    ],
    data_fields: ["name", "email", "linkedin", "country", "hourly_rate", "application_answers"],
    retention_note: null,
    revocation_contact: null,
  },
  {
    id: "locin-growth-engineer", access_scenario: "public_no_login",
    category: "job-application-operator",
    employer_name: "LocIn",
    role_title: "Growth Engineer",
    role_scope: "Remote, anywhere, one role open",
    channel_type: "api",
    endpoint_url: "https://api.locin.dev/api/v1/careers/applications",
    evidence_url: "https://locin.dev/careers/growth-engineer",
    status: "restricted",
    terms_status: "conditional",
    permission_basis: "explicit_agent_route",
    employer_permission_ref: "Employer role page states the applicant can have their AI agent apply and publishes the application API",
    evidence_captured_at: "2026-12-30T00:00:00.000Z",
    evidence_expires_at: "2027-01-13T00:00:00.000Z",
    last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Employer role page and privacy policy read 30 Dec 2026, no submission made",
    buyer_action_required: 1,
    buyer_action: "Agent shows the exact application and waits for buyer OK, including buyer agreement that LocIn stores the application to evaluate it and deletes it after 12 months",
    buyer_action_window_minutes: null,
    per_buyer_cap: 1,
    per_buyer_window_days: null,
    rate_cap_per_day: null,
    constraints: [
      "Show the application to the buyer and wait for their OK before posting",
      "Buyer must agree LocIn stores the application to evaluate it, deleted automatically 12 months after last update",
      "Why LocIn answer 40 to 3000 characters",
      "CV PDF or DOCX, 5 MB at most, base64 encoded in the JSON post",
      "Name and email required, LinkedIn and built links optional",
      "One role open at verification, so this is one matched submission at most per buyer",
    ],
    data_fields: ["name", "email", "linkedin", "links", "why_locin", "cv_file"],
    retention_note: "Deleted automatically 12 months after last update",
    revocation_contact: null,
  },
  {
    id: "nimblebrain-careers-mcp", access_scenario: "public_no_login",
    category: "job-application-operator",
    employer_name: "NimbleBrain",
    role_title: "Open roles listed live by the careers server",
    role_scope: "Role id must come from careers_list_roles at application time",
    channel_type: "mcp",
    endpoint_url: "https://careers.nimblebrain.ai/mcp",
    evidence_url: "https://nimblebrain.ai/careers/",
    status: "restricted",
    terms_status: "conditional",
    permission_basis: "explicit_agent_route",
    employer_permission_ref: "Employer careers page and public MCP server invite applying through an agent with no account",
    evidence_captured_at: "2026-12-30T00:00:00.000Z",
    evidence_expires_at: "2027-01-13T00:00:00.000Z",
    last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Employer careers page and public server documentation read 30 Dec 2026, no submission made",
    buyer_action_required: 1,
    buyer_action: "Buyer writes the required answer in their own words, then opens the confirmation link within one hour, checks the exact application and passes a human check",
    buyer_action_window_minutes: 60,
    per_buyer_cap: 1,
    per_buyer_window_days: 60,
    rate_cap_per_day: null,
    constraints: [
      "Call careers_submit_application only after the person has seen exactly what will be sent and said to send it",
      "Nothing reaches NimbleBrain when the agent calls submit, only after the buyer confirms within one hour and passes a human check",
      "Required answer 50 to 300 words in the buyer own words, agent may help tighten it and must never write it",
      "Resume must be a public https link that opens without sign-in",
      "One application per email address every 60 days",
      "Name, email, role id and resume link required, profile link optional",
    ],
    data_fields: ["name", "email", "role_id", "resume_url", "profile_url", "own_words_answer"],
    retention_note: "Application held at most one hour before confirmation, one-way email hash kept 60 days for the one-application rule",
    revocation_contact: "careers@nimblebrain.ai",
  },
  {
    id: "dev-global-jobs-easy-apply", access_scenario: "account_based", category: "job-application-operator", employer_name: "Dev Global Jobs",
    role_title: "Direct Easy Apply roles matched live", role_scope: "Global listings, each role controls country and eligibility; direct Easy Apply only",
    channel_type: "mcp", endpoint_url: "https://devglobaljobs.com/api/v1/mcp",
    evidence_url: "https://devglobaljobs.com/ai-agents", status: "restricted", terms_status: "conditional",
    permission_basis: "explicit_agent_route", employer_permission_ref: "Platform provides prepare_easy_apply and states agent never applies alone; buyer reviews, consents and sends",
    evidence_captured_at: "2026-12-30T00:00:00.000Z", evidence_expires_at: "2027-01-13T00:00:00.000Z", last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Platform agent page and terms read 30 Dec 2026, no account or submission made", buyer_action_required: 1,
    buyer_action: "Buyer signs in, reviews and edits up to 10 prepared applications, ticks consent and presses Send once",
    buyer_action_window_minutes: null, per_buyer_cap: 10, per_buyer_window_days: null, rate_cap_per_day: null,
    constraints: ["Up to 10 Easy Apply jobs per prepared link", "Aggregated employer ATS links do not count", "Prepared link is staged, never submitted", "Per-job submitted receipt required", "Live matched Easy Apply inventory must be counted before any conditional promise"],
    data_fields: ["profile", "cv", "cover_letters", "consent"], retention_note: null, revocation_contact: null,
  },
  {
    id: "get-on-board-professional-mcp", access_scenario: "account_based", category: "job-application-operator", employer_name: "Get on Board",
    role_title: "Matched professional roles", role_scope: "Primarily Spanish-speaking Latin America and Spain; role eligibility controls",
    channel_type: "mcp", endpoint_url: "https://www.getonbrd.com/mcp/pro", evidence_url: "https://www.getonbrd.com/mcp/pro",
    status: "restricted", terms_status: "conditional", permission_basis: "explicit_agent_route",
    employer_permission_ref: "Platform allows professional connected agent to apply after draft shown and buyer says yes, one job at a time",
    evidence_captured_at: "2026-12-30T00:00:00.000Z", evidence_expires_at: "2027-01-13T00:00:00.000Z", last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Platform MCP and agent rules read 30 Dec 2026, no account or submission made", buyer_action_required: 1,
    buyer_action: "Buyer uses own professional account and gives one explicit yes per application", buyer_action_window_minutes: null,
    per_buyer_cap: 5, per_buyer_window_days: 1, rate_cap_per_day: 5,
    constraints: ["5 applications per 24 hours and 15 per 7 days through agent", "Confirmations cannot be batched", "Geography and language eligibility checked per role", "In-account receipt required"],
    data_fields: ["profile", "cv", "application_draft"], retention_note: null, revocation_contact: null,
  },
  {
    id: "upwork-mcp-proposals", access_scenario: "account_based", category: "client-acquisition-operator", employer_name: "Upwork",
    role_title: "Matched client jobs", role_scope: "Buyer freelancer account, approved profile, Connects and job eligibility control",
    channel_type: "mcp", endpoint_url: "https://mcp.upwork.com/mcp", evidence_url: "https://www.upwork.com/ai/mcp",
    status: "restricted", terms_status: "conditional", permission_basis: "explicit_agent_route",
    employer_permission_ref: "Official MCP may draft and submit proposals after freelancer reviews and explicitly confirms each submission",
    evidence_captured_at: "2026-12-30T00:00:00.000Z", evidence_expires_at: "2027-01-13T00:00:00.000Z", last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Official Upwork MCP and support pages read 30 Dec 2026, no account connection or proposal made", buyer_action_required: 1,
    buyer_action: "Buyer connects OAuth once, funds Connects if needed, reviews and confirms every proposal", buyer_action_window_minutes: null,
    per_buyer_cap: 8, per_buyer_window_days: null, rate_cap_per_day: null,
    constraints: ["Dropimus operating cap 8 confirmed proposals per session, not an Upwork cap", "No solely automated selection or submission", "No scripted confirmation or browser automation substitute", "Connects cost is buyer spend and needs explicit approval", "Submitted proposal record and Connects change required"],
    data_fields: ["profile", "proposal", "connects_balance"], retention_note: null, revocation_contact: null,
  },
  {
    id: "contra-mcp-applications", access_scenario: "account_based", category: "client-acquisition-operator", employer_name: "Contra",
    role_title: "Matched live jobs", role_scope: "Creative, design, development, video and AI automation skew; account approval controls",
    channel_type: "mcp", endpoint_url: "https://contra.com/mcp", evidence_url: "https://contra.com/features/mcp",
    status: "restricted", terms_status: "conditional", permission_basis: "explicit_agent_route",
    employer_permission_ref: "Official MCP prepare-and-confirm flow; nothing executes until buyer explicitly approves",
    evidence_captured_at: "2026-12-30T00:00:00.000Z", evidence_expires_at: "2027-01-13T00:00:00.000Z", last_verified_at: "2026-12-30T00:00:00.000Z",
    verification_method: "Official Contra MCP page read 30 Dec 2026, no account or application made", buyer_action_required: 1,
    buyer_action: "Buyer approves each application preview within 15 minutes before draft expires", buyer_action_window_minutes: 15,
    per_buyer_cap: 5, per_buyer_window_days: null, rate_cap_per_day: null,
    constraints: ["Dropimus operating cap 5 matched applications or live matched count if lower", "Listing volume thin and unverified for buyer niche", "Account approval and possible Pro access verified before conditional promise", "Submitted application record required"],
    data_fields: ["profile", "portfolio", "application_preview"], retention_note: null, revocation_contact: null,
  },
];

const parseJson = (value, fallback) => {
  if (Array.isArray(value)) return value;
  try { const parsed = JSON.parse(value || ""); return parsed ?? fallback; } catch { return fallback; }
};
const ms = (value) => {
  const t = Date.parse(value || "");
  return Number.isNaN(t) ? null : t;
};

// Effective status at a moment in time. Stored status is intent.
// Public no-login routes are permitted by default: unknown terms,
// unknown permission basis, missing or expired permission evidence do
// not block submission. They only keep the route out of guaranteed
// sale supply (see routeSupply). Explicit prohibition, revocation and
// named buyer steps still control. Account/restricted routes without
// evidenced permission stay blocked: default permission is public only.
export function routeAccessScenario(route) {
  const raw = String(route?.access_scenario || route?.accessScenario || "").trim();
  if (["public_no_login", "account_based", "restricted_identity"].includes(raw)) return raw;
  // Legacy rows without the column: a form/email channel with no buyer
  // step is a public route; anything with a buyer step is restricted.
  if (["form", "email"].includes(String(route?.channel_type || "")) && Number(route?.buyer_action_required || 0) !== 1) return "public_no_login";
  return "account_based";
}
export function classifyRoute(route, now = new Date()) {
  if (!route) return { status: "blocked", reasons: ["route_not_found"], accessScenario: null, publicDefault: false, evidenced: false };
  const terms = String(route.terms_status || "unknown").toLowerCase();
  const basis = String(route.permission_basis || "unknown").toLowerCase();
  const expires = ms(route.evidence_expires_at);
  const accessScenario = routeAccessScenario(route);
  const isPublic = accessScenario === "public_no_login";
  const evidenced = terms === "permitted" && basis !== "unknown" && basis !== "prohibited"
    && Boolean(route.evidence_url) && expires !== null && expires > now.getTime() && !route.revoked_at;
  const conditionalEvidenced = ["permitted", "conditional"].includes(terms) && basis !== "unknown" && basis !== "prohibited"
    && Boolean(route.evidence_url) && expires !== null && expires > now.getTime() && !route.revoked_at;
  if (terms === "prohibited" || basis === "prohibited") return { status: "blocked", reasons: ["explicit_prohibition"], accessScenario, publicDefault: false, evidenced: false };
  if (route.revoked_at) return { status: "blocked", reasons: ["permission_revoked"], accessScenario, publicDefault: false, evidenced: false };
  const buyerStep = Number(route.buyer_action_required || 0) === 1 || terms === "conditional";
  if (buyerStep) {
    // Explicit conditional route: the named buyer step is a real stop
    // for counting submitted, never a permission hunt. Evidence expiry
    // still demotes conditional supply out of sale promises.
    if (!isPublic && (terms === "unknown" || basis === "unknown" || !route.evidence_url || expires === null || expires <= now.getTime()))
      return { status: "blocked", reasons: ["account_route_permission_not_evidenced"], accessScenario, publicDefault: false, evidenced };
    return { status: "restricted", reasons: ["buyer_step_required"], accessScenario, publicDefault: isPublic, evidenced, conditionalEvidenced };
  }
  if (isPublic) {
    // Permitted by default, including unknown terms and legacy stored
    // blocked status written by the old terms-unknown policy.
    return { status: "launchable", reasons: evidenced ? [] : ["public_no_login_permitted_by_default"], accessScenario, publicDefault: !evidenced, evidenced };
  }
  const reasons = [];
  if (terms === "unknown") reasons.push("terms_unknown_account_route");
  if (basis === "unknown") reasons.push("employer_permission_not_evidenced");
  if (!route.evidence_url) reasons.push("evidence_url_missing");
  if (expires === null) reasons.push("evidence_expiry_missing");
  else if (expires <= now.getTime()) reasons.push("evidence_expired");
  if (reasons.length) return { status: "blocked", reasons, accessScenario, publicDefault: false, evidenced };
  if (route.status === "blocked") return { status: "blocked", reasons: ["route_blocked"], accessScenario, publicDefault: false, evidenced };
  if (route.status === "launchable" && terms === "permitted") return { status: "launchable", reasons: [], accessScenario, publicDefault: false, evidenced };
  return { status: "restricted", reasons: ["not_cleared_for_unattended_submission"], accessScenario, publicDefault: false, evidenced };
}

export function routeSupply(route, now = new Date()) {
  const { status, reasons, accessScenario, publicDefault, evidenced, conditionalEvidenced } = classifyRoute(route, now);
  const cap = Number(route?.per_buyer_cap || 1);
  return {
    id: route?.id || null,
    status,
    reasons,
    accessScenario,
    publicDefault: Boolean(publicDefault),
    evidenced: Boolean(evidenced),
    // Submission supply: public-default routes may be submitted now.
    submissionPerBuyer: status === "launchable" ? cap : 0,
    // Guaranteed sale supply counts evidenced launchable routes only.
    // Public-default permission alone never inflates a sale floor.
    guaranteedPerBuyer: status === "launchable" && evidenced ? cap : 0,
    // Restricted routes are real supply, but only convert when the buyer
    // completes the employer-required step inside its window.
    conditionalPerBuyer: status === "restricted" && conditionalEvidenced ? cap : 0,
    buyerActionWindowMinutes: route?.buyer_action_window_minutes ?? null,
  };
}

// Sale gate: a submitted floor may be sold only from evidenced supply
// that exists for this category right now. Public-default routes may be
// submitted but add zero to the guaranteed floor until evidenced. Restricted routes add only up to the buyer confirmation capacity
// the buyer has actually committed to, and never into the guaranteed
// floor. This is the check checkout must pass before taking money for a
// submitted-volume promise.
export function evaluateSaleGate({ routes = [], category = null, promisedSubmittedFloor = 0, buyerConfirmationCapacity = 0, now = new Date() } = {}) {
  const inCategory = routes.filter((r) => !category || r.category === category);
  const supply = inCategory.map((r) => routeSupply(r, now));
  const guaranteed = supply.reduce((sum, s) => sum + s.guaranteedPerBuyer, 0);
  const conditional = supply.reduce((sum, s) => sum + s.conditionalPerBuyer, 0);
  const conditionalUsable = Math.min(conditional, Math.max(0, Number(buyerConfirmationCapacity || 0)));
  const floor = Math.max(0, Number(promisedSubmittedFloor || 0));
  const reasons = [];
  if (floor > guaranteed) reasons.push(`guaranteed_launchable_supply_${guaranteed}_below_promised_floor_${floor}`);
  if (conditional > 0 && conditionalUsable < conditional) reasons.push("restricted_supply_needs_buyer_confirmation_capacity");
  const blocked = supply.filter((s) => s.status === "blocked");
  if (blocked.length) reasons.push(`${blocked.length}_routes_blocked_count_zero`);
  return {
    publicDefaultSupply: supply.reduce((sum, x) => sum + (x.publicDefault ? x.submissionPerBuyer : 0), 0),
    submissionSupply: supply.reduce((sum, x) => sum + x.submissionPerBuyer, 0),
    decision: floor <= guaranteed ? "allow" : "deny",
    saleMode: "open_capacity_controlled",
    ordinaryCheckoutSupply: guaranteed,
    restrictedExcludedFromOrdinaryCheckout: conditional,
    restrictedMayBePromisedOnlyInDisclosedControlledPilot: conditionalUsable,
    category,
    promisedSubmittedFloor: floor,
    guaranteedSupply: guaranteed,
    conditionalSupply: conditional,
    conditionalUsable,
    maxHonestGuaranteedFloor: guaranteed,
    maxConditionalWithBuyerSteps: guaranteed + conditionalUsable,
    launchableRoutes: supply.filter((s) => s.status === "launchable").length,
    restrictedRoutes: supply.filter((s) => s.status === "restricted").length,
    blockedRoutes: blocked.length,
    reasons,
    routes: supply,
  };
}

// Submission gate: the last check before an agent stages or submits
// through the browser cursor. Public no-login routes pass by default,
// unknown terms included. Restricted routes may stage, but may not be
// recorded submitted until the buyer step is evidenced. Explicit
// prohibition and unevidenced account routes are refused. Caps are
// enforced from the ledger count inside the cap window.
export function evaluateSubmissionGate({ route, buyerAuthorization = null, buyerStepCompleted = false, priorSubmissionsInWindow = 0, now = new Date() } = {}) {
  const { status, reasons } = classifyRoute(route, now);
  const deny = (extra) => ({ decision: "deny", status, mayStage: false, mayRecordSubmitted: false, reasons: [...reasons, ...extra] });
  if (status === "blocked") return deny(["submission_refused_explicit_prohibition_or_restricted_route"]);
  if (!buyerAuthorization?.grantedAt || buyerAuthorization?.revokedAt) return deny(["buyer_authorisation_missing_or_revoked"]);
  const authExpiry = ms(buyerAuthorization.expiresAt);
  if (authExpiry !== null && authExpiry <= now.getTime()) return deny(["buyer_authorisation_expired"]);
  const cap = Number(route.per_buyer_cap || 1);
  if (Number(priorSubmissionsInWindow || 0) >= cap) return deny(["per_buyer_cap_reached"]);
  if (status === "restricted" && !buyerStepCompleted) {
    return {
      decision: "stage_only",
      status,
      mayStage: true,
      mayRecordSubmitted: false,
      reasons: ["buyer_step_required_before_submitted", route.buyer_action || "buyer confirmation required"],
      buyerActionWindowMinutes: route.buyer_action_window_minutes ?? null,
    };
  }
  return { decision: "allow", status, mayStage: true, mayRecordSubmitted: true, reasons: [] };
}

// Supply ledger rule: submitted is a receipt, not an intention. Staged,
// pending confirmation and buyer-step-waiting events never count.
export const LEDGER_EVENT_TYPES = [
  "staged",
  "buyer_confirmation_requested",
  "buyer_step_completed",
  "submitted",
  "receipt_verified",
  "blocked",
  "expired",
  "replaced",
];
export function ledgerCountsAsSubmitted(event) {
  return event?.event_type === "receipt_verified" && Boolean(event?.receipt_ref);
}
export function summariseLedger(events = []) {
  const count = (type) => events.filter((e) => e.event_type === type).length;
  return {
    staged: count("staged"),
    awaitingBuyerStep: count("buyer_confirmation_requested"),
    buyerStepsCompleted: count("buyer_step_completed"),
    submittedClaimed: count("submitted"),
    submittedVerified: events.filter(ledgerCountsAsSubmitted).length,
    blocked: count("blocked"),
    expired: count("expired"),
    replaced: count("replaced"),
  };
}

// Submitted Supply Score, 0 to 100, for one category at one moment.
// Deliberately hard to inflate: evidenced guaranteed supply dominates,
// restricted supply earns partial credit only with buyer capacity, stale
// evidence earns nothing, and verified receipts are the only proof term.
export function submittedSupplyScore({ routes = [], category = null, buyerConfirmationCapacity = 0, ledgerEvents = [], targetFloor = 20, now = new Date() } = {}) {
  const gate = evaluateSaleGate({ routes, category, promisedSubmittedFloor: targetFloor, buyerConfirmationCapacity, now });
  const target = Math.max(1, Number(targetFloor || 20));
  const guaranteedPoints = 55 * Math.min(1, gate.guaranteedSupply / target);
  const conditionalPoints = 20 * Math.min(1, gate.conditionalUsable / target);
  const fresh = routes.filter((r) => (!category || r.category === category) && classifyRoute(r, now).status !== "blocked").length;
  const total = routes.filter((r) => !category || r.category === category).length;
  const evidencePoints = total ? 10 * (fresh / total) : 0;
  const channels = new Set(routes.filter((r) => classifyRoute(r, now).status !== "blocked").map((r) => r.channel_type)).size;
  const diversityPoints = Math.min(5, channels * 2.5);
  const verified = summariseLedger(ledgerEvents).submittedVerified;
  const proofPoints = 10 * Math.min(1, verified / target);
  const score = Math.round((guaranteedPoints + conditionalPoints + evidencePoints + diversityPoints + proofPoints) * 10) / 10;
  return {
    score,
    targetFloor: target,
    guaranteedSupply: gate.guaranteedSupply,
    conditionalSupply: gate.conditionalSupply,
    conditionalUsable: gate.conditionalUsable,
    maxHonestGuaranteedFloor: gate.maxHonestGuaranteedFloor,
    breakdown: {
      guaranteedLaunchable: Math.round(guaranteedPoints * 10) / 10,
      restrictedWithBuyerCapacity: Math.round(conditionalPoints * 10) / 10,
      evidenceFreshness: Math.round(evidencePoints * 10) / 10,
      channelDiversity: diversityPoints,
      receiptProof: Math.round(proofPoints * 10) / 10,
    },
    weakestTerm: [
      ["guaranteed_launchable_supply", guaranteedPoints / 55],
      ["restricted_buyer_capacity", conditionalPoints / 20],
      ["evidence_freshness", evidencePoints / 10],
      ["receipt_proof", proofPoints / 10],
    ].sort((a, b) => a[1] - b[1])[0][0],
  };
}

// Agent capability conversion, measured without undervaluing the agent.
// The funnel separates what agents control (discover, match, prepare,
// stage) from what employers and buyers control (permission, buyer step,
// receipt). A low submitted number with high prepared throughput is a
// permission-supply problem, not an agent-capability problem, and the
// bottleneck field says which one it is from the numbers given.
export function agentCapabilityConversion({ discovered = 0, matched = 0, prepared = 0, permitted = 0, staged = 0, buyerStepsCompleted = 0, submittedVerified = 0 } = {}) {
  const rate = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
  const stages = [
    ["discovery_to_match", rate(matched, discovered)],
    ["match_to_prepared", rate(prepared, matched)],
    ["prepared_to_permitted", rate(permitted, prepared)],
    ["permitted_to_staged", rate(staged, permitted)],
    ["staged_to_buyer_step", rate(buyerStepsCompleted, staged)],
    ["buyer_step_to_receipt", rate(submittedVerified, buyerStepsCompleted)],
  ].filter(([, value]) => value !== null);
  const bottleneck = stages.length ? stages.slice().sort((a, b) => a[1] - b[1])[0][0] : null;
  return {
    discovered, matched, prepared, permitted, staged, buyerStepsCompleted, submittedVerified,
    ratesPercent: Object.fromEntries(stages),
    agentControlledThroughput: prepared,
    permittedConversionPercent: rate(permitted, prepared),
    endToEndSubmittedPercent: rate(submittedVerified, discovered),
    bottleneck,
    reading: bottleneck === "prepared_to_permitted"
      ? "Agent throughput is not the constraint. Explicit route conditions and buyer steps are."
      : bottleneck === "staged_to_buyer_step"
        ? "Agents staged the work. Buyer confirmation capacity is the constraint."
        : "Read the stage rates. The lowest stage is the constraint.",
  };
}

export function supplySnapshot({ routes = [], category = null, buyerConfirmationCapacity = 0, now = new Date() } = {}) {
  const gate = evaluateSaleGate({ routes, category, promisedSubmittedFloor: 0, buyerConfirmationCapacity, now });
  return {
    version: 1, capturedAt: now.toISOString(), category,
    guaranteedSupply: gate.guaranteedSupply, conditionalSupply: gate.conditionalSupply, publicDefaultSupply: gate.publicDefaultSupply, submissionSupply: gate.submissionSupply,
    conditionalUsable: gate.conditionalUsable, ordinaryCheckoutSupply: gate.guaranteedSupply,
    restrictedExcludedFromOrdinaryCheckout: gate.conditionalSupply,
    launchableRoutes: gate.launchableRoutes, restrictedRoutes: gate.restrictedRoutes, blockedRoutes: gate.blockedRoutes,
    routes: routes.filter((r) => !category || r.category === category).map((r) => {
      const supply = routeSupply(r, now);
      return { id: r.id, employerName: r.employer_name, status: supply.status, perBuyerCap: Number(r.per_buyer_cap || 1),
        guaranteedPerBuyer: supply.guaranteedPerBuyer, conditionalPerBuyer: supply.conditionalPerBuyer, submissionPerBuyer: supply.submissionPerBuyer, publicDefault: supply.publicDefault, evidenced: supply.evidenced, accessScenario: supply.accessScenario,
        buyerAction: r.buyer_action || null, buyerActionWindowMinutes: r.buyer_action_window_minutes ?? null,
        evidenceUrl: r.evidence_url || null, evidenceExpiresAt: r.evidence_expires_at || null, blockReasons: supply.reasons };
    }),
    rule: "Snapshot freezes supply truth at purchase. Public no-login routes submit by default through the browser cursor; only evidenced launchable supply feeds a guaranteed floor. Restricted supply is conditional buyer-step supply, never ordinary-checkout submitted supply.",
  };
}
export function categoryReleaseGate(snapshots = [], now = new Date()) {
  const rows = snapshots.filter((x) => x && x.capturedAt).sort((a,b)=>Date.parse(a.capturedAt)-Date.parse(b.capturedAt));
  const spanDays = rows.length > 1 ? (Date.parse(rows.at(-1).capturedAt) - Date.parse(rows[0].capturedAt)) / 86400000 : 0;
  const fresh = rows.length && Date.parse(rows.at(-1).capturedAt) > now.getTime() - 14 * 86400000;
  return { generalSaleAllowed: rows.length >= 3 && spanDays >= 7 && fresh && rows.at(-1).guaranteedSupply > 0,
    snapshots: rows.length, spanDays: Math.round(spanDays * 10) / 10, requiredSnapshots: 3, requiredSpanDays: 7,
    reason: rows.length < 3 ? "needs_3_independent_supply_snapshots" : spanDays < 7 ? "snapshots_span_under_7_days" : !fresh ? "latest_snapshot_stale" : rows.at(-1).guaranteedSupply <= 0 ? "no_launchable_guaranteed_supply" : "release_evidence_present" };
}
// Supply creation, not supply hoping. The magic is one buyer relief
// session plus employer permission created ahead of demand.
export function supplyCreationPlan() {
  return {
    principle: "Public no-login routes move by default through the browser cursor. Stage explicit conditional routes at agent volume, compress buyer action into one relief session, count only receipts.",
    lanes: [
      { id: "employer_permission_passport", owner: "Partnerships", action: "One-page employer consent: agent may submit buyer-authorised applications, rate cap, data fields, retention, revocation contact, receipt format. Signed or published consent becomes a launchable route.", proof: "Permission record plus test receipt" },
      { id: "ats_partner_keys", owner: "Product", action: "Ask Greenhouse, Lever, Ashby and Workable employers for candidate-side API keys or partner submission access, starting with employers already inviting agents.", proof: "Employer-issued key scope and sandbox receipt" },
      { id: "buyer_relief_session", owner: "Delivery", action: "Stage Dev Global Easy Apply up to 10, then one buyer Send. Queue Upwork and Contra confirmations into one timed session with exact drafts, costs and receipts.", proof: "Buyer minutes, confirmations completed, receipts per item" },
      { id: "demand_led_route_acquisition", owner: "Research", action: "Cluster paid briefs by role and country, gather public no-login routes matching live demand first; recruit explicit permission only where a route itself requires it.", proof: "Routes added per demand cluster, matched supply snapshot" },
      { id: "receipt_oracle", owner: "QA", action: "Every route needs a receipt shape before sale: destination id, timestamp, buyer, role and status. No receipt shape, no submitted count.", proof: "Ledger receipt_verified rows only" },
      { id: "permission_expiry_ops", owner: "Operations", action: "Reverify evidence every 14 days for guaranteed supply; expired evidence leaves the sale floor but never parks a public no-login submission. Snapshot each category three times over at least 7 days before general sale.", proof: "Append-only supply snapshots" },
    ],
  };
}

// Desk data contract: everything Desk needs to render supply truth
// without inventing volume. No pricing fields, no buyer copy.
export function deskSupplyContract({ routes = [], ledgerEvents = [], buyerConfirmationCapacity = 0, now = new Date() } = {}) {
  const categories = [...new Set(routes.map((r) => r.category))];
  return {
    contract: "dropimus.permission_registry.desk.v1",
    generatedAt: now.toISOString(),
    rule: "public no-login permitted by default through the browser cursor; explicit prohibition, CAPTCHA, legal, signing, spend and restricted steps stop; guaranteed sale supply needs evidence; submitted = receipt verified",
    totals: {
      routes: routes.length,
      launchable: routes.filter((r) => classifyRoute(r, now).status === "launchable").length,
      restricted: routes.filter((r) => classifyRoute(r, now).status === "restricted").length,
      blocked: routes.filter((r) => classifyRoute(r, now).status === "blocked").length,
    },
    ledger: summariseLedger(ledgerEvents),
    supplyCreationPlan: supplyCreationPlan(),
    categories: categories.map((category) => ({
      category,
      saleGateAtFloor20: evaluateSaleGate({ routes, category, promisedSubmittedFloor: 20, buyerConfirmationCapacity, now }),
      supplyScore: submittedSupplyScore({ routes, category, buyerConfirmationCapacity, ledgerEvents, now }),
    })),
    routes: routes.map((route) => {
      const supply = routeSupply(route, now);
      return {
        id: route.id,
        category: route.category,
        employerName: route.employer_name,
        roleTitle: route.role_title,
        roleScope: route.role_scope,
        channelType: route.channel_type,
        endpointUrl: route.endpoint_url,
        evidenceUrl: route.evidence_url,
        status: supply.status,
        storedStatus: route.status,
        termsStatus: route.terms_status,
        accessScenario: supply.accessScenario,
        publicDefault: supply.publicDefault,
        evidenced: supply.evidenced,
        submissionPerBuyer: supply.submissionPerBuyer,
        permissionBasis: route.permission_basis,
        employerPermissionRef: route.employer_permission_ref,
        evidenceCapturedAt: route.evidence_captured_at,
        evidenceExpiresAt: route.evidence_expires_at,
        lastVerifiedAt: route.last_verified_at,
        buyerAction: route.buyer_action,
        buyerActionWindowMinutes: route.buyer_action_window_minutes ?? null,
        perBuyerCap: Number(route.per_buyer_cap || 1),
        perBuyerWindowDays: route.per_buyer_window_days ?? null,
        constraints: parseJson(route.constraints_json ?? route.constraints, []),
        dataFields: parseJson(route.data_fields_json ?? route.data_fields, []),
        retentionNote: route.retention_note || null,
        guaranteedPerBuyer: supply.guaranteedPerBuyer,
        conditionalPerBuyer: supply.conditionalPerBuyer,
        blockReasons: supply.reasons,
      };
    }),
  };
}

const jsonResponse = (data, status, cors) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...(cors || {}) } });

export async function listPermissionRoutes(env) {
  if (!env?.DB) return SEED_ROUTES;
  return cachedRead(env, "permission-routes", 60000, async () => {
    try {
      const rows = await env.DB.prepare("SELECT * FROM permission_routes ORDER BY category, employer_name, id").all();
      return rows.results?.length ? rows.results : SEED_ROUTES;
    } catch { return SEED_ROUTES; }
  });
}

export async function listSupplyLedger(env, limit = 200) {
  if (!env?.DB) return [];
  try {
    const rows = await env.DB.prepare("SELECT * FROM supply_ledger ORDER BY occurred_at DESC LIMIT ?").bind(Math.min(500, Math.max(1, limit))).all();
    return rows.results || [];
  } catch {
    return [];
  }
}

// Admin-only API. Desk renders the contract; checkout and submission
// callers use the gate endpoints and must honour a deny.
export async function handlePermissionRegistry(request, env, url, cors, isAdmin) {
  if (!isAdmin) return jsonResponse({ ok: false, error: "Unauthorized" }, 401, cors);
  const routes = await listPermissionRoutes(env);
  const ledger = await listSupplyLedger(env);
  if (request.method === "GET" && url.pathname === "/api/desk/permission-registry") {
    return jsonResponse({ ok: true, ...deskSupplyContract({ routes, ledgerEvents: ledger }) }, 200, cors);
  }
  if (request.method === "POST" && ["/api/desk/permission-registry/gate/sale", "/api/desk/permission-registry/gate/submission", "/api/desk/permission-registry/ledger"].includes(url.pathname)) {
    let body = {};
    try {
      const text = await request.text();
      if (text.length > 65536) return jsonResponse({ ok: false, error: "Request body too large" }, 413, cors);
      body = JSON.parse(text || "{}");
    } catch { return jsonResponse({ ok: false, error: "JSON body required" }, 400, cors); }
    if (url.pathname.endsWith("/gate/sale")) {
      const gate = evaluateSaleGate({
        routes,
        category: body.category || null,
        promisedSubmittedFloor: body.promisedSubmittedFloor,
        buyerConfirmationCapacity: body.buyerConfirmationCapacity,
      });
      return jsonResponse({ ok: gate.decision === "allow", gate }, gate.decision === "allow" ? 200 : 409, cors);
    }
    if (url.pathname.endsWith("/gate/submission")) {
      const route = routes.find((r) => r.id === body.routeId) || null;
      const gate = evaluateSubmissionGate({
        route,
        buyerAuthorization: body.buyerAuthorization || null,
        buyerStepCompleted: body.buyerStepCompleted === true,
        priorSubmissionsInWindow: body.priorSubmissionsInWindow || 0,
      });
      return jsonResponse({ ok: gate.decision !== "deny", gate }, gate.decision === "deny" ? 409 : 200, cors);
    }
    // Ledger append: receipt_verified without a receipt reference is
    // refused here and by the table check, so submitted cannot inflate.
    const eventType = String(body.eventType || "");
    if (!LEDGER_EVENT_TYPES.includes(eventType)) return jsonResponse({ ok: false, error: "Unknown ledger event type" }, 400, cors);
    if (eventType === "receipt_verified" && !body.receiptRef) return jsonResponse({ ok: false, error: "receipt_verified requires receiptRef" }, 400, cors);
    if (!routes.some((r) => r.id === body.routeId)) return jsonResponse({ ok: false, error: "Unknown routeId" }, 400, cors);
    if (!env?.DB) return jsonResponse({ ok: false, error: "Database not configured" }, 503, cors);
    const id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO supply_ledger
      (id, route_id, order_id, buyer_account_id, event_type, counted_as_submitted, receipt_ref, idempotency_key, metadata_json, occurred_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, body.routeId, body.orderId || null, body.buyerAccountId || null, eventType,
        ledgerCountsAsSubmitted({ event_type: eventType, receipt_ref: body.receiptRef }) ? 1 : 0,
        body.receiptRef || null, body.idempotencyKey || id,
        JSON.stringify(body.metadata || {}), new Date().toISOString()).run();
    return jsonResponse({ ok: true, id, countedAsSubmitted: eventType === "receipt_verified" }, 201, cors);
  }
  return jsonResponse({ ok: false, error: "Permission registry route not found" }, 404, cors);
}
