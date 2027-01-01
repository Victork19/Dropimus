// Dropimus work-pack truth, controlled sprint validation 30 Dec 2026.
// Flagship Job and Client each sell one ₦5,000, 3-day sprint, max 4 active.
// Victor removed the ₦5,000 Scholarship Preparation Sprint on 1 Jan 2027
// to protect the bundle. Scholarship Pursuit sells database only and its
// Full Access + Preparation Workflows
// execution scope (Victor, 30 Dec 2026): part of the execution, never a
// separate product. Feasibility gates its purchase at /scholarships.
// sprints. Floors bind only work agents control (research, screening,
// preparation, monitoring). Submitted is a distinct cap with floor 0:
// public-default supply, explicit conditions and receipts decide it, never a false floor.
// Every other scope below is a ladder hypothesis, retained for existing
// order snapshots and history, not sold until sprint validation passes.
// Existing orders keep their stored price and scope snapshot unchanged.
import { SCHOLARSHIP_COUNT, SCHOLARSHIP_SNAPSHOT } from "./scholarship-data.js";
import { FLAGSHIP_UMBRELLA, FLAGSHIP_OFFERS, FLAGSHIP_COHORT, NON_FLAGSHIP_GRANT, CLIENT_INTAKE_GATE_VERSION, clientIntakeIssues, isFlagshipSlug } from "./flagship.js";
export { FLAGSHIP_UMBRELLA, FLAGSHIP_OFFERS, FLAGSHIP_COHORT, NON_FLAGSHIP_GRANT, CLIENT_INTAKE_GATE_VERSION };
// Scholarship counts have one generated source: the shipped dataset
// module for the route count, and scholarshipDataMetrics in
// worker/scholarships.js for verified, strict-core and deadline
// counts generated from the decoded records. No count is frozen as a
// literal in pricing, because a passing deadline made frozen strict
// counts disagree with the live offer payload (31 Dec 2026 audit).
export const SCHOLARSHIP_SHIPPED_ROUTES = SCHOLARSHIP_COUNT;
export const ACCESS_MODES = {
  public_form: { id: "public_form", label: "Public form", detail: "No customer login is needed. Public no-login work is permitted by default under your standing authorisation and agents submit through the browser. Only explicit prohibition, CAPTCHA or a restricted step pauses that item." },
  customer_account: { id: "customer_account", label: "Public routes agent-submitted, account routes yours", detail: "Two lanes: public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP." },
  organisation_authorised: { id: "organisation_authorised", label: "Public routes agent-submitted, declarations authorised", detail: "Two lanes: public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents." },
};
export const LOW_SUPPLY_POLICY = "The agent works through the full sprint and your dashboard shows the actual work and proof. Submissions happen only on permitted routes covered by buyer authorisation and count only with a receipt. Public no-login routes are permitted by default; restricted routes stage until the buyer step. Prepared, buyer-submitted and outreach sent are counted separately, never blended into submitted.";
export const SPRINT_PRICE_NGN = 5000;
export const SPRINT_DAYS = 3;
export const SALE_MODE = "open_capacity_controlled";
export const CONTRACT_VERSION = "open-sprint-v1";
export const CONTRACT_STAGES = [
  { id: "researched", label: "Researched", definition: "Found and recorded with source and date." },
  { id: "screened", label: "Screened or qualified", definition: "Assessed against the brief, eligibility and exclusions." },
  { id: "prepared", label: "Prepared", definition: "Materials drafted and checked. Prepared is not submitted." },
  { id: "submitted", label: "Submitted", definition: "Sent only where permitted and counted only with a receipt." },
  { id: "completed", label: "Completed", definition: "Window work finished and evidence recorded in Dropimus." },
];
export const ZERO_SUBMITTED_ACKNOWLEDGEMENT = "I understand submissions happen only on permitted, authorised routes and count only with receipts. Restricted routes are not sold through ordinary checkout. The agent works through the full sprint and my dashboard shows the actual work and proof.";
export const SPRINT_CAPACITY = { maxActiveSprints: 4, maxWorkloadWeight: 4, admission: "four_agent_direct_payment", note: "Four agents carry substantial work: at most 4 active executions and workload weight 4. Buy, pay, dashboard access by email. No request or place confirmation before payment." };
export const WORKLOAD_WEIGHTS = { "job-application-operator": 1, "scholarship-operator": 0.8, "grant-hunter-operator": 0.8, "client-acquisition-operator": 1, "airdrop-hunting-operator": 0.6 };
export function sprintAdmission(activeSprints, activeWorkloadWeight = null, requestedSlug = null) {
  const active = Math.max(0, Math.floor(Number(activeSprints) || 0));
  const currentWeight = activeWorkloadWeight == null ? active : Math.max(0, Number(activeWorkloadWeight) || 0);
  const requestedWeight = requestedSlug ? (WORKLOAD_WEIGHTS[requestedSlug] || 1) : 0;
  const admitted = active < SPRINT_CAPACITY.maxActiveSprints && currentWeight + requestedWeight <= SPRINT_CAPACITY.maxWorkloadWeight + 1e-9;
  return admitted
    ? { admitted: true, activeSprints: active, activeWorkloadWeight: currentWeight, requestedWorkloadWeight: requestedWeight, maxActiveSprints: SPRINT_CAPACITY.maxActiveSprints, maxWorkloadWeight: SPRINT_CAPACITY.maxWorkloadWeight, waitlist: false, saleMode: SALE_MODE }
    : { admitted: false, activeSprints: active, activeWorkloadWeight: currentWeight, requestedWorkloadWeight: requestedWeight, maxActiveSprints: SPRINT_CAPACITY.maxActiveSprints, maxWorkloadWeight: SPRINT_CAPACITY.maxWorkloadWeight, waitlist: true, saleMode: SALE_MODE, reason: "All four agent places are busy right now. Payment opens again when a place frees; no payment is taken while full." };
}
// Refund allocation: each positive floor stage owns a frozen share of
// price. Refund is the weighted sum of stage shortfalls. Submitted has
// floor 0 and no refund allocation. Zero controllable work is full refund.
export const REFUND_STAGE_WEIGHTS = { researched: 0.25, screened: 0.25, qualified: 0.25, eligibilityChecked: 0.25, prepared: 0.5, monitoringBatches: 0.25 };
export function sprintRefund({ priceNgn = SPRINT_PRICE_NGN, priceMinor = null, floors = {}, delivered = {}, stageWeights = REFUND_STAGE_WEIGHTS } = {}) {
  const price = Math.max(0, Number(priceNgn) || 0);
  const stages = Object.entries(floors || {}).filter(([, floor]) => Number(floor) > 0);
  const rawWeightTotal = stages.reduce((sum, [stage]) => sum + Math.max(0, Number(stageWeights?.[stage]) || 0), 0) || stages.length;
  const missed = []; let fraction = 0;
  for (const [stage, floorRaw] of stages) {
    const floor = Math.max(0, Number(floorRaw) || 0);
    const got = Math.max(0, Number(delivered?.[stage]) || 0);
    const weight = (Math.max(0, Number(stageWeights?.[stage]) || (rawWeightTotal === stages.length ? 1 : 0))) / rawWeightTotal;
    if (got < floor) { const shortfall = (floor - got) / floor; missed.push({ stage, floor, delivered: got, shortfall, refundWeight: weight, refundFraction: weight * shortfall }); fraction += weight * shortfall; }
  }
  fraction = Math.min(1, fraction);
  return { priceNgn: price, refundNgn: Math.round(price * fraction), refundMinor: priceMinor == null ? Math.round(price * 100 * fraction) : Math.round(Math.max(0, Number(priceMinor) || 0) * fraction), refundFraction: fraction, missed,
    formula: "refund = price x sum(stage refund weight x (floor - delivered) / floor); submitted floor is 0 with no allocation" };
}
export function sprintEconomics({ priceMinor = 500000, currency = "NGN", tokenCostMinor = null, supportMinutes = null, supportRateMinorPerMinute = null, paymentFeeMinor = null, operatorShareMinor = 0, acquisitionMinor = 0, refundMinor = 0 } = {}) {
  const known = tokenCostMinor != null && supportMinutes != null && supportRateMinorPerMinute != null && paymentFeeMinor != null;
  const costs = known ? Number(tokenCostMinor) + Number(supportMinutes) * Number(supportRateMinorPerMinute) + Number(paymentFeeMinor) + Number(operatorShareMinor || 0) + Number(acquisitionMinor || 0) + Number(refundMinor || 0) : null;
  const contributionMinor = known ? Number(priceMinor) - costs : null;
  const stressedContributionMinor = known ? Number(priceMinor) - costs * 1.2 : null;
  return { currency, priceMinor: Number(priceMinor), measured: known, tokenCostMinor, supportMinutes, supportRateMinorPerMinute, paymentFeeMinor, operatorShareMinor, acquisitionMinor, refundMinor, contributionMinor, stressedContributionMinor,
    decision: !known ? "unmeasured_no_general_sale" : stressedContributionMinor > 0 ? "positive_under_20_percent_cost_stress" : "suspend_category_negative_margin" };
}
export const REFUND_POLICY = "If controllable work falls short of the frozen scope, the shortfall refunds by frozen stage weights in the currency charged. Submission counts depend on permitted routes and authorisation, so refunds are assessed on controllable work. No controllable work delivered means a full refund.";
// Scholarship bundle contract, single source for pricing, terms and
// checkout snapshot (value audit P0, 30 Dec 2026). No-account supply is
// not proven at qualifying scale (only a small strict-core minority
// states no account), so the sold unit is a preparation
// workflow: prepared floor 10, submitted floor 0, submission only where
// permitted with a receipt. Refund weights sum to 1: prepared owns 80%.
export const SCHOLARSHIP_BUNDLE_CONTRACT = Object.freeze({
  workflowName: "preparation workflows",
  floors: Object.freeze({ researched: 10, screened: 10, prepared: 10, submitted: 0 }),
  caps: Object.freeze({ researched: 10, screened: 10, prepared: 10, submitted: 10 }),
  refundStageWeights: Object.freeze({ researched: 0.1, screened: 0.1, prepared: 0.8 }),
  refundPolicy: "Bundle refund = price paid (₦14,900 in Nigeria, USD 12.00 elsewhere) x (0.1 x researched shortfall/10 + 0.1 x screened shortfall/10 + 0.8 x prepared shortfall/10). Prepared floor is 10 preparation workflows. Submitted floor is 0 with no refund allocation; submission happens only where permitted and counts only with a receipt.",
  applicationsTerm: "10 qualifying preparation workflows over 14 days from complete intake and documents: guaranteed minimum 10 researched, 10 screened and 10 prepared. Permitted submissions with receipts. Public no-login applications are submitted with proof where permitted; sign-in applications are prepared for you to submit yourself. Prepared is not submitted, and customer-submitted is never labelled agent proof.",
  dataClaim: `${SCHOLARSHIP_COUNT.toLocaleString("en-NG")} non-closed scholarship routes checked ${SCHOLARSHIP_SNAPSHOT}, closed-flagged routes excluded. Every route is labelled by funding tier and verification; verified, strict-core and deadline counts are generated from the shipped dataset in the live offer API and restated there, never frozen in pricing. Conditional, partial and signalled rows are never labelled strict.`,
  snapshotMetrics: null,
});
export const LADDER_HYPOTHESES = [
  { id: "ladder-standard-7d", name: "Standard Execution, 7 days", ngn: 7500, days: 7, purchasable: false, validationState: "hypothesis_not_sold", gate: "Sell only after sprint floors, refund rate and support minutes are measured on paid sprints." },
  { id: "ladder-intensive-14d", name: "Intensive Execution, 14 days", ngn: 15000, days: 14, purchasable: false, validationState: "hypothesis_not_sold", gate: "Sell only after sprint validation and measured preparation quality at volume." },
  { id: "ladder-managed-30d", name: "Managed Month, 30 days", ngn: 25000, days: 30, purchasable: false, validationState: "hypothesis_not_sold", gate: "Sell only after repeat sprint buyers prove follow-through demand." },
];
export const START_MODELS = {
  inventory_match: { id: "inventory_match", buyerDataBeforeHunting: false, label: "Starts from ready inventory", detail: "Agents match your CV or brief to prebuilt public inventory and start immediately. Specific documents are requested only when a matched item needs them." },
  client_data_first: { id: "client_data_first", buyerDataBeforeHunting: true, label: "Your offer data starts the hunt", detail: "Client Acquisition is the only execution that needs your data before hunting begins: service offer, ideal client, target market, proof and pricing. No prospect hunting starts until that pack is complete." },
};
export function startModelFor(slug) { return slug === "client-acquisition-operator" ? START_MODELS.client_data_first : START_MODELS.inventory_match; }
export const CLOCK_POLICY = "The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy.";
export const CATALOG_STRATEGY = {
  "job-application-operator": {
    category: "Career applications", name: "Job Search Sprint", flagship: true, flagshipName: "Job Search Sprint", buyer: FLAGSHIP_OFFERS["job-application-operator"].buyer, promise: FLAGSHIP_OFFERS["job-application-operator"].promise, neverPromise: FLAGSHIP_OFFERS["job-application-operator"].neverPromise, proof: FLAGSHIP_OFFERS["job-application-operator"].proof, defaultScopeId: "job-sprint-3d",
    positioning: FLAGSHIP_OFFERS["job-application-operator"].promise, startModel: "inventory_match",
    scopes: [
      { id: "job-sprint-3d", name: "Job Search Sprint", flagship: true, cohortScope: true, kind: "sprint", pilot: true, purchasable: true, renewable: true, days: 3, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 60, screened: 25, prepared: 10, submitted: 20 }, floors: { researched: 10, screened: 5, prepared: 2, submitted: 0 }, deliverable: "3 days of focused job-search execution: roles researched, screened for fit, tailored and prepared through the sprint, with permitted public submissions and receipts where available. The agent keeps working through the window and your dashboard shows the actual work and proof. Permitted public submissions are shown with receipts.", accessMode: "customer_account" },
      { id: "job-search-shortlist", name: "Job Search Shortlist", validationState: "hypothesis_not_sold", kind: "discovery", purchasable: false, days: 7, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 30, screened: 10, recommended: 5 }, deliverable: "Up to 30 roles researched, 10 screened and 5 recommended with fit notes and application links.", accessMode: "customer_account" },
      { id: "job-application-preparation", name: "Application Preparation", validationState: "hypothesis_not_sold", kind: "preparation", upsell: true, purchasable: false, days: 7, ngn: 12500, usd: 10, priceLabel: "₦12,500", caps: { prepared: 3 }, deliverable: "Up to 3 selected applications with tailored CV content, cover letters and draft answers. Prepared is not submitted.", accessMode: "customer_account" },
    ],
    capText: "Job Search Sprint, ₦5,000, 3 days: roles researched, screened, tailored and prepared through the sprint. Actual work and proof in your dashboard. Permitted submissions shown with receipts. Open while capacity lasts.",
    inputPack: ["target_role", "target_location", "experience_context"],
    legacyWindows: [
      { days: 7, ngn: 5000, usd: 4, caps: { researched: 100, screened: 60, prepared: 20 } },
      { days: 14, ngn: 9000, usd: 7.2, caps: { researched: 200, screened: 120, prepared: 40 } },
      { days: 30, ngn: 15000, usd: 12, caps: { researched: 400, screened: 240, prepared: 80 } },
    ],
  },
  "scholarship-operator": {
    category: "Personal education funding", name: "Scholarship Pursuit", flagship: false, cohortState: "non_flagship_bundle_and_database", existingOrders: "existing paid Scholarship Preparation Sprint orders keep fulfilment and refund rights; renewals and new sprint purchases are closed", buyer: "Student or applicant with a realistic funding target but limited time or research capacity.", promise: "Database only for labelled routes, or Full Access + Preparation Workflows for database access plus 10 qualifying preparation workflows over 14 days.", neverPromise: ["Admission", "Funding", "Visa approval", "Guaranteed submission"], proof: ["Eligibility basis", "Deadline", "Required documents", "Screening result", "Prepared materials", "Submission status"], databaseRole: "lead_product_or_add_on", defaultScopeId: "scholarship-full-access-applications",
    positioning: "Scholarship Pursuit is not a flagship sprint. Choose database only, or Full Access + Preparation Workflows for 90 days database access plus 10 qualifying preparation workflows over 14 days. Permitted submissions are shown with receipts and awards are never promised.", startModel: "inventory_match",
    scopes: [
      { id: "scholarship-sprint-3d", name: "Scholarship Preparation Sprint", flagship: false, cohortScope: false, cohortState: "removed_legacy_existing_orders_only", validationState: "removed_existing_orders_only", kind: "sprint", pilot: true, purchasable: false, renewable: false, days: 3, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 30, screened: 12, prepared: 10, submitted: 10 }, floors: { researched: 10, screened: 10, prepared: 10, submitted: 0 }, deliverable: "3 days: identify and prepare 10 qualifying scholarship workflows from your profile and documents. Guaranteed minimum 10 researched, 10 eligibility-screened and 10 prepared, each with eligibility basis, deadline, required documents, screening result, prepared materials and submission status. Agents work toward caps of 30 researched and 12 screened; prepared cap 10. Permitted public submissions with receipts. Admission, funding, visa approval and guaranteed submission are never promised.", accessMode: "customer_account" },
      { id: "scholarship-full-access-applications", name: "Scholarship Pursuit: Full Access + Preparation Workflows", kind: "execution_bundle", purchasable: true, renewable: false, days: 14, accessDays: 90, recordCount: SCHOLARSHIP_COUNT, shippedRecordCount: SCHOLARSHIP_COUNT, dataSnapshot: SCHOLARSHIP_SNAPSHOT, dataMetrics: null, capacity: 10, partnerRateBps: 4000, purchasePath: "/scholarships", ngn: 14900, usd: 12, priceLabel: "₦14,900", caps: { ...SCHOLARSHIP_BUNDLE_CONTRACT.caps }, floors: { ...SCHOLARSHIP_BUNDLE_CONTRACT.floors }, refundStageWeights: { ...SCHOLARSHIP_BUNDLE_CONTRACT.refundStageWeights }, refundPolicy: SCHOLARSHIP_BUNDLE_CONTRACT.refundPolicy, deliverable: `Inside your Scholarship Pursuit execution: 90 days access to the scholarship database (${SCHOLARSHIP_BUNDLE_CONTRACT.dataClaim}) with search, filters and saved routes, plus ${SCHOLARSHIP_BUNDLE_CONTRACT.applicationsTerm} Direct payment opens the dashboard and brief. If fewer than 10 qualifying workflows remain after the complete brief, Dropimus must reduce scope only with buyer agreement or refund the undelivered preparation share by the frozen formula. Awards are not guaranteed.`, accessMode: "customer_account" },
      { id: "scholarship-discovery", name: "Scholarship Discovery", validationState: "hypothesis_not_sold", kind: "discovery", purchasable: false, days: 7, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 15, screened: 5, prioritised: 3 }, deliverable: "Up to 15 opportunities researched, 5 eligibility-screened and 3 prioritised with deadlines, requirements and links.", accessMode: "customer_account" },
      { id: "scholarship-application-preparation", name: "Scholarship Application Preparation", validationState: "hypothesis_not_sold", kind: "preparation", upsell: true, purchasable: false, days: 7, ngn: 15000, usd: 12, priceLabel: "From ₦15,000", priceType: "from", caps: { prepared: 1 }, deliverable: "One application prepared with requirements checklist, document review and tailored responses in your voice.", accessMode: "customer_account" },
      { id: "scholarship-multiple-applications", name: "Multiple Applications", validationState: "hypothesis_not_sold", kind: "preparation", upsell: true, purchasable: false, days: 14, ngn: 25000, usd: 20, priceLabel: "From ₦25,000", priceType: "from", caps: { prepared: 3 }, deliverable: "Two or three applications prepared, subject to essay and document complexity confirmed before work starts.", accessMode: "customer_account" },
    ],
    capText: `Scholarship Pursuit is not a flagship sprint. Database only ₦4,900 is the lead product. Full Access + Preparation Workflows ₦14,900 adds 90 days database access and 10 qualifying preparation workflows over a 14-day window with ${SCHOLARSHIP_COUNT.toLocaleString("en-NG")} non-closed routes. Permitted submissions are shown with receipts. Direct payment first, brief in dashboard, refund protection if fewer than 10 qualify after complete brief, one shared capacity pool.`,
    inputPack: ["study_level", "intended_field", "destination_countries", "current_qualification", "citizenship", "english_test_status", "documents_ready_status", "constraints_or_none"],
    legacyWindows: [
      { days: 7, ngn: 7500, usd: 6, caps: { researched: 15, screened: 5, prepared: 3 } },
      { days: 14, ngn: 13500, usd: 10.8, caps: { researched: 30, screened: 10, prepared: 6 } },
      { days: 30, ngn: 22500, usd: 18, caps: { researched: 60, screened: 20, prepared: 12 } },
    ],
  },
  "grant-hunter-operator": {
    category: "Project and business funding", name: "Funding & Grant Pursuit", flagship: false, cohortState: NON_FLAGSHIP_GRANT.newPurchases, existingOrders: NON_FLAGSHIP_GRANT.existingOrders, defaultScopeId: "grant-sprint-3d",
    positioning: "Existing Grant orders keep fulfilment and refund rights; new Grant purchases and renewals are paused.", startModel: "inventory_match",
    scopes: [
      { id: "grant-sprint-3d", name: "3-Day Funding Sprint", flagship: false, cohortState: "paused_during_flagship_cohort", kind: "sprint", pilot: true, purchasable: false, renewable: false, days: 3, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 20, screened: 8, prepared: 2, submitted: 2 }, floors: { researched: 5, screened: 2, prepared: 1, submitted: 0 }, deliverable: "3 days: guaranteed minimum 5 funding opportunities researched, 2 eligibility-screened and 1 application draft pack prepared. Agents work toward caps of 20, 8 and 2. Permitted public submissions with receipts.", accessMode: "organisation_authorised" },
      { id: "grant-discovery", name: "Grant Discovery Report", validationState: "hypothesis_not_sold", kind: "discovery", purchasable: false, days: 7, ngn: 15000, usd: 12, priceLabel: "₦15,000", caps: { researched: 10, screened: 3 }, deliverable: "Up to 10 opportunities researched and 3 eligibility-screened with deadlines and funding requirements.", accessMode: "organisation_authorised" },
      { id: "grant-application-preparation", name: "Grant Application Preparation", validationState: "hypothesis_not_sold", kind: "preparation", upsell: true, purchasable: false, quoteOnly: true, days: 14, ngn: 30000, usd: 24, priceLabel: "₦30,000 to ₦50,000", priceType: "range", caps: { prepared: 1 }, deliverable: "One straightforward application including narrative, required responses and basic budget preparation. Exact quote after complexity review.", accessMode: "organisation_authorised" },
      { id: "complex-grant-proposal", name: "Complex Grant Proposal", validationState: "hypothesis_not_sold", kind: "custom", purchasable: false, quoteOnly: true, days: 30, ngn: 0, usd: 0, priceLabel: "Custom quote", priceType: "custom", caps: { prepared: 1 }, deliverable: "Detailed proposal, financial model, supporting documentation and funder-specific requirements by custom quote.", accessMode: "organisation_authorised" },
    ],
    capText: "Funding & Grant Pursuit is paused for new purchases during the controlled flagship cohort. Existing paid Grant orders keep floors 5 researched, 2 screened, 1 prepared, fulfilment and refund rights.",
    inputPack: ["applicant_type", "funding_purpose", "sector", "operating_country"],
    legacyWindows: [
      { days: 7, ngn: 10000, usd: 8, caps: { researched: 10, screened: 3, prepared: 2 } },
      { days: 14, ngn: 18000, usd: 14.4, caps: { researched: 20, screened: 6, prepared: 4 } },
      { days: 30, ngn: 30000, usd: 24, caps: { researched: 40, screened: 12, prepared: 8 } },
    ],
  },
  "client-acquisition-operator": {
    category: "Client pipeline", name: "Client Acquisition Sprint", flagship: true, flagshipName: "Client Acquisition Sprint", buyer: FLAGSHIP_OFFERS["client-acquisition-operator"].buyer, promise: FLAGSHIP_OFFERS["client-acquisition-operator"].promise, neverPromise: FLAGSHIP_OFFERS["client-acquisition-operator"].neverPromise, proof: FLAGSHIP_OFFERS["client-acquisition-operator"].proof, intakeGate: "strongest", defaultScopeId: "client-sprint-3d",
    positioning: FLAGSHIP_OFFERS["client-acquisition-operator"].promise, startModel: "client_data_first",
    scopes: [
      { id: "client-sprint-3d", name: "Client Acquisition Sprint", flagship: true, cohortScope: true, kind: "sprint", pilot: true, purchasable: true, renewable: true, days: 3, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 60, qualified: 25, prepared: 20, submitted: 20 }, floors: { researched: 15, qualified: 8, prepared: 5, submitted: 0 }, deliverable: "3 days of focused client-acquisition execution: prospects researched, qualified and personalised outreach prepared through the sprint, with documented outreach where permitted. The agent keeps working through the window and your dashboard shows the actual work and proof. Documented outreach happens only through an authorised channel with delivery records and never counts as applications submitted.", accessMode: "organisation_authorised" },
      { id: "client-prospect-discovery", name: "Client Prospect Discovery", validationState: "hypothesis_not_sold", kind: "discovery", purchasable: false, days: 7, ngn: 7500, usd: 6, priceLabel: "₦7,500", caps: { researched: 25, qualified: 10 }, deliverable: "25 prospects researched and up to 10 qualified against your criteria, with fit notes and exclusions applied.", accessMode: "public_form" },
      { id: "client-outreach-preparation", name: "Outreach Preparation", validationState: "hypothesis_not_sold", kind: "preparation", upsell: true, purchasable: false, days: 7, ngn: 12500, usd: 10, priceLabel: "₦12,500", caps: { qualified: 10, initialOutreach: 10, followups: 10 }, deliverable: "10 qualified prospects, personalised initial messages and one follow-up draft per prospect. Drafts are not sends.", accessMode: "organisation_authorised" },
      { id: "client-managed-outreach-14", name: "Managed Outreach, 14 days", validationState: "hypothesis_not_sold", kind: "managed", upsell: true, purchasable: false, renewable: true, days: 14, ngn: 20000, usd: 16, priceLabel: "From ₦20,000", priceType: "from", caps: { initialOutreach: 20, followups: 20 }, deliverable: "Approved messages sent through an authorised channel over 14 days, with delivery and response tracking.", accessMode: "organisation_authorised" },
      { id: "client-managed-outreach-30", name: "Managed Outreach, 30 days", validationState: "hypothesis_not_sold", kind: "managed", upsell: true, purchasable: false, renewable: true, days: 30, ngn: 30000, usd: 24, priceLabel: "From ₦30,000", priceType: "from", caps: { initialOutreach: 40, followups: 40 }, deliverable: "Approved messages sent through an authorised channel over 30 days, with delivery and response tracking.", accessMode: "organisation_authorised" },
    ],
    capText: "Client Acquisition Sprint, ₦5,000, 3 days: prospects researched, qualified and personalised outreach prepared through the sprint. Actual work and proof in your dashboard. Documented outreach where permitted. Open while capacity lasts.",
    inputPack: ["service_offered", "ideal_client", "target_market", "proof_or_assets", "offer_pricing", "channel", "exclusions"],
    legacyWindows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { researched: 25, reviewed: 10, initialOutreach: 10, followups: 10 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { researched: 50, reviewed: 20, initialOutreach: 20, followups: 20 } },
      { days: 30, ngn: 20000, usd: 16, caps: { researched: 100, reviewed: 40, initialOutreach: 40, followups: 40 } },
    ],
  },
  "airdrop-hunting-operator": {
    category: "Eligible programmes and rewards", name: "Airdrop Eligibility & Monitoring", defaultScopeId: "airdrop-sprint-3d",
    positioning: "Matched from ready programme inventory to your brief. Monitoring starts immediately.", startModel: "inventory_match",
    scopes: [
      { id: "airdrop-sprint-3d", name: "3-Day Airdrop Sprint", kind: "sprint", pilot: true, purchasable: false, renewable: false, days: 3, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 25, eligibilityChecked: 15, prepared: 5, monitoringBatches: 9, submitted: 5 }, floors: { researched: 10, eligibilityChecked: 5, prepared: 1, monitoringBatches: 3, submitted: 0 }, deliverable: "3 days, one public wallet: guaranteed minimum 10 programmes researched, 5 eligibility-checked, 1 claim pack prepared and 3 monitoring checks. Agents work toward caps of 25, 15, 5 and 9 checks. Buyer-signed claims with evidence. No reward is guaranteed.", accessMode: "public_form" },
      { id: "airdrop-monitoring-7", name: "7-day monitoring", validationState: "hypothesis_not_sold", kind: "monitoring", purchasable: false, renewable: true, days: 7, ngn: 6500, usd: 5.2, priceLabel: "₦6,500", caps: { publicWallets: 1, programmes: 10, monitoringBatches: 21 }, deliverable: "One public wallet, up to 10 programmes, three monitoring checks daily for 7 days.", accessMode: "public_form" },
      { id: "airdrop-monitoring-14", name: "14-day monitoring", validationState: "hypothesis_not_sold", kind: "monitoring", purchasable: false, renewable: true, days: 14, ngn: 10000, usd: 8, priceLabel: "₦10,000", caps: { publicWallets: 1, programmes: 15, monitoringBatches: 42 }, deliverable: "One public wallet, up to 15 programmes, three monitoring checks daily for 14 days.", accessMode: "public_form" },
      { id: "airdrop-monitoring-30", name: "30-day monitoring", validationState: "hypothesis_not_sold", kind: "monitoring", purchasable: false, renewable: true, days: 30, ngn: 18000, usd: 14.4, priceLabel: "₦18,000", caps: { publicWallets: 1, programmes: 20, monitoringBatches: 90 }, deliverable: "One public wallet, up to 20 programmes, three monitoring checks daily for 30 days.", accessMode: "public_form" },
    ],
    capText: "3-Day Airdrop Sprint, ₦5,000, one public wallet: conservative floors 10 researched, 5 eligibility-checked, 1 prepared, 3 checks; caps 25, 15, 5, 9; buyer-signed claims with evidence. Open capacity, max 4 active.",
    inputPack: ["ecosystem_preference", "participation_profile", "region_country"],
    legacyWindows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { publicWallets: 1, programmes: 10, monitoringBatches: 21 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { publicWallets: 1, programmes: 10, monitoringBatches: 42 } },
      { days: 30, ngn: 20000, usd: 16, caps: { publicWallets: 1, programmes: 20, monitoringBatches: 90 } },
    ],
  },
};
export const OPERATOR_PRICING = Object.fromEntries(Object.entries(CATALOG_STRATEGY).map(([slug, entry]) => [slug, {
  windows: entry.scopes.filter((scope) => scope.purchasable).map((scope) => ({ ...scope })),
  scopes: entry.scopes,
  capText: entry.capText, flagship: Boolean(entry.flagship), flagshipName: entry.flagshipName || null, buyer: entry.buyer || null, promise: entry.promise || null, neverPromise: entry.neverPromise || [], proof: entry.proof || [], cohortState: entry.cohortState || (entry.flagship ? "controlled_cohort" : null), databaseRole: entry.databaseRole || null, intakeGate: entry.intakeGate || null,
  inputPack: entry.inputPack, startModel: entry.startModel,
  legacyWindows: entry.legacyWindows,
}]));
export function strategyFor(slug) { return CATALOG_STRATEGY[slug] || null; }
export function scopeFor(slug, scopeId) {
  const entry = strategyFor(slug);
  if (!entry) return null;
  return entry.scopes.find((scope) => scope.id === scopeId) || entry.scopes.find((scope) => scope.id === entry.defaultScopeId) || entry.scopes[0];
}
export function scopeSnapshot(slug, scopeId) {
  const entry = strategyFor(slug); const scope = scopeFor(slug, scopeId);
  if (!entry || !scope) return null;
  return { version: 8, buyerVolumeDisplay: entry.flagship ? "actual_counts_only" : "scope_terms", flagship: Boolean(entry.flagship), flagshipName: entry.flagshipName || null, umbrella: FLAGSHIP_UMBRELLA, cohort: entry.flagship && scope.cohortScope ? FLAGSHIP_COHORT : null, cohortScope: Boolean(scope.cohortScope), intakeGateVersion: slug === "client-acquisition-operator" ? CLIENT_INTAKE_GATE_VERSION : null, buyer: entry.buyer || null, promise: entry.promise || null, neverPromise: entry.neverPromise || [], proof: entry.proof || [], startModel: entry.startModel, startModelDetail: startModelFor(slug), contractVersion: CONTRACT_VERSION, saleMode: SALE_MODE, contractStages: CONTRACT_STAGES, zeroSubmittedAcknowledgement: ZERO_SUBMITTED_ACKNOWLEDGEMENT, restrictedSupplyOrdinaryCheckout: false, floorsFrozenAtPurchase: true, floorBasis: entry.flagship ? "internal_quality_and_refund_standard" : "conservative_minimum_caps_are_ceilings", refundStageWeights: scope.refundStageWeights || REFUND_STAGE_WEIGHTS, workloadWeight: WORKLOAD_WEIGHTS[slug] || 1, slug, category: entry.category, outcomeName: entry.name, scopeId: scope.id, scopeName: scope.name,
    kind: scope.kind, pilot: Boolean(scope.pilot), upsell: Boolean(scope.upsell), purchasable: Boolean(scope.purchasable),
    validationState: scope.validationState || (scope.kind === "sprint" ? "open_capacity_controlled" : null),
    quoteOnly: Boolean(scope.quoteOnly), renewable: Boolean(scope.renewable), days: scope.days, ngn: scope.ngn, usd: scope.usd,
    priceLabel: scope.priceLabel, priceType: scope.priceType || "exact", caps: scope.caps, floors: scope.floors || null,
    submittedFloor: scope.floors ? 0 : null, deliverable: scope.deliverable,
    accessMode: scope.accessMode, accessModeDetail: ACCESS_MODES[scope.accessMode]?.detail || "",
    lowSupplyPolicy: LOW_SUPPLY_POLICY, clockPolicy: CLOCK_POLICY, refundPolicy: scope.refundPolicy || REFUND_POLICY, dataMetrics: scope.dataMetrics || null, dataSnapshot: scope.dataSnapshot || null, shippedRecordCount: scope.shippedRecordCount || null,
    purchasePath: scope.purchasePath || null, accessDays: scope.accessDays || null, recordCount: scope.recordCount || null,
    sprintCapacity: scope.kind === "sprint" ? SPRINT_CAPACITY : null };
}
export function legacyWindowFor(slug, days = 7) {
  const pricing = OPERATOR_PRICING[slug];
  return pricing?.legacyWindows.find((window) => window.days === Number(days)) || pricing?.legacyWindows[0] || null;
}
export const CAPACITY = { mode: "controlled_sprint", maxActiveSprints: SPRINT_CAPACITY.maxActiveSprints, targetMinutesPerExecution: 120, minimumMinutesPerExecution: 25, maxQueueWaitHours: 48, connectionWindowMinutes: 30 };
export function pricingFor(slug) { return OPERATOR_PRICING[slug] || null; }
export function windowFor(slug, days = 7) {
  // Compatibility for legacy orders only. New purchases select a scope.
  return legacyWindowFor(slug, days);
}
// Strategy scope prices are canonical. Desk controls visibility and
// waitlist or quote handling; it cannot silently rewrite pilot prices.
export function windowsForOffer(offer) {
  const pricing = pricingFor(offer?.slug);
  return pricing ? pricing.windows.map((scope) => ({ ...scope })) : [];
}
export function windowForOffer(offer, days = 7, scopeId = null) {
  const windows = windowsForOffer(offer);
  if (scopeId) return windows.find((scope) => scope.id === scopeId) || null;
  return windows.find((scope) => scope.days === Number(days)) || windows[0] || null;
}
export function containsSecretMaterial(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i.test(text)
    || /(?:xprv|yprv|zprv)[1-9A-HJ-NP-Za-km-z]{80,}/.test(text)
    || /(?:private[_ -]?key|secret[_ -]?key)\s*[:=]\s*(?:0x)?[a-fA-F0-9]{64}/i.test(text)
    || /(?:seed phrase|mnemonic|recovery phrase)\s*[:=]\s*(?:[a-z]{3,12}\s+){11}[a-z]{3,12}/i.test(text)
    || /(?:^|[\s"'])(?:0x)?[a-fA-F0-9]{64}(?=$|[\s"'])/.test(text) && /(?:wallet|private|seed|mnemonic|key)/i.test(text);
}
const INPUT_ALIASES = {
  target_role: ["target_roles", "role", "roles"], target_location: ["locations", "location", "market_location"],
  experience_context: ["experience", "experience_summary", "profile_summary"],
  study_level: ["study_goals", "level"], intended_field: ["field", "course", "intended_course"],
  destination_countries: ["countries", "destinations", "destination"], current_qualification: ["qualification", "current_degree", "currentQualification"],
  citizenship: ["nationality", "citizenship_country"], english_test_status: ["englishTest", "english_test", "english_status"],
  documents_ready_status: ["documentsReady", "documents_ready", "documents_status"], constraints_or_none: ["constraints", "hard_constraints"],
  applicant_type: ["applicant", "organisation_type", "organization_type"], funding_purpose: ["funding_need", "purpose"],
  sector: ["industry", "field_sector"], operating_country: ["country", "operatingCountry"],
  service_offered: ["offer", "service"], ideal_client: ["idealClient", "client", "buyer", "audience"], proof_or_assets: ["proof", "assets", "case_studies", "testimonials"], offer_pricing: ["pricing", "price", "offer_price", "deal_size"],
  target_market: ["market", "targetMarket", "client_market"],
  ecosystem_preference: ["chains", "ecosystems", "ecosystem"], participation_profile: ["participation", "task_profile"],
  region_country: ["region", "country", "participation_country"],
};
const INPUT_MINIMUMS = { experience_context: 12, current_qualification: 4, citizenship: 2, english_test_status: 3, documents_ready_status: 3, constraints_or_none: 3, funding_purpose: 12, service_offered: 24, ideal_client: 12, target_market: 8, proof_or_assets: 16, offer_pricing: 8, channel: 12, exclusions: 8, budget: 3, notes: 3, registration_status: 3, funding_amount: 3, participation_profile: 8, target_location: 2, operating_country: 2, region_country: 2 };
const OPTIONAL_INPUT_KEYS = ["documents", "cv_or_profile", "profile", "public_wallet", "constraints", "budget", "channel", "notes",
  // Application execution pack (Victor, 29 Dec 2026): agents run the
  // applications, so the brief carries where applications go and what
  // account creation is allowed. Never passwords, OTPs, seeds or keys.
  "application_email", "profile_links", "account_creation_consent", "identity_documents_status", "access_mode", "existing_accounts", "authorisation_confirmed", "exclusions", "funding_amount", "registration_status"];
export const ACCOUNT_CREATION_CONSENT = [
  "Ask me before creating any account",
  "Create application accounts with my application email after I approve the batch",
  "Use only accounts I already have",
  "Prepare account-based applications for me to sign in and submit",
  "Ask me before preparing any account-based application",
  "Public no-login applications only",
];
export const ACCOUNT_CREATION_CONSENT_ALIASES = Object.freeze({
  "Prepare account-based applications for me to sign in and submit": "Use only accounts I already have",
  "Ask me before preparing any account-based application": "Ask me before creating any account",
  "Public no-login applications only": "Use only accounts I already have",
});
export const IDENTITY_DOCUMENTS_STATUS = [
  "Ready to upload when a specific application needs them",
  "Ask me when a specific application needs them",
  "Not ready yet, research first",
];
// Legacy intake answers must appear in the guided brief, not beside it.
// Only unambiguous mappings are promoted. A vague legacy blob never
// satisfies several questions by being copied into each one.
const LEGACY_COUNTRIES = ["United Kingdom","United States","Canada","Germany","France","Netherlands","Ireland","Australia","New Zealand","Nigeria","Ghana","Kenya","South Africa","Europe","Open worldwide","worldwide"];
function legacyDetails(details) {
  const text = String(details || ""); const out = {};
  const labels = ["Goal","Readiness","Volume","Notes","Brief","Role","Location","Experience","Field","Countries","Qualification","Applicant","Purpose","Sector","Country","Service","Offer","Client","Market","Proof","Pricing","Price","Channel","Ecosystem","Chains","Participation","Region","Citizenship","English","Documents","Constraints"];
  labels.forEach((label, i) => {
    const start = text.search(new RegExp(`(?:^|\\.\\s*)${label}:\\s*`, "i"));
    if (start < 0) return;
    const after = text.slice(start).replace(new RegExp(`^\\.?\\s*${label}:\\s*`, "i"), "");
    let end = after.length;
    labels.slice(i + 1).forEach((next) => { const at = after.search(new RegExp(`\\.\\s*${next}:\\s*`, "i")); if (at >= 0) end = Math.min(end, at); });
    out[label.toLowerCase()] = after.slice(0, end).trim().replace(/\.$/, "");
  });
  return out;
}
function firstCountry(text) {
  const value = String(text || "");
  if (/\bopen(?: worldwide)?\b/i.test(value)) return "Open worldwide";
  return LEGACY_COUNTRIES.find((country) => new RegExp(`\\b${country.replaceAll(" ", "\\s+")}\\b`, "i").test(value)) || "";
}
function studyLevel(text) {
  const value = String(text || "");
  if (/undergraduate/i.test(value)) return "Undergraduate degree";
  if (/masters?\s*(?:or|and|\/)\s*phd|phd\s*(?:or|and|\/)\s*masters?/i.test(value)) return "Masters or PhD";
  if (/\bphd\b|doctorate/i.test(value)) return "PhD";
  if (/\bmasters?\b|\bmsc\b|\bma\b/i.test(value)) return "Masters degree";
  if (/short course|fellowship/i.test(value)) return "Short course or fellowship";
  return "";
}
function qualification(text) {
  const value = String(text || "").trim();
  return /\b(bsc|ba|beng|btech|msc|ma|phd|degree|diploma|certificate|secondary school|final year|undergraduate|graduate|hnd|ond|waec|neco)\b/i.test(value) ? value : "";
}
function sectorFrom(text) {
  const value = String(text || "");
  const sectors = [["Education", /\beducation|school|learning|youth coding\b/i], ["Health", /\bhealth|clinic|medical|hospital\b/i], ["Climate", /\bclimate|environment|solar|renewable\b/i], ["Agriculture", /\bagriculture|farm|food security\b/i], ["Technology", /\btechnology|software|digital|artificial intelligence|\bai\b/i], ["Fintech", /\bfintech|financial inclusion|payments?\b/i], ["Arts and culture", /\barts?|culture|film|music\b/i], ["Women and girls", /\bwomen|girls\b/i]];
  return sectors.find(([, pattern]) => pattern.test(value))?.[0] || "";
}
function applicantFrom(text) {
  const value = String(text || "");
  if (/nonprofit|ngo|charity|foundation/i.test(value)) return "Nonprofit";
  if (/community project|community organisation|community organization/i.test(value)) return "Community project";
  if (/research team|university|institute|lab\b/i.test(value)) return "Research team";
  if (/registered business|business|company|startup|enterprise/i.test(value)) return "Business";
  return "";
}
function ecosystemFrom(text) {
  const value = String(text || "");
  if (/\bopen\b|multiple chains|all chains/i.test(value)) return "Open";
  const chains = ["Base", "Solana", "Ethereum", "Arbitrum", "Optimism", "Polygon", "BNB Chain", "Avalanche", "Sui", "Aptos"].filter((chain) => new RegExp(`\\b${chain.replace(" ", "\\s+")}\\b`, "i").test(value));
  return chains.length > 1 ? "Multiple chains" : chains[0] || "";
}
export function canonicalizeInputPack(slug, inputPack, details = "") {
  const raw = inputPack && typeof inputPack === "object" && !Array.isArray(inputPack) ? inputPack : {};
  const pack = { ...raw }; const legacy = legacyDetails(details);
  const set = (key, value) => { if (!String(pack[key] || "").trim() && String(value || "").trim()) pack[key] = String(value).trim(); };
  if (legacy.notes && legacy.notes.toLowerCase() !== "none") set("notes", legacy.notes);
  if (slug === "scholarship-operator") {
    set("study_level", studyLevel(pack.study_goals) || studyLevel(pack.level) || studyLevel(legacy.goal) || studyLevel(legacy.brief));
    const combined = String(pack.countries_fields || "");
    set("destination_countries", pack.countries || pack.destinations || legacy.countries || firstCountry(combined) || firstCountry(legacy.notes) || firstCountry(legacy.brief));
    let field = combined.replace(/\b(open worldwide|worldwide|united kingdom|united states|canada|germany|france|netherlands|ireland|australia|new zealand|europe)\b/gi, " ").replace(/[;,/]+/g, " ").replace(/\s+/g, " ").trim();
    const goalField = String(legacy.goal || pack.study_goals || "").match(/\b(?:masters?|phd|undergraduate(?: degree)?|degree)\s+in\s+([^.,;]+)/i)?.[1]?.trim() || "";
    if (legacy.field) set("intended_field", legacy.field);
    else if (goalField) set("intended_field", goalField);
    else if (/^(data science|computer science|public health|business|engineering|law|medicine|education|economics|finance|quantum|physics|mathematics|artificial intelligence|cybersecurity)/i.test(field) || (field && !firstCountry(combined))) set("intended_field", field);
    set("current_qualification", pack.qualification || legacy.qualification || qualification(pack.profile) || qualification(legacy.readiness) || qualification(legacy.notes));
    if (/documents ready|transcripts.*ready/i.test(legacy.readiness || "")) set("identity_documents_status", "Ready to upload when a specific application needs them");
    // Deciding facts (value audit P0): feasibility keys carry into the
    // brief unchanged, so bundle intake is continuous, never re-asked.
    set("citizenship", pack.nationality || legacy.citizenship);
    set("english_test_status", pack.englishTest || pack.english_test || legacy.english);
    if (pack.documentsReady === true) set("documents_ready_status", "ready");
    else if (pack.documentsReady === false) set("documents_ready_status", "not_ready");
    set("documents_ready_status", pack.documents_ready || legacy.documents || (/documents ready|transcripts.*ready/i.test(legacy.readiness || "") ? "ready" : ""));
    set("constraints_or_none", pack.constraints || legacy.constraints);
  } else if (slug === "job-application-operator") {
    set("target_role", pack.target_roles || pack.role || legacy.role);
    set("target_location", pack.locations || pack.location || legacy.location || (/remote/i.test(legacy.goal || "") ? "Remote worldwide" : /local/i.test(legacy.goal || "") ? "Local roles near me" : firstCountry(legacy.goal)));
    set("experience_context", pack.experience || pack.experience_summary || legacy.experience || (pack.cv_or_profile && String(pack.cv_or_profile).length >= 12 ? pack.cv_or_profile : legacy.notes));
  } else if (slug === "grant-hunter-operator") {
    set("funding_purpose", pack.funding_need || pack.purpose || legacy.purpose || legacy.notes);
    const profile = String(pack.project_profile || legacy.goal || "");
    set("applicant_type", applicantFrom(pack.applicant || legacy.applicant || profile));
    set("sector", pack.industry || legacy.sector || sectorFrom([profile, pack.funding_need, legacy.notes, legacy.brief].filter(Boolean).join(". ")));
    set("operating_country", pack.country || legacy.country || (firstCountry(profile) === "Open worldwide" ? "" : firstCountry(profile)) || (firstCountry(legacy.notes) === "Open worldwide" ? "" : firstCountry(legacy.notes)));
  } else if (slug === "client-acquisition-operator") {
    set("service_offered", pack.offer || pack.service || legacy.offer || legacy.service);
    set("ideal_client", pack.idealClient || pack.client || pack.buyer || pack.audience || legacy.client);
    const market = pack.market || pack.targetMarket || pack.client_market || legacy.market || firstCountry(pack.channel) || firstCountry(legacy.channel);
    set("target_market", market === "Open worldwide" ? "Open worldwide" : market);
    set("proof_or_assets", pack.proof || pack.assets || pack.case_studies || pack.testimonials || legacy.proof);
    set("offer_pricing", pack.pricing || pack.price || pack.offer_price || pack.deal_size || legacy.pricing || legacy.price);
    if (pack.channel) set("channel", pack.channel);
  } else if (slug === "airdrop-hunting-operator") {
    set("ecosystem_preference", pack.chains || pack.ecosystems || pack.ecosystem || legacy.chains || legacy.ecosystem || ecosystemFrom([legacy.goal, legacy.brief, legacy.notes].filter(Boolean).join(". ")));
    set("participation_profile", pack.participation || legacy.participation || [pack.risk_limits, pack.task_limits].filter(Boolean).join(". ") || legacy.readiness);
    const region = pack.region || pack.country || legacy.region || legacy.country || firstCountry(pack.risk_limits) || firstCountry(legacy.notes);
    if (region && region !== "Open worldwide") set("region_country", region);
  }
  return pack;
}
export function validateInputPack(slug, inputPack, details = "", options = {}) {
  const legacy = options.legacy === true || options.intakeGateVersion === 1;
  const required = [...(pricingFor(slug)?.inputPack || [])];
  if (!legacy && options.requireDecidingFacts === true) {
    const deciding = {
      "job-application-operator": ["budget", "exclusions"],
      "scholarship-operator": ["notes", "budget"],
      "grant-hunter-operator": ["registration_status", "funding_amount", "exclusions"],
      "airdrop-hunting-operator": ["budget", "exclusions"],
    }[slug] || [];
    for (const key of deciding) if (!required.includes(key)) required.push(key);
  } else if (slug === "client-acquisition-operator") {
    // Existing paid Client orders keep the old five-field completeness
    // truth. New orders and renewals use the strict seven-field gate.
    for (const key of ["channel", "exclusions"]) {
      const at = required.indexOf(key); if (at >= 0) required.splice(at, 1);
    }
  }
  const pack = canonicalizeInputPack(slug, inputPack, details);
  if (typeof pack.documents_ready_status === "boolean") pack.documents_ready_status = pack.documents_ready_status ? "ready" : "not_ready";
  if (Array.isArray(pack.destination_countries)) pack.destination_countries = pack.destination_countries.filter(Boolean).join(", ");
  const clean = {}; const missing = [];
  const usedAliases = new Set();
  for (const key of required) {
    let value = String(pack[key] || "").trim();
    if (!value) for (const alias of INPUT_ALIASES[key] || []) {
      if (usedAliases.has(alias)) continue;
      value = String(pack[alias] || "").trim();
      if (value) { usedAliases.add(alias); break; }
    }
    value = value.slice(0, 2000); clean[key] = value;
    if (value.length < (INPUT_MINIMUMS[key] || 3)) missing.push(key);
  }
  for (const key of OPTIONAL_INPUT_KEYS) { const value = String(pack[key] || "").trim().slice(0, 6000); if (value) clean[key] = value; }
  if (clean.application_email) {
    clean.application_email = clean.application_email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.application_email)) {
      return { ok: false, missing, clean, error: "Application email does not look like a working email address." };
    }
  }
  if (clean.profile_links) {
    const links = clean.profile_links.split(/\s+/).filter(Boolean);
    if (links.some((link) => !/^https:\/\/[^\s]+\.[^\s]+$/i.test(link))) {
      return { ok: false, missing, clean, error: "Profile links must be full https links, one per line." };
    }
    clean.profile_links = links.join("\n");
  }
  if (clean.account_creation_consent && ACCOUNT_CREATION_CONSENT_ALIASES[clean.account_creation_consent]) clean.account_creation_consent = ACCOUNT_CREATION_CONSENT_ALIASES[clean.account_creation_consent];
  if (clean.account_creation_consent && !ACCOUNT_CREATION_CONSENT.includes(clean.account_creation_consent)) {
    return { ok: false, missing, clean, error: "Choose how account creation should be approved." };
  }
  if (clean.access_mode && !ACCESS_MODES[clean.access_mode]) {
    return { ok: false, missing, clean, error: "Choose a valid access mode: public form, customer account, or organisation authorised representative." };
  }
  if (clean.identity_documents_status && !IDENTITY_DOCUMENTS_STATUS.includes(clean.identity_documents_status)) {
    return { ok: false, missing, clean, error: "Choose when identity documents should be requested." };
  }
  if (clean.public_wallet && !/^(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/.test(clean.public_wallet)) {
    return { ok: false, missing, clean, error: "That does not look like a public wallet address. Never enter a seed phrase or private key." };
  }
  const serialized = JSON.stringify(clean);
  if (/seed phrase|private key|mnemonic/i.test(serialized) || containsSecretMaterial(serialized)
    || /\b(?:password|otp|one[- ]time code|verification code)\s*[:=]\s*\S+/i.test(serialized)) {
    return { ok: false, missing, clean, error: "Never put a password, OTP, seed phrase, private key or mnemonic in Dropimus. The AI agent asks for approval, never credentials." };
  }
  if (slug === "client-acquisition-operator" && !legacy) {
    const issues = clientIntakeIssues(clean);
    if (issues.length) return { ok: false, missing: [...new Set([...missing, ...issues.map((issue) => issue.key)])], clean,
      intakeGateVersion: CLIENT_INTAKE_GATE_VERSION,
      error: `Client sprint cannot start yet. ${issues.map((issue) => issue.error).join(" ")}` };
  }
  return { ok: missing.length === 0, missing, clean,
    intakeGateVersion: slug === "client-acquisition-operator" ? (legacy ? 1 : CLIENT_INTAKE_GATE_VERSION) : null,
    error: missing.length ? `Answer these to unlock research: ${missing.join(", ").replaceAll("_", " ")}.` : null };
}
