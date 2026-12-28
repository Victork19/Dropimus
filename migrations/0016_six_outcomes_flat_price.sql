-- Deep audit 28 Dec 2026: six-outcome archive and flat price move out
-- of the public catalog read path into a migration. Removed outcomes
-- are archived, never deleted; existing orders keep working.
-- Flat NGN 5,000 per 7-day window, USD 4 anchor, until Victor approves
-- tiered pricing. Renewal display is flat too, no unapproved range.
UPDATE outcome_catalog SET active = 0
WHERE slug NOT IN (
  'job-application-operator', 'grant-hunter-operator',
  'client-acquisition-operator', 'visa-operator',
  'scholarship-operator', 'airdrop-hunting-operator'
);
UPDATE outcome_catalog
SET pilot_ngn = 5000, deposit_ngn = 5000, pilot_usd = 4,
    sub_ngn_low = 5000, sub_ngn_high = 5000,
    sub_usd_low = 4, sub_usd_high = 4
WHERE active = 1;
CREATE INDEX IF NOT EXISTS idx_buyer_login_codes_email
  ON buyer_login_codes (email, created_at);
CREATE INDEX IF NOT EXISTS idx_outcome_orders_account
  ON outcome_orders (account_id);
CREATE INDEX IF NOT EXISTS idx_buyer_sessions_account
  ON buyer_sessions (account_id);
