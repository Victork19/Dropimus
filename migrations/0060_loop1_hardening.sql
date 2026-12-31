-- Recursive loop 1 hardening (31 Dec 2026).
--
-- New columns (outcome_orders.pending_token_hash, token_expires_at,
-- collected_minor; scholarship_orders.collected_minor;
-- payment_events.status, claimed_at, processed_at;
-- execution_waitlist.notified_at) are added by PRAGMA-guarded runtime
-- ensure functions, never by bare ALTER TABLE here: SQLite has no
-- ADD COLUMN IF NOT EXISTS and a push-only deploy runs the runtime
-- ensure before migrations, so re-adding a column would block the
-- deploy (the 0056 scar, same rule as 0059).
CREATE TABLE IF NOT EXISTS support_cases (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  order_id TEXT,
  email TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_support_cases_status
  ON support_cases(status, created_at);
CREATE INDEX IF NOT EXISTS idx_support_cases_account
  ON support_cases(account_id, created_at);
