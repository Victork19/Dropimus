-- Victor, 30 Dec 2026: no suspension and no probation. Agents are
-- capacity. Health strikes are visibility only; assignment priority
-- follows current work load. Clear every legacy penalty.
UPDATE agent_health_state
SET probation_until = NULL,
    probation_reason = NULL,
    suspended_until = NULL,
    suspension_reason = NULL
WHERE probation_until IS NOT NULL OR suspended_until IS NOT NULL;
