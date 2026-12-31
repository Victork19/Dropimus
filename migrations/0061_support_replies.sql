-- Loop 2: buyer-visible support reply thread.
-- support_cases.scholarship_order_id, buyer_last_read_at and
-- desk_last_read_at are added by the PRAGMA-guarded runtime ensure in
-- worker/executions.js, never bare ALTER TABLE here (push-only deploy
-- scar, same rule as 0059 and 0060).
CREATE TABLE IF NOT EXISTS support_case_replies (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  author TEXT NOT NULL,
  message TEXT NOT NULL,
  buyer_visible INTEGER NOT NULL DEFAULT 1,
  email_status TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_support_replies_case
  ON support_case_replies(case_id, created_at);
