CREATE TABLE IF NOT EXISTS tenants (
 phone TEXT PRIMARY KEY, name TEXT NOT NULL, instructions TEXT NOT NULL, active INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
 id TEXT PRIMARY KEY, phone TEXT NOT NULL REFERENCES tenants(phone),
 contact TEXT NOT NULL, body TEXT NOT NULL, reply TEXT, state TEXT NOT NULL,
 created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS recent ON messages(created);
CREATE INDEX IF NOT EXISTS history ON messages(phone,contact,created);
CREATE INDEX IF NOT EXISTS quota ON messages(phone,created);
