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
  role            TEXT    NOT NULL DEFAULT 'user',  -- 'user', 'support' or 'admin'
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
  is_active    INTEGER NOT NULL DEFAULT 1,
  first_booking_only INTEGER NOT NULL DEFAULT 0  -- 1 = only works if you have no paid bookings yet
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

-- ===== Added in round 2: bookings, payments, reviews, contact messages =====

CREATE TABLE IF NOT EXISTS bookings (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  ref               TEXT    NOT NULL UNIQUE,     -- booking number shown to the user, e.g. MV-7K3Q9P
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type         TEXT    NOT NULL,            -- 'flight', 'hotel', 'activity' or 'package'
  item_id           INTEGER NOT NULL,
  item_name         TEXT    NOT NULL,            -- copy of the name, kept even if the item is deleted later
  start_date        TEXT    NOT NULL,            -- 'YYYY-MM-DD'
  end_date          TEXT    NOT NULL,
  start_time        TEXT,                        -- departure time for flights ('YYYY-MM-DD HH:MM')
  adults            INTEGER NOT NULL,
  children          INTEGER NOT NULL DEFAULT 0,
  rooms             INTEGER NOT NULL DEFAULT 0,  -- hotels only
  nights            INTEGER NOT NULL DEFAULT 0,  -- hotels and packages
  unit_price        REAL    NOT NULL,            -- all money in PHP
  subtotal          REAL    NOT NULL,
  discount_code     TEXT,
  discount_amount   REAL    NOT NULL DEFAULT 0,
  taxes             REAL    NOT NULL DEFAULT 0,
  total             REAL    NOT NULL,
  lead_name         TEXT    NOT NULL,
  lead_email        TEXT    NOT NULL,
  lead_phone        TEXT    NOT NULL,
  special_requests  TEXT,
  status            TEXT    NOT NULL DEFAULT 'pending',  -- 'pending' (not paid), 'confirmed' or 'cancelled'
  refund_amount     REAL    NOT NULL DEFAULT 0,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  paid_at           TEXT,
  cancelled_at      TEXT
);

-- Each traveller on a flight booking (name, birthday, passport).
CREATE TABLE IF NOT EXISTS booking_travellers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id  INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  full_name   TEXT    NOT NULL,
  birth_date  TEXT    NOT NULL,
  passport    TEXT    NOT NULL
);

-- Every payment try, refund included. Only the last 4 card digits are ever saved.
CREATE TABLE IF NOT EXISTS payments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id  INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        TEXT    NOT NULL DEFAULT 'payment',  -- 'payment' or 'refund'
  amount      REAL    NOT NULL,
  card_brand  TEXT,
  card_last4  TEXT,
  status      TEXT    NOT NULL,                    -- 'succeeded' or 'declined'
  message     TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type   TEXT    NOT NULL,     -- 'hotel', 'activity' or 'package'
  item_id     INTEGER NOT NULL,
  rating      INTEGER NOT NULL,     -- 1 to 5 stars
  title       TEXT    NOT NULL,
  comment     TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, item_type, item_id)   -- one review per person per place
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket      TEXT    NOT NULL UNIQUE,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name        TEXT    NOT NULL,
  email       TEXT    NOT NULL,
  subject     TEXT    NOT NULL,
  booking_ref TEXT,
  message     TEXT    NOT NULL,
  status      TEXT    NOT NULL DEFAULT 'open',   -- 'open' or 'closed'
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
