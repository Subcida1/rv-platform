#!/usr/bin/env node
/* The California directory map page: what it lists, in what order, for what the reader typed.
 * Runs the real finder.js (for its place resolver) and dirmap.js against the real California files. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

const document = {
  getElementById: () => null, querySelectorAll: () => [], querySelector: () => null,
  addEventListener() {}, body: { getAttribute: k => ({ 'data-state': 'CA', 'data-state-name': 'California' })[k] || null },
};
const sandbox = { window: {}, document, navigator: {}, console, location: { search: '' } };
sandbox.window.location = sandbox.location;
vm.createContext(sandbox);
for (const f of ['assets/js/coords-ca.js', 'assets/js/listings/listings-ca.js', 'assets/js/finder.js', 'assets/js/dirmap.js']) {
  vm.runInContext(read(f), sandbox, { filename: f });
}
const D = sandbox.window.RV_LISTINGS_CA, F = sandbox.window.RV_FINDER, M = sandbox.window.RVDirMap;
let bad = 0;
const ok = (c, l) => { console.log((c ? '  ok   ' : '  FAIL ') + l); if (!c) bad++; };

ok(!!F && !!M, 'finder.js exposes its resolver on a page without the card grid');
if (!F || !M) process.exit(1);

const all = M.pick(null, '', '');
ok(all.length === D.length, 'no filter lists every business (' + all.length + ')');
const mob = M.pick(null, 'mobile', '');
ok(mob.length > 0 && mob.every(r => r.x.t !== 'center'), 'comes to you leaves out shop-only');
const shop = M.pick(null, 'center', '');
ok(shop.length > 0 && shop.every(r => r.x.t !== 'mobile'), 'repair shop leaves out mobile-only');
for (const k of ['e', 'r']) {
  const got = M.pick(null, k, '');
  ok(got.length === D.filter(x => x[k]).length, 'filter ' + k + ' lists exactly the ' + got.length + ' flagged');
}
const at = M.read('Redding');
ok(at.user && at.user.town === 'redding', 'a town sorts');
const near = M.pick(at.user, '', '');
ok(near[0].d !== null && near[0].d < 3, 'nearest first: ' + near[0].x.n);
const placed = near.filter(r => !r.serves && r.d !== null).map(r => r.d);
ok(placed.every((d, i) => !i || d >= placed[i - 1]), 'distance only grows after the local ones');
ok(M.read('96001').user !== undefined, 'a ZIP sorts');
const named = M.read('boondock');
ok(!named.user && named.text === 'boondock', 'a business name is a name, not a town');
ok(M.pick(null, '', 'boondock').some(r => r.x.n === 'Boondock RV'), 'and finds that business');
ok(M.read('').user === undefined && M.read('').text === '', 'empty clears');
ok(D.every(x => !('evidence' in x)), 'provenance quotes do not ship');
ok(D.some(x => /^[A-Z][a-z]{2} 20\d\d$/.test(x.seen || '')), 'the month a record was checked ships');
const geo = fs.existsSync(path.join(ROOT, 'assets/geo/ca.json')) && JSON.parse(read('assets/geo/ca.json'));
ok(!!geo && geo.type === 'MultiLineString', 'the state line file exists');
if (geo) {
  const pts = geo.coordinates.flat();
  const lon = pts.map(p => p[0]), lat = pts.map(p => p[1]);
  ok(Math.abs(Math.min(...lon) + 124.41) < 0.05 && Math.abs(Math.max(...lon) + 114.13) < 0.05 &&
     Math.abs(Math.min(...lat) - 32.53) < 0.05 && Math.abs(Math.max(...lat) - 42.01) < 0.05, 'and spans California');
  ok(geo.coordinates.every(r => String(r[0]) === String(r[r.length - 1])), 'every ring closes');
  ok(read('assets/geo/ca.json').length < 80000, 'small enough to send to a phone');
}
ok(read('assets/js/dirmap.js').includes('assets/geo/'), 'the map loads it');
if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('dirmap: all checks passed');
