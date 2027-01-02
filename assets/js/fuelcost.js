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
 - The page opens on an example trip so the road has something to
   draw, and it says "example" until the reader sets their own miles
   (T, 2026-12-26). With no MPG source at all the tool still refuses,
   and says which thing is missing.
 - The visitor's own measured MPG always wins over the RV type.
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

 /* The eight RV types the page offers. Seven carry the ranges Camper
    Smarts publishes (article updated September 2026). The converted
    bus is the Department of Energy's average for a school bus, 6.6
    MPG, rounded down and up. The page names each of these back to
    the reader; nothing else holds a copy of them.

    Super C diesel, 8 to 12 MPG, stands in the same published table
    and is deliberately NOT offered here: the page lists the types
    it prices, and a Super C owner enters their own figure into
    field one. Adding that preset is a content change, so it
    waits for T's go rather than arriving inside a fix pass. */
 var RANGES = {
   'classa-gas':   [6, 8],
   'classa-diesel':[7, 10],
   'classc-gas':   [8, 11],
   'classc-diesel':[12, 16],
   'classb':       [14, 20],
   'bus':          [6, 7],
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
   'bus':          'a converted school bus',
   'trailer':      'a vehicle towing a travel trailer',
   'fifth':        'a vehicle towing a fifth wheel'
 };
 /* What the price field is called once a type is known. The page
    holds no prices; this only names the fuel the reader is buying. */
 var FUEL_LABEL = {
   'classa-gas':   'Gasoline price',
   'classa-diesel':'Diesel price',
   'classc-gas':   'Gasoline price',
   'classc-diesel':'Diesel price',
   'classb':       'Fuel price',
   'bus':          'Fuel price',
   'trailer':      'Your tow vehicle\'s fuel price',
   'fifth':        'Your tow vehicle\'s fuel price'
 };
 /* Which drawing each type drives down the road. */
 var PICTURE = { 'classa-gas': 'a', 'classa-diesel': 'a', 'classc-gas': 'c', 'classc-diesel': 'c', 'classb': 'b', 'bus': 'bus', 'trailer': 'trailer', 'fifth': 'fifth' };
 var TOWED = { 'trailer': true, 'fifth': true };
 var NO_TYPE_LABEL = 'Fuel price';

 /* Entry sanity checks, not claims about RVs. One place, so the
    page and the test quote the same numbers. */
 var MPG_MIN = 3, MPG_MAX = 40;
 var TANK_MIN = 5, TANK_MAX = 300;
 /* The stated assumption behind the fuel stop block: plan to arrive
    at a stop with a quarter tank still in it. Change it here and the
    page's own sentence about it has to change with it. */
 var RESERVE_FRACTION = 0.25;

 var V = window.RVViz;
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
 function money(n) { return V.usd(n); }
 function milesText(n) { return V.f(Math.round(n)); }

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
   if (low === high) return low === 0 ? 'No stops' : low + (low === 1 ? ' stop' : ' stops');
   return low + ' to ' + high + ' stops';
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
       whole(range[1]) + ' MPG (' + (type === 'bus' ? 'Department of Energy school bus average' : 'Camper Smarts, updated September 2026') + '). ' +
       'The estimate uses that range until you enter your own MPG.';
   }
   note.textContent = text;
   note.style.display = text ? '' : 'none';
 }

 function notYet(head, text) {
   V.done('', head);
   return V.top('Fuel for this trip', 'Not yet', '', true) + V.say('', head, text);
 }

 var PUMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3.5 20h12M7 8h5M14 11h2a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg>';
 var FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4M6 5h12l-3 4 3 4H6"/></svg>';

 /* The route: start, each fuel stop, arrival. Down the page on a phone, across it on a wide screen.
    Stops are at the thirsty end, the most the trip can need. Past 5, the middle ones fold into one. */
 function route(r, miles, type) {
   var stops = r.stopsHigh || 0, items = '';
   var li = function (cls, mark, head, sub) { return '<li class="' + cls + '"><span class="fc-dot">' + mark + '</span><div><small>' + sub + '</small>' + head + '</div></li>'; };
   var stop = function (i) { return li('st', PUMP, 'Mile ' + V.f(r.rangeLow * i), 'Fuel stop ' + i); };
   for (var i = 1; i <= stops; i++) {
     if (stops <= 5 || i <= 3 || i === stops) items += stop(i);
     else if (i === 4) items += li('more', '&#8943;', stops - 4 + ' more', stops === 5 ? 'stop' : 'stops');
   }
   return '<ol class="fc-route" aria-label="' + (r.usable ? stopsText(r.stopsLow, r.stopsHigh) + ' on ' : '') + V.f(miles) + ' miles">' +
     li('beg', V.rv(PICTURE[type] || 'a'), 'Start', 'Mile 0') + items + li('end', FLAG, 'Mile ' + V.f(miles), 'Arrive') + '</ol>';
 }

 /* A fuel gauge: the quarter you keep in red, the rest is what you burn between stops. */
 var GAUGE = '<svg class="fc-gauge" viewBox="-14 0 228 112" aria-hidden="true">' +
   '<path class="keep" d="M20 100A80 80 0 0 1 43.4 43.4"/><path class="burn" d="M43.4 43.4A80 80 0 0 1 180 100"/>' +
   '<path class="needle" d="M100 100L57 57"/><circle cx="100" cy="100" r="8"/><text x="-12" y="105">E</text><text x="204" y="105">F</text></svg>';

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
   var typed = function (id) { var el = $(id); return !!el && String(el.value || '').trim() !== ''; };

   /* An RV type the reader never picked says nothing about their own figure. */
   syncAux(type, V.isExample('f-type') && own > 0 ? null : range, own, own !== null && own > 0);

   /* A typed MPG or tank size that is not above zero is named. It used to be dropped for the typical range
      without a word. */
   if (typed('f-mpg') && !(own > 0)) { host.innerHTML = notYet('Miles per gallon has to be a number above zero', 'Or clear the box to use the typical range.'); return; }
   if (typed('f-tank') && !(tank > 0)) { host.innerHTML = notYet('Fuel tank size has to be a number above zero', 'Or clear the box to leave out the fuel stops.'); return; }

   var r = calc(miles, price, own, type, tank);
   if (!r.ok) {
     if (r.reason === 'bounds') host.innerHTML = notYet('Check the miles per gallon', 'Enter a number between ' + MPG_MIN + ' and ' + MPG_MAX + '.');
     else if (r.reason === 'tank_bounds') host.innerHTML = notYet('Check the fuel tank size', 'Enter gallons between ' + TANK_MIN + ' and ' + TANK_MAX + '.');
     else if (r.reason === 'mpg') host.innerHTML = notYet('Pick what you are driving', 'Or type your own miles per gallon.');
     /* A typed entry that cannot be used is named; otherwise name what is absent. */
     else if (typed('f-distance') && !(miles > 0)) host.innerHTML = notYet('Miles has to be a number above zero');
     else if (typed('f-price') && !(price > 0)) host.innerHTML = notYet('Fuel price has to be a number above zero');
     else {
       var need = [];
       if (!(miles > 0)) need.push('the miles');
       if (!(price > 0)) need.push('the fuel price');
       host.innerHTML = notYet('Add ' + need.join(' and '));
     }
     return;
   }

   var perGal = ' gallons at $' + fmt(price, 2) + '.';
   var figure = r.isRange ? money(r.low) + ' to ' + money(r.high) : money(r.high);
   /* The budget line is the top of the printed range, never a padded figure of its own. */
   var html = V.top('Fuel for this trip', figure) + (r.isRange
     ? V.say('ok', 'Budget ' + money(r.high), 'That is ' + whole(r.lo) + ' miles per gallon, the thirsty end of what is typical for ' + TYPE_PHRASE[type] + '. ' + milesText(r.galLow) + ' to ' + milesText(r.galHigh) + perGal)
     : V.say('ok', 'At your ' + whole(r.lo) + ' miles per gallon', milesText(r.galHigh) + perGal)) + route(r, miles, type);

   /* The fuel stop block: only when the reader gave a tank size, because the page will not guess one. */
   if (r.stopCost !== undefined) {
     html += '<div class="vz-two"><div><p class="vz-cap">' + stopsText(r.stopsLow, r.stopsHigh) + (r.stopsHigh ? ', about ' + money(r.stopCost) + ' each' : '') + '</p><p class="sz-say">' +
       (r.stopsHigh ? 'Every ' + (r.isRange ? milesText(r.rangeLow) + ' to ' + milesText(r.rangeHigh) : milesText(r.rangeLow)) + ' miles.' + (r.isRange ? ' The stops shown are at the thirsty end.' : '')
         : 'One tank gets you there with a quarter left.') +
       '</p></div><div class="fc-tank">' + GAUGE + '<div><p class="vz-cap">Your ' + whole(r.tank) + ' gallon tank</p><ul><li class="burn">Burn ' + milesText(r.usable) + ' gal, then fill up</li><li class="keep">Keep a quarter</li></ul></div></div></div>';
   }
   host.innerHTML = html + '<p class="note-sm">Driving fuel only. Speed, wind, hills and load move the real figure.</p>';
   V.done('ok', r.isRange ? 'Fuel for this trip, budget the high end' : 'Fuel for this trip', figure);
   V.track('fuel-cost');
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
     if (el && o[id] != null) { el.value = o[id]; V.mine(id); }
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
