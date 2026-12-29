CREATE TABLE IF NOT EXISTS email_quota_counters (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS email_digest_log (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  digest_date TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'claimed',
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(email, digest_date, kind)
);
CREATE INDEX IF NOT EXISTS email_digest_log_date_idx ON email_digest_log(digest_date, kind);
