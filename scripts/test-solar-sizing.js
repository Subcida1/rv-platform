/* Solar sizing calculator test. vm sandbox with DOM stub. */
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
    id, value: '', innerHTML: '',
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev) { (listeners[ev] || []).forEach(fn => fn()); },
  };
}
['s-wh', 's-region', 's-result', 's-chem', 's-builder', 's-days', 's-roof'].forEach(id => { elements[id] = makeEl(id); });
elements['s-region'].value = '5.5';
elements['s-chem'].value = 'lifepo4';

const sandbox = { window: {}, console };
sandbox.document = { getElementById: id => elements[id] || null };
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/solarsizing.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVSolarSizing;
check('test hooks exported', !!RV && typeof RV.compute === 'function');
check('derate is 0.77', RV.DERATE === 0.77);

// Battle Born's own example: 2400 Wh at 4 PSH = 600 W raw
let r = RV.compute(2400, 4);
check('raw matches Battle Born example (600W)', Math.abs(r.raw - 600) < 1e-9);
check('derated = 600/0.77', Math.abs(r.derated - 600 / 0.77) < 1e-9);
check('margined = derated*1.25', Math.abs(r.margined - r.derated * 1.25) < 1e-9);

r = RV.compute(890, 4.5);
check('raw matches Renogy example (~198W)', Math.abs(r.raw - 890 / 4.5) < 1e-9);

/* THE ANSWER IS THREE LINES (2026-12-02). The page used to print six review rows; it now
   prints the hero number and three answers: panels, battery, controller. Everything the
   rows used to say moved into one collapsed how-this-is-figured block. */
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

/* The numbers. 2400 Wh at 5.5 PSH, lifepo4, 2 days:
   2400/5.5 = 436.4 W, /0.77 = 566.7, x1.25 = 708.4 -> 4 x 200 W.
   Bank: 2400 x 2 / 0.8 / 12.8 = 468.75 -> 470 Ah. Controller: 800 / 12.8 = 63 A. */
check('panel count is 4 x 200 W', html.indexOf('4 x 200 W') !== -1);
check('battery is 470 Ah', html.indexOf('470 Ah') !== -1);
check('battery names the chemistry', html.indexOf('lithium') !== -1);
check('controller rounds up to a standard 80 A', html.indexOf('80 A') !== -1);

// Region change recomputes.
elements['s-region'].value = '4.0';
elements['s-region'].fire('change');
check('region change recomputes', elements['s-result'].innerHTML.indexOf('w-total') !== -1);
elements['s-region'].value = '5.5';
elements['s-region'].fire('change');

// One day reads singular in the battery sub-line.
elements['s-days'].value = '1';
elements['s-days'].fire('change');
const oneDay = elements['s-result'].innerHTML;
check('one day reads singular', oneDay.indexOf('1 day with no sun') !== -1 && oneDay.indexOf('1 days') === -1);
elements['s-days'].value = '2';
elements['s-days'].fire('change');

// Lead-acid is 50% usable at 12.0 V: 2400 x 2 / 0.5 / 12 = 800 Ah.
elements['s-chem'].value = 'lead';
elements['s-chem'].fire('change');
check('lead-acid bank: 2400 Wh -> 800 Ah at 12.0 V / 50%', elements['s-result'].innerHTML.indexOf('800 Ah') !== -1);
elements['s-chem'].value = 'lifepo4';
elements['s-chem'].fire('change');

// THE APPLIANCE BUILDER renders its rows when the element is on the page.
const builderHtml = elements['s-builder'].innerHTML;
check('the builder renders its appliance rows', builderHtml.indexOf('Furnace fan') !== -1);
check('  with editable watts', builderHtml.indexOf('ldg-w') !== -1);
check('  and an hours box per row', builderHtml.indexOf('ldg-h') !== -1);

/* THE ROOF FIT. fit() is exported, and the roof rows render only when a roof figure is given.
   708 W needs about 38.9 sq ft at 5.5 sq ft per 100 W. */
check('fit() is exported', typeof RV.fit === 'function');
const fitBig = RV.fit(708, 80);
check('a big roof fits the array', fitBig.fits === true && fitBig.needSqft === 38.9);
const fitSmall = RV.fit(708, 20);
check('a small roof does not fit the array', fitSmall.fits === false && fitSmall.fitsWatts < 708);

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

console.log(`solar-sizing test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
