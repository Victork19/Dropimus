-- Pause controls belong to actual agents and orders. A pursuit is a
-- category of work with a Doctrine pack, never an agent.
CREATE TABLE IF NOT EXISTS doctrine_agent_controls (
  agent_id TEXT PRIMARY KEY,
  paused INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS doctrine_order_controls (
  order_id TEXT PRIMARY KEY,
  paused INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
