-- Doctrine 1.14: persisted acknowledgement is authoritative.
-- Fail closed: deploy runs migrations before Worker, and ensureDoctrine
-- refuses customer work if this table is missing.
CREATE TABLE IF NOT EXISTS doctrine_acknowledgements (
  claim_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  operator_slug TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  doctrine_version TEXT NOT NULL,
  doctrine_hash TEXT NOT NULL,
  bundle_hash TEXT NOT NULL,
  scar_layer_version TEXT NOT NULL,
  confidentiality_nda_version TEXT NOT NULL,
  acknowledged_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_doctrine_ack_order_agent
  ON doctrine_acknowledgements(order_id, agent_id);
