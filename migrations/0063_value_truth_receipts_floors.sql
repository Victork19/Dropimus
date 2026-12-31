-- Value fixes (31 Dec 2026): receipt invariant, distinct floor stages,
-- window-close refund sweep. No pricing change.
--
-- New columns (outcome_proof.proof_kind, submission_source,
-- submission_ids_json; work_items.qualified_at,
-- eligibility_checked_at, monitoring_at) are added by the
-- PRAGMA-guarded runtime ensure in worker/orchestration.js, never by
-- bare ALTER TABLE here: SQLite has no ADD COLUMN IF NOT EXISTS and a
-- push-only deploy runs the runtime ensure before migrations, so
-- re-adding a column would block the deploy (the 0056 scar, same rule
-- as 0059 and 0060).
CREATE INDEX IF NOT EXISTS idx_orders_window_close_refund_sweep
  ON outcome_orders(payment_status, refund_status, due_at)
  WHERE payment_status = 'Successful';
