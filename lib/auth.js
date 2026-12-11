// Helpers for logging in and for pages that need a logged-in user.
const crypto = require('crypto');
const db = require('../db/database');
const { sqlTime, safeNextUrl } = require('./helpers');

const OTP_MINUTES = 5;        // a code works for 5 minutes
const OTP_MAX_TRIES = 5;      // wrong tries allowed per code
const OTP_RESEND_SECONDS = 30; // wait time before asking for a new code
const MAX_FAILED_LOGINS = 5;  // wrong passwords before the account locks
const LOCK_MINUTES = 15;      // how long the account stays locked

// Pages that need a logged-in user use this. Others are sent to the login page.
function requireLogin(req, res, next) {
  if (res.locals.user) return next();
  req.flash('info', 'Please log in to continue.');
  const nextUrl = req.method === 'GET' ? req.originalUrl : safeNextUrl(req.body && req.body.next);
  res.redirect('/login?next=' + encodeURIComponent(nextUrl));
}

// Pages only some roles may open (for example the admin area).
// Usage: router.get('/admin', requireRole('admin', 'support'), ...)
function requireRole(...roles) {
  return (req, res, next) => {
    if (!res.locals.user) return requireLogin(req, res, next);
    if (roles.includes(res.locals.user.role)) return next();
    res.status(403).render('403', { title: 'Not allowed' });
  };
}

// Makes a new 6-digit test code for a user and removes any old ones.
function createOtp(userId) {
  db.prepare('DELETE FROM otp_codes WHERE user_id = ?').run(userId);
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const now = new Date();
  const expires = new Date(now.getTime() + OTP_MINUTES * 60000);
  db.prepare('INSERT INTO otp_codes (user_id, code, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(userId, code, sqlTime(expires), sqlTime(now));
  return code;
}

function latestOtp(userId) {
  return db.prepare('SELECT * FROM otp_codes WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
}

// Logs a user in. A new session id is made each time (stops "session fixation" attacks).
function logIn(req, userId, callback) {
  const currency = req.session.currency;
  req.session.regenerate((err) => {
    if (err) return callback(err);
    req.session.userId = userId;
    if (currency) req.session.currency = currency;
    callback();
  });
}

module.exports = {
  requireLogin, requireRole, createOtp, latestOtp, logIn,
  OTP_MINUTES, OTP_MAX_TRIES, OTP_RESEND_SECONDS, MAX_FAILED_LOGINS, LOCK_MINUTES,
};
