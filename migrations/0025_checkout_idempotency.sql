ALTER TABLE outcome_orders ADD COLUMN checkout_idempotency_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_outcome_orders_checkout_idempotency
  ON outcome_orders(checkout_idempotency_hash)
  WHERE checkout_idempotency_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_outcome_orders_pending_renewal
  ON outcome_orders(parent_order_id, account_id)
  WHERE parent_order_id IS NOT NULL AND account_id IS NOT NULL
    AND payment_status NOT IN ('Successful', 'Free');
