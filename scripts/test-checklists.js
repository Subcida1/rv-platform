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
  const on = rv => { const o = G.tokens(rv, true); today.forEach(t => { o[t] = o[t] || 1; }); return o; };
  // nothing said: equipment hides nothing
  for (const x of items(d)) assert(G.fit(G.tokens(null, true), (x.when || []).filter(a => !a.includes('!'))) !== 0 || !x.when.length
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
assert.strictEqual(G.fit(G.tokens({ ty: 'travel-trailer' }, true), ['generator']), undefined);
assert.strictEqual(G.fit(G.tokens({ ty: 'travel-trailer', has: { generator: 0 } }), ['generator']), 0);
assert.strictEqual(G.fit(G.tokens({ ty: 'travel-trailer' }, true), ['airbrake']), 0);
assert.strictEqual(G.fit(G.tokens({ ty: 'class-a' }, true), ['inverter+!resfridge']), undefined);
assert.strictEqual(G.why(G.tokens({ ty: 'class-a', has: { inverter: 1, resfridge: 1 } }), ['inverter+!resfridge']).text, 'Does not fit your RV');
assert.deepStrictEqual(G.maybe(G.tokens({ ty: 'class-a' }, true), ['generator']), { text: 'If you have a generator', id: 'generator' });
assert.strictEqual(G.maybe(G.tokens({ ty: 'class-a' }, true), ['standard', 'macerator']).id, '');
assert.deepStrictEqual(G.answer({ tankheater: 1 }, 'alde', true).tankheater, 0);
assert.deepStrictEqual(G.cleanHas({ propane: 1, junk: 1, awning: 'yes', tankheater: 1, alde: 1 }), { propane: 1 });
// a yes beats the type, a propane appliance beats "no propane", and the reason given is true
assert.strictEqual(G.fit(G.tokens({ ty: 'class-b', has: { slides: 1 } }), ['slides']), 1);
assert.strictEqual(G.fit(G.tokens({ ty: 'class-a', has: { propane: 0, absorption: 1 } }), ['propane']), undefined);
assert.strictEqual(G.why(G.tokens({ ty: 'travel-trailer' }, true), ['towcar'], {}).text, 'Not usual on your RV type');
assert(/^You said no/.test(G.why(G.tokens({ ty: 'class-a', has: { towcar: 0 } }), ['towcar'], { towcar: 0 }).text));
assert.strictEqual(G.why(G.tokens({ ty: 'travel-trailer', has: { notoilet: 0 } }), ['notoilet'], { notoilet: 0 }).text, 'You said it has a toilet');
assert.strictEqual(G.maybe(G.tokens({ ty: 'travel-trailer' }, true), ['notoilet']).id, '');
// the old lists offered these toilets to every type
for (const ty of Object.keys(G.TYPES)) for (const t of ['cassette', 'composting', 'macerator'])
  assert.strictEqual(G.fit(G.tokens({ ty }, true), [t]), undefined, ty + ' ' + t);
// T, 2026-12-30: equipment is off unless the RV has it, the usual setup aside
const passport = { ty: 'travel-trailer', mk: 'Keystone RV', md: 'Passport', yr: '2018' };
const std = (rv, id) => G.fit(G.tokens(rv), [id]);
['standard', 'tankheater', 'absorption', 'propane', 'awning', 'ac'].forEach(id => assert.strictEqual(std(passport, id), 1, id));
['composting', 'solar', 'lithium', 'generator', 'slides', 'toppers', 'inverter', 'resfridge'].forEach(id => assert.strictEqual(std(passport, id), 0, id));
// a No is kept, a Yes replaces the usual choice, and nothing is asked twice
const onPage = ['airbrake', 'composting', 'solar', 'slides', 'toppers', 'lithium', 'generator'];
assert.deepStrictEqual(G.asks(passport, onPage), ['slides', 'composting', 'solar', 'lithium', 'generator']);
assert.deepStrictEqual(G.asks({ ...passport, has: { slides: 1, composting: 0, solar: 0, lithium: 0, generator: 0 } }, onPage), ['toppers']);
assert.strictEqual(std({ ...passport, has: { composting: 1 } }, 'standard'), 0);
assert.strictEqual(std({ ...passport, has: { propane: 0 } }, 'absorption'), 0);
// slide-outs off takes the toppers tick with it
assert.strictEqual(G.answer({ slides: 1, toppers: 1 }, 'slides', false).toppers, undefined);
assert.strictEqual(G.cleanHas({ slides: 0, toppers: 1 }).toppers, undefined);
// a model that differs from the usual, for its years only
global.window = { RVDefaults: [{ mk: 'Keystone RV', md: 'Passport', from: 2027, to: 2027, has: { compressor: 1, tankless: 1 } }] };
assert.strictEqual(std({ ...passport, yr: '2027' }, 'compressor'), 1);
assert.strictEqual(std({ ...passport, yr: '2027' }, 'absorption'), 0);
assert.strictEqual(std(passport, 'absorption'), 1);
delete global.window;
// a portable heater's CO warning stays until a No; air brakes are asked only where they can be
assert.strictEqual(std(passport, 'unvented'), undefined);
assert.strictEqual(std({ ...passport, has: { unvented: 0 } }, 'unvented'), 0);
assert(G.asks({ ty: 'class-a' }, ['airbrake']).includes('airbrake'));
assert.deepStrictEqual(G.under({ standard: 1 }, { composting: 1, solar: 0 }), { standard: 1, solar: 0 });
assert.strictEqual(G.answer({ slides: 0 }, 'toppers', true).slides, 1);
assert.strictEqual(std({ ty: 'class-a' }, 'towcar'), 0);
assert.strictEqual(std(null, 'towcar'), undefined);
assert(!G.asks(null, ['towcar', 'airbrake']).length);
console.log('checklists: rules match the equipment list');
