-- Public no-login permitted by default (Victor explicit policy, 30 Dec 2026).
-- Public routes submit through the browser cursor without a permission
-- hunt, unknown terms included. Only explicit prohibition, CAPTCHA,
-- legal declaration, signing, spend or restricted identity/account steps
-- stop an item. Submission permission is separated from the sale
-- guarantee: guaranteed supply still needs evidenced, permitted,
-- unexpired routes. Sandbox simulated receipts live in existing batch
-- and proof rows, labelled SANDBOX SIMULATED, and never enter the
-- supply ledger or real paid proof.
PRAGMA foreign_keys = OFF;

CREATE TABLE permission_routes_new (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  employer_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  role_scope TEXT,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('mcp','api','email','form','ats_partner','handover')),
  endpoint_url TEXT,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'blocked' CHECK (status IN ('launchable','restricted','blocked')),
  terms_status TEXT NOT NULL DEFAULT 'unknown' CHECK (terms_status IN ('permitted','conditional','unknown','prohibited')),
  permission_basis TEXT NOT NULL DEFAULT 'unknown' CHECK (permission_basis IN ('explicit_agent_route','written_employer_permission','public_posting_instruction','unknown','prohibited')),
  employer_permission_ref TEXT,
  evidence_captured_at TEXT,
  evidence_expires_at TEXT,
  last_verified_at TEXT,
  verification_method TEXT,
  buyer_action_required INTEGER NOT NULL DEFAULT 1 CHECK (buyer_action_required IN (0,1)),
  buyer_action TEXT,
  buyer_action_window_minutes INTEGER CHECK (buyer_action_window_minutes IS NULL OR buyer_action_window_minutes > 0),
  per_buyer_cap INTEGER NOT NULL DEFAULT 1 CHECK (per_buyer_cap > 0),
  per_buyer_window_days INTEGER CHECK (per_buyer_window_days IS NULL OR per_buyer_window_days > 0),
  rate_cap_per_day INTEGER CHECK (rate_cap_per_day IS NULL OR rate_cap_per_day > 0),
  constraints_json TEXT NOT NULL DEFAULT '[]',
  data_fields_json TEXT NOT NULL DEFAULT '[]',
  retention_note TEXT,
  revocation_contact TEXT,
  revoked_at TEXT,
  next_review_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  access_scenario TEXT NOT NULL DEFAULT 'account_based' CHECK (access_scenario IN ('public_no_login','account_based','restricted_identity')),
  -- Explicit prohibition always blocks.
  CHECK (terms_status != 'prohibited' OR status = 'blocked'),
  CHECK (permission_basis != 'prohibited' OR status = 'blocked'),
  -- Public no-login, no buyer step: launchable by default, unknown
  -- terms included. It counts toward the guaranteed sale floor only
  -- when evidenced, which runtime supply computes, not this status.
  CHECK (status != 'launchable' OR (
    buyer_action_required = 0
    AND terms_status != 'conditional'
    AND revoked_at IS NULL
    AND (access_scenario = 'public_no_login' OR (
      terms_status = 'permitted'
      AND permission_basis IN ('explicit_agent_route','written_employer_permission','public_posting_instruction')
      AND evidence_url IS NOT NULL
      AND evidence_expires_at IS NOT NULL
    ))
  )),
  -- Restricted means a named buyer step or conditional terms.
  CHECK (status != 'restricted' OR (buyer_action_required = 1 OR terms_status = 'conditional'))
);

INSERT INTO permission_routes_new (
  id, category, employer_name, role_title, role_scope, channel_type,
  endpoint_url, evidence_url, status, terms_status, permission_basis,
  employer_permission_ref, evidence_captured_at, evidence_expires_at,
  last_verified_at, verification_method, buyer_action_required,
  buyer_action, buyer_action_window_minutes, per_buyer_cap,
  per_buyer_window_days, rate_cap_per_day, constraints_json,
  data_fields_json, retention_note, revocation_contact, revoked_at,
  next_review_at, created_at, updated_at, access_scenario
)
SELECT
  id, category, employer_name, role_title, role_scope, channel_type,
  endpoint_url, evidence_url, status, terms_status, permission_basis,
  employer_permission_ref, evidence_captured_at, evidence_expires_at,
  last_verified_at, verification_method, buyer_action_required,
  buyer_action, buyer_action_window_minutes, per_buyer_cap,
  per_buyer_window_days, rate_cap_per_day, constraints_json,
  data_fields_json, retention_note, revocation_contact, revoked_at,
  next_review_at, created_at, updated_at,
  CASE WHEN id IN ('we-the-flywheel-operating-partner-nigeria','locin-growth-engineer','nimblebrain-careers-mcp')
    THEN 'public_no_login' ELSE 'account_based' END
FROM permission_routes;

DROP TABLE permission_routes;
ALTER TABLE permission_routes_new RENAME TO permission_routes;
CREATE INDEX IF NOT EXISTS idx_permission_routes_category_status ON permission_routes(category, status, evidence_expires_at);

PRAGMA foreign_keys = ON;
