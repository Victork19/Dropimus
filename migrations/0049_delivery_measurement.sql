-- Per-order paid-delivery measurement. Null cost means unknown, never zero.
CREATE TABLE IF NOT EXISTS delivery_measurements (
  order_id TEXT PRIMARY KEY,
  environment TEXT CHECK (environment IN ('live','sandbox')),
  is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0,1)),
  checkout_created_at TEXT,
  payment_verified_at TEXT,
  brief_accepted_at TEXT,
  agent_claimed_at TEXT,
  batch_prepared_at TEXT,
  proof_recorded_at TEXT,
  evidence_viewed_at TEXT,
  completed_at TEXT,
  floor_met INTEGER CHECK (floor_met IS NULL OR floor_met IN (0,1)),
  token_input INTEGER CHECK (token_input IS NULL OR token_input >= 0),
  token_output INTEGER CHECK (token_output IS NULL OR token_output >= 0),
  token_cost_minor INTEGER CHECK (token_cost_minor IS NULL OR token_cost_minor >= 0),
  token_cost_currency TEXT,
  support_minutes REAL CHECK (support_minutes IS NULL OR support_minutes >= 0),
  refund_minor INTEGER NOT NULL DEFAULT 0 CHECK (refund_minor >= 0),
  renewal_order_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_delivery_measurements_env_completed ON delivery_measurements(environment,is_test,completed_at);
CREATE TABLE IF NOT EXISTS delivery_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('checkout_created','payment_verified','brief_accepted','agent_claimed','batch_prepared','proof_recorded','evidence_viewed','support_started','support_ended','refund_recorded','window_completed','renewal_paid')),
  environment TEXT CHECK (environment IN ('live','sandbox')),
  is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0,1)),
  idempotency_key TEXT NOT NULL UNIQUE,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_delivery_events_order ON delivery_events(order_id,occurred_at);
CREATE TRIGGER IF NOT EXISTS delivery_events_no_update BEFORE UPDATE ON delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS delivery_events_no_delete BEFORE DELETE ON delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END;
