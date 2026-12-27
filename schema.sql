CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  company TEXT NOT NULL,
  email TEXT NOT NULL,
  utr TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  details TEXT NOT NULL,
  files TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS intake_limits (
  bucket TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS intake_expiry ON intake_limits(expires);
