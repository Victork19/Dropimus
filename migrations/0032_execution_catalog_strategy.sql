-- Scope-led execution catalog strategy, 29 Dec 2026.
-- Existing orders keep stored price, slug, attribution and compensation.
-- New orders snapshot exact scope, caps, access mode and policies.
ALTER TABLE outcome_orders ADD COLUMN scope_id TEXT;
ALTER TABLE outcome_orders ADD COLUMN scope_name TEXT;
ALTER TABLE outcome_orders ADD COLUMN scope_snapshot_json TEXT;
ALTER TABLE outcome_orders ADD COLUMN access_mode TEXT;
ALTER TABLE outcome_orders ADD COLUMN brief_complete_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN execution_started_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN due_at TEXT;
ALTER TABLE outcome_orders ADD COLUMN low_supply_state TEXT NOT NULL DEFAULT 'not_reported';
ALTER TABLE outcome_orders ADD COLUMN low_supply_remedy TEXT;
CREATE INDEX IF NOT EXISTS idx_outcome_orders_scope ON outcome_orders(slug, scope_id, created_at);

CREATE TABLE IF NOT EXISTS execution_waitlist (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  scope_id TEXT NOT NULL,
  scope_name TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'capacity_full',
  attribution_ref TEXT,
  status TEXT NOT NULL DEFAULT 'waiting',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(email, slug, scope_id, status)
);
CREATE INDEX IF NOT EXISTS idx_execution_waitlist_scope_status
  ON execution_waitlist(slug, scope_id, status, created_at);

-- Catalog rows carry outcome names and pilot or discovery base prices.
-- Full scope tiers are canonical in worker/pricing.js and snapshotted
-- onto each new order. Visibility remains Desk-controlled.
UPDATE outcome_catalog SET name = 'Job Search & Applications', pilot_ngn = 5000, deposit_ngn = 5000, pilot_usd = 4,
  sub_ngn_low = 12500, sub_ngn_high = 12500, sub_usd_low = 10, sub_usd_high = 10,
  scope = 'Job Search Shortlist pilot, Application Preparation upsell', updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'job-application-operator';
UPDATE outcome_catalog SET name = 'Scholarship Pursuit', pilot_ngn = 5000, deposit_ngn = 5000, pilot_usd = 4,
  sub_ngn_low = 15000, sub_ngn_high = 25000, sub_usd_low = 12, sub_usd_high = 20,
  scope = 'Scholarship Discovery pilot, preparation upsells', updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'scholarship-operator';
UPDATE outcome_catalog SET name = 'Funding & Grant Pursuit', pilot_ngn = 15000, deposit_ngn = 15000, pilot_usd = 12,
  sub_ngn_low = 30000, sub_ngn_high = 50000, sub_usd_low = 24, sub_usd_high = 40,
  scope = 'Grant Discovery, preparation and complex proposal by quote', updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'grant-hunter-operator';
UPDATE outcome_catalog SET name = 'Client Acquisition', pilot_ngn = 7500, deposit_ngn = 7500, pilot_usd = 6,
  sub_ngn_low = 12500, sub_ngn_high = 30000, sub_usd_low = 10, sub_usd_high = 24,
  scope = 'Client Prospect Discovery pilot, outreach preparation and managed outreach', updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'client-acquisition-operator';
UPDATE outcome_catalog SET name = 'Airdrop Eligibility & Monitoring', pilot_ngn = 6500, deposit_ngn = 6500, pilot_usd = 5.2,
  sub_ngn_low = 10000, sub_ngn_high = 18000, sub_usd_low = 8, sub_usd_high = 14.4,
  scope = '7, 14 or 30 day monitoring, three checks daily', updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'airdrop-hunting-operator';
