// Reads and checks the search form (destination, travellers and dates).
const { today, isValidDateString, nightsBetween, CURRENCIES } = require('./helpers');

const MAX_TRAVELLERS = 9;

// Turns the address bar values (req.query) into a clean search object.
function readSearch(query) {
  const toInt = (value, fallback) => {
    const n = parseInt(value, 10);
    return Number.isNaN(n) ? fallback : n;
  };
  return {
    q: String(query.q || '').trim().slice(0, 100),
    adults: toInt(query.adults, 1),
    children: toInt(query.children, 0),
    start: String(query.start || ''),
    end: String(query.end || ''),
  };
}

// Returns a list of problems with the search. An empty list means it is OK.
function searchProblems(search) {
  const errors = [];
  if (!search.q) errors.push('Please enter a destination or property.');
  if (search.adults < 1) errors.push('A search needs at least 1 adult.');
  if (search.adults > MAX_TRAVELLERS) errors.push(`You can search for up to ${MAX_TRAVELLERS} adults.`);
  if (search.children < 0) errors.push('Children cannot be less than 0.');
  if (search.children > MAX_TRAVELLERS) errors.push(`You can search for up to ${MAX_TRAVELLERS} children.`);
  if (!isValidDateString(search.start)) errors.push('Please choose a start date.');
  if (!isValidDateString(search.end)) errors.push('Please choose an end date.');
  if (isValidDateString(search.start) && search.start < today()) errors.push('The start date cannot be in the past.');
  if (isValidDateString(search.start) && isValidDateString(search.end) && search.end < search.start) {
    errors.push('The end date cannot be before the start date.');
  }
  return errors;
}

// Builds "?q=...&adults=..." so links can keep the search when moving between pages.
function searchQueryString(search, extra = {}) {
  const params = new URLSearchParams();
  ['q', 'adults', 'children', 'start', 'end'].forEach((key) => {
    if (search[key] !== undefined && search[key] !== '') params.set(key, search[key]);
  });
  Object.entries(extra).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  const text = params.toString();
  return text ? `?${text}` : '';
}

function travellers(search) {
  return Math.max(1, (search.adults || 0) + (search.children || 0));
}

function nights(search) {
  if (!isValidDateString(search.start) || !isValidDateString(search.end)) return 1;
  return Math.max(1, nightsBetween(search.start, search.end));
}

// Turns a price typed in the chosen currency back into PHP (how prices are saved).
function toPhp(amount, currency) {
  const rate = (CURRENCIES[currency] || CURRENCIES.PHP).rate;
  return amount / rate;
}

module.exports = { readSearch, searchProblems, searchQueryString, travellers, nights, toPhp, MAX_TRAVELLERS };
