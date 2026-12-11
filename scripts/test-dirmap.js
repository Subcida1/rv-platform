#!/usr/bin/env node
/* The directory map: what it lists, in what order, for what the reader typed, across state lines.
 * Runs the real dirmap.js against the real state files. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

const document = { getElementById: () => null, body: { getAttribute: () => null } };
const sandbox = { window: {}, document, navigator: {}, console, location: { search: '' } };
sandbox.window.location = sandbox.location;
vm.createContext(sandbox);
for (const f of ['assets/js/dir-states.js', 'assets/js/coords-ca.js', 'assets/js/listings/listings-ca.js',
  'assets/js/coords-wa.js', 'assets/js/listings/listings-wa.js', 'assets/js/coords-or.js',
  'assets/js/listings/listings-or.js', 'assets/js/dirmap.js']) {
  vm.runInContext(read(f), sandbox, { filename: f });
}
const W = sandbox.window, M = W.RVDirMap;
let bad = 0;
const ok = (c, l) => { console.log((c ? '  ok   ' : '  FAIL ') + l); if (!c) bad++; };

ok(W.RV_DIR_STATES.length === 50, 'the state list has fifty states');
ok(W.RV_DIR_STATES.every(s => s.b[0] < s.b[2] && s.b[2] - s.b[0] < 70), 'every state has a sane box');
ok(W.RV_DIR_STATES.every(s => s.a.every(n => W.RV_DIR_STATES.find(o => o.c === n).a.includes(s.c))),
  'neighbours agree in both directions');
const CA = W.RV_LISTINGS_CA;
const all = M.pick(['CA'], null, '', '');
ok(all.length === CA.length, 'no filter lists every business (' + all.length + ')');
ok(M.pick(['CA'], null, 'mobile', '').every(r => r.x.t !== 'center'), 'comes to you leaves out shop-only');
ok(M.pick(['CA'], null, 'center', '').every(r => r.x.t !== 'mobile'), 'repair shop leaves out mobile-only');
for (const k of ['e', 'r']) {
  const got = M.pick(['CA'], null, k, '');
  ok(got.length === CA.filter(x => x[k]).length, 'filter ' + k + ' lists exactly the ' + got.length + ' flagged');
}

const redding = M.point({ st: 'CA', name: 'Redding', zip: '' });
ok(redding && redding.town === 'redding', 'a town becomes a point');
const near = M.pick(['CA'], redding, '', '');
ok(near[0].serves && near[0].d < 3, 'local first: ' + near[0].x.n);
const rest = near.filter(r => !r.serves && r.d !== null).map(r => r.d);
ok(rest.every((d, i) => !i || d >= rest[i - 1]), 'distance only grows after the local ones');

const van = M.point({ st: 'WA', name: 'Vancouver', zip: '' });
const cross = M.pick(['WA', 'OR'], van, '', '');
ok(cross.some(r => r.st === 'OR' && r.d !== null && r.d < 30), 'nearby crosses the state line');
ok(cross.filter(r => r.st === 'OR').every(r => r.serves || r.d <= 150), 'but not the whole neighbouring state');

const place = (code, name) => ({ matches: [{ code, name }] });
W.RV_LOCATE = q => /redding/i.test(q) ? place('CA', 'Redding') : /boondock/i.test(q) ? place('CA', 'Boonville') : null;
const named = q => M.pick(['CA'], null, '', q).length > 0;
ok(M.read('Redding', 'CA', named, false).place.st === 'CA', 'an exact town is a place');
const b = M.read('boondock', 'CA', named, true);
ok(!b.place && b.text === 'boondock', 'a business name is a name, not a town');
ok(M.read('', 'CA', named, true).text === '', 'empty clears');

const box = [-123, 40, -122, 41];
const inBox = M.within(['CA'], box, null, '', '');
ok(inBox.length > 0 && inBox.every(r => r.base[1] >= box[0] && r.base[1] <= box[2] && r.base[0] >= box[1] && r.base[0] <= box[3]),
  'a map area lists only what is inside it (' + inBox.length + ')');
ok(M.within(['CA'], box, redding, '', '')[0].d < 3, 'inside an area the nearest to the reader leads');
ok(M.boxed(box).join() === 'CA', 'a map box names the states it touches');

ok(CA.every(x => !('evidence' in x)), 'provenance quotes do not ship');
ok(fs.readdirSync(path.join(ROOT, 'assets/geo')).length === 50, 'every state has an outline');
const pages = fs.readdirSync(path.join(ROOT, 'directory')).filter(f => f.endsWith('.html'));
ok(pages.length === 51 && pages.every(f => read('directory/' + f).includes('id="dm-map"')),
  'the hub and every state page carry the map');
if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('dirmap: all checks passed');
