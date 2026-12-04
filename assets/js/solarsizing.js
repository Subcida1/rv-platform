/* ============================================================
 OriginRV . RV Solar Sizing Calculator
 ONE job: turn daily watt-hours and peak sun hours into the panel
 watts it takes to replace them, with NREL's derate applied and
 the maker-recommended margin shown alongside, then answer the two
 questions that follow a number: how many panels is that, and what
 does the controller carry.

 THE FORMULA, FROM THE MAKERS THEMSELVES:
   panel watts = daily Wh / peak sun hours
   Renogy: "Total Solar Wattage Needed = Daily Watt-Hours / Peak
   Sun Hours"; Battle Born: "Daily Energy (Watt-hours) / Peak Sun
   Hours = Solar Watts Needed".

 THE DERATE: NREL's PVWatts defaults to 0.77 (V1 technical
 reference), the share of nameplate power that survives real
 system losses. Applied here rather than nameplate fantasy.

 THE MARGIN: Battle Born recommends 20-30% extra capacity when
 space allows; the tool shows the raw and the +25% figure.

 THE BANK (added 2026-10-16): Renogy's bank sizing method, daily
 Wh / volts = daily Ah, then daily Ah / usable share = bank Ah,
 with 80% usable for lithium and 50% for lead-acid (Renogy and
 Battle Born both publish those). One day of autonomy is the
 baseline; Renogy suggests 2-3 days in sunny areas.

 AUTONOMY AND THE SHOPPING ROWS (2026-11-02): the autonomy figure
 was hard-coded at two days while the row above it said "Renogy
 suggests 2 to 3 days", so the page stated a range and then spent
 a fixed number. It is now a control with the range's own numbers
 in it. And a panel-wattage figure on its own is not shoppable:
 the page now adds the panel count at a common 200 W size (and at
 100 W), and the amps a controller has to pass at that wattage.
 The panel sizes are arithmetic on the reader's own answer, not a
 claim about what is for sale.

 THE PEAK SUN HOURS OVERRIDE (2026-11-02): the region presets are
 one figure for the year, and the sun is lower in winter, so the
 same daily use needs a larger array in December than in July.
 The page does not hold a credible winter table, so it does not
 invent one: a box takes the reader's own figure for the months
 they camp. A number the reader supplies is checkable; a seasonal
 table we guessed is not.
 ============================================================ */
(function () {
 'use strict';

 var DERATE = 0.77;   // NREL PVWatts default
 var MARGIN = 0.25;    // Battle Born: add 20-30%
 var PANEL_SIZES = [200, 100];   // the two sizes these rows count in
 /* Roof space: a common 200 W panel is about 11 sq ft, so 5.5 sq ft per 100 W.
    Used by the optional roof-fit check, not by the wattage math. */
 var SQFT_PER_100W = 5.5;
 var BANK = {
   lifepo4: { usable: 0.80, volts: 12.8, label: 'lithium' },
   lead:    { usable: 0.50, volts: 12.0, label: 'lead acid' }
 };
 /* THE APPLIANCE LIST (rebuilt 2026-12-04). Every cell is read, not typed: the watts come from the
    tables this page cites and the time in use is picked from a list, so no row ships with a guessed
    number and no cell is empty. The old rows were an appliance name, a pre-filled watts box, an empty
    hours box and the string "W x h", with no column header, and the stylesheet hid that one unit label
    below 640 px, so a phone showed two unlabelled boxes.

    WHERE THE WATTS COME FROM:
      LED lights 30 W, vent fan 30 W, furnace fan 50 W, water pump 80 W, phone or USB 25 W,
      laptop charger 65 W: Ask The RV Engineer's 12-volt appliance draw tables, the same source the
      hint used to quote in prose.
      Television 100 W: Cummins' common power requirements chart, the figure tools/shore-power-load.html
      already prints, so two tools of one site cannot disagree about the same appliance. A 12 V television
      is the exception, not the rule, so it is not a row; it goes in as the reader's own appliance.
      Microwave 1,200 W and coffee maker 1,200 W: Cummins, as cited on tools/shore-power-load.html.
      12 V compressor fridge: 24 W average, which is 60 W while the compressor runs at about 40 percent
      duty, the duty figure the old row asked the reader to work out by hand. This class (Dometic CFX,
      Norcold Polar) is the biggest 12 V load in a lot of boondocking setups.
      Propane or 3-way fridge: up to 18 W, controls and fans only, no compressor, because on propane the
      fridge draws almost nothing from the battery.
      The 3-way fridge's 12 V heating element (10 to 15 A) is a while-you-drive mode, so it is refused
      rather than offered: Ask The RV Engineer's own conclusion is that DC mode on a 3-way is not
      practical for most RVers.

    THE INVERTER LOSS: RV-class inverters run 85 to 94 percent efficient (Victron's MultiPlus 12/3000
    lists 93 percent maximum; Magnum's MSH-RV 3000 VA lists 36 W inverting at no load, 10 W searching),
    so 15 percent is applied to every 120 V row and printed as its own line. That is a leaning-safe
    round figure, not a published one, and the page says "about" for that reason. The inverter's own
    idle draw is a row the reader types, because no single sourced figure covers every inverter. */
 var INVERTER_LOSS = 0.15;
 var TIME_STEPS = [
   ['Not used', 0], ['15 minutes', 0.25], ['30 minutes', 0.5], ['1 hour', 1], ['2 hours', 2],
   ['3 hours', 3], ['4 hours', 4], ['6 hours', 6], ['8 hours', 8], ['12 hours', 12], ['All day', 24]
 ];
 var ALL_DAY_ONLY = [['Not used', 0], ['All day', 24]];   // fridge and inverter rows
 /* One object per list item: g = a full-width group subhead (note = a line under it), n = the row's
    name, w = typical running watts (null = the reader types them), wl = how the watts print when they
    are not a plain number, s = the small line under the name, h = a restricted time list, v120 = runs
    through the inverter so the loss applies, inverter = the inverter's own draw, own = the blank row. */
 var ROWS = [
   { g: '12 V, runs straight off the battery' },
   { n: 'LED lights (a few)', w: 30 },
   { n: 'Ceiling or vent fan', w: 30 },
   { n: 'Furnace fan', w: 50 },
   { n: 'Water pump', w: 80 },
   { n: 'Phone or USB charging', w: 25 },
   { g: 'Fridge (pick only the one you have)',
     note: 'A 3-way fridge on 12 V uses an enormous amount of power and is not practical for most RVers, so it is not offered here. Run it on propane.' },
   { n: '12 V compressor fridge', w: 24, wl: '24 W average', h: ALL_DAY_ONLY,
     s: '60 W while the compressor runs, which is about 40 percent of the day.' },
   { n: 'Propane or 3-way fridge', w: 18, wl: 'up to 18 W', h: ALL_DAY_ONLY,
     s: 'No compressor. 12 V is used only for the controls and fans.' },
   { g: '120 V, runs through the inverter' },
   { n: 'Television', w: 100, v120: true,
     s: 'Most RV televisions are 120 V. Cummins lists 43 to 600 W. A true 12 V set is the exception: add it under Your own appliance and leave the 120 V box unticked.' },
   { n: 'Laptop charger', w: 65, v120: true },
   { n: 'Microwave', w: 1200, v120: true },
   { n: 'Coffee maker', w: 1200, v120: true },
   { n: 'Inverter left switched on', w: null, inverter: true, h: ALL_DAY_ONLY,
     s: 'An inverter draws power even with nothing plugged in. Type its no-load or standby watts from its spec sheet.' },
   { n: 'Your own appliance', own: true }
 ];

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
 function esc(s) {
   return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
     .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

 function update() {
   var host = $('s-result');
   if (!host) return;
   var wh = num('s-wh');
   var regionEl = $('s-region');
   var regionPsh = regionEl ? parseFloat(regionEl.value) : 5.0;
   var ownPsh = num('s-psh');
   var psh = (ownPsh !== null && ownPsh > 0) ? ownPsh : regionPsh;
   var days = num('s-days');
   if (days === null || days < 1) days = 2;

   if (wh === null || wh <= 0) {
     host.innerHTML = '<div class="w-idle">Enter your daily watt-hours and the panel watts appear here.<br>' +
       '<span>Everything recomputes as you type. No button.</span></div>';
     return;
   }

   var raw = wh / psh;                 // the makers' formula
   var derated = raw / DERATE;        // nameplate watts that survive 0.77 losses
   var margined = derated * (1 + MARGIN);

   /* THE ANSWER, THEN EVERYTHING ELSE BEHIND ONE TAP.
      The reader came here to answer three questions: how many panels, how big a battery,
      what charge controller. Those three print big and plain. The derivation, the makers'
      sources, the winter note and the roof check all fold into one "How this is figured"
      line, so the page is useful at a glance and still honest if you open it. */

   var panels200 = Math.ceil(margined / PANEL_SIZES[0]);
   var boughtW = panels200 * PANEL_SIZES[0];
   var chemEl = $('s-chem');
   var chem = chemEl && BANK[chemEl.value] ? chemEl.value : 'lifepo4';
   var b = BANK[chem];
   var bankAh = (wh * days) / b.usable / b.volts;
   var bankAhR = Math.ceil(bankAh / 10) * 10;
   var ampsBought = Math.ceil(boughtW / b.volts);
   var ctrlA = 10;
   [10, 20, 30, 40, 50, 60, 80, 100].forEach(function (a) { if (a >= ampsBought && ctrlA === 10) { ctrlA = a; } });
   if (ctrlA < ampsBought) { ctrlA = Math.ceil(ampsBought / 10) * 10; }

   var rows = '';
   rows += '<div class="w-total"><span>You need about</span><b>' + Math.round(margined).toLocaleString('en-US') +
     ' W</b><small>of solar, sized for the darkest month you picked</small></div>';

   // The three answers. Labels lead, numbers are large, one short line each.
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Solar panels</b><span>Buy ' + panels200 + (panels200 === 1 ? ' panel' : ' panels') + ' of 200 W (' +
     boughtW.toLocaleString('en-US') + ' W total)</span></div>' +
     '<div class="v-val">' + panels200 + ' x 200 W</div></div>';
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Battery bank</b><span>' + Math.round(bankAhR).toLocaleString('en-US') + ' Ah of ' + b.label +
     ' (' + days + (days === 1 ? ' day' : ' days') + ' with no sun)</span></div>' +
     '<div class="v-val">' + Math.round(bankAhR).toLocaleString('en-US') + ' Ah</div></div>';
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Charge controller</b><span>MPPT, ' + ctrlA + ' A or bigger</span></div>' +
     '<div class="v-val">' + ctrlA + ' A</div></div>';

   // Roof check stays in view (it is an answer, not a derivation) but only when a roof was given.
   var roofBox = $('s-roof');
   var roof = roofBox ? num('s-roof') : null;
   if (roof !== null && roof > 0) {
     var f = fit(margined, roof);
     if (f.fits) {
       rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Roof fit</b>' +
         '<span>The array needs about ' + f.needSqft + ' sq ft and you have ' + fmt(roof, 0) +
         ' sq ft. It fits.</span></div><div class="v-val">Fits</div></div>';
     } else {
       var short = Math.round(margined) - f.fitsWatts;
       var cover = Math.min(100, Math.round((f.fitsWatts * DERATE * psh / wh) * 100));
       rows += '<div class="v-row warn"><div class="v-dot"></div><div class="v-txt"><b>Roof fit</b>' +
         '<span>The array needs about ' + f.needSqft + ' sq ft and you have ' + fmt(roof, 0) +
         ' sq ft, so only ' + f.fitsPanels + (f.fitsPanels === 1 ? ' panel fits' : ' panels fit') +
         ' (' + f.fitsWatts.toLocaleString('en-US') + ' W). That covers about ' + cover +
         ' percent of this day.</span></div>' +
         '<div class="v-val">' + short.toLocaleString('en-US') + ' W short</div></div>';
       rows += '<div class="v-row warn"><div class="v-dot"></div><div class="v-txt"><b>What to do about it</b>' +
         '<span>Charge while driving with a DC-DC charger, add a portable panel, plan on partial coverage ' +
         'on gray days, or shrink the biggest load. Cutting a load saves about three times its watts in panel.</span></div>' +
         '<div class="v-val"></div></div>';
     }
   }

   /* ONE derived line. Everything the rows used to say, in a sentence, folded away. */
   rows += '<details class="w-how"><summary>How this is figured</summary>' +
     '<p class="note-sm">' + fmt(wh, 0) + ' Wh a day divided by ' + fmt(psh, 1) + ' peak sun hours is ' +
     Math.round(raw) + ' W. That is the makers\' formula (Renogy, Battle Born).</p>' +
     '<p class="note-sm">Divide by the 0.77 derate from NREL PVWatts for wiring, heat, and dust: ' +
     Math.round(derated) + ' W. Add the 25 percent margin Battle Born recommends: ' +
     Math.round(margined) + ' W. That is the number above.</p>' +
     '<p class="note-sm">Battery: ' + fmt(wh, 0) + ' Wh a day x ' + days + (days === 1 ? ' day' : ' days') +
     ' / ' + Math.round(b.usable * 100) + '% usable at ' + fmt(b.volts, 1) +
     ' V = ' + Math.round(bankAhR).toLocaleString('en-US') + ' Ah. Controller: ' + boughtW.toLocaleString('en-US') +
     ' W of panel / ' + fmt(b.volts, 1) + ' V = ' + ampsBought + ' A, rounded up to ' + ctrlA + ' A.</p>' +
     (ownPsh !== null && ownPsh > 0 && ownPsh < 4
       ? '<p class="note-sm">You entered your own ' + fmt(ownPsh, 1) + ' peak sun hours; the sun is lower in winter, ' +
         'so this array is sized for the months you camp.</p>' : '') +
     '<p class="note-sm">The peak sun hours come from the region you picked. For your exact location, ' +
     'NREL\'s free PVWatts calculator gives the number for the months you travel.</p>' +
     '</details>';

   rows += '<div class="w-disclaimer">A starting point for shopping, not a guarantee. Panels flat on a roof, winter sun, shade, and a battery that is not empty when the sun comes up all move the real figure. The daily watt-hours from your own use, over a week, beat any table.</div>';

   host.innerHTML = rows;
   if (window.RV && window.RV.track) {
     window.RV.track('tool_result', { tool: 'solar-sizing', page: location.pathname });
   }
 }

 var w = $('s-wh');
 if (w) w.addEventListener('input', update);
 ['s-region', 's-chem', 's-days'].forEach(function (id) {
   var el = $(id);
   if (el) el.addEventListener('change', update);
 });
 var rs = $('s-roof');
 if (rs) rs.addEventListener('input', update);

 /* THE APPLIANCE LIST. The reader picks how long each appliance runs; the watts come from the tables
    this page cites. Every cell holds something readable, the units ride inside the values ("100 W",
    "4 hours", "120 Wh") so no stylesheet can hide them, and the total fills the daily watt-hours box
    that the answer reads. */
 var builder = $('s-builder');
 var editBox = $('s-editw');

 /* Hours and watts in, the day's watt-hours out. Pure arithmetic, so the test can check the list
    (including the inverter loss) without a DOM. */
 function listWh(entries) {
   var sum = 0, v120 = 0, v120any = false, inverterOn = false;
   for (var i = 0; i < entries.length; i++) {
     var e = entries[i];
     if (!(e.hours > 0) || !(e.watts > 0)) continue;
     var wh = e.watts * e.hours;
     sum += wh;
     if (e.v120) { v120 += wh; v120any = true; }
     if (e.inverter) inverterOn = true;
   }
   var loss = v120 * INVERTER_LOSS;
   return { sum: sum, v120: v120, loss: loss, total: sum + loss, v120any: v120any, inverterOn: inverterOn };
 }

 function timeSelect(r) {
   var opts = r.h || TIME_STEPS;
   var s = '<select class="ldg-s" aria-label="Time per day for ' + esc(r.n || 'your appliance') + '">';
   for (var k = 0; k < opts.length; k++) {
     s += '<option value="' + opts[k][1] + '">' + esc(opts[k][0]) + '</option>';
   }
   return s + '</select>';
 }

 function renderBuilder() {
   if (!builder) return;
   var editing = !!(editBox && editBox.checked);
   var h = '<div class="ldg-head"><span>Appliance</span><span>Watts</span><span>Time per day</span><span>Watt-hours</span></div>';
   for (var i = 0; i < ROWS.length; i++) {
     var r = ROWS[i];
     if (r.g) {
       h += '<div class="ldg-g">' + esc(r.g) + '</div>';
       if (r.note) h += '<p class="ldg-note">' + esc(r.note) + '</p>';
       continue;
     }
     var cell;
     /* r.w == null catches both the explicit null (the inverter row) and the own
        row, which carries no w at all: both need a box for the reader's number,
        never typical watts. Without the loose check the own row printed the
        string "undefined W" when the edit toggle was off. */
     if (r.w == null || editing) {
       cell = '<input class="ldg-w-in" type="text" inputmode="decimal" value="' + (r.w == null ? '' : r.w) +
         '" placeholder="watts" aria-label="Watts for ' + esc(r.n) + '"> <i class="ldg-u">W</i>';
     } else {
       cell = '<span class="ldg-w">' + esc(r.wl || (r.w + ' W')) + '</span>';
     }
     h += '<div class="ldg-row" data-i="' + i + '">' +
       '<span class="ldg-n">' + esc(r.n) +
       (r.own ? '<input class="ldg-name" type="text" placeholder="Name" aria-label="Name of your appliance">' : '') +
       (r.s ? '<small>' + esc(r.s) + '</small>' : '') + '</span>' +
       '<span class="ldg-wcell">' + cell + '</span>' + timeSelect(r) +
       '<span class="ldg-wh">0 Wh</span>' +
       (r.own ? '<label class="ldg-v"><input type="checkbox" class="ldg-120"> 120 V, through an inverter</label>' : '') +
       '</div>';
   }
   builder.innerHTML = h;
 }

 /* Read the rows back out of the DOM. Hours are the select's own value, watts are either the typical
    figure or the reader's own number when editing is on. */
 function readList() {
   var entries = [], rowsEls = builder.querySelectorAll('.ldg-row');
   for (var j = 0; j < rowsEls.length; j++) {
     var row = rowsEls[j];
     var r = ROWS[parseInt(row.getAttribute('data-i'), 10)] || {};
     var wIn = row.querySelector('.ldg-w-in');
     var watts = wIn ? parseFloat(String(wIn.value).replace(/[^0-9.]/g, '')) : r.w;
     var sel = row.querySelector('.ldg-s');
     var hours = sel ? parseFloat(sel.value) : 0;
     var box = row.querySelector('.ldg-120');
     entries.push({
       watts: watts,
       hours: hours,
       v120: !!r.v120 || !!(box && box.checked),
       inverter: !!r.inverter
     });
     var whCell = row.querySelector('.ldg-wh');
     if (whCell) {
       whCell.textContent = (!isNaN(watts) && watts > 0 && hours > 0 ? Math.round(watts * hours) : 0) + ' Wh';
     }
   }
   return entries;
 }

 function builderUpdate() {
   if (!builder) return;
   var t = listWh(readList());
   var tot = $('s-totals');
   if (tot) {
     var h = '<div class="ldg-line"><span>Appliances added up</span><b>' + Math.round(t.sum).toLocaleString('en-US') + ' Wh</b></div>';
     if (t.v120any) {
       h += '<div class="ldg-line"><span>Inverter loss on 120 V items, about ' + Math.round(INVERTER_LOSS * 100) +
         ' percent</span><b>' + Math.round(t.loss).toLocaleString('en-US') + ' Wh</b></div>';
     }
     h += '<div class="ldg-line ldg-day"><span>Your daily use</span><b>' + Math.round(t.total).toLocaleString('en-US') + ' Wh</b></div>';
     if (t.v120any && !t.inverterOn) {
       h += '<p class="note-sm">You are running 120 V items. If the inverter stays on, add its idle draw above, or switch it off when you are not using it.</p>';
     }
     tot.innerHTML = h;
   }
   var whEl = $('s-wh');
   if (whEl) whEl.value = t.total > 0 ? String(Math.round(t.total)) : '';
   update();
 }

 /* Two ways in, one at a time. Only the chosen mode feeds the answer, which is what stops the list and
    the typed box fighting over the same number. */
 function applyMode(next) {
   var listWrap = $('s-list-wrap'), typedWrap = $('s-typed-wrap');
   var bl = $('s-mode-list'), bt = $('s-mode-typed');
   if (listWrap) listWrap.hidden = (next !== 'list');
   if (typedWrap) typedWrap.hidden = (next !== 'typed');
   if (bl) { bl.className = 'mode-opt' + (next === 'list' ? ' is-on' : ''); bl.setAttribute('aria-checked', String(next === 'list')); }
   if (bt) { bt.className = 'mode-opt' + (next === 'typed' ? ' is-on' : ''); bt.setAttribute('aria-checked', String(next === 'typed')); }
   if (next === 'list') builderUpdate(); else update();
 }

 var modeList = $('s-mode-list'), modeTyped = $('s-mode-typed');
 if (modeList) modeList.addEventListener('click', function () { applyMode('list'); });
 if (modeTyped) modeTyped.addEventListener('click', function () { applyMode('typed'); });
 if (editBox) editBox.addEventListener('change', function () { renderBuilder(); builderUpdate(); });
 if (builder) {
   renderBuilder();
   builder.addEventListener('change', builderUpdate);
   builder.addEventListener('input', builderUpdate);
 }
 applyMode('list');
 update();

 /* Roof fit: how much roof the array needs, and how much of it fits. Panels that fit
   are counted as 200 W first, then one 100 W in the leftover space. This is a check
   on the answer above, not part of the wattage math. */
function fit(watts, roofSqft) {
  watts = Number(watts) || 0;
  var roof = Number(roofSqft) || 0;
  var needSqft = Math.round((watts / 100) * SQFT_PER_100W * 10) / 10;
  var bigSqft = (PANEL_SIZES[0] / 100) * SQFT_PER_100W;
  var n200 = Math.floor(roof / bigSqft);
  var left = roof - n200 * bigSqft;
  var n100 = left >= SQFT_PER_100W ? 1 : 0;
  return {
    needSqft: needSqft,
    fitsPanels: n200 + n100,
    fitsWatts: n200 * PANEL_SIZES[0] + n100 * PANEL_SIZES[1],
    fits: needSqft <= roof + 1e-9
  };
}

// test hooks
window.RVSolarSizing = {
   DERATE: DERATE,
   MARGIN: MARGIN,
   INVERTER_LOSS: INVERTER_LOSS,
   PANEL_SIZES: PANEL_SIZES,
   fit: fit,
   listWh: listWh,
   /* The list the page renders, in order, so the test can name a row instead of
      hard-coding its index: reordering ROWS must not silently re-point a check. */
   rows: function () { return ROWS.slice(); },
   rowIndex: function (name) {
     for (var i = 0; i < ROWS.length; i++) { if (ROWS[i].n === name) return i; }
     return -1;
   },
   compute: function (wh, psh, days) {
     var raw = wh / psh;
     var d = (days === undefined || days === null || days < 1) ? 2 : days;
     return { raw: raw, derated: raw / DERATE, margined: raw / DERATE * (1 + MARGIN), days: d };
   }
 };
})();
