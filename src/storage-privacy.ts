// PII in browser storage (loop 2): drafts that can hold personal details
// expire, and logout clears them. Attribution and promo refs are not PII
// and stay. Session storage dies with the tab; local drafts get 7 days.
export const PII_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const PII_SESSION_TTL_MS = 24 * 60 * 60 * 1000
const PII_PREFIXES = ['drp_needs_info_', 'drp_pursuit_drafts', 'drp_selected_pursuit', 'drp_intake_', 'drp_scholarship_intake', 'drp_payment_return', 'vo_status']

export function writeExpiring(storage: Storage, key: string, value: unknown, ttlMs = PII_DRAFT_TTL_MS) {
  try { storage.setItem(key, JSON.stringify({ savedAt: Date.now(), expiresAt: Date.now() + ttlMs, value })) } catch { /* storage unavailable */ }
}
export function readExpiring<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && 'expiresAt' in parsed && 'value' in parsed) {
      if (Number(parsed.expiresAt) <= Date.now()) { storage.removeItem(key); return fallback }
      return parsed.value as T
    }
    // Legacy unstamped draft: keep it once, stamp it now so it expires.
    writeExpiring(storage, key, parsed)
    return parsed as T
  } catch { return fallback }
}
export function clearPiiStorage() {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      for (const key of Object.keys(storage)) {
        if (PII_PREFIXES.some((prefix) => key.startsWith(prefix))) storage.removeItem(key)
      }
    } catch { /* storage unavailable */ }
  }
}
export function sweepExpiredPiiStorage() {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      for (const key of Object.keys(storage)) {
        if (!PII_PREFIXES.some((prefix) => key.startsWith(prefix))) continue
        try {
          const parsed = JSON.parse(storage.getItem(key) || 'null')
          if (parsed && typeof parsed === 'object' && 'expiresAt' in parsed && Number(parsed.expiresAt) <= Date.now()) storage.removeItem(key)
          else if (parsed && typeof parsed === 'object' && !('expiresAt' in parsed)) writeExpiring(storage, key, parsed)
        } catch { storage.removeItem(key) }
      }
    } catch { /* storage unavailable */ }
  }
}
