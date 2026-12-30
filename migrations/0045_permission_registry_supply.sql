-- Permission registry and submitted-supply engine (30 Dec 2026).
-- Terms unknown = not permitted. Launchable requires evidenced employer
-- permission, permitted terms, evidence with an expiry, and no buyer-only
-- step. Restricted routes may stage but never count as submitted until
-- the buyer step happens and a receipt is verified in the ledger.
CREATE TABLE IF NOT EXISTS permission_routes (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  employer_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  role_scope TEXT,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('mcp','api','email','form','ats_partner','handover')),
  endpoint_url TEXT,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'blocked' CHECK (status IN ('launchable','restricted','blocked')),
  terms_status TEXT NOT NULL DEFAULT 'unknown' CHECK (terms_status IN ('permitted','conditional','unknown','prohibited')),
  permission_basis TEXT NOT NULL DEFAULT 'unknown' CHECK (permission_basis IN ('explicit_agent_route','written_employer_permission','public_posting_instruction','unknown','prohibited')),
  employer_permission_ref TEXT,
  evidence_captured_at TEXT,
  evidence_expires_at TEXT,
  last_verified_at TEXT,
  verification_method TEXT,
  buyer_action_required INTEGER NOT NULL DEFAULT 1 CHECK (buyer_action_required IN (0,1)),
  buyer_action TEXT,
  buyer_action_window_minutes INTEGER CHECK (buyer_action_window_minutes IS NULL OR buyer_action_window_minutes > 0),
  per_buyer_cap INTEGER NOT NULL DEFAULT 1 CHECK (per_buyer_cap > 0),
  per_buyer_window_days INTEGER CHECK (per_buyer_window_days IS NULL OR per_buyer_window_days > 0),
  rate_cap_per_day INTEGER CHECK (rate_cap_per_day IS NULL OR rate_cap_per_day > 0),
  constraints_json TEXT NOT NULL DEFAULT '[]',
  data_fields_json TEXT NOT NULL DEFAULT '[]',
  retention_note TEXT,
  revocation_contact TEXT,
  revoked_at TEXT,
  next_review_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (status != 'launchable' OR (
    terms_status = 'permitted'
    AND permission_basis IN ('explicit_agent_route','written_employer_permission','public_posting_instruction')
    AND evidence_url IS NOT NULL
    AND evidence_expires_at IS NOT NULL
    AND buyer_action_required = 0
    AND revoked_at IS NULL
  )),
  CHECK (status != 'restricted' OR (
    terms_status IN ('permitted','conditional')
    AND permission_basis != 'unknown'
    AND evidence_url IS NOT NULL
    AND evidence_expires_at IS NOT NULL
  )),
  CHECK (terms_status != 'unknown' OR status = 'blocked'),
  CHECK (terms_status != 'prohibited' OR status = 'blocked')
);
CREATE INDEX IF NOT EXISTS idx_permission_routes_category_status ON permission_routes(category, status, evidence_expires_at);

CREATE TABLE IF NOT EXISTS permission_route_evidence (
  id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES permission_routes(id),
  kind TEXT NOT NULL CHECK (kind IN ('terms_page','permission_letter','channel_test','receipt_sample','reverification')),
  url TEXT,
  captured_at TEXT NOT NULL,
  expires_at TEXT,
  content_hash TEXT,
  summary TEXT,
  verified_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_permission_evidence_route ON permission_route_evidence(route_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS supply_ledger (
  id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES permission_routes(id),
  order_id TEXT,
  buyer_account_id TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('staged','buyer_confirmation_requested','buyer_step_completed','submitted','receipt_verified','blocked','expired','replaced')),
  counted_as_submitted INTEGER NOT NULL DEFAULT 0 CHECK (counted_as_submitted IN (0,1)),
  receipt_ref TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (counted_as_submitted = 0 OR (event_type = 'receipt_verified' AND receipt_ref IS NOT NULL AND receipt_ref != ''))
);
CREATE INDEX IF NOT EXISTS idx_supply_ledger_route_time ON supply_ledger(route_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_supply_ledger_order ON supply_ledger(order_id, occurred_at DESC);
CREATE TRIGGER IF NOT EXISTS supply_ledger_no_update
BEFORE UPDATE ON supply_ledger BEGIN SELECT RAISE(ABORT, 'supply ledger is append-only'); END;
CREATE TRIGGER IF NOT EXISTS supply_ledger_no_delete
BEFORE DELETE ON supply_ledger BEGIN SELECT RAISE(ABORT, 'supply ledger is append-only'); END;

CREATE TABLE IF NOT EXISTS supply_gate_decisions (
  id TEXT PRIMARY KEY,
  gate TEXT NOT NULL CHECK (gate IN ('sale','submission')),
  category TEXT,
  route_id TEXT REFERENCES permission_routes(id),
  order_id TEXT,
  promised_submitted_floor INTEGER,
  guaranteed_supply INTEGER NOT NULL DEFAULT 0,
  conditional_supply INTEGER NOT NULL DEFAULT 0,
  decision TEXT NOT NULL CHECK (decision IN ('allow','deny','stage_only')),
  reasons_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supply_gate_decisions_time ON supply_gate_decisions(created_at DESC);

-- Verified seed routes, checked 30 Dec 2026. All restricted, none
-- launchable, each capped at one matched submission per buyer. Evidence
-- expires 13 Jan 2027 and must be re-verified before feeding any promise.
INSERT OR IGNORE INTO permission_routes
  (id, category, employer_name, role_title, role_scope, channel_type, endpoint_url, evidence_url, status, terms_status, permission_basis, employer_permission_ref, evidence_captured_at, evidence_expires_at, last_verified_at, verification_method, buyer_action_required, buyer_action, buyer_action_window_minutes, per_buyer_cap, per_buyer_window_days, constraints_json, data_fields_json, retention_note, revocation_contact, next_review_at)
VALUES
  ('we-the-flywheel-operating-partner-nigeria','job-application-operator','We The Flywheel','Operating Partner, Nigeria','Nigeria, fluent English, contract 10 to 40 hrs/week','mcp','https://wetheflywheel.com/careers/mcp','https://wetheflywheel.com/en/careers/','restricted','conditional','explicit_agent_route','Employer careers page invites agent application through its MCP without sign-in for supported roles','2026-12-30T00:00:00.000Z','2027-01-13T00:00:00.000Z','2026-12-30T00:00:00.000Z','Employer careers page read plus live agent stage returning pending_confirmation on 30 Dec 2026',1,'Buyer reviews and confirms through the private email link within 30 minutes, then takes the 50 minute assessment personally',30,1,NULL,'["Apply once per role","Agent stage returns pending_confirmation and is not submitted until the buyer confirms by private email link within 30 minutes","Assessment is buyer only, 50 minutes, timer keeps running if the tab closes","Applications by email or general contact form do not reach the hiring team","Supported roles only through the MCP route"]','["name","email","linkedin","country","hourly_rate","application_answers"]',NULL,NULL,'2027-01-13T00:00:00.000Z'),
  ('locin-growth-engineer','job-application-operator','LocIn','Growth Engineer','Remote, anywhere, one role open','api','https://api.locin.dev/api/v1/careers/applications','https://locin.dev/careers/growth-engineer','restricted','conditional','explicit_agent_route','Employer role page states the applicant can have their AI agent apply and publishes the application API','2026-12-30T00:00:00.000Z','2027-01-13T00:00:00.000Z','2026-12-30T00:00:00.000Z','Employer role page and privacy policy read 30 Dec 2026, no submission made',1,'Agent shows the exact application and waits for buyer OK, including buyer agreement that LocIn stores the application to evaluate it and deletes it after 12 months',NULL,1,NULL,'["Show the application to the buyer and wait for their OK before posting","Buyer must agree LocIn stores the application to evaluate it, deleted automatically 12 months after last update","Why LocIn answer 40 to 3000 characters","CV PDF or DOCX, 5 MB at most, base64 encoded in the JSON post","Name and email required, LinkedIn and built links optional","One role open at verification, so this is one matched submission at most per buyer"]','["name","email","linkedin","links","why_locin","cv_file"]','Deleted automatically 12 months after last update',NULL,'2027-01-13T00:00:00.000Z'),
  ('nimblebrain-careers-mcp','job-application-operator','NimbleBrain','Open roles listed live by the careers server','Role id must come from careers_list_roles at application time','mcp','https://careers.nimblebrain.ai/mcp','https://nimblebrain.ai/careers/','restricted','conditional','explicit_agent_route','Employer careers page and public MCP server invite applying through an agent with no account','2026-12-30T00:00:00.000Z','2027-01-13T00:00:00.000Z','2026-12-30T00:00:00.000Z','Employer careers page and public server documentation read 30 Dec 2026, no submission made',1,'Buyer writes the required answer in their own words, then opens the confirmation link within one hour, checks the exact application and passes a human check',60,1,60,'["Call careers_submit_application only after the person has seen exactly what will be sent and said to send it","Nothing reaches NimbleBrain when the agent calls submit, only after the buyer confirms within one hour and passes a human check","Required answer 50 to 300 words in the buyer own words, agent may help tighten it and must never write it","Resume must be a public https link that opens without sign-in","One application per email address every 60 days","Name, email, role id and resume link required, profile link optional"]','["name","email","role_id","resume_url","profile_url","own_words_answer"]','Application held at most one hour before confirmation, one-way email hash kept 60 days for the one-application rule','careers@nimblebrain.ai','2027-01-13T00:00:00.000Z');

INSERT OR IGNORE INTO permission_route_evidence (id, route_id, kind, url, captured_at, expires_at, summary, verified_by) VALUES
  ('ev-flywheel-20261230','we-the-flywheel-operating-partner-nigeria','terms_page','https://wetheflywheel.com/en/careers/','2026-12-30T00:00:00.000Z','2027-01-13T00:00:00.000Z','Agent MCP route invited for supported roles, buyer confirms by private email link within 30 minutes, assessment buyer only','dropimus-research'),
  ('ev-locin-20261230','locin-growth-engineer','terms_page','https://locin.dev/careers/growth-engineer','2026-12-30T00:00:00.000Z','2027-01-13T00:00:00.000Z','Agent application expressly invited, exact review and storage consent before posting, CV limits stated','dropimus-research'),
  ('ev-nimblebrain-20261230','nimblebrain-careers-mcp','terms_page','https://nimblebrain.ai/careers/','2026-12-30T00:00:00.000Z','2027-01-13T00:00:00.000Z','Agent MCP application invited, own-words answer, buyer confirmation link within one hour plus human check, one per email per 60 days','dropimus-research');
