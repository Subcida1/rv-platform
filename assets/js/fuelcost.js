/* ============================================================
 OriginRV . Fuel Cost Calculator
 ONE job: turn the miles, an MPG figure and a price per gallon
 into what the trip costs at the pump, honestly.

 THE RULES THIS ENGINE OBEYS (site tool-page rules, "Auditing an
 existing tool's inputs and output rows"):

 - A range in gives a range out. The RV presets are a published
   RANGE (Camper Smarts, article updated September 2026), so the
   headline IS that range; the tool never headlines a bare
   midpoint taken from a spread.
 - No default that changes the answer. The type select opens on
   an empty option, so a visitor who never chose a type is never
   handed a Class C figure as though it were theirs. With no MPG
   source at all the tool refuses, and says which thing is missing.
 - Inputs are ordered by fidelity: the visitor's own measured MPG
   is field one, and the type preset is the helper underneath it.
 - The ends of a published range are named by what they are, not
   called best and worst, because a range is not a bound. Real
   trips land outside it.
 - A figure the reader supplied is never replaced by a preset, and
   the page says which one it used.
 - Only one row is ever called a budget, and it is the top of the
   printed range. There is no second, padded budget row, because
   padding a range double-counts the spread the range already has.

 WHY THERE ARE NO CAR PRESETS. The tool used to price a car, light
 truck or motorcycle from a DOE fleet average. It does not now: an
 RV page does not win those queries, a visitor who owns a car types
 the same MPG into field one and gets the same arithmetic, and the
 DOE paragraphs cost the page length and focus it does not owe.

 WHY THE GENERATOR IS NOT HERE. It priced an extra rather than
 driving fuel, its natural question is the inverse (how long on a
 tank), and that is a different tool. It was removed rather than
 left as a row: a burn rate this page cannot cite to a source it
 would stand behind, sitting on a calculator about miles, is a
 claim the arithmetic here does not support.

 WHY THERE IS A FUEL STOP BLOCK. An RVer does not feel fuel as
 dollars per mile, they feel it as the stop: a few hundred dollars
 at a time, and how far the tank carries them between. No car
 calculator answers that, because a car's tank is not a planning
 unit. The arithmetic is only arithmetic: tank times MPG is the
 full tank range, stops are planned with a quarter tank in hand,
 and one stop buys three quarters of the tank. The reserve is a
 stated assumption, not a source, and the page says so.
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

 /* How the type reads inside a sentence: "a Class A, gasoline".
    Towed types name the vehicle doing the pulling, because the
    fuel economy belongs to the tow vehicle. */
 var TYPE_PHRASE = {
   'classa-gas':   'a Class A, gasoline',
   'classa-diesel':'a Class A, diesel',
   'classc-gas':   'a Class C, gasoline',
   'classc-diesel':'a Class C, diesel',
   'classb':       'a Class B camper van',
   'trailer':      'a vehicle towing a travel trailer',
   'fifth':        'a vehicle towing a fifth wheel'
 };
 /* What the price field is called once a type is known. The page
    holds no prices; this only names the fuel the reader is buying. */
 var FUEL_LABEL = {
   'classa-gas':   'Gasoline price, dollars per gallon',
   'classa-diesel':'Diesel price, dollars per gallon',
   'classc-gas':   'Gasoline price, dollars per gallon',
   'classc-diesel':'Diesel price, dollars per gallon',
   'classb':       'Gasoline or diesel price, dollars per gallon',
   'trailer':      'Fuel price for your tow vehicle, dollars per gallon',
   'fifth':        'Fuel price for your tow vehicle, dollars per gallon'
 };
 var TOWED = { 'trailer': true, 'fifth': true };
 var NO_TYPE_LABEL = 'Fuel price, dollars per gallon';

 /* Entry sanity checks, not claims about RVs. One place, so the
    page and the test quote the same numbers. */
 var MPG_MIN = 3, MPG_MAX = 40;
 var TANK_MIN = 5, TANK_MAX = 300;
 /* The stated assumption behind the fuel stop block: plan to arrive
    at a stop with a quarter tank still in it. Change it here and the
    page's own sentence about it has to change with it. */
 var RESERVE_FRACTION = 0.25;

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

    Returns { ok:false, reason:'inputs'|'mpg'|'bounds'|'tank_bounds' }
    when the tool must refuse, and the full set of figures when it
    can answer. `low` is the cost at the efficient end (fewest
    gallons), `high` the cost at the thirsty end (most gallons).
    ------------------------------------------------------------ */
 function calc(miles, price, own, type, tank) {
   var range = RANGES[type] || null;
   var hasOwn = (own !== null && own !== undefined && own > 0);
   var hasTank = (tank !== null && tank !== undefined && tank > 0);

   if (hasOwn && (own < MPG_MIN || own > MPG_MAX)) return { ok: false, reason: 'bounds' };
   if (hasTank && (tank < TANK_MIN || tank > TANK_MAX)) return { ok: false, reason: 'tank_bounds' };
   if (!hasOwn && !range) {
     /* A tank with no MPG source cannot be turned into stops, so the
        missing thing is still the MPG, and the page says so. */
     return { ok: false, reason: 'mpg' };
   }
   if (!(miles > 0) || !(price > 0)) return { ok: false, reason: 'inputs' };

   var lo, hi, isRange;
   if (hasOwn) { lo = own; hi = own; isRange = false; }
   else { lo = range[0]; hi = range[1]; isRange = true; }

   var galLow  = miles / hi;   /* efficient end: fewest gallons */
   var galHigh = miles / lo;   /* thirsty end: most gallons */

   var low  = galLow  * price;
   var high = galHigh * price;

   var out = {
     ok: true, isRange: isRange, lo: lo, hi: hi,
     low: low, high: high,
     galLow: galLow, galHigh: galHigh,
     /* The budget is the top of the printed range, and nothing else.
        A range already carries its own spread; a single figure the
        reader measured gets one honest answer rather than a padded
        one. */
     budget: high
   };

   /* The fuel stop block. Only when the tank is known, because a
      guessed tank is an invented figure. `hi` is the efficient end of
      the MPG, so it gives the FURTHEST a tank can stretch; `lo` gives
      the shortest. */
   if (hasTank) {
     var usable = tank * (1 - RESERVE_FRACTION);   /* gallons between stops */
     out.tank = tank;
     out.usable = usable;
     out.stopCost = usable * price;                /* no MPG needed */
     out.stopsLow  = stopCount(miles, usable * hi);  /* efficient MPG: fewest stops */
     out.stopsHigh = stopCount(miles, usable * lo);  /* thirsty MPG: most stops */
     out.rangeLow  = usable * lo;                  /* shortest miles between stops */
     out.rangeHigh = usable * hi;                  /* furthest miles between stops */
     out.stopsIsRange = (out.stopsLow !== out.stopsHigh);
   }
   return out;
 }

 /* How many fuel stops the trip needs. You leave full, so the first
    leg of the trip is free and the count is the number of legs the
    trip spans minus one. A trip that fits in one tank needs none. */
 function stopCount(miles, perStop) {
   if (!(perStop > 0)) return 0;
   var legs = Math.ceil(miles / perStop);
   return legs > 0 ? legs - 1 : 0;
 }

 function stopsText(low, high) {
   if (low === high) return (low === 0 ? 'none' : String(low));
   return low + ' to ' + high;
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
   var towed = $('f-towed-hint');
   if (towed) towed.style.display = TOWED[type] ? '' : 'none';

   var priceLabel = $('f-price-label');
   /* The label carries the required star as a CHILD ELEMENT, so it must
      never be rewritten with textContent: that would delete the star the
      moment a type is chosen. Swap only the leading text node. */
   if (priceLabel) {
     var words = priceLabel.firstChild;
     if (words && words.nodeType === 3) words.nodeValue = FUEL_LABEL[type] || NO_TYPE_LABEL;
   }

   var note = $('f-mpg-note');
   if (!note) return;
   var text = '';
   if (hasOwn && range) {
     var where = (own >= range[0] && own <= range[1]) ? 'inside'
               : (own > range[1] ? 'above' : 'below');
     text = 'Typical for ' + TYPE_PHRASE[type] + ' is ' + whole(range[0]) + ' to ' +
       whole(range[1]) + ' MPG. Your figure is ' + where + ' that range, and the estimate uses yours.';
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
   var tank = num('f-tank');
   var typeEl = $('f-type');
   var type = typeEl ? typeEl.value : '';
   var range = RANGES[type] || null;
   var hasOwn = (own !== null && own > 0);

   syncAux(type, range, own, hasOwn);

   var r = calc(miles, price, own, type, tank);
   if (!r.ok) {
     if (r.reason === 'bounds') {
       host.innerHTML = '<div class="w-idle">Check the miles per gallon. ' +
         'Enter a number between ' + MPG_MIN + ' and ' + MPG_MAX + '.</div>';
     } else if (r.reason === 'tank_bounds') {
       host.innerHTML = '<div class="w-idle">Check the fuel tank size. ' +
         'Enter gallons between ' + TANK_MIN + ' and ' + TANK_MAX + '.</div>';
     } else if (r.reason === 'mpg') {
       var mpgEl = $('f-mpg');
       host.innerHTML = mpgEl && String(mpgEl.value || '').trim() !== ''
         ? '<div class="w-idle">Miles per gallon has to be a number above zero.</div>'
         : '<div class="w-idle">Enter your own miles per gallon, or pick your RV type, ' +
           'so there is a figure to price the trip with.</div>';
     } else {
       /* A typed entry that cannot be used is named; otherwise name what is absent. */
       var bad = '';
       var typed = function (id) { var el = $(id); return !!el && String(el.value || '').trim() !== ''; };
       if (typed('f-distance') && !(miles > 0)) bad = 'Total miles has to be a number above zero.';
       else if (typed('f-price') && !(price > 0)) bad = 'Fuel price has to be a number above zero.';
       if (bad) { host.innerHTML = '<div class="w-idle">' + bad + '</div>'; return; }
       var need = [];
       if (!(miles > 0)) need.push('the miles');
       if (!(price > 0)) need.push('the fuel price');
       host.innerHTML = '<div class="w-idle">Add ' + esc(need.join(' and ')) +
         ' to see the estimate.<br><span>Everything recomputes as you type. No button.</span></div>';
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
       ' a gallon, on the ' + whole(r.lo) + ' to ' + whole(r.hi) +
       ' miles per gallon that is typical for ' + typeName +
       '. Enter your own MPG for a single figure.';
   } else {
     headline = money(r.high);
     second = 'An estimate for ' + milesText(miles) + ' miles at ' + priceStr +
       ' a gallon and your ' + fmt(r.lo, 1) +
       ' miles per gallon. Speed, wind, hills and load move the real figure.';
   }

   rows += '<div class="w-total"><span>Trip fuel estimate</span><b>' + headline +
     '</b><small>' + esc(second) + '</small></div>';

   /* Row order follows weight: the end to budget on, then gallons. The
      efficient end needs no row, because the low number of the headline
      IS it. */
   if (r.isRange) {
     rows += row('ok', 'High end of the range, the figure to budget for',
       'At ' + fmt(r.lo, 1) + ' MPG, the thirsty end of the typical range for ' + typeName +
       '. Real trips can land outside this range.',
       money(r.high));
   }

   if (r.isRange) {
     rows += row('ok', 'Gallons the trip takes', '',
       fmt(r.galLow, 0) + ' to ' + fmt(r.galHigh, 0) + ' gallons');
   } else {
     rows += row('ok', 'Gallons the trip takes', '', fmt(r.galHigh, 0) + ' gallons');
   }

   /* The fuel stop block: the RV-only answer, and the reason to come
      back. Only when the reader gave a tank size, because the page will
      not guess one. */
   if (r.stopCost !== undefined) {
     var betweenStops = money(r.rangeLow) === money(r.rangeHigh) ? 'about ' + milesText(r.rangeHigh) + ' miles'
       : milesText(r.rangeLow) + ' to ' + milesText(r.rangeHigh) + ' miles';
     rows += row('warn', 'Fuel stops on the way',
       'Planned with a quarter tank in reserve. One stop buys about ' +
       fmt(r.usable, 0) + ' gallons, about ' + money(r.stopCost) + '.',
       stopsText(r.stopsLow, r.stopsHigh));
     rows += row('ok', 'Miles between stops',
       'On a ' + fmt(r.tank, 0) + ' gallon tank, with the reserve left in it.',
       betweenStops);
   }

   rows += '<div class="w-disclaimer">Estimates from the numbers you entered. ' +
     'Your own measured MPG beats any preset, and the pump is the source of truth.</div>';

   host.innerHTML = rows;
   if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'fuel-cost', page: location.pathname });
 }

 ['f-distance', 'f-mpg', 'f-price', 'f-tank'].forEach(function (id) {
   var el = $(id);
   if (el) el.addEventListener('input', update);
 });
 var t = $('f-type');
 if (t) t.addEventListener('change', update);

 /* ------------------------------------------------------------
    REMEMBERED RV FACTS. The reader's own MPG, RV type and tank size
    are kept in this browser only, so a second visit starts where the
    first ended. The trip facts (miles, price) are never kept: those
    change every trip, and a stale one would price a trip the reader
    did not ask about. A remembered value is the reader's own earlier
    input sitting visible in its field, which is not a default.
    Every storage call is wrapped: a browser that blocks or throws
    must leave the tool fully working.
    ------------------------------------------------------------ */
 var STORE = 'rv-fuelcost';
 var KEEP = ['f-mpg', 'f-type', 'f-tank'];

 function readStore() {
   try {
     var raw = window.localStorage.getItem(STORE);
     return raw ? JSON.parse(raw) : {};
   } catch (e) { return {}; }
 }
 function writeStore(id, value) {
   try {
     var o = readStore();
     if (value === '' || value == null) delete o[id];
     else o[id] = value;
     window.localStorage.setItem(STORE, JSON.stringify(o));
   } catch (e) { /* storage unavailable: nothing to do, nothing breaks */ }
 }
 function restoreFacts() {
   var o = readStore();
   KEEP.forEach(function (id) {
     var el = $(id);
     if (el && o[id] != null) el.value = o[id];
   });
 }
 KEEP.forEach(function (id) {
   var el = $(id);
   if (!el) return;
   var ev = (id === 'f-mpg' || id === 'f-tank') ? 'input' : 'change';
   el.addEventListener(ev, function () { writeStore(id, String(el.value)); });
 });

 restoreFacts();
 update();

 /* test hooks */
 window.RVFuelCost = {
   RANGES: RANGES,
   TYPE_PHRASE: TYPE_PHRASE,
   FUEL_LABEL: FUEL_LABEL,
   MPG_MIN: MPG_MIN,
   MPG_MAX: MPG_MAX,
   TANK_MIN: TANK_MIN,
   TANK_MAX: TANK_MAX,
   RESERVE_FRACTION: RESERVE_FRACTION,
   calc: calc,
   compute: function (miles, price, own, type, tank) {
     return calc(miles, price, own, type, tank);
   },
   render: function () { update(); }
 };
})();
