/* Watts-to-amps converter test. The load-budget half of this tool moved to
   tools/shore-power-load.html + assets/js/powerload.js on 2026-12-02; those
   assertions now live in scripts/test-power-load.js. This file checks only the
   conversion page: the math, the render path, and that the budget code and the
   appliance list are really gone from this engine. */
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
    options: [{ text: '' }], selectedIndex: 0,
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev) { (listeners[ev] || []).forEach(fn => fn()); },
  };
}
['e-volts', 'e-watts', 'e-amps', 'e-result'].forEach(id => { elements[id] = makeEl(id); });
elements['e-volts'].value = '120';

const sandbox = { window: {}, console };
sandbox.document = {
  getElementById: id => elements[id] || null,
  querySelectorAll: () => [],
};
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/wattsamps.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVWattsAmps;
check('test hooks exported', !!RV && typeof RV.compute === 'function');

// conversion math
check('1500W at 120V = 12.5A', RV.compute(1500, 120) === 12.5);
check('1500W at 240V = 6.25A', RV.compute(1500, 240) === 6.25);
check('1500W at 12V = 125A', RV.compute(1500, 12) === 125);

// render path: watts typed
elements['e-watts'].value = '1500';
elements['e-watts'].fire('input');
let html = elements['e-result'].innerHTML;
check('renders conversion total', html.indexOf('12.5') !== -1 && html.indexOf('w-total') !== -1);
check('names the unit it converted', html.indexOf('1500 watts') !== -1);

// render path: amps typed
elements['e-watts'].value = '';
elements['e-amps'].value = '30';
elements['e-amps'].fire('input');
html = elements['e-result'].innerHTML;
check('amps typed renders 3600 watts at 120V', html.indexOf('3600 watts') !== -1);

// nothing typed -> idle, no verdict
elements['e-amps'].value = '';
elements['e-amps'].fire('input');
html = elements['e-result'].innerHTML;
check('empty renders the idle line', html.indexOf('w-idle') !== -1);
check('converter never renders a verdict row', html.indexOf('v-row') === -1);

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

console.log(`watts-amps test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
