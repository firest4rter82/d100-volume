-- Safe additive migration: Prospect List backlog. Idempotent.
CREATE TABLE IF NOT EXISTS lead_backlog (
  id TEXT PRIMARY KEY,
  brand_name TEXT, website_url TEXT, first_name TEXT, last_name TEXT, email TEXT, social_url TEXT,
  est_revenue TEXT, notes TEXT,
  prospect_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT, updated_at TEXT
);
CREATE INDEX IF NOT EXISTS lead_backlog_prospect ON lead_backlog (prospect_id);
