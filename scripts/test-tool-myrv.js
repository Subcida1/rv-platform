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
    const p = line.plans.find(p => p[1][wi] === 'Tank');
    if (p) return { key: k, line, p };
  }
  return null;
})();
ok(!!tankEntry, 'at least one brochure floorplan lists Tank');
const tankPlan = M.anodePlan({ mk: tankEntry.line.mk, md: tankEntry.line.md, yr: String(tankEntry.line.yr), fp: tankEntry.key + '/' + tankEntry.p[0], has: {} }, { specs: SPECS, defaults: DEFAULTS });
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

console.log('tool-myrv unit checks: ' + n + ' passed');
