#!/usr/bin/env node
/* Food storage trip packer: data, placing rules and saved state.
   Run: node scripts/test-food-storage.js */
let failed = 0;
function check(name, cond) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name);
}

const D = require('../assets/js/foodstorage-data.js');
const by = id => D.FOODS.find(f => f.id === id);
check('38 foods, unique ids', D.FOODS.length === 38 && new Set(D.FOODS.map(f => f.id)).size === 38);
check('every day figure has a source', D.FOODS.every(f => !f.days || D.SOURCES[f.source]));
check('chicken', by('raw-chicken').days.join() === '1,2' && by('raw-chicken').spots[0] === 'bottom');
check('eggs', by('eggs').days.join() === '21,35' && !by('eggs').freezable);
check('no dairy figures', ['milk','cheese','butter','yogurt','cream-cheese'].every(i => by(i).days === null));
check('cold food never in pantry', D.FOODS.filter(f => f.rawMeat || f.group === 'dairy').every(f => !f.spots.includes('pantry')));
check('no banned characters or words', !/[\u2013\u2014\u00b7\u2212]|\brigs?\b|\bsafe\b/i.test(JSON.stringify(D.FOODS)));

check('every food has real package sizes', D.FOODS.every(f => f.sizes.length >= 2 && f.sizes.every(z => z.label && z.cuin > 0)));
check('milk comes as a half gallon and a gallon', ['Half gallon','Gallon'].every(l => by('milk').sizes.some(z => z.label === l)));
check('fridge presets cover all three types', ['absorption','compressor','residential'].every(t => D.FRIDGES.some(f => f.type === t)));
check('published splits kept', D.FRIDGES.some(f => f.fridge === 8.4 && f.freezer === 3.6 && !f.estimated));

const E = require('../assets/js/foodstorage-engine.js');
const base = { fridge: 5.8, freezer: 2.2, cooler: 0, pantry: 2, pantrySize: 2, days: 2 };
const L = (...ids) => ids.map(id => ({ id, size: 0, count: 1 }));
const where = (r, id) => (r.spots.find(s => s.items.some(i => i.id === id)) || {}).id;
const placed = (r, id) => r.spots.reduce((n, s) => n + s.items.filter(i => i.id === id).reduce((m, i) => m + i.count, 0), 0);
const left = (r, id) => r.unplaced.filter(u => u.id === id).reduce((n, u) => n + u.count, 0);
check('raw meat lowest', where(E.plan({...base, days: 1}, L('raw-chicken','milk')), 'raw-chicken') === 'bottom');
check('ready food off the meat shelf', where(E.plan(base, L('raw-chicken','leftovers')), 'leftovers') !== 'bottom');
check('long trip freezes chicken', where(E.plan({...base, days: 10}, L('raw-chicken')), 'raw-chicken') === 'freezer');
check('long trip, no freezer, flagged', E.plan({...base, days: 10, freezer: 0}, L('raw-chicken')).problems.some(p => p.ids.includes('raw-chicken')));
const op = E.plan(base, L('onions','potatoes'));
check('onions apart from potatoes', where(op, 'onions') !== where(op, 'potatoes'));
check('one pantry spot reports it once', E.plan({...base, pantry: 1}, L('onions','potatoes')).problems.filter(p => p.ids.includes('onions') && p.ids.includes('potatoes')).length === 1);
const many = E.plan({...base, fridge: 3}, [{ id: 'milk', size: 1, count: 8 }]);
check('packages spread over shelves, none vanish', placed(many, 'milk') + left(many, 'milk') === 8 && many.spots.filter(s => s.items.length).length > 1 && left(many, 'milk') > 0);
check('overfull says so', many.fill.fridge.level === 'full');
check('used never passes capacity', many.spots.every(s => s.used <= s.cap));
check('fill is in cubic feet', E.plan(base, L('milk')).fill.fridge.cap > 3 && E.plan(base, L('milk')).fill.fridge.cap < 4.5);
check('no freezer, no freezer meter', E.plan({...base, freezer: 0}, []).fill.freezer === null);
check('a bigger package takes more room', E.plan(base, [{id:'milk',size:1,count:1}]).fill.fridge.used > E.plan(base, [{id:'milk',size:0,count:1}]).fill.fridge.used);
check('order independent', JSON.stringify(E.plan(base, L('milk','raw-beef'))) === JSON.stringify(E.plan(base, L('raw-beef','milk'))));
check('unknown id ignored', E.plan(base, L('nope')).unplaced.length === 0);

const A = require('../assets/js/foodstorage.js');
check('corrupt save starts clean', A.load('{oops').list.length === 0);
check('old shape starts clean', A.load('[1,2]').setup.fridge === D.FRIDGES[1].fridge);
check('removed food dropped', A.load(JSON.stringify({ list: [{id:'gone'},{id:'eggs',size:1,count:2,at:5}] })).list.map(i => i.id).join() === 'eggs');
check('bad numbers repaired', (() => { const s = A.load(JSON.stringify({ setup: { fridge: -3, pantry: 99, days: 'x' }, list: [{id:'eggs',size:9,count:-1}] })); return s.setup.fridge === D.FRIDGES[1].fridge && s.setup.pantry === 2 && s.setup.days === 7 && s.list[0].size === 0 && s.list[0].count === 1; })());

// Review fixes: clocks, kept placement, one package at a time.
const DAY = 864e5, rv = { fridge: 5.8, freezer: 2.2, cooler: 0, pantry: 2, pantrySize: 2, days: 3 };
const at = (r, id) => r.spots.filter(s => s.items.some(i => i.id === id)).map(s => s.id);
check('limit of 2 days reads last day at 47h', A.daysLeft(0, 2, 47 * DAY / 24) === 1);
check('and is past at 48h', A.daysLeft(0, 2, 2 * DAY) === 0);
check('pork freezes when the trip passes its shorter figure', at(E.plan(Object.assign({}, rv, { days: 5 }), [{ id: 'pork-chops', size: 0, count: 1 }]), 'pork-chops').join() === 'freezer');
check('food kept fresh is never moved into the freezer', !at(E.plan(rv, [{ id: 'raw-chicken', size: 0, count: 1, froze: 0, held: 1 }]), 'raw-chicken').includes('freezer'));
check('food kept frozen stays frozen on a short trip', at(E.plan(Object.assign({}, rv, { days: 1 }), [{ id: 'raw-beef', size: 0, count: 1, froze: 1, held: 1 }]), 'raw-beef').join() === 'freezer');
check('frozen food keeps its room ahead of newer food', at(E.plan(Object.assign({}, rv, { freezer: 0.1 }), [{ id: 'raw-chicken', size: 0, count: 1 }, { id: 'raw-beef', size: 0, count: 1, froze: 1, held: 1 }]), 'raw-beef').join() === 'freezer');
const two = { id: 'leftovers', size: 0, count: 2, froze: 1, held: 2 };
check('using one leaves one, fresh first', (() => { const n = A.useOne(two); return n.count === 1 && n.held === 1 && n.froze === 1; })());
check('using the last leaves nothing', A.useOne({ id: 'eggs', size: 0, count: 1 }) === null);
check('saved placement survives reload', (() => { const i = A.load(JSON.stringify({ seen: true, list: [two] })).list[0]; return i.froze === 1 && i.held === 2; })());
check('a future date is not trusted', A.load(JSON.stringify({ list: [{ id: 'eggs', at: 4e12 - 1 }] })).list[0].at <= Date.now());
check('greens stay away from the fins', !by('leafy-greens').spots.includes('top'));
check('page never calls food safe', !/keep (it|them) safe/i.test(fs0()));
function fs0() { return require('fs').readFileSync(require('path').join(__dirname, '../tools/food-storage.html'), 'utf8'); }

// Site copy rules: no long dashes, minus sign or middot, in characters or entities.
['assets/js/foodstorage.js', 'assets/js/foodstorage-data.js', 'assets/js/foodstorage-engine.js', 'assets/css/foodstorage.css', 'tools/food-storage.html'].forEach(function (f) {
  var src = require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  var bad = src.match(/[\u2013\u2014\u2212\u00b7]|&#(8211|8212|8722|183);|&(ndash|mdash|minus|middot);|\\u(2013|2014|2212|00[bB]7)/);
  if (bad) { console.error('FAIL ' + f + ' has a forbidden character: ' + bad[0]); process.exit(1); }
});
console.log('copy characters ok');

// The page: the native app is what ships, and the old bundle is gone.
const fs = require('fs'), path = require('path'), rootDir = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(rootDir, 'tools/food-storage.html'), 'utf8');
check('page mounts the app once', page.split('id="fs-app"').length === 2);
const order = ['foodstorage-data.js', 'foodstorage-engine.js', 'foodstorage.js?'].map(n => page.indexOf('assets/js/' + n));
check('page loads data, engine, app in order', order[0] > 0 && order[1] > order[0] && order[2] > order[1]);
check('page loads the app styles', page.includes('assets/css/foodstorage.css'));
check('no old bundle', !page.includes('assets/food-storage') && !fs.existsSync(path.join(rootDir, 'assets/food-storage')));
check('page names every source', Object.keys(D.SOURCES).every(k => page.includes(D.SOURCES[k].url.replace(/&/g, '&amp;'))));
const app = fs.readFileSync(path.join(rootDir, 'assets/js/foodstorage.js'), 'utf8');
check('app leaves the page its one h1 and the site its day mode', !app.includes('<h1') && !app.includes("setAttribute('data-mode'"));
check('app styles do not lock page scroll', !/(^|})\s*(html|body)\s*[,{]/m.test(fs.readFileSync(path.join(rootDir, 'assets/css/foodstorage.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));

process.on('exit', () => {
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  if (failed) process.exitCode = 1;
});
