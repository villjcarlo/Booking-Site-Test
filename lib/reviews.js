// Reviews and ratings: who can write one, and the summary shown on details pages.
const db = require('../db/database');
const { today } = require('./helpers');

const REVIEW_TYPES = ['hotel', 'activity', 'package'];

// Everything a details page needs about reviews.
function reviewInfo(type, itemId, user) {
  if (!REVIEW_TYPES.includes(type)) return null;
  const list = db.prepare(`
    SELECT r.*, u.full_name FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.item_type = ? AND r.item_id = ? ORDER BY r.created_at DESC, r.id DESC`).all(type, itemId);
  const average = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
  const counts = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: list.filter((r) => r.rating === stars).length }));
  return { list, average, counts, ...canReview(type, itemId, user) };
}

// You can review a place once, after a paid trip there has ended.
function canReview(type, itemId, user) {
  if (!user) return { canWrite: false, reason: 'login' };
  const mine = db.prepare('SELECT id FROM reviews WHERE user_id = ? AND item_type = ? AND item_id = ?').get(user.id, type, itemId);
  if (mine) return { canWrite: false, reason: 'already' };
  const trip = db.prepare(`SELECT id FROM bookings WHERE user_id = ? AND item_type = ? AND item_id = ?
                           AND status = 'confirmed' AND end_date < ? LIMIT 1`).get(user.id, type, itemId, today());
  if (!trip) return { canWrite: false, reason: 'no-trip' };
  return { canWrite: true, reason: null };
}

module.exports = { REVIEW_TYPES, reviewInfo, canReview };
