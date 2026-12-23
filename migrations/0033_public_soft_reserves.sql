CREATE TABLE sr_sheets (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  title TEXT NOT NULL,
  instance TEXT NOT NULL,
  pick_limit INTEGER NOT NULL CHECK (pick_limit BETWEEN 1 AND 5),
  blind INTEGER NOT NULL CHECK (blind IN (0,1)),
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','open','locked')),
  hard TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(hard)),
  revision INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE INDEX sr_owner ON sr_sheets(owner, created DESC);

CREATE TABLE sr_players (
  sheet TEXT NOT NULL REFERENCES sr_sheets(id) ON DELETE CASCADE,
  name_key TEXT NOT NULL,
  character TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  picks TEXT NOT NULL CHECK (json_valid(picks)),
  revision INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (sheet, name_key),
  UNIQUE (sheet, secret_hash)
);

CREATE TABLE sr_awards (
  sheet TEXT NOT NULL REFERENCES sr_sheets(id) ON DELETE CASCADE,
  award_key TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  recipient TEXT NOT NULL,
  awarded_at TEXT NOT NULL,
  offspec TEXT NOT NULL,
  imported_at INTEGER NOT NULL,
  PRIMARY KEY (sheet, award_key)
);
