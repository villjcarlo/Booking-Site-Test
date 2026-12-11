// Search results for flights, hotels and activities, with filters, sorting and pages.
const express = require('express');
const db = require('../db/database');
const { readSearch, searchProblems, searchQueryString, travellers, nights, toPhp } = require('../lib/search');
const { nowLocal } = require('../lib/helpers');

const router = express.Router();
const PER_PAGE = 10;
const TYPES = ['hotels', 'flights', 'activities'];

// Makes text safe to use inside a SQL "LIKE" search.
function likeText(text) {
  return '%' + text.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
}

// Each kind of result has its own filters and sort options.
const SORTS = {
  flights: {
    recommended: 'depart_time ASC',
    price: 'price ASC',
    duration: 'duration_minutes ASC',
    rating: 'depart_time ASC',
  },
  hotels: {
    recommended: 'is_featured DESC, rating DESC',
    price: 'price_per_night ASC',
    rating: 'rating DESC',
    stars: 'stars DESC, rating DESC',
  },
  activities: {
    recommended: 'rating DESC, review_count DESC',
    price: 'price ASC',
    rating: 'rating DESC',
    duration: 'duration_hours ASC',
  },
};

const SORT_LABELS = {
  flights: [['recommended', 'Recommended'], ['price', 'Lowest price'], ['duration', 'Shortest flight']],
  hotels: [['recommended', 'Recommended'], ['price', 'Lowest price'], ['rating', 'Highest rating'], ['stars', 'Most stars']],
  activities: [['recommended', 'Recommended'], ['price', 'Lowest price'], ['rating', 'Highest rating'], ['duration', 'Shortest']],
};

// Reads the filter boxes from the address bar.
function readFilters(query) {
  const asList = (value) => (Array.isArray(value) ? value : value ? [value] : []).map(String);
  const num = (value) => {
    const n = parseFloat(value);
    return Number.isNaN(n) ? null : n;
  };
  return {
    max_price: num(query.max_price),
    stops: query.stops === '0' || query.stops === '1' ? query.stops : '',
    airline: asList(query.airline),
    stars: num(query.stars),
    rating: num(query.rating),
    category: asList(query.category),
  };
}

// Builds the database query for one kind of result.
function buildQuery(type, search, filters, currency, requireDates) {
  const where = [];
  const params = [];
  const pax = travellers(search);
  const maxPricePhp = filters.max_price !== null ? toPhp(filters.max_price, currency) : null;

  if (type === 'flights') {
    if (search.q) { where.push("destination LIKE ? ESCAPE '\\'"); params.push(likeText(search.q)); }
    if (requireDates) {
      where.push('substr(depart_time, 1, 10) BETWEEN ? AND ?');
      params.push(search.start, search.end);
    }
    // Never show flights that have already left.
    where.push('depart_time > ?');
    params.push(nowLocal());
    if (maxPricePhp !== null) { where.push('price <= ?'); params.push(maxPricePhp); }
    if (filters.stops !== '') { where.push('stops = ?'); params.push(Number(filters.stops)); }
    if (filters.airline.length) {
      where.push(`airline IN (${filters.airline.map(() => '?').join(',')})`);
      params.push(...filters.airline);
    }
    return { table: 'flights', where, params, pax };
  }

  if (type === 'hotels') {
    if (search.q) {
      where.push("(city LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')");
      params.push(likeText(search.q), likeText(search.q));
    }
    if (maxPricePhp !== null) { where.push('price_per_night <= ?'); params.push(maxPricePhp); }
    if (filters.stars !== null) { where.push('stars >= ?'); params.push(filters.stars); }
    if (filters.rating !== null) { where.push('rating >= ?'); params.push(filters.rating); }
    return { table: 'hotels', where, params, pax };
  }

  // activities
  if (search.q) {
    where.push("(city LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')");
    params.push(likeText(search.q), likeText(search.q));
  }
  if (maxPricePhp !== null) { where.push('price <= ?'); params.push(maxPricePhp); }
  if (filters.rating !== null) { where.push('rating >= ?'); params.push(filters.rating); }
  if (filters.category.length) {
    where.push(`category IN (${filters.category.map(() => '?').join(',')})`);
    params.push(...filters.category);
  }
  return { table: 'activities', where, params, pax };
}

function runSearch(req, res, type, { isBrowse }) {
  const search = readSearch(req.query);
  const filters = readFilters(req.query);
  const sort = SORTS[type][req.query.sort] ? req.query.sort : 'recommended';
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);

  // A real search (from the search form) must pass the checks. Browsing a tab doesn't.
  const errors = isBrowse ? [] : searchProblems(search);
  let results = [];
  let total = 0;

  if (!errors.length) {
    const { table, where, params } = buildQuery(type, search, filters, res.locals.currency, !isBrowse);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    total = db.prepare(`SELECT COUNT(*) AS count FROM ${table} ${whereSql}`).get(...params).count;
    results = db.prepare(`SELECT * FROM ${table} ${whereSql} ORDER BY ${SORTS[type][sort]}, id LIMIT ? OFFSET ?`)
      .all(...params, PER_PAGE, (page - 1) * PER_PAGE);
  }

  // Choices for the filter boxes.
  const airlines = db.prepare('SELECT DISTINCT airline FROM flights ORDER BY airline').all().map((r) => r.airline);
  const categories = db.prepare('SELECT DISTINCT category FROM activities ORDER BY category').all().map((r) => r.category);

  res.status(errors.length ? 400 : 200).render('search', {
    title: isBrowse ? type[0].toUpperCase() + type.slice(1) : `Search results for "${search.q}"`,
    type, types: TYPES, isBrowse, search, filters, sort, sortLabels: SORT_LABELS[type],
    results, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
    errors, airlines, categories,
    pax: travellers(search), nights: nights(search), hasDates: !isBrowse && !errors.length,
    detailQuery: isBrowse ? '' : searchQueryString(search),
    searchQueryString,
  });
}

// The search form sends people here: /search?type=hotels&q=Cebu&adults=2...
router.get('/search', (req, res) => {
  const type = TYPES.includes(req.query.type) ? req.query.type : 'hotels';
  runSearch(req, res, type, { isBrowse: false });
});

// The Flights, Hotels and Activities tabs show everything (no dates needed).
router.get('/flights', (req, res) => runSearch(req, res, 'flights', { isBrowse: true }));
router.get('/hotels', (req, res) => runSearch(req, res, 'hotels', { isBrowse: true }));
router.get('/activities', (req, res) => runSearch(req, res, 'activities', { isBrowse: true }));

module.exports = router;
