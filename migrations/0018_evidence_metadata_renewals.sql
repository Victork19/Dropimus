-- Real proof infrastructure and buyer renewals (Victor, 28 Dec 2026).
-- Evidence records carry the file facts a buyer needs to inspect them:
-- name, MIME type, byte size, thumbnail, source receipt label/time and
-- an optional content hash. All nullable so historical proof stays valid.
ALTER TABLE outcome_proof ADD COLUMN file_name TEXT;
ALTER TABLE outcome_proof ADD COLUMN mime_type TEXT;
ALTER TABLE outcome_proof ADD COLUMN file_size_bytes INTEGER;
ALTER TABLE outcome_proof ADD COLUMN thumbnail_url TEXT;
ALTER TABLE outcome_proof ADD COLUMN source_label TEXT;
ALTER TABLE outcome_proof ADD COLUMN source_captured_at TEXT;
ALTER TABLE outcome_proof ADD COLUMN content_sha256 TEXT;

-- A renewal is a new paid 7-day order linked to the pursuit it extends.
-- History, batches and evidence from the earlier window are preserved.
ALTER TABLE outcome_orders ADD COLUMN parent_order_id TEXT;
CREATE INDEX IF NOT EXISTS outcome_orders_parent_idx
  ON outcome_orders(parent_order_id, created_at DESC);
