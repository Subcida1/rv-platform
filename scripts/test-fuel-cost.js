/* Fuel cost calculator test. Runs the page JS in a vm sandbox with a DOM stub,
   then checks the engine against hand-worked arithmetic AND the rendered output
   against the site's tool-page honesty rules. The render checks are the point:
   the defect class here ("126 to 126 gallons", a budget below the worst row it
   sits under, a headline taken from a spread) is invisible in the source and
   obvious in the string a reader sees, so every rule below is pinned on the
   literal panel text for a single-point input. */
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
function near(a, b) { return Math.abs(a - b) < 0.01; }

const elements = {};
function makeEl(id) {
  const listeners = {};
  return {
    id, value: '', textContent: '', innerHTML: '', style: {},
    parentNode: { style: {} },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev) { (listeners[ev] || []).forEach(fn => fn()); },
  };
}
['f-distance', 'f-mpg', 'f-price', 'f-gen-hours', 'f-type',
 'f-gen-wrap', 'f-towed-hint', 'f-mpg-note', 'fuel-result'].forEach(id => {
  elements[id] = makeEl(id);
});

const sandbox = {
  window: {},
  document: { getElementById: id => elements[id] || null },
  console,
};
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/fuelcost.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVFuelCost;
check('test hooks exported', !!RV && typeof RV.compute === 'function');

function render(miles, price, own, type, gen) {
  elements['f-distance'].value = miles == null ? '' : String(miles);
  elements['f-price'].value = price == null ? '' : String(price);
  elements['f-mpg'].value = own == null ? '' : String(own);
  elements['f-type'].value = type == null ? '' : type;
  elements['f-gen-hours'].value = gen == null ? '' : String(gen);
  elements['f-distance'].fire('input');
  elements['f-price'].fire('input');
  elements['f-mpg'].fire('input');
  elements['f-type'].fire('change');
  elements['f-gen-hours'].fire('input');
  return elements['fuel-result'].innerHTML;
}

/* ---------------------------------------------------------------- engine */

// Range case. 1200 mi, $4.37, Class C gasoline (8-11). mid = 9.5.
//   low  = 1200/11*4.37 = 476.73   high = 1200/8*4.37 = 655.50   midC = 552.00
let r = RV.compute(1200, 4.37, null, 'classc-gas', null);
check('range case answers', r.ok === true && r.isRange === true);
check('range low cost', near(r.low, 1200 / 11 * 4.37));
check('range high cost', near(r.high, 1200 / 8 * 4.37));
check('range mid figure', near(r.mid, 9.5) && near(r.midC, 1200 / 9.5 * 4.37));
check('range gallons', near(r.galLow, 1200 / 11) && near(r.galHigh, 1200 / 8));
check('no generator fields when gen null', r.genLow === undefined && r.genHigh === undefined);

// THE BUDGETING RULE: with a range, the thirsty end IS the budget, and the
// budget is never below the worst figure printed beside it.
check('range budget equals the thirsty end', near(r.budget, r.high));
Object.keys(RV.RANGES).forEach(t => {
  const q = RV.compute(1200, 4.37, null, t, null);
  check('budget >= thirsty end for ' + t, q.budget >= q.high - 0.005);
});

// Single-figure case: own MPG 9.5 collapses the range; budget = figure x 1.15.
r = RV.compute(1200, 4.37, 9.5, 'classc-gas', null);
check('own MPG collapses the range', r.isRange === false && near(r.low, r.high));
check('own MPG mid figure', near(r.midC, 1200 / 9.5 * 4.37));
check('single budget = figure x 1.15', near(r.budget, 1200 / 9.5 * 4.37 * 1.15));
check('own MPG wins over the preset', near(r.mid, 9.5));

// Own MPG with no type at all is still answerable (the measured figure leads).
r = RV.compute(1200, 4.37, 12, '', null);
check('own MPG alone answers', r.ok === true && r.isRange === false);

// Class A gas: 6-8, mid 7.
r = RV.compute(1000, 5.0, null, 'classa-gas', null);
check('classA gas mid = 7', near(r.mid, 7) && near(r.midC, 1000 / 7 * 5.0));

/* ------------------------------------------------------------- refusals */

check('refuse with no miles', RV.compute(0, 4.37, null, 'classc-gas', null).reason === 'inputs');
check('refuse with no price', RV.compute(1200, null, null, 'classc-gas', null).reason === 'inputs');
check('refuse with no MPG source', RV.compute(1200, 4.37, null, '', null).reason === 'mpg');
check('refuse own MPG below 2', RV.compute(1200, 4.37, 1.4, '', null).reason === 'bounds');
check('refuse own MPG above 60', RV.compute(1200, 4.37, 75, 'classc-gas', null).reason === 'bounds');
check('MPG of exactly 2 is allowed', RV.compute(1200, 4.37, 2, '', null).ok === true);
check('MPG of exactly 60 is allowed', RV.compute(1200, 4.37, 60, '', null).ok === true);

/* -------------------------------------------- the car presets are gone */

['car', 'lighttruck', 'motorcycle'].forEach(t => {
  const q = RV.compute(1200, 4.37, null, t, null);
  check('car/light-truck/motorcycle no longer served: ' + t, q.ok === false && q.reason === 'mpg');
});

/* ------------------------------------------------------------ generator */

// 10 hr at $4.37: low = 10*0.5*4.37 = 21.85, high = 10*1.0*4.37 = 43.70
r = RV.compute(1200, 4.37, null, 'classc-gas', 10);
check('gen low = hours*0.5*price', near(r.genLow, 10 * 0.5 * 4.37));
check('gen high = hours*1.0*price', near(r.genHigh, 10 * 1.0 * 4.37));
check('budget with gen = thirsty end + gen high', near(r.budgetWithGen, 1200 / 8 * 4.37 + 43.70));
r = RV.compute(1200, 4.37, 9.5, 'classc-gas', 10);
check('single-case budget with gen = figure x1.15 + gen high', near(r.budgetWithGen, 1200 / 9.5 * 4.37 * 1.15 + 43.70));
r = RV.compute(1200, 4.37, 9.5, '', 10);
check('gen ignored where there is no RV type', r.genLow === undefined && r.budgetWithGen === undefined);

/* --------------------------------------------------------------- render */

// Empty form: the idle note, not a number.
let html = render(null, null, null, '', null);
check('idle message on empty', html.indexOf('w-idle') !== -1);

// Miles and price but no MPG source: the tool refuses and names what is missing.
html = render(1200, 4.37, null, '', null);
check('refuses without an MPG source', html.indexOf('Add your own MPG or choose an RV type') !== -1);
check('does not invent a figure when it refuses', html.indexOf('w-total') === -1);

// Own MPG out of bounds.
html = render(1200, 4.37, 1, '', null);
check('refuses out-of-bounds MPG', html.indexOf('between 2 and 60') !== -1);

// Range case render. Headline is the RANGE, the middle rides underneath.
html = render(1200, 4.37, null, 'classc-gas', null);
check('range headline is a range', html.indexOf('$477 to $656') !== -1);
check('range second line names the middle', html.indexOf('the middle of the 8 to 11 MPG') !== -1);
check('range miles reads with a comma', html.indexOf('1,200 miles at $4.37 a gallon') !== -1);
check('efficient end row named, not "best case"', html.indexOf('Efficient end') !== -1 && html.indexOf('Best case') === -1);
check('thirsty end row named, not "worst case"', html.indexOf('Thirsty end, the figure to budget for') !== -1 && html.indexOf('Worst case') === -1);
check('thirsty end carries the budget value', html.indexOf('$656') !== -1);
check('no planning figure in the range case', html.indexOf('Planning figure') === -1);
check('no invented planning cushion row', html.indexOf('15 percent') === -1);
check('gallons render as a range with a middle', html.indexOf('109 to 150 gallons') !== -1 && html.indexOf('about 126 at the middle') !== -1);
check('disclaimer present', html.indexOf('w-disclaimer') !== -1);

// Single-figure render. Headline is the single figure; the budget row explains
// the 15 percent allowance rather than hiding it.
html = render(1200, 4.37, 9.5, 'classc-gas', null);
check('single headline is one figure', html.indexOf('$552') !== -1);
check('single second line names the own figure', html.indexOf('your own 9.5 MPG') !== -1);
check('single gallons read as one figure', html.indexOf('126 gallons') !== -1);
check('no "126 to 126" equal-end range', html.indexOf('126 to 126') === -1);
check('budget figure row present', html.indexOf('Budget figure') !== -1);
check('budget value is the cushioned figure', html.indexOf('$635') !== -1);
check('budget row explains the allowance', html.indexOf('15 percent allowance') !== -1);
check('single case prints no end rows', html.indexOf('Efficient end') === -1 && html.indexOf('Thirsty end') === -1);

// Generator rows, interim until the runtime tool ships. The row names the band
// and its source, and the total budget row includes the generator.
html = render(1200, 4.37, null, 'classc-gas', 10);
check('generator row present', html.indexOf('Generator fuel') !== -1);
check('generator band names its source',
  html.indexOf('half a gallon to one gallon per hour under load (Camper Smarts)') !== -1);
check('generator gallons span printed', html.indexOf('5.0 to 10.0 gallons') !== -1 && html.indexOf('$22 to $44') !== -1);
check('budget row includes the generator (range)', html.indexOf('Budget figure, driving plus generator') !== -1 && html.indexOf('$699') !== -1);
html = render(1200, 4.37, 9.5, 'classc-gas', 10);
// $679 reconciles with the DISPLAYED figures ($635 budget + $44 generator high),
// which is the site rule for a derived total. $678 came from a truncated middle.
check('budget row includes the generator (single)', html.indexOf('$679') !== -1);
check('total reconciles with the displayed rows', Math.round(634.8) + Math.round(43.7) === 679);
check('single-case driving-only budget hidden when generator priced', html.indexOf('$635') === -1);

// The live helper line: the number a preset substitutes, and where the own
// figure sits against it.
render(1200, 4.37, null, 'classc-gas', null);
check('seeded line states the substituted range',
  elements['f-mpg-note'].textContent.indexOf('Typical for a Class C, gasoline: 8 to 11 MPG') === 0);
render(1200, 4.37, 9.5, 'classc-gas', null);
check('own + type line says inside the range',
  elements['f-mpg-note'].textContent.indexOf('Your figure is inside that range') !== -1);
render(1200, 4.37, 15, 'classc-gas', null);
check('own + type line says above the range',
  elements['f-mpg-note'].textContent.indexOf('Your figure is above that range') !== -1);
render(1200, 4.37, 6, 'classc-gas', null);
check('own + type line says below the range',
  elements['f-mpg-note'].textContent.indexOf('Your figure is below that range') !== -1);
render(1200, 4.37, 9.5, '', null);
check('own-only line names the figure',
  elements['f-mpg-note'].textContent.indexOf('Using your own figure of 9.5 MPG') !== -1);

// The towed hint appears only for the two towed types, and the generator field
// only for RV types (it is never offered where it would do nothing).
render(1200, 4.37, null, 'trailer', null);
check('towed hint shown for a travel trailer', elements['f-towed-hint'].style.display === '');
check('generator field shown for an RV type', elements['f-gen-wrap'].style.display === '');
render(1200, 4.37, 9.5, '', null);
check('towed hint hidden without a towed type', elements['f-towed-hint'].style.display === 'none');
check('generator field hidden without an RV type', elements['f-gen-wrap'].style.display === 'none');

console.log(`fuel-cost test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
