#!/usr/bin/env node
/* The model finder on /manuals/forest-river: what a reader types, and which recalls show first.
 * Runs the real assets/js/brandhub.js on the real data file with a stubbed page. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const bad = [];
const ok = (name, cond, got) => { if (!cond) bad.push(name + (got === undefined ? '' : ', got ' + JSON.stringify(got))); };

const win = {};
vm.runInNewContext(read('assets/js/brandhub-data.js'), { window: win });
const D = win.BRANDHUB;
// The card for the loose propane tanks carries stop-use advice; every other card here does not.
const PROPANE = '24V929000';
for (const i of Object.keys(D.recalls)) D.recalls[i] = '<card ' + i + (i === PROPANE ? ' bh-warn' : '') + '>';

const byId = {};
const el = () => ({
  value: '', hidden: false, innerHTML: '', textContent: '', children: [], content: { children: [] }, style: {},
  classList: { toggle() {} }, setAttribute() {}, removeAttribute() {}, addEventListener() {},
  getAttribute: () => new Date().toISOString().slice(0, 10), blur() {}, focus() {}, select() {}, scrollIntoView() {},
});
const doc = { getElementById: (i) => (/^bh-o\d/.test(i) ? null : (byId[i] = byId[i] || el())), querySelector: el };
const loc = { hash: '', pathname: '/manuals/forest-river', search: '' };
const box = { window: { BRANDHUB: D }, document: doc, location: loc, scrollY: 0, scrollTo() {}, addEventListener() {},
  history: { replaceState() {}, pushState: (a, b, url) => { loc.hash = (url.match(/#.*/) || [''])[0]; } } };
vm.runInNewContext(read('assets/js/brandhub.js'), box);

const type = (q) => {
  byId['bh-q'].value = q; byId['bh-q'].oninput();
  const rows = [...byId['bh-list'].innerHTML.matchAll(/<b>([^<]*)<\/b><small>([^<]*)<\/small>/g)].map((m) => ({ n: m[1], about: m[2] }));
  const more = parseInt(byId['bh-count'].textContent, 10) || 0;
  return { rows, total: rows.length + more };
};
const open = (q) => { type(q); byId['bh-list'].onclick({ target: { closest: () => ({ dataset: { i: 0 } }) } }); return byId['bh-mine'].innerHTML; };
const count = (t) => D.models.filter((m) => m[1] === t).length;

// a motorhome class finds that class and nothing else
for (const [q, t, word] of [['class a', 'class-a', 'class a'], ['Class B', 'class-b', 'camper van'], ['class-c', 'class-c', 'class c'], ['classb', 'class-b', 'camper van'], ['class b+', 'class-b', 'camper van']]) {
  const r = type(q);
  ok('"' + q + '" finds every one', r.total === count(t), r.total);
  ok('"' + q + '" finds only that type', r.rows.length && r.rows.every((x) => x.about.includes(', ' + word + ', ')), r.rows[0]);
}
ok('"classic" is a name, not a class', type('classic').rows.every((x) => /Classic/.test(x.n)) && type('classic').total > 0);
// a year, a floorplan or another spelling still finds the model
for (const [q, want] of [['salem', 'Salem'], ['2021 salem', 'Salem'], ['Salem 2021', 'Salem'], ['r-pod 171', 'R-pod'], ['rpod', 'R-pod'], ['r pod', 'R-pod'],
  ['salem 27rkx', 'Salem'], ['2019 Salem 27RKX', 'Salem'], ['forest river rv salem', 'Salem'], ['gray wolf', 'Cherokee Grey Wolf'], ['grey wolf', 'Cherokee Grey Wolf']]) {
  const r = type(q);
  ok('"' + q + '" shows ' + want + ' first', r.rows[0] && r.rows[0].n === want, r.rows[0]);
}
ok('"5th wheel" finds every fifth wheel', type('5th wheel').total === count('fifth-wheel'), type('5th wheel').total);
// a number that is part of the name still narrows
ok('"isata 5" finds only Isata 5', type('isata 5').total > 0 && type('isata 5').rows.every((x) => x.n === 'Isata 5'), type('isata 5').rows);
for (const q of ['2021', '171', '!', 'zzzz', 'zzzz 171'])
  ok('"' + q + '" alone says no match', type(q).total === 0 && /No match/.test(byId['bh-list'].innerHTML), type(q).total);

// the manual's own year is named, and an older RV is sent to pick its year
const salem = open('salem');
ok('the button names the manual year', /Open the 2027 Salem Manual/.test(salem));
ok('an older Salem is told to pick its year', /Is yours older\? Pick your year on <a/.test(salem));
const fsx = open('salem fsx');
ok('a 2018 to 2020 line with no direct link is not told one year', /Pick Towable RVs, then your year and your model/.test(fsx) && !/Pick Towable RVs, then 20/.test(fsx));
const touring = open('vengeance touring truck');
ok('a one year line with no direct link names that year', /then 2019 and your model/.test(touring));

// stop-use advice comes first and is never behind "Show more"
const pod = open('r-pod');
const cards = [...pod.matchAll(/<card (\w+)/g)].map((m) => m[1]);
ok('the R-pod propane recall is in the data past the third', D.models.find((m) => m[0] === 'R-pod')[5].indexOf(PROPANE) >= 3);
ok('the R-pod propane recall shows first', cards[0] === PROPANE, cards);
ok('no R-pod recall is lost or doubled', cards.length === 6 && new Set(cards).size === 6, cards);
ok('three show and the rest fold', pod.split('<details class="bh-more">')[0].match(/<card /g).length === 3 && /Show 3 more/.test(pod));
for (const i of Object.keys(D.recalls)) D.recalls[i] = '<card ' + i + ' bh-warn>';
ok('with advice on all six, none fold', !/bh-more/.test(open('r-pod')));

console.log(bad.length ? 'FAIL  brand hub finder:\n  ' + bad.join('\n  ') : 'brand hub finder: all checks passed');
process.exit(bad.length ? 1 : 0);
