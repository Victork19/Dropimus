-- Agent health hard gates, 29 Dec 2026.
-- Doctrine plus confidentiality NDA acknowledgement deadline: 8 minutes.
-- Meaningful work deadline: 20 minutes approved delivery, 45 minutes
-- general actionable work. Misses force release, escalate to the pool,
-- cool the same agent off that order, record a strike and raise a Desk
-- ops alert. Repeat strikes suspend claiming. Tables only, no ALTER
-- TABLE ADD COLUMN, so Worker-first lazy ensure cannot break migration.
CREATE TABLE IF NOT EXISTS agent_health_policy (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  started_at TEXT NOT NULL
);
INSERT OR IGNORE INTO agent_health_policy (id, started_at)
VALUES (1, CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS agent_health_events (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  order_id TEXT,
  claim_id TEXT,
  kind TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  detail TEXT,
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_health_events_agent_time
  ON agent_health_events(agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_health_events_order_time
  ON agent_health_events(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS agent_health_state (
  agent_id TEXT PRIMARY KEY,
  suspended_until TEXT,
  suspension_reason TEXT,
  last_strike_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_order_cooldowns (
  agent_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  until_at TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, order_id)
);
CREATE INDEX IF NOT EXISTS idx_agent_order_cooldowns_until
  ON agent_order_cooldowns(until_at);
