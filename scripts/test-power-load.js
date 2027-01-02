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
['sp', 'e-answer', 'e-gauge', 'e-say', 'e-appliances', 'e-result', 'e-bar', 'e-top'].forEach(id => {
  elements[id] = { id, innerHTML: '', className: '', addEventListener() {} };
});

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

// appliance sums: A/C 13.5k (1250/5000) + microwave (1500/1500) + water heater (1400/1400)
let s = RV.sumChecked([0, 2, 4]);
check('run sum 1250+1500+1400', s.run === 4150);
check('start sum uses max(start,run)', s.start === 5000 + 1500 + 1400);

let v = RV.verdict(30, [0, 2, 4]);
check('4,150 W on 30A is bad', v.level === 'bad' && v.budget === 3600 && v.run === 4150);
v = RV.verdict(50, [0, 2, 4]);
check('same load on 50A fits running, and is told about one half at start-up', v.level === 'warn' && v.head === 'Depends which half' && /7,900 W/.test(v.text));
check('small loads and no motor on 50A are green', RV.verdict(50, [4, 9]).level === 'ok');
v = RV.verdict(30, [0, 5]);
check('surge case warns', v.level === 'warn' && /start at once/.test(v.text));
v = RV.verdict(30, [4, 5]);
check('2,900 W on 30A (over 80 percent) warns for long runs', v.level === 'warn' && /80 percent/.test(v.text));
v = RV.verdict(50, [0, 1, 4, 5, 6]);
check('7,150 W on 50A warns that it needs both legs', v.level === 'warn' && /both legs/.test(v.text));
check('50A leg size is exported', RV.LEG_WATTS === 6000);
v = RV.verdict(50, [0, 1, 15]);
check('ACs and fridge on 50A: start is over one leg', v.start > RV.LEG_WATTS && v.run <= RV.LEG_WATTS);
check('ACs and fridge on 50A: warns, start may not fit one half', v.level === 'warn' && /one at a time/.test(v.text));
v = RV.verdict(50, [4, 5, 6, 11]);
check('5,900 W on 50A warns that one half would be over 80 percent', v.level === 'warn' && /80 percent/.test(v.text));
v = RV.verdict(30, [1, 4]);
check('surge warning keeps the 80 percent warning', /start at once/.test(v.text) && /80 percent/.test(v.text));
check('a load on 50A names what one leg has left', /one 6,000 W leg, that leg has 4,500 W to spare/.test(RV.verdict(50, [4, 9]).text));
check('two ACs on 50A are started one at a time', RV.verdict(50, [0, 1]).level === 'warn' && /one at a time/.test(RV.verdict(50, [0, 1]).text));
check('close to the limit still warns about kitchen outlets', /share one 15 or 20 amp/.test(RV.verdict(30, [2, 4]).text));
check('one big load has no outlet caution', !/share one/.test(RV.verdict(30, [12]).text));
check('nothing on is idle', RV.verdict(30, []).level === 'idle');

/* Dec 31, 2026: an air conditioner on a 15 amp outlet, and no promise about start-up. */
[[0], [1], [0, 9]].forEach(on => {
  v = RV.verdict(15, on);
  check('air conditioner on 15A is refused: ' + on, v.level === 'bad' && v.head === 'Not on a 15 amp outlet' && /20 amp breaker and 12 gauge wire/.test(v.text));
});
check('other loads on 15A are judged by the sum', RV.verdict(15, [3]).level === 'ok' && RV.verdict(15, [2]).level === 'warn');
/* Jan 1, 2027: the start load is Onan's, up to 4 times running. 15,000 BTU, converter and TV on 30 amps used to
   read "You are good. 0 W to spare". */
v = RV.verdict(30, [1, 7, 9]);
check('a big air conditioner, converter and TV on 30A is not green', v.level === 'warn' && !/ 0 W to spare/.test(v.text) && /Start the air conditioner first/.test(v.text));
[[0], [1]].forEach(on => [30, 50].forEach(s => {
  v = RV.verdict(s, on);
  check('one air conditioner alone on ' + s + 'A is fine, with the start named: ' + on, v.level === 'ok' && /Onan says 3 to 4 times/.test(v.text) && v.text.indexOf((on[0] ? '6,000' : '5,000') + ' W') !== -1);
}));
const everyPair = [];
[20, 30, 50].forEach(s => RV.APPLIANCES.forEach((x, i) => RV.APPLIANCES.forEach((y, j) => { if (i < j) everyPair.push([s, RV.verdict(s, [i, j])]); })));
check('no green pair with an air conditioner has under 300 W to spare at start-up', everyPair.every(p => p[1].level !== 'ok' || p[1].start < 5000 || (p[0] === 50 ? RV.LEG_WATTS : p[1].budget) - p[1].start >= 300));
check('one item alone is not told to start one at a time', !/one at a time/.test(RV.verdict(20, [0]).text) && /breaker can trip/.test(RV.verdict(20, [0]).text));
check('coffee maker and space heater get the shared breaker note', /share one 15 or 20 amp/.test(RV.verdict(30, [3, 5]).text));

// what the page draws
RV.set(15, [0]);
check('an air conditioner on 15A draws a red bar with no limit passed', elements['e-gauge'].innerHTML.indexOf('sp-gauge bad') !== -1 && elements['e-gauge'].innerHTML.indexOf('-550') === -1 && elements['e-gauge'].innerHTML.indexOf('1,800 W limit') !== -1);
RV.set(50, [0, 8]);
check('50A draws no combined 80 percent line', elements['e-gauge'].innerHTML.indexOf('<u') === -1);
RV.set(30, [0, 2, 4, 9]);
check('over the limit draws the limit inside the bar', elements['e-gauge'].innerHTML.indexOf('sp-limit') !== -1 && elements['e-gauge'].innerHTML.indexOf('650 W over') !== -1);
RV.set(30, [0, 8]);
check('AC and fridge on 30A', elements['e-answer'].innerHTML.indexOf('1,550') !== -1 && elements['e-say'].innerHTML.indexOf('Start the air conditioner first') !== -1);
RV.set(15, [0, 3]);
check('over budget draws the bad gauge and bar', elements['e-gauge'].innerHTML.indexOf('sp-gauge bad') !== -1 && elements['e-bar'].className === 'sz-bar bad');
check('every number lists its source', elements['e-result'].innerHTML.indexOf('Ask The RV Engineer') !== -1 && elements['e-result'].innerHTML.indexOf('Cummins') !== -1);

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
  /Ask The RV Engineer/.test(a[3]) && /Onan: 3 to 4 times/.test(a[3])));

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
