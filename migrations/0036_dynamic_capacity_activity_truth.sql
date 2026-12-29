-- Dynamic capacity, activity truth and actual allocation.
-- No fixed active-window, Client Acquisition or Scholarship plus Grant
-- ceilings. Capacity is calculated from connected eligible agents,
-- Desk daily allocation, queue ETA and Desk settings below.
-- Agent last-work columns are added by the Worker lazy schema ensure
-- (ensureAgentActivityColumns) so a Worker-first deploy can never make
-- this migration fail on duplicate ALTER TABLE ADD COLUMN.
CREATE TABLE IF NOT EXISTS capacity_settings (
  id INTEGER PRIMARY KEY,
  target_minutes_per_execution INTEGER NOT NULL DEFAULT 120,
  minimum_minutes_per_execution INTEGER NOT NULL DEFAULT 25,
  max_queue_wait_hours INTEGER NOT NULL DEFAULT 48,
  connection_window_minutes INTEGER NOT NULL DEFAULT 30,
  manual_extra_daily_minutes INTEGER NOT NULL DEFAULT 0,
  sales_paused INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO capacity_settings (id) VALUES (1);

-- Actual allocation: server-observed meaningful tool-work intervals.
-- Planned minutes are never copied here. Notification-only contact
-- creates no event and credits no minutes.
CREATE TABLE IF NOT EXISTS agent_work_events (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  action TEXT NOT NULL,
  signal_type TEXT NOT NULL,
  credited_minutes REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_work_events_agent_order_time
  ON agent_work_events(agent_id, order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_agent_work_events_order_time
  ON agent_work_events(order_id, created_at);
