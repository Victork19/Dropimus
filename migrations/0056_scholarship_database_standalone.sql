-- Scholarship database standalone, Victor approved 30 Dec 2026.
-- Database only: NGN 4,900 Christmas to 5 Jan 2027, 90 days,
-- no preparation workflows and no bundle capacity use.
-- Upgrade: NGN 10,000 difference after feasible screen.
--
-- product_id/base_order_id are declared in the 0052 CREATE TABLE
-- definitions for fresh databases. Existing production databases get
-- them from ensureScholarshipTables(), which checks
-- PRAGMA table_info(...) before each ALTER TABLE. Do not add bare
-- ALTER TABLE ... ADD COLUMN product_id statements here: SQLite has
-- no ADD COLUMN IF NOT EXISTS, and production already has the column
-- from the runtime ensure, so re-adding it fails with SQLite error
-- 7500 (duplicate column name: product_id) and blocks the deploy.
CREATE INDEX IF NOT EXISTS idx_scholarship_orders_product_status
  ON scholarship_orders(product_id, status, reservation_expires_at);
CREATE INDEX IF NOT EXISTS idx_scholarship_orders_account_product
  ON scholarship_orders(account_id, product_id, status, created_at DESC);
