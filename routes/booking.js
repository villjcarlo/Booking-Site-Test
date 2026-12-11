// Checkout, fake payment, My Bookings (with cancel) and payment history.
const express = require('express');
const db = require('../db/database');
const { requireLogin } = require('../lib/auth');
const { isValidEmail, isValidDateString, nightsBetween, today, addDays, sqlTime, nowLocal } = require('../lib/helpers');
const B = require('../lib/booking');

const router = express.Router();
const TYPE_PATTERN = ':type(flight|hotel|activity|package)/:id(\\d+)';

// ================= Checkout =================

// Reads the checkout form (or the address bar on the first visit).
function readCheckout(src, type, item, user) {
  const int = (v, fallback) => {
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? fallback : n;
  };
  const form = {
    adults: int(src.adults, 1),
    children: int(src.children, 0),
    rooms: int(src.rooms, 1),
    start: String(src.start || ''),
    end: String(src.end || ''),
    lead_name: String(src.lead_name !== undefined ? src.lead_name : user.full_name).trim(),
    lead_email: String(src.lead_email !== undefined ? src.lead_email : user.email).trim(),
    lead_phone: String(src.lead_phone !== undefined ? src.lead_phone : user.phone).trim(),
    special_requests: String(src.special_requests || '').trim(),
    promo_code: String(src.promo_code || '').trim().toUpperCase(),
    travellers: [],
  };
  if (type === 'flight') {
    form.start = item.depart_time.slice(0, 10);
    form.end = form.start;
    const pax = Math.max(0, Math.min(18, form.adults + form.children));
    for (let i = 0; i < pax; i++) {
      form.travellers.push({
        full_name: String(src[`traveller_name_${i}`] || (i === 0 ? form.lead_name : '')).trim(),
        birth_date: String(src[`traveller_birth_${i}`] || ''),
        passport: String(src[`traveller_passport_${i}`] || '').trim().toUpperCase(),
      });
    }
  }
  if (type === 'package' && isValidDateString(form.start)) form.end = addDays(form.start, item.nights);
  if (type === 'activity') form.end = form.start;
  return form;
}

function ageOn(birthDate, onDate) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [y, m, d] = onDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

// Checks everything on the checkout form. Returns a list of problems.
function checkoutProblems(type, item, form) {
  const errors = [];
  const pax = form.adults + form.children;
  if (form.adults < 1 || form.adults > 9) errors.push('Adults must be between 1 and 9.');
  if (form.children < 0 || form.children > 9) errors.push('Children must be between 0 and 9.');

  if (type === 'flight') {
    if (item.depart_time <= nowLocal()) errors.push('This flight has already left.');
    if (item.seats_left < pax) errors.push(`Only ${item.seats_left} seat${item.seats_left === 1 ? ' is' : 's are'} left on this flight.`);
    form.travellers.forEach((t, i) => {
      const label = `Traveller ${i + 1}`;
      const isChild = i >= form.adults;
      if (t.full_name.length < 2) errors.push(`${label}: please enter the full name as shown on the passport.`);
      if (!isValidDateString(t.birth_date) || t.birth_date >= today()) {
        errors.push(`${label}: please enter a valid date of birth.`);
      } else {
        const age = ageOn(t.birth_date, form.start);
        if (!isChild && age < 12) errors.push(`${label}: adults must be 12 or older on the day of the flight.`);
        if (isChild && (age < 2 || age > 11)) errors.push(`${label}: children must be 2 to 11 years old on the day of the flight.`);
      }
      if (!/^[A-Z0-9]{6,9}$/.test(t.passport)) errors.push(`${label}: passport number must be 6 to 9 letters or numbers.`);
    });
  } else {
    const dateLabel = type === 'hotel' ? 'check-in date' : type === 'package' ? 'start date' : 'activity date';
    if (!isValidDateString(form.start)) errors.push(`Please choose a ${dateLabel}.`);
    else if (form.start < today()) errors.push(`The ${dateLabel} cannot be in the past.`);
  }

  if (type === 'hotel') {
    if (!isValidDateString(form.end)) errors.push('Please choose a check-out date.');
    else if (isValidDateString(form.start) && form.end <= form.start) errors.push('Check-out must be at least one day after check-in.');
    else if (isValidDateString(form.start) && nightsBetween(form.start, form.end) > 30) errors.push('You can book up to 30 nights.');
    if (form.rooms < 1 || form.rooms > B.MAX_ROOMS) errors.push(`Rooms must be between 1 and ${B.MAX_ROOMS}.`);
    else if (pax > form.rooms * B.GUESTS_PER_ROOM) errors.push(`Each room fits up to ${B.GUESTS_PER_ROOM} guests. Add more rooms.`);
    if (item.rooms_left < form.rooms) errors.push(item.rooms_left === 0 ? 'This hotel is sold out.' : `Only ${item.rooms_left} rooms are left.`);
  }

  if (form.lead_name.length < 2 || form.lead_name.length > 100) errors.push('Please enter the contact name.');
  if (!isValidEmail(form.lead_email)) errors.push('Please enter a valid contact email.');
  if (!/^\+?[\d\s-]{7,18}$/.test(form.lead_phone)) errors.push('Please enter a valid contact phone number.');
  if (form.special_requests.length > 500) errors.push('Special requests can be up to 500 characters.');
  return errors;
}

function quote(type, item, form, userId) {
  const nights = type === 'hotel' && isValidDateString(form.start) && isValidDateString(form.end) && form.end > form.start
    ? nightsBetween(form.start, form.end)
    : type === 'package' ? item.nights : 0;
  const { unitPrice, subtotal } = B.basePrice(type, item, { ...form, nights });
  const promo = B.checkPromoCode(form.promo_code, type, userId);
  const price = B.priceBreakdown(subtotal, promo.discount);
  return { nights, unitPrice, ...price, promo };
}

function renderCheckout(res, type, item, form, errors = [], status = 200) {
  const q = quote(type, item, form, res.locals.user.id);
  res.status(status).render('checkout', {
    title: 'Checkout', type, item, form, q, errors, itemName: B.itemName(type, item),
    maxRooms: B.MAX_ROOMS, taxPercent: B.TAX_RATE * 100,
  });
}

function currentUser(res) {
  const u = db.prepare('SELECT full_name, email, phone_code, mobile FROM users WHERE id = ?').get(res.locals.user.id);
  return { full_name: u.full_name, email: u.email, phone: `${u.phone_code} ${u.mobile}` };
}

// The old "Book now" link still works: it goes to checkout.
router.get(`/book/${TYPE_PATTERN}`, (req, res) => {
  const query = new URLSearchParams(req.query).toString();
  res.redirect(`/checkout/${req.params.type}/${req.params.id}${query ? '?' + query : ''}`);
});

router.get(`/checkout/${TYPE_PATTERN}`, requireLogin, (req, res, next) => {
  const { type } = req.params;
  const item = B.getItem(type, Number(req.params.id));
  if (!item) return next();
  const form = readCheckout(req.query, type, item, currentUser(res));
  renderCheckout(res, type, item, form);
});

router.post(`/checkout/${TYPE_PATTERN}`, requireLogin, (req, res, next) => {
  const { type } = req.params;
  const item = B.getItem(type, Number(req.params.id));
  if (!item) return next();
  const form = readCheckout(req.body, type, item, currentUser(res));

  // "Apply" or "Update" just shows the page again with new prices.
  if (req.body.action !== 'pay') {
    const promo = B.checkPromoCode(form.promo_code, type, res.locals.user.id);
    return renderCheckout(res, type, item, form, promo.error ? [promo.error] : []);
  }

  const errors = checkoutProblems(type, item, form);
  const q = quote(type, item, form, res.locals.user.id);
  if (q.promo.error) errors.push(q.promo.error);
  if (errors.length) return renderCheckout(res, type, item, form, errors, 400);

  // Save the booking as "pending" (not paid yet), then go to payment.
  const ref = B.newBookingRef();
  const result = db.prepare(`
    INSERT INTO bookings (ref, user_id, item_type, item_id, item_name, start_date, end_date, start_time,
      adults, children, rooms, nights, unit_price, subtotal, discount_code, discount_amount, taxes, total,
      lead_name, lead_email, lead_phone, special_requests, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`)
    .run(ref, res.locals.user.id, type, item.id, B.itemName(type, item), form.start, form.end,
      type === 'flight' ? item.depart_time : null, form.adults, form.children, type === 'hotel' ? form.rooms : 0,
      q.nights, q.unitPrice, q.subtotal, q.promo.discount ? q.promo.discount.code : null, q.discountAmount, q.taxes, q.total,
      form.lead_name, form.lead_email.toLowerCase(), form.lead_phone, form.special_requests || null);
  const bookingId = Number(result.lastInsertRowid);
  const addTraveller = db.prepare('INSERT INTO booking_travellers (booking_id, full_name, birth_date, passport) VALUES (?, ?, ?, ?)');
  form.travellers.forEach((t) => addTraveller.run(bookingId, t.full_name, t.birth_date, t.passport));
  res.redirect(`/pay/${ref}`);
});

// ================= Fake payment =================

// Finds a booking that belongs to the logged-in user. Other people's bookings are "not found".
function ownBooking(req, res) {
  return db.prepare('SELECT * FROM bookings WHERE ref = ? AND user_id = ?').get(req.params.ref, res.locals.user.id);
}

function renderPay(res, booking, errors = [], status = 200, form = {}) {
  res.status(status).render('pay', { title: 'Payment', booking, errors, form, testCards: B.TEST_CARDS });
}

router.get('/pay/:ref', requireLogin, (req, res, next) => {
  const booking = ownBooking(req, res);
  if (!booking) return next();
  if (booking.status !== 'pending') return res.redirect(`/bookings/${booking.ref}`);
  renderPay(res, booking);
});

router.post('/pay/:ref', requireLogin, (req, res, next) => {
  const booking = ownBooking(req, res);
  if (!booking) return next();
  if (booking.status !== 'pending') return res.redirect(`/bookings/${booking.ref}`);
  const form = { card_name: req.body.card_name || '' }; // never send the card number back to the page
  if (B.tripStart(booking) <= new Date()) {
    return renderPay(res, booking, ['This trip has already started, so it can no longer be paid for.'], 400, form);
  }
  const result = B.checkCard(req.body);
  if (result.errors) return renderPay(res, booking, result.errors, 400, form);

  const { card } = result;
  const addPayment = db.prepare(`INSERT INTO payments (booking_id, user_id, kind, amount, card_brand, card_last4, status, message)
                                 VALUES (?, ?, 'payment', ?, ?, ?, ?, ?)`);
  if (!card.ok) {
    addPayment.run(booking.id, booking.user_id, booking.total, card.brand, card.last4, 'declined', card.message);
    return renderPay(res, booking, [card.message], 402, form);
  }

  // Check the seats or rooms are still free, then take them, all in one step.
  const pax = booking.adults + booking.children;
  db.exec('BEGIN');
  try {
    if (booking.item_type === 'flight') {
      const changed = db.prepare('UPDATE flights SET seats_left = seats_left - ? WHERE id = ? AND seats_left >= ?').run(pax, booking.item_id, pax).changes;
      if (!changed) throw new Error('Sorry, there are not enough seats left on this flight anymore. You have not been charged.');
    }
    if (booking.item_type === 'hotel') {
      const changed = db.prepare('UPDATE hotels SET rooms_left = rooms_left - ? WHERE id = ? AND rooms_left >= ?').run(booking.rooms, booking.item_id, booking.rooms).changes;
      if (!changed) throw new Error('Sorry, there are not enough rooms left anymore. You have not been charged.');
    }
    db.prepare("UPDATE bookings SET status = 'confirmed', paid_at = ? WHERE id = ?").run(sqlTime(new Date()), booking.id);
    addPayment.run(booking.id, booking.user_id, booking.total, card.brand, card.last4, 'succeeded', 'Paid with test card');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return renderPay(res, booking, [err.message], 409, form);
  }
  res.redirect(`/bookings/${booking.ref}?paid=1`);
});

// ================= My Bookings =================

const TABS = ['upcoming', 'unpaid', 'past', 'cancelled'];

router.get('/bookings', requireLogin, (req, res) => {
  const tab = TABS.includes(req.query.tab) ? req.query.tab : 'upcoming';
  const t = today();
  const where = {
    upcoming: "status = 'confirmed' AND end_date >= ?",
    unpaid: "status = 'pending' AND ? IS NOT NULL",
    past: "status = 'confirmed' AND end_date < ?",
    cancelled: "status = 'cancelled' AND ? IS NOT NULL",
  };
  const order = tab === 'upcoming' || tab === 'unpaid' ? 'start_date ASC' : 'start_date DESC';
  const bookings = db.prepare(`SELECT * FROM bookings WHERE user_id = ? AND ${where[tab]} ORDER BY ${order}, id DESC`).all(res.locals.user.id, t);
  const counts = {};
  TABS.forEach((name) => {
    counts[name] = db.prepare(`SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND ${where[name]}`).get(res.locals.user.id, t).n;
  });
  res.render('bookings', { title: 'My bookings', tab, tabs: TABS, bookings, counts });
});

router.get('/bookings/:ref', requireLogin, (req, res, next) => {
  const booking = ownBooking(req, res);
  if (!booking) return next();
  const travellers = db.prepare('SELECT * FROM booking_travellers WHERE booking_id = ? ORDER BY id').all(booking.id);
  const payments = db.prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY id').all(booking.id);
  res.render('booking-detail', {
    title: `Booking ${booking.ref}`, booking, travellers, payments,
    rules: B.cancelRules(booking), justPaid: req.query.paid === '1' && booking.status === 'confirmed',
    freeCancelHours: B.FREE_CANCEL_HOURS,
  });
});

router.post('/bookings/:ref/cancel', requireLogin, (req, res, next) => {
  const booking = ownBooking(req, res);
  if (!booking) return next();
  const rules = B.cancelRules(booking);
  if (!rules.allowed) {
    req.flash('error', rules.reason);
    return res.redirect(`/bookings/${booking.ref}`);
  }
  db.exec('BEGIN');
  try {
    if (booking.status === 'confirmed') {
      // Give the seats or rooms back, and record the refund.
      if (booking.item_type === 'flight') db.prepare('UPDATE flights SET seats_left = seats_left + ? WHERE id = ?').run(booking.adults + booking.children, booking.item_id);
      if (booking.item_type === 'hotel') db.prepare('UPDATE hotels SET rooms_left = rooms_left + ? WHERE id = ?').run(booking.rooms, booking.item_id);
      const paid = db.prepare("SELECT * FROM payments WHERE booking_id = ? AND kind = 'payment' AND status = 'succeeded' ORDER BY id DESC LIMIT 1").get(booking.id);
      db.prepare(`INSERT INTO payments (booking_id, user_id, kind, amount, card_brand, card_last4, status, message)
                  VALUES (?, ?, 'refund', ?, ?, ?, 'succeeded', 'Refund for cancelled booking')`)
        .run(booking.id, booking.user_id, rules.refund, paid ? paid.card_brand : null, paid ? paid.card_last4 : null);
    }
    db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ?, refund_amount = ? WHERE id = ?")
      .run(sqlTime(new Date()), rules.refund, booking.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  req.flash('success', rules.refund ? 'Your booking is cancelled. A full refund is on its way to your card.' : 'Your booking is cancelled.');
  res.redirect(`/bookings/${booking.ref}`);
});

// ================= Payments (billing history) =================

router.get('/payments', requireLogin, (req, res) => {
  const payments = db.prepare(`
    SELECT p.*, b.ref, b.item_name FROM payments p JOIN bookings b ON b.id = p.booking_id
    WHERE p.user_id = ? ORDER BY p.created_at DESC, p.id DESC`).all(res.locals.user.id);
  const totalPaid = payments.filter((p) => p.kind === 'payment' && p.status === 'succeeded').reduce((s, p) => s + p.amount, 0);
  const totalRefunded = payments.filter((p) => p.kind === 'refund').reduce((s, p) => s + p.amount, 0);
  res.render('payments', { title: 'Payments', payments, totalPaid, totalRefunded });
});

module.exports = router;
