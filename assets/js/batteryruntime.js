/* ============================================================
 OriginRV . RV Battery Runtime Calculator
 ONE job: turn battery amp-hours and a load in watts into hours
 of runtime, applying the usable-capacity fraction the chemistry
 actually allows, and the bank shape the reader actually wired.

 THE FRACTIONS, EACH FROM A MAKER:
   lead-acid (flooded + AGM): 50% usable
     Battle Born: "~50% recommended for decent life" / Renogy:
     "the standard DoD is 50%"
   lithium (LiFePO4): 80% usable, the conservative default
     Battle Born: "80-100% usable" / Renogy: "DoD is 80%-100%"
     the conservative end of the 80-100 range they publish.

 THE VOLTAGE CONVENTION: a "12V" LiFePO4 battery is 12.8V
 nominal, so 100Ah = 1,280Wh (Dakota Lithium prints exactly
 this; Battle Born's spec table agrees). Lead-acid is 12.0V
 nominal. The result says which convention it used.

 THE SERIES TRAP, WHICH IS WHY THE WIRING CONTROL EXISTS
 (2026-11-02): the page already told the reader that batteries
 in series add volts and not amp-hours, and then gave them one
 box to type amp-hours into. A pair of 225Ah 6-volt golf-cart
 batteries in series is a 225Ah 12-volt bank, so a reader who
 follows the half of the habit that is easiest -- adding them
 up -- enters 450 and the tool doubles their runtime. Entering
 225 with "two 6-volt batteries in series" selected returns the
 true figure and says why, which is the version that gets read
 on the battery it is about.
 ============================================================ */
(function () {
 'use strict';

 var USABLE = { lifepo4: 0.80, agm: 0.50, flooded: 0.50, lead: 0.50 };
 var VOLTS = { lifepo4: 12.8, agm: 12.0, flooded: 12.0, lead: 12.0 };

 /* The segment values the reader picks. "unsure" is the default and sizes the answer for the
    common modern case (lithium), then prints what lead-acid would need instead, so a reader who
    does not know their chemistry still gets an answer and the trade-off at once. */
 var CHEM_HINT = {
   lifepo4: 'Lithium holds most of its amp-hours. We use 80 percent, the conservative end of the 80 to 100 percent the makers publish.',
   lead: 'Lead-acid: AGM and flooded both give up about half their amp-hours before the recommended recharge point. The label says which you have.',
   unsure: 'We show lithium until you choose. Lead-acid would need a bigger bank or run for less time, shown below.'
 };

 // Two 6-volt batteries in series make 12 volts whatever the plates are made of.
 var SERIES_PAIR_VOLTS = 12.0;
 // An inverter is not free: 120-volt gear loses roughly a tenth of the
 // watt-hours it draws on the way up. 0.88 is the figure this tool states.
 var INVERTER_EFF = 0.88;
 // The inverter's loss as a fraction, for the builder's per-row 120 V rows:
 // a 120 V row's watt-hours are divided by 0.88 so the loss is included.
 var INVERTER_DERATE = 1 / INVERTER_EFF;

 /* THE DAILY LOAD BUILDER. A runtime question is about gear that runs for HOURS, so this list is
    deliberately short: the loads that drain a bank overnight. Short high-power items (a microwave,
    a kettle) are left out on purpose -- their energy is small over a day, but their wattage is
    large, and adding them would inflate the worst-case simultaneous figure and scare a reader into
    a number that means nothing over hours. They matter for inverter size, not runtime, and the
    note under the list says so.

    Each row is FIXED voltage (inv:true = it runs through the inverter). That is what replaces the
    old single "this gear is 120-volt" checkbox when the builder drives the inputs: a mixed list
    (a 12 V fan and a 120 V television) cannot be described by one checkbox, and a per-row toggle
    is clutter. The reader cannot get it wrong because they never set it.

    Watts are typical running draws, editable, from the same sources the site cites: the 12 V
    figures from Ask The RV Engineer's appliance tables, the 120 V figures from Cummins. The fridge
    is an AVERAGE (it cycles), stated as such in the row copy. */
 var BUILDER_ROWS = [
   { id: 'fan',   n: 'Furnace fan',                    w: 50,  inv: false, s: 'The main overnight drain in cold weather. Runs while the furnace cycles.' },
   { id: 'fridge', n: 'Fridge (average)',              w: 24,  inv: false, s: 'A 12 V compressor fridge cycles, so this is its daily average, not its peak.' },
   { id: 'tv',    n: 'TV or entertainment',            w: 100, inv: true,  s: 'Most RV televisions run on 120 volts through the inverter.' },
   { id: 'lights', n: 'Lights, fans, and phone charging', w: 30, inv: false, s: 'Several small 12-volt loads, added as one row.' }
 ];

 /* Hours-per-day per row, as a number the reader types (blank or 0 = not used). Watts and hours in,
    the day's energy out. PURE: no DOM, so the test can exercise it directly, and the live line and
    the answer rows both read it, so they can never disagree.

    - dailyWh  = the honest quantity a list produces: watt-hours per day (120 V rows include the
                 inverter loss, so the figure is what the BANK gives up, not what the gear uses).
    - sumWatts = the plain sum of the listed watts, the worst case "if everything ran at once". It
                 is NOT a real runtime and the answer says so; it exists only to name the ceiling.
    Returns null when nothing is running, so the caller can fall back to the manual watts box. */
 function builderDay(rows, watts, hours) {
   var dailyWh = 0, sumWatts = 0, any = false;
   for (var i = 0; i < rows.length; i++) {
     var w = watts[rows[i].id];
     var h = hours[rows[i].id];
     if (!(h > 0) || !(w > 0)) continue;
     any = true;
     sumWatts += w;
     dailyWh += (w * h) * (rows[i].inv ? INVERTER_DERATE : 1);
   }
   if (!any) return null;
   return { dailyWh: dailyWh, sumWatts: sumWatts };
 }

 function $(id) { return document.getElementById(id); }
 function num(id) {
   var el = $(id);
   if (!el) return null;
   var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
   return isNaN(v) ? null : v;
 }
 function val(id, dflt) {
   var el = $(id);
   return el && String(el.value || '').length ? String(el.value) : dflt;
 }
 function fmt(n, dp) {
   var d = (dp === undefined) ? 1 : dp;
   // Dec 18, 2026: thousands separators, so 100,000 Ah reads "17,066.7 hours", not "17066.7".
   var t = Number(n).toFixed(d);
   var parts = t.split('.');
   parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
   return parts.join('.');
 }
 function esc(s) {
   return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
     .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
 }

 function bank(ah, chem, wiring, bankVolts) {
   var volts = VOLTS[chem] || 12.8;
   if (wiring === 'pair') volts = SERIES_PAIR_VOLTS;
   else if (wiring === 'series' && bankVolts && bankVolts > 0) volts = bankVolts;
   // Series wiring never adds amp-hours, so bankAh is the entered figure in
   // every shape. Only parallel adds Ah, and that is what "one 12 V battery
   // or several in parallel" already means at the input box.
   return { amps: ah, volts: volts, whTotal: ah * volts };
 }

 function compute(ah, watts, chem, hoursPerDay, wiring, bankVolts, inverter) {
   // "unsure" sizes for the common modern case (lithium); the comparison below shows lead-acid.
   var sizing = (chem === 'unsure' || !USABLE[chem]) ? 'lifepo4' : chem;
   var b = bank(ah, sizing, wiring || 'single', bankVolts);
   var usable = USABLE[sizing];
   var whUsable = b.whTotal * usable;
   var hours = whUsable / watts;
   var out = {
     whTotal: b.whTotal, whUsable: whUsable, hours: hours,
     volts: b.volts, bankAh: b.amps, amps: watts / b.volts,
     hoursInverter: hours * INVERTER_EFF
   };
   /* The lead-acid comparison, for the "Not sure" reader: the SAME battery (same amp-hours) if it
      were lead-acid instead, so the two runtimes are directly comparable. Lead-acid bank volts and
      usable share, from the same amp-hours. The guard that decides whether it may be PRINTED lives
      in the render, because two figures that round the same read as broken. */
   if (chem === 'unsure') {
     var leadWh = ah * (wiring === 'pair' || (wiring === 'series' && bankVolts > 0) ? b.volts : VOLTS.lead);   // same bank, lead-acid share
     out.hoursLead = (leadWh * USABLE.lead) / watts;
     out.hoursLeadInverter = out.hoursLead * INVERTER_EFF;
     out.compare = true;
   } else {
     out.compare = false;
   }
   if (hoursPerDay && hoursPerDay > 0) out.days = hours / hoursPerDay;
   return out;
 }

 /* The one place the "Not sure" comparison is decided, so the answer row and the live echo line
    can never disagree. Returns null when there is nothing honest to say: the reader picked a type
    (they chose, so do not argue), or the two figures round to the same number. */
 function comparison(r, shown, inverter) {
   if (!r.compare) return null;
   var lead = inverter ? r.hoursLeadInverter : r.hoursLead;
   // Silence guard: only speak when the two rounded runtimes actually differ.
   if (Math.abs(shown - lead) < 0.05) return null;
   var more = lead < shown;
   return {
     hours: fmt(lead, 1),
     text: fmt(lead, 1) + ' hours, ' + (more ? 'less than' : 'more than') + ' the ' + fmt(shown, 1) + ' hours above'
   };
 }

 /* Read the builder rows out of the DOM and run them through the pure builderDay(). Returns null
   when no row has hours set, which is the signal to use the manual watts box instead. */
function readBuilder() {
  var rows = BUILDER_ROWS.slice();      // the four fixed rows, plus any custom rows below
  var watts = {}, hours = {};
  function grab(id) {
    var wel = $('b-w-' + id), hel = $('b-h-' + id);
    watts[id] = wel ? parseFloat(String(wel.value).replace(/[^0-9.\-]/g, '')) : NaN;
    hours[id] = hel ? parseFloat(String(hel.value).replace(/[^0-9.\-]/g, '')) : NaN;
  }
  for (var i = 0; i < BUILDER_ROWS.length; i++) grab(BUILDER_ROWS[i].id);
  /* Custom rows: any row the reader added. Each carries its own id, a name (label only, no math), and
     a volts value (12 or 120) that decides whether the inverter loss applies. */
  var customs = document.querySelectorAll ? document.querySelectorAll('#b-builder [data-custom]') : [];
  for (var c = 0; c < customs.length; c++) {
    var row = customs[c];
    var cid = row.getAttribute('data-custom');
    // The voltage comes from the two-button connection choice: the ON button's data-v. Default
    // (wall outlet, 120 V) when nothing is marked, so a fresh row is conservative, not optimistic.
    var onBtn = row.querySelector ? row.querySelector('.ldg-plug-opt.is-on') : null;
    var volts = onBtn ? onBtn.getAttribute('data-v') : '120';
    rows.push({ id: cid, inv: volts === '120' });
    grab(cid);
  }
  return builderDay(rows, watts, hours);
}

/* Render the builder rows once, into the host the markup provides. The watts are editable inputs
   (a reader who knows their own figure can correct a row) and the hours are the only thing most
   readers touch. Every input calls update() so the answer and the live line follow along. */
function renderBuilder() {
  var host = $('b-builder');
  if (!host) return;
  /* Fixed rows bake their voltage in (only the TV is 120 V); a row the reader ADDS has to be asked,
     which is what the custom rows below handle. */
  var h = '<div class="ldg-head"><span>What you run</span><span>Watts</span><span>Hours a day</span></div>';
  for (var i = 0; i < BUILDER_ROWS.length; i++) {
    var r = BUILDER_ROWS[i];
    h += '<div class="ldg-row">' +
      '<span class="ldg-n">' + esc(r.n) + '<small class="ldg-helper">' + esc(r.s) + '</small></span>' +
      '<span class="ldg-w"><input class="ldg-w-in" id="b-w-' + r.id + '" type="text" inputmode="decimal" value="' + r.w + '" aria-label="Watts for ' + esc(r.n) + '"> <i class="ldg-u">W</i></span>' +
      '<span class="ldg-s"><input class="ldg-h-in" id="b-h-' + r.id + '" type="text" inputmode="decimal" placeholder="0" aria-label="Hours a day for ' + esc(r.n) + '"> <i class="ldg-u">h</i></span>' +
      '</div>';
  }
  h += '<div class="ldg-customs" id="b-customs"></div>';
  h += '<button class="btn btn-secondary btn-sm ldg-add" type="button" id="b-add-row">+ Add your own gear</button>';
  h += '<span class="ldg-add-note" id="b-add-note">Up to five of your own items.</span>';
  host.innerHTML = h;
  // Live running total under the list, from the same pure function the answer uses.
  var tot = $('b-builder-total');
  if (tot) tot.setAttribute('data-empty', '');
  wireRowInputs();
  var addBtn = $('b-add-row');
  if (addBtn) addBtn.addEventListener('click', function () {
    if (addCustomRow()) updateAddButtonState();
  });
  updateAddButtonState();
}

/* Reflect the cap on the add button: disable it and say why once five custom rows exist. */
function updateAddButtonState() {
  var btn = $('b-add-row'), note = $('b-add-note');
  var box = $('b-customs');
  var n = box && box.querySelectorAll ? box.querySelectorAll('[data-custom]').length : 0;
  if (btn) btn.disabled = n >= MAX_CUSTOM;
  if (note) note.textContent = n >= MAX_CUSTOM
    ? 'That is the most the list takes. Use the watts box for anything else.'
    : 'Up to five of your own items.';
}

/* Attach update() to every builder input (fixed rows plus any custom rows added so far). A custom
   row's name and voltage also call update(), since the voltage flips the inverter loss. */
function wireRowInputs() {
  var ids = [];
  for (var i = 0; i < BUILDER_ROWS.length; i++) ids.push(BUILDER_ROWS[i].id);
  var customs = document.querySelectorAll ? document.querySelectorAll('#b-builder [data-custom]') : [];
  for (var c = 0; c < customs.length; c++) ids.push(customs[c].getAttribute('data-custom'));
  for (var k = 0; k < ids.length; k++) {
    // Name, watts, hours fire update(). The connection toggle is handled by its own click handler
    // (it is buttons, not an input), so it is NOT wired here.
    ['b-w-', 'b-h-', 'b-n-'].forEach(function (p) {
      var el = $(p + ids[k]);
      if (el) el.addEventListener('input', update);
    });
  }
}

/* One custom row's HTML. The voltage is NOT a "12V/120V" dropdown (which assumes knowledge the
   reader lacks, per the design ruling): it is a two-button choice about how the gear CONNECTS, and
   only the wall-outlet choice carries the inverter loss. */
function customRowHtml(cid) {
  return '<div class="ldg-row ldg-row-custom" data-custom="' + cid + '">' +
    '<span class="ldg-cn">' +
      '<input class="ldg-n-in" id="b-n-' + cid + '" type="text" placeholder="e.g. CPAP" aria-label="Name of the item you added"> ' +
      '<span class="ldg-plug" role="radiogroup" aria-label="How the added item connects">' +
        '<button type="button" class="ldg-plug-opt is-on" data-v="120" id="b-v-' + cid + '" aria-checked="true" role="radio">Wall outlet (120 V)</button>' +
        '<button type="button" class="ldg-plug-opt" data-v="12" aria-checked="false" role="radio">12 V / USB</button>' +
      '</span>' +
      '<small class="ldg-helper">If it has a regular household plug, leave Wall outlet chosen.</small>' +
    '</span>' +
    '<label class="ldg-cell"><input class="ldg-cell-in" id="b-w-' + cid + '" type="text" inputmode="decimal" placeholder="watts" aria-label="Watts for the item you added"><i>W</i></label>' +
    '<label class="ldg-cell"><input class="ldg-cell-in" id="b-h-' + cid + '" type="text" inputmode="decimal" placeholder="0" aria-label="Hours a day for the item you added"><i>h</i></label>' +
    '<button type="button" class="ldg-x" id="b-x-' + cid + '" aria-label="Remove this row">&times;</button>' +
    '</div>';
}

/* Add one custom row and focus its name. Capped at MAX_CUSTOM so the list stays an estimator, not a
   spreadsheet. Returns false when the cap is reached. */
var customSeq = 0;
var MAX_CUSTOM = 5;
function addCustomRow() {
  var box = $('b-customs');
  if (!box) return false;
  var current = box.querySelectorAll('[data-custom]');
  if (current.length >= MAX_CUSTOM) return false;
  customSeq += 1;
  var cid = 'c' + customSeq;
  var wrap = document.createElement('div');
  wrap.innerHTML = customRowHtml(cid);
  var node = wrap.firstChild;
  box.appendChild(node);
  var xBtn = $('b-x-' + cid);
  if (xBtn) xBtn.addEventListener('click', function () { removeCustomRow(node); });
  var plug = node.querySelector('.ldg-plug');
  if (plug) plug.addEventListener('click', function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest('.ldg-plug-opt') : null;
    if (!btn || !plug.contains(btn)) return;
    var opts = plug.querySelectorAll('.ldg-plug-opt');
    for (var i = 0; i < opts.length; i++) {
      var on = opts[i] === btn;
      opts[i].className = 'ldg-plug-opt' + (on ? ' is-on' : '');
      opts[i].setAttribute('aria-checked', String(on));
    }
    update();
  });
  wireRowInputs();
  var nameEl = $('b-n-' + cid);
  if (nameEl && nameEl.focus) nameEl.focus();
  return true;
}

function removeCustomRow(node) {
  if (node && node.parentNode) node.parentNode.removeChild(node);
  updateAddButtonState();
  update();
}

/* The worst row in the list, if any single row reads above ~1500 W. Returns the watt figure or null.
   A row that high is a short-burst item or an amps-for-watts slip, not an hours-long load. */
var BIG_ROW_W = 1500;
function bigBuilderRow() {
  var entries = [];
  for (var i = 0; i < BUILDER_ROWS.length; i++) {
    var wel = $('b-w-' + BUILDER_ROWS[i].id);
    var w = wel ? parseFloat(String(wel.value).replace(/[^0-9.\-]/g, '')) : NaN;
    if (w > BIG_ROW_W) entries.push(w);
  }
  var customs = document.querySelectorAll ? document.querySelectorAll('#b-builder [data-custom]') : [];
  for (var c = 0; c < customs.length; c++) {
    var wel2 = $('b-w-' + customs[c].getAttribute('data-custom'));
    var w2 = wel2 ? parseFloat(String(wel2.value).replace(/[^0-9.\-]/g, '')) : NaN;
    if (w2 > BIG_ROW_W) entries.push(w2);
  }
  if (!entries.length) return null;
  return Math.round(Math.max.apply(null, entries));
}

function update() {
   var host = $('b-result');
   if (!host) return;
   var ah = num('b-ah');
   var chem = val('b-chem', 'unsure');
   var watts = num('b-watts');
   var hoursPerDay = num('b-hours');
   var wiring = val('b-wiring', 'single');
   var bankVolts = num('b-volts');
   // The bank-voltage box only matters for a series bank; show it where the reader acts.
   var voltsField = $('b-volts-field');
   if (voltsField) voltsField.hidden = (wiring !== 'series');
   var invEl = $('b-inverter');
   var inverter = !!(invEl && invEl.checked);
   // "unsure" sizes as lithium, so the lead-acid warnings below must read the RESOLVED chemistry.
   var sized = (chem === 'unsure' || !USABLE[chem]) ? 'lifepo4' : chem;

   /* THE BUILDER, IF IT IS IN USE. When any row has hours set, the list drives the work: it
      produces watt-hours per day, which is the honest quantity for a mixed schedule, and the
      answer's headline becomes DAYS. The manual watts and hours-per-day boxes are then ignored
      (and hidden), so the two can never argue. The list also owns the inverter question per row,
      so the old single checkbox is ignored while the builder is driving. */
   var bd = readBuilder();
   var usingBuilder = bd !== null;
   /* FEED, not replace (the design ruling). While the list is driving, the tool writes the derived
      numbers into the SAME boxes the reader would have typed, so there is one mental model and the
      existing math reads one source. The inverter checkbox is the only thing hidden: the builder
      applies the loss per row, so a single global flag would double-count. */
   var bdInv = $('b-inverter-field');
   if (bdInv) bdInv.hidden = usingBuilder;
   if (usingBuilder) {
     inverter = false;   // the builder applies the loss per row, not to all gear
     var wBox = $('b-watts'), hBox = $('b-hours');
     if (wBox) wBox.value = String(Math.round(bd.sumWatts));
     if (hBox) hBox.value = bd.dailyWh && bd.sumWatts ? Number(bd.dailyWh / bd.sumWatts).toFixed(1) : '';
   }
   var bdTag = $('b-watts-from');
   if (bdTag) bdTag.hidden = !usingBuilder;

   if (ah === null || ah <= 0 || (!usingBuilder && (watts === null || watts <= 0))) {
     var typed = function (id) { var el = $(id); return !!el && String(el.value || '').trim() !== ''; };
     var bad = '';
     if (typed('b-ah') && !(ah > 0)) bad = 'Amp-hours has to be a number above zero.';
     else if (!usingBuilder && typed('b-watts') && !(watts > 0)) bad = 'Watts has to be a number above zero.';
     host.innerHTML = bad ? '<div class="w-idle">' + bad + '</div>' : '<div class="w-idle">Enter the amp-hours on the battery label and the watts you draw, and the runtime appears here.<br>' +
       '<span>Everything recomputes as you type. No button.</span></div>';
     var liveIdle = $('b-bank-live');
     if (liveIdle) liveIdle.innerHTML = '';
     return;
   }

   /* The answer's inputs. In manual mode these are the reader's own watts and hours. In builder
      mode, `watts` is set to the worst case (everything at once, for the demoted row) and
      `hoursPerDay` to the day's average draw hours, so the same compute() runs either way. */
   if (usingBuilder) {
     watts = bd.sumWatts;
     hoursPerDay = bd.dailyWh / bd.sumWatts;   // effective hours the worst case runs to spend the day's energy
   }

   var r = compute(ah, watts, chem, hoursPerDay, wiring, bankVolts, inverter);
   var usable = USABLE[sized];
   var shown = inverter ? r.hoursInverter : r.hours;

   var rows = '';
   if (usingBuilder) {
     /* Builder headline: DAYS of the routine. The hours figure is demoted to a clearly labeled
       worst case so it is never read as the real runtime. */
     var days = r.whUsable / bd.dailyWh;
     var daysLabel = days < 1
       ? 'Not quite a full day of this routine'
       : 'At this routine, your bank lasts about ' + fmt(days, 1) + ' days';
     rows += '<div class="w-total"><span>At your routine</span><b>' + fmt(days, 1) + ' days</b>' +
       '<small>' + fmt(bd.dailyWh, 0) + ' watt-hours a day, out of ' + fmt(r.whUsable, 0) + ' usable' +
       '</small></div>';
     rows += '<div class="v-row ' + (days < 1 ? 'warn' : 'ok') + '"><div class="v-dot"></div><div class="v-txt"><b>Days of this schedule</b>' +
       '<span>' + esc(daysLabel) + '. ' + fmt(bd.dailyWh, 0) + ' watt-hours a day divided into ' + fmt(r.whUsable, 0) + ' usable watt-hours.</span></div>' +
       '<div class="v-val">' + fmt(days, 1) + ' days</div></div>';
     rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>If all of it ran at once</b>' +
       '<span>Every listed item running together draws ' + fmt(bd.sumWatts, 0) + ' W, which the bank carries for about ' + fmt(shown, 1) + ' hours. This is a ceiling, not your real runtime: your gear does not all run at the same moment.</span></div>' +
       '<div class="v-val">' + fmt(shown, 1) + ' h</div></div>';
   } else {
     rows += '<div class="w-total"><span>Runtime estimate</span><b>' + fmt(shown, 1) + ' hours</b>' +
       '<small>' + fmt(r.whUsable, 0) + ' usable watt-hours at ' + fmt(watts, 0) + ' W' +
       (inverter ? ', after inverter losses' : '') + '</small></div>';
   }

   // What the bank actually is, in the bank's own terms.
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Bank as wired</b>' +
     '<span>' + fmt(r.bankAh, 0) + ' Ah at ' + fmt(r.volts, 1) + ' V nominal is ' + fmt(r.whTotal, 0) + ' watt-hours total</span></div>' +
     '<div class="v-val">' + fmt(r.whTotal, 0) + ' Wh</div></div>';

   if (wiring === 'pair') {
     rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Series keeps the amp-hours</b>' +
       '<span>Two 6-volt batteries in series add volts, not amp-hours: ' + fmt(ah, 0) + ' Ah at 12 volts, not ' +
       fmt(ah * 2, 0) + '. The doubled figure is what the same pair gives in parallel, at 6 volts, which no 12-volt RV system runs on. Enter the amp-hours of ONE battery of the pair above.</span></div>' +
       '<div class="v-val">' + fmt(ah, 0) + ' Ah</div></div>';
   }
   if (wiring === 'series') {
     rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Series bank voltage</b>' +
       '<span>Batteries in series add volts and keep amp-hours, so this is ' + fmt(ah, 0) + ' Ah at ' +
       fmt(r.volts, 1) + ' volts. Enter the amp-hours of ONE battery and the voltage of the whole bank.</span></div>' +
       '<div class="v-val">' + fmt(r.volts, 0) + ' V</div></div>';
   }

   var chemNote = chem === 'lifepo4'
     ? 'Lithium at 80 percent usable, the conservative end of the 80-100 range the makers publish'
     : (chem === 'unsure'
       ? 'Not sure, so we show lithium at 80 percent usable. Pick a type above to size it for what you have.'
       : 'Lead-acid at 50 percent usable, the recommended recharge point for decent cycle life');
   rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Usable share</b>' +
     '<span>' + esc(chemNote) + '</span></div>' +
     '<div class="v-val">' + Math.round(usable * 100) + '%</div></div>';

   /* The "Not sure" comparison. Printed only when the two runtimes actually differ once rounded:
      a tiny input rounds both to the same figure, and a comparison line that says "the same" reads
      as broken. The same guard covers the live echo line below, since both render this number. */
   var cmp = comparison(r, shown, inverter);
   if (cmp) {
     rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>If it is lead-acid instead</b>' +
       '<span>Same load on a lead-acid bank with the same amp-hours runs ' + cmp.text +
       '. For this estimate a lead-acid battery provides about 50 percent of its rated amp-hours before recharging is recommended, so it needs a bigger bank for the same runtime.</span></div>' +
       '<div class="v-val">' + cmp.hours + ' h</div></div>';
   }

   if (inverter) {
     rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Through an inverter</b>' +
       '<span>120-volt gear pulls through an inverter, and the inverter keeps about 88 percent of what it takes from the bank. On 12-volt gear the same load runs ' +
       fmt(r.hours, 1) + ' hours instead.</span></div>' +
       '<div class="v-val">' + fmt(r.hoursInverter, 1) + ' h</div></div>';
   }

   if (hoursPerDay !== null && hoursPerDay > 0) {
     var days = shown / hoursPerDay;
     var daysNote = days < 1
       ? 'Not quite a full day at that schedule'
       : 'About ' + fmt(days, 1) + ' days at ' + fmt(hoursPerDay, 1) + ' hours per day';
     rows += '<div class="v-row ' + (days < 1 ? 'warn' : 'ok') + '"><div class="v-dot"></div><div class="v-txt"><b>Days of that schedule</b>' +
       '<span>' + esc(daysNote) + '</span></div>' +
       '<div class="v-val">' + fmt(days, 1) + ' days</div></div>';
   }

   // Lead-acid is rated at a 20-hour drain. Faster than a 10-hour drain it
   // delivers less, which is the reader's business only when it bites them.
   if (sized !== 'lifepo4' && r.amps > r.bankAh / 10) {
     rows += '<div class="v-row warn"><div class="v-dot"></div><div class="v-txt"><b>This drains faster than the label is rated for</b>' +
       '<span>' + fmt(r.amps, 1) + ' A out of a ' + fmt(r.bankAh, 0) + ' Ah lead-acid bank is a much faster drain than the slow 20-hour rate lead-acid labels are usually measured at. A faster drain delivers less than the label figure, so expect fewer hours than the line above. The bank\'s own spec sheet lists its capacity at each rate.</span></div>' +
       '<div class="v-val">' + fmt(r.amps, 1) + ' A</div></div>';
   }

   rows += '<div class="w-disclaimer">Estimates from label figures. Cold cuts lead-acid capacity, high discharge rates cut it further, and an inverter running 120-volt gear adds its own losses. The battery monitor, if you have one, is the source of truth.</div>';

   host.innerHTML = rows;
   if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'battery-runtime', page: location.pathname });

   /* The live line under the bank controls, from the same numbers the rows use, so on a phone the
      reader sees the effect of a choice where they made it without scrolling to the answers. */
   var live = $('b-bank-live');
   if (live) {
     var wh = fmt(r.whTotal, 0);
     var line = 'Your bank: ' + fmt(r.bankAh, 0) + ' Ah at ' + fmt(r.volts, 1) + ' V is ' +
       wh + ' watt-hours (Wh, how much energy the bank stores) total, about ' + fmt(r.whUsable, 0) + ' Wh usable.';
     if (cmp) line += ' Lead-acid instead: ' + cmp.hours + ' hours.';
     if (usingBuilder) {
       line += ' Your routine uses ' + fmt(bd.dailyWh, 0) + ' Wh a day, so the bank lasts about ' +
         fmt(r.whUsable / bd.dailyWh, 1) + ' days.';
     } else {
       line += ' At ' + fmt(watts, 0) + ' W that is ' + fmt(shown, 1) + ' hours.';
     }
     live.innerHTML = esc(line);
   }

   /* The builder's own running total, right under the list where the reader is working. */
   var btot = $('b-builder-total');
   if (btot) {
     if (usingBuilder) {
       btot.textContent = 'Your day: ' + fmt(bd.dailyWh, 0) + ' watt-hours. If it all ran at once, ' +
         fmt(bd.sumWatts, 0) + ' W.';
       btot.removeAttribute('data-empty');
       /* Sanity flag, per the design ruling: a row above ~1500 W is almost certainly a short-burst
          item (microwave, kettle) or a mixed-up amps-for-watts entry, and it belongs in inverter
          sizing, not a runtime estimate. Say so where the reader sees the total. */
       var big = bigBuilderRow();
       if (big) {
         btot.textContent += ' One row (' + big + ' W) is high for something that runs for hours: '
           + 'if it is a short-burst item like a microwave or kettle it belongs in inverter sizing, not runtime.';
       }
     } else {
       btot.textContent = '';
       btot.setAttribute('data-empty', '');
     }
   }
   }

 ['b-ah', 'b-volts'].forEach(function (id) {
   var el = $(id);
   if (el) el.addEventListener('input', update);
 });
 /* The two FED boxes need a different handler: typing in either by hand detaches the reader from the
    list (the design ruling), because a hand-typed number and a list-derived number cannot both be the
    source. Clearing the row hours is what returns the tool to manual mode. */
 ['b-watts', 'b-hours'].forEach(function (id) {
   var el = $(id);
   if (!el) return;
   el.addEventListener('input', function () {
     for (var i = 0; i < BUILDER_ROWS.length; i++) {
       var h = $('b-h-' + BUILDER_ROWS[i].id);
       if (h) h.value = '';
     }
     var customs = document.querySelectorAll ? document.querySelectorAll('#b-builder [data-custom]') : [];
     for (var c = 0; c < customs.length; c++) {
       var ch = $('b-h-' + customs[c].getAttribute('data-custom'));
       if (ch) ch.value = '';
     }
     update();
   });
 });
 var wiringEl = $('b-wiring');
 if (wiringEl) wiringEl.addEventListener('change', update);
 var inv = $('b-inverter');
 if (inv) inv.addEventListener('change', update);

 /* The chemistry segmented control. It drives the HIDDEN input the math reads, marks the chosen
    button, and swaps the hint under the group so the reader gets the one-line explanation for what
    they picked. Same idiom as solar sizing, so the site has one segmented control, not two. */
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
 wireSeg($('b-chem-seg'), 'b-chem', 'data-chem', function (val) {
   var hint = $('b-chem-hint');
   if (hint) hint.textContent = CHEM_HINT[val] || CHEM_HINT.unsure;
 });
 renderBuilder();
 update();

 // test hooks
 window.RVBatteryRuntime = {
   USABLE: USABLE,
   VOLTS: VOLTS,
   INVERTER_EFF: INVERTER_EFF,
   INVERTER_DERATE: INVERTER_DERATE,
   CHEM_HINT: CHEM_HINT,
   BUILDER_ROWS: BUILDER_ROWS,
   compute: compute,
   comparison: comparison,
   builderDay: builderDay,
   readBuilder: readBuilder,
   addCustomRow: addCustomRow,
   bigBuilderRow: bigBuilderRow
 };
})();
