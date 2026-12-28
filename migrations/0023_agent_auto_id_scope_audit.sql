ALTER TABLE agent_credentials ADD COLUMN operator_scope TEXT NOT NULL DEFAULT 'all';
CREATE TABLE IF NOT EXISTS agent_credential_audit (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  action TEXT NOT NULL,
  role TEXT,
  operator_scope TEXT,
  actor TEXT NOT NULL DEFAULT 'victor-desk',
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS agent_credential_audit_agent_idx
  ON agent_credential_audit(agent_id, created_at DESC);
