CREATE TABLE IF NOT EXISTS prospects (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE,
  first_name TEXT, last_name TEXT, email TEXT, linkedin_url TEXT,
  brand_name TEXT, website_url TEXT,
  brief TEXT, personal_notes TEXT,
  headline TEXT, headline_accent TEXT, headline_sub TEXT, service_offer TEXT, bullets TEXT, offer TEXT, offer_accent TEXT,
  discount_percent REAL, discount_code TEXT, discount_type TEXT, discount_value REAL, discount_gift_label TEXT, discount_source TEXT, aov_estimate REAL, calendar_month TEXT,
  loom_url TEXT, prospect_photo TEXT, prospect_email TEXT, close_lead_id TEXT,
  designs TEXT, samples TEXT, campaigns TEXT, theme TEXT, copy TEXT, slot_prompts TEXT, brand_intel TEXT, generate_status TEXT, generated_at TEXT, note TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  is_test INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT, sent_via TEXT, published_at TEXT,
  followup_count INTEGER NOT NULL DEFAULT 0, last_followup_at TEXT,
  first_opened_at TEXT, last_opened_at TEXT, open_count INTEGER NOT NULL DEFAULT 0,
  last_slack_at TEXT,
  ai_cost_usd REAL NOT NULL DEFAULT 0, ai_calls_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prospect_id TEXT NOT NULL,
  type TEXT NOT NULL,
  ts TEXT NOT NULL,
  data TEXT, country TEXT, city TEXT, ua TEXT, visitor TEXT
);
CREATE INDEX IF NOT EXISTS events_prospect ON events (prospect_id, ts);
CREATE INDEX IF NOT EXISTS events_type ON events (prospect_id, type);

-- Existing D1 databases: add columns if missing (run each statement on its own).
-- ALTER TABLE prospects ADD COLUMN discount_type TEXT;
-- ALTER TABLE prospects ADD COLUMN discount_value REAL;
-- ALTER TABLE prospects ADD COLUMN discount_gift_label TEXT;
-- ALTER TABLE prospects ADD COLUMN discount_source TEXT;
-- ALTER TABLE prospects ADD COLUMN aov_estimate REAL;
-- ALTER TABLE prospects ADD COLUMN copy TEXT;
-- ALTER TABLE prospects ADD COLUMN slot_prompts TEXT;
-- ALTER TABLE prospects ADD COLUMN brand_intel TEXT;
-- ALTER TABLE prospects ADD COLUMN generate_status TEXT;
-- ALTER TABLE prospects ADD COLUMN generated_at TEXT;

-- ALTER TABLE prospects ADD COLUMN headline_sub TEXT;
-- ALTER TABLE prospects ADD COLUMN service_offer TEXT;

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

-- Existing D1 databases: add columns if missing (run each statement on its own).
-- ALTER TABLE prospects ADD COLUMN prospect_email TEXT;
-- ALTER TABLE prospects ADD COLUMN close_lead_id TEXT;
-- ALTER TABLE prospects ADD COLUMN followup_count INTEGER;
-- ALTER TABLE prospects ADD COLUMN last_followup_at TEXT;
-- ALTER TABLE prospects ADD COLUMN first_opened_at TEXT;
-- ALTER TABLE prospects ADD COLUMN last_opened_at TEXT;
-- ALTER TABLE prospects ADD COLUMN open_count INTEGER;
-- ALTER TABLE prospects ADD COLUMN last_slack_at TEXT;
-- ALTER TABLE prospects ADD COLUMN ai_cost_usd REAL;
-- ALTER TABLE prospects ADD COLUMN ai_calls_count INTEGER;

-- Prospect List (CSV backlog). A gift created from a row links prospect_id and moves it to in_pipeline.
CREATE TABLE IF NOT EXISTS lead_backlog (
  id TEXT PRIMARY KEY,
  brand_name TEXT, website_url TEXT, first_name TEXT, last_name TEXT, email TEXT, social_url TEXT,
  est_revenue TEXT, notes TEXT,
  prospect_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT, updated_at TEXT
);
CREATE INDEX IF NOT EXISTS lead_backlog_prospect ON lead_backlog (prospect_id);

-- Signature body module per email (variation rotation). One row per gift + flow + position.
CREATE TABLE IF NOT EXISTS email_modules (
  prospect_id TEXT NOT NULL,
  flow TEXT NOT NULL,           -- 'welcome' | 'campaign'
  position INTEGER NOT NULL,    -- 0-based within the flow
  module TEXT NOT NULL,         -- quote | spotlight | founder-split | value-strip | editorial | use-case | urgency | grid
  variant TEXT,                 -- e.g. 'detail-zoom' when grid has a single product
  reason TEXT,
  locked INTEGER NOT NULL DEFAULT 0,
  assigned_at TEXT NOT NULL,
  PRIMARY KEY (prospect_id, flow, position)
);

-- v6 engine: per-prospect generation options (e.g. {"withhold_images":true} for the worst-case test) and the
-- art director's plan per asset (P1-P4, W1-W8, C01-C15) with its visual critique.
-- ALTER TABLE prospects ADD COLUMN gen_opts TEXT;  (the Worker adds it on first Generate)
CREATE TABLE IF NOT EXISTS asset_plans (prospect_id TEXT NOT NULL, slot TEXT NOT NULL, plan TEXT NOT NULL, source TEXT, critique TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (prospect_id, slot));
