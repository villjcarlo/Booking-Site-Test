// Opens the SQLite database and makes sure all the tables exist.
// SQLite keeps the whole database in one file (db/movel.db), so there is no
// separate database program to install. We use the SQLite that comes with Node.js.
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'movel.db');

const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Databases made by an older version of Movel don't have the "role" column yet.
// This adds it, so the site keeps working after you pull new code.
const userColumns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
if (!userColumns.includes('role')) {
  db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
}

const discountColumns = db.prepare('PRAGMA table_info(discounts)').all().map((c) => c.name);
if (!discountColumns.includes('first_booking_only')) {
  db.exec('ALTER TABLE discounts ADD COLUMN first_booking_only INTEGER NOT NULL DEFAULT 0');
}

module.exports = db;
