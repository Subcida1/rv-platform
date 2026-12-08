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
check('no banned characters or words', !/[–—·−]|\brigs?\b|\bsafe\b/i.test(JSON.stringify(D.FOODS)));

const E = require('../assets/js/foodstorage-engine.js');
const base = { cuft: 7, freezer: true, cooler: false, pantry: 2, days: 2 };
const L = (...ids) => ids.map(id => ({ id, qty: 1 }));
const where = (r, id) => (r.spots.find(s => s.items.some(i => i.id === id)) || {}).id;
check('raw meat lowest', where(E.plan(base, L('raw-chicken','milk')), 'raw-chicken') === 'bottom');
check('ready food off the meat shelf', where(E.plan(base, L('raw-chicken','leftovers')), 'leftovers') !== 'bottom');
check('long trip freezes chicken', where(E.plan({...base, days: 10}, L('raw-chicken')), 'raw-chicken') === 'freezer');
check('long trip, no freezer, flagged', E.plan({...base, days: 10, freezer: false}, L('raw-chicken')).problems.some(p => p.ids.includes('raw-chicken')));
const op = E.plan(base, L('onions','potatoes'));
check('onions apart from potatoes', where(op, 'onions') !== where(op, 'potatoes'));
check('one pantry spot reports it', E.plan({...base, pantry: 1}, L('onions','potatoes')).problems.some(p => p.ids.includes('onions') && p.ids.includes('potatoes')));
const ag = E.plan(base, L('apples','leafy-greens'));
check('apples apart from greens', where(ag, 'apples') !== where(ag, 'leafy-greens'));
const big = E.plan({ cuft: 4, freezer: false, cooler: false, pantry: 1, days: 3 }, D.FOODS.map(f => ({ id: f.id, qty: 3 })));
check('nothing vanishes', big.unplaced.length + big.spots.reduce((n, s) => n + s.items.length, 0) === 38);
check('overfull says so', big.fill.fridge === 'full' && big.fill.freezer === null);
check('order independent', JSON.stringify(E.plan(base, L('milk','raw-beef'))) === JSON.stringify(E.plan(base, L('raw-beef','milk'))));
check('unknown id ignored', E.plan(base, L('nope')).unplaced.length === 0);
check('empty list', E.plan(base, []).problems.length === 0);

const A = require('../assets/js/foodstorage.js');
check('corrupt save starts clean', A.load('{oops').list.length === 0);
check('old shape starts clean', A.load('[1,2]').setup.cuft === 7);
check('nothing saved starts clean', A.load(null).list.length === 0);
check('removed food dropped', A.load(JSON.stringify({ list: [{id:'gone',qty:1},{id:'eggs',qty:2}] })).list.map(i => i.id).join() === 'eggs');
check('bad numbers repaired', (() => { const s = A.load(JSON.stringify({ setup: { cuft: -3, pantry: 99, days: 'x' }, list: [{id:'eggs',qty:9}] })); return s.setup.cuft === 7 && s.setup.pantry === 2 && s.setup.days === 7 && s.list[0].qty === 1; })());

process.on('exit', () => {
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  if (failed) process.exitCode = 1;
});
