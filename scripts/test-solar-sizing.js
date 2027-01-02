/* Solar sizing arithmetic and place search. No DOM: the script stops before the page code. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function check(name, cond) { if (cond) passed++; else { failed++; console.log('FAIL: ' + name); } }
const sb = { window: {}, console, document: { getElementById: () => null } };
vm.createContext(sb);
for (const f of ['appliances.js', 'solarsizing.js', 'solarplaces.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), sb);
const S = sb.window.RVSolarSizing, D = sb.window.RVSolarPlaces;

const flat = Array(12).fill(5);
// 2400 Wh / 5 h / 0.77 x 1.25 = 779 W, so 4 panels of 200 W
check('panels', S.panelsFor([0], () => 2400, flat) === 4);
const sun = [1, 1, 1, 1, 1, 6, 6, 6, 1, 1, 1, 1];
check('worst month camped sets the size', S.panelsFor([6], () => 1000, sun) === 2 && S.panelsFor([6, 0], () => 1000, sun) === 9);
check('a month with no sun is left out, not divided by zero', S.panelsFor([0, 6], () => 1000, [0, 0, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0]) === 2);
check('made: 2 x 200 x 0.77 x 5', Math.abs(S.made(2, 5) - 1540) < 1e-9);
check('lithium bank 2400 Wh, 2 days', S.bankAh(2400, 2, 0) === 470);
check('lead-acid bank 2400 Wh, 2 days', S.bankAh(2400, 2, 1) === 800);
check('controller sizes', S.controller(1) === '20 A' && S.controller(4) === '80 A' && S.controller(5) === '100 A' && S.controller(8) === '2 x 100 A');
check('one 100 A controller may do up to 1,450 W, and the row says why it shows two', /1,400 W \/ 12 V = 117 A\. One may do/.test(S.controllerWhy(7)) && !/may do/.test(S.controllerWhy(8)) && S.controllerWhy(6) === '');
check('120 V is divided by 0.88, the battery tool\'s figure, 12 V is not', Math.abs(S.appWh({ w: 100, h: 4, inv: 1 }) - 400 / 0.88) < 1e-9 && sb.window.RVAppliances.INVERTER === 0.88 && S.appWh({ w: 100, h: 4, inv: 1, v12: true }) === 400);
const apps = [{ w4: [50, 0, 0, 0], h4: [8, 0, 0, 0], on: 1 }, { w: 30, h: 4, on: 1 }, { w: 99, h: 9, on: 0 }];
check('seasonal items only count in their season', S.dayUse(apps, 0) === 520 && S.dayUse(apps, 6) === 120);
check('furnace off in summer, vent fan on all year', S.APPS.find(a => a.n === 'Furnace fan').h4[2] === 0 && S.APPS.find(a => a.n === 'Roof vent fan').h4.every(h => h > 0));
check('steps T asked for', ['LED lights', 'Furnace fan', 'Roof vent fan'].every(n => S.APPS.find(a => a.n === n).step === 0.5) && S.APPS.find(a => a.n === 'Coffee maker').step === 1 / 6);
check('time words', S.hrs(1 / 6) === '10 min' && S.hrs(1) === '1 hour' && S.hrs(1.5) === '1 hr 30 min' && S.hrs(4) === '4 hours');

/* Jan 1, 2027: a figure the box could not read was dropped without a word. */
const rd = sb.window.RVAppliances.read;
check('watt-hours with units are read', ['2400', '2,400', '2.4 kWh', '2400 Wh/day', '2400Wh a day', '2400 watt-hours'].every(x => rd(x, 'wh') === 2400));
check('watts with units are read', rd('1.2kW', 'w') === 1200 && rd('60 W', 'w') === 60 && rd('60 watts', 'w') === 60 && rd('', 'w') === 0);
check('what is not one number is flagged, never counted as zero or its first digits', ['2400-3000', 'abc', '-5'].every(x => isNaN(rd(x, 'wh'))) && ['7A', '100-150', '12V', '2 kWh'].every(x => isNaN(rd(x, 'w'))));

const names = q => S.search(D, q, 8).map(r => r.name);
check('town by name', names('klamath, ca')[0] === 'Klamath, CA');
check('bigger place leads', names('portland')[0] === 'Portland, OR');
check('ZIP', names('95548').join() === 'ZIP 95548');
check('partial ZIP lists matches', names('955').length === 8);
check('two digits and junk find nothing', !names('95').length && !names('qqqqzz').length && !names('').length);
check('messy spellings match', names('moab utah')[0] === 'Moab, UT' && names('saint louis')[0] === 'St. Louis, MO' && names('winston salem')[0].indexOf('Winston-Salem') === 0 && names('coeur d\u2019alene')[0] === "Coeur d'Alene, ID" && names('espanola')[0] === 'Espa\u00f1ola, NM');
check('no name listed twice', new Set(names('san juan')).size === names('san juan').length);
const klamath = D.sun[S.search(D, 'klamath ca', 1)[0].cell];
check('Klamath sun is NASA POWER Dec 1.47, Jun 6.90', klamath[11] === 147 && klamath[5] === 690);
check('every place and ZIP has twelve real months', D.sun.every(m => m.length === 12 && m.every(v => v >= 0 && v < 1200)) && D.places.every(p => D.sun[p[1]]) && D.zips.length % 8 === 0);
const page = fs.readFileSync(path.join(ROOT, 'tools/solar-sizing.html'), 'utf8');
check('the page cites its sources', /NASA POWER/.test(page) && /Cummins/.test(page) && /Ask The RV Engineer/.test(page));
check('the page says how the inverter and controller are figured', /divided by 0\.88/.test(page) && !/add 15 percent for the inverter/.test(page) && /Renogy lists 1,300 watts and Victron 1,450/.test(page) && /id="s-wh-note"/.test(page));
check('wiring safety is on the page', /fuse or breaker/.test(page));
{
  const w = {};
  require('vm').runInNewContext(require('fs').readFileSync(require('path').join(__dirname, '../assets/js/appliances.js'), 'utf8'), { window: w });
  const set = w.RVAppliances.setHours;
  const own = { cat: 'Yours', h4: [1, 1, 1, 1] }, seasonal = { cat: 'Work', h4: [4, 3, 3, 3] };
  set(own, 2, 8); set(seasonal, 2, 8);
  const lap = { cat: 'Work', h4: [4, 3, 3, 3] };
  set(lap, 0, 3); set(lap, 0, 2.5);
  check('a seasonal row stays seasonal after its hours match', lap.h4.join() === '2.5,3,3,3');
  check('an edit to your own row counts in every season', own.h4.join() === '8,8,8,8');
  check('an edit to a seasonal row changes that season only', seasonal.h4.join() === '4,3,8,3');
}
/* The page itself, on a stand-in DOM: a season button has to change the rows and the total. */
{
  const els = {}, clicks = {};
  const el = id => els[id] || (els[id] = { id, value: '', innerHTML: '', style: {}, classList: { toggle() {} },
    addEventListener(type, fn) { if (type === 'click') clicks[id] = fn; },
    querySelectorAll: () => [], querySelector: () => null, getAttribute: () => null, setAttribute() {}, focus() {} });
  const w = { window: { RV_SEASON: 0 }, document: { getElementById: el } };
  vm.createContext(w);
  for (const f of ['appliances.js', 'solarsizing.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), w);
  const tap = (act, i) => { const b = { getAttribute: k => k === 'data-act' ? act : String(i) }; clicks.sz({ target: { closest: () => b } }); };
  const row = name => (els['sz-apps'].innerHTML.split('<div class="sz-app">').find(r => r.includes('<b>' + name)) || '').match(/<output>(.*?)<\/output>/)?.[1];
  const see = s => { tap('season', s); return [row('LED lights'), row('Furnace fan'), row('Roof vent fan'), els['sz-tot'].innerHTML]; };
  const winter = see(0), spring = see(1), summer = see(2), fall = see(3);
  check('winter rows', winter.slice(0, 3).join() === '6 hours,6 hours,1 hour');
  check('spring rows', spring.slice(0, 3).join() === '4 hr 30 min,2 hours,3 hours');
  check('summer rows', summer.slice(0, 3).join() === '3 hours,Off,8 hours');
  check('fall rows', fall.slice(0, 3).join() === '5 hours,2 hr 30 min,3 hours');
  check('every season button gives its own hours and total', new Set([winter[3], spring[3], summer[3], fall[3]]).size === 4 &&
    winter[3].startsWith('Winter') && spring[3].startsWith('Spring') && summer[3].startsWith('Summer') && fall[3].startsWith('Fall'));
  check('chosen season is marked in the four-season summary', (els['sz-seas'].innerHTML.match(/is-sel/g) || []).length === 1 && els['sz-seas'].innerHTML.includes('aria-current="true"'));
  check('water pump hours are 15, 15, 20 and 15 min by season', (() => {
    const want = ['15 min', '15 min', '20 min', '15 min'];
    return [0, 1, 2, 3].every(s => { tap('season', s); return row('Water pump') === want[s]; });
  })());
  /* Editing a seasonal row moves that season's stepper only; switching away and back keeps it. */
  tap('season', 0);
  const lessBtn = { getAttribute: k => k === 'data-act' ? 'less' : String(S.APPS.findIndex(a => a.n === 'Furnace fan')) };
  clicks.sz({ target: { closest: () => lessBtn } });   // 6 h -> 5.5 h in winter
  const afterEdit = see(2);
  const backWinter = see(0);
  check('season stepper edit stays in its own season', afterEdit[1] === 'Off' && backWinter[1] === '5 hr 30 min');
  /* Adding a chip whose current-season default is 0 gives one step in that season, never an Off row. */
  tap('add', S.APPS.findIndex(a => /^Air conditioner/.test(a.n)));
  check('air conditioner added in winter starts with one step, not Off', row('Air conditioner') === '30 min');
  tap('season', 2);
  check('air conditioner keeps its summer hours when revisited', row('Air conditioner') === '5 hours');
  tap('season', 0);
  check('air conditioner winter edit is remembered after visiting summer', row('Air conditioner') === '30 min');
  /* Dec 31, 2026: the size counts summer hours, so the winter row has to say so. */
  const acRow = () => els['sz-apps'].innerHTML.split('<div class="sz-app">').find(r => r.includes('<b>Air conditioner'));
  check('air conditioner row in winter names the summer hours that set the size', /The size counts 5 hours a day in summer/.test(acRow()));
  tap('season', 2);
  check('and says nothing extra in summer', !/The size counts/.test(acRow()));
  els['s-wh'].value = '2400-3000'; tap('season', 3);
  check('a typed daily figure that cannot be read is named', /Type one number, like 2400/.test(els['s-wh-note'].textContent) && /Fall adds up/.test(els['sz-tot'].innerHTML));
  els['s-wh'].value = '2.4 kWh'; tap('season', 3);
  check('2.4 kWh is used', els['s-wh-note'].textContent === '' && /2,400 Wh/.test(els['sz-tot'].innerHTML));
}
console.log(`solar-sizing test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
