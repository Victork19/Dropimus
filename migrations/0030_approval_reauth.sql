CREATE TABLE IF NOT EXISTS buyer_approval_reauth (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES buyer_accounts(id),
  order_id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  items_hash TEXT NOT NULL,
  excluded_item_ids_json TEXT NOT NULL DEFAULT '[]',
  method TEXT NOT NULL CHECK (method IN ('password', 'email_code')),
  code_hash TEXT,
  token_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS buyer_approval_reauth_binding_idx
  ON buyer_approval_reauth(account_id, order_id, batch_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS buyer_approval_reauth_token_idx
  ON buyer_approval_reauth(token_hash) WHERE token_hash IS NOT NULL;
