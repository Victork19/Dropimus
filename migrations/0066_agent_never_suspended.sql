-- Victor, 31 Dec 2026: no agent is ever suspended from work.
-- Health strikes inform Operator live only. A missed deadline releases
-- that claim and returns the order for reassignment; work access and
-- capacity stay open. Lift every legacy penalty and same-order cooldown.
UPDATE agent_health_state
SET probation_until = NULL,
    probation_reason = NULL,
    suspended_until = NULL,
    suspension_reason = NULL
WHERE probation_until IS NOT NULL OR suspended_until IS NOT NULL;
DELETE FROM agent_order_cooldowns;
