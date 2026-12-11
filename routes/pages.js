// Home page, packages, deals and the details page for each item.
const express = require('express');
const db = require('../db/database');
const { readSearch, travellers, nights, searchQueryString } = require('../lib/search');
const { today, isValidDateString } = require('../lib/helpers');
const { reviewInfo } = require('../lib/reviews');

const router = express.Router();

// ---------- Home page ----------
router.get('/', (req, res) => {
  const destinations = db.prepare(`
    SELECT d.*,
      (SELECT MIN(price_per_night) FROM hotels h WHERE h.city = d.city) AS from_price
    FROM destinations d WHERE is_top = 1 ORDER BY id`).all();
  const packages = db.prepare('SELECT * FROM packages WHERE is_featured = 1 ORDER BY (original_price IS NULL), price LIMIT 4').all();
  const deals = db.prepare("SELECT * FROM discounts WHERE is_active = 1 AND valid_until >= ? ORDER BY percent_off DESC LIMIT 4").all(today());
  const hotels = db.prepare('SELECT * FROM hotels WHERE is_featured = 1 ORDER BY rating DESC LIMIT 6').all();
  if (req.query.logged_out) res.locals.flash = { type: 'success', text: 'You have been logged out.' };
  if (req.query.deleted) res.locals.flash = { type: 'success', text: 'Your account has been deleted.' };
  res.render('index', { title: 'Book flights, hotels and activities', destinations, packages, deals, hotels });
});

// ---------- Packages and Deals tabs ----------
router.get('/packages', (req, res) => {
  const packages = db.prepare('SELECT * FROM packages ORDER BY is_featured DESC, price').all();
  res.render('packages', { title: 'Travel packages', packages });
});

router.get('/deals', (req, res) => {
  const deals = db.prepare("SELECT * FROM discounts WHERE is_active = 1 AND valid_until >= ? ORDER BY percent_off DESC").all(today());
  const packages = db.prepare('SELECT * FROM packages WHERE original_price IS NOT NULL ORDER BY (original_price - price) DESC').all();
  res.render('deals', { title: 'Deals', deals, packages });
});

// ---------- Details pages ----------
const DETAIL_TABLES = { flight: 'flights', hotel: 'hotels', activity: 'activities', package: 'packages' };

router.get('/:type(flight|hotel|activity|package)/:id(\\d+)', (req, res, next) => {
  const { type, id } = req.params;
  const item = db.prepare(`SELECT * FROM ${DETAIL_TABLES[type]} WHERE id = ?`).get(Number(id));
  if (!item) return next(); // shows "page not found"

  const search = readSearch(req.query);
  const hasDates = isValidDateString(search.start) && isValidDateString(search.end) && search.end >= search.start;
  let related = [];
  if (type === 'hotel') {
    related = db.prepare('SELECT * FROM activities WHERE city = ? ORDER BY rating DESC LIMIT 3').all(item.city);
  } else if (type === 'activity') {
    related = db.prepare('SELECT * FROM hotels WHERE city = ? ORDER BY rating DESC LIMIT 3').all(item.city);
  }
  // A review that had mistakes comes back here so the person doesn't lose what they typed.
  let reviewDraft = req.session.reviewDraft;
  delete req.session.reviewDraft;
  if (!reviewDraft || reviewDraft.type !== type || reviewDraft.itemId !== item.id) reviewDraft = null;
  res.render(`detail-${type}`, {
    reviews: reviewInfo(type, item.id, res.locals.user), reviewDraft,
    title: item.name || `${item.origin} to ${item.destination}`,
    item, type, related, search, hasDates,
    pax: travellers(search), nights: nights(search),
    bookQuery: searchQueryString(search),
    searchQueryStringFallback: searchQueryString(search, { type: { flight: 'flights', hotel: 'hotels', activity: 'activities' }[type] }),
  });
});

module.exports = router;
