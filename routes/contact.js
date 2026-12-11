// The Contact us page. Messages are saved for the support team (see /admin/messages).
const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const { isValidEmail } = require('../lib/helpers');

const router = express.Router();
const SUBJECTS = ['Booking question', 'Payment problem', 'Cancellation', 'Feedback', 'Other'];

router.get('/contact', (req, res) => {
  const user = res.locals.user;
  const form = {
    name: user ? user.full_name : '',
    email: user ? user.email : '',
    subject: req.query.booking ? 'Booking question' : '',
    booking_ref: String(req.query.booking || '').slice(0, 9),
    message: '',
  };
  res.render('contact', { title: 'Contact us', form, subjects: SUBJECTS, ticket: null });
});

router.post('/contact', (req, res) => {
  const form = {
    name: String(req.body.name || '').trim(),
    email: String(req.body.email || '').trim().toLowerCase(),
    subject: String(req.body.subject || ''),
    booking_ref: String(req.body.booking_ref || '').trim().toUpperCase(),
    message: String(req.body.message || '').trim(),
  };
  const errors = [];
  if (form.name.length < 2 || form.name.length > 100) errors.push('Please enter your name.');
  if (!isValidEmail(form.email)) errors.push('Please enter a valid email address.');
  if (!SUBJECTS.includes(form.subject)) errors.push('Please choose a subject.');
  if (form.booking_ref && !/^MV-[A-Z0-9]{6}$/.test(form.booking_ref)) errors.push('Booking numbers look like MV-ABC123.');
  if (form.message.length < 10 || form.message.length > 2000) errors.push('Your message must be 10 to 2,000 characters.');
  if (errors.length) return res.status(400).render('contact', { title: 'Contact us', form, subjects: SUBJECTS, ticket: null, errors });

  const ticket = 'T-' + String(crypto.randomInt(100000, 1000000));
  db.prepare(`INSERT INTO contact_messages (ticket, user_id, name, email, subject, booking_ref, message)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(ticket, res.locals.user ? res.locals.user.id : null, form.name, form.email, form.subject, form.booking_ref || null, form.message);
  res.render('contact', { title: 'Message sent', form, subjects: SUBJECTS, ticket });
});

module.exports = router;
