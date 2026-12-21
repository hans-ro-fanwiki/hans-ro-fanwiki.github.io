-- Visit collector for a fresh database. No IP, user agent, query text or stable visitor id is stored.
-- budget: one row per (Taipei day, salted session hash). hr = Taipei hour of the first beacon (-1 unknown),
-- dv = device class m|d, rf = referrer class, en = entry page, f and f2 cover usage-features.json indices 0–29 and 30–59.
CREATE TABLE IF NOT EXISTS budget (day TEXT NOT NULL, h TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, hr INTEGER NOT NULL DEFAULT -1, dv TEXT NOT NULL DEFAULT '', rf TEXT NOT NULL DEFAULT '', en TEXT NOT NULL DEFAULT '', f INTEGER NOT NULL DEFAULT 0, f2 INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day,h));
-- daily: one JSON summary per finished day, written once by the stats endpoint.
CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, j TEXT NOT NULL);
