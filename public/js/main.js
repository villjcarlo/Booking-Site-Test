// Small bits of JavaScript that make the pages nicer to use.
// The server still checks everything, so the site works even if this file fails.

function todayString() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

document.addEventListener('DOMContentLoaded', function () {
  // ---------- Show / hide password ----------
  document.querySelectorAll('.toggle-password').forEach(function (button) {
    button.addEventListener('click', function () {
      const input = document.getElementById(button.dataset.target);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Hide' : 'Show';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  // ---------- Password rules (ticks each rule as you type) ----------
  document.querySelectorAll('.password-rules').forEach(function (list) {
    const input = document.getElementById(list.dataset.for);
    const form = input.form;
    const confirm = form.querySelector('input[name="confirm_password"]');
    const confirmError = form.querySelector('#confirm-error');
    const rules = {
      length: function (v) { return v.length >= 8; },
      letter: function (v) { return /[A-Za-z]/.test(v); },
      number: function (v) { return /[0-9]/.test(v); },
    };
    function check() {
      list.querySelectorAll('li').forEach(function (li) {
        li.classList.toggle('ok', rules[li.dataset.rule](input.value));
      });
      if (confirm && confirm.value) confirmError.hidden = confirm.value === input.value;
    }
    input.addEventListener('input', check);
    if (confirm) confirm.addEventListener('input', check);
    form.addEventListener('submit', function (event) {
      if (confirm && confirm.value !== input.value) {
        confirmError.hidden = false;
        confirm.focus();
        event.preventDefault();
      }
    });
  });

  // ---------- Country picks the phone country code ----------
  const country = document.getElementById('signup-country');
  if (country) {
    country.addEventListener('change', function () {
      const option = country.options[country.selectedIndex];
      document.getElementById('signup-phone-code').textContent = option.dataset.code || '+--';
    });
  }

  // ---------- Drop-downs that submit as soon as you change them ----------
  const currency = document.getElementById('currency-select');
  if (currency) currency.addEventListener('change', function () { currency.form.submit(); });
  document.querySelectorAll('select.auto-submit').forEach(function (select) {
    select.addEventListener('change', function () { select.form.submit(); });
  });

  // ---------- Search forms: date limits and checks before searching ----------
  document.querySelectorAll('.search-form').forEach(function (form) {
    const start = form.querySelector('.date-start');
    const end = form.querySelector('.date-end');
    const error = form.querySelector('.search-error');
    const today = todayString();
    start.min = today;
    end.min = start.value && start.value >= today ? start.value : today;

    start.addEventListener('change', function () {
      end.min = start.value || today;
      if (end.value && start.value && end.value < start.value) end.value = start.value;
    });

    form.addEventListener('submit', function (event) {
      const problems = [];
      const q = form.querySelector('input[name="q"]').value.trim();
      const adults = parseInt(form.querySelector('input[name="adults"]').value, 10);
      const children = parseInt(form.querySelector('input[name="children"]').value || '0', 10);
      if (!q) problems.push('Please enter a destination or property.');
      if (!(adults >= 1)) problems.push('A search needs at least 1 adult.');
      if (adults > 9) problems.push('You can search for up to 9 adults.');
      if (children < 0) problems.push('Children cannot be less than 0.');
      if (!start.value) problems.push('Please choose a start date.');
      if (!end.value) problems.push('Please choose an end date.');
      if (start.value && start.value < today) problems.push('The start date cannot be in the past.');
      if (start.value && end.value && end.value < start.value) problems.push('The end date cannot be before the start date.');
      if (problems.length) {
        event.preventDefault();
        error.textContent = problems.join(' ');
        error.hidden = false;
      } else {
        error.hidden = true;
      }
    });
  });

  // ---------- Small search in the navigation bar ----------
  // It appears only after you scroll past the big search form.
  const mainSearch = document.querySelector('[data-main-search]');
  if (mainSearch && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(function (entries) {
      document.body.classList.toggle('show-nav-search', !entries[0].isIntersecting);
    }, { rootMargin: '-' + document.getElementById('navbar').offsetHeight + 'px 0px 0px 0px' });
    observer.observe(mainSearch);
  } else if (!document.body.classList.contains('no-nav-search')) {
    // Pages without a big search form show the small one all the time.
    document.body.classList.add('show-nav-search');
  }

  // ---------- "Are you sure?" before deleting or cancelling ----------
  document.querySelectorAll('form.confirm-form').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      if (!window.confirm(form.dataset.confirm || 'Are you sure?')) event.preventDefault();
    });
  });

  // ---------- Card number: add a space after every 4 digits ----------
  const cardNumber = document.getElementById('card-number');
  if (cardNumber) {
    cardNumber.addEventListener('input', function () {
      const digits = cardNumber.value.replace(/\D/g, '').slice(0, 19);
      cardNumber.value = digits.replace(/(.{4})/g, '$1 ').trim();
    });
  }
  const cardExpiry = document.getElementById('card-expiry');
  if (cardExpiry) {
    cardExpiry.addEventListener('input', function () {
      const digits = cardExpiry.value.replace(/\D/g, '').slice(0, 4);
      cardExpiry.value = digits.length > 2 ? digits.slice(0, 2) + '/' + digits.slice(2) : digits;
    });
  }

  // ---------- Close the profile menu when clicking somewhere else ----------
  const menu = document.getElementById('profile-menu');
  if (menu) {
    document.addEventListener('click', function (event) {
      if (!menu.contains(event.target)) menu.removeAttribute('open');
    });
  }

  // ---------- OTP page: countdown and resend wait time ----------
  const countdown = document.getElementById('otp-countdown');
  if (countdown) {
    const expires = new Date(countdown.dataset.expires).getTime();
    const tick = function () {
      const left = Math.max(0, Math.round((expires - Date.now()) / 1000));
      countdown.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (left === 0) countdown.textContent = 'expired';
      else setTimeout(tick, 1000);
    };
    tick();
  }
  const resend = document.getElementById('resend-code');
  if (resend && resend.dataset.available) {
    const wait = document.getElementById('resend-wait');
    const available = new Date(resend.dataset.available).getTime();
    const tick = function () {
      const left = Math.ceil((available - Date.now()) / 1000);
      if (left > 0) {
        resend.disabled = true;
        wait.textContent = 'You can ask for a new code in ' + left + 's';
        setTimeout(tick, 1000);
      } else {
        resend.disabled = false;
        wait.textContent = '';
      }
    };
    tick();
  }
});
