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
['s-wh', 's-region', 's-result', 's-chem', 's-builder', 's-days', 's-psh', 's-roof'].forEach(id => { elements[id] = makeEl(id); });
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

// Renogy's example: 890 Wh at 4.5 PSH ~= 197.8 W raw
r = RV.compute(890, 4.5);
check('raw matches Renogy example (~198W)', Math.abs(r.raw - 890 / 4.5) < 1e-9);

// live render
elements['s-wh'].value = '2400';
elements['s-wh'].fire('input');
const html = elements['s-result'].innerHTML;
check('renders panel watts total', html.indexOf('w-total') !== -1);
check('renders formula row', html.indexOf('makers\' formula') !== -1 || html.indexOf('formula') !== -1);
check('renders derate row', html.indexOf('0.77') !== -1);
check('renders margin row', html.indexOf('margin') !== -1);
check('renders sanity check', html.indexOf('Sanity check') !== -1);
check('renders disclaimer', html.indexOf('w-disclaimer') !== -1);

// region change recomputes
elements['s-region'].value = '4.0';
elements['s-region'].fire('change');
check('region change recomputes', elements['s-result'].innerHTML.indexOf('4.0') !== -1);
elements['s-region'].value = '5.5';
elements['s-region'].fire('change');

// THE BATTERY BANK (quick wins #14, 2026-10-16). Renogy's method: Wh / volts = daily Ah,
// then / usable share. 2400 Wh at 12.8 V is 187.5 Ah a day; at 80% usable that is 234 Ah.
elements['s-wh'].value = '2400';
elements['s-wh'].fire('input');
let bankHtml = elements['s-result'].innerHTML;
check('renders the battery bank row', bankHtml.indexOf('Battery bank to carry this day') !== -1);
check('lithium bank: 2400 Wh -> 234 Ah at 12.8 V / 80%', bankHtml.indexOf('234 Ah') !== -1);
/* THE AUTONOMY CONTROL, 2026-11-02. The row used to be hard-coded at two days while its own
   sentence quoted Renogy's 2-to-3 range. It now reads the control, and one day has to read as
   "1 day" and not "1 days". */
check('renders the autonomy row', bankHtml.indexOf('of autonomy') !== -1);
const b2 = RV.compute(2400, 5.5, 2);
check('autonomy defaults to two days', bankHtml.indexOf(String(Math.round(234.375 * 2)) + ' Ah') !== -1);

/* THE SHOPPING ROWS derive from the same figures, so assert the arithmetic rather than a
   snapshot: whole panels up at 200 W, and the controller sized to the margined array. */
const panels200 = Math.ceil(b2.margined / 200);
// The controller is sized on the array AS BOUGHT (whole panels), not on the margined wattage:
// an independent review caught the two rows disagreeing, 800 W bought against 708 W margined.
const ampsBought = Math.ceil((panels200 * 200) / 12.8);
check('renders the panel count', bankHtml.indexOf('Panels to buy') !== -1);
check('panel count rounds up to whole panels', bankHtml.indexOf(panels200 + ' x 200 W') !== -1);
check('renders the controller amps', bankHtml.indexOf('Charge controller') !== -1);
check('controller sizes to the array as bought', bankHtml.indexOf(ampsBought + ' A') !== -1);

// The sanity row is computed against the reader's own bank, not a 100 Ah worked example.
check('sanity row carries the reader\'s ratio', bankHtml.indexOf('W per 100 Ah') !== -1);

/* ONE DAY HAS TO READ AS "1 DAY". The autonomy row interpolates a count into a sentence, which
   is the exact place a two-number sentence ships "1 days". */
elements['s-days'].value = '1';
elements['s-days'].fire('change');
const oneDay = elements['s-result'].innerHTML;
check('one day reads singular', oneDay.indexOf('For 1 day of autonomy') !== -1 && oneDay.indexOf('1 days') === -1);
elements['s-days'].value = '3';
elements['s-days'].fire('change');
check('three days multiplies the bank', elements['s-result'].innerHTML.indexOf(String(Math.round(234.375 * 3)) + ' Ah') !== -1);

// Lead-acid is 50% usable at 12.0 V: 2400 / 12 / 0.5 = 400 Ah.
elements['s-chem'].value = 'lead';
elements['s-chem'].fire('change');
bankHtml = elements['s-result'].innerHTML;
check('lead-acid bank: 2400 Wh -> 400 Ah at 12.0 V / 50%', bankHtml.indexOf('400 Ah') !== -1);

// THE APPLIANCE BUILDER renders its rows when the element is on the page.
const builderHtml = elements['s-builder'].innerHTML;
check('the builder renders its appliance rows', builderHtml.indexOf('Furnace fan') !== -1);
check('  with editable watts', builderHtml.indexOf('ldg-w') !== -1);
check('  and an hours box per row', builderHtml.indexOf('ldg-h') !== -1);

/* THE ROOF FIT (2026-12-02). fit() is exported and checks the array against roof space, and
   the roof rows render only when a roof figure is present. 2400 Wh at 5.5 PSH, lithium, two
   days: the margined figure is about 708 W, which needs about 39 sq ft at 5.5 sq ft per 100 W.
   An 80 sq ft roof fits it; a 20 sq ft roof does not, and the shortfall is named. */
check('fit() is exported', typeof RV.fit === 'function');
const fitBig = RV.fit(708, 80);
check('a big roof fits the array', fitBig.fits === true && fitBig.needSqft === 38.9);
const fitSmall = RV.fit(708, 20);
check('a small roof does not fit the array', fitSmall.fits === false && fitSmall.fitsWatts < 708);

elements['s-wh'].value = '2400';
elements['s-chem'].value = 'lifepo4';
elements['s-days'].value = '2';
elements['s-chem'].fire('change');

elements['s-roof'].value = '80';
elements['s-roof'].fire('input');
let roofHtml = elements['s-result'].innerHTML;
check('a fitting roof renders the green roof row', roofHtml.indexOf('Roof fit') !== -1 && roofHtml.indexOf('Fits') !== -1);

elements['s-roof'].value = '20';
elements['s-roof'].fire('input');
roofHtml = elements['s-result'].innerHTML;
check('a tight roof warns and names the shortfall', roofHtml.indexOf('W short') !== -1);
check('  and points at the honest next moves', roofHtml.indexOf('The honest next moves') !== -1);

/* With no roof figure the roof rows stay out, so the page does not nag an optional field. */
elements['s-roof'].value = '';
elements['s-roof'].fire('input');
check('no roof figure means no roof row', elements['s-result'].innerHTML.indexOf('Roof fit') === -1);

console.log(`solar-sizing test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
