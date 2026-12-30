-- Apply once after schema.sql and visits.sql.
ALTER TABLE faculty ADD COLUMN department TEXT NOT NULL DEFAULT '';
ALTER TABLE faculty ADD COLUMN designation TEXT NOT NULL DEFAULT '';
ALTER TABLE visits ADD COLUMN response TEXT NOT NULL DEFAULT '';
ALTER TABLE visits ADD COLUMN followUp TEXT NOT NULL DEFAULT '';
ALTER TABLE visits ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
CREATE TABLE visit_changes (
 visit TEXT NOT NULL REFERENCES visits(id), revision INTEGER NOT NULL,
 editor TEXT NOT NULL, changed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 previous TEXT NOT NULL, PRIMARY KEY(visit, revision)
);
CREATE TABLE visit_links (
 visit TEXT PRIMARY KEY REFERENCES visits(id),
 registration TEXT NOT NULL REFERENCES registrations(id),
 linked_by TEXT NOT NULL, linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
