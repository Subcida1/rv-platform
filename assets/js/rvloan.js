/* ============================================================
 OriginRV . RV Loan Calculator
 ONE job: turn price, down payment, APR, and term into the
 monthly payment and the total interest, using the standard
 amortization formula.

 THE FORMULA (Investopedia):
   M = P * i * (1+i)^n / ((1+i)^n - 1)
   i = APR / 12, n = term in months.

 NOT A LOAN OFFER. The page says so, the result says so.
 ============================================================ */
(function () {
 'use strict';

 function $(id) { return document.getElementById(id); }
 function num(id) {
   var el = $(id);
   if (!el) return null;
   var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
   return isNaN(v) ? null : v;
 }
 function fmt(n, dp) {
   var d = (dp === undefined) ? 1 : dp;
   return Number(n).toFixed(d);
 }
 function money(n) {
   return '$' + Math.round(n).toLocaleString('en-US');
 }
 function money2(n) {
   return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
 }

 function payment(P, apr, months) {
   var i = apr / 100 / 12;
   if (i <= 0) return P / months;             // zero-interest edge case
   var f = Math.pow(1 + i, months);
   return P * i * f / (f - 1);
 }

 function update() {
   var host = $('l-result');
   if (!host) return;
   var price = num('l-price');
   var down = num('l-down') || 0;
   var apr = num('l-rate');
   var termEl = $('l-term');
   var months = termEl ? parseInt(termEl.value, 10) : 60;

   // A typed entry the tool cannot use is named, never ignored in silence.
   var typed = function (id) { var el = $(id); return !!el && String(el.value || '').trim() !== ''; };
   var downNum = num('l-down');
   var bad = '';
   if (typed('l-price') && !(price > 0)) bad = 'RV price has to be a number above zero.';
   else if (typed('l-down') && !(downNum !== null && downNum >= 0)) bad = 'Down payment has to be a number, zero or higher.';
   else if (typed('l-rate') && !(apr !== null && apr >= 0)) bad = 'APR has to be a number, zero or higher.';
   if (bad) { host.innerHTML = '<div class="w-idle">' + bad + '</div>'; return; }

   if (price === null || price <= 0 || apr === null || apr < 0) {
     host.innerHTML = '<div class="w-idle">Enter the price and a rate, and the payment appears here.<br>' +
       '<span>Everything recomputes as you type. Nothing here is a loan offer.</span></div>';
     return;
   }

   var principal = Math.max(0, price - down);
   if (principal <= 0) {
     host.innerHTML = '<div class="w-idle">The down payment covers the whole price. No loan needed.<br>' +
       '<span>Nothing here is a loan offer.</span></div>';
     return;
   }

   var m = payment(principal, apr, months);
   var total = m * months;
   var interest = total - principal;
   var interestPct = (interest / principal) * 100;

   // Rate range: show the payment at a low and a high planning rate, so the
   // reader sees how much the answer moves with the rate they cannot know yet.
   var loRate = 7.5;
   var hiRate = 12.0;
   var mLo = payment(principal, loRate, months);
   var mHi = payment(principal, hiRate, months);
   var rangeLine = '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>If your rate differs</b>' +
     '<span>illustration only: the monthly payment for the same loan from ' + fmt(loRate, 1) + '% to ' + fmt(hiRate, 1) + '% APR. This shows how much the rate moves the payment, not what you will be offered.</span></div>' +
     '<div class="v-val">' + money(mLo) + ' to ' + money(mHi) + '</div></div>';

   var rows = '';
   rows += '<div class="w-total"><span>Monthly payment</span><b>' + money2(m) + '</b>' +
     '<small>on ' + money(principal) + ' borrowed at ' + fmt(apr, 2) + '% APR for ' + (months / 12) + ' years</small></div>';

   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Amount borrowed</b>' +
     '<span>' + money(price) + ' price minus ' + money(down) + ' down</span></div>' +
     '<div class="v-val">' + money(principal) + '</div></div>';

   rows += rangeLine;

   rows += '<div class="v-row ' + (interestPct > 50 ? 'warn' : 'ok') + '"><div class="v-dot"></div><div class="v-txt"><b>Total interest</b>' +
     '<span>' + fmt(interestPct, 0) + ' percent of what you borrowed. Longer terms trade a smaller payment for more of this.</span></div>' +
     '<div class="v-val">' + money(interest) + '</div></div>';

   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Total paid by the end</b>' +
     '<span>principal plus interest, before any extra fees the lender charges</span></div>' +
     '<div class="v-val">' + money(total) + '</div></div>';

   rows += '<div class="w-disclaimer">Estimates from the numbers you entered, using the standard amortization formula. Not a loan offer. The rate a lender actually quotes you is the only one that counts.</div>';

   host.innerHTML = rows;
   if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'rv-loan', page: location.pathname });
 }

 ['l-price', 'l-down', 'l-rate'].forEach(function (id) {
   var el = $(id);
   if (el) el.addEventListener('input', update);
 });
 var t = $('l-term');
 if (t) t.addEventListener('change', update);

 // "Use this" buttons under the rate bands: fill the APR field and recompute.
 var buttons = document.querySelectorAll('.js-use-rate');
 for (var bi = 0; bi < buttons.length; bi++) {
   buttons[bi].addEventListener('click', function () {
     var rateEl = $('l-rate');
     if (!rateEl) return;
     rateEl.value = this.getAttribute('data-rate');
     update();
   });
 }
 update();

 // test hooks
 window.RVLoan = {
   payment: payment,
   compute: function (price, down, apr, months) {
     var P = Math.max(0, price - (down || 0));
     var m = payment(P, apr, months);
     var total = m * months;
     return { principal: P, monthly: m, total: total, interest: total - P };
   }
 };
})();
