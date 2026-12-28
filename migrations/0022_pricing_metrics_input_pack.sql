-- Victor approved tiered pricing, verified Desk metrics and input-pack gate.
ALTER TABLE outcome_orders ADD COLUMN window_days INTEGER NOT NULL DEFAULT 7;
ALTER TABLE outcome_orders ADD COLUMN input_pack_json TEXT;
ALTER TABLE outcome_orders ADD COLUMN input_pack_status TEXT NOT NULL DEFAULT 'missing';
ALTER TABLE outcome_orders ADD COLUMN payment_environment TEXT;
ALTER TABLE outcome_orders ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_orders ADD COLUMN refunded_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE outcome_orders ADD COLUMN refunded_at TEXT;
ALTER TABLE outcome_checkout_sessions ADD COLUMN environment TEXT;
ALTER TABLE payments ADD COLUMN environment TEXT;
ALTER TABLE payments ADD COLUMN refunded_minor INTEGER NOT NULL DEFAULT 0;

UPDATE outcome_catalog SET pilot_ngn = 5000, deposit_ngn = 5000, pilot_usd = 4,
  sub_ngn_low = 9000, sub_ngn_high = 15000, sub_usd_low = 7, sub_usd_high = 12,
  scope = '7, 14 or 30 day operating window',
  sub_note = 'manual renewal only, unused time and cap do not roll over', updated_at = CURRENT_TIMESTAMP
WHERE slug = 'job-application-operator';
UPDATE outcome_catalog SET pilot_ngn = 7500, deposit_ngn = 7500, pilot_usd = 6,
  sub_ngn_low = 13500, sub_ngn_high = 22500, sub_usd_low = 11, sub_usd_high = 18,
  scope = '7, 14 or 30 day operating window',
  sub_note = 'manual renewal only, unused time and cap do not roll over', updated_at = CURRENT_TIMESTAMP
WHERE slug = 'scholarship-operator';
UPDATE outcome_catalog SET pilot_ngn = 10000, deposit_ngn = 10000, pilot_usd = 8,
  sub_ngn_low = 18000, sub_ngn_high = 30000, sub_usd_low = 14, sub_usd_high = 24,
  scope = '7, 14 or 30 day operating window',
  sub_note = 'manual renewal only, unused time and cap do not roll over', updated_at = CURRENT_TIMESTAMP
WHERE slug = 'grant-hunter-operator';
UPDATE outcome_catalog SET pilot_ngn = 6500, deposit_ngn = 6500, pilot_usd = 5,
  sub_ngn_low = 12000, sub_ngn_high = 20000, sub_usd_low = 10, sub_usd_high = 16,
  scope = '7, 14 or 30 day operating window',
  sub_note = 'manual renewal only, unused time and cap do not roll over', updated_at = CURRENT_TIMESTAMP
WHERE slug IN ('client-acquisition-operator', 'airdrop-hunting-operator');
