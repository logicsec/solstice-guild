-- Keep existing HR and SR choices on the exact list they came from.
-- Empty sheets and all new sheets use the AtlasLoot drop IDs.
ALTER TABLE sr_sheets ADD COLUMN catalog TEXT NOT NULL DEFAULT 'atlasloot'
  CHECK (catalog IN ('atlasloot','forevermybis'));
UPDATE sr_sheets SET catalog='forevermybis'
WHERE json_array_length(hard)>0 OR EXISTS (SELECT 1 FROM sr_players WHERE sheet=sr_sheets.id);
