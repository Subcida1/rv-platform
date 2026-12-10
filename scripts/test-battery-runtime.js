/* Battery runtime calculator test. vm sandbox with DOM stub. */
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

const elements = {};
function makeEl(id) {
  const listeners = {};
  return {
    id, value: '', innerHTML: '', textContent: '',
    _attrs: {},
    setAttribute(k, v) { this._attrs[k] = String(v); },
    removeAttribute(k) { delete this._attrs[k]; },
    getAttribute(k) { return this._attrs[k]; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev, arg) { (listeners[ev] || []).forEach(fn => fn(arg)); },
  };
}
['b-ah', 'b-chem', 'b-watts', 'b-hours', 'b-wiring', 'b-volts', 'b-volts-field', 'b-result', 'b-chem-hint', 'b-bank-live', 'b-watts-from'].forEach(id => {
  elements[id] = makeEl(id);
});
elements['b-chem'].value = 'unsure';
elements['b-wiring'].value = 'single';
// The chemistry segmented control. wireSeg() binds a click listener to the group and reads
// .seg-opt buttons out of it, so the stub carries the shape it needs: a click listener slot,
// querySelectorAll returning the buttons, and a contains() that says yes.
const segBtns = [
  { className: 'seg-opt', attrs: { 'data-chem': 'lifepo4' }, setAttribute() {}, getAttribute(k) { return this.attrs[k]; }, closest() { return this; } },
  { className: 'seg-opt', attrs: { 'data-chem': 'lead' }, setAttribute() {}, getAttribute(k) { return this.attrs[k]; }, closest() { return this; } },
  { className: 'seg-opt is-on', attrs: { 'data-chem': 'unsure' }, setAttribute() {}, getAttribute(k) { return this.attrs[k]; }, closest() { return this; } },
];
elements['b-chem-seg'] = Object.assign(makeEl('b-chem-seg'), {
  querySelectorAll: () => segBtns,
  contains: () => true,
});
// A checkbox is not a text input: the render path reads .checked, not .value.
elements['b-inverter'] = { id: 'b-inverter', checked: false, addEventListener() {} };

// The builder. renderBuilder() writes the rows into #b-builder then looks each row input up BY ID,
// so the stub provides those ids directly (it need not parse innerHTML). Field wrappers let the
// update() path toggle .hidden. b-builder-total carries the running line.
['b-watts-field', 'b-hours-field', 'b-inverter-field', 'b-builder', 'b-builder-total'].forEach(id => {
  elements[id] = makeEl(id);
});
['fan', 'fridge', 'tv', 'lights'].forEach(id => {
  elements['b-w-' + id] = makeEl('b-w-' + id);
  elements['b-h-' + id] = makeEl('b-h-' + id);
});

const sandbox = { window: {}, console };
sandbox.document = { getElementById: id => elements[id] || null };
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/batteryruntime.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVBatteryRuntime;
check('test hooks exported', !!RV && typeof RV.compute === 'function');

// 100Ah LiFePO4: 100 * 12.8 * 0.8 = 1024 Wh usable; at 60W -> 17.07 hr
let r = RV.compute(100, 60, 'lifepo4', null);
check('lifepo4 whTotal = 1280', r.whTotal === 1280);
check('lifepo4 whUsable = 1024', r.whUsable === 1024);
check('lifepo4 hours = 1024/60', Math.abs(r.hours - 1024 / 60) < 1e-9);
check('no days when hoursPerDay null', r.days === undefined);

// 100Ah AGM: 100 * 12.0 * 0.5 = 600 Wh; at 60W -> 10 hr
r = RV.compute(100, 60, 'agm', null);
check('agm whTotal = 1200', r.whTotal === 1200);
check('agm whUsable = 600', r.whUsable === 600);
check('agm hours = 10', Math.abs(r.hours - 10) < 1e-9);

// days: 10 hr runtime at 5 hr/day = 2 days
r = RV.compute(100, 60, 'agm', 5);
check('agm days = 2', Math.abs(r.days - 2) < 1e-9);

// flooded same as agm fraction
r = RV.compute(100, 60, 'flooded', null);
check('flooded hours = 10', Math.abs(r.hours - 10) < 1e-9);

// live render path
elements['b-ah'].value = '100';
elements['b-watts'].value = '60';
elements['b-ah'].fire('input');
const html = elements['b-result'].innerHTML;
check('renders runtime total', html.indexOf('w-total') !== -1 && html.indexOf('hours') !== -1);
check('renders usable share row', html.indexOf('Usable share') !== -1);
check('renders disclaimer', html.indexOf('w-disclaimer') !== -1);
check('idle message absent after input', html.indexOf('w-idle') === -1);

// schedule input adds days row
elements['b-hours'].value = '5';
elements['b-hours'].fire('input');
check('renders days row', elements['b-result'].innerHTML.indexOf('days of that schedule') !== -1 ||
  elements['b-result'].innerHTML.indexOf('Days of that schedule') !== -1);

/* THE SERIES TRAP, 2026-11-02. A pair of 225Ah 6-volt golf-cart batteries is one 225Ah 12-volt
   bank. A reader who adds the labels expects 450Ah and 45 hours at 300W; the tool must answer
   the true figure and say where the 450 comes from. */
r = RV.compute(225, 300, 'flooded', null, 'pair');
check('pair keeps the amp-hours', r.bankAh === 225);
check('pair is a 12-volt bank', r.volts === 12.0);
check('pair whTotal = 2700', r.whTotal === 2700);
check('pair hours = 2700*0.5/300 = 4.5', Math.abs(r.hours - 4.5) < 1e-9);
check('pair is not the doubled bank', Math.abs(r.hours - 9) > 1);

// Series bank voltage is what the reader typed, and amp-hours still do not add.
r = RV.compute(100, 300, 'lifepo4', null, 'series', 24);
check('series bank volts = 24', r.volts === 24);
check('series whTotal = 2400', r.whTotal === 2400);
r = RV.compute(100, 300, 'lifepo4', null, 'series', null);
check('series with no volts falls back to 12', r.volts === 12.8);

// Inverter: 12 percent lost on the way up, and the direct figure still available.
r = RV.compute(100, 60, 'lifepo4', null, 'single');
check('inverter hours = direct hours * 0.88',
  Math.abs(r.hoursInverter - (1024 / 60) * 0.88) < 1e-9);

// The fast-draw warning is lead-acid only and only above the 10-hour rate.
// Chemistry now reads a hidden input the segmented control drives; the math path is unchanged, so
// setting that value and re-rendering still exercises it.
elements['b-chem'].value = 'lead';
elements['b-ah'].value = '100';
elements['b-watts'].value = '300';
elements['b-ah'].fire('input');
check('fast draw warns on lead-acid', elements['b-result'].innerHTML.indexOf('faster than the label is rated') !== -1);
elements['b-chem'].value = 'lifepo4';
elements['b-ah'].fire('input');
check('fast draw is silent on lithium', elements['b-result'].innerHTML.indexOf('faster than the label is rated') === -1);

// The series note renders, and the bank row reports the wired shape, on the real golf-cart pair.
elements['b-chem'].value = 'lead';
elements['b-ah'].value = '225';
elements['b-watts'].value = '300';
elements['b-wiring'].value = 'pair';
elements['b-wiring'].fire('change');
const pairHtml = elements['b-result'].innerHTML;
check('pair note renders', pairHtml.indexOf('Series keeps the amp-hours') !== -1);
check('pair note names the doubled figure', pairHtml.indexOf('450') !== -1);
check('pair headline is the true runtime', pairHtml.indexOf('4.5 hours') !== -1);

// The bank-voltage box shows only where it acts: a series bank. Single and pair hide it.
elements['b-wiring'].value = 'single';
elements['b-wiring'].fire('change');
check('voltage box hidden for a single bank', elements['b-volts-field'].hidden === true);
elements['b-wiring'].value = 'series';
elements['b-wiring'].fire('change');
check('voltage box shown for a series bank', elements['b-volts-field'].hidden === false);

/* THE "NOT SURE" CONTROL (2026-12-06). The default is unsure, which sizes the bank as lithium and
   then offers the lead-acid comparison. The comparison must SILENCE when the two round the same,
   which is where a computed "the same" line reads as broken. */
r = RV.compute(100, 60, 'unsure', null, 'single');
check('unsure sizes as lithium', Math.abs(r.hours - 1024 / 60) < 1e-9);
check('unsure flags a comparison', r.compare === true);
// Same 100 Ah as lead-acid: 100 * 12.0 * 0.5 = 600 Wh; at 60 W -> 10 hr.
check('unsure lead hours = 600/60 = 10', Math.abs(r.hoursLead - 10) < 1e-9);

// comparison() is a pure function: exercise its contract with crafted inputs rather than a
// contrived form value, so the silence guard is tested at its boundary, not by luck.
const cmpBig = RV.comparison({ compare: true, hoursLead: 10.0, hoursLeadInverter: 8.8 }, 17.07, false);
check('comparison prints when runtimes differ', !!cmpBig && cmpBig.hours === '10.0');
check('comparison names the direction', cmpBig && cmpBig.text.indexOf('less than') !== -1);
const cmpSame = RV.comparison({ compare: true, hoursLead: 10.04, hoursLeadInverter: 8.8 }, 10.02, false);
check('comparison silent when the two round the same', cmpSame === null);

// A resolved pick never argues: comparison() returns null when compare is false.
const cmpChosen = RV.comparison({ compare: false, hoursLead: 10 }, 17.07, false);
check('no comparison when the reader chose', cmpChosen === null);

// The live echo line is populated from the same numbers, and cleared when the form is empty.
elements['b-chem'].value = 'unsure';
elements['b-ah'].value = '100';
elements['b-watts'].value = '60';
elements['b-ah'].fire('input');
check('live echo line is populated', elements['b-bank-live'].innerHTML.indexOf('Your bank:') !== -1);
check('live echo carries the lead-acid comparison', elements['b-bank-live'].innerHTML.indexOf('Lead-acid instead') !== -1);
elements['b-ah'].value = '';
elements['b-ah'].fire('input');
check('live echo line is cleared when idle', elements['b-bank-live'].innerHTML === '');

// a typed entry the tool cannot use is named, not ignored
elements['b-ah'].value = '-5';
elements['b-ah'].fire('input');
check('negative amp-hours is named', elements['b-result'].innerHTML.indexOf('Amp-hours has to be') !== -1);
elements['b-ah'].value = '';
elements['b-ah'].fire('input');

/* THE CHEMISTRY SEGMENTED CONTROL. Clicking a segment sets the hidden input and re-renders, so the
   reader's pick is what the math reads. Exercised through the group's own click listener. */
elements['b-chem'].value = 'unsure';
elements['b-ah'].value = '100';
elements['b-watts'].value = '60';
elements['b-ah'].fire('input');
const leadBtn = segBtns[1];
elements['b-chem-seg'].fire('click', { target: leadBtn, preventDefault() {} });
check('seg click sets the hidden chemistry', elements['b-chem'].value === 'lead');
check('seg click swaps the hint', elements['b-chem-hint'].textContent === RV.CHEM_HINT.lead);

// Inverter checkbox swaps the headline and shows the direct figure beside it.
elements['b-wiring'].value = 'single';
elements['b-chem'].value = 'lifepo4';
elements['b-inverter'].checked = true;
elements['b-watts'].value = '60';
elements['b-ah'].value = '100';
elements['b-ah'].fire('input');
const invHtml = elements['b-result'].innerHTML;
check('inverter row renders', invHtml.indexOf('Through an inverter') !== -1);
check('inverter headline is the lower figure', invHtml.indexOf('15.0 hours') !== -1);
check('inverter row still shows the direct figure', invHtml.indexOf('17.1 hours instead') !== -1);

/* THE DAILY LOAD BUILDER (2026-12-06). A list of gear running different lengths of time is a daily
   energy budget, so the honest answer is DAYS of the routine, not a single steady-draw hour count.
   builderDay() is the pure core: watt-hours per day, plus the worst-case simultaneous watts. */
const rows = RV.BUILDER_ROWS;
check('four builder rows', rows.length === 4);

// Pure contract: 50W x 6h (12V) + 60W x 4h ... use the tool's own rows. Furnace 50W x 6h = 300,
// fridge 24W x 12h = 288, all 12V so no derate. sumWatts = 74, dailyWh = 588.
let bd = RV.builderDay(rows, { fan: 50, fridge: 24, tv: 0, lights: 0 }, { fan: 6, fridge: 12, tv: 0, lights: 0 });
check('builder dailyWh sums the day', Math.abs(bd.dailyWh - 588) < 1e-9);
check('builder sumWatts is the simultaneous ceiling', bd.sumWatts === 74);

// A 120V row carries the inverter loss: 100W x 3h through the inverter is 300/0.88 = 340.9 Wh.
bd = RV.builderDay(rows, { fan: 0, fridge: 0, tv: 100, lights: 0 }, { fan: 0, fridge: 0, tv: 3, lights: 0 });
check('120V row includes the inverter loss', Math.abs(bd.dailyWh - (300 * RV.INVERTER_DERATE)) < 1e-9);
check('a 12V row does not carry the loss', Math.abs(
  RV.builderDay(rows, { fan: 100, fridge: 0, tv: 0, lights: 0 }, { fan: 3, fridge: 0, tv: 0, lights: 0 }).dailyWh - 300) < 1e-9);

// Nothing running -> null, so the caller falls back to the manual watts box.
check('empty list returns null', RV.builderDay(rows, { fan: 50, fridge: 24, tv: 100, lights: 30 }, { fan: 0, fridge: 0, tv: 0, lights: 0 }) === null);

/* DOM path: setting any row's hours switches the tool into builder mode -- the manual watts and
   hours fields hide, the headline becomes DAYS, and the worst case is demoted to its own row. */
elements['b-ah'].value = '100';
elements['b-chem'].value = 'lifepo4';        // 1024 Wh usable
elements['b-wiring'].value = 'single';
elements['b-inverter'].checked = false;
['fan', 'fridge', 'tv', 'lights'].forEach(id => { elements['b-w-' + id].value = ''; elements['b-h-' + id].value = ''; });
elements['b-w-fan'].value = '50'; elements['b-h-fan'].value = '6';
elements['b-ah'].fire('input');
let bHtml = elements['b-result'].innerHTML;
// 50W x 6h = 300 Wh/day; 1024 / 300 = 3.4 days.
check('builder mode switches the headline to days', bHtml.indexOf('3.4 days') !== -1);
check('builder demotes the worst case to its own row', bHtml.indexOf('If all of it ran at once') !== -1);
// FEED, not hide (the design ruling): the derived worst-case watts are written into the reader's box.
check('builder feeds the watts box', elements['b-watts'].value === '50');
check('builder shows the from-your-list tag', elements['b-watts-from'].hidden === false);
check('builder hides the inverter checkbox', elements['b-inverter-field'].hidden === true);
check('builder gives a running total', elements['b-builder-total'].textContent.indexOf('Your day: 300') !== -1);

// Hand-editing the fed watts box DETACHES from the list: the row hours clear, manual mode returns.
elements['b-watts'].value = '60';
elements['b-watts'].fire('input');
check('hand-editing the watts box clears the list', elements['b-h-fan'].value === '');
check('detaching returns the headline to hours', elements['b-result'].innerHTML.indexOf('hours') !== -1);
check('detaching hides the from-your-list tag', elements['b-watts-from'].hidden === true);
check('detaching un-hides the inverter checkbox', elements['b-inverter-field'].hidden === false);
check('builder total clears to empty', elements['b-builder-total'].textContent === '');

/* THE ADD-YOUR-OWN ROW (design ruling 2026-12-06). The reader can add gear that is not one of the
   four fixed rows, up to a cap, and each added row ASKS how it connects (wall outlet 120 V carries
   the inverter loss; 12 V/USB does not). The pure math is builderDay() with a per-row inv flag, so
   test that directly for the added row's effect. */

// A 60 W item run 5 h on the 120 V side loses 12% through the inverter: 300 / 0.88 = 340.9 Wh.
const customRows = [{ id: 'c1', inv: true }];
check('an added 120V row includes the inverter loss',
  Math.abs(RV.builderDay(customRows, { c1: 60 }, { c1: 5 }).dailyWh - (300 * RV.INVERTER_DERATE)) < 1e-9);
// The same item on the 12 V side is a straight 300 Wh.
check('an added 12V row does not carry the loss',
  Math.abs(RV.builderDay([{ id: 'c1', inv: false }], { c1: 60 }, { c1: 5 }).dailyWh - 300) < 1e-9);
// A row with watts but no hours contributes nothing (never silently 24).
check('an added row with no hours contributes nothing',
  RV.builderDay(customRows, { c1: 60 }, { c1: 0 }) === null);

// The >1500 W sanity flag: a high row is named; a normal list is silent.
elements['b-w-fan'].value = '60'; elements['b-h-fan'].value = '6';
check('a normal row is not flagged', RV.bigBuilderRow() === null);
elements['b-w-fan'].value = '1800';
check('a 1800 W row is flagged', RV.bigBuilderRow() === 1800);
elements['b-w-fan'].value = '60';

console.log(`battery-runtime test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
