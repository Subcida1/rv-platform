/* Solar sizing calculator test. vm sandbox with a small DOM stub.
 *
 * THE APPLIANCE LIST WAS REBUILT 2026-12-04. The old rows were an appliance name,
 * a pre-filled watts box, an empty hours box and the string "W x h", with no
 * column header; the stylesheet hid that one unit label below 640 px, so a phone
 * showed two unlabelled boxes. The list now reads: typical watts from the tables
 * the page cites, a Time-per-day select, a live Wh cell, and a live total that
 * fills the daily watt-hours box the answer reads.
 *
 * This test drives that code path for real. The stub models the pieces readList()
 * touches (the builder's rows, each row's .ldg-w-in / .ldg-s / .ldg-subbox / .ldg-wh),
 * so a change to the list arithmetic or the row markup fails here.
 *
 * THE INPUTS THAT MUST AGREE (the fact this page owns):
 *   - the 0.77 NREL derate and the 25 percent Battle Born margin;
 *   - the 15 percent inverter loss applied to every 120 V row (a row's src
 *     is 'inv' unless the reader flips its own switch to 'bat');
 *   - TIME_STEPS and the restricted ALL_DAY_ONLY list for cycling loads.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; }
  else { failed++; console.log('FAIL: ' + name); }
}

/* One element stub. innerHTML is a plain string; when a caller asks a container
   for its rows we parse the container's own innerHTML into row stubs, so the
   values read back are the ones the renderer actually wrote. */
function makeEl(id) {
  const listeners = {};
  const el = {
    id, value: '', innerHTML: '', hidden: false, checked: false,
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev) { (listeners[ev] || []).forEach(fn => fn()); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
  return el;
}

/* Parse the builder's rendered innerHTML into row stubs. Each row carries the
   controls readList() reads. We model the controls as named children with the
   class the engine looks up, so readList() finds them by the same selectors a
   browser would. */
function parseRows(html) {
  const rows = [];
  const rowRe = /<div class="ldg-row" data-i="(\d+)"[\s\S]*?(?=<div class="ldg-row"|<div class="ldg-g">|$)/g;
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const block = m[0];
    const idx = parseInt(m[1], 10);
    const wIn = /<input class="ldg-w-in"[^>]*value="([^"]*)"/.exec(block);
    const wSince = /<span class="ldg-w">([^<]*)<\/span>/.exec(block);
    const sel = /<select class="ldg-s"[\s\S]*?<\/select>/.exec(block);
    const options = sel ? (sel[0].match(/<option value="([^"]*)"/g) || [])
      .map(o => ({ value: /"([^"]*)"/.exec(o)[1] })) : [];
    const box = /<input type="checkbox" class="ldg-subbox"/.test(block);
    rows.push({
      getAttribute: k => (k === 'data-i' ? String(idx) : null),
      querySelector(sel) {
        if (sel === '.ldg-w-in') return wIn ? { value: wIn[1], tagName: 'INPUT' } : null;
        if (sel === '.ldg-s') return options.length ? {
          value: options[0].value, tagName: 'SELECT',
          options, selectedIndex: 0,
        } : null;
        if (sel === '.ldg-subbox') return box ? { checked: false, tagName: 'INPUT' } : null;
        if (sel === '.ldg-sub') return box ? { classList: { toggle() {} }, tagName: 'DIV' } : null;
        if (sel === '.ldg-subnote') return box ? { textContent: '', tagName: 'SPAN' } : null;
        if (sel === '.ldg-wh') return { textContent: '', tagName: 'SPAN' };
        return null;
      },
      // the Wh cell write is invisible to the caller; keep a live record
      _wh: { textContent: '' },
    });
    // wire the .ldg-wh write target so we can read it back
    const whTarget = rows[rows.length - 1].querySelector('.ldg-wh');
    rows[rows.length - 1].querySelector = (function (orig, wh) {
      return function (sel) { return sel === '.ldg-wh' ? wh : orig.call(this, sel); };
    })(rows[rows.length - 1].querySelector, whTarget);
    if (wSince) rows[rows.length - 1]._wl = wSince[1];
  }
  return rows;
}

const elements = {};
['s-wh', 's-region', 's-result', 's-chem', 's-builder', 's-days', 's-roof',
 's-totals', 's-list-wrap', 's-typed-wrap', 's-mode-list', 's-mode-typed', 's-editw',
 's-chem-hint', 's-bank-live']
  .forEach(id => { elements[id] = makeEl(id); });
elements['s-region'].value = '5.5';
elements['s-chem'].value = 'unsure';   // the hidden input behind the segmented control
elements['s-days'].value = '2';

/* The builder answers row queries by parsing its own innerHTML. */
Object.defineProperty(elements['s-builder'], 'querySelectorAll', {
  value(sel) { return sel === '.ldg-row' ? parseRows(this.innerHTML) : []; },
});

const sandbox = { window: {}, console };
sandbox.document = { getElementById: id => elements[id] || null };
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/solarsizing.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVSolarSizing;
check('test hooks exported', !!RV && typeof RV.compute === 'function');
check('derate is 0.77', RV.DERATE === 0.77);
check('inverter loss is 0.15', RV.INVERTER_LOSS === 0.15);
check('listWh is exported', typeof RV.listWh === 'function');

// Battle Born's own example: 2400 Wh at 4 PSH = 600 W raw
let r = RV.compute(2400, 4);
check('raw matches Battle Born example (600W)', Math.abs(r.raw - 600) < 1e-9);
check('derated = 600/0.77', Math.abs(r.derated - 600 / 0.77) < 1e-9);
check('margined = derated*1.25', Math.abs(r.margined - r.derated * 1.25) < 1e-9);

r = RV.compute(890, 4.5);
check('raw matches Renogy example (~198W)', Math.abs(r.raw - 890 / 4.5) < 1e-9);

/* THE LIST ARITHMETIC (pure, no DOM). 100 W for 4 h is 400 Wh; a 120 V row
   carries the 15 percent inverter loss; a 12 V row does not. */
let t = RV.listWh([
  { watts: 100, hours: 4, src: 'bat' },                        // 400
  { watts: 50, hours: 2, src: 'bat' },                         // 100
]);
check('list sum is watts x hours', t.sum === 500);
check('12 V rows carry no inverter loss', t.loss === 0 && t.total === 500 && t.n === 0);

t = RV.listWh([
  { watts: 100, hours: 4, src: 'inv' },                        // 400 + 60 loss
  { watts: 24, hours: 24, src: 'bat' },                        // 576
]);
check('120 V rows add the 15 percent inverter loss', Math.abs(t.loss - 60) < 1e-9);
check('total is the sum plus the loss', Math.abs(t.total - (400 + 576 + 60)) < 1e-9);
check('n flags how many rows carry the loss', t.n === 1);
check('inverter row alone is not a 120 V load', RV.listWh([
  { watts: 20, hours: 24, inverter: true }]).n === 0);

/* THE ANSWER IS THREE LINES (2026-12-02). The page prints the hero number and
   three answers: panels, battery, controller. Everything the rows used to say
   moved into one collapsed how-this-is-figured block. */
elements['s-mode-typed'].fire('click');       // use the typed box, not the list
elements['s-wh'].value = '2400';
elements['s-wh'].fire('input');
const html = elements['s-result'].innerHTML;
check('renders the hero total', html.indexOf('w-total') !== -1);
check('hero carries the margined watts (708)', html.indexOf('708') !== -1);
check('renders the panels answer', html.indexOf('Solar panels') !== -1);
check('renders the battery answer', html.indexOf('Battery bank') !== -1);
check('renders the controller answer', html.indexOf('Charge controller') !== -1);
check('renders the collapsed how-it-is-figured', html.indexOf('How this is figured') !== -1);
check('renders disclaimer', html.indexOf('w-disclaimer') !== -1);

/* The numbers. 2400 Wh at 5.5 PSH, "Not sure" (sized as lithium), 2 days:
   2400/5.5 = 436.4 W, /0.77 = 566.7, x1.25 = 708.4 -> 4 x 200 W.
   Bank: 2400 x 2 / 0.8 / 12.8 = 468.75 -> 470 Ah. Controller: 800 / 12.0 = 66.7 -> 70 A. */
check('panel count is 4 x 200 W', html.indexOf('4 x 200 W') !== -1);
check('battery is 470 Ah', html.indexOf('470 Ah') !== -1);
check('battery names the chemistry', html.indexOf('lithium') !== -1);
check('controller is sized at 12 V, not the lithium 12.8 (80 A)', html.indexOf('MPPT, 80 A or bigger') !== -1);
check('  the controller row does not carry a chemistry', html.indexOf('80 A</div>') !== -1 && html.indexOf('lead-acid</span></div><div class="v-val">80') === -1);
check('the Not-sure answer states the lead-acid comparison', html.indexOf('Lead-acid would need about') !== -1);
check('  and the live line under the control carries it too',
  elements['s-bank-live'].innerHTML.indexOf('sized for lithium') !== -1);

// Region change recomputes.
elements['s-region'].value = '4.0';
elements['s-region'].fire('change');
check('region change recomputes', elements['s-result'].innerHTML.indexOf('w-total') !== -1);
elements['s-region'].value = '5.5';
elements['s-region'].fire('change');

// One day reads singular in the battery sub-line.
elements['s-days'].value = '1';
elements['s-region'].fire('change');     // the segmented control drives the hidden s-days value
const oneDay = elements['s-result'].innerHTML;
check('one day reads singular', oneDay.indexOf('1 day with no sun') !== -1 && oneDay.indexOf('1 days') === -1);
elements['s-days'].value = '2';
elements['s-region'].fire('change');

// Lead-acid is 50% usable at 12.0 V: 2400 x 2 / 0.5 / 12 = 800 Ah.
elements['s-chem'].value = 'lead';
elements['s-region'].fire('change');     // any recompute reads the hidden s-chem value
check('lead-acid bank: 2400 Wh -> 800 Ah at 12.0 V / 50%', elements['s-result'].innerHTML.indexOf('800 Ah') !== -1);
check('  the live line names lead-acid and the size ratio',
  elements['s-bank-live'].innerHTML.indexOf('800 Ah of lead-acid') !== -1 &&
  elements['s-bank-live'].innerHTML.indexOf('1.7 times') !== -1);
check('  and an explicit chemistry shows no comparison note',
  elements['s-bank-live'].innerHTML.indexOf('would need about') === -1);
elements['s-chem'].value = 'unsure';
elements['s-region'].fire('change');

/* bankFor() is the one source of the bank figure: the live line and the answer row both call it. */
const bUnsure = RV.bankFor(1000, 1, 'unsure');
check('bankFor unsure sizes as lithium (98 Ah at 1 day / 1000 Wh)', bUnsure.ah === 100 && bUnsure.compare === true);
check('  and computes the lead-acid figure (167 Ah)', bUnsure.leadAh === 170);
const bLead = RV.bankFor(1000, 1, 'lead');
check('bankFor lead is 50% at 12.0 V (167 Ah)', bLead.ah === 170 && bLead.compare === false && bLead.label === 'lead-acid');
const bLith = RV.bankFor(1000, 1, 'lifepo4');
check('bankFor lithium matches the unsure default', bLith.ah === bUnsure.ah && bLith.compare === false);
check('the controller voltage is chemistry-independent (12.0)', RV.CTRL_VOLTS === 12.0);

/* TINY INPUTS: at very low watt-hours both banks round to the same 10 Ah step, so a "1.7 times" or a
   "lead-acid would need X Ah" claim would be false. The live line must stay quiet there. (F2 of the
   fresh-context review.) */
const tinyLith = RV.bankFor(20, 1, 'lifepo4');
const tinyLead = RV.bankFor(20, 1, 'lead');
check('at 20 Wh both banks collapse to the same 10 Ah step', tinyLith.ah === 10 && tinyLead.ah === 10);
elements['s-chem'].value = 'lead';
elements['s-wh'].value = '20';
elements['s-wh'].fire('input');
check('  a lead pick at 20 Wh prints no false "times bigger"',
  elements['s-bank-live'].innerHTML.indexOf('times the lithium') === -1);
elements['s-chem'].value = 'unsure';
elements['s-wh'].fire('input');
check('  an unsure pick at 20 Wh prints no false lead comparison',
  elements['s-bank-live'].innerHTML.indexOf('would need about') === -1);
elements['s-chem'].value = 'unsure';
elements['s-wh'].value = '2400';
elements['s-wh'].fire('input');

/* PROOF the 12.0 V controller change is real, not cosmetic. Bought panel watts are always a multiple
   of 200 (whole panels), and at 1,000 W the two voltages land on different standard sizes:
   ceil(1000/12.8)=79 -> 80 A, but ceil(1000/12.0)=84 -> 100 A (there is no 90 on this ladder). So the
   12.0 V rule moves this answer up one step at 1,000 W, the smallest whole-panel case where they differ. */
check('at 1,000 W of panel the two voltages differ on the ladder (80 vs 100 A)',
  RV.ctrlFor(Math.ceil(1000/12.8)) === 80 && RV.ctrlFor(Math.ceil(1000/12.0)) === 100);

/* THE LADDER BOUNDARY (fresh-context review 2026-12-05). The old forEach picked 20 A for any draw of
   10 A or less, because its `ctrlA === 10` guard could not tell "not yet set" from "already 10". The
   smallest real array is 200 W (17 A), so that was latent, but the code must still do what it says.
   These call the REAL ctrlFor, not a copy, so a regression here fails the test. */
check('ctrlFor(5 A) is 10, the smallest standard size', RV.ctrlFor(5) === 10);
check('ctrlFor(10 A) is 10, not 20 (the old guard bug)', RV.ctrlFor(10) === 10);
check('ctrlFor(17 A), the smallest real array, is 20', RV.ctrlFor(17) === 20);
check('ctrlFor(101 A) rounds past the top of the ladder to 110', RV.ctrlFor(101) === 110);
check('no reachable answer sits below the raw draw',
  [17, 34, 50, 67, 84, 101, 117].every(a => RV.ctrlFor(a) >= a));

/* THE APPLIANCE LIST renders when the element is on the page. */
const builderHtml = elements['s-builder'].innerHTML;
check('the list renders a column header', builderHtml.indexOf('ldg-head') !== -1);
check('  with the group subheads', builderHtml.indexOf('ldg-g') !== -1 && builderHtml.indexOf('12 V, runs straight off the battery') !== -1);
check('  a 12 V row with typical watts, not a box', builderHtml.indexOf('Furnace fan') !== -1 && builderHtml.indexOf('ldg-w"') !== -1);
check('  a Time-per-day select per row', builderHtml.indexOf('ldg-s') !== -1);
check('  and a live Wh cell per row', builderHtml.indexOf('ldg-wh') !== -1);
check('the old W x h placeholder is gone', builderHtml.indexOf('W x h') === -1);
check('the 3-way fridge on 12 V is refused, not offered', builderHtml.indexOf('not practical for most RVers') !== -1);
check('the 12 V compressor fridge is offered at its average watts', builderHtml.indexOf('12 V compressor fridge') !== -1 && builderHtml.indexOf('24 W average') !== -1);
check('a true 12 V television is not a row; the 120 V set is', builderHtml.indexOf('Most RV televisions are 120 V') !== -1);
/* The own row carries no typical watts, so it must ship a watts BOX, never the
   string "undefined W". This was live when the list was rebuilt: the renderer
   tested r.w === null, and the own row's w is undefined, so it fell through to
   the typical-watts branch and printed "undefined W". */
check('the own-appliance row ships a watts box, not "undefined W"', builderHtml.indexOf('Your own appliance') !== -1 && builderHtml.indexOf('undefined') === -1);
check('  and a name field', builderHtml.indexOf('ldg-name') !== -1);
check('  the empty watts box carries a placeholder for narrow screens', builderHtml.indexOf('placeholder="watts"') !== -1);
/* THE PER-ROW 12 V SWITCH (2026-12-05). Every wall-outlet row carries its own
   "Runs on 12 V" switch, replacing the single checkbox that used to sit on the
   free-form row alone. The old .ldg-120 box is gone from the markup. */
check('the wall-outlet rows carry their own 12 V switch', builderHtml.indexOf('ldg-subbox') !== -1 && builderHtml.indexOf('Runs on 12 V') !== -1);
check('the old single 120 V checkbox is gone', builderHtml.indexOf('ldg-120') === -1);
check('the wall-outlet group teaches the rule once', builderHtml.indexOf('Wall-outlet items (120 V)') !== -1 && builderHtml.indexOf('wastes some as heat') !== -1);
check('the row list is nameable (rowIndex finds Television)', RV.rowIndex('Television') > 0 && RV.rows().length === 16);

/* The list total path is exercised through the pure helper plus the DOM write:
   give the engine a builder whose one row is a 100 W / 4 h item and confirm
   s-wh carries 400. This is the contract between the list and the answer. */
(function () {
  const builder = elements['s-builder'];
  const savedInner = builder.innerHTML;
  // a minimal hand-built list: one row, 100 W, 4 hours, no inverter
  builder.innerHTML =
    '<div class="ldg-head"></div>' +
    '<div class="ldg-row" data-i="0"><input class="ldg-w-in" value="100">' +
    '<select class="ldg-s"><option value="0">Not used</option><option value="4">4 hours</option></select>' +
    '<span class="ldg-wh">0 Wh</span></div>';
  // the select must report 4 hours; parseRows defaults to the first option, so
  // stub the select to the chosen value the way a reader would leave it.
  const orig = Object.getOwnPropertyDescriptor(builder, 'querySelectorAll');
  Object.defineProperty(builder, 'querySelectorAll', {
    configurable: true,
    value(sel) {
      if (sel !== '.ldg-row') return [];
      return [{
        getAttribute: () => '0',
        querySelector(s) {
          if (s === '.ldg-w-in') return { value: '100' };
          if (s === '.ldg-s') return { value: '4' };
          if (s === '.ldg-subbox') return null;
          if (s === '.ldg-wh') return { textContent: '' };
          return null;
        },
      }];
    },
  });
  elements['s-editw'].checked = true;
  elements['s-editw'].fire('change');         // rebuild + recompute
  check('the list total fills the daily watt-hours box (100 W x 4 h = 400)', elements['s-wh'].value === '400');
  const totals = elements['s-totals'].innerHTML;
  check('the totals block prints the daily use', totals.indexOf('ldg-day') !== -1 && totals.indexOf('400 Wh') !== -1);
  check('no 120 V rows means no inverter-loss line', totals.indexOf('inverter loss') === -1);
  builder.innerHTML = savedInner;
  Object.defineProperty(builder, 'querySelectorAll', orig);
})();

/* A 120 V row adds the inverter loss line to the totals. */
(function () {
  const builder = elements['s-builder'];
  Object.defineProperty(builder, 'querySelectorAll', {
    configurable: true,
    value(sel) {
      if (sel !== '.ldg-row') return [];
      return [{
        getAttribute: () => String(RV.rowIndex('Television')),     // named, not a hard-coded index
        querySelector(s) {
          if (s === '.ldg-s') return { value: '4' };
          /* The switch is unchecked, which the engine reads as "still on the
             inverter" for a row whose src is 'inv'. A checked box would mean
             the reader told it the set is really 12 V, and the loss drops. */
          if (s === '.ldg-subbox') return { checked: false };
          if (s === '.ldg-sub') return { classList: { toggle() {} } };
          if (s === '.ldg-subnote') return { textContent: '' };
          if (s === '.ldg-wh') return { textContent: '' };
          return null;
        },
      }];
    },
  });
  elements['s-builder'].innerHTML = '<div class="ldg-row" data-i="' + RV.rowIndex('Television') + '"></div>';  // named, not a hard-coded index
  elements['s-editw'].checked = false;
  elements['s-editw'].fire('change');
  const totals = elements['s-totals'].innerHTML;
  check('a 120 V row prints the inverter-loss line', totals.indexOf('inverter loss') !== -1);
  check('  the loss line names the count of items', totals.indexOf('from 1 item') !== -1);
  // 100 W x 4 h = 400, loss 60, total 460
  check('  the daily use carries the loss (460 Wh)', totals.indexOf('460 Wh') !== -1);
})();

/* THE ROOF FIT. fit() is exported, and the roof rows render only when a roof
   figure is given. 708 W needs about 38.9 sq ft at 5.5 sq ft per 100 W. */
check('fit() is exported', typeof RV.fit === 'function');
const fitBig = RV.fit(708, 80);
check('a big roof fits the array', fitBig.fits === true && fitBig.needSqft === 38.9);
const fitSmall = RV.fit(708, 20);
check('a small roof does not fit the array', fitSmall.fits === false && fitSmall.fitsWatts < 708);

elements['s-mode-typed'].fire('click');
elements['s-wh'].value = '2400';
elements['s-wh'].fire('input');
elements['s-roof'].value = '80';
elements['s-roof'].fire('input');
let roofHtml = elements['s-result'].innerHTML;
check('a fitting roof renders the green roof row', roofHtml.indexOf('Roof fit') !== -1 && roofHtml.indexOf('Fits') !== -1);

elements['s-roof'].value = '20';
elements['s-roof'].fire('input');
roofHtml = elements['s-result'].innerHTML;
check('a tight roof warns and names the shortfall', roofHtml.indexOf('W short') !== -1);
check('  and points at what to do about it', roofHtml.indexOf('What to do about it') !== -1);

// With no roof figure the roof rows stay out.
elements['s-roof'].value = '';
elements['s-roof'].fire('input');
check('no roof figure means no roof row', elements['s-result'].innerHTML.indexOf('Roof fit') === -1);
// Dec 18, 2026: the roof line names the panel mix, and every result carries the wiring safety row.
check('40 sq ft reads 3 panels of 200 W and 1 of 100 W', RV.fitWords(RV.fit(800, 40)) === '3 panels of 200 W and 1 of 100 W', RV.fitWords(RV.fit(800, 40)));
check('5 sq ft reads not even one 100 W panel', RV.fitWords(RV.fit(800, 5)) === 'not even one 100 W panel');
check('the result carries the wiring safety row', elements['s-result'].innerHTML.indexOf('Before you wire it') !== -1 && /fuse or breaker/.test(elements['s-result'].innerHTML));

/* THE TWO MODES DO NOT FIGHT OVER THE SAME NUMBER. Only the chosen mode feeds
   the answer. Switching to the list hides the typed box; switching back hides
   the list. */
elements['s-mode-list'].fire('click');
check('the list mode shows the list and hides the typed box',
  elements['s-list-wrap'].hidden === false && elements['s-typed-wrap'].hidden === true);
check('  and marks its own button on',
  elements['s-mode-list'].getAttribute('aria-checked') === 'true' &&
  elements['s-mode-typed'].getAttribute('aria-checked') === 'false');
elements['s-mode-typed'].fire('click');
check('the typed mode shows the box and hides the list',
  elements['s-typed-wrap'].hidden === false && elements['s-list-wrap'].hidden === true);

/* PROVENANCE: every appliance figure the list prints must be traceable to a cited
   source on the page. The engine names Cummins' chart (120 V rows) and Ask The RV
   Engineer's tables (12 V rows); both must appear in the reader-facing Sources. */
const pageSrc = fs.readFileSync(path.join(ROOT, 'tools/solar-sizing.html'), 'utf8');
check('the page cites Cummins for the 120 V appliance figures', /Cummins/.test(pageSrc));
check('the page cites Ask The RV Engineer for the 12 V figures', /Ask The RV Engineer/.test(pageSrc));

console.log(`solar-sizing test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
