/* Battery runtime arithmetic. No DOM: the script stops before the page code. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function check(name, cond) { if (cond) passed++; else { failed++; console.log('FAIL: ' + name); } }
const near = (a, b) => Math.abs(a - b) < 1e-6;
const sb = { window: {}, console, document: { getElementById: () => null } };
vm.createContext(sb);
for (const f of ['appliances.js', 'batteryruntime.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), sb);
const B = sb.window.RVBatteryRuntime;

// The bank
let b = B.bank('lead', 'one', 1, 100);
check('one 100 Ah AGM: 1,200 Wh, 600 usable', b.wh === 1200 && b.usable === 600);
b = B.bank('lithium', 'one', 1, 100);
check('one 100 Ah lithium: 1,280 Wh, 1,024 usable', near(b.wh, 1280) && near(b.usable, 1024) && b.volts === 12.8);
b = B.bank('lead', 'side', 3, 100);
check('three side by side add the Ah', b.ah === 300 && b.volts === 12 && b.usable === 1800);
b = B.bank('lead', 'chain', 2, 225);
check('a 6 V pair keeps the Ah: 225, not 450', b.ah === 225 && b.wh === 2700);
b = B.bank('lead', 'chain', 4, 225);
check('four 6 V are two pairs side by side', b.strings === 2 && b.ah === 450 && b.wh === 5400);

// What you run
const on = name => Object.assign({}, B.appsFor(3).find(a => a.n === name), { on: 1 });
const day = s => B.dayWh(B.appsFor(s));
check('winter asks more of the bank than summer for the furnace', B.appsFor(0).find(a => a.n === 'Furnace fan').h === 6 && B.appsFor(2).find(a => a.n === 'Furnace fan').h === 0);
check('pump hours are 15, 15, 20 and 15 min by season', [0, 1, 2, 3].every((s, i) => near(B.appsFor(s).find(a => a.n === 'Water pump').h, [15, 15, 20, 15][i] / 60)));
check('all four seasons give four different starting daily totals', new Set([0, 1, 2, 3].map(day)).size === 4);
check('fall starting list adds up', near(day(3), 35 * 24 + 30 * 5 + 85 * 2.5 + 30 * 3 + 80 * 0.25 + 25 * 3));
check('an outlet item is divided by 0.88', near(B.appWh(on('Television, 40 to 50 inch')), 100 * 3 / 0.88));
check('12 V items carry no inverter loss', B.appWh({ w: 60, h: 5 }) === 300);
check('coffee maker 10 min', near(B.appWh(on('Coffee maker')), 900 / 6 / 0.88));
check('an inverter left on is idle watts, all day', B.appWh(Object.assign(on('Inverter left switched on'), { w: 10 })) === 240);
check('steps T asked for', B.appsFor(3).every(a => !a.step || near(a.step, { 'Water pump': 1 / 12, 'Coffee maker': 1 / 6, Microwave: 1 / 12, 'Electric kettle': 1 / 12, 'Air fryer': 1 / 12, Blender: 1 / 12, 'Hand mixer': 1 / 12, 'Inkjet printer': 1 / 12 }[a.n] || 0.5)));

// Lead-acid gives less when pulled fast: more amps than a tenth of the Ah
const amps = B.steadyAmps(B.appsFor(3), 12);
check('starting list pulls 285 W / 12 V', near(amps, 285 / 12));
check('three 100 Ah lead-acid: fine. One: warned', !B.tooFast('lead', B.bank('lead', 'side', 3, 100), amps) && B.tooFast('lead', B.bank('lead', 'one', 1, 100), amps));
check('lithium is never warned', !B.tooFast('lithium', B.bank('lithium', 'one', 1, 20), amps));
check('coffee maker and microwave stay out of it, a television counts', B.steadyAmps([on('Coffee maker'), on('Microwave')], 12) === 0 && near(B.steadyAmps([on('Television, 40 to 50 inch')], 12), 100 / 0.88 / 12));

// Words
const said = d => B.lasts(d).join(' ');
check('days', said(1200 / 1191) === '1 day' && said(1.5) === '1.5 days' && said(1.1) === '1.1 days' && said(2) === '2 days');
check('days round down too', said(1.96) === '1.9 days' && said(9.97) === '9.9 days' && said(12.9) === '12 days' && said(1.04) === '1 day');
check('hours under a day, rounded down', said(0.5) === '12 hours' && said(23.8 / 24) === '23 hours' && said(7.55 / 24) === '7.5 hours' && said(1 / 24) === '1 hour');
check('minutes under an hour', said(0.5 / 24) === '30 minutes');
check('time words', B.hrs(1 / 6) === '10 min' && B.hrs(1.5) === '1 hr 30 min' && B.hrs(4) === '4 hours');

// The drawing has the right number of batteries, for every count the stepper allows
const cases = (h, n) => (B.diagram(h, n).match(/bt-case/g) || []).length;
check('drawn batteries match the count', cases('one', 1) === 1 && [2, 3, 4, 5, 6, 7, 8].every(n => cases('side', n) === n) && [2, 4, 6, 8].every(n => cases('chain', n) === n));
check('bank in words', B.bankWords('chain', 4) === '2 chains of two 6 V batteries, side by side' && B.bankWords('side', 3) === '3 batteries side by side');

const page = fs.readFileSync(path.join(ROOT, 'tools/battery-runtime.html'), 'utf8');
check('the page cites its sources', ['Battle Born', 'Renogy', 'Dakota Lithium', 'Victron', 'Cummins', 'Ask The RV Engineer'].every(s => page.includes(s)));
check('the page gives Battle Born\'s 32 degree charge limit, not the heated model\'s 25', /not take a charge under 32&deg;F/.test(page) && !/25&deg;F/.test(page));
check('the page says winter hours are for mild cold', /Winter hours are for mild cold/.test(page));
check('the answer ships in the page', /<b>10<\/b> <span>hours<\/span>/.test(page));

/* The page itself on a stand-in DOM: season buttons must change rows, total and battery time. */
{
  const els = {}, clicks = {}, typing = {};
  const el = id => els[id] || (els[id] = { id, value: '', innerHTML: '', textContent: '', style: {}, hidden: false,
    disabled: false, className: '', classList: { toggle() {} }, addEventListener(type, fn) { if (type === 'click') clicks[id] = fn; else if (type === 'input') typing[id] = fn; },
    querySelectorAll: () => [], querySelector: () => null, getAttribute: () => null, setAttribute() {}, focus() {} });
  const w = { window: { RV_SEASON: 0, localStorage: { getItem: () => null } }, document: { getElementById: el } };
  vm.createContext(w);
  for (const f of ['appliances.js', 'batteryruntime.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), w);
  const tap = (act, i) => { const b = { getAttribute: k => k === 'data-act' ? act : String(i) }; clicks.bt({ target: { closest: () => b } }); };
  const row = name => (els['bt-apps'].innerHTML.split('<div class="sz-app">').find(r => r.includes('<b>' + name)) || '').match(/<output>(.*?)<\/output>/)?.[1];
  const seen = [0, 1, 2, 3].map(s => { tap('season', s); return [row('LED lights'), row('Furnace fan'), els['bt-tot'].innerHTML, els['bt-answer'].innerHTML]; });
  check('battery page: all four seasons show their own rows', seen.map(s => s[0] + '|' + s[1]).join() === '6 hours|6 hours,4 hr 30 min|2 hours,3 hours|Off,5 hours|2 hr 30 min');
  check('battery page: total names the season and battery answer changes with season',
    seen.every((s, i) => s[2].startsWith(['Winter', 'Spring', 'Summer', 'Fall'][i])) && new Set(seen.map(s => s[2])).size === 4 && seen[0][3] !== seen[2][3]);
  /* Jan 1, 2027: 1280Wh was read as 1,280 Ah, and 1.2kW or 100-150 counted as nothing without a word. */
  const typeAh = v => typing.bt({ target: { id: 'b-ah', value: v, getAttribute: () => null } });
  typeAh('1280Wh');
  check('watt-hours in the Ah box get no answer', /That is watt-hours\. Type the Ah number/.test(els['bt-say'].innerHTML) && /<b>0<\/b>/.test(els['bt-answer'].innerHTML));
  typeAh('1280');
  check('a very big Ah number is asked about', /1,280 Ah is a lot for one battery/.test(els['bt-warn'].innerHTML));
  typeAh('100Ah');
  check('100Ah is read', /600 Wh/.test(els['bt-say'].innerHTML) && !/a lot for one battery/.test(els['bt-warn'].innerHTML));
  const own = B.appsFor(3).findIndex(a => a.n === 'Your own appliance'), small = {}, title = {};
  const rowStub = { querySelector: s => /small/.test(s) ? small : title };
  const typeW = v => typing.bt({ target: { id: '', value: v, getAttribute: k => k === 'data-field' ? 'w' : String(own), closest: () => rowStub } });
  tap('add', own);
  typeW('1.2kW');
  check('1.2kW is 1,200 watts', /^1,200 W/.test(small.textContent));
  typeW('100-150');
  check('a range in the watts box is named, not counted as zero in silence', /Type one number in watts/.test(small.textContent));
}
console.log(`battery-runtime test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
