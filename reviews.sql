-- Additive migration. One stream per payment or statement.
CREATE TABLE IF NOT EXISTS registration_reviews (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  registration TEXT NOT NULL REFERENCES registrations(id),
  subject TEXT NOT NULL CHECK(subject IN ('Payment','PS 1','PS 2')),
  revision INTEGER NOT NULL CHECK(revision > 0),
  previous TEXT NOT NULL,
  decision TEXT NOT NULL,
  note TEXT NOT NULL CHECK(length(note) <= 500),
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  changed TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  UNIQUE(registration, subject, revision)
);
