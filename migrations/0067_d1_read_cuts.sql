-- D1 rows_read cuts 31 Dec 2026
CREATE INDEX IF NOT EXISTS idx_orders_created_queue_read ON outcome_orders(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_agent_work_agent_signal_time_read ON agent_work_events(agent_id, signal_type, created_at DESC, order_id);
CREATE INDEX IF NOT EXISTS idx_health_events_agent_recent_read ON agent_health_events(agent_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_batches_status_prepared_read ON outcome_batches(status, prepared_at, order_id);
CREATE INDEX IF NOT EXISTS idx_supply_ledger_occurred_read ON supply_ledger(occurred_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_orders_email_lower_read ON outcome_orders(lower(email), id);
CREATE INDEX IF NOT EXISTS idx_proof_submission_id_read ON outcome_proof(submission_id) WHERE submission_id IS NOT NULL AND submission_id != '';
CREATE INDEX IF NOT EXISTS idx_work_items_submission_id_read ON work_items(submission_id) WHERE submission_id IS NOT NULL AND submission_id != '';
