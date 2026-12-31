-- Agent connection lifecycle: generating keys is pending, not connected.
-- issued_at stamps the current credential epoch; last_used_at is reset on
-- issue, rotate and allow-reconnect, and stamped on first authenticated
-- MCP call. Pending = issued_at set and no use at or after it.
ALTER TABLE agent_credentials ADD COLUMN issued_at TEXT;
