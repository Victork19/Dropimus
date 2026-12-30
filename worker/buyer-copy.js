// Buyer surfaces never expose internal strategy names or stale approval
// promises. Stored agent text is scrubbed at the buyer boundary so old
// records heal without rewriting audit history.
const REPLACEMENTS = [
  [/\bFirstSeen\s+public-first\s*:\s*/gi, ""],
  [/\bFirstSeen\s+public-first\b/gi, "no-account routes first"],
  [/\bFirstSeen\b/gi, ""],
  [/\bpublic-first\b/gi, "no-account first"],
  [/\bNothing sends without (?:your approval|approval|you)\.?/gi, "Public no-login work inside your brief proceeds automatically. Account, signing, spending, legal or outside-brief steps pause for you."],
  [/\bNothing sends in your name until you approve the exact batch(?: in your dashboard)?\.?/gi, "Public no-login work inside your brief proceeds automatically. Account, signing, spending, legal or outside-brief steps pause for you."],
  [/\bNothing sends in your name, and no money decision is made for you, until you approve that batch(?: in your dashboard at app\.dropimus\.com)?\.?/gi, "Public no-login work inside your brief proceeds automatically. No money decision is made for you. Account, signing, spending, legal or outside-brief steps pause for you."],
  [/\bapproval gate\b/gi, "standing authorization"],
  [/\bapproved public no-login item/gi, "public no-login item"],
  [/\bsubmits immediately after approval\b/gi, "submits under standing authorization"],
  [/\bafter buyer approval\b/gi, "under standing authorization"],
  [/\bbefore buyer approval\b/gi, "before a buyer decision is needed"],
  [/\s{2,}/g, " "],
  [/\s+([,.;:])/g, "$1"],
];

export function scrubBuyerText(value) {
  if (typeof value !== "string") return value;
  let out = value;
  for (const [pattern, replacement] of REPLACEMENTS) out = out.replace(pattern, replacement);
  return out.trim();
}

export function scrubBuyerValue(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value;
  if (typeof value === "string") return scrubBuyerText(value);
  if (Array.isArray(value)) return value.map((item) => scrubBuyerValue(item, depth + 1));
  if (typeof value !== "object") return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === "publicFirst") {
      const summary = scrubBuyerValue(item, depth + 1);
      if (summary && typeof summary === "object") delete summary.policy;
      out.noAccountSummary = summary;
      continue;
    }
    out[key] = scrubBuyerValue(item, depth + 1);
  }
  return out;
}

export const BUYER_FORBIDDEN_COPY = /FirstSeen|public-first|Nothing sends without|nothing sends in your name until you approve/i;
