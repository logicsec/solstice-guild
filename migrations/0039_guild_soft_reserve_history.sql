-- Account-associated reservations and durable guild character links for awards.
-- Existing anonymous reservations and private organizer/editor capabilities remain unchanged.
ALTER TABLE sr_players ADD COLUMN member TEXT;
CREATE INDEX sr_players_member ON sr_players(member,sheet);
ALTER TABLE sr_awards ADD COLUMN character_slug TEXT;
CREATE INDEX sr_awards_character_slug ON sr_awards(character_slug,sheet);
