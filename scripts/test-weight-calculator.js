#!/usr/bin/env node
/* The towing tool's math (assets/js/towcheck.js), including a random sweep against arithmetic
   written separately here. Run: node scripts/test-weight-calculator.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const T = require('../assets/js/towcheck.js');
const { calc, GROUPS } = T;
const EXAMPLE = {
  tt: { payload: 1700, tgvwr: 7050, curb: 5350, tow: 11000, gcwr: 16500, dry: 7200, rgvwr: 9400, gear: 800, people: 1040 },
  fw: { payload: 3200, tgvwr: 10000, curb: 6800, tow: 14000, gcwr: 22000, dry: 8800, rgvwr: 11400, gear: 800, people: 700 },
  tc: { payload: 4300, tgvwr: 12000, curb: 7700, cdry: 2800, cgear: 400, people: 500 },
  mh: { mgvwr: 26000, mload: 23300, mgcwr: 33000, hitch: 7000, car: 4300, mtongue: 0 }
};
const by = (r, name) => r.limits.find(l => l.name === name);
const set = (type, o) => calc(type, Object.assign({}, EXAMPLE[type], o));

/* the four examples */
assert.strictEqual(calc('tt', EXAMPLE.tt).level, 'bad');
assert.strictEqual(calc('tt', EXAMPLE.tt).limits[0].status, 'Over by 300 lb');
assert.strictEqual(calc('mh', EXAMPLE.mh).level, 'ok');

/* no all-clear while anything required is missing, for every type and every required box */
for (const type of Object.keys(GROUPS)) {
  assert.strictEqual(calc(type, {}).level, 'none');
  const fields = GROUPS[type].flatMap(g => g[1]).filter(k => k !== 'tongue');
  for (const k of fields) {
    for (const bad of ['', 'abc', '-5']) {
      const r = set(type, { [k]: bad });
      assert(r.level !== 'ok' && r.level !== 'warn', type + ' ' + k + ' "' + bad + '" gave ' + r.level);
    }
  }
}
/* zero is a real answer for people and gear only */
assert.strictEqual(set('mh', { car: '0' }).level, 'none');
assert(by(set('tt', { gear: '0', people: '0' }), 'Towing').level !== 'none');

/* typed formats */
assert.strictEqual(T.parse('1,200 lbs'), 1200);
assert(Number.isNaN(T.parse('1.2.3')));

/* exactly at a rating is not over; one pound past is */
assert.strictEqual(by(set('tt', { tow: '8000', dry: '7200', gear: '800' }), 'Towing').level, 'warn');
assert.strictEqual(by(set('tt', { tow: '7999' }), 'Towing').status, 'Over by 1 lb');

/* a weighed hitch weight replaces the estimate, a wild one is refused */
assert(by(set('tt', { tongue: '600' }), 'Cargo on the truck').detail.startsWith('1,640 lb'));
const wild = set('tt', { payload: 9000, tgvwr: 20000, tow: 20000, gcwr: 40000, rgvwr: 12000, tongue: '50' });
assert.strictEqual(wild.level, 'none');
assert(wild.notes.tongue);

/* a trailer on a motorhome puts its hitch weight on the motorhome */
assert(by(set('mh', { mtongue: '500' }), 'Motorhome weight').detail.startsWith('23,800 lb'));
assert.strictEqual(set('mh', { mtongue: 'x' }).level, 'none');

/* random trailers against separate arithmetic */
let seed = 7, checked = 0;
const rnd = (a, b) => { seed = (seed * 48271) % 2147483647; return a + seed % (b - a); };
for (let i = 0; i < 4000; i++) {
  const type = i % 2 ? 'fw' : 'tt';
  const v = { payload: rnd(900, 6000), tgvwr: rnd(6000, 14000), curb: rnd(4500, 9000), tow: rnd(4000, 20000),
    gcwr: rnd(10000, 30000), dry: rnd(2000, 14000), rgvwr: rnd(3000, 17000), gear: rnd(0, 2000), people: rnd(0, 1500) };
  const load = v.dry + v.gear, pin = load * (type === 'fw' ? 0.2 : 0.12);
  const rows = [[pin + v.people, v.payload, 80], [v.curb + pin + v.people, v.tgvwr, 90], [load, v.tow, 80],
    [v.curb + v.people + load, v.gcwr, 90], [load, v.rgvwr, 90]];
  const typo = v.curb < v.tgvwr * 0.4 || v.payload >= v.tgvwr || v.payload > v.tgvwr - v.curb + 750 || v.dry > v.rgvwr || v.dry < v.rgvwr * 0.4;
  if (typo) { assert(!['ok', 'warn'].includes(calc(type, v).level), JSON.stringify(v)); continue; }
  const extra = load * (type === 'fw' ? 0.05 : 0.03);
  const over = rows.some(r => r[0] > r[1]), tight = rows.slice(0, 2).some(r => r[0] + extra > r[1]);
  const want = over ? 'bad' : tight || rows.some(r => r[0] / r[1] * 100 > r[2]) ? 'warn' : 'ok';
  assert.strictEqual(calc(type, v).level, want, type + ' ' + JSON.stringify(v));
  checked++;
}

assert(checked > 500, 'only ' + checked);

/* the review's false all-clears */
const fw = { payload: 3200, tgvwr: 11000, curb: 7800, tow: 14000, gcwr: 24000, dry: 11000, rgvwr: 14000, gear: 1000, people: 0 };
assert.strictEqual(calc('fw', Object.assign({}, fw, { people: 700 })).verdict, 'Too close to call');
assert.strictEqual(set('mh', { mload: 25700, mtongue: '' }).level, 'none');
assert.strictEqual(set('mh', { mload: 25700, mtongue: 500 }).level, 'bad');
const light = { payload: 3000, tgvwr: 10000, curb: 6000, tow: 14000, gcwr: 22000, dry: 6500, rgvwr: 10000, gear: 1000, people: 500, tongue: 400 };
assert.strictEqual(calc('tt', light).verdict, 'Not yet. The hitch is too light');
assert.strictEqual(set('tt', { payload: 17000 }).limits.find(l => l.name === 'Cargo on the truck').level, 'none');
assert(set('tt', { dry: 700 }).notes.dry);
for (const [type, o] of [['mh', { mload: 2330 }], ['mh', { mtongue: 5 }], ['tc', { cdry: 280 }], ['tc', { curb: 500 }]]) {
  assert.strictEqual(set(type, o).level, 'none', type + JSON.stringify(o));
}

const page = fs.readFileSync(path.join(__dirname, '..', 'tools/weight-calculator.html'), 'utf8');
for (const s of ['assets/js/towcheck.js', 'assets/css/tow.css', 'id="tow"', 'id="scales"', 'id="tw-verdict"']) assert(page.includes(s), s);
console.log('  ok   towing math and page');
