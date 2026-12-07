CREATE TABLE character_readiness (
  region TEXT NOT NULL,
  ruleset INTEGER NOT NULL,
  character TEXT NOT NULL COLLATE NOCASE,
  class_name TEXT NOT NULL,
  readiness TEXT NOT NULL,
  readiness_note TEXT NOT NULL,
  reviewed_at TEXT NOT NULL,
  PRIMARY KEY (region, ruleset, character, class_name)
);

-- Store the realm context on existing one-off raids so it survives team deletion.
UPDATE raids AS r
SET settings = json_set(r.settings, '$.team.region', t.region, '$.team.ruleset', t.ruleset)
FROM raid_teams AS t
WHERE t.id = json_extract(r.settings, '$.team.id')
  AND json_extract(r.settings, '$.team.region') IS NULL;

WITH reviews AS (
  SELECT COALESCE(json_extract(r.settings, '$.team.region'), 'us') AS region,
    COALESCE(json_extract(r.settings, '$.team.ruleset'), 2) AS ruleset,
    trim(s.character) AS character, s.class_name, s.readiness, s.readiness_note, s.reviewed_at, s.raid_id, s.member
  FROM raid_signups s JOIN raids r ON r.id = s.raid_id
  WHERE s.reviewed_at IS NOT NULL
)
INSERT INTO character_readiness (region, ruleset, character, class_name, readiness, readiness_note, reviewed_at)
SELECT region, ruleset, character, class_name, readiness, readiness_note, reviewed_at
FROM (
  SELECT *,
    row_number() OVER (
      PARTITION BY region, ruleset, character COLLATE NOCASE, class_name
      ORDER BY reviewed_at DESC, raid_id, member
    ) AS review_rank
  FROM reviews
)
WHERE review_rank = 1;
