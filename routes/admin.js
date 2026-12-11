// The admin area. Two staff roles can use it:
//   support: dashboard, bookings (view only), reviews and contact messages
//   admin:   everything support can do, plus flights, hotels, activities,
//            packages, promo codes and user roles
// Normal users get a "Not allowed" page (403).
const express = require('express');
const db = require('../db/database');
const { requireRole } = require('../lib/auth');
const { RESOURCES, readForm } = require('../lib/admin-resources');
const { today } = require('../lib/helpers');

const router = express.Router();
const staff = requireRole('admin', 'support');
const adminOnly = requireRole('admin');
const PER_PAGE = 25;
const ROLES = ['user', 'support', 'admin'];

function likeText(text) {
  return '%' + text.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
}

// ---------- Dashboard ----------
router.get('/', staff, (req, res) => {
  const count = (sql, ...p) => db.prepare(sql).get(...p).n;
  const stats = {
    users: count('SELECT COUNT(*) AS n FROM users'),
    confirmed: count("SELECT COUNT(*) AS n FROM bookings WHERE status = 'confirmed'"),
    pending: count("SELECT COUNT(*) AS n FROM bookings WHERE status = 'pending'"),
    revenue: db.prepare("SELECT COALESCE(SUM(CASE WHEN kind = 'payment' THEN amount ELSE -amount END), 0) AS n FROM payments WHERE status = 'succeeded'").get().n,
    reviews: count('SELECT COUNT(*) AS n FROM reviews'),
    openMessages: count("SELECT COUNT(*) AS n FROM contact_messages WHERE status = 'open'"),
    upcoming: count("SELECT COUNT(*) AS n FROM bookings WHERE status = 'confirmed' AND start_date >= ?", today()),
  };
  const recent = db.prepare(`SELECT b.*, u.email FROM bookings b JOIN users u ON u.id = b.user_id ORDER BY b.created_at DESC, b.id DESC LIMIT 8`).all();
  res.render('admin/dashboard', { title: 'Admin', section: 'dashboard', stats, recent });
});

// ---------- Bookings (view only) ----------
router.get('/bookings', staff, (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const status = ['pending', 'confirmed', 'cancelled'].includes(req.query.status) ? req.query.status : '';
  const where = [];
  const params = [];
  if (q) { where.push("(b.ref LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR b.item_name LIKE ? ESCAPE '\\')"); params.push(likeText(q), likeText(q), likeText(q)); }
  if (status) { where.push('b.status = ?'); params.push(status); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const bookings = db.prepare(`SELECT b.*, u.email FROM bookings b JOIN users u ON u.id = b.user_id ${whereSql} ORDER BY b.created_at DESC, b.id DESC LIMIT 200`).all(...params);
  res.render('admin/bookings', { title: 'Bookings', section: 'bookings', bookings, q, status });
});

// ---------- Reviews ----------
router.get('/reviews', staff, (req, res) => {
  const reviews = db.prepare(`SELECT r.*, u.email FROM reviews r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC, r.id DESC`).all();
  res.render('admin/reviews', { title: 'Reviews', section: 'reviews', reviews });
});

// ---------- Contact messages ----------
router.get('/messages', staff, (req, res) => {
  const status = req.query.status === 'closed' ? 'closed' : 'open';
  const messages = db.prepare('SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC, id DESC').all(status);
  res.render('admin/messages', { title: 'Messages', section: 'messages', messages, status });
});

router.post('/messages/:id(\\d+)/status', staff, (req, res) => {
  const status = req.body.status === 'closed' ? 'closed' : 'open';
  db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  req.flash('success', status === 'closed' ? 'Message closed.' : 'Message reopened.');
  res.redirect('/admin/messages' + (status === 'closed' ? '' : '?status=closed'));
});

// ---------- Users and roles (admin only) ----------
router.get('/users', adminOnly, (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const users = q
    ? db.prepare("SELECT * FROM users WHERE email LIKE ? ESCAPE '\\' OR full_name LIKE ? ESCAPE '\\' ORDER BY id").all(likeText(q), likeText(q))
    : db.prepare('SELECT * FROM users ORDER BY id').all();
  res.render('admin/users', { title: 'Users', section: 'users', users, roles: ROLES, q });
});

router.post('/users/:id(\\d+)/role', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const role = req.body.role;
  if (id === res.locals.user.id) {
    req.flash('error', 'You cannot change your own role.');
  } else if (!ROLES.includes(role)) {
    req.flash('error', 'That role does not exist.');
  } else if (!db.prepare('SELECT id FROM users WHERE id = ?').get(id)) {
    req.flash('error', 'That user does not exist.');
  } else {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    req.flash('success', `Role changed to ${role}.`);
  }
  res.redirect('/admin/users');
});

// ---------- Flights, hotels, activities, packages, promo codes (admin only) ----------
// One set of routes works for all of them, using the descriptions in lib/admin-resources.js.
const RES_PATTERN = ':resource(hotels|activities|packages|discounts|flights)';

router.get(`/${RES_PATTERN}`, adminOnly, (req, res) => {
  const r = RESOURCES[req.params.resource];
  const q = String(req.query.q || '').trim().slice(0, 100);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const whereSql = q ? 'WHERE ' + r.search.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ') : '';
  const params = q ? r.search.map(() => likeText(q)) : [];
  const total = db.prepare(`SELECT COUNT(*) AS n FROM ${r.table} ${whereSql}`).get(...params).n;
  const rows = db.prepare(`SELECT * FROM ${r.table} ${whereSql} ORDER BY ${r.order}, id LIMIT ? OFFSET ?`).all(...params, PER_PAGE, (page - 1) * PER_PAGE);
  res.render('admin/list', {
    title: r.label, section: req.params.resource, r, key: req.params.resource, rows, q, page, total,
    pages: Math.max(1, Math.ceil(total / PER_PAGE)),
  });
});

function renderForm(res, key, item, values, errors = [], status = 200) {
  const r = RESOURCES[key];
  res.status(status).render('admin/form', {
    title: `${item ? 'Edit' : 'Add'} ${r.single}`, section: key, r, key, item, values, errors,
  });
}

router.get(`/${RES_PATTERN}/new`, adminOnly, (req, res) => {
  const values = {};
  RESOURCES[req.params.resource].fields.forEach((f) => { values[f.name] = f.type === 'checkbox' ? 1 : ''; });
  renderForm(res, req.params.resource, null, values);
});

router.post(`/${RES_PATTERN}/new`, adminOnly, (req, res) => {
  const key = req.params.resource;
  const r = RESOURCES[key];
  const { values, errors } = readForm(r, req.body);
  if (errors.length) return renderForm(res, key, null, values, errors, 400);
  const names = r.fields.map((f) => f.name);
  try {
    db.prepare(`INSERT INTO ${r.table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`).run(...names.map((n) => values[n]));
  } catch (err) {
    if (/UNIQUE/.test(err.message)) return renderForm(res, key, null, values, ['Another item already uses that code.'], 400);
    throw err;
  }
  req.flash('success', `The ${r.single} has been added.`);
  res.redirect(`/admin/${key}`);
});

router.get(`/${RES_PATTERN}/:id(\\d+)/edit`, adminOnly, (req, res, next) => {
  const key = req.params.resource;
  const item = db.prepare(`SELECT * FROM ${RESOURCES[key].table} WHERE id = ?`).get(Number(req.params.id));
  if (!item) return next();
  renderForm(res, key, item, item);
});

router.post(`/${RES_PATTERN}/:id(\\d+)/edit`, adminOnly, (req, res, next) => {
  const key = req.params.resource;
  const r = RESOURCES[key];
  const item = db.prepare(`SELECT * FROM ${r.table} WHERE id = ?`).get(Number(req.params.id));
  if (!item) return next();
  const { values, errors } = readForm(r, req.body);
  if (errors.length) return renderForm(res, key, item, values, errors, 400);
  const names = r.fields.map((f) => f.name);
  try {
    db.prepare(`UPDATE ${r.table} SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`).run(...names.map((n) => values[n]), item.id);
  } catch (err) {
    if (/UNIQUE/.test(err.message)) return renderForm(res, key, item, values, ['Another item already uses that code.'], 400);
    throw err;
  }
  req.flash('success', `The ${r.single} has been saved.`);
  res.redirect(`/admin/${key}`);
});

router.post(`/${RES_PATTERN}/:id(\\d+)/delete`, adminOnly, (req, res) => {
  const key = req.params.resource;
  const r = RESOURCES[key];
  const id = Number(req.params.id);
  // Past bookings keep a copy of the item's name, so they still make sense after a delete.
  db.prepare(`DELETE FROM ${r.table} WHERE id = ?`).run(id);
  if (key !== 'discounts') {
    db.prepare('DELETE FROM saved_items WHERE item_type = ? AND item_id = ?').run(r.single, id);
    db.prepare('DELETE FROM reviews WHERE item_type = ? AND item_id = ?').run(r.single, id);
  }
  req.flash('success', `The ${r.single} has been deleted.`);
  res.redirect(`/admin/${key}`);
});

module.exports = router;
