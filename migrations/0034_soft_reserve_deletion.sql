-- Retire public links without cascading into historical Gargul awards.
ALTER TABLE sr_sheets ADD COLUMN deleted_at INTEGER;
