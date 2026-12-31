#!/usr/bin/env node
/* My RV: the recall wording must never read as an all-clear, the upkeep list must fit the RV type,
   and the RV in a calendar link must be gone from the address before analytics loads. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const RV = require('../assets/js/recalllookup.js');
const D = require('../assets/js/myrvdata.js');
const S = require('../assets/js/myrvspecs.js');
const M = require('../assets/js/myrv.js');
const manuals = require('../_data/manuals.json');
const BAD = /no recalls|all clear|recall[- ]free/i;

const MISS = 'We could not match any recalls to this make and model name. That does not mean your RV has none. The federal list may file it under a different name. Check your VIN with the maker.';
const DOWN = 'We could not reach the federal recall service, so we have no answer yet. Try again.';
const CHASSIS = 'This does not cover the chassis. Check your VIN with the chassis maker too.';
const FOUND = (n, y, m) => `${n} ${n === 1 ? 'recall is' : 'recalls are'} filed for the ${y} ${m}. Not all may apply to yours, and others may be filed under another spelling. Check your VIN.`;

/* fake NHTSA: reply(make) returns a list, or null for a failed request */
function fake(reply, asked) {
  return Object.assign({}, RV, {
    getJson(url) {
      const make = new URL(url).searchParams.get('make');
      if (asked) asked.push(make);
      const r = reply(make);
      return r === null ? Promise.reject(new Error('offline')) : Promise.resolve({ results: r });
    }
  });
}
const c = (n) => ({ NHTSACampaignNumber: n });
const xlr = { mk: 'Forest River towables', md: 'XLR', yr: '2022', ty: 'toy-hauler-fifth' };

(async () => {
  let r = await M.recalls(xlr, fake(() => []));
  assert.strictEqual(r.state, 2);
  assert.strictEqual(M.recallText(xlr, r), MISS);

  r = await M.recalls(xlr, fake(() => null));
  assert.strictEqual(r.state, 3);
  assert.strictEqual(M.recallText(xlr, r), DOWN);

  // one spelling answers empty, one fails: that is no answer, never "could not match"
  r = await M.recalls(xlr, fake((m) => (m === 'FOREST RIVER' ? [] : null)));
  assert.strictEqual(r.state, 3);

  r = await M.recalls(xlr, fake((m) => (m === 'FOREST RIVER' ? [c('A')] : null)));
  assert.strictEqual(r.state, 4);
  assert.strictEqual(M.recallText(xlr, r), FOUND(1, '2022', 'XLR') + ' Part of the search failed, so this list may be short.');

  const jayco = { mk: 'Jayco', md: 'Jay Flight', yr: '2022', ty: 'travel-trailer' };
  const asked = [];
  r = await M.recalls(jayco, fake((m) => [c('X'), c(m)], asked));
  assert.deepStrictEqual(asked.sort(), ['JAYCO', 'JAYCO FIFTH WHEEL', 'JAYCO TRAVEL TRAILER']);
  assert.strictEqual(r.state, 1);
  assert.strictEqual(r.list.length, 4, 'merged by campaign number');
  assert.strictEqual(M.recallText(jayco, r), FOUND(4, '2022', 'Jay Flight'));

  // a name picked from the federal list is what gets asked and named
  assert.strictEqual(M.recallText(Object.assign({ alt: 'XLR BOOST' }, xlr), { state: 1, list: [c('A')] }), FOUND(1, '2022', 'XLR BOOST'));

  // motorhomes carry the chassis line in every state
  const home = { mk: 'Winnebago', md: 'View', yr: '2022', ty: 'class-c' };
  for (const state of [1, 2, 3, 4]) {
    const t = M.recallText(home, { state, list: state === 1 || state === 4 ? [c('A')] : [] });
    assert(t.endsWith(CHASSIS), 'chassis line, state ' + state);
    assert(!BAD.test(t));
    assert(!M.recallText(xlr, { state, list: [] }).includes(CHASSIS));
  }

  assert.strictEqual(manuals.brands.length, 44);
  // the manual list first, in order, then the model lines only the specs page has
  assert.strictEqual(manuals.models.length, 654);
  assert(D.models.length > 654);
  manuals.models.forEach((m, i) => assert.strictEqual(D.models[i][0], m.brand));
  for (const m of D.models) assert(/^(\d{4}(-\d{4})?(, with gaps)?)?$/.test(m[3]), 'years a reader can use: ' + m[3]);
  let unlisted = 0;
  for (const b of manuals.brands) {
    if (!RV.resolveMake(b.brand)) unlisted++;
    const seen = [];
    r = await M.recalls({ mk: b.brand, md: 'Any', yr: '2022', ty: 'travel-trailer' }, fake(() => [], seen));
    assert(seen.length && r.state === 2, b.brand + ' gets a result');
  }
  assert.strictEqual(unlisted, 8);

  // every type: a core list, and nothing meant for another type
  const WRONG = {
    towable: ['brakes', 'bearings'], motorhome: ['chassis', 'engine'], camper: ['brakes', 'bearings']
  };
  const types = Object.keys(M.TYPES);
  for (const m of D.models) for (const s of m[2]) assert(types.includes(s) || s === 'toy-hauler', 'type ' + s);
  for (const ty of types) {
    const u = M.upkeep(ty);
    const core = u.core.flatMap((g) => g.jobs.map((j) => j.id));
    const all = core.concat(u.more.flatMap((g) => g.jobs.map((j) => j.id)));
    assert(core.includes('alarms') && (ty === 'park-model' || (core.includes('hoses') && core.includes('tires'))), ty + ' core list');
    const motor = /^class-|super-c|toy-hauler-motor|^bus/.test(ty);
    const not = motor ? WRONG.towable : ty === 'truck-camper' ? WRONG.camper.concat(WRONG.motorhome) : WRONG.motorhome;
    for (const id of not) assert(!all.includes(id), `${id} listed for ${ty}`);
    if (!motor && ty !== 'truck-camper' && ty !== 'park-model') assert(core.includes('brakes') && core.includes('bearings'), ty + ' running gear');
    assert.strictEqual(new Set(u.core.concat(u.more).flatMap((g) => g.jobs.map((j) => j.key))).size, all.length);
    assert(u.core.every((g) => g.warn.length === 2), 'safety warnings come with the jobs');
  }

  // calendar: three repeating all-day events, stable IDs, a link that brings the RV back
  const rv = { mk: 'Grand Design RV', md: 'Momentum', yr: '2022', ty: 'toy-hauler-fifth' };
  const ics = M.calendar(rv, new Date(2026, 11, 23));
  const flat = ics.replace(/\r\n /g, '');
  assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.deepStrictEqual(flat.match(/UID:.*/g).map((s) => s.trim()), ['UID:myrv-monthly@originrv.com', 'UID:myrv-quarterly@originrv.com', 'UID:myrv-yearly@originrv.com']);
  assert(flat.includes('DTSTART;VALUE=DATE:20270122'));
  assert(flat.includes('RRULE:FREQ=MONTHLY;INTERVAL=3'));
  assert(flat.includes('RV yearly checks: 2022 Grand Design Momentum'));
  assert(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'lines folded');
  const link = flat.match(/URL:(\S+)/)[1];
  assert(link.startsWith('https://originrv.com/my-rv#rv='), link);
  assert.deepStrictEqual(M.fromLink(link.split('#rv=')[1]), rv);
  assert.strictEqual(M.fromLink('mk=Nope&md=XLR&yr=2022&ty=class-a'), null);
  assert.strictEqual(M.fromLink('mk=Jayco&md=Jay+Flight&yr=%3Cb%3E&ty=travel-trailer'), null);

  // a reminder starting on the 29th to 31st would skip short months
  const late = M.calendar(rv, new Date(2026, 11, 31)).replace(/\r\n /g, '');
  assert(late.match(/DTSTART;VALUE=DATE:\d{8}/g).every((d) => +d.slice(-2) <= 28), 'calendar day clamped');

  // every floorplan on the specs page can be saved, with its own figures and a year warning
  const dir = path.join(root, '_data/rv/specs');
  let plans = 0;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    for (const model of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).models) {
      for (const p of model.floorplans) {
        plans++;
        const pick = M.fromSpecs(model.id + '/' + encodeURIComponent(p.floorplan));
        assert(pick && pick.fp === model.id + '/' + p.floorplan, 'link opens ' + model.id + ' ' + p.floorplan);
        const ty = pick.ty || 'toy-hauler-fifth';
        const saved = M.fromLink(new URLSearchParams({ mk: pick.mk, md: pick.md, yr: '2019', ty, fp: pick.fp }).toString());
        assert(saved && saved.fp === pick.fp, 'saves ' + pick.fp);
        const plan = M.planOf(saved);
        assert.strictEqual(plan.src, p.src);
        const shown = plan.cells[plan.line.cols.indexOf('GVWR (lb)')] || '';
        assert.strictEqual(shown.replace(/,/g, ''), p.gvwr_lb == null ? '' : String(p.gvwr_lb), 'GVWR of ' + pick.fp);
        assert(/weight label on your RV/.test(M.specWarning(saved, plan)));
        if (plan.year) assert(M.specWarning(saved, plan).includes('Yours is a 2019'), 'old RV, newer figures');
      }
    }
  }
  assert.strictEqual(plans, Object.values(S).reduce((n, l) => n + l.plans.length, 0));
  assert.strictEqual(M.fromSpecs('nope/1'), null);
  assert.strictEqual(M.fromSpecs('constructor'), null);
  assert.strictEqual(M.fromSpecs('%E0%A4%A'), null);
  assert.strictEqual(M.fromLink('mk=Jayco&md=Jay+Flight&yr=2022&ty=travel-trailer&fp=nope%2F1').fp, undefined);
  // a model sold as two types offers and keeps only the saved type's floorplans
  const both = ['Brinkley RV|Model I', 'Highland Ridge|Roamer', 'Highland Ridge|Open Range 3X'];
  const kinds = {};
  for (const l of Object.values(S)) (kinds[l.mk + '|' + l.md] = kinds[l.mk + '|' + l.md] || new Set()).add(l.ty);
  assert.deepStrictEqual(Object.keys(kinds).filter((k) => kinds[k].size > 1).sort(), both.sort());
  for (const k of both) {
    const [mk, md] = k.split('|');
    for (const ty of kinds[k]) {
      const list = M.plansForType({ mk, md, ty });
      assert(list.length && list.every((p) => p.line.ty === ty), k + ' as ' + ty);
      const other = M.plansFor(mk, md).find((p) => p.line.ty !== ty);
      const link = new URLSearchParams({ mk, md, yr: '2027', ty, fp: other.fp }).toString();
      assert.strictEqual(M.fromLink(link).fp, undefined, 'no ' + other.line.ty + ' figures under ' + ty);
    }
  }
  // a Class C line may be saved as a Super C, and keeps its floorplan
  assert(M.plansForType({ mk: 'Jayco', md: 'Greyhawk', ty: 'super-c' }).length > 0);

  // replacing another saved RV is said before the save; the same RV says nothing
  const had = { mk: 'Jayco', md: 'Jay Flight', yr: '2019', ty: 'travel-trailer' };
  assert.strictEqual(M.replaces(had, { mk: 'Dutchmen', md: 'Kodiak', yr: '' }, { 'monthly.tires': 1 }),
    'You have a 2019 Jayco Jay Flight saved. Saving this one replaces it and clears the jobs you marked Done.');
  assert.strictEqual(M.replaces(had, { mk: 'Jayco', md: 'Jay Flight', yr: '2020' }, {}), 'You have a 2019 Jayco Jay Flight saved. Saving this one replaces it.');
  assert.strictEqual(M.replaces(had, { mk: 'Jayco', md: 'Jay Flight', yr: '' }, {}), '');
  assert.strictEqual(M.replaces(had, { mk: 'Jayco', md: 'Jay Flight', yr: '2019' }, {}), '');
  assert.strictEqual(M.replaces(null, { mk: 'Dutchmen', md: 'Kodiak', yr: '2020' }, null), '');

  // choosing from the inline floorplan list must not save: one arrow key changes the choice
  const page = fs.readFileSync(path.join(root, 'assets/js/myrv.js'), 'utf8');
  const onchange = page.match(/\$\('my-plan2'\)\.onchange = function \(\) \{(.*?)\};/s)[1];
  assert(!/store|rv =|savePlan/.test(onchange), 'the floorplan list saves only from its button');

  // the label's own weights: read, kept to one RV, doubted out loud and never thrown away
  assert.deepStrictEqual(['7,500', '7500 lbs', ' 7 500 LB', '7500.4', '7.500', '', 'abc', '-5', '7500kg', '12345678'].map(M.pounds),
    [7500, 7500, 7500, 7500, 7500, 0, null, null, null, null]);
  const kodiak = { mk: 'Dutchmen', md: 'Kodiak', yr: '2019', ty: 'travel-trailer' };
  const kept = { car: 'Dutchmen|Kodiak|2019', gvwr: 7500, cargo: 1500, dry: 6000 };
  assert.deepStrictEqual(M.ownFor(kodiak, kept), { gvwr: 7500, cargo: 1500, dry: 6000 });
  assert.deepStrictEqual(M.ownFor(Object.assign({}, kodiak, { yr: '2020' }), kept), {}, 'never on another RV');
  assert.deepStrictEqual(M.ownFor(kodiak, { car: kept.car, gvwr: '<b>', cargo: -1, dry: 1e9 }), {});
  assert.deepStrictEqual(M.ownFor(kodiak, null), {});
  const jf = M.plansFor('Jayco', 'Jay Flight').find((p) => p.name === '280BHS');   // GVWR 8,500
  const doubts = (own, plan) => M.ownDoubts(own, plan || null).length;
  assert.strictEqual(doubts({ gvwr: 7500, cargo: 1500, dry: 6000 }), 0);
  assert.strictEqual(doubts({ gvwr: 7500, cargo: 1500 }), 0);
  assert.strictEqual(doubts({ dry: 6000 }), 0);
  assert.strictEqual(doubts({ gvwr: 6000, dry: 7500 }), 1, 'dry over the maximum');
  assert.strictEqual(doubts({ gvwr: 6000, cargo: 6000 }), 1, 'cargo at the maximum');
  assert.strictEqual(doubts({ gvwr: 7500, cargo: 2500, dry: 6000 }), 1, 'sum over the maximum');
  assert.strictEqual(doubts({ gvwr: 750 }), 1, 'a digit short');
  assert.strictEqual(doubts({ gvwr: 8500 }, jf), 0);
  assert.strictEqual(doubts({ gvwr: 9500 }, jf), 0, 'another year can differ');
  assert(/kilograms/.test(M.ownDoubts({ gvwr: 3856 }, jf)[0]));
  assert.strictEqual(doubts({ gvwr: 85000 }, jf), 1);
  for (const ty of types) assert(M.ownFields(ty).gvwr);
  assert(/driver/.test(M.ownFields('class-c').gvwr[2]) && /left side/.test(M.ownFields('fifth-wheel').gvwr[2]));
  // a Class A often has no driver's door, and the yellow label can sit by the other one
  assert(/With no driver's door/.test(M.ownFields('class-a').gvwr[2]) && !/With no/.test(M.ownFields('class-c').gvwr[2]));
  for (const ty of ['class-a', 'class-b', 'fifth-wheel']) assert(/If it is not there, look near the certification label/.test(M.ownFields(ty).cargo[2]));
  // the maker's figure always comes with its year
  assert.strictEqual(M.makers(8500, jf), '8,500 lb for 2027');
  assert.strictEqual(M.makers(8500, { year: 0 }), '8,500 lb, no year given');
  for (const n of [3856, 85000]) assert(/8,500 lb for 2027/.test(M.ownDoubts({ gvwr: n }, jf)[0]));
  // kilograms are named, not just turned back
  for (const t of ['3402 kg', '3402KG', '3402 kilos']) {
    assert.strictEqual(M.pounds(t), null);
    assert(/kilograms.*pounds figure/.test(M.refused(t, 'Cargo')));
  }
  assert.strictEqual(M.refused('abc', 'Cargo (CCC)'), 'Cargo (CCC) needs to be a number of pounds, like 7,500.');
  assert.strictEqual(doubts({ dry: 9000 }, jf), 1, 'unloaded over the maker\'s maximum');
  assert.strictEqual(doubts({ gvwr: 8500, cargo: 1985, dry: 2955 }), 1, 'one of them in kilograms');

  // the reminder link and the recall request never carry them
  assert(!/7500|own/.test(M.calendar(Object.assign({ own: kept, gvwr: 7500 }, kodiak), new Date(2026, 11, 23)).split('#rv=')[1].split('\n')[0]));

  // the backup file: comes back the same, and a file that is not ours changes nothing
  const now = new Date(2026, 11, 26, 20, 45);
  const one = M.record({ rv: Object.assign({ extra: 'x' }, kodiak), done: { 'monthly.tires': 1e12, nope: 1e12, 'monthly.alarms': 'x' }, own: kept }, +now);
  assert.deepStrictEqual(one, { rv: kodiak, done: { 'monthly.tires': 1e12 }, own: kept });
  const two = M.record({ rv: { mk: 'Jayco', md: 'Grayhawk', yr: 2020, ty: 'class-c', n: 2 }, done: null, own: kept }, +now);
  assert.deepStrictEqual(two, { rv: { mk: 'Jayco', md: 'Greyhawk', yr: '2020', ty: 'class-c', n: 2 }, done: {}, own: kept }, 'weights typed for another RV are kept with its name');
  assert.deepStrictEqual(M.ownFor(two.rv, two.own), {}, 'and never shown under this one');
  assert.strictEqual(M.record({ rv: kodiak, own: { car: 'Nope|X|2020', gvwr: 7000 } }, +now).own, null);
  const file = M.backup([one, two], now);
  assert(/"saved": "2026-12-26"/.test(file), 'the reader\'s own date, not UTC');
  assert.deepStrictEqual(M.readBackup(file, +now), { rvs: [one, two], saved: '2026-12-26' });
  assert.deepStrictEqual(M.readBackup(M.backup([two], now), +now).rvs, [two]);
  assert.strictEqual(M.readBackup(M.backup([one, one], now), +now).rvs[1].rv.n, 2, 'two RVs never share calendar reminders');
  const refuse = (t) => { const r = M.readBackup(t, +now); assert(r.error && !r.rvs && /Nothing was changed/.test(r.error), 'refused: ' + String(t).slice(0, 40)); return r.error; };
  for (const t of ['', 'null', '[]', '{}', '"x"', '7', '<html>', '{"rvs":[{}]}', file.replace('My RV backup', 'other'), file.slice(0, 80)]) assert(/not a My RV backup/.test(refuse(t)));
  assert(/newer version/.test(refuse(file.replace('"version": 1', '"version": 2'))));
  for (const rvs of [[], [null], [{}], [{ rv: 'x' }], [{ rv: { mk: 'Nope', md: 'X', yr: '2020', ty: 'class-a' } }], [one, { rv: {} }]]) refuse(M.backup(rvs, now));
  const evil = M.readBackup(M.backup([{ rv: Object.assign({}, kodiak, { fp: '<img src=x>', alt: '<b>', yr: '2019' }), done: { 'monthly.tires': 9e15 }, own: { car: kept.car, gvwr: '<b>' } }], now), +now);
  assert.deepStrictEqual(evil.rvs, [{ rv: kodiak, done: {}, own: null }]);
  assert.strictEqual(M.record(null, +now), null);
  assert.strictEqual(M.record({ rv: null }, +now), null);
  assert.strictEqual(M.readBackup(file.replace('2026-12-26', '2026-99-99'), +now).saved, '', 'an impossible date is left out');

  // two tabs: every function that writes looks at storage first, and nothing else writes
  const code = fs.readFileSync(path.join(root, 'assets/js/myrv.js'), 'utf8').split('/* ---------------- the page ---------------- */')[1];
  const fns = code.split(/\n(?= {2}function )/).filter((f) => /^ {2}function /.test(f));
  const writers = fns.filter((f) => /\b(write|put)\(|store\.set\('myrv(-done|-own|-other)?'/.test(f.replace(/^.*\n/, ''))).map((f) => f.match(/function (\w+)/)[1]).sort();
  assert.deepStrictEqual(writers, ['adopt', 'boot', 'drop', 'loadBackup', 'put', 'save', 'saveAlt', 'saveGear', 'saveOwn', 'savePlan', 'swap', 'toggleJob']);
  for (const w of writers.filter((n) => !['adopt', 'boot', 'put'].includes(n))) {
    const body = fns.find((f) => f.includes('function ' + w + '('));
    assert(body.search(/!fresh\(\)/) > 0 && body.search(/!fresh\(\)/) < body.search(/\b(write|put)\(/), w + ' checks for another tab before it writes');
  }
  assert(!/store\.set\('myrv(-done|-own|-other)?'/.test(code), 'saved RVs are written only through write()');

  // storage that fills up half way: all of the keys or none, whatever their sizes
  const small = (room, start) => {
    const m = new Map(Object.entries(start)), size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
    const max = size() + room;
    return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => m.delete(k),
      setItem(k, v) { const was = m.get(k); m.set(k, String(v)); if (size() > max) { if (was === undefined) m.delete(k); else m.set(k, was); throw new Error('full'); } } };
  };
  const held = { myrv: '{"a":1}', 'myrv-done': '{"jobs":"' + 'x'.repeat(90) + '"}', 'myrv-own': 'null', else: 'kept' };
  for (const room of [0, 20, 50, 80, 200]) {
    const box = small(room, held);
    const ok = M.commit({ myrv: { b: 'y'.repeat(60) }, 'myrv-done': {}, 'myrv-own': { c: 'z'.repeat(150) }, 'myrv-other': { d: 1 } }, box);
    assert.strictEqual(ok, room === 200, 'room ' + room);
    if (!ok) assert.deepStrictEqual(Object.fromEntries(box.m), held, 'put back with ' + room + ' free');
  }
  // a browser that stops taking writes, at once or part way: a saved key is never left empty
  for (let left = 0; left < 5; left++) {
    const box = small(1e6, held), set = box.setItem.bind(box);
    let n = left;
    box.setItem = (k, v) => { if (n-- <= 0) throw new Error('refused'); set(k, v); };
    const values = { myrv: { b: 1 }, 'myrv-done': {}, 'myrv-own': { c: 2 }, 'myrv-other': { d: 1 } };
    assert.strictEqual(M.commit(values, box), left >= 4);
    if (left === 0) assert.deepStrictEqual(Object.fromEntries(box.m), held, 'every write refused: storage as it was');
    for (const k of Object.keys(held)) assert(box.m.get(k), k + ' still holds something after ' + left + ' writes');
  }
  assert.strictEqual(M.commit({ a: 1 }, { getItem() { throw new Error('blocked'); } }), false);

  // a reminder opens the RV it is about
  const link2 = M.fromLink(M.calendar(two.rv, now).replace(/\r\n /g, '').match(/URL:\S+#rv=(\S+)/)[1]);
  assert(M.forSecond(link2, kodiak, two.rv) && !M.forSecond(link2, two.rv, kodiak));
  assert(!M.forSecond(link2, kodiak, null) && !M.forSecond(null, kodiak, two.rv) && !M.forSecond(had, kodiak, two.rv));
  const twin = Object.assign({}, kodiak, { n: 2 });
  assert(M.forSecond(twin, kodiak, twin) && !M.forSecond(kodiak, kodiak, twin), 'two of the same RV');

  // a reminder opened in a tab already on this page is followed too, through swap()
  const relink = fns.find((f) => f.includes('function relink('));
  assert(/fresh\(true\)[\s\S]*forSecond\(link, rv,[\s\S]*swap\(\)/.test(relink));
  assert(/addEventListener\('hashchange', relink\)/.test(code) && /window\.RV_LINK = ''/.test(code), 'and each link is used once');

  // the second RV keeps its mark, floorplan and recall name through every change
  const full = { mk: 'Jayco', md: 'Jay Flight', yr: '2022', ty: 'travel-trailer', fp: 'jayco-jay-flight/280BHS', alt: 'JAY FLIGHT', n: 2 };
  assert.deepStrictEqual(M.amend(full, { fp: 'jayco-jay-flight/130BH' }), Object.assign({}, full, { fp: 'jayco-jay-flight/130BH' }));
  assert.deepStrictEqual(M.amend(full, { alt: 'JAY FLIGHT SLX' }), Object.assign({}, full, { alt: 'JAY FLIGHT SLX' }));
  assert(M.calendar(M.amend(full, { alt: '' }), now).includes('UID:myrv-yearly-2@originrv.com'));

  // the second RV's reminders sit beside the first one's
  assert(M.calendar(two.rv, now).includes('UID:myrv-monthly-2@originrv.com') && M.calendar(kodiak, now).includes('UID:myrv-monthly@originrv.com'));

  // saved under the old spelling, still opens
  assert.strictEqual(M.fromLink('mk=Jayco&md=Grayhawk&yr=2022&ty=class-c').md, 'Greyhawk');

  // the early script runs before analytics and takes the RV out of the address
  const html = fs.readFileSync(path.join(root, 'my-rv.html'), 'utf8');
  const early = html.match(/<script>(\/\* myrv-link \*\/[\s\S]*?)<\/script>/);
  assert(early, 'early script present');
  for (const tag of ['googletagmanager', 'gtag(', 'cloudflareinsights', '<script src']) {
    assert(html.indexOf(tag) > early.index, 'early script must come before ' + tag);
  }
  const loc = { pathname: '/my-rv', search: '?internal=1', hash: '#rv=mk=Jayco&md=Jay+Flight' };
  const box = { location: loc, addEventListener() {}, history: { replaceState(a, b, url) { loc.url = url; loc.hash = ''; } } };
  box.window = box;
  vm.runInNewContext(early[1], box);
  assert.strictEqual(loc.url, '/my-rv?internal=1');
  assert.strictEqual(box.RV_LINK, 'mk=Jayco&md=Jay+Flight');
  loc.hash = '#pick=jayco-jay-flight/280BHS';
  vm.runInNewContext(early[1], box);
  assert.strictEqual(loc.hash, '', 'a specs page link leaves the address too');
  assert.strictEqual(box.RV_PICK, 'jayco-jay-flight/280BHS');

  // equipment, and RVs saved by type alone
  const gear = { propane: 1, generator: 0 };
  for (const ty of ['pop-up', 'bus', 'park-model', 'toy-hauler-motor']) {
    const bare = M.amend({ ty }, { has: gear });
    assert.deepStrictEqual(bare, { ty, has: gear }, ty + ' saves by type alone');
    const rec = M.record({ rv: bare, done: {}, own: null }, +now);
    assert.deepStrictEqual(rec.rv, bare, 'equipment survives the record');
    assert.deepStrictEqual(M.readBackup(M.backup([rec], now), +now).rvs[0].rv, bare, 'and the backup');
    const cal = M.calendar(bare, now).replace(/\r\n /g, '');
    assert(!/propane|generator|has/.test(cal.match(/URL:(\S+)/)[1]), 'no equipment in a link');
    assert.deepStrictEqual(M.fromLink(cal.match(/#rv=(\S+)/)[1]), { ty });
    assert(M.upkeep(ty, gear).core.length, ty + ' has upkeep jobs');
  }
  assert.strictEqual(M.amend({ ty: 'class-a', mk: 'Jayco' }, {}), null, 'make, model and year are all or none');
  assert.strictEqual(M.amend({ ty: 'tent' }, {}), null);
  assert.deepStrictEqual(M.amend(kodiak, { has: { junk: 1, propane: 'x' } }), kodiak, 'junk equipment is dropped');
  assert(M.forSecond({ ty: 'bus' }, kodiak, { ty: 'bus' }) && !M.forSecond({ ty: 'bus' }, kodiak, { ty: 'pop-up' }));
  // equipment is off unless the RV has it (T, 2026-12-30): a yes brings the job, with no condition
  const jobs = (has) => { const u = M.upkeep('travel-trailer', has); return u.core.concat(u.more).flatMap((g) => g.jobs); };
  const gens = (has) => jobs(has).filter((j) => /generator/i.test(j.text));
  assert.strictEqual(gens().length, 0);
  assert.strictEqual(gens({ generator: 0 }).length, 0);
  assert(gens({ generator: 1 }).length && gens({ generator: 1 }).every((j) => !/generator/.test(j.iff)));
  assert.strictEqual(M.replaces({ ty: 'travel-trailer' }, had, {}), '', 'adding the model loses nothing');
  assert(M.replaces({ ty: 'travel-trailer', has: gear }, { ty: 'fifth-wheel' }, {}));

  // counts carry an event name and nothing else
  const src = fs.readFileSync(path.join(root, 'assets/js/myrv.js'), 'utf8');
  assert.deepStrictEqual([...new Set(src.match(/myrv_[a-z]+/g))].sort(), ['myrv_calendar', 'myrv_returned', 'myrv_saved']);
  assert.strictEqual((src.match(/\.track\(/g) || []).length, 1);
  assert(/\.track\(name\)/.test(src), 'no parameters on counts');

  for (const f of ['my-rv.html', 'assets/js/myrv.js']) assert(!BAD.test(fs.readFileSync(path.join(root, f), 'utf8')), 'all-clear wording in ' + f);
  assert(!/rel="manifest"/.test(html), 'no manifest, so a home screen icon opens this page');
  console.log('my-rv: all checks passed');
})().catch((e) => { console.error(e.message || e); process.exit(1); });
