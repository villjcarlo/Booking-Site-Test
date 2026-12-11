// Describes each thing the admin can add, edit and delete, and the rules for each box.
// One description per table means the list page, the form page and the checks are
// written once (in routes/admin.js and views/admin/) and reused for all of them.
const CATEGORIES = ['Tour', 'Outdoors', 'Food', 'Culture', 'Nature'];

const RESOURCES = {
  hotels: {
    label: 'Hotels', single: 'hotel', table: 'hotels', search: ['name', 'city'], order: 'city, name',
    columns: ['name', 'city', 'stars', 'price_per_night', 'rooms_left', 'is_featured'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 100 },
      { name: 'city', label: 'City', type: 'text', required: true, max: 60 },
      { name: 'address', label: 'Address', type: 'text', required: true, max: 150 },
      { name: 'stars', label: 'Stars', type: 'number', required: true, min: 1, max: 5, integer: true },
      { name: 'rating', label: 'Guest score (0 to 10)', type: 'number', required: true, min: 0, max: 10, step: '0.1' },
      { name: 'review_count', label: 'Number of guest scores', type: 'number', required: true, min: 0, integer: true },
      { name: 'price_per_night', label: 'Price per night (PHP)', type: 'number', required: true, min: 1, step: '0.01' },
      { name: 'rooms_left', label: 'Rooms left', type: 'number', required: true, min: 0, integer: true },
      { name: 'amenities', label: 'Amenities (comma separated)', type: 'text', required: true, max: 300 },
      { name: 'description', label: 'Description', type: 'textarea', required: true, max: 1000 },
      { name: 'is_featured', label: 'Show on the home page', type: 'checkbox' },
    ],
  },
  activities: {
    label: 'Activities', single: 'activity', table: 'activities', search: ['name', 'city'], order: 'city, name',
    columns: ['name', 'city', 'category', 'price', 'rating'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 100 },
      { name: 'city', label: 'City', type: 'text', required: true, max: 60 },
      { name: 'category', label: 'Category', type: 'select', required: true, options: CATEGORIES },
      { name: 'duration_hours', label: 'Duration (hours)', type: 'number', required: true, min: 0.5, max: 24, step: '0.5' },
      { name: 'rating', label: 'Rating (0 to 5)', type: 'number', required: true, min: 0, max: 5, step: '0.1' },
      { name: 'review_count', label: 'Number of ratings', type: 'number', required: true, min: 0, integer: true },
      { name: 'price', label: 'Price per person (PHP)', type: 'number', required: true, min: 1, step: '0.01' },
      { name: 'description', label: 'Description', type: 'textarea', required: true, max: 1000 },
    ],
  },
  packages: {
    label: 'Packages', single: 'package', table: 'packages', search: ['name', 'destination'], order: 'name',
    columns: ['name', 'destination', 'nights', 'price', 'original_price', 'is_featured'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 100 },
      { name: 'destination', label: 'Destination', type: 'text', required: true, max: 60 },
      { name: 'nights', label: 'Nights', type: 'number', required: true, min: 1, max: 30, integer: true },
      { name: 'price', label: 'Price per person (PHP)', type: 'number', required: true, min: 1, step: '0.01' },
      { name: 'original_price', label: 'Price before the deal (leave empty if not on sale)', type: 'number', min: 1, step: '0.01' },
      { name: 'includes', label: 'What is included (comma separated)', type: 'text', required: true, max: 300 },
      { name: 'description', label: 'Description', type: 'textarea', required: true, max: 1000 },
      { name: 'is_featured', label: 'Show on the home page', type: 'checkbox' },
    ],
    check: (v) => (v.original_price !== null && v.original_price <= v.price ? ['The price before the deal must be higher than the price.'] : []),
  },
  discounts: {
    label: 'Promo codes', single: 'promo code', table: 'discounts', search: ['code', 'description'], order: 'code',
    columns: ['code', 'percent_off', 'applies_to', 'valid_until', 'is_active'],
    fields: [
      { name: 'code', label: 'Code (capital letters and numbers)', type: 'text', required: true, pattern: '^[A-Z0-9]{3,20}$', patternHint: '3 to 20 capital letters or numbers', upper: true },
      { name: 'description', label: 'Description', type: 'text', required: true, max: 150 },
      { name: 'percent_off', label: 'Percent off', type: 'number', required: true, min: 1, max: 90, integer: true },
      { name: 'applies_to', label: 'Works on', type: 'select', required: true, options: ['all', 'flight', 'hotel', 'activity', 'package'] },
      { name: 'valid_until', label: 'Valid until', type: 'date', required: true },
      { name: 'is_active', label: 'Active', type: 'checkbox' },
      { name: 'first_booking_only', label: 'First booking only', type: 'checkbox' },
    ],
  },
  flights: {
    label: 'Flights', single: 'flight', table: 'flights', search: ['destination', 'origin', 'flight_number'], order: 'depart_time',
    columns: ['flight_number', 'origin', 'destination', 'depart_time', 'price', 'seats_left'],
    fields: [
      { name: 'airline', label: 'Airline', type: 'text', required: true, max: 60 },
      { name: 'flight_number', label: 'Flight number', type: 'text', required: true, pattern: '^[A-Z]{2}[0-9]{2,4}$', patternHint: 'two capital letters then 2 to 4 numbers, like SH101', upper: true },
      { name: 'origin', label: 'From', type: 'text', required: true, max: 60 },
      { name: 'destination', label: 'To', type: 'text', required: true, max: 60 },
      { name: 'depart_time', label: 'Departs (YYYY-MM-DD HH:MM)', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$', patternHint: 'YYYY-MM-DD HH:MM' },
      { name: 'arrive_time', label: 'Arrives (YYYY-MM-DD HH:MM)', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$', patternHint: 'YYYY-MM-DD HH:MM' },
      { name: 'duration_minutes', label: 'Flight time (minutes)', type: 'number', required: true, min: 10, max: 1440, integer: true },
      { name: 'stops', label: 'Stops', type: 'number', required: true, min: 0, max: 2, integer: true },
      { name: 'cabin', label: 'Cabin', type: 'select', required: true, options: ['Economy', 'Premium Economy', 'Business'] },
      { name: 'price', label: 'Price per person (PHP)', type: 'number', required: true, min: 1, step: '0.01' },
      { name: 'seats_left', label: 'Seats left', type: 'number', required: true, min: 0, max: 500, integer: true },
    ],
    check: (v) => (v.arrive_time && v.depart_time && v.arrive_time <= v.depart_time ? ['Arrival must be after departure.'] : []),
  },
};

// Reads and checks a form against a resource's fields. Returns { values, errors }.
function readForm(resource, body) {
  const values = {};
  const errors = [];
  resource.fields.forEach((f) => {
    let raw = body[f.name];
    if (f.type === 'checkbox') {
      values[f.name] = raw ? 1 : 0;
      return;
    }
    raw = String(raw === undefined ? '' : raw).trim();
    if (f.upper) raw = raw.toUpperCase();
    if (raw === '') {
      if (f.required) errors.push(`${f.label} is required.`);
      values[f.name] = f.type === 'number' ? null : '';
      return;
    }
    if (f.type === 'number') {
      const n = Number(raw);
      if (Number.isNaN(n)) errors.push(`${f.label} must be a number.`);
      else if (f.integer && !Number.isInteger(n)) errors.push(`${f.label} must be a whole number.`);
      else if (f.min !== undefined && n < f.min) errors.push(`${f.label} must be at least ${f.min}.`);
      else if (f.max !== undefined && n > f.max) errors.push(`${f.label} must be at most ${f.max}.`);
      values[f.name] = n;
      return;
    }
    if (f.type === 'select' && !f.options.includes(raw)) errors.push(`Please choose a valid ${f.label.toLowerCase()}.`);
    if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) errors.push(`${f.label} must be a date.`);
    if (f.max && raw.length > f.max) errors.push(`${f.label} can be up to ${f.max} characters.`);
    if (f.pattern && !new RegExp(f.pattern).test(raw)) errors.push(`${f.label} must be ${f.patternHint}.`);
    values[f.name] = raw;
  });
  if (!errors.length && resource.check) errors.push(...resource.check(values));
  return { values, errors };
}

module.exports = { RESOURCES, readForm };
