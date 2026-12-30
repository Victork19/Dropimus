-- Public no-login permitted by default (Victor explicit policy, 30 Dec 2026).
-- Public routes submit through the browser cursor without a permission
-- hunt, unknown terms included. Only explicit prohibition, CAPTCHA,
-- legal declaration, signing, spend or restricted identity/account steps
-- stop an item. Submission permission is separated from the sale
-- guarantee: guaranteed supply still needs evidenced, permitted,
-- unexpired routes. Sandbox simulated receipts live in existing batch
-- and proof rows, labelled SANDBOX SIMULATED, and never enter the
-- supply ledger or real paid proof.
--
-- Additive only. The first version of this migration rebuilt
-- permission_routes with DROP TABLE, which Cloudflare D1 refuses:
-- D1 always enforces foreign keys and ignores PRAGMA foreign_keys,
-- and permission_route_evidence, supply_ledger and
-- supply_gate_decisions reference permission_routes(id) with live
-- rows. That failed every Workers Build from 128084a onward and
-- froze production on the site-registry deploy. Runtime code never
-- inserts permission_routes rows (seed routes live in
-- worker/permission-registry.js and merge over DB rows), and the
-- public-default policy is enforced in code, so the schema change
-- needed here is only the access_scenario column.
ALTER TABLE permission_routes
  ADD COLUMN access_scenario TEXT NOT NULL DEFAULT 'account_based'
  CHECK (access_scenario IN ('public_no_login','account_based','restricted_identity'));

UPDATE permission_routes
SET access_scenario = 'public_no_login'
WHERE id IN (
  'we-the-flywheel-operating-partner-nigeria',
  'locin-growth-engineer',
  'nimblebrain-careers-mcp'
);

CREATE INDEX IF NOT EXISTS idx_permission_routes_category_status ON permission_routes(category, status, evidence_expires_at);
