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
   24 is 1.25 pounds per square foot for every inch of settled snow.
   It is ONE maker's figure for ONE class of roof, it describes snow
   that has settled rather than fresh powder, and the page says both.

   THE TWO FIGURES, EACH FROM ITS OWN SOURCE:
     1.25 lb/sq ft per inch of snow   Keystone's 30 lb/sq ft at about two feet
     5.2  lb/sq ft per inch of water  the Weather Service's 62.4 lb/cu ft
   And the pitched-roof correction, from the same Weather Service note:
   the flat load multiplied by the cosine of the pitch (the page keeps
   the flat figure, which errs toward safety; the prose explains it).

   ONE SOURCE OF TRUTH. compute() is pure (no DOM) and returns every
   number the page shows. The two live echo lines and the answer panel
   are both built from that one result, so the line under a control and
   the answer row can never disagree.
   ============================================================ */
(function () {
 'use strict';

 var PER_IN_DEPTH = 1.25;   // Keystone's 30 lb/sq ft stated as about two feet of snow: 30 / 24
 var PER_IN_WE = 5.2;       // the Weather Service's 62.4 lb/cu ft divided by 12
 var REF_LOW = 20;          // Boxabl's stated roof figure, the lower of the two published ones
 var REF_RATING = 30;       // Keystone's stated roof figure, used for scale when no rating is entered
 /* Dec 18, 2026: FEMA P-957 (Snow Load Safety Guide, 2013): one foot of fresh snow weighs from
    3 lb/ft2 when light and dry to 21 lb/ft2 when wet and heavy. 21 / 12 = 1.75 per inch, the top of
    the range the depth result now shows next to Keystone's settled figure. */
 var PER_IN_WET = 21 / 12;
 var JAYCO_IN = 8;          // Jayco's towable manual: 8 inches or more of snow is excessive, a depth and not a weight
 var MAX_DEPTH = 120;       // inches: an entry check, a deeper figure is a typo
 var UNDER_MAX = 90;        // percent: at or under this, the load is safely inside the rating
 var AT_MAX = 100;          // percent: at or under this, it is at the edge of it

 function $(id) { return document.getElementById(id); }
 function num(v) {
   if (v === null || v === undefined) return null;
   var s = String(v).replace(/[^0-9.\-]/g, '');
   if (s === '' || s === '-' || s === '.') return null;
   var n = parseFloat(s);
   return isNaN(n) ? null : n;
 }
 function fmt(n, dp) {
   var d = (dp === undefined) ? 1 : dp;
   return Number(n).toFixed(d);
 }
 function esc(s) {
   return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
     .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
 }

 /* THE ONE PURE FUNCTION. Reads the four raw values (as the DOM would give them, strings and
    all), names its basis, works out the load, and (when a rating is present) the comparison.
    Never touches the DOM, so the headless test can call it directly and the echoes and the
    answer row share it. */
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

 /* THE LIVE ECHO UNDER THE SNOW CONTROL, from the same result the answer panel reads. Empty
    (and CSS-hidden) until there is enough input to compute, so it never shows a line about
    nothing. */
 function echoSnow(r) {
   if (!r || !r.valid) return '';
   return fmt(r.qty, 1) + ' ' + r.unit + ' works out to about ' + fmt(r.load) + ' lb/ft\u00b2 on the roof.';
 }

 /* THE LIVE ECHO UNDER THE RATING CONTROL. With no rating it prints the comparison for scale,
    in Keystone's own terms, so the reader still gets a number to judge against. Silent while
    there is no load to compare. */
 function echoRating(r) {
   if (!r || !r.valid) return '';
   if (r.rating !== null) {
     var word = r.verdict === 'UNDER THE RATING' ? 'inside it'
       : (r.verdict === 'AT THE RATING' ? 'at the edge of it' : 'over it');
     return 'That load is ' + r.shown + ' percent of your ' + fmt(r.rating) + ' lb/ft\u00b2 rating, ' + word + '.';
   }
   return 'No rating entered. For scale, that load is ' + r.shownRef + ' percent of the 30 lb/ft\u00b2 ' +
     'Keystone states for about two feet of snow.';
 }

 function update() {
   var host = $('snow-result');
   var snowLive = $('snow-live');
   var ratingLive = $('rating-live');

   var modeEl = $('mode');
   var mode = (modeEl && modeEl.value === 'water') ? 'water' : 'depth';
   var depthEl = $('depth'), weEl = $('we'), ratingEl = $('rating');

   var r = compute({
     mode: mode,
     depth: depthEl ? depthEl.value : '',
     we: weEl ? weEl.value : '',
     rating: ratingEl ? ratingEl.value : ''
   });

   // The echoes, printed with textContent so no markup can leak. Set first, always, so a mode
   // switch clears a stale sentence.
   if (snowLive) snowLive.textContent = echoSnow(r);
   if (ratingLive) ratingLive.textContent = echoRating(r);

   if (!host) return;

   if (!r.valid) {
     var qtyEl = mode === 'water' ? weEl : depthEl;
     if (qtyEl && String(qtyEl.value || '').trim() !== '') {
       var tooDeep = mode === 'depth' && r.qty !== null && r.qty > MAX_DEPTH;
       host.innerHTML = '<div class="w-idle">' + (tooDeep
         ? 'Check the depth. Enter ' + MAX_DEPTH + ' inches or less.'
         : (mode === 'water' ? 'Water equivalent' : 'Snow depth') + ' has to be a number of inches above zero.') + '</div>';
       return;
     }
     host.innerHTML = '<div class="w-idle">Enter how deep the snow is on the roof and the load appears here.<br>' +
       '<span>Everything recomputes as you type. No button.</span></div>';
     return;
   }

   var rows = '';

   // The headline: the load, then the verdict against a rating if one was given.
   if (r.rating !== null) {
     var note = r.cls === 'ok'
       ? 'That is ' + r.shown + ' percent of the ' + fmt(r.rating) + ' lb/ft\u00b2 you entered. Watch it if more snow is forecast.'
       : r.cls === 'warn'
         ? 'That is ' + r.shown + ' percent of the rating you entered, at the edge of it rather than safely inside it.'
         : 'That is ' + r.shown + ' percent of the ' + fmt(r.rating) + ' lb/ft\u00b2 you entered. Clear the snow.';
     rows += '<div class="w-overall ' + r.cls + '"><span>What is on your roof</span><b>' + esc(r.verdict) + '</b>' +
       '<small>' + esc(note) + '</small></div>';
   } else {
     // No rating: plain advice against the only two roof figures makers publish, never called the reader's own.
     var worst = r.wetLoad !== null ? r.wetLoad : r.load;
     var step = worst > REF_RATING ? ['bad', 'Clear the snow'] : (worst > REF_LOW || (r.mode === 'depth' && r.qty >= JAYCO_IN) ? ['warn', 'Clear it soon'] : ['ok', 'Lighter load so far']);
     rows += '<div class="w-overall ' + step[0] + '"><span>What to do</span><b>' + step[1] + '</b><small>' +
       (r.wetLoad !== null ? 'This could weigh up to ' + fmt(worst) + ' lb/ft\u00b2 if the snow is wet. ' : '') +
       'Two makers publish a roof figure: ' + REF_RATING + ' lb/ft\u00b2 from Keystone and ' + REF_LOW + ' from Boxabl. ' +
       'Jayco calls ' + JAYCO_IN + ' inches of snow or more excessive. ' +
       'Yours may be built for less, so with no rating in your manual, clear snow early. ' +
       '<a href="/tools/snow-load#clear">How to clear it safely</a>.</small></div>';
   }

   rows += '<div class="w-total"><span>Load carried</span><b>' + fmt(r.load) + ' lb/ft&#178;</b>' +
     '<small>' + esc(fmt(r.qty, 1) + ' ' + r.unit) + ', for a flat roof. A sloped one carries slightly less.</small></div>';

   // Dec 18, 2026: the wet-snow end of the range, in depth mode, so one settled figure never
   // reads as the whole answer. Marked warn when wet snow would put the roof at or over the rating.
   if (r.wetLoad !== null) {
     var wetCls = (r.wetShown !== null && r.wetShown > UNDER_MAX) ? 'warn' : 'ok';
     var wetTxt = 'If the snow is wet and heavy, or rain fell on it, the same depth can weigh about ' + fmt(r.wetLoad) +
       ' lb/ft\u00b2, the top of FEMA\'s range for fresh snow.' +
       (r.wetShown !== null ? ' That is ' + r.wetShown + ' percent of your rating' +
         (r.wetShown > AT_MAX ? ': over it, so clear the roof.' : (r.wetShown > UNDER_MAX ? ': at the edge of it.' : '.')) : '');
     rows += '<div class="v-row ' + wetCls + '"><div class="v-dot"></div><div class="v-txt"><b>If it is wet snow</b>' +
       '<span>' + esc(wetTxt) + '</span></div>' +
       '<div class="v-val">' + fmt(r.wetLoad) + ' lb/ft&#178;</div></div>';
   }

   // The reader's own rating, when there is one.
   if (r.rating !== null) {
     rows += '<div class="v-row ' + r.cls + '"><div class="v-dot"></div><div class="v-txt"><b>Against your rating</b>' +
       '<span>' + fmt(r.rating) + ' lb/ft&#178; from your maker.</span></div>' +
       '<div class="v-val">' + r.shown + '%</div></div>';
   }

   // The basis line: where the load came from, in the reader's terms.
   var basisNote = (r.mode === 'water')
     ? 'Measured water equivalent, at the Weather Service figure of 5.2 pounds per square foot for each inch of water.'
     : 'Depth bridged to weight by Keystone, which rates its towable roofs at 30 pounds per square foot and states that as about two feet of snow. 30 over 24 is 1.25 pounds per square foot for every inch.';
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>What you entered</b>' +
     '<span>' + esc(basisNote) + '</span></div>' +
     '<div class="v-val">' + esc(fmt(r.qty, 2) + ' ' + (r.mode === 'water' ? 'in of water' : 'in of snow')) + '</div></div>';

   // ONE derived line, everything else folded away.
   rows += '<details class="w-how"><summary>How this is figured</summary>' +
     '<p class="note-sm">Basis: ' + (r.mode === 'water'
       ? 'the water equivalent you gave, times the Weather Service figure of ' + fmt(PER_IN_WE) + ' lb/ft&#178; per inch of water.'
       : 'the snow depth you gave, times Keystone\'s ' + fmt(PER_IN_DEPTH) + ' lb/ft&#178; per inch of settled snow (30 lb/ft&#178; stated as about two feet).') + '</p>' +
     '<p class="note-sm">Load: ' + fmt(r.qty, 2) + ' ' + (r.mode === 'water' ? 'inch of water' : 'inch of snow') +
       ' x ' + fmt(r.perIn) + ' = ' + fmt(r.load) + ' lb/ft&#178;.</p>' +
     (r.rating !== null
       ? '<p class="note-sm">Against your rating: ' + fmt(r.load) + ' / ' + fmt(r.rating) + ' = ' + r.shown +
         ' percent, which is ' + esc(r.verdict) + ' (under ' + UNDER_MAX + ' percent is inside it).</p>'
       : '<p class="note-sm">No rating was entered. For scale, ' + fmt(r.load) + ' / ' + REF_RATING + ' = ' +
         r.shownRef + ' percent of Keystone\'s stated 30 lb/ft&#178;.</p>') +
     '<p class="note-sm">Every figure is for a flat roof. A sloped roof carries less, by the cosine of the pitch, ' +
       'so the flat number is the safe direction.</p>' +
     '</details>';

   rows += '<div class="w-disclaimer">A rough estimate in the Weather Service\'s own words. The depth figure assumes settled snow: fresh powder weighs less and wet snow weighs more, so treat this as the middle of the range rather than the top of it.</div>';

   host.innerHTML = rows;

   if (window.RV && window.RV.track) {
     window.RV.track('tool_result', { tool: 'snow-load', page: location.pathname });
   }
 }

 /* The segmented input-mode control: Snow depth / Water equivalent. Wire by our own ids and a
    hidden input the math reads, marking exactly one button. Mirrors the solar tool's idiom. */
 function applyMode(next) {
   var depthField = $('depth-field'), weField = $('we-field');
   var bd = $('mode-depth'), bw = $('mode-we'), hidden = $('mode');
   var isWater = (next === 'water');
   if (depthField) depthField.hidden = isWater;
   if (weField) weField.hidden = !isWater;
   if (hidden) hidden.value = isWater ? 'water' : 'depth';
   if (bd) { bd.className = 'seg-opt' + (isWater ? '' : ' is-on'); bd.setAttribute('aria-checked', String(!isWater)); }
   if (bw) { bw.className = 'seg-opt' + (isWater ? ' is-on' : ''); bw.setAttribute('aria-checked', String(isWater)); }
   update();
 }

 function init() {
   var ids = ['depth', 'we', 'rating'];
   ids.forEach(function (id) {
     var el = $(id);
     if (el) el.addEventListener('input', update);
   });
   var bd = $('mode-depth'), bw = $('mode-we');
   if (bd) bd.addEventListener('click', function () { applyMode('depth'); });
   if (bw) bw.addEventListener('click', function () { applyMode('water'); });

   window.RVSnowLoad = {
     PER_IN_DEPTH: PER_IN_DEPTH, PER_IN_WE: PER_IN_WE, REF_RATING: REF_RATING,
     UNDER_MAX: UNDER_MAX, AT_MAX: AT_MAX,
     num: num, compute: compute, PER_IN_WET: PER_IN_WET, MAX_DEPTH: MAX_DEPTH, echoSnow: echoSnow, echoRating: echoRating
   };
   // Back-compat alias: anything still reading window.RVSnow keeps working.
   window.RVSnow = window.RVSnowLoad;

   update();
 }

 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
 else init();
})();
