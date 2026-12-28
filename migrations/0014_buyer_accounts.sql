-- Buyer accounts + dashboard (Victor 28 Dec 2026). Paid order ->
-- confirmation link (single use, 72h, hash only) -> create password ->
-- email + password login -> dashboard. Existing orders preserved and
-- linked by email on setup/login.
CREATE TABLE IF NOT EXISTS buyer_accounts (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL, password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS buyer_sessions (
  token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES buyer_accounts(id),
  expires_at TEXT NOT NULL, revoked_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS buyer_setup_tokens (
  token_hash TEXT PRIMARY KEY, order_id TEXT NOT NULL, email TEXT NOT NULL,
  expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE outcome_orders ADD COLUMN account_id TEXT;
