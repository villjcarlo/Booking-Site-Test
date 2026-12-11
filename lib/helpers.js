// Small reusable functions used across the site.
const crypto = require('crypto');

// ---------- Passwords ----------
// scrypt is a slow, salted hash built into Node.js. We never save plain passwords.
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function checkPassword(password, saved) {
  const [salt, hash] = saved.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

// At least 8 characters, with at least one letter and one number.
function passwordProblems(password) {
  const problems = [];
  if (!password || password.length < 8) problems.push('Password must be at least 8 characters.');
  if (!/[A-Za-z]/.test(password || '')) problems.push('Password must include at least one letter.');
  if (!/[0-9]/.test(password || '')) problems.push('Password must include at least one number.');
  return problems;
}

// ---------- Dates ----------
// Returns a date as 'YYYY-MM-DD' using the computer's local time.
function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function today() {
  return toDateString(new Date());
}

function addDays(dateString, days) {
  const [y, m, d] = dateString.split('-').map(Number);
  return toDateString(new Date(y, m - 1, d + days));
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function nightsBetween(start, end) {
  const [y1, m1, d1] = start.split('-').map(Number);
  const [y2, m2, d2] = end.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// Saves times in the database as 'YYYY-MM-DD HH:MM:SS' (UTC) so they compare easily.
function sqlTime(date) {
  return date.toISOString().replace('T', ' ').slice(0, 19);
}

// The current local time as 'YYYY-MM-DD HH:MM', the same format flight times use.
function nowLocal() {
  const d = new Date();
  return `${toDateString(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// ---------- Currency ----------
// Fake, fixed exchange rates. All prices are saved in Philippine pesos (PHP).
const CURRENCIES = {
  PHP: { symbol: '₱', rate: 1, decimals: 0 },
  USD: { symbol: '$', rate: 1 / 58, decimals: 2 },
  JPY: { symbol: '¥', rate: 2.6, decimals: 0 },
};

function formatMoney(amountInPhp, currency) {
  const c = CURRENCIES[currency] || CURRENCIES.PHP;
  const value = amountInPhp * c.rate;
  return c.symbol + value.toLocaleString('en-US', {
    minimumFractionDigits: c.decimals,
    maximumFractionDigits: c.decimals,
  });
}

// ---------- Countries for the sign-up form ----------
const COUNTRIES = [
  { name: 'Philippines', code: '+63' },
  { name: 'Australia', code: '+61' },
  { name: 'Canada', code: '+1' },
  { name: 'China', code: '+86' },
  { name: 'India', code: '+91' },
  { name: 'Indonesia', code: '+62' },
  { name: 'Japan', code: '+81' },
  { name: 'Malaysia', code: '+60' },
  { name: 'Singapore', code: '+65' },
  { name: 'South Korea', code: '+82' },
  { name: 'Thailand', code: '+66' },
  { name: 'United Arab Emirates', code: '+971' },
  { name: 'United Kingdom', code: '+44' },
  { name: 'United States', code: '+1' },
  { name: 'Vietnam', code: '+84' },
];

// ---------- Misc ----------
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email || '');
}

// Only allow redirects to pages on this site (stops "open redirect" tricks).
function safeNextUrl(value) {
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) {
    return value;
  }
  return '/';
}

module.exports = {
  hashPassword, checkPassword, passwordProblems,
  today, addDays, isValidDateString, nightsBetween, sqlTime, formatDuration, toDateString, nowLocal,
  CURRENCIES, formatMoney, COUNTRIES, isValidEmail, safeNextUrl,
};
