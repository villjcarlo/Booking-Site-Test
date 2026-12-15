# Movel: A QA Portfolio Project

> **Draft.** Lines marked ✏️ are for Carlo to fill in or rewrite in your own words.
> Delete this note when the page is ready.

Movel is a practice **travel booking website** (flights, hotels, packages, activities and deals)
that I built with the help of AI, so that I could **test it the way a QA engineer tests a real product**:
by hand, with automated test scripts, and with a basic security review.

All data on the site is fake: no real payments, text messages or emails.

![Movel home page](docs/screenshots/home.png)

---

## Why I built this

✏️ *One or two sentences in your own words. For example: "I wanted a project where I control the
whole testing process, from requirements to bug reports to automation, instead of only
practicing on demo sites."*

## What this project shows

| Skill | Where to see it |
| --- | --- |
| Writing requirements (user stories with acceptance criteria) | [Jira stories](#1-requirements) |
| Planning tests | [Test plan](#2-test-plan) |
| Manual testing and bug reports | [Manual testing](#3-manual-testing) |
| Automated testing | [Automation](#4-automated-testing) |
| Security testing | [Security review](#5-security-testing) |
| Using AI tools responsibly | [How I used AI](#how-i-used-ai) |

---

## About the website

Movel has the parts most booking sites have, so there is a lot to test:

- **Accounts:** sign up, a 6-digit phone code (OTP), log in, account lockout after 5 wrong passwords, forgot password
- **Search:** destination and date checks, filters, sorting and page numbers
- **Booking:** checkout, promo codes, a fake card payment, cancel and refund rules
- **My account:** saved items, My bookings, payments, edit profile, delete account
- **Reviews:** only allowed after a finished, paid trip
- **Admin area:** different access for `user`, `support` and `admin` roles

| Search results | Checkout | Admin dashboard |
| --- | --- | --- |
| ![Flight search results](docs/screenshots/results-flights.png) | ![Checkout page](docs/screenshots/checkout.png) | ![Admin dashboard](docs/screenshots/admin.png) |

**Tools used to build it:** Node.js, Express, EJS (HTML templates), SQLite (database).

Want to run it yourself? See **[SETUP.md](SETUP.md)** for step-by-step instructions, test
accounts, test cards and the full feature list.

---

## How I used AI

I used Claude (an AI assistant) to build the website, and I acted as the product owner:
I decided the features and rules, and the AI wrote the code.

✏️ *Show 2 or 3 of your real prompts here, and for each one write:*
- *what you asked for,*
- *what the AI made,*
- *what you checked, changed or asked it to fix.*

✏️ *Add one sentence on what you learned about working with AI (for example, being exact about
rules like "lock the account after 5 wrong passwords" gave better results than vague requests).*

---

## Testing process

### 1. Requirements

I wrote **24 user stories** in Jira (MOV-4 to MOV-27), each with acceptance criteria in a
*Given / When / Then* format. Every test case links back to a story, so I can show which
requirements are tested and which are not.

✏️ *Add a screenshot of your Jira board or one example story.*

### 2. Test plan

✏️ *Link your test plan. Summarize in 3 to 5 bullets:*
- *what is in scope and out of scope,*
- *types of testing (functional, negative, edge cases, security),*
- *which features you tested first and why (for example, login and payment carry the most risk).*

### 3. Manual testing

✏️ *Add:*
- *a link to your test cases,*
- *a short results summary (for example: "62 test cases, 55 passed, 7 failed"),*
- *2 or 3 of your best bug reports (steps to reproduce, expected vs actual, screenshot).*

### 4. Automated testing

✏️ *Add:*
- *the tool you picked (for example, Playwright) and why,*
- *which tests you automated and which you kept manual, and why,*
- *how the code is organized (for example, Page Object Model),*
- *how you handled test data (the site has `npm run seed` to reset data) and waiting for pages,*
- *problems you hit and how you fixed them,*
- *how to run the tests, and a short demo video or GIF if you have one.*

Tip: the site has `data-testid` attributes on most elements to make test scripts more stable.

### 5. Security testing

✏️ *Add what you checked (login, access between users and roles, input checks such as XSS),
the tools you used, and what you found.*

All security testing was done **only on my own copy of the site running on my computer
(localhost)**.

---

## Lessons learned

✏️ *3 to 5 honest bullets: what went well, what was hard, what you would do differently next time.*

---

## About me

✏️ *One line about you, plus your LinkedIn and email if you want recruiters to contact you.*
