// Saved items (heart button), profile, settings and the currency picker.
const express = require('express');
const db = require('../db/database');
const { requireLogin } = require('../lib/auth');
const { safeNextUrl, CURRENCIES, COUNTRIES, checkPassword, hashPassword, passwordProblems } = require('../lib/helpers');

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

// ---------- Profile ----------
function renderProfile(res, extra = {}, status = 200) {
  const userId = res.locals.user.id;
  const profile = db.prepare('SELECT full_name, country, phone_code, mobile, email, role, created_at FROM users WHERE id = ?').get(userId);
  const savedCount = db.prepare('SELECT COUNT(*) AS count FROM saved_items WHERE user_id = ?').get(userId).count;
  const bookingCount = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE user_id = ? AND status = 'confirmed'").get(userId).count;
  const reviewCount = db.prepare('SELECT COUNT(*) AS count FROM reviews WHERE user_id = ?').get(userId).count;
  res.status(status).render('profile', {
    title: 'My profile', profile, savedCount, bookingCount, reviewCount, countries: COUNTRIES,
    form: { full_name: profile.full_name, country: profile.country },
    detailErrors: [], passwordErrors: [], deleteErrors: [], ...extra,
  });
}

router.get('/profile', requireLogin, (req, res) => renderProfile(res));

// Edit name and country.
router.post('/profile', requireLogin, (req, res) => {
  const form = { full_name: String(req.body.full_name || '').trim(), country: String(req.body.country || '') };
  const errors = [];
  if (form.full_name.length < 2 || form.full_name.length > 100) errors.push('Please enter your full name (2 to 100 characters).');
  if (!COUNTRIES.find((c) => c.name === form.country)) errors.push('Please choose your country.');
  if (errors.length) return renderProfile(res, { form, detailErrors: errors }, 400);
  db.prepare('UPDATE users SET full_name = ?, country = ? WHERE id = ?').run(form.full_name, form.country, res.locals.user.id);
  req.flash('success', 'Your details have been saved.');
  res.redirect('/profile');
});

// Change password: the current password is needed first.
router.post('/profile/password', requireLogin, (req, res) => {
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(res.locals.user.id);
  const current = req.body.current_password || '';
  const next = req.body.new_password || '';
  const errors = [];
  if (!current || !checkPassword(current, user.password_hash)) {
    errors.push('Your current password is not correct.');
  } else {
    errors.push(...passwordProblems(next));
    if (next !== (req.body.confirm_password || '')) errors.push('The two new passwords do not match.');
    if (next && next === current) errors.push('The new password must be different from the current one.');
  }
  if (errors.length) return renderProfile(res, { passwordErrors: errors }, 400);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), res.locals.user.id);
  req.flash('success', 'Your password has been changed.');
  res.redirect('/profile');
});

// Delete account: needs the password and the word DELETE typed in.
router.post('/profile/delete', requireLogin, (req, res) => {
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(res.locals.user.id);
  const errors = [];
  if (!checkPassword(req.body.password || '', user.password_hash)) errors.push('Your password is not correct.');
  if ((req.body.confirm_text || '').trim() !== 'DELETE') errors.push('Type DELETE in capital letters to confirm.');
  if (errors.length) return renderProfile(res, { deleteErrors: errors }, 400);
  db.prepare('DELETE FROM users WHERE id = ?').run(res.locals.user.id); // bookings, saved items and reviews go too
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/?deleted=1');
  });
});

// ---------- Settings ----------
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
