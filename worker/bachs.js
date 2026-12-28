// Shared Bachs environment routing for outcome and Desk invoice checkout.
//
// Bachs keys are environment-bound: sandbox keys (sk_sandbox_...) only
// authenticate against sandbox-api.bachs.io and live keys (sk_live_...)
// only against api.bachs.io. Sending a sandbox key to the live host is
// an HTTP 401 even though the secret is present, which is why "configured"
// must never be reported as "valid" or "ready".
//
// The key value itself is never returned in errors or health detail;
// only its recognised environment is exposed.

export function normalizeBachsApiKey(value) {
  let text = String(value ?? "").trim();
  // Secrets pasted into a dashboard sometimes arrive wrapped in matching
  // quotes. Strip one matching pair, then trim again. Interior content
  // is never altered.
  if (text.length >= 2) {
    const first = text[0];
    const last = text[text.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      text = text.slice(1, -1).trim();
    }
  }
  return text;
}

export function resolveBachsConfig(env) {
  const apiKey = normalizeBachsApiKey(env?.BACHS_API_KEY);
  if (!apiKey) {
    return {
      ok: false,
      code: "bachs-not-configured",
      status: 503,
      environment: null,
      error: "Payment provider is not configured on this deployment (BACHS_API_KEY missing).",
    };
  }
  if (apiKey.startsWith("sk_sandbox_")) {
    return {
      ok: true,
      apiKey,
      environment: "sandbox",
      baseUrl: "https://sandbox-api.bachs.io",
      checkoutSessionsUrl: "https://sandbox-api.bachs.io/v1/checkout-sessions",
    };
  }
  if (apiKey.startsWith("sk_live_")) {
    return {
      ok: true,
      apiKey,
      environment: "live",
      baseUrl: "https://api.bachs.io",
      checkoutSessionsUrl: "https://api.bachs.io/v1/checkout-sessions",
    };
  }
  return {
    ok: false,
    code: "bachs-unknown-key-environment",
    status: 503,
    environment: null,
    error: "BACHS_API_KEY is present but its Bachs environment cannot be recognised. Use a sandbox key beginning sk_sandbox_ or a live key beginning sk_live_.",
  };
}

// Presence and recognised prefix only. Bachs has not accepted anything
// yet, so this is explicitly unverified, never "connected" or "ready".
export function bachsHealth(env) {
  const config = resolveBachsConfig(env);
  if (config.ok) {
    return { bachs: "configured-unverified", bachs_environment: config.environment, bachs_verified: false };
  }
  return {
    bachs: config.code === "bachs-not-configured" ? "missing" : "invalid-key-format",
    bachs_environment: null,
    bachs_verified: false,
  };
}
