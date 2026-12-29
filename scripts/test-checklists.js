// The checklist rules against the shared equipment list in assets/js/rvgear.js. Run: node scripts/test-checklists.js
const assert = require('assert'), fs = require('fs');
const G = require('../assets/js/rvgear.js');
const dir = __dirname + '/../_data/checklists/';
const lists = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'bus.json').map(f => require(dir + f));
const items = d => [...d.groups.flatMap(g => g.steps), ...(d.gear || []), ...(d.tips || [])];
const used = new Set();

for (const d of lists) {
  const today = new Set(d.extras.map(e => e[0]));
  d.options.filter(o => o.key !== 'type' && o.key !== 'hitch')
    .forEach(o => o.choices.forEach(c => (c[0] + ' ' + (c[2] || '')).split(' ').forEach(t => t && today.add(t))));
  const known = t => G.WORDS.includes(t) || Object.prototype.hasOwnProperty.call(G.IDS, t) || today.has(t);
  for (const x of items(d)) for (const alt of x.when || []) for (let t of alt.split('+')) {
    t = t.replace('!', '');
    assert(known(t), `${d.id}: unknown word "${t}"`);
    used.add(t);
  }
  const on = rv => { const o = G.tokens(rv); today.forEach(t => { o[t] = o[t] || 1; }); return o; };
  // nothing said: equipment hides nothing
  for (const x of items(d)) assert(G.fit(G.tokens(null), (x.when || []).filter(a => !a.includes('!'))) !== 0 || !x.when.length
    || x.when.every(a => a.split('+').some(t => today.has(t) || today.has(t.slice(1)))), `${d.id}: hidden with no answers: ${x.id || x.item}`);
  for (const ty of Object.keys(G.TYPES)) {
    const o = on({ ty });
    for (const x of items(d)) {
      if (G.fit(o, x.when) !== undefined) continue;
      const m = G.maybe(o, x.when);
      assert(!m || (m.text && !/(have|For) *$/.test(m.text)), `${d.id} ${ty}: empty label on ${x.id || x.item}`);
    }
  }
}
for (const id of Object.keys(G.IDS)) assert(used.has(id) || id === 'agm' || id === 'leadacid', `no list uses "${id}"`);

// unknown is not no, and only a definite no hides
assert.strictEqual(G.fit(G.tokens({ ty: 'travel-trailer' }), ['generator']), undefined);
assert.strictEqual(G.fit(G.tokens({ ty: 'travel-trailer', has: { generator: 0 } }), ['generator']), 0);
assert.strictEqual(G.fit(G.tokens({ ty: 'travel-trailer' }), ['airbrake']), 0);
assert.strictEqual(G.fit(G.tokens({ ty: 'class-a' }), ['inverter+!resfridge']), undefined);
assert.strictEqual(G.why(G.tokens({ ty: 'class-a', has: { inverter: 1, resfridge: 1 } }), ['inverter+!resfridge']).text, 'Does not fit your RV');
assert.deepStrictEqual(G.maybe(G.tokens({ ty: 'class-a' }), ['generator']), { text: 'If you have a generator', id: 'generator' });
assert.strictEqual(G.maybe(G.tokens({ ty: 'class-a' }), ['standard', 'macerator']).id, '');
assert.deepStrictEqual(G.answer({ tankheater: 1 }, 'alde', true).tankheater, 0);
assert.deepStrictEqual(G.cleanHas({ propane: 1, junk: 1, awning: 'yes', tankheater: 1, alde: 1 }), { propane: 1 });
// a yes beats the type, a propane appliance beats "no propane", and the reason given is true
assert.strictEqual(G.fit(G.tokens({ ty: 'class-b', has: { slides: 1 } }), ['slides']), 1);
assert.strictEqual(G.fit(G.tokens({ ty: 'class-a', has: { propane: 0, absorption: 1 } }), ['propane']), undefined);
assert.strictEqual(G.why(G.tokens({ ty: 'travel-trailer' }), ['towcar'], {}).text, 'Not usual on your RV type');
assert(/^You said no/.test(G.why(G.tokens({ ty: 'class-a', has: { towcar: 0 } }), ['towcar'], { towcar: 0 }).text));
assert.strictEqual(G.why(G.tokens({ ty: 'travel-trailer', has: { notoilet: 0 } }), ['notoilet'], { notoilet: 0 }).text, 'You said it has a toilet');
assert.strictEqual(G.maybe(G.tokens({ ty: 'travel-trailer' }), ['notoilet']).id, '');
// the old lists offered these toilets to every type
for (const ty of Object.keys(G.TYPES)) for (const t of ['cassette', 'composting', 'macerator'])
  assert.strictEqual(G.fit(G.tokens({ ty }), [t]), undefined, ty + ' ' + t);
console.log('checklists: rules match the equipment list');
