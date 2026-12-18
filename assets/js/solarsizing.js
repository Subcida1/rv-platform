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
   lead:    { usable: 0.50, volts: 12.0, label: 'lead-acid' },
   /* "Not sure" is not a chemistry: it sizes the bank as lithium (the smaller, modern default)
      and shows the lead-acid figure beside it so the reader can compare. */
   unsure:  { usable: 0.80, volts: 12.8, label: 'lithium' }
 };
 /* The controller is sized at the battery's LOWEST voltage, the worst case for its output current,
    which standard practice does at 12 V for every chemistry (Victron, Renogy). So the controller
    amps do NOT depend on the chemistry the reader picks: chemistry and days move the bank only. */
 var CTRL_VOLTS = 12.0;
 /* The standard MPPT sizes on the shelf. The answer is the smallest one that covers the current the
    array can push at CTRL_VOLTS; if the draw is past the top of the ladder, round up to the next ten. */
 var CTRL_LADDER = [10, 20, 30, 40, 50, 60, 80, 100];
 function ctrlFor(ampsBought) {
   for (var i = 0; i < CTRL_LADDER.length; i++) {
     if (CTRL_LADDER[i] >= ampsBought) return CTRL_LADDER[i];
   }
   return Math.ceil(ampsBought / 10) * 10;
 }
 var CHEM_HINT = {
   lifepo4: 'Lithium (LiFePO4) gives you about 80% of its rating to use each day. Some makers allow more. This is the safe side.',
   lead: 'Lead-acid, AGM and gel last longest if you use only about 50% of their rating. You can use more, but they wear out faster.',
   unsure: 'We show lithium until you choose. Lead-acid is usually cheaper to buy, but you need a bigger bank.'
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
 var INVERTER_HINT = 'Your inverter uses power just by being on. Enter its idle watts and the hours it stays on, or switch it off when nothing is plugged in.';
 var TIME_STEPS = [
   ['Not used', 0], ['15 minutes', 0.25], ['30 minutes', 0.5], ['1 hour', 1], ['2 hours', 2],
   ['3 hours', 3], ['4 hours', 4], ['6 hours', 6], ['8 hours', 8], ['12 hours', 12], ['All day', 24]
 ];
 var ALL_DAY_ONLY = [['Not used', 0], ['All day', 24]];   // fridge and inverter rows
 /* One object per list item: g = a full-width group subhead (exp = the explainer under it, hint = the
    line after that, note = a line further down), n = the row's name, w = typical running watts
    (null = the reader types them), wl = how the watts print when they are not a plain number, s = the
    small line under the name, h = a restricted time list, inverter = the inverter's own draw, own =
    the blank row, helper = a static line under the own row's name, and src on a switchable row = where
    that row's power comes from: 'inv' (it goes through the inverter, so the loss applies) or 'bat'
    (12 V, straight off the battery, no loss). */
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
   { g: 'Wall-outlet items (120 V), run through the inverter',
     exp: 'An inverter turns battery power into the 120 V power your outlets use, and wastes some as heat. We add 15 percent to each item here to cover that.',
     hint: 'If one of these runs on 12 V instead of a wall outlet, pick its time per day, then tick "Runs on 12 V" on that row. That drops the 15 percent inverter loss.' },
   { n: 'Television', w: 100, src: 'inv',
     s: 'Most RV televisions are 120 V. Cummins lists 43 to 600 W. A true 12 V set draws less than that, so add it under Your own appliance and tick "Runs on 12 V" there.' },
   { n: 'Laptop charger', w: 65, src: 'inv' },
   { n: 'Microwave', w: 1200, src: 'inv' },
   { n: 'Coffee maker', w: 1200, src: 'inv' },
   { n: 'Inverter left switched on', w: null, inverter: true, h: ALL_DAY_ONLY,
     s: 'An inverter draws power even with nothing plugged in. Type its no-load or standby watts from its spec sheet.' },
   { n: 'Your own appliance', own: true, src: 'inv',
     helper: 'We treat this as a wall-outlet (120 V) item and add 15 percent for the inverter. If it runs on 12 V, pick its time per day, then tick "Runs on 12 V" that appears below.' }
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

 /* The battery bank, from one function so the live line under the control and the answer row can
    never disagree. Wh x days / usable / volts = bank Ah, rounded up to the nearest 10. For the
    "Not sure" answer we also compute the lead-acid figure, so the reader sees the comparison.
    Pure: no DOM, so the test can exercise it directly. */
 function bankFor(wh, days, chem) {
   var key = BANK[chem] ? chem : 'unsure';
   var b = BANK[key];
   var ah = (wh * days) / b.usable / b.volts;
   ah = Math.ceil(ah / 10) * 10;
   var lithAh = (wh * days) / BANK.lifepo4.usable / BANK.lifepo4.volts;
   lithAh = Math.ceil(lithAh / 10) * 10;
   var leadAh = (wh * days) / BANK.lead.usable / BANK.lead.volts;
   leadAh = Math.ceil(leadAh / 10) * 10;
   return { ah: ah, lithAh: lithAh, leadAh: leadAh, label: b.label, usable: b.usable, volts: b.volts,
     compare: key === 'unsure' };
 }

 function update() {
   var host = $('s-result');
   if (!host) return;
   var wh = num('s-wh');
   var regionEl = $('s-region');
   var regionPsh = regionEl ? parseFloat(regionEl.value) : 5.0;
   var ownPsh = num('s-psh');
   /* a decimal comma or a slipped point must not shrink the array tenfold */
   if (ownPsh !== null && (ownPsh < 1 || ownPsh > 8)) ownPsh = null;
   var psh = ownPsh !== null ? ownPsh : regionPsh;
   var days = num('s-days');
   if (days === null || days < 1) days = 2;

   if (wh === null || wh <= 0) {
     host.innerHTML = '<div class="w-idle">Enter your daily watt-hours and the panel watts appear here.<br>' +
       '<span>Everything recomputes as you type. No button.</span></div>';
     var liveIdle = $('s-bank-live');
     if (liveIdle) liveIdle.innerHTML = '';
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
   var chem = chemEl && BANK[chemEl.value] ? chemEl.value : 'unsure';
   var bk = bankFor(wh, days, chem);
   var ampsBought = Math.ceil(boughtW / CTRL_VOLTS);
   var ctrlA = ctrlFor(ampsBought);

   var rows = '';
   rows += '<div class="w-total"><span>You need about</span><b>' + Math.round(margined).toLocaleString('en-US') +
     ' W</b><small>of solar, for ' + fmt(psh, 1) + ' peak sun hours a day</small></div>';

   // The three answers. Labels lead, numbers are large, one short line each.
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Solar panels</b><span>Buy ' + panels200 + (panels200 === 1 ? ' panel' : ' panels') + ' of 200 W (' +
     boughtW.toLocaleString('en-US') + ' W total)</span></div>' +
     '<div class="v-val">' + panels200 + ' x 200 W</div></div>';
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Battery bank</b><span>' + Math.round(bk.ah).toLocaleString('en-US') + ' Ah of ' + bk.label +
     ' (' + days + (days === 1 ? ' day' : ' days') + ' with no sun)' +
     (bk.compare && bk.leadAh > bk.ah ? '. Lead-acid would need about ' + Math.round(bk.leadAh).toLocaleString('en-US') + ' Ah for the same power' : '') +
     '</span></div>' +
     '<div class="v-val">' + Math.round(bk.ah).toLocaleString('en-US') + ' Ah</div></div>';
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Charge controller</b><span>MPPT, ' + ctrlA + ' A or bigger</span></div>' +
     '<div class="v-val">' + ctrlA + ' A</div></div>';

   // Dec 18, 2026: the install line the tools check found missing. No figures here on purpose:
   // fuse and cable sizes come from the controller and panel makers' own manuals.
   rows += '<div class="v-row warn"><div class="v-dot"></div><div class="v-txt">' +
     '<b>Before you wire it</b><span>Put a fuse or breaker between the panels and the controller, and another ' +
     'between the controller and the battery, sized from the controller maker\'s manual, along with the cable size. ' +
     'Cover the panels or disconnect them before you work on the wiring, because they make power whenever light hits them. ' +
     'Check your RV maker\'s manual before you stand on the roof, and never work on a wet or icy one.</span></div>' +
     '<div class="v-val">Safety</div></div>';

   // Roof check stays in view (it is an answer, not a derivation) but only when a roof was given.
   var roofBox = $('s-roof');
   var roof = roofBox ? num('s-roof') : null;
   if (roof !== null && roof > 0) {
     /* the roof has to hold the panels on the shopping line, not the unrounded watts */
     var f = fit(boughtW, roof);
     if (f.fits) {
       rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Roof fit</b>' +
         '<span>The array needs about ' + f.needSqft + ' sq ft and you have ' + fmt(roof, 0) +
         ' sq ft. It fits.</span></div><div class="v-val">Fits</div></div>';
     } else {
       var short = boughtW - f.fitsWatts;
       var cover = Math.min(100, Math.round((f.fitsWatts * DERATE * psh / wh) * 100));
       rows += '<div class="v-row warn"><div class="v-dot"></div><div class="v-txt"><b>Roof fit</b>' +
         '<span>The array needs about ' + f.needSqft + ' sq ft and you have ' + fmt(roof, 0) +
         ' sq ft, so there is room for ' + fitWords(f) +
         ' (' + f.fitsWatts.toLocaleString('en-US') + ' W). ' + (cover >= 100
           ? 'That still covers this day, with less spare for poor weather.'
           : 'That covers about ' + cover + ' percent of this day.') + '</span></div>' +
         '<div class="v-val">' + short.toLocaleString('en-US') + ' W short</div></div>';
       rows += '<div class="v-row warn"><div class="v-dot"></div><div class="v-txt"><b>What to do about it</b>' +
         '<span>Charge while driving with a DC-DC charger, add a portable panel, plan on partial coverage ' +
         'on gray days, or shrink the biggest load. Every watt-hour you cut is panel you do not have to fit.</span></div>' +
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
     ' / ' + Math.round(bk.usable * 100) + '% usable at ' + fmt(bk.volts, 1) +
     ' V = ' + Math.round(bk.ah).toLocaleString('en-US') + ' Ah. Controller: ' + boughtW.toLocaleString('en-US') +
     ' W of panel / ' + fmt(CTRL_VOLTS, 1) + ' V = ' + ampsBought + ' A, rounded up to ' + ctrlA + ' A.</p>' +
     (ownPsh !== null && ownPsh > 0
       ? '<p class="note-sm">This uses your own ' + fmt(ownPsh, 1) + ' peak sun hours, not the region figure.</p>'
       : '<p class="note-sm">The peak sun hours come from the region you picked. For your exact location, ' +
         'enter your own figure under Where you camp.</p>') +
     '</details>';

   rows += '<div class="w-disclaimer">A starting point for shopping, not a guarantee. Panels flat on a roof, winter sun, shade, and a battery that is not empty when the sun comes up all move the real figure. The daily watt-hours from your own use, over a week, beat any table.</div>';

   host.innerHTML = rows;
   /* The live line under the battery controls, from the same bankFor() the row uses, so the reader
      sees the effect where they act without scrolling to the answers. */
   var live = $('s-bank-live');
   if (live) {
     var dayWord = days + (days === 1 ? ' day' : ' days');
     if (bk.compare) {
       live.innerHTML = 'Your bank: about ' + Math.round(bk.ah).toLocaleString('en-US') +
         ' Ah, sized for lithium.' +
         (bk.leadAh > bk.ah
           ? ' Lead-acid would need about ' + Math.round(bk.leadAh).toLocaleString('en-US') + ' Ah.'
           : '');
     } else if (bk.label === 'lead-acid') {
       var ratio = bk.leadAh / bk.lithAh;
       live.innerHTML = 'Your bank: about ' + Math.round(bk.ah).toLocaleString('en-US') + ' Ah of lead-acid for ' +
         dayWord + ' without sun.' +
         (ratio >= 1.2 ? ' That is about ' + ratio.toFixed(1) + ' times the lithium size.' : '');
     } else {
       live.innerHTML = 'Your bank: about ' + Math.round(bk.ah).toLocaleString('en-US') + ' Ah of ' + bk.label +
         ' for ' + dayWord + ' without sun.';
     }
   }
   if (window.RV && window.RV.track) {
     window.RV.track('tool_result', { tool: 'solar-sizing', page: location.pathname });
   }
 }

 var w = $('s-wh');
 if (w) w.addEventListener('input', update);
 var regionSel = $('s-region');
 if (regionSel) regionSel.addEventListener('change', update);
 var pshBox = $('s-psh');
 if (pshBox) pshBox.addEventListener('input', update);
 /* The two battery segmented controls. Each group drives a hidden input (which the math reads) and
    marks the chosen button. The chemistry group also swaps the hint under it, so the reader gets the
    one-line explanation for what they picked without leaving the block. */
 function wireSeg(group, hiddenId, dataKey, onChange) {
   var host = group;
   var hidden = $(hiddenId);
   if (!host || !hidden) return;
   host.addEventListener('click', function (ev) {
     var btn = ev.target && ev.target.closest ? ev.target.closest('.seg-opt') : null;
     if (!btn || !host.contains(btn)) return;
     var opts = host.querySelectorAll('.seg-opt');
     for (var i = 0; i < opts.length; i++) {
       var on = opts[i] === btn;
       opts[i].className = 'seg-opt' + (on ? ' is-on' : '');
       opts[i].setAttribute('aria-checked', String(on));
     }
     hidden.value = btn.getAttribute(dataKey);
     if (onChange) onChange(hidden.value);
     update();
   });
 }
 var chemGroup = $('s-chem-seg');
 wireSeg(chemGroup, 's-chem', 'data-chem', function (val) {
   var hint = $('s-chem-hint');
   if (hint) hint.textContent = CHEM_HINT[val] || CHEM_HINT.unsure;
 });
 wireSeg($('s-days-seg'), 's-days', 'data-days');
 var rs = $('s-roof');
 if (rs) rs.addEventListener('input', update);

 /* THE APPLIANCE LIST. The reader picks how long each appliance runs; the watts come from the tables
    this page cites. Every cell holds something readable, the units ride inside the values ("100 W",
    "4 hours", "120 Wh") so no stylesheet can hide them, and the total fills the daily watt-hours box
    that the answer reads. */
 var builder = $('s-builder');
 var editBox = $('s-editw');

 /* ONE function decides every number the list shows, so the cell, the line under it and the totals can
    never disagree. The loss comes from the ROUNDED base on purpose: the reader multiplies watts x
    hours, sees that figure, adds the loss the row prints, and gets the cell exactly. */
 function calc(r) {
   var base = Math.round((Number(r.watts) || 0) * (Number(r.hours) || 0));
   var loss = (r.src === 'inv') ? Math.round(base * INVERTER_LOSS) : 0;
   return { base: base, loss: loss, total: base + loss };
 }

 /* Hours and watts in, the day's watt-hours out. Pure arithmetic, so the test can check the list
    (including the inverter loss) without a DOM. */
 function listWh(entries) {
   var sum = 0, loss = 0, n = 0, inverterOn = false;
   for (var i = 0; i < entries.length; i++) {
     var e = entries[i];
     if (!(e.hours > 0) || !(e.watts > 0)) continue;
     var c = calc(e);
     sum += c.base;
     loss += c.loss;
     if (c.loss > 0) n++;
     if (e.inverter) inverterOn = true;
   }
   return { sum: sum, loss: loss, total: sum + loss, n: n, inverterOn: inverterOn };
 }

 /* The sub-row's one sentence, from the row's own numbers. It never restates the rule: the explainer
    at the group head teaches the rule once, and this line only reports the result. */
 function subNote(c, src) {
   if (src === 'bat') return 'No inverter loss';
   if (c.loss > 0) return 'Includes ' + c.loss.toLocaleString('en-US') + ' Wh inverter loss';
   return 'Includes under 1 Wh inverter loss';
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
       if (r.exp) h += '<p class="ldg-note">' + esc(r.exp) + '</p>';
       if (r.hint) h += '<p class="ldg-note">' + esc(r.hint) + '</p>';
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
       (r.s ? '<small>' + esc(r.s) + '</small>' : '') +
       (r.helper ? '<small class="ldg-helper">' + esc(r.helper) + '</small>' : '') + '</span>' +
       '<span class="ldg-wcell">' + cell + '</span>' + timeSelect(r) +
       '<span class="ldg-wh">0 Wh</span>' +
       (r.src ? '<div class="ldg-sub"><div class="ldg-sub-in">' +
         '<span class="ldg-subnote"></span>' +
         '<label class="ldg-sw"><span class="ldg-vh">' + esc(r.n) + ': </span>' +
         '<input type="checkbox" class="ldg-subbox"> Runs on 12 V</label>' +
         '</div></div>' : '') +
       (r.inverter ? '<p class="ldg-hint" hidden></p>' : '') +
       '</div>';
   }
   builder.innerHTML = h;
 }

 /* One flash, on the number that changed, so the reader can see what their own tap did. The color
    lives in the stylesheet's keyframes, not here: a hex in a script is a color a rebrand misses. */
 function flash(el) {
   if (!el || !el.classList) return;
   if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
   el.classList.remove('ldg-flash');
   void el.offsetWidth;
   el.classList.add('ldg-flash');
 }

 function announce(msg) {
   var el = $('sr-status');
   if (el) el.textContent = msg;
 }

 /* Read the rows back out of the DOM. Hours are the select's own value, watts are either the typical
    figure or the reader's own number when editing is on, and the switch is the reader's own statement
    about where the row's power comes from. Every figure the list shows comes from calc() on the way
    through, so the cell, the line under it and the totals cannot disagree. */
 function readList() {
   var entries = [], rowsEls = builder.querySelectorAll('.ldg-row');
   for (var j = 0; j < rowsEls.length; j++) {
     var row = rowsEls[j];
     var idx = parseInt(row.getAttribute('data-i'), 10);
     var r = ROWS[idx] || {};
     var wIn = row.querySelector('.ldg-w-in');
     var watts = wIn ? parseFloat(String(wIn.value).replace(/[^0-9.]/g, '')) : r.w;
     var sel = row.querySelector('.ldg-s');
     var hours = sel ? parseFloat(sel.value) : 0;
     /* Unchecked, the switch's default, means the inverter. Only a row that carries src can be
        switched at all, so a 12 V row's answer cannot be changed by accident. */
     var box = row.querySelector('.ldg-subbox');
     var src = r.src ? ((box && box.checked) ? 'bat' : 'inv') : undefined;
     var c = calc({ watts: watts, hours: hours, src: src });
     entries.push({ i: idx, watts: watts, hours: hours, src: src, inverter: !!r.inverter });

     var whCell = row.querySelector('.ldg-wh');
     if (whCell) {
       var txt = c.base > 0 ? c.total.toLocaleString('en-US') + ' Wh' : '0 Wh';
       if (whCell.textContent !== txt) flash(whCell);
       whCell.textContent = txt;
       if (whCell.setAttribute) {
         whCell.setAttribute('aria-label', c.base > 0
           ? c.total + ' Wh a day' + (c.loss > 0 ? ', including ' + c.loss + ' Wh inverter loss' : '')
           : 'Nothing picked yet');
       }
     }

     /* The sub-row appears only once the row has a number. Below that there is no line to read and no
        tap that could produce a visible result, which is the defect this replaced. Its switch keeps
        whatever the reader set even while the sub-row is hidden. */
     var sub = row.querySelector('.ldg-sub');
     if (sub && sub.classList) {
       sub.classList.toggle('is-open', !!r.src && c.base > 0);
       var note = row.querySelector('.ldg-subnote');
       if (note) note.textContent = subNote(c, src);
     }
   }
   return entries;
 }

 var lastDayWh = null;   // so the flash fires on a CHANGE, never on the first render

 function builderUpdate() {
   if (!builder) return;
   var entries = readList();
   var t = listWh(entries);
   var tot = $('s-totals');
   if (tot) {
     var h = '<div class="ldg-line ldg-day"><span>Your daily use</span><b>' +
       Math.round(t.total).toLocaleString('en-US') + ' Wh</b></div>';
     /* The same sentence the rows carry, summed up. The reader has already met "Includes" beside a
        row's own number, so the totals line reads as that idea added up rather than new vocabulary.
        Hidden at zero: a "0 Wh" line is a line about nothing. */
     if (t.loss > 0) {
       h += '<p class="ldg-subnote ldg-incl">Includes ' + Math.round(t.loss).toLocaleString('en-US') +
         ' Wh inverter loss from ' + t.n + (t.n === 1 ? ' item' : ' items') + '</p>';
     }
     tot.innerHTML = h;
     var dayEl = tot.querySelector ? tot.querySelector('.ldg-day b') : null;
     if (dayEl && lastDayWh !== null && lastDayWh !== t.total) flash(dayEl);
     /* Sighted readers see the flash on the total; assistive tech hears the same change spoken,
        so the list is not a silent control for a screen-reader user. */
     if (lastDayWh !== null && lastDayWh !== t.total) {
       announce('Daily use ' + Math.round(t.total).toLocaleString('en-US') + ' watt-hours');
     }
     lastDayWh = t.total;
   }
   /* The inverter's own idle draw is the one thing the list cannot see, so the line that asks for it
      sits on that row and appears only when there is a loss for it to cover. */
   var hintEl = builder.querySelector ? builder.querySelector('.ldg-hint') : null;
   if (hintEl) {
     var want = t.loss > 0 && !t.inverterOn;
     hintEl.hidden = !want;
     hintEl.textContent = want ? INVERTER_HINT : '';
   }
   var whEl = $('s-wh');
   if (whEl) whEl.value = t.total > 0 ? String(Math.round(t.total)) : '';
   update();
   return { t: t, entries: entries };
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
/* Dec 18, 2026: name the mix, "3 panels of 200 W and 1 of 100 W", rather than "4 panels fit",
   which read as four of the 200 W panels on the shopping line. */
function fitWords(f) {
  if (!f.fitsPanels) return 'not even one 100 W panel';
  var parts = [];
  if (f.fits200) parts.push(f.fits200 + (f.fits200 === 1 ? ' panel' : ' panels') + ' of 200 W');
  if (f.fits100) parts.push((f.fits200 ? '1' : '1 panel') + ' of 100 W');
  return parts.join(' and ');
}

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
    fits200: n200,
    fits100: n100,
    fitsWatts: n200 * PANEL_SIZES[0] + n100 * PANEL_SIZES[1],
    fits: needSqft <= roof + 1e-9
  };
}

// test hooks
window.RVSolarSizing = {
   DERATE: DERATE,
   MARGIN: MARGIN,
   INVERTER_LOSS: INVERTER_LOSS,
   CTRL_VOLTS: CTRL_VOLTS,
   ctrlFor: ctrlFor,
   PANEL_SIZES: PANEL_SIZES,
   BANK: BANK,
   fit: fit,
   fitWords: fitWords,
   bankFor: bankFor,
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
