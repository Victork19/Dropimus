ALTER TABLE buyer_document_uploads ADD COLUMN status TEXT NOT NULL DEFAULT 'uploaded_unconfirmed';
ALTER TABLE buyer_document_uploads ADD COLUMN confirmed_at TEXT;
CREATE INDEX IF NOT EXISTS idx_buyer_document_uploads_account ON buyer_document_uploads(account_id, created_at);
CREATE INDEX IF NOT EXISTS idx_buyer_document_uploads_storage_key ON buyer_document_uploads(storage_key);
