// Dropimus execution catalog strategy, Victor approved 29 Dec 2026.
// Outcome names lead. Scope is the product; execution window is the
// service level underneath. Caps are ceilings, never quotas. Existing
// orders keep their stored price and scope snapshot; legacy window caps
// below remain only for orders created before scope snapshots existed.
export const ACCESS_MODES = {
  public_form: { id: "public_form", label: "Public form", detail: "No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised." },
  customer_account: { id: "customer_account", label: "Customer account required", detail: "You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP." },
  organisation_authorised: { id: "organisation_authorised", label: "Organisation authorised representative", detail: "An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents." },
};
export const LOW_SUPPLY_POLICY = "Caps are maximum ceilings, not guaranteed quantities. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify. If more time is likely to help, an extended search is offered at no extra charge. If the contracted work cannot reasonably be delivered, an appropriate partial refund or another clearly agreed remedy is offered.";
export const CLOCK_POLICY = "The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy.";
export const CATALOG_STRATEGY = {
  "job-application-operator": {
    category: "Career applications", name: "Job Search & Applications", defaultScopeId: "job-search-shortlist",
    positioning: "Find relevant roles and prepare targeted applications.",
    scopes: [
      { id: "job-search-shortlist", name: "Job Search Shortlist", kind: "discovery", pilot: true, purchasable: true, days: 7, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 30, screened: 10, recommended: 5 }, deliverable: "Up to 30 roles researched, 10 screened and 5 recommended with fit notes and application links.", accessMode: "customer_account" },
      { id: "job-application-preparation", name: "Application Preparation", kind: "preparation", upsell: true, purchasable: true, days: 7, ngn: 12500, usd: 10, priceLabel: "₦12,500", caps: { prepared: 3 }, deliverable: "Up to 3 selected applications with tailored CV content, cover letters and draft answers. Prepared is not submitted.", accessMode: "customer_account" },
    ],
    capText: "Job Search Shortlist: up to 30 researched, 10 screened and 5 recommended. Application Preparation is a separate upsell for up to 3 selected applications.",
    inputPack: ["target_role", "target_location", "experience_context"],
    legacyWindows: [
      { days: 7, ngn: 5000, usd: 4, caps: { researched: 100, screened: 60, prepared: 20 } },
      { days: 14, ngn: 9000, usd: 7.2, caps: { researched: 200, screened: 120, prepared: 40 } },
      { days: 30, ngn: 15000, usd: 12, caps: { researched: 400, screened: 240, prepared: 80 } },
    ],
  },
  "scholarship-operator": {
    category: "Personal education funding", name: "Scholarship Pursuit", defaultScopeId: "scholarship-discovery",
    positioning: "Discover relevant scholarships and prepare applications.",
    scopes: [
      { id: "scholarship-discovery", name: "Scholarship Discovery", kind: "discovery", pilot: true, purchasable: true, days: 7, ngn: 5000, usd: 4, priceLabel: "₦5,000", caps: { researched: 15, screened: 5, prioritised: 3 }, deliverable: "Up to 15 opportunities researched, 5 eligibility-screened and 3 prioritised with deadlines, requirements and links.", accessMode: "customer_account" },
      { id: "scholarship-application-preparation", name: "Scholarship Application Preparation", kind: "preparation", upsell: true, purchasable: true, days: 7, ngn: 15000, usd: 12, priceLabel: "From ₦15,000", priceType: "from", caps: { prepared: 1 }, deliverable: "One application prepared with requirements checklist, document review and tailored responses in your voice.", accessMode: "customer_account" },
      { id: "scholarship-multiple-applications", name: "Multiple Applications", kind: "preparation", upsell: true, purchasable: true, days: 14, ngn: 25000, usd: 20, priceLabel: "From ₦25,000", priceType: "from", caps: { prepared: 3 }, deliverable: "Two or three applications prepared, subject to essay and document complexity confirmed before work starts.", accessMode: "customer_account" },
    ],
    capText: "Scholarship Discovery: up to 15 researched, 5 screened and 3 prioritised. Preparation is separate: one application from ₦15,000, two or three from ₦25,000.",
    inputPack: ["study_level", "intended_field", "destination_countries", "current_qualification"],
    legacyWindows: [
      { days: 7, ngn: 7500, usd: 6, caps: { researched: 15, screened: 5, prepared: 3 } },
      { days: 14, ngn: 13500, usd: 10.8, caps: { researched: 30, screened: 10, prepared: 6 } },
      { days: 30, ngn: 22500, usd: 18, caps: { researched: 60, screened: 20, prepared: 12 } },
    ],
  },
  "grant-hunter-operator": {
    category: "Project and business funding", name: "Funding & Grant Pursuit", defaultScopeId: "grant-discovery",
    positioning: "Find funding opportunities and prepare funding applications.",
    scopes: [
      { id: "grant-discovery", name: "Grant Discovery Report", kind: "discovery", purchasable: true, days: 7, ngn: 15000, usd: 12, priceLabel: "₦15,000", caps: { researched: 10, screened: 3 }, deliverable: "Up to 10 opportunities researched and 3 eligibility-screened with deadlines and funding requirements.", accessMode: "organisation_authorised" },
      { id: "grant-application-preparation", name: "Grant Application Preparation", kind: "preparation", upsell: true, purchasable: false, quoteOnly: true, days: 14, ngn: 30000, usd: 24, priceLabel: "₦30,000 to ₦50,000", priceType: "range", caps: { prepared: 1 }, deliverable: "One straightforward application including narrative, required responses and basic budget preparation. Exact quote after complexity review.", accessMode: "organisation_authorised" },
      { id: "complex-grant-proposal", name: "Complex Grant Proposal", kind: "custom", purchasable: false, quoteOnly: true, days: 30, ngn: 0, usd: 0, priceLabel: "Custom quote", priceType: "custom", caps: { prepared: 1 }, deliverable: "Detailed proposal, financial model, supporting documentation and funder-specific requirements by custom quote.", accessMode: "organisation_authorised" },
    ],
    capText: "Grant Discovery: up to 10 researched and 3 screened for ₦15,000. Grant preparation is quoted by complexity: ₦30,000 to ₦50,000 for one straightforward application, custom for complex proposals.",
    inputPack: ["applicant_type", "funding_purpose", "sector", "operating_country"],
    legacyWindows: [
      { days: 7, ngn: 10000, usd: 8, caps: { researched: 10, screened: 3, prepared: 2 } },
      { days: 14, ngn: 18000, usd: 14.4, caps: { researched: 20, screened: 6, prepared: 4 } },
      { days: 30, ngn: 30000, usd: 24, caps: { researched: 40, screened: 12, prepared: 8 } },
    ],
  },
  "client-acquisition-operator": {
    category: "Client pipeline", name: "Client Acquisition", defaultScopeId: "client-prospect-discovery",
    positioning: "Find potential customers and help businesses start conversations.",
    scopes: [
      { id: "client-prospect-discovery", name: "Client Prospect Discovery", kind: "discovery", pilot: true, purchasable: true, days: 7, ngn: 7500, usd: 6, priceLabel: "₦7,500", caps: { researched: 25, qualified: 10 }, deliverable: "25 prospects researched and up to 10 qualified against your criteria, with fit notes and exclusions applied.", accessMode: "public_form" },
      { id: "client-outreach-preparation", name: "Outreach Preparation", kind: "preparation", upsell: true, purchasable: true, days: 7, ngn: 12500, usd: 10, priceLabel: "₦12,500", caps: { qualified: 10, initialOutreach: 10, followups: 10 }, deliverable: "10 qualified prospects, personalised initial messages and one follow-up draft per prospect. Drafts are not sends.", accessMode: "organisation_authorised" },
      { id: "client-managed-outreach-14", name: "Managed Outreach, 14 days", kind: "managed", upsell: true, purchasable: true, renewable: true, days: 14, ngn: 20000, usd: 16, priceLabel: "From ₦20,000", priceType: "from", caps: { initialOutreach: 20, followups: 20 }, deliverable: "Approved messages sent through an authorised channel over 14 days, with delivery and response tracking.", accessMode: "organisation_authorised" },
      { id: "client-managed-outreach-30", name: "Managed Outreach, 30 days", kind: "managed", upsell: true, purchasable: true, renewable: true, days: 30, ngn: 30000, usd: 24, priceLabel: "From ₦30,000", priceType: "from", caps: { initialOutreach: 40, followups: 40 }, deliverable: "Approved messages sent through an authorised channel over 30 days, with delivery and response tracking.", accessMode: "organisation_authorised" },
    ],
    capText: "Client Prospect Discovery: 25 researched and up to 10 qualified for ₦7,500. Outreach Preparation is ₦12,500. Managed Outreach starts at ₦20,000 for 14 days or ₦30,000 for 30 days.",
    inputPack: ["service_offered", "ideal_client", "target_market"],
    legacyWindows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { researched: 25, reviewed: 10, initialOutreach: 10, followups: 10 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { researched: 50, reviewed: 20, initialOutreach: 20, followups: 20 } },
      { days: 30, ngn: 20000, usd: 16, caps: { researched: 100, reviewed: 40, initialOutreach: 40, followups: 40 } },
    ],
  },
  "airdrop-hunting-operator": {
    category: "Eligible programmes and rewards", name: "Airdrop Eligibility & Monitoring", defaultScopeId: "airdrop-monitoring-7",
    positioning: "Research programmes, check eligibility and monitor public wallet activity.",
    scopes: [
      { id: "airdrop-monitoring-7", name: "7-day monitoring", kind: "monitoring", purchasable: true, renewable: true, days: 7, ngn: 6500, usd: 5.2, priceLabel: "₦6,500", caps: { publicWallets: 1, programmes: 10, monitoringBatches: 21 }, deliverable: "One public wallet, up to 10 programmes, three monitoring checks daily for 7 days.", accessMode: "public_form" },
      { id: "airdrop-monitoring-14", name: "14-day monitoring", kind: "monitoring", purchasable: true, renewable: true, days: 14, ngn: 10000, usd: 8, priceLabel: "₦10,000", caps: { publicWallets: 1, programmes: 15, monitoringBatches: 42 }, deliverable: "One public wallet, up to 15 programmes, three monitoring checks daily for 14 days.", accessMode: "public_form" },
      { id: "airdrop-monitoring-30", name: "30-day monitoring", kind: "monitoring", purchasable: true, renewable: true, days: 30, ngn: 18000, usd: 14.4, priceLabel: "₦18,000", caps: { publicWallets: 1, programmes: 20, monitoringBatches: 90 }, deliverable: "One public wallet, up to 20 programmes, three monitoring checks daily for 30 days.", accessMode: "public_form" },
    ],
    capText: "One public wallet. 7 days: up to 10 programmes and 21 checks for ₦6,500. 14 days: up to 15 programmes and 42 checks for ₦10,000. 30 days: up to 20 programmes and 90 checks for ₦18,000.",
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
  capText: entry.capText,
  inputPack: entry.inputPack,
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
  return { version: 2, slug, category: entry.category, outcomeName: entry.name, scopeId: scope.id, scopeName: scope.name,
    kind: scope.kind, pilot: Boolean(scope.pilot), upsell: Boolean(scope.upsell), purchasable: Boolean(scope.purchasable),
    quoteOnly: Boolean(scope.quoteOnly), renewable: Boolean(scope.renewable), days: scope.days, ngn: scope.ngn, usd: scope.usd,
    priceLabel: scope.priceLabel, priceType: scope.priceType || "exact", caps: scope.caps, deliverable: scope.deliverable,
    accessMode: scope.accessMode, accessModeDetail: ACCESS_MODES[scope.accessMode]?.detail || "",
    lowSupplyPolicy: LOW_SUPPLY_POLICY, clockPolicy: CLOCK_POLICY };
}
export function legacyWindowFor(slug, days = 7) {
  const pricing = OPERATOR_PRICING[slug];
  return pricing?.legacyWindows.find((window) => window.days === Number(days)) || pricing?.legacyWindows[0] || null;
}
export const CAPACITY = { mode: "dynamic", targetMinutesPerExecution: 120, minimumMinutesPerExecution: 25, maxQueueWaitHours: 48, connectionWindowMinutes: 30 };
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
  destination_countries: ["countries", "destinations", "destination"], current_qualification: ["qualification", "current_degree"],
  applicant_type: ["applicant", "organisation_type", "organization_type"], funding_purpose: ["funding_need", "purpose"],
  sector: ["industry", "field_sector"], operating_country: ["country", "operatingCountry"],
  service_offered: ["offer", "service"], ideal_client: ["idealClient", "client", "buyer", "audience"],
  target_market: ["market", "targetMarket", "client_market"],
  ecosystem_preference: ["chains", "ecosystems", "ecosystem"], participation_profile: ["participation", "task_profile"],
  region_country: ["region", "country", "participation_country"],
};
const INPUT_MINIMUMS = { experience_context: 12, current_qualification: 4, funding_purpose: 12, service_offered: 8, ideal_client: 4, participation_profile: 8, target_location: 2, operating_country: 2, region_country: 2 };
const OPTIONAL_INPUT_KEYS = ["documents", "cv_or_profile", "profile", "proof_or_assets", "public_wallet", "constraints", "budget", "channel", "notes",
  // Application execution pack (Victor, 29 Dec 2026): agents run the
  // applications, so the brief carries where applications go and what
  // account creation is allowed. Never passwords, OTPs, seeds or keys.
  "application_email", "profile_links", "account_creation_consent", "identity_documents_status", "access_mode", "existing_accounts", "authorisation_confirmed", "exclusions", "funding_amount", "registration_status"];
export const ACCOUNT_CREATION_CONSENT = [
  "Ask me before creating any account",
  "Create application accounts with my application email after I approve the batch",
  "Use only accounts I already have",
];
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
  const labels = ["Goal","Readiness","Volume","Notes","Brief","Role","Location","Experience","Field","Countries","Qualification","Applicant","Purpose","Sector","Country","Service","Offer","Client","Market","Channel","Ecosystem","Chains","Participation","Region"];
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
    if (pack.channel) set("channel", pack.channel);
  } else if (slug === "airdrop-hunting-operator") {
    set("ecosystem_preference", pack.chains || pack.ecosystems || pack.ecosystem || legacy.chains || legacy.ecosystem || ecosystemFrom([legacy.goal, legacy.brief, legacy.notes].filter(Boolean).join(". ")));
    set("participation_profile", pack.participation || legacy.participation || [pack.risk_limits, pack.task_limits].filter(Boolean).join(". ") || legacy.readiness);
    const region = pack.region || pack.country || legacy.region || legacy.country || firstCountry(pack.risk_limits) || firstCountry(legacy.notes);
    if (region && region !== "Open worldwide") set("region_country", region);
  }
  return pack;
}
export function validateInputPack(slug, inputPack, details = "") {
  const required = pricingFor(slug)?.inputPack || [];
  const pack = canonicalizeInputPack(slug, inputPack, details);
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
    return { ok: false, missing, clean, error: "Never put a password, OTP, seed phrase, private key or mnemonic in Dropimus. Your AI agent asks for approval, never credentials." };
  }
  return { ok: missing.length === 0, missing, clean,
    error: missing.length ? `Answer these to unlock research: ${missing.join(", ").replaceAll("_", " ")}.` : null };
}
