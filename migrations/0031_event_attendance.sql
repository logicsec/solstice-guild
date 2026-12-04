ALTER TABLE guild_event_signups ADD COLUMN status TEXT NOT NULL DEFAULT 'Going'
  CHECK (status IN ('Going', 'Late', 'Tentative', 'Absent'));
