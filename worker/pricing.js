// Victor approved pricing and ChatGPT revised cumulative caps, 28 Dec 2026.
// Caps are ceilings, never quotas. Prepared work still needs buyer approval
// and eligible supply before anything is submitted or sent.
export const OPERATOR_PRICING = {
  "job-application-operator": {
    windows: [
      { days: 7, ngn: 5000, usd: 4, caps: { researched: 100, screened: 60, prepared: 20 } },
      { days: 14, ngn: 9000, usd: 7.2, caps: { researched: 200, screened: 120, prepared: 40 } },
      { days: 30, ngn: 15000, usd: 12, caps: { researched: 400, screened: 240, prepared: 80 } },
    ],
    capText: "Up to 100 roles researched, 60 screened and 20 applications prepared in 7 days. Longer windows scale the same cumulative ceilings: 200/120/40 in 14 days and 400/240/80 in 30 days.",
    inputPack: ["target_role", "target_location", "experience_context"],
  },
  "scholarship-operator": {
    windows: [
      { days: 7, ngn: 7500, usd: 6, caps: { researched: 15, screened: 5, prepared: 3 } },
      { days: 14, ngn: 13500, usd: 10.8, caps: { researched: 30, screened: 10, prepared: 6 } },
      { days: 30, ngn: 22500, usd: 18, caps: { researched: 60, screened: 20, prepared: 12 } },
    ],
    capText: "Up to 15 scholarships researched, 5 screened for eligibility and 3 applications prepared in 7 days. Longer windows scale the same cumulative ceilings: 30/10/6 in 14 days and 60/20/12 in 30 days.",
    inputPack: ["study_level", "intended_field", "destination_countries", "current_qualification"],
  },
  "grant-hunter-operator": {
    windows: [
      { days: 7, ngn: 10000, usd: 8, caps: { researched: 10, screened: 3, prepared: 2 } },
      { days: 14, ngn: 18000, usd: 14.4, caps: { researched: 20, screened: 6, prepared: 4 } },
      { days: 30, ngn: 30000, usd: 24, caps: { researched: 40, screened: 12, prepared: 8 } },
    ],
    capText: "Up to 10 grants researched, 3 screened for fit and 2 applications prepared in 7 days. Longer windows scale the same cumulative ceilings: 20/6/4 in 14 days and 40/12/8 in 30 days.",
    inputPack: ["applicant_type", "funding_purpose", "sector", "operating_country"],
  },
  "client-acquisition-operator": {
    windows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { researched: 25, reviewed: 10, initialOutreach: 10, followups: 10 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { researched: 50, reviewed: 20, initialOutreach: 20, followups: 20 } },
      { days: 30, ngn: 20000, usd: 16, caps: { researched: 100, reviewed: 40, initialOutreach: 40, followups: 40 } },
    ],
    capText: "Up to 25 prospects researched, 10 reviewed, 10 initial outreach messages and 10 follow-ups in 7 days. Longer windows scale the same cumulative ceilings: 50/20/20/20 in 14 days and 100/40/40/40 in 30 days.",
    inputPack: ["service_offered", "ideal_client", "target_market"],
  },
  "airdrop-hunting-operator": {
    windows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { publicWallets: 1, programmes: 10, monitoringBatches: 21 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { publicWallets: 1, programmes: 10, monitoringBatches: 42 } },
      { days: 30, ngn: 20000, usd: 16, caps: { publicWallets: 1, programmes: 20, monitoringBatches: 90 } },
    ],
    capText: "One public wallet, up to 10 programmes and 21 monitoring batches in 7 days. Fourteen days keeps 10 programmes with 42 monitoring batches. Thirty days allows up to 20 programmes and 90 monitoring batches.",
    inputPack: ["ecosystem_preference", "participation_profile", "region_country"],
  },
};
export const CAPACITY = { activeWindows: 5, clientPipeline: 2, scholarshipGrant: 2 };
export function pricingFor(slug) { return OPERATOR_PRICING[slug] || null; }
export function windowFor(slug, days = 7) {
  const pricing = pricingFor(slug);
  return pricing?.windows.find((window) => window.days === Number(days)) || pricing?.windows[0] || null;
}
// Desk-edited catalog prices are authoritative. Caps stay canonical by
// slug and window; only the money comes from the catalog row.
export function windowsForOffer(offer) {
  const pricing = pricingFor(offer?.slug);
  if (!pricing) return [];
  const ngn = [offer.pilotNgn, offer.subNgn?.[0], offer.subNgn?.[1]];
  const usd = [offer.pilotUsd, offer.subUsd?.[0], offer.subUsd?.[1]];
  return pricing.windows.map((window, index) => ({
    ...window,
    ngn: Number.isFinite(Number(ngn[index])) ? Number(ngn[index]) : window.ngn,
    usd: Number.isFinite(Number(usd[index])) ? Number(usd[index]) : window.usd,
  }));
}
export function windowForOffer(offer, days = 7) {
  const windows = windowsForOffer(offer);
  return windows.find((window) => window.days === Number(days)) || windows[0] || windowFor(offer?.slug, days);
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
  "application_email", "profile_links", "account_creation_consent", "identity_documents_status"];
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
