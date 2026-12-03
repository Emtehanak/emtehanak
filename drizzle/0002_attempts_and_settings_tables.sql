DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bank_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  mode TEXT NOT NULL,
  total INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  score_pct REAL NOT NULL,
  duration_sec INTEGER NOT NULL,
  time_limit_sec INTEGER,
  detail TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
