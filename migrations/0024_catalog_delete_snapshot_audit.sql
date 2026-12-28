-- Victor 28 Dec 2026: hidden catalog entries may be permanently deleted
-- from Desk after explicit confirmation. Referenced orders are never
-- deleted; each carries the full catalog snapshot written before the
-- catalog row is removed. catalog_audit retains the same snapshot.
ALTER TABLE outcome_orders ADD COLUMN catalog_snapshot_json TEXT;
CREATE INDEX IF NOT EXISTS outcome_orders_slug_idx ON outcome_orders(slug, created_at);
CREATE INDEX IF NOT EXISTS catalog_audit_slug_idx ON catalog_audit(slug, created_at);
