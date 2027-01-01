// Flagship portfolio truth (Victor pasted plan, 1 Jan 2027).
// Three flagship offers share one execution engine. Each keeps its own
// buyer, promise, proof and fulfilment definition. Grant remains a
// real legacy/non-flagship execution for existing orders, paused for
// new purchases during the controlled flagship cohort.
export const FLAGSHIP_UMBRELLA = "Dropimus turns serious opportunities into documented execution.";
export const FLAGSHIP_SLUGS = Object.freeze([
  "job-application-operator",
  "scholarship-operator",
  "client-acquisition-operator",
]);
export const FLAGSHIP_ORDER = Object.freeze([...FLAGSHIP_SLUGS, "grant-hunter-operator"]);
export const FLAGSHIP_COHORT = Object.freeze({
  phase: "controlled_cohort",
  maxUniquePaidCustomersPerOffer: 5,
  targetPaidCustomersPerOffer: 5,
  targetPaidCustomersTotal: 15,
  targetCompletedWindows: 12,
  targetFloorDeliveryRate: 0.8,
  maxRefundRateExclusive: 0.1,
  targetRepeatReferralUpgrade: 4,
  targetCaseStudiesPerOffer: 2,
  expansionRequires: "cohort targets measured plus explicit Victor approval",
});
export const FLAGSHIP_OFFERS = Object.freeze({
  "job-application-operator": Object.freeze({
    slug: "job-application-operator",
    name: "Job Search Sprint",
    categoryName: "Job Search & Applications",
    buyer: "Professional actively looking for work.",
    promise: "Research, screen, tailor and prepare suitable applications over three days, with real submission receipts where public submission is permitted.",
    neverPromise: ["Interviews", "Employment", "Salary", "Private login-only portal applications submitted as you"],
    proof: ["Roles researched", "Roles screened", "Applications prepared", "Actual submissions with receipts", "Blocked buyer-action items"],
    notFor: ["Anyone needing a guaranteed interview or offer", "Anyone unwilling to sign in for account-only portals", "Anyone asking Dropimus to invent experience or credentials"],
    timeline: ["Day 1: target, exclusions and role research", "Day 2: screening, tailoring and application packs", "Day 3: permitted submissions, receipts, blocked items and next actions"],
    buyerEffort: "About 10 minutes for the brief, then only account, CAPTCHA or declaration steps that must stay yours.",
    exampleDeliverable: "A screened role list with fit reasons, tailored application packs, receipt state per role and the exact buyer step for any blocked portal.",
    refundExample: "NGN 5,000 sprint: if half the prepared floor is missed and other floors are met, the prepared stage weight refunds part of the price by the frozen formula. No controllable work means a full refund.",
    cohortScopeIds: ["job-sprint-3d"],
  }),
  "scholarship-operator": Object.freeze({
    slug: "scholarship-operator",
    name: "Scholarship Preparation Sprint",
    categoryName: "Scholarship Pursuit",
    buyer: "Student or applicant with a realistic funding target but limited time or research capacity.",
    promise: "Identify and prepare 10 qualifying scholarship workflows from your profile and documents over three days.",
    neverPromise: ["Admission", "Funding", "Visa approval", "Guaranteed submission"],
    proof: ["Eligibility basis", "Deadline", "Required documents", "Screening result", "Prepared materials", "Submission status"],
    notFor: ["Anyone needing guaranteed funding or admission", "Anyone with no realistic eligibility basis or documents path", "Anyone expecting login-only portals to be submitted as them"],
    timeline: ["Day 1: profile, eligibility screen and deadline order", "Day 2: 10 qualifying workflows and document checklists", "Day 3: prepared materials, permitted submissions, receipts and buyer steps"],
    buyerEffort: "About 12 minutes for profile facts, then documents only when a matched route needs them.",
    exampleDeliverable: "10 workflows, each with eligibility basis, deadline, documents, screening result, prepared sections and submission status.",
    refundExample: "NGN 5,000 sprint: researched, screened and prepared floors are refundable by frozen stage weights. Prepared is not submitted, and submitted minimum is 0.",
    cohortScopeIds: ["scholarship-sprint-3d"],
    databaseRole: "lead_product_or_add_on",
    flagshipService: "preparation",
  }),
  "client-acquisition-operator": Object.freeze({
    slug: "client-acquisition-operator",
    name: "Client Acquisition Sprint",
    categoryName: "Client Acquisition",
    buyer: "Freelancer, consultant, agency or small business with a defined offer.",
    promise: "Qualified prospect research, tailored outreach preparation and documented outreach where permitted over three days.",
    neverPromise: ["Clients", "Meetings", "Revenue", "Replies"],
    proof: ["Target-market definition", "Qualified prospects", "Personalisation notes", "Outreach drafts", "Outreach sent with evidence", "Responses and next actions"],
    notFor: ["Anyone who cannot explain offer, price, ideal customer and proof", "Anyone wanting spam, bought lists or unauthorised sending", "Anyone needing guaranteed clients, meetings or revenue"],
    timeline: ["Day 1: offer gate, target-market definition and prospect research", "Day 2: qualification, personalisation and outreach drafts", "Day 3: permitted documented outreach, responses and next actions"],
    buyerEffort: "About 12 minutes to state offer, price, ideal customer, proof, authorised channel and exclusions. The sprint does not start until that gate passes.",
    exampleDeliverable: "Qualified prospects with fit reasons, personalisation notes, contact-ready drafts, sent evidence where permitted, responses and next actions.",
    refundExample: "NGN 5,000 sprint: researched, qualified and contact-ready floors refund by frozen stage weights. Outreach sent minimum is 0 and never counts as applications submitted.",
    cohortScopeIds: ["client-sprint-3d"],
    intakeGate: "strongest",
  }),
});
export const NON_FLAGSHIP_GRANT = Object.freeze({
  slug: "grant-hunter-operator",
  name: "Funding & Grant Pursuit",
  flagship: false,
  newPurchases: "paused_during_flagship_cohort",
  existingOrders: "fulfilment and refund rights preserved",
  renewal: "paused_during_flagship_cohort",
  reason: "Controlled proof focuses on Job, Scholarship Preparation and Client Acquisition first. Grant is not erased.",
});
export function isFlagshipSlug(slug) { return FLAGSHIP_SLUGS.includes(slug); }
export function flagshipOffer(slug) { return FLAGSHIP_OFFERS[slug] || null; }
export function cohortScopeFor(slug, scopeId) {
  const offer = flagshipOffer(slug);
  return Boolean(offer && offer.cohortScopeIds.includes(scopeId));
}
export const CLIENT_INTAKE_GATE_VERSION = 2;
const words = (value) => String(value || "").trim().split(/\s+/).filter(Boolean);
const has = (value, pattern) => pattern.test(String(value || ""));
export function clientIntakeIssues(pack = {}) {
  const issues = [];
  const service = String(pack.service_offered || "").trim();
  const ideal = String(pack.ideal_client || "").trim();
  const market = String(pack.target_market || "").trim();
  const proof = String(pack.proof_or_assets || "").trim();
  const pricing = String(pack.offer_pricing || "").trim();
  const channel = String(pack.channel || "").trim();
  const exclusions = String(pack.exclusions || "").trim();
  if (service.length < 24 || words(service).length < 4
    || /^(marketing|consulting|design|development|services?|business help|growth|branding|websites?|ads?)$/i.test(service))
    issues.push({ key: "service_offered", error: "Name the exact service, who it helps and the outcome. Example: website redesign for private clinics that lifts bookings." });
  if (ideal.length < 12 || words(ideal).length < 2
    || /^(everyone|anyone|businesses|people|companies|clients|customers|small businesses)$/i.test(ideal))
    issues.push({ key: "ideal_client", error: "Name a specific buyer segment, not everyone or businesses. Example: private clinics with 10 plus staff." });
  if (market.length < 8 || /^(worldwide|everywhere|global|online|internet|anywhere)$/i.test(market)
    || !has(market, /\b(nigeria|ghana|kenya|south africa|united kingdom|uk|united states|usa|canada|europe|lagos|abuja|accra|nairobi|london|remote|english|shopify|clinics|schools|restaurants|agencies|saas|ecommerce|e-commerce|real estate|law firms|dentists|hotels|retail|logistics|fintech|health|education)\b/i))
    issues.push({ key: "target_market", error: "Name the geography, channel or sector. Worldwide or everywhere alone cannot start the sprint." });
  if (proof.length < 16 || /^(none|no proof|starting out|new|nothing yet|not yet)$/i.test(proof)
    || !has(proof, /(\d|https?:\/\/|\b(client|result|testimonial|portfolio|case study|years?|project|sample|credential|demo|revenue|users|bookings|sales|delivered|shipped|built|managed|increased|reduced|lifted|certified|degree)\b)/i))
    issues.push({ key: "proof_or_assets", error: "Give concrete proof: a number, link, client, result, testimonial, portfolio, case study, sample, credential or demo." });
  if (pricing.length < 8 || /^(negotiable|contact for price|depends|tbd|to be discussed|flexible)$/i.test(pricing)
    || !has(pricing, /(\d|₦|\$|£|€|\b(ngn|usd|gbp|eur|retainer|hourly|per month|monthly|per project|project fee|from|starting at)\b)/i))
    issues.push({ key: "offer_pricing", error: "State an amount or clear range, retainer, hourly rate or project fee. Negotiable or depends alone cannot start the sprint." });
  if (channel.length < 12 || !has(channel, /\b(email|whatsapp|linkedin|instagram|phone|call|sms|dm|direct message|website|form|domain|business number|authorised|authorized)\b/i))
    issues.push({ key: "channel", error: "Name the authorised channel and sending identity. Outreach only moves through a channel you authorise." });
  if (exclusions.length < 12)
    issues.push({ key: "exclusions", error: "Name who must never be contacted and the compliance limits. Write none only with the sender rules that still apply." });
  return issues;
}
export function cohortTargets(records = [], incidents = []) {
  const offers = {};
  for (const slug of FLAGSHIP_SLUGS) {
    const rows = records.filter((row) => row.slug === slug);
    const paidCustomers = new Set(rows.filter((row) => row.paid).map((row) => row.customerKey).filter(Boolean));
    const completed = rows.filter((row) => row.completed);
    const floorMet = completed.filter((row) => row.floorMet);
    const refunded = rows.filter((row) => row.paid && Number(row.refundMinor || 0) > 0);
    const paidOrders = rows.filter((row) => row.paid);
    const repeatReferralUpgrade = new Set(rows.filter((row) => row.repeat || row.referral || row.upgrade).map((row) => row.customerKey).filter(Boolean));
    const caseStudies = rows.filter((row) => row.caseStudyUsable);
    offers[slug] = {
      slug,
      name: FLAGSHIP_OFFERS[slug].name,
      paidCustomers: paidCustomers.size,
      paidOrders: paidOrders.length,
      completedWindows: completed.length,
      floorMetWindows: floorMet.length,
      floorDeliveryRate: completed.length ? floorMet.length / completed.length : null,
      refundedOrders: refunded.length,
      refundRate: paidOrders.length ? refunded.length / paidOrders.length : null,
      repeatReferralUpgradeCustomers: repeatReferralUpgrade.size,
      usableCaseStudies: caseStudies.length,
      measuredCompleted: completed.filter((row) => row.fulfilmentMinutes != null && row.fulfilmentCostComplete).length,
      targets: {
        paidCustomers: paidCustomers.size >= FLAGSHIP_COHORT.targetPaidCustomersPerOffer,
        caseStudies: caseStudies.length >= FLAGSHIP_COHORT.targetCaseStudiesPerOffer,
      },
    };
  }
  const allCompleted = records.filter((row) => row.completed);
  const allPaid = records.filter((row) => row.paid);
  const allFloorMet = allCompleted.filter((row) => row.floorMet);
  const allRefunded = allPaid.filter((row) => Number(row.refundMinor || 0) > 0);
  const repeatReferralUpgrade = new Set(records.filter((row) => row.repeat || row.referral || row.upgrade).map((row) => row.customerKey).filter(Boolean));
  const uncontained = incidents.filter((row) => !row.contained);
  const summary = {
    paidCustomers: Object.values(offers).reduce((sum, row) => sum + row.paidCustomers, 0),
    paidOrders: allPaid.length,
    completedWindows: allCompleted.length,
    floorMetWindows: allFloorMet.length,
    floorDeliveryRate: allCompleted.length ? allFloorMet.length / allCompleted.length : null,
    refundedOrders: allRefunded.length,
    refundRate: allPaid.length ? allRefunded.length / allPaid.length : null,
    uncontainedIncidents: uncontained.length,
    repeatReferralUpgradeCustomers: repeatReferralUpgrade.size,
    usableCaseStudies: records.filter((row) => row.caseStudyUsable).length,
    measuredCompleted: allCompleted.filter((row) => row.fulfilmentMinutes != null && row.fulfilmentCostComplete).length,
  };
  const targets = {
    fivePaidPerOffer: FLAGSHIP_SLUGS.every((slug) => offers[slug].targets.paidCustomers),
    fifteenPaidTotal: summary.paidCustomers >= FLAGSHIP_COHORT.targetPaidCustomersTotal,
    twelveCompleted: summary.completedWindows >= FLAGSHIP_COHORT.targetCompletedWindows,
    floorDelivery80: summary.floorDeliveryRate != null && summary.floorDeliveryRate >= FLAGSHIP_COHORT.targetFloorDeliveryRate,
    refundBelow10: summary.refundRate != null && summary.refundRate < FLAGSHIP_COHORT.maxRefundRateExclusive,
    noUncontainedIncident: uncontained.length === 0,
    repeatReferralUpgrade4: summary.repeatReferralUpgradeCustomers >= FLAGSHIP_COHORT.targetRepeatReferralUpgrade,
    caseStudies2PerOffer: FLAGSHIP_SLUGS.every((slug) => offers[slug].targets.caseStudies),
    measuredMinutesAndCost: allCompleted.length > 0 && summary.measuredCompleted === allCompleted.length,
  };
  return {
    cohort: FLAGSHIP_COHORT,
    offers,
    summary,
    targets,
    evidenceScoreTarget: 8.5,
    evidenceTargetMet: Object.values(targets).every(Boolean),
    expansionAllowedByEvidence: Object.values(targets).every(Boolean),
    expansionStillRequiresVictorApproval: true,
  };
}
