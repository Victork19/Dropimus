-- Scholarship bundle hardening, 30 Dec 2026.
-- Buyer-facing database is the clean 1,465 records in
-- worker/scholarship-data.js. 83 weaker-verification or
-- historical-closed-evidence records are held for recheck and are
-- not counted, searched, demoed or sold.
-- Partner codes can be labelled internal_test so attribution proofs
-- never read as a real partner. Fulfilment minutes are tracked per
-- paid bundle order across the eight fixed stages; total is
-- recomputed server-side on every write.
ALTER TABLE scholarship_partner_codes ADD COLUMN kind TEXT NOT NULL DEFAULT 'partner';
CREATE TABLE IF NOT EXISTS scholarship_fulfilment_minutes (
  order_id TEXT PRIMARY KEY, intake_minutes INTEGER NOT NULL DEFAULT 0,
  matching_minutes INTEGER NOT NULL DEFAULT 0, recheck_minutes INTEGER NOT NULL DEFAULT 0,
  application_minutes INTEGER NOT NULL DEFAULT 0, essay_minutes INTEGER NOT NULL DEFAULT 0,
  submission_minutes INTEGER NOT NULL DEFAULT 0, revision_minutes INTEGER NOT NULL DEFAULT 0,
  support_minutes INTEGER NOT NULL DEFAULT 0, total_minutes INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '', recorded_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Integration: the bundle is a Scholarship Pursuit execution scope.
-- Purchase creates a linked outcome_orders execution order; the
-- entitlement points at that order so database access, saved routes,
-- top-10 workflows, decisions and proof share one dashboard order.
ALTER TABLE scholarship_orders ADD COLUMN execution_order_id TEXT;
ALTER TABLE scholarship_orders ADD COLUMN top_match_ids_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE scholarship_entitlements ADD COLUMN execution_order_id TEXT;
ALTER TABLE scholarship_feasibility ADD COLUMN top_match_ids_json TEXT NOT NULL DEFAULT '[]';
