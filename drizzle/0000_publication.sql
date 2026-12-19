CREATE TABLE IF NOT EXISTS entries (
 id TEXT PRIMARY KEY,
 edition INTEGER NOT NULL,
 state TEXT NOT NULL CHECK (state IN ('pending','published','changes','rejected','unpublished')),
 content TEXT NOT NULL CHECK (json_valid(content)),
 position INTEGER NOT NULL,
 receipt_hash TEXT UNIQUE,
 submitted INTEGER NOT NULL,
 published INTEGER,
 updated INTEGER NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 consent INTEGER,
 feedback TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS catalogue ON entries (edition,state,position);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS photographs (
 id TEXT PRIMARY KEY, edition INTEGER NOT NULL, src TEXT NOT NULL,
 alt TEXT NOT NULL, position INTEGER NOT NULL, visible INTEGER NOT NULL DEFAULT 1,
 revision INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS preferences (
 edition INTEGER PRIMARY KEY, config TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS journal (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, edition INTEGER NOT NULL, entry TEXT NOT NULL,
 actor TEXT NOT NULL, event TEXT NOT NULL, detail TEXT NOT NULL, stamp INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS limits (
 key TEXT PRIMARY KEY, expires INTEGER NOT NULL, hits INTEGER NOT NULL
);
