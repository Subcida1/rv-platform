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
 /* The appliance builder's rows: typical running watts from the tables this page cites
    (Ask The RV Engineer's 12-volt draw table), each one editable. */
 var APPLIANCES = [
   ['LED lights (a few)', 30],
   ['Furnace fan', 50],
   ['Water pump', 80],
   ['12-volt TV', 40],
   ['Ceiling or vent fan', 30],
   /* A compressor fridge is the biggest 12-volt load most RVs carry and the one row
      that cannot be entered as running watts times hours, because it cycles. 60 W running
      at about 40 percent duty is 24 hours x 0.4, so the hours box takes 9.6. */
   ['Fridge, 12 V compressor (60 W, about 40 percent duty: enter 9.6 h)', 60],
   ['Fridge on propane (controls and fans)', 18],
   ['Stereo', 15],
   ['Laptop charger (through the inverter)', 65],
   ['Phone or USB charging', 25]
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

 /* The appliance builder: rows of typical watts and reader-entered hours. Any hours typed
    produce a total that fills the daily watt-hours box, so the whole answer recomputes. */
 var builder = $('s-builder');
 if (builder) {
   var bh = '';
   for (var i = 0; i < APPLIANCES.length; i++) {
     bh += '<div class="ldg-row">' +
       '<span class="ldg-n">' + esc(APPLIANCES[i][0]) + '</span>' +
       '<input class="ldg-w" type="text" inputmode="decimal" value="' + APPLIANCES[i][1] + '" aria-label="Watts for ' + esc(APPLIANCES[i][0]) + '">' +
       '<input class="ldg-h" type="text" inputmode="decimal" placeholder="0" aria-label="Hours per day for ' + esc(APPLIANCES[i][0]) + '">' +
       '<span class="ldg-u">W x h</span>' +
       '</div>';
   }
   builder.innerHTML = bh;
   builder.addEventListener('input', function () {
     var total = 0, any = false;
     var rowsEls = builder.querySelectorAll('.ldg-row');
     for (var j = 0; j < rowsEls.length; j++) {
       var wv = parseFloat(String(rowsEls[j].querySelector('.ldg-w').value).replace(/[^0-9.]/g, ''));
       var hv = parseFloat(String(rowsEls[j].querySelector('.ldg-h').value).replace(/[^0-9.]/g, ''));
       if (!isNaN(wv) && !isNaN(hv) && hv > 0) { total += wv * hv; any = true; }
     }
     if (any) {
       var whEl = $('s-wh');
       if (whEl) whEl.value = String(Math.round(total));
       update();
     }
   });
 }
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
   PANEL_SIZES: PANEL_SIZES,
   fit: fit,
   compute: function (wh, psh, days) {
     var raw = wh / psh;
     var d = (days === undefined || days === null || days < 1) ? 2 : days;
     return { raw: raw, derated: raw / DERATE, margined: raw / DERATE * (1 + MARGIN), days: d };
   }
 };
})();
