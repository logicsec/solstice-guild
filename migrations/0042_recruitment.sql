CREATE TABLE recruitment (
 id TEXT PRIMARY KEY,
 class_name TEXT NOT NULL,
 spec TEXT NOT NULL,
 role TEXT NOT NULL,
 priority TEXT NOT NULL CHECK(priority IN ('High','Medium','Low')),
 is_open INTEGER NOT NULL CHECK(is_open IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 1,
 UNIQUE(class_name,spec,role)
);
CREATE TABLE recruitment_settings (
 id INTEGER PRIMARY KEY CHECK(id=1),
 discord_url TEXT NOT NULL DEFAULT '',
 revision INTEGER NOT NULL DEFAULT 1
);
INSERT INTO recruitment_settings(id) VALUES(1);
