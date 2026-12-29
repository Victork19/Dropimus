CREATE TABLE IF NOT EXISTS agent_allocation_settings (
  agent_id TEXT PRIMARY KEY,
  daily_minutes_per_execution INTEGER NOT NULL DEFAULT 120,
  slice_minutes INTEGER NOT NULL DEFAULT 25,
  max_concurrent_executions INTEGER NOT NULL DEFAULT 5,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
