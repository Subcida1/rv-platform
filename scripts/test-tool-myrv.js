#!/usr/bin/env node
/* My RV prefill rules: confidence comes before coverage (T, 2026-12-31: "we need to ensure
   we do not provide false information"). Pure tests for assets/js/toolmyrv.js, which reads
   the same localStorage keys My RV writes. Run: node scripts/test-tool-myrv.js */
'use strict';
const assert = require('assert');
const path = require('path');
const M = require(path.join(__dirname, '..', 'assets', 'js', 'toolmyrv.js'));
const SPECS = require(path.join(__dirname, '..', 'assets', 'js', 'myrvspecs.js'));
const DEFAULTS = require(path.join(__dirname, '..', 'assets', 'js', 'rvdefaults.js'));

let n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }

function fakeStore(map) {
  return { getItem(k) { return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null; } };
}

// 1. Storage reading: only valid objects, never throws on bad JSON or denied storage.
ok(M.readStore(fakeStore({})) === null, 'no saved RV returns null');
ok(M.readStore(fakeStore({ myrv: '{bad json' })) === null, 'broken JSON returns null');
ok(M.readStore(fakeStore({ myrv: '[1,2]' })) === null, 'array in storage is not an RV');
ok(M.readStore({ getItem() { throw new Error('blocked'); } }) === null, 'blocked storage returns null');
const clean = M.readStore(fakeStore({ myrv: JSON.stringify({ mk: 'Jayco', md: 'Jay Flight', yr: 2024, ty: 'travel-trailer', has: { tankless: 1, junkKey: 'x', standard: 1 } }) }));
ok(clean.yr === '2024' && clean.has.tankless === 1 && clean.has.junkKey === undefined && clean.has.standard === 1,
   'stored rv normalized to known shape and flags');
ok(M.pickOne({ tankless: 1, tankheater: 1 }, ['tankless', 'tankheater']) === null, 'two pick-one flags at 1 returns null (never guess)');
ok(M.rvTitle({ yr: '2024', mk: 'Forest River RV', md: 'Rockwood' }) === '2024 Forest River Rockwood', 'title trims RV suffix like My RV');

// Early checklist answers fill an unanswered group only.
const early = M.readStore(fakeStore({
  myrv: JSON.stringify({ mk: 'Jayco', has: { tankless: 1 } }),
  'myrv-has': JSON.stringify({ composting: 1, macerator: 0, tankheater: 1 })
}));
ok(early.has.composting === 1 && early.has.macerator === 0, 'early toilet answers merged under owner has');
ok(early.has.tankheater === undefined && early.has.tankless === 1, 'early answers never override a group the RV already answers');
const earlyConflict = M.readStore(fakeStore({
  myrv: JSON.stringify({ mk: 'Jayco', has: { tankless: 1, tankheater: 0 } }),
  'myrv-has': JSON.stringify({ tankheater: 1 })
}));
ok(earlyConflict.has.tankheater === 0, 'explicit 0 on the saved RV beats early 1 in same group');

// 2. Anode rod confidence tiers.
const ownerBeatsSpec = M.anodePlan({ mk: 'Airstream', md: 'Bambi', yr: '2027', fp: 'airstream-bambi/16RB', has: { tankheater: 1 } }, { specs: SPECS, defaults: DEFAULTS });
ok(ownerBeatsSpec.auto === 'tank', 'owner tank pick beats a brochure Tankless floorplan cell');

const exactBrochureTankless = M.anodePlan({ mk: 'Airstream', md: 'Bambi', yr: '2027', fp: 'airstream-bambi/16RB', has: {} }, { specs: SPECS, defaults: DEFAULTS });
ok(exactBrochureTankless.auto === 'tankless' && exactBrochureTankless.src.indexOf('http') === 0, 'exact floorplan brochure Tankless auto-answers and cites brochure');

// Find a real brochure floorplan whose spec cell is "Tank".
const tankEntry = (() => {
  for (const [k, line] of Object.entries(SPECS)) {
    const wi = line.cols.indexOf('Water heater');
    if (wi < 0) continue;
    const p = line.plans.find(p => p[1][wi] === 'Tank' && (p[4] || line.yr));
    if (p) return { key: k, line, p };
  }
  return null;
})();
ok(!!tankEntry, 'at least one brochure floorplan with a year lists Tank');
const tankPlan = M.anodePlan({ mk: tankEntry.line.mk, md: tankEntry.line.md, yr: String(tankEntry.p[4] || tankEntry.line.yr), fp: tankEntry.key + '/' + tankEntry.p[0], has: {} }, { specs: SPECS, defaults: DEFAULTS });
ok(tankPlan.auto === 'tank' && tankPlan.label.indexOf('name on its data plate') > -1, 'brochure Tank narrows to maker question and never guesses maker');

const lineOnly = M.anodePlan({ mk: 'Jayco', md: 'Jay Flight', yr: '2027', fp: '', has: {} }, { specs: SPECS, defaults: DEFAULTS });
ok(lineOnly.auto === null && lineOnly.suggestTankless === true, 'model-line default suggests tankless but NEVER auto-answers');

for (const id of ['truma', 'alde', 'aquahot', 'noheater']) {
  const r = M.anodePlan({ mk: 'Test', has: { [id]: 1 } }, { specs: SPECS, defaults: DEFAULTS });
  ok(r.auto === null, id + ' is never auto-matched to a Suburban/Atwood tank answer');
}
ok(M.anodePlan({ mk: 'Keystone RV', md: 'UnknownXYZ', yr: '2019', has: {} }, { specs: SPECS, defaults: DEFAULTS }).auto === null, 'unknown heater never auto-answers');

// 3. Toilet plan: only explicit flags or a cited macerator brochure entry auto-apply.
for (const [flag, flush] of [['macerator', 'electric'], ['composting', 'composting'], ['cassette', 'cassette'], ['notoilet', 'notoilet']]) {
  const r = M.toiletPlan({ mk: 'A', has: { [flag]: 1 } }, { specs: SPECS, defaults: DEFAULTS });
  ok(r.auto && r.auto.flush === flush, flag + ' prefills flush=' + flush);
}
ok(M.toiletPlan({ mk: 'A', has: { standard: 1 } }, {}).auto === null, 'standard toilet flag still asks flush and maker');
ok(M.toiletPlan({ mk: 'Unknown', has: {} }, {}).auto === null, 'unknown toilet never guesses valve');

// 4. A floorplan row answers only for its own year. My RV offers today's floorplans for older RVs too.
for (const yr of ['2008', '2012', '2026', '']) {
  const r = M.anodePlan({ mk: 'Airstream', md: 'Bambi', yr, fp: 'airstream-bambi/16RB', has: {} }, { specs: SPECS, defaults: DEFAULTS });
  ok(r.auto === null && r.suggestTankless === true && /Is yours tankless\?$/.test(r.label),
     'a saved year of "' + yr + '" with a 2027 tankless floorplan asks, never answers');
}
ok(/2027 brochure/.test(M.anodePlan({ mk: 'Airstream', md: 'Bambi', yr: '2008', fp: 'airstream-bambi/16RB', has: {} }, { specs: SPECS }).label) &&
   /Yours is a 2008/.test(M.anodePlan({ mk: 'Airstream', md: 'Bambi', yr: '2008', fp: 'airstream-bambi/16RB', has: {} }, { specs: SPECS }).label),
   'the question names both years');
let autoOld = 0, autoOwn = 0, rows = 0;
for (const [k, line] of Object.entries(SPECS)) {
  const wi = line.cols.indexOf('Water heater');
  if (wi < 0) continue;
  for (const p of line.plans) {
    if (p[1][wi] !== 'Tankless') continue;
    rows++;
    const own = String(p[4] || line.yr || '');
    if (M.anodePlan({ mk: line.mk, md: line.md, yr: '2012', fp: k + '/' + p[0], has: {} }, { specs: SPECS, defaults: DEFAULTS }).auto) autoOld++;
    if (own && M.anodePlan({ mk: line.mk, md: line.md, yr: own, fp: k + '/' + p[0], has: {} }, { specs: SPECS, defaults: DEFAULTS }).auto === 'tankless') autoOwn++;
  }
}
ok(rows > 400 && autoOld === 0, 'no tankless floorplan auto-answers for a 2012 RV');
ok(autoOwn > 400, 'a floorplan still answers for its own year');
const oldTank = M.anodePlan({ mk: tankEntry.line.mk, md: tankEntry.line.md, yr: '2009', fp: tankEntry.key + '/' + tankEntry.p[0], has: {} }, { specs: SPECS, defaults: DEFAULTS });
ok(oldTank.auto === null && oldTank.suggestTankless === true, 'a Tank floorplan from another year asks too');
const noYear = M.anodePlan({ mk: 'Northwood', md: 'Arctic Fox NXT', yr: '2027', fp: 'northwood-arctic-fox-nxt/AF-22GT', has: {} }, { specs: SPECS });
ok(noYear.auto === null && /gives no model year/.test(noYear.label), 'a floorplan with no year on file asks');
ok(M.anodePlan({ mk: 'Airstream', md: 'Bambi', yr: '2008', fp: 'airstream-bambi/16RB', has: { tankheater: 1 } }, { specs: SPECS }).auto === 'tank', 'the owner\'s own pick still answers for any year');

// 5. pageshow and storage must not wipe the reader's answers when the saved RV did not change.
(function () {
  const vm = require('vm'), fs = require('fs');
  function el() {
    return { className: '', id: '', hidden: false, innerHTML: '', h: {}, addEventListener(t, f) { this.h[t] = f; }, appendChild() {}, parentNode: null };
  }
  const saved = { myrv: JSON.stringify({ mk: 'Airstream', md: 'Bambi', yr: '2027', ty: 'travel-trailer', fp: '', has: { tankheater: 1 } }) };
  const win = { h: {}, localStorage: fakeStore(saved), RVSpecs: SPECS, RVDefaults: DEFAULTS,
    addEventListener(t, f) { this.h[t] = f; } };
  const ctx = vm.createContext({ window: win, document: { createElement: el, head: el() }, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'toolmyrv.js'), 'utf8'), ctx);
  const before = el(); before.parentNode = { insertBefore() {} };
  for (const kind of ['anode', 'toilet']) {
    let applied = 0;
    win.localStorage = fakeStore(saved);
    const handle = win.RVToolMyRV.attach({ kind, before, onApply() { applied++; } });
    const first = applied;
    ok(first >= 1, kind + ': the saved RV fills the finder on load');
    handle.markManual();                       // the reader answered something
    win.h.pageshow({});
    win.h.storage({ key: 'myrv' });
    ok(applied === first, kind + ': pageshow and storage leave the reader\'s answers alone when the RV is the same');
    win.localStorage = fakeStore({ myrv: JSON.stringify({ mk: 'Jayco', md: 'Jay Flight', yr: '2020', has: { tankless: 1 } }) });
    win.h.pageshow({});
    ok(applied > first, kind + ': a different saved RV still redraws');
  }
})();

console.log('tool-myrv unit checks: ' + n + ' passed');
