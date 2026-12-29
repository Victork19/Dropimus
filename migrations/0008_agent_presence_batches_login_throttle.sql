-- Agent presence expiry, batch-by-batch history, and login throttling.
-- Ported from the standalone outcomes presence model into the current
-- control-room schema: mcp_agents (0006) gains heartbeat context and
-- counters instead of being replaced. Presence is computed on read:
-- Agents check/work every 8 minutes; connected = seen within 12 minutes
-- (cadence plus grace), idle = within 45, then offline.
-- outcome_batches: one row per prepared batch. Buyer approves or
-- rejects it, proof closes it, then the next sequence can be prepared.
-- The partial unique index makes overlapping open batches impossible
-- at the database level, not only in Worker code.
-- worker/outcomes.js lazy-creates outcome_batches (idempotent) and
-- heartbeats into the 0006 agent columns until this migration runs, so
-- deploying the Worker first degrades presence detail instead of
-- breaking work or making this migration fail on duplicate columns.
--
-- 29 Dec 2026 repair: the squashed 0001_dropimus_baseline already
-- creates mcp_agents WITH the presence columns (client_info,
-- last_method, current_order_id, current_batch_title,
-- current_batch_status, batches_prepared, proofs_uploaded, calls),
-- outcome_batches and login_throttle. The original ALTER TABLE ADD
-- COLUMN statements therefore failed every deploy with
-- "duplicate column name: client_info", and because the deploy
-- command chains migrations && wrangler deploy, the Worker never
-- deployed. SQLite has no ADD COLUMN IF NOT EXISTS, so the ALTERs
-- are removed: every database that reaches this file has either the
-- baseline columns or this migration already recorded in
-- d1_migrations (D1 records by filename, no checksum, so an applied
-- 0008 is skipped and an unapplied one now applies cleanly).
-- Everything below stays IF NOT EXISTS and idempotent.

CREATE TABLE IF NOT EXISTS outcome_batches (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES outcome_orders(id),
  seq INTEGER NOT NULL,
  title TEXT,
  summary TEXT,
  count INTEGER,
  status TEXT NOT NULL,
  agent_id TEXT,
  agent_name TEXT,
  prepared_at TEXT NOT NULL,
  decided_at TEXT,
  proof_at TEXT,
  UNIQUE(order_id, seq)
);

CREATE INDEX IF NOT EXISTS outcome_batches_order_idx ON outcome_batches(order_id, seq);
CREATE UNIQUE INDEX IF NOT EXISTS outcome_batches_open_idx
  ON outcome_batches(order_id)
  WHERE status IN ('awaiting_approval', 'approved', 'in_delivery');

-- Login throttle state. key_hash is SHA-256 of client IP + submitted
-- email; no raw IP or email is stored. The Worker fails open if this
-- table is missing, so a deploy ahead of the migration cannot lock
-- the admin out.
CREATE TABLE IF NOT EXISTS login_throttle (
  key_hash TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  window_started_at TEXT NOT NULL,
  locked_until TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
