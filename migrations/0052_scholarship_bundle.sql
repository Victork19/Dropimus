-- Scholarship Full Access + Applications bundle MVP, 30 Dec 2026.
-- Records ship in worker/scholarship-data.js (gzip+base64, entitled API only).
-- D1 owns feasibility, orders, entitlement, saved routes, partner attribution.
CREATE TABLE IF NOT EXISTS scholarship_feasibility (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
  profile_json TEXT NOT NULL, feasible INTEGER NOT NULL, ready_count INTEGER NOT NULL,
  partner_code TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scholarship_partner_codes (
  code TEXT PRIMARY KEY, partner_name TEXT NOT NULL, partner_email TEXT,
  rate_bps INTEGER NOT NULL DEFAULT 4000, active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS scholarship_orders (
  id TEXT PRIMARY KEY, feasibility_id TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL,
  amount_minor INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'awaiting_payment', account_id TEXT, environment TEXT, payment_reference TEXT UNIQUE,
  provider_reference TEXT, checkout_url TEXT, partner_code TEXT,
  commission_minor INTEGER NOT NULL DEFAULT 0, commission_status TEXT NOT NULL DEFAULT 'not_earned',
  commission_due_at TEXT, paid_at TEXT, refunded_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reservation_expires_at TEXT, product_id TEXT NOT NULL DEFAULT 'bundle', base_order_id TEXT,
  token_version INTEGER NOT NULL DEFAULT 1, success_token_version INTEGER,
  refunded_minor INTEGER NOT NULL DEFAULT 0, bachs_charge_id TEXT
);
CREATE TABLE IF NOT EXISTS scholarship_entitlements (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, account_id TEXT, email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', activated_at TEXT NOT NULL, expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  product_id TEXT NOT NULL DEFAULT 'bundle'
);
CREATE TABLE IF NOT EXISTS scholarship_saved_routes (
  account_id TEXT NOT NULL, scholarship_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id, scholarship_id)
);
CREATE TABLE IF NOT EXISTS scholarship_corrections (
  id TEXT PRIMARY KEY, account_id TEXT, email TEXT, scholarship_id TEXT NOT NULL,
  issue TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_scholarship_entitlements_email
  ON scholarship_entitlements(email, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_scholarship_orders_status
  ON scholarship_orders(status, reservation_expires_at);
