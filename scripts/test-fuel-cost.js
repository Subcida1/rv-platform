/* Fuel cost calculator test. Runs the page JS in a vm sandbox with a DOM stub,
   then checks the engine against hand-worked arithmetic AND the rendered output
   against the site's tool-page honesty rules. The render checks are the point:
   the defect class here (a headline taken from a spread, a budget row below the
   figure it sits under, an invented tank, a padded budget on a measured figure)
   is invisible in the source and obvious in the string a reader sees, so every
   rule below is pinned on the literal panel text for a known input. */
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
['f-distance', 'f-mpg', 'f-price', 'f-tank', 'f-type',
 'f-towed-hint', 'f-mpg-note', 'f-price-label', 'fuel-result'].forEach(id => {
  elements[id] = makeEl(id);
});

/* The price label is a REAL label: a leading text node followed by the
   required star span as a CHILD ELEMENT. The stub has to model that, or a bug
   that eats the star (writing the label with textContent) passes the tests.

   `textNode.v` is the label's own words. The star is a separate child element
   and is NOT derived from the text node: writing the whole label with
   textContent is what destroys it, so `hasStar` flips false when that happens,
   exactly as the star would vanish from the real markup. */
const labelTextNode = { v: 'Fuel price' };
const labelEl = elements['f-price-label'];
let labelHasStar = true;
labelEl.firstChild = {};
Object.defineProperty(labelEl.firstChild, 'nodeType', { value: 3 });
Object.defineProperty(labelEl.firstChild, 'nodeValue', {
  get() { return labelTextNode.v; },
  set(x) { labelTextNode.v = x; },
});
/* Reading textContent flattens the label: the words, then the star span if it
   is still there. Writing textContent replaces the WHOLE label, so the star
   child is gone. */
Object.defineProperty(labelEl, 'textContent', {
  get() { return labelTextNode.v + (labelHasStar ? '*' : ''); },
  set(x) { labelTextNode.v = String(x).replace(/\*$/, ''); labelHasStar = false; },
});
function priceLabelText() { return labelTextNode.v; }
function priceLabelStar() { return labelHasStar ? '*' : '(lost)'; }

/* A storage stub that behaves, so the remember-the-RV-facts path can run. */
const store = {};
const localStorageStub = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; },
};

const sandbox = {
  window: { localStorage: localStorageStub },
  document: { getElementById: id => elements[id] || null },
  console,
};
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/viz.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'assets/js/fuelcost.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVFuelCost;
check('test hooks exported', !!RV && typeof RV.compute === 'function');

function render(miles, price, own, type, tank) {
  elements['f-distance'].value = miles == null ? '' : String(miles);
  elements['f-price'].value = price == null ? '' : String(price);
  elements['f-mpg'].value = own == null ? '' : String(own);
  elements['f-type'].value = type == null ? '' : type;
  elements['f-tank'].value = tank == null ? '' : String(tank);
  elements['f-distance'].fire('input');
  elements['f-price'].fire('input');
  elements['f-mpg'].fire('input');
  elements['f-type'].fire('change');
  elements['f-tank'].fire('input');
  return elements['fuel-result'].innerHTML;
}

/* ---------------------------------------------------------------- engine */

// Range case. 1200 mi, $4.37, Class C gasoline (8-11).
//   low  = 1200/11*4.37 = 476.73   high = 1200/8*4.37 = 655.50
let r = RV.compute(1200, 4.37, null, 'classc-gas', null);
check('range case answers', r.ok === true && r.isRange === true);
check('range low cost', near(r.low, 1200 / 11 * 4.37));
check('range high cost', near(r.high, 1200 / 8 * 4.37));
check('range gallons', near(r.galLow, 1200 / 11) && near(r.galHigh, 1200 / 8));

// THE BUDGETING RULE. There is exactly one budget figure, and it is the top
// of the printed range. It can never sit below the figure printed above it.
check('budget is the high end, and nothing else', near(r.budget, r.high));
check('no padded budget exists', r.budgetWithGen === undefined);
Object.keys(RV.RANGES).forEach(t => {
  const q = RV.compute(1200, 4.37, null, t, null);
  check('budget equals the printed high end for ' + t, near(q.budget, q.high));
});

// Single-figure case: own MPG 9.5 gives ONE honest figure. The 15 percent
// padding is gone, so the answer is the arithmetic itself.
r = RV.compute(1200, 4.37, 9.5, 'classc-gas', null);
check('own MPG collapses the range', r.isRange === false && near(r.low, r.high));
check('own MPG answer is the plain arithmetic', near(r.high, 1200 / 9.5 * 4.37));
check('own MPG is not padded by 15 percent', !near(r.high, 1200 / 9.5 * 4.37 * 1.15));
check('own MPG wins over the preset', near(r.hi, 9.5));

// Own MPG with no type at all is still answerable (the measured figure leads).
r = RV.compute(1200, 4.37, 12, '', null);
check('own MPG alone answers', r.ok === true && r.isRange === false);

// Class A gas: 6-8.
r = RV.compute(1000, 5.0, null, 'classa-gas', null);
check('classA gas range bounds', near(r.lo, 6) && near(r.hi, 8) && near(r.high, 1000 / 6 * 5.0));

/* ------------------------------------------------------ fuel stops block */

// Hand worked. Tank 80, own MPG 8, miles 1400, price 3.50.
//   usable = 80 * 0.75 = 60 gallons
//   perStop = 60 * 8 = 480 miles
//   legs = ceil(1400/480) = 3, stops = 2
//   one stop buys 60 gallons -> 60 * 3.50 = $210
r = RV.compute(1400, 3.50, 8, '', 80);
check('stops: usable gallons', near(r.usable, 60));
check('stops: stop cost is exact arithmetic', near(r.stopCost, 60 * 3.50));
check('stops: count for a single MPG', r.stopsLow === 2 && r.stopsHigh === 2);
check('stops: not a range when the MPG is one figure', r.stopsIsRange === false);
check('stops: miles between stops', near(r.rangeHigh, 480) && near(r.rangeLow, 480));

// Range case. Class A diesel 7-10, tank 100, miles 1400.
//   usable 75; perStop at 10 = 750, at 7 = 525
//   legs at 750 = 2 -> 1 stop; legs at 525 = 3 -> 2 stops
r = RV.compute(1400, 3.50, null, 'classa-diesel', 100);
check('stops: range case usable gallons', near(r.usable, 75));
check('stops: range case stop count is a range', r.stopsLow === 1 && r.stopsHigh === 2);
check('stops: range case miles between stops', near(r.rangeHigh, 750) && near(r.rangeLow, 525));

// A trip that fits in one tank needs no stop.
r = RV.compute(400, 3.50, 8, '', 80);   // perStop 480 > 400
check('stops: a trip inside one tank needs none', r.stopsLow === 0 && r.stopsHigh === 0);

// No tank given: the block has nothing to say, and the engine does not guess.
r = RV.compute(1400, 3.50, 8, '', null);
check('stops: absent without a tank', r.stopCost === undefined && r.stopsLow === undefined);

// The bus figure is the Department of Energy's, so the note must not credit Camper Smarts.
elements['f-type'].value = 'bus'; elements['f-mpg'].value = ''; elements['f-type'].fire('change');
check('bus note names its own source', /Department of Energy/.test(elements['f-mpg-note'].textContent + elements['f-mpg-note'].innerHTML) &&
  !/Camper Smarts/.test(elements['f-mpg-note'].textContent + elements['f-mpg-note'].innerHTML));

/* ------------------------------------------------------------- refusals */

check('refuse with no miles', RV.compute(0, 4.37, null, 'classc-gas', null).reason === 'inputs');
check('refuse with no price', RV.compute(1200, null, null, 'classc-gas', null).reason === 'inputs');
check('refuse with no MPG source', RV.compute(1200, 4.37, null, '', null).reason === 'mpg');
check('a tank alone does not unlock a trip with no MPG', RV.compute(1200, 4.37, null, '', 80).reason === 'mpg');
check('refuse own MPG below 3', RV.compute(1200, 4.37, 2.4, '', null).reason === 'bounds');
check('refuse own MPG above 40', RV.compute(1200, 4.37, 45, 'classc-gas', null).reason === 'bounds');
check('MPG of exactly 3 is allowed', RV.compute(1200, 4.37, 3, '', null).ok === true);
check('MPG of exactly 40 is allowed', RV.compute(1200, 4.37, 40, '', null).ok === true);
check('refuse a tank below 5 gallons', RV.compute(1200, 4.37, 8, '', 4).reason === 'tank_bounds');
check('refuse a tank above 300 gallons', RV.compute(1200, 4.37, 8, '', 400).reason === 'tank_bounds');
check('a tank of exactly 5 is allowed', RV.compute(1200, 4.37, 8, '', 5).ok === true);
check('a tank of exactly 300 is allowed', RV.compute(1200, 4.37, 8, '', 300).ok === true);

/* -------------------------------------------- the car presets are gone */

['car', 'lighttruck', 'motorcycle'].forEach(t => {
  const q = RV.compute(1200, 4.37, null, t, null);
  check('car/light-truck/motorcycle no longer served: ' + t, q.ok === false && q.reason === 'mpg');
});

/* -------------------------------------------- the generator is gone */

check('no generator constant on the hooks', RV.GEN_LOW === undefined && RV.GEN_HIGH === undefined);
check('no cushion constant on the hooks', RV.CUSHION === undefined);

/* --------------------------------------------------------------- render */

// Empty form: the idle note, not a number.
let html = render(null, null, null, '', null);
check('idle message on empty', html.indexOf('Not yet') !== -1 && html.indexOf('$') === -1);

// Miles and price but no MPG source: the tool refuses and names what is missing.
html = render(1200, 4.37, null, '', null);
check('refuses without an MPG source', html.indexOf('Pick what you are driving') !== -1);
check('does not invent a figure when it refuses', html.indexOf('$') === -1);

// Only one of the two required inputs present: the idle line names the one
// that is actually absent.
html = render(1200, null, 8, '', null);
check('idle names the missing fuel price', html.indexOf('the fuel price') !== -1);
check('idle does not blame the miles when miles are present', html.indexOf('the miles and') === -1);
check('the opening trip is labeled an example', /id="vz-ex"[^>]*>Example/.test(fs.readFileSync(path.join(ROOT, 'tools/fuel-cost.html'), 'utf8')));

// Own MPG out of bounds.
html = render(1200, 4.37, 1, '', null);
check('refuses out-of-bounds MPG', html.indexOf('between 3 and 40') !== -1);

// Out-of-bounds tank.
html = render(1200, 4.37, 8, '', 400);
check('refuses out-of-bounds tank', html.indexOf('gallons between 5 and 300') !== -1);

// Range case render. Headline is the RANGE.
html = render(1200, 4.37, null, 'classc-gas', null);
check('range headline is a range', html.indexOf('$477 to $656') !== -1);
check('range second line names the typical range', html.indexOf('typical for a Class C, gasoline') !== -1);
check('range miles reads with a comma', html.indexOf('1,200 mi') !== -1);
check('the price it used is printed', html.indexOf('gallons at $4.37') !== -1);
check('the budget line is the high end, and names its miles per gallon', html.indexOf('<b>Budget $656</b>That is 8 miles per gallon') !== -1);
check('the obsolete efficient-end row is gone', html.indexOf('Efficient end') === -1);
check('the obsolete thirsty-end wording is gone', html.indexOf('Thirsty end') === -1);
check('no best/worst wording', html.indexOf('Best case') === -1 && html.indexOf('Worst case') === -1);
check('high end carries the top of the range', html.indexOf('$656') !== -1);
check('no budget row below the high end', (html.match(/Budget/g) || []).length === 1);
check('no invented planning cushion row', html.indexOf('15 percent') === -1);
check('no planning figure', html.indexOf('Planning figure') === -1);
check('gallons render as a range', html.indexOf('109 to 150 gallons') !== -1);
check('disclaimer present', html.indexOf('Driving fuel only') !== -1);

// Single-figure render. One figure, no padding, no end rows.
html = render(1200, 4.37, 9.5, 'classc-gas', null);
check('single headline is one figure', html.indexOf('$552') !== -1);
check('single second line names the own figure', html.indexOf('your 9.5 miles per gallon') !== -1);
check('single gallons read as one figure', html.indexOf('126 gallons') !== -1);
check('no "126 to 126" equal-end range', html.indexOf('126 to 126') === -1);
check('single case prints no range', html.indexOf(' to $') === -1);
check('single case pads nothing', html.indexOf('$635') === -1);
check('single case has no budget row', html.indexOf('Budget') === -1);

// The fuel stop block renders only with a tank, and reads honestly.
html = render(1400, 3.50, 8, '', 80);
check('fuel stop row present with a tank', html.indexOf('2 stops, about $210 each') !== -1);
check('fuel stop row names the reserve', html.indexOf('Keep a quarter') !== -1);
check('fuel stop row prices one stop', html.indexOf('Burn 60 gal, then fill up') !== -1);
check('one pump on the road for each stop', (html.match(/class="st"/g) || []).length === 2);
check('each pump says its mile', html.indexOf('480</div>') !== -1 && html.indexOf('960</div>') !== -1);
check('miles between stops row present', html.indexOf('Every 480 miles') !== -1);
html = render(1400, 3.50, 8, '', null);
check('no fuel stop rows without a tank', !/\d stops?/.test(html) && html.indexOf('class="st"') === -1);
check('no miles-between-stops row without a tank', html.indexOf('Every ') === -1);

// Range case: stops are a range, and the thirsty end is the higher count.
html = render(1400, 3.50, null, 'classa-diesel', 100);
check('range case: stops are a range, and the pumps are the higher count', html.indexOf('1 to 2 stops') !== -1 && (html.match(/class="st"/g) || []).length === 2);
html = render(400, 3.50, 8, '', 80);
check('a trip inside one tank says so', html.indexOf('No stops') !== -1 && html.indexOf('class="st"') === -1);

// No generator anywhere in the output, ever.
check('no generator row in the range render', html.indexOf('Generator') === -1);
check('no generator row in a single render', render(1200, 4.37, 9.5, 'classc-gas', null).indexOf('Generator') === -1);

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

// The price label follows the fuel the type implies, holds no price, and KEEPS
// its required star through every swap (the star is a child element, not text).
render(1200, 4.37, null, 'classa-diesel', null);
check('diesel type names the diesel price', priceLabelText() === 'Diesel price');
check('diesel label keeps the required star', priceLabelStar() === '*');
render(1200, 4.37, null, 'classc-gas', null);
check('gas type names the gasoline price', priceLabelText() === 'Gasoline price');
check('gas label keeps the required star', priceLabelStar() === '*');
render(1200, 4.37, null, 'trailer', null);
check('towed type names the tow vehicle', priceLabelText() === 'Your tow vehicle\'s fuel price');
check('towed label keeps the required star', priceLabelStar() === '*');
render(1200, 4.37, null, '', null);
check('no type keeps the neutral label', priceLabelText() === 'Fuel price');
check('neutral label keeps the required star', priceLabelStar() === '*');

// The towed hint appears only for the two towed types.
render(1200, 4.37, null, 'trailer', null);
check('towed hint shown for a travel trailer', elements['f-towed-hint'].style.display === '');
render(1200, 4.37, 9.5, '', null);
check('towed hint hidden without a towed type', elements['f-towed-hint'].style.display === 'none');

/* ------------------------------------------------- remembered RV facts */

// The three RV facts are written on change; the trip facts never are.
render(1400, 3.50, 8.5, 'classc-diesel', 100);
check('MPG remembered', store['rv-fuelcost'] && JSON.parse(store['rv-fuelcost'])['f-mpg'] === '8.5');
check('type remembered', JSON.parse(store['rv-fuelcost'])['f-type'] === 'classc-diesel');
check('tank remembered', JSON.parse(store['rv-fuelcost'])['f-tank'] === '100');
check('miles never stored', !('f-distance' in JSON.parse(store['rv-fuelcost'])));
check('price never stored', !('f-price' in JSON.parse(store['rv-fuelcost'])));

// Clearing a field clears its key.
elements['f-tank'].value = '';
elements['f-tank'].fire('input');
check('clearing a field clears its key', !('f-tank' in JSON.parse(store['rv-fuelcost'])));

/* ------------------------------------------------- the page's own copy */

const page = fs.readFileSync(path.join(ROOT, 'tools/fuel-cost.html'), 'utf8');
check('page has the tank field', page.indexOf('id="f-tank"') !== -1);
check('page has no generator field', page.indexOf('f-gen-hours') === -1 && page.indexOf('f-gen-wrap') === -1);
check('page never links a generator runtime tool', page.indexOf('generator-runtime') === -1);
/* The generator may still appear in the SHARED shell (the nav and footer carry
   an appliance-board finder and an electrical manuals link that both name one).
   What must never happen is a generator ROW or FIELD on this tool, so the check
   is scoped to the calculator and to the page's own prose. */
const bodyStart = page.indexOf('<main id="main">');
const bodyEnd = page.indexOf('<div id="site-footer"');
const body = page.slice(bodyStart, bodyEnd);
const proseStart = body.indexOf('<div class="prose">');
const forSprawl = body.indexOf('id="vz"');
const calculator = body.slice(forSprawl, proseStart);
check('the calculator carries no generator wording', calculator.toLowerCase().indexOf('generator') === -1);
check('the page prose mentions no generator burn band', body.slice(proseStart).toLowerCase().indexOf('generator') === -1);
check('page names the quarter tank reserve', page.indexOf('quarter tank as the reserve') !== -1);
check('page does not claim a 15 percent cushion', page.indexOf('15 percent') === -1);
check('page states the estimate caveat', page.indexOf('it covers driving fuel only') !== -1);

/* Jan 1, 2027: an MPG of 0, -9 or abc was dropped and the typical range used in its place. */
['0', '-9', 'abc'].forEach(x => {
  check('an MPG of ' + x + ' is named, not replaced by the range', render('1200', '4', x, 'classc-gas', '').indexOf('Miles per gallon has to be a number above zero') !== -1);
  check('a tank of ' + x + ' is named', render('1200', '4', '', 'classc-gas', x).indexOf('Fuel tank size has to be a number above zero') !== -1);
});
check('a blank MPG still uses the range', render('1200', '4', '', 'classc-gas', '').indexOf('Budget') !== -1);
check('a typed non-number distance is named', render('abc', '3.89', '10', '', '').indexOf('Miles has to be') !== -1);
check('a negative fuel price is named', render('1200', '-2', '10', '', '').indexOf('Fuel price has to be') !== -1);

console.log(`fuel-cost test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
