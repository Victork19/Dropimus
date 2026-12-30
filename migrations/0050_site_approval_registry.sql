-- Site approval registry (Victor, 30 Dec 2026): runtime browser
-- approval cards must never stall a paid order. Sites known to need
-- approval route paid work only when always_allow (or unexpired
-- approve_once); other items park in parallel as
-- awaiting_site_approval while the order continues.
CREATE TABLE IF NOT EXISTS site_approval_registry (
  host TEXT PRIMARY KEY,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('always_allow','approve_once','pending','never','unknown_needs_approval')),
  action TEXT,
  agent_id TEXT,
  order_id TEXT,
  note TEXT,
  first_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  granted_at TEXT,
  expires_at TEXT,
  seen_count INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_site_approval_status ON site_approval_registry(approval_status, host);
