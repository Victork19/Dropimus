ALTER TABLE doctrine_claims ADD COLUMN expected_bundle_hash TEXT;
DELETE FROM doctrine_claims WHERE state IN ('loaded','acknowledged') AND id NOT IN (
  SELECT id FROM doctrine_claims c WHERE c.state IN ('loaded','acknowledged')
  AND c.loaded_at = (SELECT MAX(c2.loaded_at) FROM doctrine_claims c2
    WHERE c2.order_id = c.order_id AND c2.agent_id = c.agent_id AND c2.state IN ('loaded','acknowledged')));
CREATE UNIQUE INDEX IF NOT EXISTS idx_doctrine_claims_active_unique
  ON doctrine_claims(order_id, agent_id) WHERE state IN ('loaded','acknowledged');
