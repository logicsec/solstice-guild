-- The raid is a calendar day. A sheet's creation time cannot tell us when it runs.
ALTER TABLE sr_sheets ADD COLUMN raid_date TEXT;
