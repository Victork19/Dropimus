-- Database-only one-order canary slot (31 Dec 2026). One row, claimed
-- atomically at checkout, consumed permanently when that order pays.
-- A refund never reopens it silently. See docs/canary-gate-register.md.
CREATE TABLE IF NOT EXISTS canary_slots (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  status TEXT NOT NULL DEFAULT 'claimed',
  claimed_at TEXT,
  expires_at TEXT,
  consumed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
