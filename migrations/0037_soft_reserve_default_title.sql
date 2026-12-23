-- Names entered before automatic naming was introduced are always custom.
ALTER TABLE sr_sheets ADD COLUMN auto_title INTEGER NOT NULL DEFAULT 0 CHECK (auto_title IN (0,1));
