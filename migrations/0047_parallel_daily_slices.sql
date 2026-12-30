-- Daily slices run in parallel. One open item never freezes the order.
DROP INDEX IF EXISTS outcome_batches_open_idx;
CREATE INDEX IF NOT EXISTS outcome_batches_open_idx ON outcome_batches(order_id, status);
