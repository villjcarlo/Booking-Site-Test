-- Tables for the Movel travel booking site.
-- This file runs every time the server starts. "IF NOT EXISTS" means a table
-- is only created the first time, so your data is kept between restarts.

CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name       TEXT    NOT NULL,
  country         TEXT    NOT NULL,
  phone_code      TEXT    NOT NULL,           -- e.g. +63
  mobile          TEXT    NOT NULL,           -- digits only, without the country code
  email           TEXT    NOT NULL UNIQUE,    -- always saved in lowercase
  password_hash   TEXT    NOT NULL,
  phone_verified  INTEGER NOT NULL DEFAULT 0, -- 1 after the OTP code is entered
  failed_logins   INTEGER NOT NULL DEFAULT 0,
  locked_until    TEXT,                       -- time the account unlocks, if locked
  currency        TEXT    NOT NULL DEFAULT 'PHP',
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- One-time codes for checking the mobile number (test codes, shown on screen).
CREATE TABLE IF NOT EXISTS otp_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code        TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL
);

-- Links for "Forgot password".
CREATE TABLE IF NOT EXISTS password_resets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT    NOT NULL UNIQUE,
  expires_at  TEXT    NOT NULL,
  used        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS destinations (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  city      TEXT    NOT NULL UNIQUE,
  country   TEXT    NOT NULL,
  tagline   TEXT    NOT NULL,
  is_top    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS flights (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  airline           TEXT    NOT NULL,
  flight_number     TEXT    NOT NULL,
  origin            TEXT    NOT NULL,
  destination       TEXT    NOT NULL,
  depart_time       TEXT    NOT NULL,  -- 'YYYY-MM-DD HH:MM'
  arrive_time       TEXT    NOT NULL,
  duration_minutes  INTEGER NOT NULL,
  stops             INTEGER NOT NULL DEFAULT 0,
  cabin             TEXT    NOT NULL DEFAULT 'Economy',
  price             REAL    NOT NULL,  -- per person, in PHP
  seats_left        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hotels (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  name             TEXT    NOT NULL,
  city             TEXT    NOT NULL,
  address          TEXT    NOT NULL,
  stars            INTEGER NOT NULL,
  rating           REAL    NOT NULL,   -- guest review score out of 10
  review_count     INTEGER NOT NULL,
  price_per_night  REAL    NOT NULL,   -- in PHP
  rooms_left       INTEGER NOT NULL,
  amenities        TEXT    NOT NULL,   -- comma separated
  description      TEXT    NOT NULL,
  is_featured      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS activities (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL,
  city            TEXT    NOT NULL,
  category        TEXT    NOT NULL,   -- e.g. Tour, Outdoors, Food, Culture
  duration_hours  REAL    NOT NULL,
  rating          REAL    NOT NULL,   -- out of 5
  review_count    INTEGER NOT NULL,
  price           REAL    NOT NULL,   -- per person, in PHP
  description     TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS packages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL,
  destination     TEXT    NOT NULL,
  nights          INTEGER NOT NULL,
  price           REAL    NOT NULL,   -- per person, in PHP
  original_price  REAL,               -- set when the package is on a deal
  includes        TEXT    NOT NULL,   -- comma separated
  description     TEXT    NOT NULL,
  is_featured     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS discounts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  code         TEXT    NOT NULL UNIQUE,
  description  TEXT    NOT NULL,
  percent_off  INTEGER NOT NULL,
  applies_to   TEXT    NOT NULL,      -- 'flight', 'hotel', 'activity', 'package' or 'all'
  valid_until  TEXT    NOT NULL,
  is_active    INTEGER NOT NULL DEFAULT 1
);

-- Items a user saved with the heart button.
CREATE TABLE IF NOT EXISTS saved_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type   TEXT    NOT NULL,       -- 'flight', 'hotel', 'activity' or 'package'
  item_id     INTEGER NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, item_type, item_id)
);
