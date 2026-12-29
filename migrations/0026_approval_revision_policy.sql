ALTER TABLE outcome_orders ADD COLUMN revision_epoch INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_batches ADD COLUMN revision_epoch INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_batches ADD COLUMN decision_source TEXT;
ALTER TABLE outcome_batches ADD COLUMN decision_reason TEXT;
