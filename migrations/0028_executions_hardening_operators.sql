-- Executions rename support, core hardening and internal operator ledger.
-- Apply before deploying the matching Worker. Runtime ensure* helpers are
-- idempotent for older databases, but this migration is the explicit record.
-- Slugs, API paths and historical order names are intentionally preserved.

ALTER TABLE outcome_batches ADD COLUMN items_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE outcome_batches ADD COLUMN items_hash TEXT;
ALTER TABLE outcome_batches ADD COLUMN input_pack_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE outcome_proof ADD COLUMN batch_id TEXT;
ALTER TABLE outcome_proof ADD COLUMN verified_at TEXT;

ALTER TABLE outcome_orders ADD COLUMN checkout_payload_hash TEXT;
ALTER TABLE outcome_orders ADD COLUMN attribution_ref TEXT;
ALTER TABLE outcome_orders ADD COLUMN attribution_source TEXT;
ALTER TABLE outcome_orders ADD COLUMN input_pack_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE outcome_orders ADD COLUMN attribution_operator_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN executing_operator_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN compensation_kind TEXT;
ALTER TABLE outcome_orders ADD COLUMN compensation_operator_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN executing_rate_bps INTEGER;
ALTER TABLE outcome_orders ADD COLUMN referral_rate_bps INTEGER;
ALTER TABLE outcome_orders ADD COLUMN compensation_rate_bps INTEGER;
ALTER TABLE outcome_orders ADD COLUMN compensation_snapshot_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN completed_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN acquired_by_operator_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN assigned_to_operator_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN completed_by_operator_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN assignment_fallback_reason TEXT;
ALTER TABLE outcome_orders ADD COLUMN allocation_basis TEXT;

ALTER TABLE outcome_checkout_sessions ADD COLUMN checkout_url TEXT;
ALTER TABLE outcome_checkout_sessions ADD COLUMN expires_at TEXT;
ALTER TABLE payments ADD COLUMN checkout_url TEXT;
ALTER TABLE payments ADD COLUMN expires_at TEXT;

CREATE TABLE IF NOT EXISTS capacity_reservations (
  order_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_capacity_reservations_expiry
  ON capacity_reservations(expires_at);

CREATE TABLE IF NOT EXISTS execution_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  slug TEXT NOT NULL,
  attribution_ref TEXT,
  order_id TEXT,
  currency TEXT,
  amount_minor INTEGER,
  environment TEXT,
  is_test INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_execution_events_slug_ref_type
  ON execution_events(slug, attribution_ref, event_type, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_execution_events_order_type
  ON execution_events(order_id, event_type)
  WHERE order_id IS NOT NULL AND event_type IN ('checkout_start', 'purchase');

CREATE TABLE IF NOT EXISTS buyer_document_uploads (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  account_id TEXT,
  storage_key TEXT NOT NULL,
  file_name TEXT,
  mime_type TEXT,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  content_sha256 TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_buyer_document_uploads_order
  ON buyer_document_uploads(order_id, created_at);

CREATE TABLE IF NOT EXISTS buyer_messages (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  account_id TEXT,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_buyer_messages_order
  ON buyer_messages(order_id, created_at);

-- Internal operator identity. No operator dashboard and no public
-- commission promise. Compensation is mutually exclusive per order:
-- executing operator OR referral operator, never both. acquired_by,
-- assigned_to and completed_by are separate facts. Allocations use gross
-- before costs, fees, refunds and deductions.
CREATE TABLE IF NOT EXISTS operators (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  attribution_ref TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  executing_rate_bps INTEGER NOT NULL DEFAULT 7000,
  referral_rate_bps INTEGER NOT NULL DEFAULT 1500,
  agreement_status TEXT NOT NULL DEFAULT 'none',
  agreement_note TEXT,
  approved_capabilities_json TEXT NOT NULL DEFAULT '[]',
  availability_status TEXT NOT NULL DEFAULT 'available',
  capacity_windows INTEGER NOT NULL DEFAULT 5,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS operator_agents (
  agent_id TEXT PRIMARY KEY,
  operator_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_operator_agents_operator
  ON operator_agents(operator_id);

CREATE TABLE IF NOT EXISTS execution_ledger (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE,
  operator_id TEXT,
  kind TEXT NOT NULL,
  currency TEXT NOT NULL,
  gross_minor INTEGER NOT NULL DEFAULT 0,
  refund_minor INTEGER NOT NULL DEFAULT 0,
  net_minor INTEGER NOT NULL DEFAULT 0,
  rate_bps INTEGER NOT NULL DEFAULT 0,
  operator_share_minor INTEGER NOT NULL DEFAULT 0,
  dropimus_share_minor INTEGER NOT NULL DEFAULT 0,
  paid_minor INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'accrued',
  acquired_by_operator_id TEXT,
  assigned_to_operator_id TEXT,
  completed_by_operator_id TEXT,
  allocation_basis TEXT NOT NULL DEFAULT 'gross_before_costs_fees_refunds_deductions',
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_execution_ledger_operator
  ON execution_ledger(operator_id, currency, status);

CREATE TABLE IF NOT EXISTS operator_settlements (
  id TEXT PRIMARY KEY,
  operator_id TEXT NOT NULL,
  currency TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  method TEXT,
  reference TEXT,
  note TEXT,
  created_by TEXT NOT NULL DEFAULT 'victor-desk',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_operator_settlement_reference
  ON operator_settlements(operator_id, currency, reference)
  WHERE reference IS NOT NULL AND reference != '';

CREATE TABLE IF NOT EXISTS operator_settlement_allocations (
  id TEXT PRIMARY KEY,
  settlement_id TEXT NOT NULL,
  ledger_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_operator_settlement_allocations_settlement
  ON operator_settlement_allocations(settlement_id);

ALTER TABLE buyer_accounts ADD COLUMN attribution_ref TEXT;
ALTER TABLE buyer_accounts ADD COLUMN attribution_operator_id TEXT;
ALTER TABLE buyer_accounts ADD COLUMN attribution_source TEXT;
ALTER TABLE buyer_accounts ADD COLUMN attributed_at TEXT;

-- Legacy free windows need a start time for expiry and capacity maths.
UPDATE outcome_orders
SET paid_at = COALESCE(paid_at, created_at)
WHERE payment_status = 'Free' AND paid_at IS NULL;
