-- Victor, 30 Dec 2026: agent suspension removing customer-work capacity
-- is wrong. Repeat strikes now mean probation: lower assignment
-- priority plus Desk review. Claiming and customer tools stay open.
ALTER TABLE agent_health_state ADD COLUMN probation_until TEXT;
ALTER TABLE agent_health_state ADD COLUMN probation_reason TEXT;
ALTER TABLE agent_health_state ADD COLUMN probation_reviewed_at TEXT;
UPDATE agent_health_state
SET probation_until = COALESCE(probation_until, suspended_until),
    probation_reason = COALESCE(probation_reason, suspension_reason),
    suspended_until = NULL,
    suspension_reason = NULL
WHERE suspended_until IS NOT NULL;
