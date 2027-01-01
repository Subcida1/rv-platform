/* Watts-to-amps converter test: the math, the three voltage rows, the
   refusals, and that the budget code and the appliance list are really gone
   from this engine.

   The load-budget half of this tool moved to tools/shore-power-load.html +
   assets/js/powerload.js on 2026-12-02; those assertions now live in
   scripts/test-power-load.js.

   The voltage SELECT is gone as of the three-row slice: the converter prints
   120, 240 and 12 volts at once and there is no control to default. Four
   checks at the bottom exist to keep it gone, because a `selected` option is a
   default that changes the answer and that is the defect class this page just
   shed. */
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

// A DOM stub that models what this page really uses: two text inputs and the
// result host. It deliberately carries NO e-volts element, so an engine that
// still reached for the select would get null and be caught here.
const elements = {};
function makeEl(id) {
  const listeners = {};
  return {
    id, value: '', innerHTML: '',
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev) { (listeners[ev] || []).forEach(fn => fn()); },
  };
}
['e-watts', 'e-amps', 'e-result'].forEach(id => { elements[id] = makeEl(id); });

const sandbox = { window: {}, console };
sandbox.document = {
  getElementById: id => elements[id] || null,
  querySelectorAll: () => [],
};
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/viz.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'assets/js/wattsamps.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVWattsAmps;
check('test hooks exported', !!RV && typeof RV.compute === 'function');

// conversion math
check('1500W at 120V = 12.5A', RV.compute(1500, 120) === 12.5);
check('1500W at 240V = 6.25A', RV.compute(1500, 240) === 6.25);
check('1500W at 12V = 125A', RV.compute(1500, 12) === 125);

// several appliances at once: each keeps its own hours, DC adapter items skip the inverter loss
const t = RV.total([{ w: 40, h: 24, dc: true }, { w: 88, h: 2, dc: false }]);
check('stacked watts add up', t.w === 128);
check('stacked battery draw uses each item\'s hours and inverter loss', Math.abs(t.ah - (40 * 24 / 12 + 88 * 2 / 12 / 0.88)) < 1e-9);

// the three voltages are data, in the order an RVer meets them
check('three voltages, in order 120 / 240 / 12',
  JSON.stringify(RV.VOLTS.map(v => v[0])) === '[120,240,12]');

// render path: watts typed -> all three rows, naming the figure converted
elements['e-watts'].value = '1500';
elements['e-watts'].fire('input');
let html = elements['e-result'].innerHTML;
check('three rows rendered', (html.match(/class="r"/g) || []).length === 3);
check('names the figure it converted', html.indexOf('<b>1,500</b> <span>watts') !== -1);
check('120 V row shows 12.5 amps', html.indexOf('<b>12.5 amps</b><strong>120 volts</strong>') !== -1);
check('240 V row shows 6.25 amps', html.indexOf('<b>6.25 amps</b><strong>240 volts</strong>') !== -1);
check('12 V row shows 125 amps', html.indexOf('<b>125 amps</b><strong>12 volts</strong>') !== -1);
check('no wire bars, only the three answers', html.indexOf('<i style') === -1);
check('the inverter draw and the fire warning are on the page', html.indexOf('142 amps') !== -1 && html.indexOf('fire risk') !== -1);

// a big 12 V figure: the watts input prints grouped so it does not read as a serial number
elements['e-watts'].value = '12500';
elements['e-watts'].fire('input');
html = elements['e-result'].innerHTML;
check('12,500 W at 12 V = 1,041.67 A', html.indexOf('1,041.67 amps') !== -1);
check('the converted watts figure is grouped', html.indexOf('<b>12,500</b>') !== -1);

// render path: amps typed. The watts box is reset by hand here, which is what
// a paste or a page restore can leave behind: the refusal below has to catch it.
elements['e-watts'].value = '';
elements['e-amps'].value = '30';
elements['e-amps'].fire('input');
html = elements['e-result'].innerHTML;
check('names the amps it converted', html.indexOf('<b>30</b> <span>amps') !== -1);
check('30 A at 120 V = 3,600 W', html.indexOf('3,600 watts') !== -1);
check('30 A at 240 V = 7,200 W', html.indexOf('7,200 watts') !== -1);
check('30 A at 12 V = 360 W', html.indexOf('360 watts') !== -1);

// nothing typed -> idle, no rows, no verdict
elements['e-amps'].value = '';
elements['e-amps'].fire('input');
html = elements['e-result'].innerHTML;
check('empty renders the idle line', html.indexOf('Not yet') !== -1);
check('the idle state names all three voltages', html.indexOf('all three voltages') !== -1);
check('idle renders no rows', (html.match(/class="r"/g) || []).length === 0);
check('converter never renders a verdict row', html.indexOf('v-row') === -1);

// refusals, each naming what is wrong, and each rendering no rows
elements['e-watts'].value = '0';
elements['e-watts'].fire('input');
check('zero watts is refused by name',
  elements['e-result'].innerHTML.indexOf('Watts has to be a number above zero.') !== -1);
elements['e-watts'].value = '25000';
elements['e-watts'].fire('input');
check('watts over the ceiling are refused by name',
  elements['e-result'].innerHTML.indexOf('Check the watts. Enter 20,000 or less.') !== -1);
check('a refused figure renders no rows',
  (elements['e-result'].innerHTML.match(/class="r"/g) || []).length === 0);
/* Both boxes carrying a figure. Typing cannot produce this state: the input
   handler clears the other box. A paste, an autofill or a restored page can,
   and that arrives as a `change` with no `input`. The panel must refuse by
   name rather than silently converting one of the two.

   `lastTyped` is seeded to e-watts (the default the page ships), so with no
   typing in this run the box named is the amps box: the one that is stale
   relative to the page's own default. */
elements['e-watts'].value = '900';
elements['e-amps'].value = '900';
elements['e-amps'].fire('change');
check('both boxes filled is refused, not silently resolved',
  elements['e-result'].innerHTML.indexOf('Both boxes have a number.') !== -1);
check('the refusal names the box to clear, not just "one"',
  elements['e-result'].innerHTML.indexOf('Clear the amps box') !== -1);
check('the both-filled refusal renders no rows',
  (elements['e-result'].innerHTML.match(/class="r"/g) || []).length === 0);
check('a change event does not clear the box the reader pasted into',
  elements['e-amps'].value === '900');

/* Typing in one box clears the other, so the page never shows two
   figures at once and the note under the fields stays true. */
elements['e-amps'].value = '30';
elements['e-amps'].fire('input');
elements['e-watts'].value = '1500';
elements['e-watts'].fire('input');
check('typing watts clears the amps box', elements['e-amps'].value === '');
check('the cleared figure is the one converted',
  elements['e-result'].innerHTML.indexOf('<b>1,500</b> <span>watts') !== -1);
elements['e-amps'].value = '30';
elements['e-amps'].fire('input');
check('typing amps clears the watts box', elements['e-watts'].value === '');
check('amps typed after a watts figure names the amps',
  elements['e-result'].innerHTML.indexOf('<b>30</b> <span>amps') !== -1);

/* Jan 1, 2027: what a label copied into a box means. */
const boxes = (w, a) => { elements['e-watts'].value = w; elements['e-amps'].value = a || ''; return [RV.read('e-watts').v, RV.read('e-amps').v]; };
[['1500', 1500], ['1,500 W', 1500], ['1.5kW', 1500], ['1.5 k', 1500], ['12V 60W', 60], ['60 watts at 12 volts', 60], ['500 mW', 0.5], ['1500 VA', 1500], ['-5', -5], ['.5', 0.5]].forEach(c =>
  check('watts typed as ' + c[0], boxes(c[0])[0] === c[1]));
[['e-watts', '2.4 kWh'], ['e-watts', '13,500 BTU'], ['e-amps', '100Ah']].forEach(c => {
  elements['e-watts'].value = ''; elements['e-amps'].value = '';
  elements[c[0]].value = c[1]; elements[c[0]].fire('input');
  check(c[1] + ' is the wrong unit, not an answer', /That is not (watts|amps)/.test(elements['e-result'].innerHTML));
});
[['500mA', 0.5], ['500 milliamps', 0.5], ['12.5 A', 12.5], ['120V 10A', 10], ['30', 30]].forEach(c =>
  check('amps typed as ' + c[0], boxes('', c[0])[1] === c[1]));
['1500-1800', '1500 x 2', '7A', '120V'].forEach(x => { elements['e-amps'].value = ''; elements['e-watts'].value = x; elements['e-watts'].fire('input');
  check('watts typed as ' + x + ' are asked about, not converted', /Type (one number|the watts)/.test(elements['e-result'].innerHTML) && !/class="r"/.test(elements['e-result'].innerHTML)); });

/* One battery figure across the tools: 1,024 Wh from 100 Ah of lithium, 600 from lead-acid, 0.88 for the inverter. */
{
  const b = { window: {}, console, document: { getElementById: () => null } };
  vm.createContext(b);
  ['appliances.js', 'batteryruntime.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), b));
  const B = b.window.RVBatteryRuntime;
  check('battery figures match the battery runtime tool', Math.abs(B.bank('lithium', 'one', 1, 100).usable - RV.LITHIUM_WH) < 1e-6 && B.bank('lead', 'one', 1, 100).usable === RV.LEAD_WH && b.window.RVAppliances.INVERTER === RV.INVERTER_EFF);
}

/* The page with its tiles: the air conditioner and the battery line. */
{
  const el2 = {}, clicks = [];
  const tile = (name, w, h) => { const t = { attrs: { 'data-v': w, 'data-h': h, 'aria-pressed': 'false' }, querySelector: () => ({ textContent: name }), getAttribute: k => k in t.attrs ? t.attrs[k] : null, hasAttribute: k => k in t.attrs,
    setAttribute: (k, v) => { t.attrs[k] = v; }, addEventListener: (e, fn) => { t.click = fn; } }; return t; };
  const ac = tile('Air conditioner', '1250', '4'), dish = tile('Starlink dish', '100', '24');
  const d = { getElementById: id => /^e-(watts|amps|result|batt|hours|hl|breakers)$/.test(id) ? el2[id] || (el2[id] = makeEl(id)) : null, querySelectorAll: s => /data-h/.test(s) ? [ac, dish] : [] };
  const s2 = { window: {}, console, document: d };
  vm.createContext(s2);
  d.getElementById('e-hours').value = '24'; d.getElementById('e-watts');
  vm.runInContext(code, s2);
  const show = () => el2['e-watts'].fire('change');
  ac.click(); show();
  const bars = el2['e-breakers'].innerHTML.split('<div><p>');
  check('an air conditioner on 15 amps is refused, like the shore power tool', /15 amp breaker<\/b><span>Not for an air conditioner, 10\.4 A/.test(bars[1]) && /sp-gauge bad/.test(bars[1]) && /Fine/.test(bars[2]));
  check('and the answer says why', /Do not run an air conditioner from a 15 amp outlet\. Coleman-Mach/.test(el2['e-result'].innerHTML));
  ac.click(); dish.click(); show();
  check('a dish for a day is 2.7 lithium batteries, as battery runtime counts it', /2\.7 lithium batteries of 100 Ah, using 80 percent of each/.test(el2['e-batt'].innerHTML) && /about 1\.7 times the bank/.test(el2['e-batt'].innerHTML));
  check('with no air conditioner 15 amps is fine', /15 amp breaker<\/b><span>Fine/.test(el2['e-breakers'].innerHTML));
}

/* The split is real: this engine and this page must carry no budget code.
   If a future edit drags the appliance list or a service budget back in here,
   the two pages stop answering one question each and these fail. */
const engineSrc = fs.readFileSync(path.join(ROOT, 'assets/js/wattsamps.js'), 'utf8');
const pageSrc = fs.readFileSync(path.join(ROOT, 'tools/watts-to-amps.html'), 'utf8');
check('converter engine has no SERVICES budget', !/var\s+SERVICES\s*=/.test(engineSrc));
check('converter engine has no APPLIANCES list', !/var\s+APPLIANCES\s*=/.test(engineSrc));
check('converter engine names no AC_START_MULTIPLE', !/AC_START_MULTIPLE/.test(engineSrc));
check('converter page has no appliance host', pageSrc.indexOf('id="e-appliances"') === -1);
check('converter page has no hookup select', pageSrc.indexOf('id="e-service"') === -1);
check('converter page links to the load page', pageSrc.indexOf('/tools/shore-power-load') !== -1);

/* The voltage control is GONE and must stay gone. The select shipped a
   `selected` option, which is a default that changes the answer. */
check('the engine no longer reads e-volts', !/getElementById\(\s*['"]e-volts/.test(engineSrc));
check('the page has no voltage select', pageSrc.indexOf('id="e-volts"') === -1);
check('the page carries no selected option at all', pageSrc.indexOf('selected') === -1);

console.log(`watts-amps test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
