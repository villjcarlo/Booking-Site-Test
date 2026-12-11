// Rules for booking: prices, promo codes, test cards and cancelling.
const crypto = require('crypto');
const db = require('../db/database');
const { today } = require('./helpers');

const TAX_RATE = 0.12;            // 12% tax on every booking
const FREE_CANCEL_HOURS = 24;     // free cancel until 24 hours before the trip starts
const MAX_ROOMS = 5;
const GUESTS_PER_ROOM = 4;
const TABLES = { flight: 'flights', hotel: 'hotels', activity: 'activities', package: 'packages' };

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Booking numbers look like MV-7K3Q9P (no 0/O or 1/I, so they're easy to read).
function newBookingRef() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let ref = 'MV-';
  for (let i = 0; i < 6; i++) ref += letters[crypto.randomInt(letters.length)];
  return ref;
}

function getItem(type, id) {
  if (!TABLES[type]) return null;
  return db.prepare(`SELECT * FROM ${TABLES[type]} WHERE id = ?`).get(id) || null;
}

function itemName(type, item) {
  return type === 'flight' ? `${item.origin} to ${item.destination} (${item.airline} ${item.flight_number})` : item.name;
}

// Works out the price before promo codes and tax.
function basePrice(type, item, { adults, children, rooms, nights }) {
  const pax = adults + children;
  if (type === 'flight') return { unitPrice: item.price, subtotal: item.price * pax };
  if (type === 'hotel') return { unitPrice: item.price_per_night, subtotal: item.price_per_night * nights * rooms };
  return { unitPrice: item.price, subtotal: item.price * pax }; // activity or package: per person
}

// Checks a promo code. Returns { discount } when it can be used, or { error }.
function checkPromoCode(code, type, userId) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { discount: null };
  const discount = db.prepare('SELECT * FROM discounts WHERE code = ?').get(clean);
  if (!discount) return { error: 'This promo code does not exist.' };
  if (!discount.is_active) return { error: 'This promo code is no longer active.' };
  if (discount.valid_until < today()) return { error: 'This promo code has expired.' };
  if (discount.applies_to !== 'all' && discount.applies_to !== type) {
    const names = { flight: 'flights', hotel: 'hotels', activity: 'activities', package: 'packages' };
    return { error: `This promo code only works on ${names[discount.applies_to]}.` };
  }
  if (discount.first_booking_only) {
    const paid = db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND status IN ('confirmed', 'cancelled') AND paid_at IS NOT NULL").get(userId).n;
    if (paid > 0) return { error: 'This promo code only works on your first booking.' };
  }
  return { discount };
}

// The full price: subtotal, promo code discount, tax and total.
function priceBreakdown(subtotal, discount) {
  const discountAmount = discount ? round2(subtotal * discount.percent_off / 100) : 0;
  const taxes = round2((subtotal - discountAmount) * TAX_RATE);
  return { subtotal: round2(subtotal), discountAmount, taxes, total: round2(subtotal - discountAmount + taxes) };
}

// ---------- Fake payment ----------
// Only these test card numbers work. No real card is ever charged.
const TEST_CARDS = {
  '4242424242424242': { ok: true },
  '5555555555554444': { ok: true },
  '4000000000000002': { ok: false, message: 'Your card was declined. Please try another card.' },
  '4000000000009995': { ok: false, message: 'Your card does not have enough funds.' },
};

// The "Luhn check" is the maths rule real card numbers follow. It catches typos.
function passesLuhn(number) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i--) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function cardBrand(number) {
  if (/^4/.test(number)) return 'Visa';
  if (/^5[1-5]/.test(number)) return 'Mastercard';
  if (/^3[47]/.test(number)) return 'Amex';
  return 'Card';
}

// Checks the card form. Returns { errors: [...] } or { card }.
function checkCard(form) {
  const errors = [];
  const name = String(form.card_name || '').trim();
  const number = String(form.card_number || '').replace(/[\s-]/g, '');
  const expiry = String(form.card_expiry || '').trim();
  const cvc = String(form.card_cvc || '').trim();

  if (name.length < 2) errors.push('Please enter the name on the card.');
  if (!/^\d{13,19}$/.test(number) || !passesLuhn(number)) errors.push('Please enter a valid card number.');
  const match = expiry.match(/^(\d{2})\s*\/\s*(\d{2})$/);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) {
    errors.push('Please enter the expiry date as MM/YY.');
  } else {
    const now = new Date();
    const year = 2000 + Number(match[2]);
    const month = Number(match[1]);
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      errors.push('This card has expired.');
    }
  }
  const cvcLength = cardBrand(number) === 'Amex' ? 4 : 3;
  if (!new RegExp(`^\\d{${cvcLength}}$`).test(cvc)) errors.push(`Please enter the ${cvcLength}-digit security code (CVC).`);
  if (errors.length) return { errors };

  const test = TEST_CARDS[number];
  return {
    card: {
      brand: cardBrand(number),
      last4: number.slice(-4),
      ok: Boolean(test && test.ok),
      message: test ? test.message : 'Only test cards work on this practice site. Try 4242 4242 4242 4242.',
    },
  };
}

// ---------- Cancelling ----------
function tripStart(booking) {
  if (booking.start_time) return new Date(booking.start_time.replace(' ', 'T'));
  const [y, m, d] = booking.start_date.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0);
}

// Returns { allowed, refund, reason }.
function cancelRules(booking, now = new Date()) {
  if (booking.status === 'cancelled') return { allowed: false, reason: 'This booking is already cancelled.' };
  if (booking.status === 'pending') return { allowed: true, refund: 0, reason: 'Not paid yet, so nothing to refund.' };
  const hoursLeft = (tripStart(booking) - now) / 3600000;
  if (hoursLeft <= 0) return { allowed: false, reason: 'This trip has already started, so it cannot be cancelled.' };
  if (hoursLeft <= FREE_CANCEL_HOURS) {
    return { allowed: false, reason: `Bookings can only be cancelled up to ${FREE_CANCEL_HOURS} hours before the trip starts.` };
  }
  return { allowed: true, refund: booking.total, reason: 'Free cancellation: you get a full refund.' };
}

module.exports = {
  TAX_RATE, FREE_CANCEL_HOURS, MAX_ROOMS, GUESTS_PER_ROOM, TABLES, TEST_CARDS,
  round2, newBookingRef, getItem, itemName, basePrice, checkPromoCode, priceBreakdown, checkCard, cancelRules, tripStart,
};
