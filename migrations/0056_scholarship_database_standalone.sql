-- Scholarship database standalone, Victor approved 30 Dec 2026.
-- Database only: NGN 4,900 Christmas to 5 Jan 2027, 90 days,
-- no preparation workflows and no bundle capacity use.
-- Upgrade: NGN 10,000 difference after feasible screen.
ALTER TABLE scholarship_orders ADD COLUMN product_id TEXT NOT NULL DEFAULT 'bundle';
ALTER TABLE scholarship_orders ADD COLUMN base_order_id TEXT;
ALTER TABLE scholarship_entitlements ADD COLUMN product_id TEXT NOT NULL DEFAULT 'bundle';
CREATE INDEX IF NOT EXISTS idx_scholarship_orders_product_status
  ON scholarship_orders(product_id, status, reservation_expires_at);
CREATE INDEX IF NOT EXISTS idx_scholarship_orders_account_product
  ON scholarship_orders(account_id, product_id, status, created_at DESC);
