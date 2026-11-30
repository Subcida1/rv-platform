/* ============================================================
 OriginRV . Fuel Cost Calculator
 ONE job: turn the miles, an MPG figure and a price per gallon
 into what the trip costs at the pump, honestly.

 THE RULES THIS ENGINE OBEYS (site tool-page rules, "Auditing an
 existing tool's inputs and output rows"):

 - A range in gives a range out. The RV presets are a published
   RANGE (Camper Smarts, article updated September 2026), so the
   headline IS that range and the middle rides on a second line;
   the tool never headlines a bare midpoint taken from a spread.
 - No default that changes the answer. The type select opens on
   an empty option, so a visitor who never chose a type is never
   handed a Class C figure as though it were theirs. With no MPG
   source at all the tool refuses, and says which thing is missing.
 - Inputs are ordered by fidelity: the visitor's own measured MPG
   is field one, and the type preset is the helper underneath it.
 - The ends of a published range are named, not called best and
   worst, because a range is not a bound. Real trips land outside it.
 - A row the page labels a budget must not be lower than the
   thirsty end printed beside it. When the MPG is a range the
   thirsty end IS the budget. The 15 percent cushion is for the
   single-figure case only, where one MPG number has no spread in
   it.

 WHY THERE ARE NO CAR PRESETS ANY MORE. The tool used to price a
 car, light truck or motorcycle from a DOE fleet average. It does
 not now: an RV page does not win those queries, a visitor who
 owns a car types the same MPG into field one and gets the same
 arithmetic, and the DOE paragraphs cost the page length and focus
 it does not owe. One source of truth for the numbers is these
 constants, which the page quotes back in its own words.

 THE GENERATOR IS A GUEST, NOT A RESIDENT. It prices an extra
 rather than driving fuel, its natural question is the inverse
 (how long on a tank), and that is a different tool. Until that
 tool ships, the band is the one its own source names: Camper
 Smarts gives "approximately 0.5 to 1 gallon per hour under load"
 for a gasoline motorhome generator, so the row is a RANGE rather
 than a single figure, and diesel and portable sets burn on their
 own curves. The row is printed, and the budget row that includes
 it is printed, so no total is ever lower than a row above it.
 ============================================================ */
(function () {
 'use strict';

 /* The seven RV types the page offers, with the ranges Camper
    Smarts publishes (article updated September 2026). The page
    names each of these back to the reader; nothing else holds a
    copy of them.

    Super C diesel, 8 to 12 MPG, stands in the same published table
    and is deliberately NOT offered here: the page lists the types
    it prices, and a Super C owner enters their own figure into
    field one. Adding an eighth preset is a content change, so it
    waits for T's go rather than arriving inside a fix pass. */
 var RANGES = {
   'classa-gas':   [6, 8],
   'classa-diesel':[7, 10],
   'classc-gas':   [8, 11],
   'classc-diesel':[12, 16],
   'classb':       [14, 20],
   'trailer':      [8, 14],
   'fifth':        [8, 12]
 };

 /* How the type reads inside a sentence: "typical for a Class C,
    gasoline". Towed types name the vehicle doing the pulling,
    because the fuel economy belongs to the tow vehicle. */
 var TYPE_PHRASE = {
   'classa-gas':   'a Class A, gasoline',
   'classa-diesel':'a Class A, diesel',
   'classc-gas':   'a Class C, gasoline',
   'classc-diesel':'a Class C, diesel',
   'classb':       'a Class B camper van',
   'trailer':      'a vehicle towing a travel trailer',
   'fifth':        'a vehicle towing a fifth wheel'
 };
 var TOWED = { 'trailer': true, 'fifth': true };

 var CUSHION = 0.15;   /* Camper Smarts: carry 10 to 15 percent over the estimate */
 var GEN_LOW = 0.5;    /* gal/hr under load. Camper Smarts: "approximately 0.5 to 1
                          gallon per hour under load" for a gasoline motorhome
                          generator. Diesel and portable sets differ, so the row
                          prints the band rather than a figure. */
 var GEN_HIGH = 1.0;
 var MPG_MIN = 2, MPG_MAX = 60;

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
 /* Whole numbers stay whole (8, not 8.0); anything else takes a
    decimal. Used where a reader would not expect a trailing .0. */
 function whole(n) {
   return (Math.abs(n - Math.round(n)) < 0.05) ? String(Math.round(n)) : fmt(n, 1);
 }
 function esc(s) {
   return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
     .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
 }
 function money(n) {
   return '$' + Math.round(n).toLocaleString('en-US');
 }
 function milesText(n) {
   return Math.round(n).toLocaleString('en-US');
 }

 /* ------------------------------------------------------------
    THE ARITHMETIC. One function, called by the live page and by
    the test hook, so the two can never drift.

    Returns { ok:false, reason:'inputs'|'mpg'|'bounds' } when the
    tool must refuse, and the full set of figures when it can
    answer. `low` is the cost at the efficient end (fewest
    gallons), `high` the cost at the thirsty end (most gallons).
    ------------------------------------------------------------ */
 function calc(miles, price, own, type, genHours) {
   var range = RANGES[type] || null;
   var hasOwn = (own !== null && own !== undefined && own > 0);

   if (!(miles > 0) || !(price > 0)) return { ok: false, reason: 'inputs' };
   if (!hasOwn && !range) return { ok: false, reason: 'mpg' };
   if (hasOwn && (own < MPG_MIN || own > MPG_MAX)) return { ok: false, reason: 'bounds' };

   var lo, hi, isRange;
   if (hasOwn) { lo = own; hi = own; isRange = false; }
   else { lo = range[0]; hi = range[1]; isRange = true; }
   var mid = (lo + hi) / 2;

   var galLow  = miles / hi;   /* efficient end: fewest gallons */
   var galHigh = miles / lo;   /* thirsty end: most gallons */
   var galMid  = miles / mid;

   var low  = galLow  * price;
   var high = galHigh * price;
   var midC = galMid  * price;

   /* The budget. A range carries its own spread, so the thirsty
      end is the figure to budget for. A single figure has no
      spread, so the 15 percent allowance stands in for one. */
   var budget = isRange ? high : midC * (1 + CUSHION);

   var out = {
     ok: true, isRange: isRange, lo: lo, hi: hi, mid: mid,
     low: low, midC: midC, high: high,
     galLow: galLow, galHigh: galHigh, galMid: galMid,
     budget: budget
   };

   if (range && genHours && genHours > 0) {
     out.genLow = genHours * GEN_LOW * price;
     out.genHigh = genHours * GEN_HIGH * price;
     out.budgetWithGen = budget + out.genHigh;
   }
   return out;
 }

 function row(kind, title, line, value) {
   return '<div class="v-row ' + kind + '"><div class="v-dot"></div>' +
     '<div class="v-txt"><b>' + esc(title) + '</b>' +
     (line ? '<span>' + esc(line) + '</span>' : '') + '</div>' +
     '<div class="v-val">' + esc(value == null ? '' : value) + '</div></div>';
 }

 /* The live lines under the MPG fields: the number a preset
    substitutes, and whether the visitor's own figure sits inside,
    above or below the published range. */
 function syncAux(type, range, own, hasOwn) {
   var genWrap = $('f-gen-wrap');
   if (genWrap) genWrap.style.display = range ? '' : 'none';

   var towed = $('f-towed-hint');
   if (towed) towed.style.display = TOWED[type] ? '' : 'none';

   var note = $('f-mpg-note');
   if (!note) return;
   var text = '';
   if (hasOwn && range) {
     var where = (own >= range[0] && own <= range[1]) ? 'inside'
               : (own > range[1] ? 'above' : 'below');
     text = 'Typical for ' + TYPE_PHRASE[type] + ' is ' + whole(range[0]) + ' to ' +
       whole(range[1]) + ' MPG. Your figure is ' + where + ' that range.';
   } else if (hasOwn) {
     text = 'Using your own figure of ' + fmt(own, 1) + ' MPG.';
   } else if (range) {
     text = 'Typical for ' + TYPE_PHRASE[type] + ': ' + whole(range[0]) + ' to ' +
       whole(range[1]) + ' MPG (Camper Smarts, updated September 2026). ' +
       'The estimate uses that range until you enter your own MPG.';
   }
   note.textContent = text;
   note.style.display = text ? '' : 'none';
 }

 function update() {
   var host = $('fuel-result');
   if (!host) return;

   var miles = num('f-distance');
   var price = num('f-price');
   var own = num('f-mpg');
   var typeEl = $('f-type');
   var type = typeEl ? typeEl.value : '';
   var range = RANGES[type] || null;
   var hasOwn = (own !== null && own > 0);
   var genHours = num('f-gen-hours');

   syncAux(type, range, own, hasOwn);

   var r = calc(miles, price, own, type, genHours);
   if (!r.ok) {
     if (r.reason === 'inputs') {
       host.innerHTML = '<div class="w-idle">Enter the miles and the fuel price to see an estimate.<br>' +
         '<span>Everything recomputes as you type. No button.</span></div>';
     } else if (r.reason === 'mpg') {
       host.innerHTML = '<div class="w-idle">Add your own MPG or choose an RV type, ' +
         'so there is an MPG figure to price the trip with.</div>';
     } else {
       host.innerHTML = '<div class="w-idle">MPG has to be between ' + MPG_MIN +
         ' and ' + MPG_MAX + '.</div>';
     }
     return;
   }

   var typeName = TYPE_PHRASE[type] || 'your RV type';
   var priceStr = '$' + fmt(price, 2);
   var rows = '';
   var headline, second;

   if (r.isRange) {
     headline = money(r.low) + ' to ' + money(r.high);
     second = 'An estimate for ' + milesText(miles) + ' miles at ' + priceStr +
       ' a gallon. About ' + money(r.midC) + ' at ' + fmt(r.mid, 1) +
       ' MPG, the middle of the ' + whole(r.lo) + ' to ' + whole(r.hi) +
       ' MPG that is typical for ' + typeName + '. Enter your own MPG for a single figure.';
   } else {
     headline = money(r.midC);
     second = 'An estimate for ' + milesText(miles) + ' miles at ' + priceStr +
       ' a gallon and your own ' + fmt(r.mid, 1) +
       ' MPG. Speed, wind, hills and load move the real cost.';
   }

   rows += '<div class="w-total"><span>Trip fuel estimate</span><b>' + headline +
     '</b><small>' + esc(second) + '</small></div>';

   if (r.isRange) {
     rows += row('ok', 'Efficient end',
       'At ' + fmt(r.hi, 1) + ' MPG, the efficient end of the typical range for ' + typeName + '.',
       money(r.low));
     rows += row('ok', 'Thirsty end, the figure to budget for',
       'At ' + fmt(r.lo, 1) + ' MPG, the thirsty end of the typical range for ' + typeName +
       '. Real trips can land outside this range.',
       money(r.high));
   }

   if (r.isRange) {
     rows += row('ok', 'Gallons the trip takes',
       'about ' + fmt(r.galMid, 0) + ' at the middle',
       fmt(r.galLow, 0) + ' to ' + fmt(r.galHigh, 0) + ' gallons');
   } else {
     rows += row('ok', 'Gallons the trip takes', '', fmt(r.galMid, 0) + ' gallons');
   }

   if (r.genLow !== undefined) {
     rows += row('warn', 'Generator fuel',
       fmt(genHours, 0) + ' hours at half a gallon to one gallon per hour under load (Camper Smarts).',
       fmt(genHours * GEN_LOW, 1) + ' to ' + fmt(genHours * GEN_HIGH, 1) +
       ' gallons, ' + money(r.genLow) + ' to ' + money(r.genHigh));
   }

   if (r.isRange) {
     if (r.genLow !== undefined) {
       rows += row('ok', 'Budget figure, driving plus generator', '', money(r.budgetWithGen));
     }
   } else if (r.genLow !== undefined) {
     /* The driving-plus-generator figure is the real total, so it
        stands alone rather than under a smaller driving-only row. */
     rows += row('ok', 'Budget figure, driving plus generator', '', money(r.budgetWithGen));
   } else {
     rows += row('ok', 'Budget figure',
       'Your figure plus a 15 percent allowance, because a single MPG figure has no spread in it.',
       money(r.budget));
   }

   rows += '<div class="w-disclaimer">Estimates from the numbers you entered. ' +
     'Your own measured MPG beats any preset, and the pump is the source of truth.</div>';

   host.innerHTML = rows;
 }

 ['f-distance', 'f-mpg', 'f-price', 'f-gen-hours'].forEach(function (id) {
   var el = $(id);
   if (el) el.addEventListener('input', update);
 });
 var t = $('f-type');
 if (t) t.addEventListener('change', update);
 update();

 /* test hooks */
 window.RVFuelCost = {
   RANGES: RANGES,
   CUSHION: CUSHION,
   GEN_LOW: GEN_LOW,
   GEN_HIGH: GEN_HIGH,
   calc: calc,
   compute: function (miles, price, own, type, genHours) {
     return calc(miles, price, own, type, genHours);
   },
   render: function () { update(); }
 };
})();
