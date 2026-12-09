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

module.exports = db;
