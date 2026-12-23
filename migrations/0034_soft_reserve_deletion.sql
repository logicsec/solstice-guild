-- Retire public links without cascading into historical Gargul awards.
ALTER TABLE sr_sheets ADD COLUMN deleted_at INTEGER;
-- Existing organizers retain account access and can issue their first private link.
ALTER TABLE sr_sheets ADD COLUMN manager_hash TEXT;
