/* ============================================================
   OriginRV . RV Roof Snow Load Calculator
   ONE job: turn the snow on a roof into a load in pounds per square
   foot, and compare it with the reader's own roof rating.

   WHY DEPTH AND NOT WATER EQUIVALENT. A water equivalent is the more
   precise input and this tool still takes one if you have it, but the
   FIRST version of this page asked for it and nothing else, and a
   reader pointed out the obvious: nobody standing under a foot of
   snow knows its water equivalent. A tool that needs a number the
   reader does not have is a tool for a weather office.

   SO THE PRIMARY INPUT IS DEPTH, AND THE BRIDGE COMES FROM A MAKER.
   Keystone rates the roofs on its towables at 30 pounds per square
   foot, and states that as about two feet of snow. That is a
   published equivalence rather than a guessed density: 30 divided by
   24 is 1.25 pounds per square foot for every inch of snow.
   It is ONE maker's figure for ONE class of roof, and snow that has
   sat all winter can weigh far more, so the heavy bar decides.

   THE TWO FIGURES, EACH FROM ITS OWN SOURCE:
     1.25 lb/sq ft per inch of snow   Keystone's 30 lb/sq ft at about two feet
     5.2  lb/sq ft per inch of water  the Weather Service's 62.4 lb/cu ft
   And the pitched-roof correction, from the same Weather Service note:
   the flat load multiplied by the cosine of the pitch (the page keeps
   the flat figure, which errs toward safety; the prose explains it).

   ONE SOURCE OF TRUTH. compute() is pure (no DOM) and returns every
   number the page shows. The total in pounds is that load times the
   roof: the length the reader set by ROOF_WIDTH.
   ============================================================ */
(function () {
 'use strict';

 var PER_IN_DEPTH = 1.25;   // Keystone's 30 lb/sq ft stated as about two feet of snow: 30 / 24
 var PER_IN_WE = 5.2;       // the Weather Service's 62.4 lb/cu ft divided by 12
 var REF_RATING = 30;       // Keystone's stated roof figure, used for scale when no rating is entered
 /* Dec 18, 2026: FEMA P-957 (Snow Load Safety Guide, 2013): one foot of fresh snow weighs from
    3 lb/ft2 when light and dry to 21 lb/ft2 when wet and heavy. 21 / 12 = 1.75 per inch, the top of
    the range for FRESH snow.
    Dec 31, 2026: old snow is heavier than that. USDA's snow survey says densities in late March or
    early April are often 40% or more: 0.40 x 62.4 lb/ft3 = 25 lb/ft2 for each foot. The heavy bar uses 25. */
 var PER_IN_WET = 25 / 12;
 var PER_IN_DRY = 3 / 12;   // the light end of the same FEMA range
 var ROOF_WIDTH = 8;        // feet: an assumption, said on the page. RVs run 8 to 8.5 wide
 var JAYCO_IN = 8;          // Jayco's towable manual: 8 inches or more of snow is excessive, a depth and not a weight
 var JAYCO_LOAD = JAYCO_IN * PER_IN_DEPTH; // the same 8 inches at Keystone's figure, 10 lb/sq ft: the water box's early warning
 var MAX_RATING = 100;      // lb/sq ft: an entry check. The highest published figure we found is 30
 var MAX_DEPTH = 120;       // inches: an entry check, a deeper figure is a typo
 var UNDER_MAX = 90;        // percent: at or under this, the load is safely inside the rating
 var AT_MAX = 100;          // percent: at or under this, it is at the edge of it

 var V = window.RVViz;
 function $(id) { return document.getElementById(id); }
 function num(v) {
   if (v === null || v === undefined) return null;
   var s = String(v).replace(/ft\s*2/ig, 'ft').replace(/[^0-9.\-]/g, '');
   if (s === '' || s === '-' || s === '.') return null;
   var n = parseFloat(s);
   return isNaN(n) ? null : n;
 }
 /* "30/40" used to be read as 3,040, which came out green. */
 function oneNumber(raw) { return !/\d[^\d.]+\d/.test(String(raw).replace(/ft\s*2/ig, 'ft').replace(/[,\s]/g, '')); }
 /* THE ONE PURE FUNCTION. Reads the four raw values (as the DOM would give them, strings and
    all), names its basis, works out the load, and (when a rating is present) the comparison.
    Never touches the DOM, so the headless test can call it directly. */
 function compute(inp) {
   inp = inp || {};
   var mode = (inp.mode === 'water') ? 'water' : 'depth';
   var depth = num(inp.depth);
   var we = num(inp.we);
   var rating = num(inp.rating);

   // The active input only: the mode the reader picked, and never the other field even if it
   // still holds a stale number. This is the fix for the old tool's silent "water wins" rule.
   var qty = (mode === 'water') ? we : depth;
   var valid = (qty !== null && qty > 0 && (mode === 'water' || qty <= MAX_DEPTH));

   var perIn = (mode === 'water') ? PER_IN_WE : PER_IN_DEPTH;
   var load = valid ? qty * perIn : 0;
   var unit = (mode === 'water') ? (qty === 1 ? 'inch of water' : 'inches of water')
                                 : (qty === 1 ? 'inch of snow' : 'inches of snow');

   var out = {
     valid: valid, mode: mode, qty: qty, perIn: perIn, load: load, unit: unit,
     rating: (rating !== null && rating > 0) ? rating : null,
     pct: null, verdict: null, cls: 'ok',
     ref: null, refPct: null, showRef: false,
     wetLoad: (valid && mode === 'depth') ? qty * PER_IN_WET : null, wetShown: null
   };

   // The comparison, against the reader's own rating when they gave one, else for scale against
   // Keystone's stated figure. The verdict word belongs to the reader's OWN rating only.
   var compareTo = (out.rating !== null) ? out.rating : REF_RATING;
   if (valid) {
     var pct = (load / compareTo) * 100;
     var shown = Math.round(pct);   // the verdict is chosen from the SAME rounded number the reader sees
     if (out.rating !== null) {
       out.pct = pct;
       out.cls = shown <= UNDER_MAX ? 'ok' : (shown <= AT_MAX ? 'warn' : 'bad');
       out.verdict = shown <= UNDER_MAX ? 'UNDER THE RATING' : (shown <= AT_MAX ? 'AT THE RATING' : 'OVER THE RATING');
       out.shown = shown;
       if (out.wetLoad !== null) out.wetShown = Math.round(out.wetLoad / out.rating * 100);
     } else {
       out.showRef = true;
       out.ref = REF_RATING;
       out.refPct = pct;
       out.shownRef = shown;
     }
   }
   return out;
 }

 function lb(perFt, feet) { return V.f(Math.round(perFt * feet * ROOF_WIDTH / 50) * 50); }

 function notYet(head, text) {
   V.done('', head);
   return '<div class="vz-two"><div>' + V.top('On your roof', 'Not yet', '', true) + V.say('', head, text) + '</div>' + V.snow(0) + '</div>';
 }

 function update() {
   var host = $('snow-result');
   if (!host) return;
   var val = function (id) { var el = $(id); return el ? el.value : ''; };
   var mode = val('mode') === 'water' ? 'water' : 'depth', water = mode === 'water';
   var r = compute({ mode: mode, depth: val('depth'), we: val('we'), rating: val('rating') });

   /* "2 ft 2 in" read as 2 inches and came out green. The box is inches only. */
   if (/f(oo|ee)?t|['\u2019\u2032]/i.test(val(water ? 'we' : 'depth'))) {
     host.innerHTML = notYet('Type it in inches', '2 feet is 24 inches.');
     if ($('snow-how')) $('snow-how').innerHTML = '';
     return;
   }

   if (!r.valid) {
     var raw = String(val(water ? 'we' : 'depth')).trim();
     host.innerHTML = raw === '' ? notYet(water ? 'Enter the water equivalent' : 'Enter how deep the snow is', 'The weight appears here as you type.')
       : !water && r.qty > MAX_DEPTH ? notYet('Check the depth', 'Enter ' + MAX_DEPTH + ' inches or less.')
       : notYet((water ? 'Water equivalent' : 'Snow depth') + ' has to be a number of inches above zero');
     if ($('snow-how')) $('snow-how').innerHTML = '';
     return;
   }

   var rated = String(val('rating')).trim();
   if (!oneNumber(val(water ? 'we' : 'depth'))) { host.innerHTML = notYet('Type one number', 'For a range, use the higher one.'); if ($('snow-how')) $('snow-how').innerHTML = ''; return; }
   /* Typos ("2 fr") and other units ("1 yd") were read as inches. Number, then inches or nothing. */
   if (!/^[\d.,\s]+(in\.?|inch|inches|"|\u201d)?$/i.test(String(val(water ? 'we' : 'depth')).trim())) { host.innerHTML = notYet('Type a number of inches', 'Like 14, with no other words.'); if ($('snow-how')) $('snow-how').innerHTML = ''; return; }
   if (rated !== '' && (r.rating === null || !oneNumber(rated) || r.rating > MAX_RATING)) {
     host.innerHTML = notYet('Check the roof rating', 'Type one number in pounds per square foot, like 30, or leave it blank.');
     if ($('snow-how')) $('snow-how').innerHTML = '';
     return;
   }

   var feet = V.clamp(num(val('len')) || 28, 5, 60);
   var worst = r.wetLoad !== null ? r.wetLoad : r.load, cls, head, text;
   if (r.rating !== null) {
     // The worse of the two readings decides: Keystone's figure, or the same depth old or soaked.
     var most = Math.max(r.shown, r.wetShown || 0);
     cls = most > AT_MAX ? 'bad' : most > UNDER_MAX ? 'warn' : 'ok';
     head = cls === 'bad' ? 'Clear the snow' : cls === 'warn' ? 'Clear it soon' : 'Inside your roof\'s rating';
     text = 'That is ' + r.shown + ' percent of the ' + V.f(r.rating, 1) + ' lb/ft&sup2; you entered.' +
       (r.wetShown !== null ? ' If the snow is old or wet, it is ' + r.wetShown + ' percent.' : '') + (cls === 'ok' ? ' Watch it if more snow is coming.' : '');
   } else {
     // No rating: never a green answer (Dec 26, 2026). No published figure says what an unrated roof can hold,
     // so a small load is reported plainly, with no color that reads as safe.
     cls = worst > REF_RATING ? 'bad' : (water ? r.load >= JAYCO_LOAD : r.qty >= JAYCO_IN) ? 'warn' : '';
     head = cls === 'bad' ? 'Clear the snow' : cls === 'warn' ? 'Clear it soon' : 'We can\'t tell if your roof can hold this';
     text = (cls ? '' : 'It is under what Jayco and Keystone call too much on their own RVs. ') + 'Yours may be built for less, so with no rating in your manual, clear snow early.';
   }
   if (cls !== 'ok') text += ' <a href="/tools/snow-load#clear">How to clear it safely</a>.';

   var limits = r.rating !== null ? [[r.rating, 'Your roof ' + V.f(r.rating, 1)]] : [[REF_RATING, 'Keystone ' + REF_RATING]];
   var last = limits[limits.length - 1][0], mx = Math.max(worst, last) * 1.4;
   var bar = function (name, v) {
     var k = v > last ? 'bad' : v > limits[0][0] || (r.rating !== null && v > last * UNDER_MAX / 100) ? 'warn' : '';
     return '<div class="r ' + k + '"><span>' + name + '<small>' + V.f(v, 1) + ' lb/ft&sup2;</small></span><div class="t"><i style="width:' + (v / mx * 100).toFixed(1) + '%"></i></div></div>';
   };
   host.innerHTML = '<div' + (water ? '' : ' class="vz-two"') + '><div>' + V.top('Your roof is holding about', lb(r.load, feet), 'lb') +
     '<p class="sz-say">' + (r.wetLoad !== null ? 'Up to <strong>' + lb(r.wetLoad, feet) + ' lb</strong> if the snow is old or wet. ' : '') + 'That is the whole roof, ' + V.f(feet, 1) + ' feet long and about ' + ROOF_WIDTH + ' wide.</p>' +
     V.say(cls, head, text) + '</div>' + (water ? '' : V.snow(r.qty)) + '</div>' +
     '<p class="vz-cap">' + V.f(r.qty, 1) + ' ' + (water ? r.unit : (r.qty === 1 ? 'inch' : 'inches') + ' of snow, by the kind of snow') + '</p>' +
     '<div class="vz-hbar"><div class="lims">' + limits.map(function (l) { return '<u style="left:' + (l[0] / mx * 100).toFixed(1) + '%"><span>' + l[1] + '</span></u>'; }).join('') + '</div>' +
     (water ? bar('Your snow', r.load) : bar('Dry, fluffy', r.qty * PER_IN_DRY) + bar('Keystone\'s figure', r.load) + bar('Old or wet, heavy', r.wetLoad)) + '</div>' +
     '<p class="note-sm">' + (r.rating !== null ? 'Dashed line: the rating you typed.'
       : 'Dashed line: the ' + REF_RATING + ' pounds per square foot Keystone publishes for its own roofs. Jayco calls ' + JAYCO_IN + ' inches of snow or more excessive' + (water ? ', which is about ' + JAYCO_LOAD + ' pounds per square foot at Keystone\'s figure for snow' : '') + '.') + '</p>';

   if ($('snow-how')) $('snow-how').innerHTML = '<p class="note-sm">' + (water
     ? V.f(r.qty, 2) + ' ' + r.unit + ' x ' + PER_IN_WE + ', the Weather Service\'s pounds per square foot for each inch of water, = ' + V.f(r.load, 1) + ' lb/ft&sup2;.'
     : 'Keystone\'s figure: ' + V.f(r.qty, 2) + ' ' + r.unit + ' x ' + PER_IN_DEPTH + ' = ' + V.f(r.load, 1) + ' lb/ft&sup2;. Keystone rates its towable roofs at 30 pounds per square foot and calls that about two feet of snow, which is 1.25 for each inch. Fresh snow runs 3 to 21 pounds a square foot for each foot (FEMA). Snow that has sat all winter can weigh 25 or more, worked out from USDA\'s water content of 40 percent or more, so the heavy bar uses 25.') + '</p>' +
     '<p class="note-sm">Total: ' + V.f(r.load, 1) + ' x ' + V.f(feet, 1) + ' feet x ' + ROOF_WIDTH + ' feet, rounded to the nearest 50 pounds.</p>' +
     '<p class="note-sm">Every figure is for a flat roof. A sloped one carries slightly less, so the flat number is the safe direction. This is a rough estimate, not a structural check.</p>';
   V.done(cls, head, lb(r.load, feet) + ' lb');
   V.track('snow-load');
 }

 function init() {
   ['depth', 'we', 'rating', 'len'].forEach(function (id) {
     var el = $(id);
     if (el) el.addEventListener('input', update);
   });
   // Depth or water equivalent: one box at a time, so a stale number in the other never counts.
   var mode = $('mode');
   if (mode) mode.addEventListener('change', function () {
     $('depth-field').hidden = mode.value === 'water';
     $('we-field').hidden = mode.value !== 'water';
     update();
   });

   window.RVSnowLoad = {
     PER_IN_DEPTH: PER_IN_DEPTH, PER_IN_WE: PER_IN_WE, REF_RATING: REF_RATING,
     UNDER_MAX: UNDER_MAX, AT_MAX: AT_MAX,
     num: num, compute: compute, PER_IN_WET: PER_IN_WET, MAX_DEPTH: MAX_DEPTH
   };
   // Back-compat alias: anything still reading window.RVSnow keeps working.
   window.RVSnow = window.RVSnowLoad;

   update();
 }

 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
 else init();
})();
