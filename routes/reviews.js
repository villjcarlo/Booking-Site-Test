// Writing and deleting reviews.
const express = require('express');
const db = require('../db/database');
const { requireLogin } = require('../lib/auth');
const { REVIEW_TYPES, canReview } = require('../lib/reviews');
const { TABLES } = require('../lib/booking');

const router = express.Router();

router.post('/reviews', requireLogin, (req, res) => {
  const type = req.body.item_type;
  const itemId = parseInt(req.body.item_id, 10);
  if (!REVIEW_TYPES.includes(type) || !itemId || !db.prepare(`SELECT id FROM ${TABLES[type]} WHERE id = ?`).get(itemId)) {
    return res.status(400).render('404', { title: 'Page not found' });
  }
  const back = `/${type}/${itemId}#reviews`;
  const rating = parseInt(req.body.rating, 10);
  const title = String(req.body.title || '').trim();
  const comment = String(req.body.comment || '').trim();

  const allowed = canReview(type, itemId, res.locals.user);
  const errors = [];
  if (!allowed.canWrite) {
    errors.push(allowed.reason === 'already' ? 'You have already reviewed this.' : 'You can only review places you have booked and visited.');
  } else {
    if (!(rating >= 1 && rating <= 5)) errors.push('Please choose a rating from 1 to 5 stars.');
    if (title.length < 3 || title.length > 100) errors.push('The title must be 3 to 100 characters.');
    if (comment.length < 10 || comment.length > 1000) errors.push('The review must be 10 to 1,000 characters.');
  }
  if (errors.length) {
    req.session.reviewDraft = { type, itemId, rating, title, comment, errors };
    return res.redirect(back);
  }
  db.prepare('INSERT INTO reviews (user_id, item_type, item_id, rating, title, comment) VALUES (?, ?, ?, ?, ?, ?)')
    .run(res.locals.user.id, type, itemId, rating, title, comment);
  req.flash('success', 'Thanks! Your review has been posted.');
  res.redirect(back);
});

// The writer can delete their own review. Admin and support can delete any review.
router.post('/reviews/:id(\\d+)/delete', requireLogin, (req, res) => {
  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(req.params.id));
  if (!review) return res.status(404).render('404', { title: 'Page not found' });
  const user = res.locals.user;
  if (review.user_id !== user.id && !['admin', 'support'].includes(user.role)) {
    return res.status(403).render('403', { title: 'Not allowed' });
  }
  db.prepare('DELETE FROM reviews WHERE id = ?').run(review.id);
  req.flash('success', 'The review has been deleted.');
  res.redirect(req.body.next && req.body.next.startsWith('/admin') ? '/admin/reviews' : `/${review.item_type}/${review.item_id}#reviews`);
});

module.exports = router;
