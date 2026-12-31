-- Audit gaps (31 Dec 2026): proof_ready capacity clears only on an
-- evidenced window completion, and a submission_id binds globally to
-- exactly one order item.
--
-- window_completed_at is the only marker that clears a proof_ready
-- order from the one capacity pool. It is stamped when proof closes
-- the window, or when the window-close sweep assesses an ended
-- window. A stored proof_ready status alone never frees a place.
-- Runtime code tolerates this column being absent before the
-- migration lands by counting every proof_ready order as consuming
-- (the safe direction), and never adds the column itself, so this
-- ALTER cannot collide with a runtime ensure (0056 scar).
ALTER TABLE outcome_orders ADD COLUMN window_completed_at TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_proof_ready_window_completed
  ON outcome_orders(status, window_completed_at)
  WHERE status = 'proof_ready';
-- Backfill only evidenced completions: a delivery measurement that
-- recorded window completion. Unexplained proof_ready rows stay
-- consuming until the sweep assesses them.
UPDATE outcome_orders
SET window_completed_at = (
  SELECT m.completed_at FROM delivery_measurements m
  WHERE m.order_id = outcome_orders.id AND m.completed_at IS NOT NULL)
WHERE status = 'proof_ready' AND window_completed_at IS NULL
  AND EXISTS (SELECT 1 FROM delivery_measurements m
    WHERE m.order_id = outcome_orders.id AND m.completed_at IS NOT NULL);

-- Global submission-id registry: one receipt id, one order, one item,
-- across every order. Proof recording claims ids here in the same
-- atomic batch as the proof row, so concurrent reuse rolls back.
CREATE TABLE IF NOT EXISTS submission_id_registry (
  submission_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  proof_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_submission_registry_order
  ON submission_id_registry(order_id, item_id);
-- Backfill from existing bound proof. Only submission_id and
-- item_ids_json exist in the migration chain; proof_kind and
-- submission_ids_json are runtime-ensure columns (0063 scar rule),
-- so the runtime registry ensure completes the per-item backfill
-- when those columns are present. First binding wins on historical
-- duplicates; later proof reusing the id is refused at record time.
INSERT OR IGNORE INTO submission_id_registry (submission_id, order_id, item_id, proof_id)
SELECT submission_id, order_id,
  COALESCE(json_extract(item_ids_json, '$[0]'), ''), id
FROM outcome_proof
WHERE submission_id IS NOT NULL AND submission_id != '';
