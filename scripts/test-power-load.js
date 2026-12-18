/* Shore power load check test. The budget half of the old one-page tool, moved
   to tools/shore-power-load.html + assets/js/powerload.js on 2026-12-02. The
   case pins are the same numbers the pre-split engine produced, so a refactor
   that changes behavior fails here. Also guards the one air conditioner fact
   that must agree across the engine constant, the appliance rows, and the
   page prose. */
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
['e-service', 'e-result', 'e-appliances'].forEach(id => { elements[id] = makeEl(id); });
elements['e-service'].value = '30';

const boxes = [];
elements['e-appliances'].querySelectorAll = sel => sel === 'input[type="checkbox"]' ? boxes.slice() : [];

const sandbox = { window: {}, console };
sandbox.document = {
  getElementById: id => elements[id] || null,
  querySelectorAll: () => [],
};
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/powerload.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVShoreLoad;
check('test hooks exported', !!RV && typeof RV.budgetFor === 'function');

// service budgets
check('15A = 1800W', RV.budgetFor(15) === 1800);
check('20A = 2400W', RV.budgetFor(20) === 2400);
check('30A = 3600W', RV.budgetFor(30) === 3600);
check('50A = 12000W', RV.budgetFor(50) === 12000);

// appliance sums: A/C 13.5k (1250/2500) + microwave (1200/1200) + water heater (1400/1400)
let s = RV.sumChecked([0, 2, 4]);
check('run sum 1250+1200+1400', s.run === 3850);
check('start sum uses max(start,run)', s.start === 2500 + 1200 + 1400);

// over-budget verdict: 3850 > 3600 on 30A
[0, 2, 4].forEach(i => {
  boxes.push({ checked: true, getAttribute: () => String(i), addEventListener() {} });
});
elements['e-service'].fire('change');
let html = elements['e-result'].innerHTML;
check('renders service budget row', html.indexOf('3,600') !== -1);
check('renders over-budget bad verdict', html.indexOf('v-row bad') !== -1);
check('renders disclaimer', html.indexOf('w-disclaimer') !== -1);

// 50A service: same load fits
elements['e-service'].value = '50';
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
check('50A shows 12,000 budget', html.indexOf('12,000') !== -1);
check('50A load fits (ok verdict)', html.indexOf('v-row bad') === -1);

// surge warning case: A/C start 2500 + space heater 1500 = 4000 > 3600, run 2750 < 3600
boxes.length = 0;
[0, 5].forEach(i => {
  boxes.push({ checked: true, getAttribute: () => String(i), addEventListener() {} });
});
elements['e-service'].value = '30';
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
check('surge case renders warn verdict', html.indexOf('v-row warn') !== -1);

// Dec 18, 2026: 80 percent long-run band. AC 1,250 + microwave 1,200 + TV 100 = 2,550 on 30A:
// over 2,880? no. AC + fridge 500 + microwave 1,200 + TV 100 = 3,050 > 2,880, start 2500+1000+1200+100 = 4,800 (surge first).
// Use loads with no start surge: water heater 1,400 + coffee 1,200 + TV 100 = 2,700 (under) and + toaster? use 1400+1500 = 2,900.
boxes.length = 0;
[4, 5].forEach(i => {
  boxes.push({ checked: true, getAttribute: () => String(i), addEventListener() {} });
});
elements['e-service'].value = '30';
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
check('2,900 W on 30A (over 80 percent) warns for long runs', html.indexOf('v-row warn') !== -1 && html.indexOf('80 percent') !== -1);

// Dec 18, 2026: 50A legs. Both ACs 2,750 + water heater 1,400 + space heater 1,500 + hair dryer 1,500 = 7,150 > one leg.
boxes.length = 0;
[0, 1, 4, 5, 6].forEach(i => {
  boxes.push({ checked: true, getAttribute: () => String(i), addEventListener() {} });
});
elements['e-service'].value = '50';
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
check('7,150 W on 50A warns that it needs both legs', html.indexOf('v-row warn') !== -1 && html.indexOf('both legs') !== -1);
check('50A leg size is exported', RV.LEG_WATTS === 6000);

// Dec 18, 2026 re-verify: "even on one leg" only when the starting surge also fits one leg.
boxes.length = 0;
// Both ACs and the fridge: 3,250 W running fits one leg, but the 6,500 W start does not.
[0, 1, 8].forEach(i => {
  boxes.push({ checked: true, getAttribute: () => String(i), addEventListener() {} });
});
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
const acFridge = RV.sumChecked([0, 1, 8]);
check('ACs and fridge on 50A: start is over one leg', acFridge.start > RV.LEG_WATTS && acFridge.run <= RV.LEG_WATTS);
check('ACs and fridge on 50A: no "even on one leg" claim', html.indexOf('v-row ok') !== -1 && html.indexOf('even on one leg') === -1);
boxes.length = 0;
[0, 1].forEach(i => {
  boxes.push({ checked: true, getAttribute: () => String(i), addEventListener() {} });
});
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
check('both ACs alone on 50A (5,500 W start) still say even on one leg', html.indexOf('even on one leg') !== -1);

// nothing ticked -> no verdict, idle prompt
boxes.length = 0;
elements['e-service'].fire('change');
html = elements['e-result'].innerHTML;
check('nothing ticked renders idle, no verdict', html.indexOf('w-idle') !== -1 && html.indexOf('v-row') === -1);

/* The air conditioner start figure is one fact in three places, and they must
   agree. After the split these three live in powerload.js and shore-power-load.html. */
const engineSrc = fs.readFileSync(path.join(ROOT, 'assets/js/powerload.js'), 'utf8');
const pageSrc = fs.readFileSync(path.join(ROOT, 'tools/shore-power-load.html'), 'utf8');

const multMatch = engineSrc.match(/AC_START_MULTIPLE\s*=\s*(\d+)/);
check('engine declares AC_START_MULTIPLE', !!multMatch);
const MULT = multMatch ? parseInt(multMatch[1], 10) : 0;
check('AC_START_MULTIPLE is exported for the test', RV.AC_START_MULTIPLE === MULT);

const acRows = RV.APPLIANCES.filter(a => /air conditioner/i.test(a[0]));
check('two air conditioner rows in the engine', acRows.length === 2);
acRows.forEach(a => check(a[0] + ': start = running x ' + MULT, a[2] === a[1] * MULT));
check('13,500 BTU row still runs at 1,250 W',
  acRows.some(a => a[0].indexOf('13,500') === 0 && a[1] === 1250));
check('15,000 BTU row still runs at 1,500 W',
  acRows.some(a => a[0].indexOf('15,000') === 0 && a[1] === 1500));
acRows.forEach(a => check(a[0] + ': source note names Ask The RV Engineer',
  /Ask The RV Engineer/.test(a[3])));

const surgeBlock = pageSrc.match(/<h2>Starting surge[\s\S]*?<\/p>/);
check('page carries the starting surge section', !!surgeBlock);
const surgePara = surgeBlock ? surgeBlock[0] : '';
const multTokens = surgePara.match(/\b\d+x\b/g) || [];
check('prose states the multiplier it uses', multTokens.length > 0);
check('no multiplier in the prose disagrees with the engine constant',
  multTokens.every(t => t === MULT + 'x'));
const startWatts = (1250 * MULT).toLocaleString('en-US');
check('prose prints the start watts the 13,500 BTU row carries (' + startWatts + ')',
  surgePara.indexOf(startWatts) !== -1);
check('the old "2,500 or more" phrase is gone', surgePara.indexOf('2,500 or more') === -1);

// the load page links back to the converter
check('load page links to the converter', pageSrc.indexOf('/tools/watts-to-amps') !== -1);

console.log(`power-load test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
