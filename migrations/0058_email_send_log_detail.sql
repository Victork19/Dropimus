-- Email send log failure detail + attempts for safe CSV resend.
-- Runtime ensure in worker/executions.js also adds these columns
-- idempotently for push-only deploys; this file documents the shape
-- for fresh databases where email_send_log is created by the worker.
CREATE TABLE IF NOT EXISTS email_send_log (
  dedupe_key TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'claimed',
  detail TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT
);
