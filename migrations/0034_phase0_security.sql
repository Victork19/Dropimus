-- Phase 0 secure execution: audit, consent, per-order document links,
-- upload scan state, operator agreement state and retention requests.
-- No credential vault and no assisted-login secret storage.
CREATE TABLE IF NOT EXISTS security_audit_events (
  id TEXT PRIMARY KEY, actor_type TEXT NOT NULL, actor_id TEXT, order_id TEXT,
  event_type TEXT NOT NULL, resource_type TEXT, resource_id TEXT,
  outcome TEXT NOT NULL, request_id TEXT, metadata_redacted TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_security_audit_order ON security_audit_events(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_actor ON security_audit_events(actor_type, actor_id, created_at DESC);
CREATE TRIGGER IF NOT EXISTS security_audit_no_update
BEFORE UPDATE ON security_audit_events BEGIN SELECT RAISE(ABORT, 'security audit is append-only'); END;
CREATE TRIGGER IF NOT EXISTS security_audit_no_delete
BEFORE DELETE ON security_audit_events BEGIN SELECT RAISE(ABORT, 'security audit is append-only'); END;
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY, account_id TEXT, order_id TEXT, customer_email_hash TEXT,
  consent_type TEXT NOT NULL, consent_version TEXT NOT NULL, purpose TEXT NOT NULL,
  scope TEXT, destination TEXT, granted_at TEXT NOT NULL, expires_at TEXT,
  revoked_at TEXT, source TEXT NOT NULL,
  UNIQUE(order_id, consent_type, consent_version, scope)
);
CREATE INDEX IF NOT EXISTS idx_consent_order ON consent_records(order_id, consent_type, revoked_at);
CREATE TABLE IF NOT EXISTS document_order_links (
  document_id TEXT NOT NULL, order_id TEXT NOT NULL, account_id TEXT,
  linked_by TEXT NOT NULL, linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT, PRIMARY KEY(document_id, order_id)
);
CREATE INDEX IF NOT EXISTS idx_document_links_order ON document_order_links(order_id, revoked_at);
CREATE TABLE IF NOT EXISTS security_schema_state (
  key TEXT PRIMARY KEY, value TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS retention_requests (
  id TEXT PRIMARY KEY, account_id TEXT NOT NULL, request_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received', detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TEXT
);
ALTER TABLE buyer_document_uploads ADD COLUMN detected_mime_type TEXT;
ALTER TABLE buyer_document_uploads ADD COLUMN scan_status TEXT NOT NULL DEFAULT 'not_scanned';
ALTER TABLE buyer_document_uploads ADD COLUMN scan_detail TEXT;
ALTER TABLE buyer_document_uploads ADD COLUMN classification TEXT NOT NULL DEFAULT 'confidential_document';
ALTER TABLE buyer_document_uploads ADD COLUMN retention_until TEXT;
ALTER TABLE buyer_document_uploads ADD COLUMN deleted_at TEXT;
ALTER TABLE outcome_proof ADD COLUMN detected_mime_type TEXT;
ALTER TABLE outcome_proof ADD COLUMN scan_status TEXT NOT NULL DEFAULT 'not_scanned';
ALTER TABLE outcome_proof ADD COLUMN scan_detail TEXT;
ALTER TABLE outcome_proof ADD COLUMN retention_until TEXT;
ALTER TABLE outcome_proof ADD COLUMN deleted_at TEXT;
ALTER TABLE operators ADD COLUMN agreement_version TEXT;
ALTER TABLE operators ADD COLUMN approved_at TEXT;
ALTER TABLE operators ADD COLUMN revoked_at TEXT;
ALTER TABLE doctrine_claims ADD COLUMN confidentiality_ack_at TEXT;
ALTER TABLE doctrine_claims ADD COLUMN confidentiality_nda_version TEXT;

ALTER TABLE outcome_proof ADD COLUMN classification TEXT NOT NULL DEFAULT 'evidence';
