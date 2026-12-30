CREATE TABLE IF NOT EXISTS faculty (
 email TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
 google_id TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS industry_sites (
 site TEXT PRIMARY KEY, industry TEXT NOT NULL, location TEXT NOT NULL,
 address TEXT NOT NULL, sector TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS visits (
 id TEXT PRIMARY KEY, faculty TEXT NOT NULL REFERENCES faculty(email),
 site TEXT NOT NULL REFERENCES industry_sites(site),
 industry TEXT NOT NULL, location TEXT NOT NULL, address TEXT NOT NULL, sector TEXT NOT NULL,
 person TEXT NOT NULL, designation TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL,
 date TEXT NOT NULL, remarks TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS visits_by_faculty ON visits(faculty,date);
CREATE INDEX IF NOT EXISTS visits_by_site ON visits(site,date);
