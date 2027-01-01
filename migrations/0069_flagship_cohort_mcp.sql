-- Flagship controlled cohort + MCP credential hardening (1 Jan 2027).
-- Runtime ensures mirror these tables/columns for push-only deploys.
CREATE TABLE IF NOT EXISTS flagship_cohort_feedback (
  order_id TEXT PRIMARY KEY, slug TEXT NOT NULL, customer_key TEXT,
  would_buy_again INTEGER CHECK (would_buy_again IS NULL OR would_buy_again IN (0,1)),
  referral_status TEXT NOT NULL DEFAULT 'none' CHECK (referral_status IN ('none','invited','referred_paid','declined')),
  upgrade_status TEXT NOT NULL DEFAULT 'none' CHECK (upgrade_status IN ('none','interested','upgraded','declined')),
  case_study_permission INTEGER NOT NULL DEFAULT 0 CHECK (case_study_permission IN (0,1)),
  case_study_status TEXT NOT NULL DEFAULT 'not_requested' CHECK (case_study_status IN ('not_requested','permission_granted','draft','approved','published','declined')),
  buyer_quote TEXT, outcome_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_flagship_feedback_slug ON flagship_cohort_feedback(slug, case_study_status);
CREATE TABLE IF NOT EXISTS flagship_incidents (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('privacy','payment')),
  order_id TEXT, slug TEXT, contained INTEGER NOT NULL DEFAULT 0 CHECK (contained IN (0,1)),
  summary TEXT NOT NULL, contained_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_flagship_incidents_contained ON flagship_incidents(contained, kind, created_at);
ALTER TABLE delivery_measurements ADD COLUMN support_rate_minor_per_minute INTEGER;
ALTER TABLE delivery_measurements ADD COLUMN fulfilment_cost_minor INTEGER;
ALTER TABLE delivery_measurements ADD COLUMN fulfilment_cost_currency TEXT;
ALTER TABLE delivery_measurements ADD COLUMN blocked_count INTEGER;
ALTER TABLE delivery_measurements ADD COLUMN blocked_reasons_json TEXT;
ALTER TABLE agent_credentials ADD COLUMN key_id TEXT;
ALTER TABLE agent_credentials ADD COLUMN environment TEXT NOT NULL DEFAULT 'production';
ALTER TABLE agent_credentials ADD COLUMN audience TEXT;
ALTER TABLE agent_credentials ADD COLUMN tool_scopes_json TEXT;
ALTER TABLE agent_credentials ADD COLUMN expires_at TEXT;
ALTER TABLE agent_credentials ADD COLUMN revoked_reason TEXT;
ALTER TABLE agent_credentials ADD COLUMN credential_epoch INTEGER NOT NULL DEFAULT 1;
ALTER TABLE agent_credentials ADD COLUMN rate_limit_per_minute INTEGER;
ALTER TABLE agent_credentials ADD COLUMN external_operator INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS mcp_idempotency (
  agent_id TEXT NOT NULL, tool_name TEXT NOT NULL, idempotency_key_hash TEXT NOT NULL,
  payload_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, tool_name, idempotency_key_hash)
);
CREATE INDEX IF NOT EXISTS idx_mcp_idempotency_expiry ON mcp_idempotency(expires_at);
CREATE TABLE IF NOT EXISTS agent_tombstones (
  agent_id TEXT PRIMARY KEY, deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reason TEXT
);
