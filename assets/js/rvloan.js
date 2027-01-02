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

 var V = window.RVViz;
 var TERMS = [2, 3, 4, 5, 7, 10, 12, 15, 20];
 function $(id) { return document.getElementById(id); }
 function num(id) {
   var el = $(id);
   if (!el) return null;
   var raw = String(el.value), v = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
   if (isNaN(v)) return null;
   // "45k" is $45,000. It used to read as $45. Jan 1, 2027.
   return /\d\s*k\b/i.test(raw) ? v * 1000 : v;
 }
 var MAX_APR = 100;   // an entry check: "7 3/4" reads as 734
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

 function plan(price, down, apr, months) {
   var P = Math.max(0, price - (down || 0));
   var m = payment(P, apr, months);
   return { principal: P, monthly: m, total: m * months, interest: m * months - P };
 }

 function notYet(head, value, text) {
   V.done('', head);
   return V.top('Each month', value || 'Not yet', '', true) + V.say('', head, text || 'Nothing here is a loan offer.');
 }

 /* Every term side by side, on one scale, so the interest a long loan adds is something you can see.
    The spoken detail is a description, not a label: a label would hide the figures printed on the bar. */
 function bars(price, down, apr, months) {
   var host = $('l-terms');
   if (!host) return;
   var all = TERMS.map(function (t) { return plan(price, down, apr, t * 12); }), top = Math.max.apply(null, all.map(function (x) { return x.total; })) || 1;
   host.innerHTML = TERMS.map(function (t, i) {
     var x = all[i];
     return '<button type="button" data-set="l-term" data-v="' + t * 12 + '" aria-pressed="' + (months === t * 12) + '" aria-description="' + t + ' years, ' + money(x.monthly) + ' a month, ' + money(x.interest) + ' interest">' +
       '<small>' + (x.interest >= 1000 ? '$' + V.f(x.interest / 1000) + 'k' : money(x.interest)) + '</small><span class="s"><i style="height:' + (x.interest / top * 100).toFixed(1) + '%"></i><i style="height:' + (x.principal / top * 100).toFixed(1) + '%"></i></span>' +
       '<b>' + money(x.monthly) + '</b><small>' + t + ' yr</small></button>';
   }).join('');
 }

 function update() {
   var host = $('l-result');
   if (!host) return;
   var price = num('l-price');
   var downNum = num('l-down');
   // "20%" down is a share of the price, not $20.
   if (downNum !== null && /%/.test(String($('l-down').value))) downNum = (price || 0) * downNum / 100;
   var down = downNum || 0;
   var apr = num('l-rate');
   var termEl = $('l-term');
   var months = termEl ? parseInt(termEl.value, 10) : 60;

   // A typed entry the tool cannot use is named, never ignored in silence.
   var typed = function (id) { var el = $(id); return !!el && String(el.value || '').trim() !== ''; };
   var bad = '';
   if (typed('l-price') && !(price > 0)) bad = 'RV price has to be a number above zero';
   else if (typed('l-down') && !(downNum !== null && downNum >= 0)) bad = 'Down payment has to be a number, zero or higher';
   else if (typed('l-rate') && !(apr !== null && apr >= 0)) bad = 'APR has to be a number, zero or higher';
   else if (apr > MAX_APR) bad = 'Check the rate';
   else if (!(price > 0) || apr === null) bad = 'Enter the price and a rate';
   if (bad) { host.innerHTML = notYet(bad, '', bad === 'Check the rate' ? 'Type it like 7.75. Enter ' + MAX_APR + ' percent or less.' : ''); if ($('l-terms')) $('l-terms').innerHTML = ''; return; }

   bars(price, down, apr, months);
   var x = plan(price, down, apr, months);
   if (x.principal <= 0) { host.innerHTML = notYet('No loan needed. The down payment covers the whole price.', '$0'); return; }

   var all = down + x.total;
   var part = function (cls, v, name) {
     var w = v / all * 100;
     return '<i class="' + cls + '" style="width:' + w.toFixed(1) + '%">' + (w > 17 ? money(v) + '<small>' + name + '</small>' : '') + '</i>';
   };
   host.innerHTML = '<div class="vz-two"><div>' + V.top('Each month for ' + (months / 12) + ' years', money2(x.monthly)) +
     V.say('', 'A ' + money(price) + ' RV costs you ' + money(all), money(x.interest) + ' of that is interest, at ' + apr.toFixed(2) + '% APR. Lender fees are extra. Not a loan offer: the rate a lender quotes you is the one that counts.') +
     '</div><div><p class="vz-cap">Where your money goes</p><div class="vz-split" aria-hidden="true">' + (down ? part('d', down, 'Down') : '') + part('', x.principal, 'Borrowed') + part('x', x.interest, 'Interest') + '</div>' +
     '<div class="sz-key">' + (down ? '<span class="soft"><i></i>Down ' + money(down) + '</span>' : '') + '<span><i></i>Borrowed ' + money(x.principal) + '</span><span class="low"><i></i>Interest ' + money(x.interest) + '</span></div></div></div>';
   V.done('ok', money(x.interest) + ' interest over ' + (months / 12) + ' years', money2(x.monthly) + ' a month');
   V.track('rv-loan');
 }

 ['l-price', 'l-down', 'l-rate'].forEach(function (id) {
   var el = $(id);
   if (el) el.addEventListener('input', update);
 });
 var t = $('l-term');
 if (t) t.addEventListener('change', update);

 update();

 // test hooks
 window.RVLoan = {
   payment: payment,
   compute: plan
 };
})();
