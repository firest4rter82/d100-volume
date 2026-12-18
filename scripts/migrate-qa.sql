-- One row per QA defect found in a pass (docs/qa-loop.md section 4). Not applied to production yet.
CREATE TABLE IF NOT EXISTS qa_defects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  email_slot TEXT NOT NULL,
  pass INTEGER NOT NULL,
  slice TEXT,
  section TEXT,
  check_name TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('blocking', 'advisory')),
  fix TEXT NOT NULL,
  note TEXT,
  fixed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS qa_defects_run ON qa_defects (run_id, email_slot, pass);
