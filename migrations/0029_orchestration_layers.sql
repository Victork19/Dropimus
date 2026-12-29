-- Orchestration layers 3-10 (Victor, 29 Dec 2026): agent lease,
-- item-level work ledger, exact approval binding, proof verification
-- state, inbox loop, buyer-confirmed profile facts, ops alerts.
ALTER TABLE outcome_orders ADD COLUMN lease_expires_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN claim_epoch INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_orders ADD COLUMN last_progress_at TEXT;
ALTER TABLE outcome_batches ADD COLUMN decided_by_account_id TEXT;
ALTER TABLE outcome_batches ADD COLUMN approved_items_hash TEXT;
ALTER TABLE outcome_batches ADD COLUMN approval_expires_at TEXT;
ALTER TABLE outcome_batches ADD COLUMN excluded_item_ids_json TEXT;
ALTER TABLE outcome_proof ADD COLUMN verification_state TEXT;
ALTER TABLE outcome_proof ADD COLUMN submission_id TEXT;
ALTER TABLE outcome_proof ADD COLUMN item_ids_json TEXT;
CREATE TABLE IF NOT EXISTS work_items (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL, batch_id TEXT, item_key TEXT,
  dedupe_key TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'researched',
  title TEXT NOT NULL, destination TEXT, recipient TEXT, source_url TEXT,
  deadline_at TEXT, eligibility_basis TEXT, risk_json TEXT, attachments_json TEXT,
  submission_id TEXT, proof_id TEXT, actor_agent_id TEXT, reason TEXT,
  researched_at TEXT, screened_at TEXT, prepared_at TEXT, approved_at TEXT,
  submitted_at TEXT, replied_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(order_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS idx_work_items_order_stage ON work_items(order_id, stage);
CREATE TABLE IF NOT EXISTS ops_alerts (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, entity_id TEXT NOT NULL, bucket TEXT NOT NULL,
  detail TEXT, notified_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(kind, entity_id, bucket)
);
CREATE TABLE IF NOT EXISTS buyer_profile_facts (
  id TEXT PRIMARY KEY, account_id TEXT, order_id TEXT NOT NULL, fact_key TEXT NOT NULL,
  fact_value TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'proposed',
  confidence TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, decided_at TEXT,
  UNIQUE(order_id, fact_key, fact_value)
);
CREATE TABLE IF NOT EXISTS inbox_events (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL, account_id TEXT, channel TEXT NOT NULL,
  sender TEXT, subject TEXT, body_excerpt TEXT, classification TEXT NOT NULL DEFAULT 'reply',
  status TEXT NOT NULL DEFAULT 'new', dedupe_key TEXT NOT NULL, received_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(order_id, dedupe_key)
);
