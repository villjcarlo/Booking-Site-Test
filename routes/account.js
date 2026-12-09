// Saved items (heart button), profile, settings and the currency picker.
const express = require('express');
const db = require('../db/database');
const { requireLogin } = require('../lib/auth');
const { safeNextUrl, CURRENCIES } = require('../lib/helpers');

const router = express.Router();
const SAVED_TABLES = { flight: 'flights', hotel: 'hotels', activity: 'activities', package: 'packages' };

// ---------- Currency picker in the navigation bar ----------
router.post('/currency', (req, res) => {
  const currency = req.body.currency;
  if (CURRENCIES[currency]) {
    req.session.currency = currency;
    if (res.locals.user) db.prepare('UPDATE users SET currency = ? WHERE id = ?').run(currency, res.locals.user.id);
  }
  res.redirect(safeNextUrl(req.body.next));
});

// ---------- Saved items ----------
router.post('/saved/toggle', requireLogin, (req, res) => {
  const type = req.body.item_type;
  const id = parseInt(req.body.item_id, 10);
  const back = safeNextUrl(req.body.next);
  if (!SAVED_TABLES[type] || !id || !db.prepare(`SELECT id FROM ${SAVED_TABLES[type]} WHERE id = ?`).get(id)) {
    return res.redirect(back);
  }
  const userId = res.locals.user.id;
  const existing = db.prepare('SELECT id FROM saved_items WHERE user_id = ? AND item_type = ? AND item_id = ?').get(userId, type, id);
  if (existing) {
    db.prepare('DELETE FROM saved_items WHERE id = ?').run(existing.id);
    req.flash('info', 'Removed from your saved items.');
  } else {
    db.prepare('INSERT INTO saved_items (user_id, item_type, item_id) VALUES (?, ?, ?)').run(userId, type, id);
    req.flash('success', 'Saved! You can find it under Saved in your profile menu.');
  }
  res.redirect(back);
});

router.get('/saved', requireLogin, (req, res) => {
  const rows = db.prepare('SELECT * FROM saved_items WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(res.locals.user.id);
  const items = rows
    .map((row) => ({
      type: row.item_type,
      item: db.prepare(`SELECT * FROM ${SAVED_TABLES[row.item_type]} WHERE id = ?`).get(row.item_id),
    }))
    .filter((entry) => entry.item);
  res.render('saved', { title: 'Saved', items });
});

// ---------- Profile and settings ----------
router.get('/profile', requireLogin, (req, res) => {
  const profile = db.prepare('SELECT full_name, country, phone_code, mobile, email, created_at FROM users WHERE id = ?').get(res.locals.user.id);
  const savedCount = db.prepare('SELECT COUNT(*) AS count FROM saved_items WHERE user_id = ?').get(res.locals.user.id).count;
  res.render('profile', { title: 'My profile', profile, savedCount });
});

router.get('/settings', requireLogin, (req, res) => {
  res.render('settings', { title: 'Settings' });
});

router.post('/settings', requireLogin, (req, res) => {
  const currency = req.body.currency;
  if (CURRENCIES[currency]) {
    db.prepare('UPDATE users SET currency = ? WHERE id = ?').run(currency, res.locals.user.id);
    req.session.currency = currency;
  }
  req.flash('success', 'Your settings have been saved.');
  res.redirect('/settings');
});

module.exports = router;
