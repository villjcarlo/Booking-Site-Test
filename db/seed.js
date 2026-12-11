// Fills the database with fake sample data.
// Run it with:  npm run seed
// WARNING: this deletes everything in the database first, so you always get the
// same starting data. That makes test results repeatable.
// Flight dates are created starting from today, so they never go out of date.
const db = require('./database');
const { hashPassword, today, addDays } = require('../lib/helpers');

// A "seeded" random number maker: it gives the same numbers every time,
// so the sample data is the same every time you run the seed.
let seed = 42;
function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
function pick(list) {
  return list[Math.floor(random() * list.length)];
}

function run() {
  db.exec(`
    DELETE FROM contact_messages;
    DELETE FROM reviews;
    DELETE FROM payments;
    DELETE FROM booking_travellers;
    DELETE FROM bookings;
    DELETE FROM saved_items;
    DELETE FROM password_resets;
    DELETE FROM otp_codes;
    DELETE FROM users;
    DELETE FROM flights;
    DELETE FROM hotels;
    DELETE FROM activities;
    DELETE FROM packages;
    DELETE FROM discounts;
    DELETE FROM destinations;
    DELETE FROM sqlite_sequence;
  `);
  seed = 42;

  // ---------- Test accounts ----------
  const addUser = db.prepare(`
    INSERT INTO users (full_name, country, phone_code, mobile, email, password_hash, phone_verified, role)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const password = hashPassword('Password123');
  addUser.run('Test User', 'Philippines', '+63', '9171234567', 'test@example.com', password, 1, 'user');            // id 1
  addUser.run('Second Tester', 'Japan', '+81', '9012345678', 'tester2@example.com', password, 1, 'user');          // id 2
  addUser.run('Unverified User', 'Philippines', '+63', '9179876543', 'unverified@example.com', password, 0, 'user'); // id 3
  addUser.run('Admin User', 'Philippines', '+63', '9170000001', 'admin@example.com', password, 1, 'admin');         // id 4
  addUser.run('Support Agent', 'Philippines', '+63', '9170000002', 'support@example.com', password, 1, 'support');  // id 5

  // ---------- Destinations ----------
  const destinations = [
    // city, country, tagline, is_top, flight minutes from Manila, base fare in PHP
    ['Cebu', 'Philippines', 'Beaches, waterfalls and whale sharks', 1, 80, 2400],
    ['Boracay', 'Philippines', 'Powdery white sand and sunsets', 1, 65, 2900],
    ['El Nido', 'Philippines', 'Lagoons and limestone cliffs', 1, 85, 4200],
    ['Davao', 'Philippines', 'Mountains, durian and island trips', 0, 115, 3100],
    ['Tokyo', 'Japan', 'Neon streets, shrines and ramen', 1, 255, 15500],
    ['Seoul', 'South Korea', 'Palaces, K-food and shopping', 1, 230, 12500],
    ['Singapore', 'Singapore', 'Gardens, hawker food and skyline views', 1, 230, 8800],
    ['Bangkok', 'Thailand', 'Temples, markets and street food', 0, 205, 7900],
    ['Bali', 'Indonesia', 'Rice terraces, surf and temples', 1, 240, 11200],
    ['Manila', 'Philippines', 'Historic walls, food trips and city life', 0, 0, 0],
  ];
  const addDestination = db.prepare('INSERT INTO destinations (city, country, tagline, is_top) VALUES (?, ?, ?, ?)');
  destinations.forEach(([city, country, tagline, isTop]) => addDestination.run(city, country, tagline, isTop));

  // ---------- Flights (Manila <-> each destination, for the next 90 days) ----------
  const airlines = [
    { name: 'SkyHop Air', code: 'SH' },
    { name: 'Pacific Wing', code: 'PW' },
    { name: 'Island Jet', code: 'IJ' },
    { name: 'Coral Airways', code: 'CA' },
  ];
  const addFlight = db.prepare(`
    INSERT INTO flights (airline, flight_number, origin, destination, depart_time, arrive_time,
                         duration_minutes, stops, cabin, price, seats_left)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  function timeString(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  const start = today();
  db.exec('BEGIN');
  destinations.filter((d) => d[4] > 0).forEach(([city, , , , minutes, fare]) => {
    for (let day = 0; day < 90; day++) {
      const date = addDays(start, day);
      for (const [origin, destination] of [['Manila', city], [city, 'Manila']]) {
        const flightsToday = 2 + Math.floor(random() * 2); // 2 or 3 flights a day
        for (let i = 0; i < flightsToday; i++) {
          const airline = pick(airlines);
          const stops = minutes > 200 && random() < 0.3 ? 1 : 0;
          const duration = minutes + stops * (90 + Math.floor(random() * 120));
          const [y, m, d] = date.split('-').map(Number);
          const depart = new Date(y, m - 1, d, 5 + Math.floor(random() * 17), pick([0, 15, 30, 45]));
          const arrive = new Date(depart.getTime() + duration * 60000);
          const price = Math.round((fare * (0.75 + random() * 0.7) - stops * fare * 0.15) / 10) * 10;
          const seatsLeft = random() < 0.08 ? 0 : 1 + Math.floor(random() * 60);
          const number = `${airline.code}${100 + Math.floor(random() * 900)}`;
          addFlight.run(airline.name, number, origin, destination, timeString(depart), timeString(arrive),
            duration, stops, 'Economy', price, seatsLeft);
        }
      }
    }
  });
  db.exec('COMMIT');

  // ---------- Hotels ----------
  const addHotel = db.prepare(`
    INSERT INTO hotels (name, city, address, stars, rating, review_count, price_per_night, rooms_left,
                        amenities, description, is_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['Harbor View Hotel', 'Cebu', '12 Pier Road, Cebu City', 4, 8.6, 1240, 3800, 12, 'Free Wi-Fi,Pool,Breakfast,Airport shuttle', 'Sea-view rooms a short walk from the port and the city centre.', 1],
    ['Mactan Coral Resort', 'Cebu', 'Punta Engaño, Lapu-Lapu', 5, 9.1, 860, 9800, 4, 'Free Wi-Fi,Beachfront,Spa,Pool,Breakfast', 'A quiet beach resort with its own coral reef for snorkeling.', 0],
    ['Cebu Budget Inn', 'Cebu', '45 Colon Street, Cebu City', 2, 7.4, 530, 1300, 25, 'Free Wi-Fi,Air conditioning', 'Simple, clean rooms in the oldest street in the country.', 0],
    ['Palm Breeze Resort', 'Boracay', 'Station 2, White Beach', 4, 8.9, 2100, 7900, 8, 'Free Wi-Fi,Beachfront,Pool,Bar', 'Beachfront rooms steps from the famous White Beach.', 1],
    ['Sunset Cove Villas', 'Boracay', 'Station 1, White Beach', 5, 9.4, 640, 15800, 2, 'Free Wi-Fi,Private pool,Spa,Breakfast', 'Private villas with sunset views and a pool for each villa.', 1],
    ['Island Hopper Hostel', 'Boracay', 'Bulabog Beach Road', 2, 8.0, 1580, 900, 30, 'Free Wi-Fi,Shared kitchen,Bar', 'Friendly hostel near the kitesurfing beach.', 0],
    ['Lagoon Edge Eco Lodge', 'El Nido', 'Corong-Corong Bay', 3, 8.8, 720, 4500, 6, 'Free Wi-Fi,Beachfront,Breakfast', 'Eco-friendly cottages facing the bay and island tours.', 1],
    ['El Nido Cliffside Suites', 'El Nido', 'Calle Hama, Town Proper', 4, 8.5, 410, 6900, 0, 'Free Wi-Fi,Pool,Bar,Breakfast', 'Suites carved into the limestone cliffs above town.', 0],
    ['Durian Garden Hotel', 'Davao', 'J.P. Laurel Avenue', 3, 8.2, 390, 2900, 9, 'Free Wi-Fi,Garden,Breakfast', 'Quiet hotel with a garden courtyard near the city centre.', 0],
    ['Samal Island Retreat', 'Davao', 'Island Garden City of Samal', 4, 8.7, 300, 5600, 5, 'Free Wi-Fi,Beachfront,Pool,Kayaks', 'A short boat ride from Davao with calm, clear water.', 0],
    ['Sakura Stay Inn', 'Tokyo', 'Asakusa, Taito City', 3, 8.4, 3200, 6200, 5, 'Free Wi-Fi,Near train station', 'Simple, clean rooms near temples and the train station.', 1],
    ['Shinjuku Skyline Hotel', 'Tokyo', 'Nishi-Shinjuku', 5, 9.0, 4100, 18500, 3, 'Free Wi-Fi,City view,Spa,Restaurant', 'High-floor rooms with views of the city lights.', 0],
    ['Tokyo Capsule Pod', 'Tokyo', 'Akihabara, Chiyoda City', 2, 7.9, 2600, 2400, 40, 'Free Wi-Fi,Shared bath', 'A modern capsule hotel in the electronics district.', 0],
    ['Hanok Heritage House', 'Seoul', 'Bukchon, Jongno-gu', 3, 9.2, 980, 5400, 4, 'Free Wi-Fi,Breakfast,Garden', 'A traditional Korean house near the palaces.', 1],
    ['Gangnam Central Hotel', 'Seoul', 'Teheran-ro, Gangnam-gu', 4, 8.3, 2200, 8200, 11, 'Free Wi-Fi,Gym,Restaurant', 'Modern rooms close to shopping and nightlife.', 0],
    ['Marina Bay Suites', 'Singapore', 'Marina Bay', 5, 9.3, 5100, 21500, 3, 'Free Wi-Fi,Rooftop pool,Spa,Gym', 'Luxury suites with a rooftop pool over the bay.', 1],
    ['Chinatown Shophouse Hotel', 'Singapore', 'Keong Saik Road', 3, 8.5, 1700, 7400, 7, 'Free Wi-Fi,Restaurant', 'A restored shophouse next to the best hawker centres.', 0],
    ['Riverside Orchid Hotel', 'Bangkok', 'Charoen Krung Road', 4, 8.7, 2900, 4300, 10, 'Free Wi-Fi,River view,Pool,Breakfast', 'Riverside rooms close to the Grand Palace by boat.', 0],
    ['Sukhumvit Budget Rooms', 'Bangkok', 'Sukhumvit Soi 11', 2, 7.6, 1100, 1500, 18, 'Free Wi-Fi,Air conditioning', 'Good-value rooms near the train line.', 0],
    ['Ubud Rice Terrace Villas', 'Bali', 'Tegallalang, Ubud', 4, 9.5, 1300, 8800, 5, 'Free Wi-Fi,Private pool,Breakfast,Yoga', 'Villas facing green rice terraces in the hills.', 1],
    ['Kuta Surf Hostel', 'Bali', 'Jalan Legian, Kuta', 2, 8.1, 2400, 1100, 22, 'Free Wi-Fi,Pool,Surf lessons', 'A lively hostel two minutes from the surf beach.', 0],
    ['City Lights Hostel', 'Manila', 'Makati Avenue, Makati', 2, 7.8, 1900, 1200, 20, 'Free Wi-Fi,Shared kitchen', 'Budget-friendly dorms and private rooms in Makati.', 0],
    ['Intramuros Heritage Hotel', 'Manila', 'General Luna Street, Intramuros', 4, 8.6, 870, 5200, 8, 'Free Wi-Fi,Restaurant,Pool', 'A heritage hotel inside the old walled city.', 0],
  ].forEach((h) => addHotel.run(...h));

  // ---------- Activities ----------
  const addActivity = db.prepare(`
    INSERT INTO activities (name, city, category, duration_hours, rating, review_count, price, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['Oslob Whale Shark Swim', 'Cebu', 'Outdoors', 10, 4.6, 2300, 3500, 'Swim with gentle whale sharks, then visit Tumalog Falls.'],
    ['Kawasan Falls Canyoneering', 'Cebu', 'Outdoors', 8, 4.8, 1800, 2800, 'Jump, slide and swim through turquoise canyon pools.'],
    ['Cebu City Heritage Walk', 'Cebu', 'Culture', 3, 4.3, 420, 900, 'Visit Magellan\'s Cross, Fort San Pedro and old churches.'],
    ['Boracay Island Hopping', 'Boracay', 'Tour', 5, 4.5, 3100, 1800, 'Visit Crystal Cove, Puka Beach and snorkel spots by boat.'],
    ['Sunset Paraw Sailing', 'Boracay', 'Outdoors', 1, 4.7, 2700, 1200, 'Sail a traditional outrigger boat as the sun goes down.'],
    ['El Nido Tour A: Lagoons', 'El Nido', 'Tour', 7, 4.8, 4200, 1600, 'Big Lagoon, Small Lagoon and Secret Lagoon with lunch.'],
    ['El Nido Kayak Day', 'El Nido', 'Outdoors', 4, 4.4, 600, 1400, 'Paddle between islands and quiet beaches.'],
    ['Davao Eagle Center Visit', 'Davao', 'Nature', 3, 4.5, 510, 1100, 'See the Philippine eagle and learn how it is protected.'],
    ['Tokyo Food Street Tour', 'Tokyo', 'Food', 3, 4.9, 2900, 4800, 'Eat your way through small bars and food stalls at night.'],
    ['Mt. Fuji Day Trip', 'Tokyo', 'Tour', 11, 4.6, 3600, 6500, 'A bus trip to Mt. Fuji, Lake Kawaguchi and a hot-spring town.'],
    ['Asakusa Kimono Walk', 'Tokyo', 'Culture', 2, 4.7, 1200, 3200, 'Wear a kimono and walk around Senso-ji Temple.'],
    ['Seoul Palace and Hanbok Tour', 'Seoul', 'Culture', 4, 4.7, 1500, 3000, 'Visit Gyeongbokgung Palace wearing a traditional hanbok.'],
    ['Korean BBQ Night Market Tour', 'Seoul', 'Food', 3, 4.8, 980, 3600, 'Try Korean BBQ and street snacks with a local guide.'],
    ['Gardens by the Bay Night Show', 'Singapore', 'Nature', 2, 4.6, 5200, 1900, 'See the Supertree light show and the cloud forest dome.'],
    ['Singapore Hawker Food Crawl', 'Singapore', 'Food', 3, 4.8, 2100, 4100, 'Taste chicken rice, laksa and satay at famous hawker centres.'],
    ['Bangkok Temples by Long-tail Boat', 'Bangkok', 'Tour', 5, 4.6, 3300, 2200, 'Visit Wat Arun and the Grand Palace using river boats.'],
    ['Floating Market Morning Trip', 'Bangkok', 'Culture', 6, 4.3, 1900, 1800, 'Shop and snack from boats at a floating market.'],
    ['Ubud Rice Terrace and Swing', 'Bali', 'Nature', 6, 4.7, 2500, 2700, 'Walk the terraces and try the famous jungle swing.'],
    ['Bali Beginner Surf Lesson', 'Bali', 'Outdoors', 2, 4.8, 1700, 2000, 'Learn to stand on a surfboard with a friendly coach.'],
    ['Intramuros Bamboo Bike Tour', 'Manila', 'Culture', 3, 4.6, 890, 1500, 'Ride bamboo bikes around the old walled city.'],
    ['Manila Food Trip', 'Manila', 'Food', 4, 4.5, 760, 2200, 'Try Filipino street food in Binondo, the oldest Chinatown.'],
  ].forEach((a) => addActivity.run(...a));

  // ---------- Travel packages ----------
  const addPackage = db.prepare(`
    INSERT INTO packages (name, destination, nights, price, original_price, includes, description, is_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['Boracay Beach Escape', 'Boracay', 3, 14999, 18999, 'Flight,Hotel,Island hopping', 'Sun, sand and sunsets on White Beach.', 1],
    ['Tokyo City Explorer', 'Tokyo', 5, 54999, null, 'Flight,Hotel,Rail pass,Food tour', 'Shrines, food streets and city lights.', 1],
    ['Singapore Weekend', 'Singapore', 2, 22999, 27999, 'Flight,Hotel,Gardens by the Bay tickets', 'A quick city break with great food.', 1],
    ['Cebu Adventure', 'Cebu', 4, 21499, null, 'Flight,Hotel,Canyoneering,Whale shark swim', 'Waterfalls, canyons and whale sharks.', 0],
    ['El Nido Island Life', 'El Nido', 4, 24999, 29999, 'Flight,Eco lodge,Tours A and C', 'Lagoons, hidden beaches and kayaking.', 1],
    ['Seoul Culture Trip', 'Seoul', 4, 38999, null, 'Flight,Hotel,Palace tour,Food tour', 'Palaces by day and BBQ by night.', 0],
    ['Bali Rice and Surf', 'Bali', 5, 41999, 46999, 'Flight,Villa,Surf lesson,Rice terrace tour', 'Green hills and blue waves in one trip.', 1],
  ].forEach((p) => addPackage.run(...p));

  // ---------- Discount codes ----------
  const addDiscount = db.prepare(`
    INSERT INTO discounts (code, description, percent_off, applies_to, valid_until, is_active, first_booking_only)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  [
    ['WELCOME10', '10% off your first booking', 10, 'all', addDays(start, 365), 1, 1],
    ['FLYHIGH15', '15% off any flight', 15, 'flight', addDays(start, 180), 1, 0],
    ['STAY20', '20% off hotel stays', 20, 'hotel', addDays(start, 90), 1, 0],
    ['FUNDAY12', '12% off activities and tours', 12, 'activity', addDays(start, 120), 1, 0],
    ['PACK25', '25% off travel packages', 25, 'package', addDays(start, 60), 1, 0],
    ['EXPIRED50', 'Old promo (expired, for testing)', 50, 'all', '2025-01-01', 1, 0],
    ['DISABLED30', 'Turned-off promo (for testing)', 30, 'all', addDays(start, 365), 0, 0],
  ].forEach((d) => addDiscount.run(...d));

  // ---------- Sample bookings for the test accounts ----------
  // They cover every case: past trips (can be reviewed), a trip starting tomorrow
  // (too late to cancel), a trip far away (free cancel) and one not paid yet.
  const addBooking = db.prepare(`
    INSERT INTO bookings (ref, user_id, item_type, item_id, item_name, start_date, end_date, start_time,
      adults, children, rooms, nights, unit_price, subtotal, discount_code, discount_amount, taxes, total,
      lead_name, lead_email, lead_phone, status, created_at, paid_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), ?)`);
  const addPayment = db.prepare(`
    INSERT INTO payments (booking_id, user_id, kind, amount, card_brand, card_last4, status, message, created_at)
    VALUES (?, ?, 'payment', ?, 'Visa', '4242', 'succeeded', 'Paid with test card', datetime('now', ?))`);
  const money = (n) => Math.round(n * 100) / 100;

  function sampleBooking(ref, userId, type, itemId, startOffset, opts) {
    const table = { flight: 'flights', hotel: 'hotels', activity: 'activities', package: 'packages' }[type];
    const item = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(itemId);
    const startDate = addDays(start, startOffset);
    const nights = opts.nights || 0;
    const rooms = opts.rooms || 0;
    const unit = item.price_per_night || item.price;
    const subtotal = type === 'hotel' ? unit * nights * rooms : unit * (opts.adults + (opts.children || 0));
    const taxes = money(subtotal * 0.12);
    const user = db.prepare('SELECT full_name, email, phone_code, mobile FROM users WHERE id = ?').get(userId);
    const name = type === 'flight' ? `${item.origin} to ${item.destination} (${item.airline} ${item.flight_number})` : item.name;
    const created = `${Math.min(startOffset, 0) - 10} days`;
    const result = addBooking.run(ref, userId, type, itemId, name, startDate, addDays(startDate, nights), opts.startTime || null,
      opts.adults, opts.children || 0, rooms, nights, unit, money(subtotal), null, 0, taxes, money(subtotal + taxes),
      user.full_name, user.email, `${user.phone_code} ${user.mobile}`, opts.status || 'confirmed', created,
      opts.status === 'pending' ? null : startDate);
    if (opts.status !== 'pending') addPayment.run(Number(result.lastInsertRowid), userId, money(subtotal + taxes), created);
    return Number(result.lastInsertRowid);
  }

  const flightIn20Days = db.prepare("SELECT * FROM flights WHERE origin = 'Manila' AND destination = 'Tokyo' AND substr(depart_time, 1, 10) = ? AND seats_left > 4 LIMIT 1").get(addDays(start, 20));
  sampleBooking('MV-PAST01', 1, 'hotel', 1, -30, { adults: 2, rooms: 1, nights: 3 });           // past stay: can review Harbor View Hotel
  sampleBooking('MV-PAST02', 1, 'activity', 9, -25, { adults: 2 });                              // past tour: can review Tokyo Food Street Tour
  sampleBooking('MV-SOON01', 1, 'hotel', 4, 1, { adults: 2, rooms: 1, nights: 2 });              // starts tomorrow: too late to cancel
  const flightBookingId = sampleBooking('MV-FAR001', 1, 'flight', flightIn20Days.id, 20, { adults: 1, startTime: flightIn20Days.depart_time }); // free cancel
  sampleBooking('MV-UNPAID', 1, 'package', 1, 40, { adults: 2, nights: 3, status: 'pending' });  // not paid yet
  db.prepare('INSERT INTO booking_travellers (booking_id, full_name, birth_date, passport) VALUES (?, ?, ?, ?)')
    .run(flightBookingId, 'Test User', '1995-04-12', 'P1234567A');

  // ---------- Sample reviews ----------
  const addReview = db.prepare('INSERT INTO reviews (user_id, item_type, item_id, rating, title, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime(\'now\', ?))');
  addReview.run(2, 'hotel', 1, 5, 'Great view of the port', 'Clean room, friendly staff and a great breakfast. Would stay again.', '-12 days');
  addReview.run(2, 'hotel', 4, 4, 'Right on the beach', 'Perfect location. The pool gets busy in the afternoon.', '-40 days');
  addReview.run(2, 'activity', 6, 5, 'Best day of the trip', 'The lagoons were amazing and lunch on the boat was delicious.', '-20 days');
  addReview.run(2, 'package', 1, 4, 'Easy and good value', 'Everything was arranged for us. The island hopping was the highlight.', '-60 days');

  // ---------- Sample contact message ----------
  db.prepare(`INSERT INTO contact_messages (ticket, user_id, name, email, subject, booking_ref, message)
              VALUES ('T-100001', 1, 'Test User', 'test@example.com', 'Booking question', 'MV-FAR001', 'Can I add a checked bag to my flight?')`).run();

  const counts = {};
  for (const table of ['users', 'destinations', 'flights', 'hotels', 'activities', 'packages', 'discounts', 'bookings', 'reviews']) {
    counts[table] = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
  }
  return counts;
}

module.exports = run;

// When this file is run directly (npm run seed), fill the database and print a summary.
if (require.main === module) {
  const counts = run();
  console.log('Sample data added:');
  Object.entries(counts).forEach(([table, count]) => console.log(`  ${table.padEnd(13)} ${count}`));
  console.log('\nTest logins (password for all: Password123):');
  console.log('  test@example.com     normal user, has sample bookings');
  console.log('  admin@example.com    admin');
  console.log('  support@example.com  support');
}
