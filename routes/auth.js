// Sign up, mobile number check (OTP), log in, log out and forgot password.
const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const {
  hashPassword, checkPassword, passwordProblems, isValidEmail, safeNextUrl, sqlTime, COUNTRIES,
} = require('../lib/helpers');
const {
  createOtp, latestOtp, logIn, OTP_MAX_TRIES, OTP_RESEND_SECONDS, MAX_FAILED_LOGINS, LOCK_MINUTES,
} = require('../lib/auth');

const router = express.Router();

// Logged-in users don't need the sign-up or login pages.
function guestOnly(req, res, next) {
  if (res.locals.user) return res.redirect('/');
  next();
}

// ================= Sign up =================

router.get('/signup', guestOnly, (req, res) => {
  res.render('signup', { title: 'Sign up', countries: COUNTRIES, form: {} });
});

router.post('/signup', guestOnly, (req, res) => {
  const form = {
    full_name: (req.body.full_name || '').trim(),
    country: req.body.country || '',
    mobile: (req.body.mobile || '').replace(/[\s-]/g, ''),
    email: (req.body.email || '').trim().toLowerCase(),
  };
  const password = req.body.password || '';
  const confirm = req.body.confirm_password || '';
  const errors = [];

  if (form.full_name.length < 2 || form.full_name.length > 100) {
    errors.push('Please enter your full name (2 to 100 characters).');
  }
  const country = COUNTRIES.find((c) => c.name === form.country);
  if (!country) errors.push('Please choose your country.');
  if (form.mobile.startsWith('0')) form.mobile = form.mobile.slice(1); // 0917... becomes 917...
  if (!/^\d{7,12}$/.test(form.mobile)) errors.push('Please enter a valid mobile number (7 to 12 digits).');
  if (!isValidEmail(form.email)) {
    errors.push('Please enter a valid email address.');
  } else if (db.prepare('SELECT id FROM users WHERE email = ?').get(form.email)) {
    errors.push('An account with this email already exists. Try logging in instead.');
  }
  errors.push(...passwordProblems(password));
  if (password !== confirm) errors.push('The two passwords do not match.');

  if (errors.length) {
    return res.status(400).render('signup', { title: 'Sign up', countries: COUNTRIES, form, errors });
  }

  const result = db.prepare(`
    INSERT INTO users (full_name, country, phone_code, mobile, email, password_hash)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(form.full_name, country.name, country.code, form.mobile, form.email, hashPassword(password));

  req.session.pendingUserId = Number(result.lastInsertRowid);
  createOtp(req.session.pendingUserId);
  res.redirect('/verify-phone');
});

// ================= Mobile number check (OTP) =================

function pendingUser(req) {
  if (!req.session.pendingUserId) return null;
  return db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.pendingUserId);
}

function renderVerify(req, res, user, errors = [], status = 200) {
  const otp = latestOtp(user.id);
  res.status(status).render('verify-phone', {
    title: 'Verify your mobile number',
    phone: `${user.phone_code} ${'•'.repeat(Math.max(0, user.mobile.length - 3))}${user.mobile.slice(-3)}`,
    otp,
    expiresAt: otp ? otp.expires_at.replace(' ', 'T') + 'Z' : null,
    resendAt: otp ? new Date(new Date(otp.created_at.replace(' ', 'T') + 'Z').getTime() + OTP_RESEND_SECONDS * 1000).toISOString() : null,
    errors,
  });
}

router.get('/verify-phone', (req, res) => {
  const user = pendingUser(req);
  if (!user) return res.redirect('/signup');
  renderVerify(req, res, user);
});

router.post('/verify-phone', (req, res, next) => {
  const user = pendingUser(req);
  if (!user) return res.redirect('/signup');
  const code = (req.body.code || '').trim();
  const otp = latestOtp(user.id);
  const now = sqlTime(new Date());

  if (!otp) return renderVerify(req, res, user, ['Please ask for a new code.'], 400);
  if (otp.expires_at < now) return renderVerify(req, res, user, ['This code has expired. Please ask for a new code.'], 400);
  if (otp.attempts >= OTP_MAX_TRIES) {
    return renderVerify(req, res, user, ['Too many wrong tries. Please ask for a new code.'], 400);
  }
  if (!/^\d{6}$/.test(code) || code !== otp.code) {
    db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(otp.id);
    const left = OTP_MAX_TRIES - otp.attempts - 1;
    const message = left > 0
      ? `That code is wrong. You have ${left} ${left === 1 ? 'try' : 'tries'} left.`
      : 'Too many wrong tries. Please ask for a new code.';
    return renderVerify(req, res, user, [message], 400);
  }

  db.prepare('UPDATE users SET phone_verified = 1 WHERE id = ?').run(user.id);
  db.prepare('DELETE FROM otp_codes WHERE user_id = ?').run(user.id);
  logIn(req, user.id, (err) => {
    if (err) return next(err);
    req.flash('success', `Your mobile number is verified. Welcome to Movel, ${user.full_name}!`);
    res.redirect('/');
  });
});

router.post('/verify-phone/resend', (req, res) => {
  const user = pendingUser(req);
  if (!user) return res.redirect('/signup');
  const otp = latestOtp(user.id);
  if (otp) {
    const secondsSince = (Date.now() - new Date(otp.created_at.replace(' ', 'T') + 'Z').getTime()) / 1000;
    if (secondsSince < OTP_RESEND_SECONDS) {
      const wait = Math.ceil(OTP_RESEND_SECONDS - secondsSince);
      return renderVerify(req, res, user, [`Please wait ${wait} seconds before asking for a new code.`], 429);
    }
  }
  createOtp(user.id);
  req.flash('success', 'A new code has been sent.');
  res.redirect('/verify-phone');
});

// ================= Log in / Log out =================

router.get('/login', guestOnly, (req, res) => {
  res.render('login', { title: 'Log in', form: {}, next: safeNextUrl(req.query.next) });
});

router.post('/login', guestOnly, (req, res, next) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const nextUrl = safeNextUrl(req.body.next);
  const showError = (message) => res.status(401).render('login', {
    title: 'Log in', form: { email }, next: nextUrl, errors: [message],
  });

  if (!email || !password) return showError('Please enter your email and password.');

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return showError('Invalid email or password.');

  const now = new Date();
  if (user.locked_until && user.locked_until > sqlTime(now)) {
    const minutes = Math.ceil((new Date(user.locked_until.replace(' ', 'T') + 'Z') - now) / 60000);
    return showError(`Your account is locked because of too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or reset your password.`);
  }

  if (!checkPassword(password, user.password_hash)) {
    const failed = user.failed_logins + 1;
    if (failed >= MAX_FAILED_LOGINS) {
      const until = new Date(now.getTime() + LOCK_MINUTES * 60000);
      db.prepare('UPDATE users SET failed_logins = 0, locked_until = ? WHERE id = ?').run(sqlTime(until), user.id);
      return showError(`Too many wrong passwords. Your account is locked for ${LOCK_MINUTES} minutes.`);
    }
    db.prepare('UPDATE users SET failed_logins = ? WHERE id = ?').run(failed, user.id);
    return showError('Invalid email or password.');
  }

  db.prepare('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?').run(user.id);

  if (!user.phone_verified) {
    req.session.pendingUserId = user.id;
    createOtp(user.id);
    req.flash('info', 'Please verify your mobile number to finish setting up your account.');
    return res.redirect('/verify-phone');
  }

  logIn(req, user.id, (err) => {
    if (err) return next(err);
    res.redirect(nextUrl);
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/?logged_out=1');
  });
});

// ================= Forgot password =================

router.get('/forgot-password', (req, res) => {
  res.render('forgot-password', { title: 'Forgot password', form: {}, sent: false, resetLink: null });
});

router.post('/forgot-password', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    return res.status(400).render('forgot-password', {
      title: 'Forgot password', form: { email }, sent: false, resetLink: null,
      errors: ['Please enter a valid email address.'],
    });
  }
  let resetLink = null;
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 30 * 60000); // 30 minutes
    db.prepare('INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)')
      .run(user.id, token, sqlTime(expires));
    resetLink = `/reset-password/${token}`;
  }
  res.render('forgot-password', { title: 'Forgot password', form: { email }, sent: true, resetLink });
});

function findReset(token) {
  const reset = db.prepare('SELECT * FROM password_resets WHERE token = ?').get(token);
  if (!reset || reset.used || reset.expires_at < sqlTime(new Date())) return null;
  return reset;
}

router.get('/reset-password/:token', (req, res) => {
  const reset = findReset(req.params.token);
  res.status(reset ? 200 : 400).render('reset-password', {
    title: 'Reset password', valid: Boolean(reset), token: req.params.token,
  });
});

router.post('/reset-password/:token', (req, res) => {
  const reset = findReset(req.params.token);
  if (!reset) {
    return res.status(400).render('reset-password', { title: 'Reset password', valid: false, token: req.params.token });
  }
  const password = req.body.password || '';
  const errors = passwordProblems(password);
  if (password !== (req.body.confirm_password || '')) errors.push('The two passwords do not match.');
  if (errors.length) {
    return res.status(400).render('reset-password', { title: 'Reset password', valid: true, token: req.params.token, errors });
  }
  db.prepare('UPDATE users SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?')
    .run(hashPassword(password), reset.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ?').run(reset.user_id);
  req.flash('success', 'Your password has been changed. You can now log in.');
  res.redirect('/login');
});

module.exports = router;
