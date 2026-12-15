# Movel: Setup and feature guide

> This page explains how to run Movel on your own computer and lists every feature,
> test account and test helper. For the project overview, see the [README](README.md).

Movel is a practice travel booking website. You can sign up, log in, search for
**flights, hotels and activities**, look at **travel packages** and **deals**, and
**save** the places you like.

It was built so that it can be:

1. **tested by hand** (manual testing),
2. **tested with code** (automated testing, for example with Playwright or Selenium), and
3. **security tested** on your own computer.

> Everything is fake: flights, hotels, prices, text-message codes and emails.
> No real payments, no real text messages, no real emails.

---

## What you need first

| Tool | Why | Where to get it |
| --- | --- | --- |
| **Node.js 22.13 or newer** (the "LTS" version is best) | Runs the website on your computer | https://nodejs.org |
| **Git** | Downloads (clones) the code from GitHub | https://git-scm.com |
| A code editor (optional) | To read and change the code | https://code.visualstudio.com |

To check that Node.js is installed, open a **terminal** (Command Prompt or PowerShell on
Windows, Terminal on Mac) and type:

```bash
node -v
```

You should see something like `v22.13.0` or higher.

---

## How to run the site (step by step)

**1. Download the code** (only the first time):

```bash
git clone https://github.com/villjcarlo/Booking-Site-Test.git
cd Booking-Site-Test
```

If you already cloned it before, get the newest version instead:

```bash
cd Booking-Site-Test
git checkout main
git pull
```

> **Already ran an older version?** After `git pull`, run `npm install` and then
> `npm run seed` once. That adds the new tables and sample data (bookings, reviews,
> admin accounts). It also resets the database, so accounts you made yourself are removed.

**2. Install the packages** the site needs (only the first time, or after a `git pull`
that changed `package.json`):

```bash
npm install
```

**3. Start the site:**

```bash
npm start
```

You should see: `Movel is running at http://localhost:3000`

**4. Open the site:** go to **http://localhost:3000** in your browser.

**5. Stop the site:** click the terminal and press `Ctrl + C`.

The first time the site starts, it creates the database and fills it with sample data
automatically.

### Useful commands

| Command | What it does |
| --- | --- |
| `npm start` | Starts the site |
| `npm run dev` | Starts the site and restarts it every time you save a file (handy while editing) |
| `npm run seed` | **Resets** the database to the starting sample data (deletes accounts you made) |

Tip: run `npm run seed` before a test run so every run starts from the same data.
Stop the site first, run the seed, then start it again.

If port 3000 is busy, use another port. On Mac/Linux: `PORT=4000 npm start`.
On Windows PowerShell: `$env:PORT=4000; npm start`.

---

## Test accounts

| Email | Password | Notes |
| --- | --- | --- |
| `test@example.com` | `Password123` | Normal account |
| `tester2@example.com` | `Password123` | Normal account (good for lockout tests) |
| `unverified@example.com` | `Password123` | Mobile number not verified yet. Logging in sends you to the code page |
| `admin@example.com` | `Password123` | **Admin**: can use the whole admin area |
| `support@example.com` | `Password123` | **Support**: admin area for bookings, messages and reviews only |

`test@example.com` comes with sample bookings: two past trips (so you can write a review of
Harbor View Hotel and Tokyo Food Street Tour), one starting tomorrow (too late to cancel), one
in 20 days (free to cancel) and one not paid yet.

You can also make your own account on the **Sign up** page.

---

## Features

### Sign up
- Fields: full name, country, mobile number, email, password and confirm password, plus a **Submit** button.
- Choosing a country fills in the phone country code (for example Philippines → `+63`).
- Password rules: at least **8 characters**, with at least **one letter** and **one number**.
  The rules turn green as you type.
- **Show / Hide** button on password boxes.
- You can't sign up twice with the same email.

### Mobile number check (OTP)
- After signing up you get a **6-digit code**. In this practice site the code is
  **shown on the screen** in a yellow "TEST MODE" box instead of being sent by text message.
- The code expires after **5 minutes**.
- You get **5 tries** per code.
- **Resend code** works after a **30-second** wait.
- When the code is right, you're logged in and taken to the home page.

### Log in, log out, forgot password
- Log in with email and password, with a **Submit** button.
- After **5 wrong passwords**, the account is **locked for 15 minutes**.
- **Forgot password?** makes a reset link. In this practice site the link is **shown on
  the screen** instead of being emailed. It works for 30 minutes and only once.
  Resetting the password also unlocks a locked account.
- **Log out** is in the profile menu.

### Home page
- A **navigation bar that stays at the top** while you scroll, with:
  the Movel logo, tabs (Flights, Hotels, Packages, Activities, Deals), Language
  (English only for now), Currency (PHP, USD, JPY) and the profile menu
  (My profile, Saved, Settings, Log out). Visitors who aren't logged in see **Log in** and **Sign up** instead.
- A **small search bar** appears in the navigation bar **after you scroll past the big search**.
- Big search: destination ("Enter a destination or property"), adults, children,
  start date, end date and a **Search** button.
- Sections: **Top destinations**, **Featured packages and deals**, **Featured hotels**.

### Search rules
- A destination is required.
- At least **1 adult** (up to 9). Children 0 to 9.
- The start date **can't be in the past**, and the end date **can't be before** the start date.
- These are checked in the browser **and** again on the server.

### Search results
- Tabs to switch between **Hotels**, **Flights** and **Activities** while keeping your search.
- Wide result cards: picture, details, price, heart (save) button, and View/Select button.
- **Filters**: max price (in the chosen currency), stops and airline (flights),
  star rating (hotels), guest rating (hotels, activities), category (activities).
- **Sort by**: recommended, lowest price, highest rating, shortest, and so on.
- "No results found" message, and **page numbers** (10 results per page).
- Each card opens a **details page** with a **Book now** button. Booking and payment are not built yet.

### Saved items
- Tap the **♡** on any card or details page to save it. You need to be logged in.
- Find everything you saved under **Saved** in the profile menu, and tap ♥ again to remove one.

### Checkout
- **Book now** on any details page opens checkout. You need to be logged in.
- Hotels: check-in, check-out, rooms (1 to 5, up to 4 guests per room). Activities: a date.
  Packages: a start date (the end date follows from the nights). Flights: one row per traveller with
  full name, date of birth and passport number (adults 12+, children 2 to 11 on the flight date,
  passport 6 to 9 letters or numbers).
- Contact details, special requests (up to 500 characters), and a **promo code** with **Apply**.
- Price details: subtotal, discount, **12% taxes and fees**, total.
- Promo code rules: it must exist, be active, not be expired, match the kind of booking
  (`FLYHIGH15` is flights only), and `WELCOME10` only works on your first paid booking.
- **Continue to payment** saves the booking as *unpaid* and opens the payment page.

### Fake payment
| Test card | Result |
| --- | --- |
| `4242 4242 4242 4242` | Payment works |
| `5555 5555 5555 4444` | Payment works (Mastercard) |
| `4000 0000 0000 0002` | Card declined |
| `4000 0000 0000 9995` | Not enough funds |

Use any future expiry date (MM/YY) and any 3-digit CVC. Any other card number is refused.
The card number is checked with the Luhn rule (the maths real card numbers follow), and only the
**last 4 digits** are saved. After paying you see a confirmation page with the booking number and
a TEST MODE preview of the confirmation email. Paying takes the seats or rooms, so they run out.

### My bookings and Payments
- **My bookings** (profile menu) has tabs: Upcoming, Unpaid, Past, Cancelled.
- Each booking has a details page with travellers, payments and a **Cancel booking** button.
- Cancel rules: unpaid bookings can always be cancelled. Paid bookings get a **full refund** if
  cancelled **more than 24 hours** before the trip starts. After that, cancelling is not allowed.
  Cancelling gives the seats or rooms back.
- **Payments** (profile menu) lists every payment and refund.

### Profile
- Edit your full name and country.
- **Change password**: needs your current password, and the new one must follow the rules and be different.
- **Delete account**: needs your password and the word `DELETE`. It removes your bookings, saved items and reviews too.

### Reviews and ratings
- Hotels, activities and packages have a **Guest reviews** section with the average stars and a bar for each star level.
- You can write a review (1 to 5 stars, a title of 3 to 100 characters, and 10 to 1,000 characters of text)
  only after a **paid trip there has ended**, and only **once** per place.
- You can delete your own review. Admin and support can delete any review.

### Contact us
- Link in the footer, and "Need help with this booking?" on each booking.
- Name, email, subject, optional booking number (like `MV-ABC123`) and a message (10 to 2,000 characters).
- You get a ticket number. Support and admin read messages in the admin area.

### Admin area (roles)
| Role | Can use |
| --- | --- |
| user | Nothing in the admin area (gets a "Not allowed" page) |
| support | Dashboard, Bookings (view), Messages, Reviews |
| admin | Everything support can, plus Flights, Hotels, Activities, Packages, Promo codes and Users (change roles) |

Admins can add, edit and delete items. Every form box is checked on the server. An admin
can't change their own role.

### Currency
- PHP, USD and JPY. Prices are saved in PHP and converted with **fixed sample rates**
  (1 USD = 58 PHP, 1 PHP = 2.6 JPY).

---

## Sample data

- Destinations: Cebu, Boracay, El Nido, Davao, Tokyo, Seoul, Singapore, Bangkok, Bali and Manila.
- Flights between **Manila** and each destination, every day for the **next 90 days**
  (dates are made from the day you run the seed, so they never go out of date). Some flights are **sold out**.
- 23 hotels (some sold out), 21 activities, 7 packages (some on sale), and promo codes.
- 5 test accounts (see above), 5 sample bookings, 4 sample reviews and 1 contact message.
- Promo codes include an **expired** one (`EXPIRED50`) and a **turned-off** one (`DISABLED30`)
  for testing. These are hidden from the Deals page.

---

## Notes for automated testing

- Most elements have a **`data-testid`** attribute (and many have an `id`), so test code can find
  them easily. For example:
  - Sign up: `signup-full-name`, `signup-country`, `signup-mobile`, `signup-email`,
    `signup-password`, `signup-confirm-password`, `signup-submit`
  - OTP: `test-otp-code`, `otp-input`, `verify-submit`, `resend-code`
  - Log in: `login-email`, `login-password`, `login-submit`, `forgot-password-link`
  - Navigation: `navbar`, `nav-flights`, `nav-hotels`, `currency-select`, `profile-button`, `menu-logout`
  - Search: `hero-search-destination`, `hero-search-adults`, `hero-search-start`,
    `hero-search-end`, `hero-search-submit` (the small bar uses `nav-search-…`, the results page uses `results-search-…`)
  - Results: `result-count`, `hotel-card-<id>`, `flight-price-<id>`, `save-hotel-<id>`, `sort-select`, `apply-filters`
  - Checkout: `checkout-start`, `checkout-end`, `checkout-rooms`, `checkout-adults`, `promo-code`,
    `promo-apply`, `price-total`, `checkout-submit`, `traveller-name-0`, `traveller-birth-0`, `traveller-passport-0`
  - Payment: `card-name`, `card-number`, `card-expiry`, `card-cvc`, `pay-submit`, `payment-success`
  - Bookings: `booking-card-<ref>`, `booking-status-<ref>`, `cancel-booking`, `cancel-rule`
  - Reviews: `rating-1` to `rating-5`, `review-title`, `review-comment`, `review-submit`
  - Contact: `contact-name`, `contact-email`, `contact-subject`, `contact-message`, `contact-submit`, `contact-ticket`
  - Admin: `admin-nav-<section>`, `admin-add`, `admin-edit-<id>`, `admin-delete-<id>`, `field-<name>`, `admin-save`
  - Messages: `flash-message`, `form-errors`
- `GET /health` returns `{"status":"ok"}`. You can use it to check the server is up before tests start.
- The OTP code and the password reset link are on the page, so tests can read them.

## Notes for security testing

- Only test **your own copy** running on `localhost`.
- Good things to test: can a normal user open `/admin` pages or send admin forms? Can one user see
  another user's booking by changing the booking number in the address bar? Does review text
  run as code (XSS)? Can promo code or price rules be skipped?
- What's already in place: passwords are hashed (scrypt), database queries use
  placeholders (`?`) instead of joining text together, page text is escaped by the templates, session
  cookies are `HttpOnly` and `SameSite=Lax`, the session id changes at login, login lockout,
  redirects only go to pages on this site, role checks on every admin page, bookings are only
  found for their owner, prices are worked out on the server (never taken from the form), and only
  the last 4 card digits are saved.
- Known "test mode" shortcuts (on purpose, would not be OK on a real site): the OTP code and
  reset link are shown on screen, and the forgot-password page tells you whether an email has an account.

---

## Project folders

```
Booking-Site-Test/
├── server.js            Starts the website and connects all the parts
├── package.json         Project name, commands (npm start...) and packages used
├── db/
│   ├── schema.sql       The database tables
│   ├── database.js      Opens the database file (db/movel.db)
│   └── seed.js          Fills the database with sample data
├── lib/                 Reusable helpers (passwords, dates, currency, search checks, login,
│                        booking rules, review rules, admin form descriptions)
├── routes/              What happens when you visit each web address
│   ├── auth.js          Sign up, OTP, log in, log out, forgot password
│   ├── pages.js         Home, packages, deals, details pages
│   ├── search.js        Search results, filters, sorting, pages
│   ├── account.js       Saved items, profile (edit, password, delete), settings, currency
│   ├── booking.js       Checkout, fake payment, My bookings, cancel, payments
│   ├── reviews.js       Writing and deleting reviews
│   ├── contact.js       Contact us page
│   └── admin.js         Admin area (support and admin roles)
├── views/               The HTML pages (EJS templates)
│   ├── admin/           The admin pages
│   └── partials/        Pieces used on many pages (navigation bar, search form, cards, reviews)
└── public/              Files sent straight to the browser
    ├── css/style.css    The look of the site
    ├── js/main.js       Small browser scripts (show password, date checks, sticky search)
    └── img/logo.svg     The Movel logo
```

## Tools used (the "tech stack")

- **Node.js**: runs JavaScript on your computer (the server side).
- **Express**: a small, popular tool for making websites with Node.js.
- **EJS**: HTML pages with small bits of JavaScript inside, filled in by the server.
- **SQLite**: a database saved in a single file. It comes built into Node.js, so there's nothing extra to install.
- **express-session**: remembers who is logged in, using a browser cookie.
