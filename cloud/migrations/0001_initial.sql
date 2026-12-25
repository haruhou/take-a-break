-- Small single-team pilot. The revision compare-and-swap makes room changes atomic.
CREATE TABLE IF NOT EXISTS hub_state (
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL
);
INSERT OR IGNORE INTO hub_state (id, body) VALUES (1, '{"room":null}');
CREATE TABLE IF NOT EXISTS presence (member_id TEXT PRIMARY KEY, last_seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admissions (id INTEGER PRIMARY KEY CHECK(id=1), window INTEGER NOT NULL, attempts INTEGER NOT NULL);
