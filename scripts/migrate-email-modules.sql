-- Run once on D1 (d100-gifts) before deploying the variation module. The Worker also creates it on first use.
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
