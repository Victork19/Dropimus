-- Value P0 backend lane A, 30 Dec 2026.
-- One demand pool, refund operations with buyer status/SLA/clawback,
-- and measured economics stop gates. Runtime ensure paths mirror this
-- for push-only deploys that land before migrations run.
ALTER TABLE outcome_orders ADD COLUMN bachs_charge_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN refund_due_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_orders ADD COLUMN refund_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE outcome_orders ADD COLUMN refund_requested_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN refund_initiated_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN refund_provider_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN refund_reference TEXT;
ALTER TABLE outcome_orders ADD COLUMN refund_sla_due_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN partner_commission_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_orders ADD COLUMN partner_clawback_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_orders ADD COLUMN partner_clawback_status TEXT NOT NULL DEFAULT 'none';

ALTER TABLE delivery_measurements ADD COLUMN fulfilment_minutes REAL CHECK (fulfilment_minutes IS NULL OR fulfilment_minutes >= 0);
ALTER TABLE delivery_measurements ADD COLUMN stage_minutes_json TEXT;
ALTER TABLE delivery_measurements ADD COLUMN partner_commission_minor INTEGER CHECK (partner_commission_minor IS NULL OR partner_commission_minor >= 0);
ALTER TABLE delivery_measurements ADD COLUMN payment_fee_minor INTEGER CHECK (payment_fee_minor IS NULL OR payment_fee_minor >= 0);
ALTER TABLE delivery_measurements ADD COLUMN hard_error_count INTEGER NOT NULL DEFAULT 0 CHECK (hard_error_count >= 0);
ALTER TABLE delivery_measurements ADD COLUMN start_delay_hours REAL CHECK (start_delay_hours IS NULL OR start_delay_hours >= 0);
ALTER TABLE delivery_measurements ADD COLUMN refund_due_minor INTEGER NOT NULL DEFAULT 0 CHECK (refund_due_minor >= 0);

ALTER TABLE capacity_settings ADD COLUMN economics_gate_cleared_at TEXT;
ALTER TABLE capacity_settings ADD COLUMN sales_pause_reason TEXT;

CREATE TABLE IF NOT EXISTS refund_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','initiating','processing','paid','failed','manual_required','cancelled')),
  reason TEXT,
  charge_id TEXT,
  provider_refund_id TEXT,
  provider_reference TEXT UNIQUE,
  environment TEXT CHECK (environment IS NULL OR environment IN ('live','sandbox')),
  is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0,1)),
  sla_due_at TEXT,
  initiated_at TEXT,
  completed_at TEXT,
  error_code TEXT,
  error_detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- One live refund attempt per order. A failed/manual attempt can be
-- retried as a new row; a processing one can never be duplicated.
CREATE UNIQUE INDEX IF NOT EXISTS idx_refund_requests_one_live_per_order
  ON refund_requests(order_id) WHERE status IN ('queued','initiating','processing');
CREATE INDEX IF NOT EXISTS idx_refund_requests_queue_read
  ON refund_requests(status, sla_due_at, created_at);
CREATE INDEX IF NOT EXISTS idx_refund_requests_provider_read
  ON refund_requests(provider_refund_id);
CREATE INDEX IF NOT EXISTS idx_orders_refund_queue_read
  ON outcome_orders(refund_status, refund_sla_due_at)
  WHERE refund_status != 'none';
CREATE INDEX IF NOT EXISTS idx_delivery_measurements_economics_read
  ON delivery_measurements(environment, is_test, completed_at DESC);
