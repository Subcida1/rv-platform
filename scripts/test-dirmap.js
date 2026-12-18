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

ok(M.markerKind({ t: 'center', ll: [36, -121], addr: 'a' }) === 'shop', 'a confirmed shop gets a solid pin');
ok(M.markerKind({ t: 'both' }) === 'approx', 'an unconfirmed shop is hollow');
ok(M.markerKind({ t: 'center', addr: 'a' }) === 'approx', 'an address the geocoder could not place stays hollow');
ok(M.markerKind({ t: 'mobile' }) === 'mobile', 'a mobile business has its own marker, not a shop one');
ok(M.markerKind({ t: 'mobile', ll: [36, -121], addr: 'a' }) === 'mobile', 'even if a record carried an address');
ok(M.directions({ t: 'center', n: 'A & B', addr: '1 Elm St, Chico, CA 95926' }) ===
  'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('A & B, 1 Elm St, Chico, CA 95926'),
  'directions name the business and its address');
ok(M.directions({ t: 'center', n: 'A' }) === '', 'no address, no directions');
ok(M.directions({ t: 'mobile', n: 'A', addr: 'x' }) === '', 'nor for a mobile business');
W.RV_LISTINGS_CA = [{ n: 'Z', c: 'Redding', t: 'center', base: 'redding', addr: 'a', ll: [40.5, -122.3] }];
ok(M.pick(['CA'], null, '', '')[0].base[0] === 40.5, 'a confirmed shop sits at its own coordinates');
W.RV_LISTINGS_CA = CA;

const co = { city: { redding: [40.6, -122.4], weed: [41.4, -122.4] } };
const got = M.served({ base: 'redding', areas: ['weed', 'redding', 'nowhere'] }, co);
ok(got.length === 2 && got[0][0] === 40.6, 'coverage is each known town once, home first');
ok(M.served({ areas: ['nowhere'] }, co).length === 0, 'unknown towns are skipped');

ok(JSON.stringify(M.bounds([[40, -122], [41, -123], [39, -121]])) === '[[-123,39],[-121,41]]',
  'the map fits every shaded town');
ok(M.bounds([[40, -122]]) === null && M.bounds([]) === null, 'one town or none is nothing to fit');


const at = (id, t, x) => ({ r: { x: { id, t } }, p: { x, y: 0 } });
const shape = g => g.map(c => c.map(b => b.r.x.id).join('+')).join(' ');
const pts = [at('s1', 'center', 0), at('m1', 'mobile', 1), at('s2', 'both', 2), at('m2', 'mobile', 3), at('s3', 'center', 500)];
ok(shape(M.cluster(pts, '')) === 's1+m1+s2+m2 s3', 'markers close on screen share one bubble, whatever their kind');
ok(shape(M.cluster(pts, 'm1')) === 's1+s2+m2 m1 s3', 'the open business keeps its own marker');

ok(/dm-building/.test(M.icon('shop')) && !/dasharray/.test(M.icon('shop')), 'a shop is a building');
ok(/dm-building/.test(M.icon('approx')) && /dasharray/.test(M.icon('approx')), 'an unconfirmed shop is a dotted building');
ok(/dm-van/.test(M.icon('mobile')), 'a mobile business is a van');

const rco = { city: { 'san jose': [37.30, -121.85], novato: [38.08, -122.56], gilroy: [37.01, -121.58], fresno: [36.75, -119.77] } };
const sj = { t: 'mobile', base: 'san jose', areas: ['gilroy', 'novato'] };
const far = M.reach(sj, rco);
ok(!far.stated && far.miles > 60 && far.miles < 70, 'with no stated distance the circle reaches the farthest named town');
for (const d of ['Covers a 50-mile radius of town.', 'Mobile repair within 50 miles.', 'Travels up to 50 miles.',
  'A 50 mile standard service area.', 'Provides mobile service 50 miles in any direction from Waverly.']) {
  const got = M.reach(Object.assign({ d }, sj), rco);
  ok(got.stated && got.miles === 50, 'a stated distance wins: ' + d);
}
ok(!M.reach(Object.assign({ d: 'Winterizing limited to 20 miles from Alexandria.' }, sj), rco).stated,
  'a limit on one job is not their service radius');
ok(M.reach({ t: 'mobile', base: 'san jose', areas: ['fresno'] }, rco).miles === 75, 'a far town does not swamp the map');
ok(M.reach({ t: 'mobile', base: 'san jose' }, rco).miles === 8, 'a town alone gets a small circle');
ok(M.reach(Object.assign({}, sj, { t: 'center' }), rco) === null, 'a shop that does not travel has none');
const ring = M.ring([37.30, -121.85], 50);
ok(ring.length === 65 && String(ring[0]) === String(ring[64]), 'the circle is closed');
ok(Math.abs((ring[0][1] - 37.30) * 69.1 - 50) < 0.5, 'and as wide as it says');

ok(Math.abs(W.RV_COORDS_CA.city['mountain view'][0] - 37.4) < 0.1,
  'two places share a name: the city wins over the small one');
ok(/M3 22V3h18v19/.test(M.icon('shop')), 'the building has a flat roof, not a house gable');
ok(String(M.badges({ t: 'center', ll: [1, 1] })) === 'shop' && String(M.badges({ t: 'center' })) === 'approx', 'a listing carries its marker');
ok(String(M.badges({ t: 'mobile' })) === 'mobile', 'a mobile listing carries the van');
ok(String(M.badges({ t: 'both' })) === 'approx,mobile', 'a shop that also travels carries both');

// MARKERS STAY ON THEIR PLACES. Replays the zoomed-out map for California at every zoom from the
// whole state down to street level, in Web Mercator pixels as MapLibre draws them. Each bubble is
// drawn at its first business's own place with no pixel offset (dirmap.js passes none), so the
// check is that the bubbles never cover each other without being moved.
ok(!('clearSpot' in M), 'no marker is nudged off its place');
const merc = (lat, lon, z) => {
  const size = 512 * Math.pow(2, z), sin = Math.sin(lat * Math.PI / 180);
  return { x: (lon + 180) / 360 * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
};
const caRows = CA.map((x, i) => ({ x: Object.assign({ id: 'r' + i }, x), base: x.ll || (x.base ? W.RV_COORDS_CA.city[x.base] : null) }))
  .filter(r => r.base);
let crowded = 0, merged = 0;
for (let z = 5; z <= 12; z++) {
  const groups = M.cluster(caRows.map((r, i) => ({ i, r, p: merc(r.base[0], r.base[1], z) })), '');
  const seeds = groups.map(g => g[0].p);
  merged += caRows.length - groups.length;
  seeds.forEach((a, i) => seeds.forEach((b, j) => {
    if (i < j && Math.hypot(a.x - b.x, a.y - b.y) < M.CLUSTER_PX) crowded++;
  }));
}
ok(merged > 0 && crowded === 0, 'at every zoom from 5 to 12 no two markers cover each other, and none had to move');

// the count for each state on the country map sits inside that state, not in a lake or the sea
const inside = (pt, rings) => {
  let hit = false;
  rings.forEach(r => {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > pt[1]) !== (r[j][1] > pt[1])
        && pt[0] < (r[j][0] - r[i][0]) * (pt[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
    }
  });
  return hit;
};
const off = W.RV_DIR_STATES.filter(st => !st.p
  || !inside(st.p, JSON.parse(read('assets/geo/' + st.c.toLowerCase() + '.json')).coordinates));
ok(W.RV_DIR_STATES.length === 50 && off.length === 0,
  'every state count sits inside its state' + (off.length ? ': not ' + off.map(st => st.c).join(' ') : ''));

ok(CA.every(x => !('evidence' in x)), 'provenance quotes do not ship');
ok(fs.readdirSync(path.join(ROOT, 'assets/geo')).filter(f => f !== 'states.json').length === 50,
  'every state has an outline');

// The map outlines the state under its middle and opens the state tapped (states.json).
const shapes = JSON.parse(read('assets/geo/states.json')).features;
const codesIn = shapes.map(f => f.properties.c).sort().join(' ');
ok(codesIn === W.RV_DIR_STATES.map(st => st.c).sort().join(' '), 'the country map has one shape per state');
const ringsOf = f => [].concat(...f.geometry.coordinates);
const owner = pt => shapes.filter(f => inside(pt, ringsOf(f))).map(f => f.properties.c);
const wrong = W.RV_DIR_STATES.filter(st => owner(st.p).join() !== st.c);
ok(wrong.length === 0, 'a point inside each state is found in that state\'s shape and no other (the outlined state)'
  + (wrong.length ? ': not ' + wrong.map(st => st.c + '=' + owner(st.p).join('/')).join(' ') : ''));
ok(shapes.every(f => ringsOf(f).every(r => r.every(p => p[0] < -60 && p[0] > -180 && p[1] > 15 && p[1] < 72))),
  'no shape crosses the date line or leaves North America and Hawaii');
const pages = fs.readdirSync(path.join(ROOT, 'directory')).filter(f => f.endsWith('.html'));
ok(pages.length === 51 && pages.every(f => read('directory/' + f).includes('id="dm-map"')),
  'the hub and every state page carry the map');
if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('dirmap: all checks passed');
