-- NULL distinguishes earlier free-text entries until the player confirms a Forever profile.
ALTER TABLE sr_players ADD COLUMN forever_class TEXT;
