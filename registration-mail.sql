-- No backfill. Only new registrations can trigger messages.
CREATE TABLE IF NOT EXISTS registration_mail (
  registration TEXT NOT NULL REFERENCES registrations(id),
  kind TEXT NOT NULL CHECK(kind IN ('industry','admin')),
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','sent','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(registration,kind)
);
CREATE TRIGGER IF NOT EXISTS enqueue_registration_mail AFTER INSERT ON registrations
BEGIN
  INSERT INTO registration_mail(registration,kind) VALUES(NEW.id,'industry'),(NEW.id,'admin');
END;
