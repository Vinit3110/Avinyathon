-- Preserve existing profiles. The directory number never leaves administrator responses.
CREATE TABLE IF NOT EXISTS faculty_numbers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL REFERENCES faculty(email)
);
INSERT INTO faculty_numbers(email)
  SELECT email FROM faculty WHERE email NOT IN (SELECT email FROM faculty_numbers) ORDER BY email;
CREATE TRIGGER IF NOT EXISTS assign_faculty_number AFTER INSERT ON faculty
BEGIN
  INSERT INTO faculty_numbers(email) VALUES(NEW.email);
END;

CREATE TABLE IF NOT EXISTS faculty_access_requests (
  email TEXT PRIMARY KEY NOT NULL,
  google_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, department TEXT NOT NULL, designation TEXT NOT NULL, phone TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('Pending','Changes requested','Rejected','Approved')),
  revision INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '', actor TEXT NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS faculty_access_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL REFERENCES faculty_access_requests(email),
  revision INTEGER NOT NULL, state TEXT NOT NULL, actor TEXT NOT NULL,
  note TEXT NOT NULL, updated TEXT NOT NULL,
  UNIQUE(email,revision)
);
CREATE TRIGGER IF NOT EXISTS access_created AFTER INSERT ON faculty_access_requests
BEGIN
  INSERT INTO faculty_access_history(email,revision,state,actor,note,updated)
  VALUES(NEW.email,NEW.revision,NEW.state,NEW.actor,NEW.note,NEW.updated);
END;
CREATE TRIGGER IF NOT EXISTS access_changed AFTER UPDATE ON faculty_access_requests
BEGIN
  INSERT INTO faculty_access_history(email,revision,state,actor,note,updated)
  VALUES(NEW.email,NEW.revision,NEW.state,NEW.actor,NEW.note,NEW.updated);
  INSERT INTO faculty(email,google_id,name,department,designation,active)
  SELECT NEW.email, NEW.google_id, NEW.name, NEW.department, NEW.designation, 1
  WHERE NEW.state='Approved' AND OLD.state='Pending';
END;
-- Neither the directory editor nor a bulk import can override an outstanding decision.
CREATE TRIGGER IF NOT EXISTS guard_faculty_request BEFORE INSERT ON faculty
WHEN EXISTS(SELECT 1 FROM faculty_access_requests WHERE email=NEW.email AND state!='Approved')
BEGIN
  SELECT RAISE(ABORT,'Review faculty request first');
END;
