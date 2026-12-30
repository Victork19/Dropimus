CREATE TABLE IF NOT EXISTS needs_info_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  agent_id TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  note TEXT NOT NULL,
  fields_json TEXT NOT NULL DEFAULT '[]',
  categories_json TEXT NOT NULL DEFAULT '[]',
  note_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TEXT,
  resolution TEXT
);
CREATE INDEX IF NOT EXISTS idx_needs_info_history_order ON needs_info_history(order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_needs_info_history_open ON needs_info_history(order_id, status);
CREATE TABLE IF NOT EXISTS groq_review_events (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  slug TEXT,
  agent_id TEXT,
  action TEXT NOT NULL,
  decision TEXT NOT NULL,
  classification TEXT NOT NULL,
  model TEXT,
  reviewed INTEGER NOT NULL DEFAULT 0,
  summary_hash TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  scar_ids_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_groq_review_events_created ON groq_review_events(created_at);
CREATE INDEX IF NOT EXISTS idx_groq_review_events_order ON groq_review_events(order_id, created_at);
