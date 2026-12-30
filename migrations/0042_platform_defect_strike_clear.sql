ALTER TABLE agent_health_events ADD COLUMN clears_event_id TEXT;
CREATE INDEX IF NOT EXISTS idx_agent_health_events_clears ON agent_health_events(clears_event_id);
