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
    inputPack: ["cv_or_profile", "target_roles", "locations", "constraints"],
  },
  "scholarship-operator": {
    windows: [
      { days: 7, ngn: 7500, usd: 6, caps: { researched: 15, screened: 5, prepared: 3 } },
      { days: 14, ngn: 13500, usd: 10.8, caps: { researched: 30, screened: 10, prepared: 6 } },
      { days: 30, ngn: 22500, usd: 18, caps: { researched: 60, screened: 20, prepared: 12 } },
    ],
    capText: "Up to 15 scholarships researched, 5 screened for eligibility and 3 applications prepared in 7 days. Longer windows scale the same cumulative ceilings: 30/10/6 in 14 days and 60/20/12 in 30 days.",
    inputPack: ["profile", "documents", "study_goals", "countries_fields"],
  },
  "grant-hunter-operator": {
    windows: [
      { days: 7, ngn: 10000, usd: 8, caps: { researched: 10, screened: 3, prepared: 2 } },
      { days: 14, ngn: 18000, usd: 14.4, caps: { researched: 20, screened: 6, prepared: 4 } },
      { days: 30, ngn: 30000, usd: 24, caps: { researched: 40, screened: 12, prepared: 8 } },
    ],
    capText: "Up to 10 grants researched, 3 screened for fit and 2 applications prepared in 7 days. Longer windows scale the same cumulative ceilings: 20/6/4 in 14 days and 40/12/8 in 30 days.",
    inputPack: ["project_profile", "funding_need", "eligibility_documents", "budget"],
  },
  "client-acquisition-operator": {
    windows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { researched: 25, reviewed: 10, initialOutreach: 10, followups: 10 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { researched: 50, reviewed: 20, initialOutreach: 20, followups: 20 } },
      { days: 30, ngn: 20000, usd: 16, caps: { researched: 100, reviewed: 40, initialOutreach: 40, followups: 40 } },
    ],
    capText: "Up to 25 prospects researched, 10 reviewed, 10 initial outreach messages and 10 follow-ups in 7 days. Longer windows scale the same cumulative ceilings: 50/20/20/20 in 14 days and 100/40/40/40 in 30 days.",
    inputPack: ["offer", "ideal_client", "channel", "proof_or_assets"],
  },
  "airdrop-hunting-operator": {
    windows: [
      { days: 7, ngn: 6500, usd: 5.2, caps: { publicWallets: 1, programmes: 10, monitoringBatches: 21 } },
      { days: 14, ngn: 12000, usd: 9.6, caps: { publicWallets: 1, programmes: 10, monitoringBatches: 42 } },
      { days: 30, ngn: 20000, usd: 16, caps: { publicWallets: 1, programmes: 20, monitoringBatches: 90 } },
    ],
    capText: "One public wallet, up to 10 programmes and 21 monitoring batches in 7 days. Fourteen days keeps 10 programmes with 42 monitoring batches. Thirty days allows up to 20 programmes and 90 monitoring batches.",
    inputPack: ["public_wallet", "chains", "risk_limits", "task_limits"],
  },
};
export const CAPACITY = { activeWindows: 5, clientPipeline: 2, scholarshipGrant: 2 };
export function pricingFor(slug) { return OPERATOR_PRICING[slug] || null; }
export function windowFor(slug, days = 7) {
  const pricing = pricingFor(slug);
  return pricing?.windows.find((window) => window.days === Number(days)) || pricing?.windows[0] || null;
}
export function validateInputPack(slug, inputPack) {
  const required = pricingFor(slug)?.inputPack || [];
  const pack = inputPack && typeof inputPack === "object" && !Array.isArray(inputPack) ? inputPack : {};
  const clean = {};
  const missing = [];
  for (const key of required) {
    const value = String(pack[key] || "").trim().slice(0, 2000);
    clean[key] = value;
    if (value.length < 3) missing.push(key);
  }
  const serialized = JSON.stringify(clean);
  if (/seed phrase|private key|mnemonic/i.test(serialized)) {
    return { ok: false, missing, clean, error: "Never put a seed phrase, private key or mnemonic in Dropimus. Public wallet address only." };
  }
  return { ok: missing.length === 0, missing, clean,
    error: missing.length ? `Complete the input pack before checkout: ${missing.join(", ").replaceAll("_", " ")}.` : null };
}
