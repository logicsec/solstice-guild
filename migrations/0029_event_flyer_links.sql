ALTER TABLE guild_events ADD COLUMN flyer_id TEXT;
UPDATE guild_events SET flyer_id = lower(hex(randomblob(16)));
CREATE UNIQUE INDEX guild_events_flyer_id ON guild_events(flyer_id);
CREATE TRIGGER guild_events_assign_flyer_id AFTER INSERT ON guild_events
WHEN NEW.flyer_id IS NULL
BEGIN
  UPDATE guild_events SET flyer_id = lower(hex(randomblob(16))) WHERE id = NEW.id;
END;

ALTER TABLE raids ADD COLUMN flyer_id TEXT;
UPDATE raids SET flyer_id = lower(hex(randomblob(16)));
CREATE UNIQUE INDEX raids_flyer_id ON raids(flyer_id);
CREATE TRIGGER raids_assign_flyer_id AFTER INSERT ON raids
WHEN NEW.flyer_id IS NULL
BEGIN
  UPDATE raids SET flyer_id = lower(hex(randomblob(16))) WHERE id = NEW.id;
END;
