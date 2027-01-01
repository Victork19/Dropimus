-- D1 rows_read cuts 1 Jan 2027: window-close sweep settled-row
-- exclusion, presence work aggregate cover, batch quality cover,
-- queued-refund reassessment set.
CREATE INDEX IF NOT EXISTS idx_orders_window_close_pending_read ON outcome_orders(due_at, execution_started_at, id) WHERE payment_status = 'Successful' AND window_completed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_agent_work_agent_created_cover_read ON agent_work_events(agent_id, created_at, signal_type, credited_minutes);
CREATE INDEX IF NOT EXISTS idx_batches_agent_status_cover_read ON outcome_batches(agent_id, status, order_id);
CREATE INDEX IF NOT EXISTS idx_orders_refund_queued_read ON outcome_orders(refund_status, due_at, id) WHERE refund_status IN ('queued','failed');
