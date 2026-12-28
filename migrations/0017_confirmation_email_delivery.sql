-- Record whether the order confirmation / create-password email was
-- actually accepted by Brevo, so the payment return page can say
-- "sent to your email" only when that is true.
ALTER TABLE buyer_setup_tokens ADD COLUMN email_sent_at TEXT;
ALTER TABLE buyer_setup_tokens ADD COLUMN email_reason TEXT;

-- Dropimus identity correction. Only the untouched inherited seed row is
-- migrated. A row Victor has edited (email, address or notes present, or
-- any other prefix/name) is preserved; the Worker also maps the exact
-- legacy VCO/Vantor defaults to DRP/Dropimus when shaping settings.
UPDATE business_settings
SET invoice_prefix = 'DRP', updated_at = CURRENT_TIMESTAMP
WHERE id = 1
  AND invoice_prefix = 'VCO'
  AND business_name = 'DROPIMUS'
  AND email IS NULL
  AND address IS NULL
  AND default_notes IS NULL;
