-- Email login codes: 6 digits, 10 minute expiry, single use, max 5
-- attempts, hash only stored. Password login remains available.
CREATE TABLE IF NOT EXISTS buyer_login_codes (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
