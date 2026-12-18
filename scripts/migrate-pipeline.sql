-- Safe additive migration for the Draft → Ready → Sent → Opened pipeline,
-- Close CRM fields, and AI spend tracking. Run each statement on its own.
-- Existing rows (including Graza) are kept.

ALTER TABLE prospects ADD COLUMN prospect_email TEXT;
ALTER TABLE prospects ADD COLUMN close_lead_id TEXT;
ALTER TABLE prospects ADD COLUMN followup_count INTEGER;
ALTER TABLE prospects ADD COLUMN last_followup_at TEXT;
ALTER TABLE prospects ADD COLUMN first_opened_at TEXT;
ALTER TABLE prospects ADD COLUMN last_opened_at TEXT;
ALTER TABLE prospects ADD COLUMN open_count INTEGER;
ALTER TABLE prospects ADD COLUMN last_slack_at TEXT;
ALTER TABLE prospects ADD COLUMN ai_cost_usd REAL;
ALTER TABLE prospects ADD COLUMN ai_calls_count INTEGER;

CREATE TABLE IF NOT EXISTS cost_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prospect_id TEXT,
  ts TEXT NOT NULL,
  source TEXT,
  kind TEXT,
  model TEXT,
  cost_usd REAL NOT NULL DEFAULT 0,
  data TEXT
);
CREATE INDEX IF NOT EXISTS cost_events_prospect ON cost_events (prospect_id, ts);
CREATE INDEX IF NOT EXISTS prospects_email ON prospects (prospect_email);
CREATE INDEX IF NOT EXISTS prospects_close ON prospects (close_lead_id);

UPDATE prospects SET prospect_email = email WHERE prospect_email IS NULL AND email IS NOT NULL;
UPDATE prospects SET followup_count = 0 WHERE followup_count IS NULL;
UPDATE prospects SET open_count = 0 WHERE open_count IS NULL;
UPDATE prospects SET ai_cost_usd = 0 WHERE ai_cost_usd IS NULL;
UPDATE prospects SET ai_calls_count = 0 WHERE ai_calls_count IS NULL;
UPDATE prospects SET status = 'draft' WHERE slug = 'graza';
