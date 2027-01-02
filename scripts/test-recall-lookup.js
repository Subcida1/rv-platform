#!/usr/bin/env node
/* A runnable check for the RV recall lookup.

   WHY: this tool answers a safety question, so the two failures that matter are a MISS and a FALSE
   ALL-CLEAR. Both come from the same place, which is asking the wrong name. NHTSA files one maker's recalls
   under several make strings (Jayco appears as JAYCO, JAYCO FIFTH WHEEL and JAYCO TRAVEL TRAILER),
   so a lookup that tries only the first one silently misses campaigns while looking like it worked.
   The alias map is therefore asserted here rather than trusted.

   It also asserts the one thing the page must never get wrong: a motorhome VIN is the CHASSIS, and
   the branch that decides that is walked against a real decoded record.

   The tool's data record is _data/recalls.json, so this file holds the JS and the JSON to the same
   facts, which is the only thing stopping the two drifting.

   Run: node scripts/test-recall-lookup.js
*/
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/recalllookup.js'), 'utf8');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, '_data/recalls.json'), 'utf8'));
const PAGE = path.join(ROOT, 'tools/rv-recall-lookup.html');
const CA = path.join(ROOT, 'assets/js/recalls-ca.js');

let failed = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name + (detail ? '  <- ' + detail : ''));
}

// The module exports itself; no DOM is needed for the pure half.
const sandbox = { module: { exports: {} }, console: console };
vm.runInNewContext(SRC, sandbox);
const T = sandbox.module.exports;

// 1. the JS maker map and the record agree, entry for entry.
const jsonById = {};
DATA.makers.forEach((m) => { jsonById[m.id] = m; });
check('the record and the JS carry the same number of makers',
      DATA.makers.length === T.MAKERS.length,
      'json ' + DATA.makers.length + ' vs js ' + T.MAKERS.length);
Object.keys(jsonById).forEach((id) => {
  const j = jsonById[id];
  const js = T.MAKERS.filter((m) => m.id === id)[0];
  check('the JS has the maker ' + id, !!js);
  if (!js) return;
  check('  and the two agree on the name for ' + id, js.name === j.name, js.name + ' vs ' + j.name);
  check('  and on every NHTSA spelling for ' + id,
        JSON.stringify(js.nhtsa) === JSON.stringify(j.nhtsa),
        JSON.stringify(js.nhtsa) + ' vs ' + JSON.stringify(j.nhtsa));
  check('  and on the maker lookup URL for ' + id,
        (js.lookup || null) === (j.lookup || null));
});

// 2. the alias problem, which is the reason the map exists at all.
check('every maker carries at least one NHTSA spelling',
      DATA.makers.every((m) => m.nhtsa && m.nhtsa.length));
check('at least one maker files under more than one spelling',
      DATA.makers.filter((m) => m.nhtsa.length > 1).length > 0);
(function () {
  const j = T.resolveMake('jayco');
  check('typing "jayco" resolves to Jayco', !!j && j.id === 'jayco');
  check('  and it brings every spelling Jayco files under',
        j && j.nhtsa.length === 3, j && j.nhtsa.join(' / '));
  check('  so a lookup tries all three rather than only the first',
        T.aliasesFor('jayco').length === 3);
})();
check('a maker name with a suffix still resolves',
      (T.resolveMake('Grand Design RV') || {}).id === 'grand-design');
check('a lower-case spelling resolves', (T.resolveMake('winnebago') || {}).id === 'winnebago');
check('an NHTSA spelling resolves to the same maker as the name',
      (T.resolveMake('JAYCO TRAVEL TRAILER') || {}).id === 'jayco');
check('an unknown maker resolves to nothing rather than guessing',
      T.resolveMake('Some Trailer Co') === null);
check('  and an unknown maker is still searched, under what was typed',
      JSON.stringify(T.aliasesFor('Some Trailer Co')) === JSON.stringify(['SOME TRAILER CO']));
check('an empty make asks for nothing at all', T.aliasesFor('').length === 0);

// 3. the chassis branch. The record is a real DecodeVinValues response for a Winnebago on a Ford
//    E-450 chassis, which is the case the whole tool exists to get right.
(function () {
  const fordCutaway = {
    Make: 'FORD', Model: 'E-450', ModelYear: '2019',
    VehicleType: 'INCOMPLETE VEHICLE', BodyClass: 'Incomplete - Cutaway',
    GVWR: 'Class 4: 14,001 - 16,000 lb (6,350 - 7,258 kg)'
  };
  const b = T.branch(fordCutaway);
  check('a cutaway motorhome VIN branches to the chassis', b.kind === 'chassis', b.kind);
  check('  and the chassis maker is the one that gets asked', b.make === 'FORD');
  check('a trailer VIN branches to the RV maker',
        T.branch({ Make: 'JAYCO', Model: 'JAY FLIGHT', VehicleType: 'TRAILER' }).kind === 'towable');
  check('a complete vehicle is neither', T.branch({ Make: 'MERCEDES', Model: 'SPRINTER',
        VehicleType: 'TRUCK', BodyClass: 'Van' }).kind === 'vehicle');
  check('an empty decode does not throw',
        T.branch({}).kind === 'vehicle' && T.branch(null).kind === 'vehicle');
})();

// 4. the URLs the tool builds, exactly as the API wants them.
check('the recall URL carries make, model and year',
      T.recallUrl('JAYCO', 'JAY FLIGHT', '2022')
      === 'https://api.nhtsa.gov/recalls/recallsByVehicle?make=JAYCO&model=JAY%20FLIGHT&modelYear=2022');
check('the complaint URL is the same shape',
      T.complaintUrl('A', 'B', '2020').indexOf('/complaints/complaintsByVehicle?') !== -1);
check('the decode URL asks for JSON',
      T.decodeUrl('1FDXE4FS0KDC00000').indexOf('/DecodeVinValues/1FDXE4FS0KDC00000?format=json') !== -1);
check('a maker with an ampersand is encoded rather than broken',
      T.recallUrl('SUNSET PARK & RV', 'X', '2020').indexOf('SUNSET%20PARK%20%26%20RV') !== -1);

// 5. a VIN is checked before it is sent, because the letters I, O and Q are never used in one.
check('a 17-character VIN passes', T.vinLooksSane('1FDXE4FS0KDC00000'));
check('a short VIN does not pass', !T.vinLooksSane('1FDXE4FS0KDC0000'));
check('a VIN containing I, O or Q does not pass', !T.vinLooksSane('1FDXE4FS0KDC0000I'));
check('a lower-case VIN passes', T.vinLooksSane('1fdxe4fs0kdc00000'));

// 6. a campaign is reformatted, and nothing is invented.
(function () {
  const f = T.formatCampaign({ NHTSACampaignNumber: '21V685000', Component: 'LPG SYSTEMS',
    Summary: 'S', Consequence: 'C', Remedy: 'R', ReportReceivedDate: '02/09/2021' });
  check('a campaign keeps its number', f.campaign === '21V685000');
  check('  and its component', f.component === 'LPG SYSTEMS');
  check('  and its date', f.date === '02/09/2021');
  const empty = T.formatCampaign({});
  check('an empty campaign invents no fields',
        empty.campaign === '' && empty.summary === '' && empty.consequence === '');
  check('a null campaign does not throw', T.formatCampaign(null).campaign === '');
})();

// 7. the render states, and the caveat the result must carry.
(function () {
  check('nothing typed renders nothing', T.render() === '' && T.render({ step: 'idle' }) === '');

  const chassis = T.render({ step: 'result',
    decoded: { make: 'Ford', model: 'E-450', year: '2019', kind: 'chassis' },
    maker: null, campaigns: [{ NHTSACampaignNumber: '19V123000', Component: 'X', Summary: 'S' }],
    complaints: [] });
  check('a chassis result says the VIN is the chassis, not the coach',
        chassis.indexOf('chassis') !== -1 && chassis.indexOf('coach') !== -1);
  check('  and it carries the campaign number', chassis.indexOf('19V123000') !== -1);
  check('  and it refuses to call the unit clear', /does not mean yours is/i.test(chassis));

  const none = T.render({ step: 'result',
    decoded: { make: 'Jayco', model: 'X', year: '2020', kind: 'towable' }, maker: null,
    campaigns: [], complaints: [] });
  check('no campaigns is stated as an answer rather than hidden', /No recalls came back/.test(none));
  check('  and it is not called clear', /does not mean yours is clear/.test(none));

  const err = T.render({ step: 'error', message: '<script>alert(1)</script>' });
  check('an error message is escaped, not injected',
        err.indexOf('<script>alert(1)</script>') === -1 && err.indexOf('&lt;script&gt;') !== -1);

  const withMaker = T.render({ step: 'result',
    decoded: { make: 'Newmar', model: 'X', year: '2020', kind: 'vehicle' },
    maker: { id: 'newmar', name: 'Newmar', lookup: 'https://www.newmarcorp.com/owners/safety-recalls',
             lookupNote: 'n' },
    campaigns: [], complaints: [] });
  check('a maker with its own lookup gets it linked',
        withMaker.indexOf('newmarcorp.com/owners/safety-recalls') !== -1);
  check('  and a maker without one is sent to NHTSA', none.indexOf('href="https://www.nhtsa.gov/recalls"') !== -1);
})();

// 7b. one box takes a VIN or a year, make and model.
(function () {
  check('a VIN is read as a VIN', T.parseQuery(' 1fdxe4fs0kdc00000 ').vin === '1FDXE4FS0KDC00000');
  const q = T.parseQuery('2021 jayco eagle');
  check('year, make and model are read', q.year === '2021' && q.make === 'Jayco' && q.model === 'eagle' && !q.vin);
  const two = T.parseQuery('Grand Design Reflection 2022');
  check('  in any order, with a two-word make', two.year === '2022' && two.make === 'Grand Design' && two.model === 'Reflection');
  const u = T.parseQuery('2020 Acme Roamer');
  check('  and an unknown make is still searched', u.make === 'Acme' && u.model === 'Roamer' && u.maker === null);
})();

// 8. the Canada block degrades rather than pretending there is no Canadian data.
(function () {
  const empty = T.canadaHtml([], 'https://example.org/tc');
  check('with no snapshot the Canada block still links the real database',
        empty.indexOf('https://example.org/tc') !== -1);
  check('  and says why it is a link rather than a query',
        /does not let a web page ask/i.test(empty));
  const some = T.canadaHtml([{ title: 'GRAND DESIGN RV issued a recall', url: 'https://x/1', date: '2026-09-24' }],
                            'https://example.org/tc');
  check('with a snapshot the records are listed', some.indexOf('https://x/1') !== -1);
  check('  and the snapshot is labelled as one', /snapshot/i.test(some));
})();

// 9. the page wires the scripts and the elements the tool draws into.
check('the tool page exists', fs.existsSync(PAGE));
if (fs.existsSync(PAGE)) {
  const html = fs.readFileSync(PAGE, 'utf8');
  check('the page loads recalllookup.js', /assets\/js\/recalllookup\.js/.test(html));
  check('the page loads the Canada snapshot', /assets\/js\/recalls-ca\.js/.test(html));
  check('the page carries the result element', /id="rl-result"/.test(html));
  check('the page carries the Canada element', /id="rl-canada"/.test(html));
  check('the page states the question in its own HTML, for a reader without script',
        /for="rl-q"/.test(html) && /id="rl-q"/.test(html));
  check('the page names the chassis problem in its own prose',
        /VIN belongs to that chassis|not the coach/i.test(html));
  check('the page links the recalls and bulletins page',
        /href="\/manuals\/recalls"/.test(html));

  /* EVERY CITED URL IS ONE THE RECORD LISTS. A hand-written source line can otherwise name a
     document that nothing in _data/recalls.json stands behind. The slice stops at the end of the
     sources list, so a link in the body copy or a script tag is not read as a source. */
  const srcsStart = html.indexOf('<div class="card srcs">');
  const srcsEnd = html.indexOf('</ul>', srcsStart);
  const cited = (html.slice(srcsStart, srcsEnd).match(/https?:\/\/[^"'\s)]+/g) || [])
    .map((u) => u.replace(/&amp;/g, '&'));
  const known = new Set(Object.keys(DATA.sources).map((k) => DATA.sources[k].url));
  const unknown = cited.filter((u) => !known.has(u));
  check('every source URL on the page is one the record lists', unknown.length === 0,
        unknown.join(', '));
  check('  and the page cites more than a handful of them', cited.length >= 8, String(cited.length));
}

// 10. the Canada snapshot, if it is present, is Transport Canada's and nothing else.
if (fs.existsSync(CA)) {
  const ca = fs.readFileSync(CA, 'utf8');
  check('the Canada snapshot sets the global the tool reads', /window\.RV_CA_RECALLS\s*=/.test(ca));
  check('  and every record in it points at Transport Canada',
        (ca.match(/https?:\/\/[^"']+/g) || []).every((u) => u.indexOf('tc.gc.ca') !== -1));
  check('  and it says it is generated rather than hand-written', /Generated by/.test(ca));
}

// 11. worst first. The text below is verbatim from real NHTSA records.
(function () {
  const fire = { NHTSACampaignNumber: '21V685000', Component: 'EQUIPMENT:RECREATIONAL VEHICLE/TRAILER:LPG SYSTEMS',
    Consequence: 'Increased propane pressure can enlarge the flames in gas appliances, increasing the risk of a fire.' };
  const crash = { NHTSACampaignNumber: 'B', Component: 'TRAILER HITCHES',
    Consequence: 'A trailer that detaches from the tow vehicle can increase the risk of a crash.' };
  const hurt = { NHTSACampaignNumber: 'C', Component: 'STRUCTURE', Consequence: 'increases the risk of injury' };
  check('fire ranks above crash, crash above injury, injury above nothing',
        T.rank(fire) < T.rank(crash) && T.rank(crash) < T.rank(hurt) && T.rank(hurt) < T.rank({}));
  check('a null campaign does not throw', T.rank(null) === T.rank({}));
  const out = T.render({ step: 'result',
    decoded: { make: 'Jayco', model: 'Eagle', year: '2021', kind: 'search' }, maker: null,
    campaigns: [hurt, crash, fire], complaints: [] });
  check('the list is worst first',
        out.indexOf('id="c-21V685000"') < out.indexOf('id="c-B"') && out.indexOf('id="c-B"') < out.indexOf('id="c-C"'));
  check('  and the counts are shown', /1 with fire risk/.test(out) && /1 with crash risk/.test(out));
  check('  and says the sorting is ours', /Sorted by us/.test(out));
  check('a propane component reads in plain words', T.partName(fire.Component) === 'Propane system');
  check('an NHTSA date is day first', T.niceDate('02/09/2021') === 'Sep 2, 2021', T.niceDate('02/09/2021'));
})();

// 12. a campaign is a linkable address with its report.
(function () {
  const html = T.campaignHtml({ NHTSACampaignNumber: '21V685000', Component: 'LPG SYSTEMS',
    Summary: '<b>s</b>', Consequence: 'risk of a fire' });
  check('a campaign carries an id so it can be linked', html.indexOf('id="c-21V685000"') !== -1);
  check('  and links its federal report', html.indexOf('nhtsaId=21V685000') !== -1);
  check('  and escapes the record text', html.indexOf('<b>s</b>') === -1);
})();

// 14. the directory link on a result with campaigns (quick wins #17, 2026-10-16).
(function () {
  const withCampaigns = T.render({ step: 'result',
    decoded: { make: 'Jayco', model: 'Jay Flight', year: '2022', kind: 'towable' }, maker: null,
    campaigns: [{ NHTSACampaignNumber: 'A', Component: 'LPG SYSTEMS', Summary: 's', Consequence: 'risk of a fire' }],
    complaints: [] });
  check('a result with campaigns offers the directory for the repair work',
        /What to do/.test(withCampaigns) && withCampaigns.indexOf('href="/directory/"') !== -1);
  check('  and says the repair is dealer work, free to the owner',
        /repaired by a dealer/.test(withCampaigns) && /free to the owner/.test(withCampaigns));
  const noCampaigns = T.render({ step: 'result',
    decoded: { make: 'X', model: 'Y', year: '2020', kind: 'towable' }, maker: null, campaigns: [], complaints: [] });
  check('an empty result does not carry it', !/What to do/.test(noCampaigns));
})();

// 15. the misses the 2026-12-23 review found.
(function () {
  check('a 17-character name with a year is not a VIN', !T.parseQuery('Winnebago View 2021').vin);
  check('a spaced name with an O is not a VIN', !T.parseQuery('Jayco Greyhawk 29MV').vin);
  check('  and zero results is never announced as clear',
        /does not mean yours is clear.*incomplete/.test(T.statusLine({ campaigns: [], partial: true })));
  check('two years with neither first is not guessed', T.parseQuery('Lance 1995 2020').twoYears === true);
  check('  and a leading year wins', T.parseQuery('2020 Lance 1995').year === '2020');
  check('an unknown two-word make is asked as two words',
        T.pairsFor(T.parseQuery('2010 Holiday Rambler Ambassador')).some((p) => p[0] === 'HOLIDAY RAMBLER' && p[1] === 'Ambassador'));
  check('carbon monoxide and shock rank above crash',
        T.rank({ Consequence: 'carbon monoxide poisoning' }) < T.rank({ Consequence: 'a crash' })
        && T.rank({ Consequence: 'electric shock' }) < T.rank({ Consequence: 'a crash' }));
  const flagged = (c) => T.render({ step: 'result', decoded: { make: 'Jayco', model: 'Eagle', year: '2021', kind: 'search' }, campaigns: [c] });
  check('NHTSA do-not-drive and park-outside flags are shown', /Do not drive or tow it/.test(flagged({ parkIt: true })) && /Park it outside/.test(flagged({ parkOutSide: true })));
  check('and not shown when NHTSA did not set them', !/federal warning/.test(flagged({ parkIt: false, parkOutSide: false })));
  check('an appliance maker is not answered with an empty recall list', /not appliances/.test(T.render({ step: 'appliance' })));
  const wb = T.render({ step: 'result', decoded: { make: 'Winnebago', model: 'Minnie', year: '2021', kind: 'search' },
    maker: T.resolveMake('winnebago'), campaigns: [], complaints: [], partial: true });
  check('Winnebago sends the main button to NHTSA', />Check my VIN with NHTSA</.test(wb));
  check('a partial answer says so', /may be incomplete/.test(wb));
})();

(async function () {
  // every maker name is asked and merged; a failure is never a silent "no recalls"
  sandbox.fetch = async (url) => {
    if (url.indexOf('make=DOWN') !== -1) throw new Error('down');
    const id = /make=THOR&/.test(url) ? ['A', 'B'] : ['A'];
    return { ok: true, json: async () => ({ results: id.map((n) => ({ NHTSACampaignNumber: n })) }) };
  };
  const both = await T.askAll([['THOR MOTOR COACH', 'X'], ['THOR', 'X']], '2016');
  check('recalls under a second maker name are not missed', both.campaigns.length === 2 && !both.partial);
  const part = await T.askAll([['THOR', 'X'], ['DOWN', 'X']], '2016');
  check('a failed name marks the list incomplete', part.partial === true);
  const none = await T.askAll([['DOWN', 'X']], '2016').then(() => false, () => true);
  check('all requests failing is an error', none);

  console.log(failed ? '\n' + failed + ' failure(s)' : '\nRecall lookup: all checks passed');
  process.exit(failed ? 1 : 0);
})();
const rows = [['Keystone', 'Passport'], ['Keystone', 'Montana'], ['Keystone', 'Montana High Country'], ['Jayco', 'Eagle']];
const first = t => { const r = require(path.join(ROOT, 'assets/js/recalllookup.js')).matchModels(t, rows)[0]; return r ? r.make + ' ' + r.model : ''; };
check('a floorplan after the name still suggests the model', first('2018 Keystone Passport 2890 RL') === 'Keystone Passport');
check('a model name alone is suggested', first('passp') === 'Keystone Passport');
check('the longest full name wins', first('keystone montana high country 381') === 'Keystone Montana High Country');
const shorter = require(path.join(ROOT, 'assets/js/recalllookup.js')).withShorter;
const names = p => shorter(p).map(x => x[1]).join('|');
check('a floorplan number is also searched without it', names([['KEYSTONE', 'Passport 2890 RL']]) === 'Passport 2890 RL|Passport 2890|Passport');
check('a sub-line is also searched under the shorter name', names([['KEYSTONE', 'Cougar Half-Ton']]) === 'Cougar Half-Ton|Cougar');
check('a one-word model is searched once', names([['KEYSTONE', 'Passport']]) === 'Passport');

