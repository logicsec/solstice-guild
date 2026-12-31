CREATE TABLE personal_plans (
  owner TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('gear','group','talent')),
  title TEXT NOT NULL COLLATE NOCASE,
  content TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (owner,kind,title)
);
