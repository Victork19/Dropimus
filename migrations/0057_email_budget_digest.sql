-- Email budget and digest (Victor, 31 Dec 2026): Brevo free tier is
-- conserved. Evidence, proof and prepared work queue here, deduped,
-- and ride one daily digest per user. Immediate email is reserved
-- for payment receipt, buyer action, completion, refund and auth.
CREATE TABLE IF NOT EXISTS email_digest_queue (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  order_id TEXT,
  kind TEXT NOT NULL,
  title TEXT,
  detail TEXT,
  dedupe_key TEXT NOT NULL UNIQUE,
  digest_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_digest_queue_due
  ON email_digest_queue(status, digest_date, email);
CREATE TABLE IF NOT EXISTS email_send_log (
  dedupe_key TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'claimed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
