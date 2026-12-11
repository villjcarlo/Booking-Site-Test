// The main server file. Start it with:  npm start
// Then open http://localhost:3000 in your browser.
const express = require('express');
const session = require('express-session');
const crypto = require('crypto');
const path = require('path');
const db = require('./db/database');
const { formatMoney, formatDuration, CURRENCIES, today } = require('./lib/helpers');

// If the database is empty (first run), fill it with sample data automatically.
if (db.prepare('SELECT COUNT(*) AS count FROM flights').get().count === 0) {
  require('./db/seed')();
  console.log('Database was empty, so sample data was added.');
}

const app = express();
const PORT = process.env.PORT || 3000;

// EJS lets us write HTML pages with small bits of JavaScript inside (views/*.ejs).
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Files in /public (CSS, JavaScript, images) are sent to the browser as they are.
app.use(express.static(path.join(__dirname, 'public')));
// Lets the server read data sent from HTML forms.
app.use(express.urlencoded({ extended: false }));

// Sessions remember who is logged in, using a cookie in the browser.
app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }, // 8 hours
}));

// Runs before every page: makes common values available to all pages.
app.use((req, res, next) => {
  // The logged-in user (or null).
  res.locals.user = null;
  if (req.session.userId) {
    const user = db.prepare('SELECT id, full_name, email, currency, role FROM users WHERE id = ?').get(req.session.userId);
    if (user) res.locals.user = user;
    else delete req.session.userId;
  }

  // Currency: saved in the session, or the user's saved choice, or PHP.
  const currency = req.session.currency || (res.locals.user && res.locals.user.currency) || 'PHP';
  res.locals.currency = CURRENCIES[currency] ? currency : 'PHP';
  res.locals.currencies = Object.keys(CURRENCIES);
  res.locals.money = (amountInPhp) => formatMoney(amountInPhp, res.locals.currency);
  res.locals.formatDuration = formatDuration;

  // Which items the user saved, so heart buttons show as filled.
  res.locals.savedKeys = new Set();
  if (res.locals.user) {
    db.prepare('SELECT item_type, item_id FROM saved_items WHERE user_id = ?')
      .all(res.locals.user.id)
      .forEach((s) => res.locals.savedKeys.add(`${s.item_type}:${s.item_id}`));
  }

  // One-time messages ("flash" messages) shown at the top of the next page.
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  req.flash = (type, text) => { req.session.flash = { type, text }; };

  res.locals.currentPath = req.path;
  res.locals.currentUrl = req.originalUrl;
  res.locals.today = today();
  res.locals.search = {};
  res.locals.errors = [];
  next();
});

// ---------- Routes (pages) ----------
app.use(require('./routes/auth'));
app.use(require('./routes/pages'));
app.use(require('./routes/search'));
app.use(require('./routes/account'));
app.use(require('./routes/booking'));
app.use(require('./routes/reviews'));
app.use(require('./routes/contact'));
app.use('/admin', require('./routes/admin'));

// Simple check that the server is running (useful for automated tests).
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Any other address shows a "page not found" page.
app.use((req, res) => res.status(404).render('404', { title: 'Page not found' }));

// If something breaks on the server, show a friendly error page.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'Something went wrong' });
});

app.listen(PORT, () => {
  console.log(`Movel is running at http://localhost:${PORT}`);
});
