#!/usr/bin/env node
/* A runnable check for the converter and power-centre finder.

   WHY: this tool hands somebody a part number for a 120-volt appliance, so the failure that matters is a
   WRONG number, and the second worst is a confident "nothing found" when the chart does name something.
   Three things are therefore asserted rather than assumed:
   1. every replacement the page can print is a row in _data/converters.json, and every row names the
      chart it came from;
   2. the matching behaves the way the page's help text promises, including the cases where it must
      refuse (no match) and the cases where it must show more than one model rather than pick;
   3. the mirror the browser reads is the record, so the two cannot drift.

   Run: node scripts/test-converter-finder.js
*/
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/converterfinder.js'), 'utf8');
const MIRROR = fs.readFileSync(path.join(ROOT, 'assets/js/converters.js'), 'utf8');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, '_data/converters.json'), 'utf8'));
const PAGE = path.join(ROOT, 'tools/rv-converter-finder.html');

let failed = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name + (detail ? '  <- ' + detail : ''));
}

// The tool reads window.RV_CONVERTERS, which is the generated mirror, so the mirror is loaded first.
const sandbox = { module: { exports: {} }, console: console, window: {} };
sandbox.window = sandbox;
vm.runInNewContext(MIRROR, sandbox);
vm.runInNewContext(SRC, sandbox);
const T = sandbox.module.exports;
const W = sandbox.RV_CONVERTERS;

console.log('converter finder');

// 1. the mirror and the record are the same data.
check('the browser mirror carries a record', !!W && Array.isArray(W.records));
check('the mirror and the record have the same number of models',
      W.records.length === DATA.records.length, W.records.length + ' vs ' + DATA.records.length);
check('the mirror carries the coverage caveat', /WFCO|not parsed/i.test(W.coverage || ''));

// 2. every replacement is traceable to a chart, and no row is empty.
const SOURCES = Object.keys(DATA.sources);
let orphan = 0, empty = 0, badSource = 0;
DATA.records.forEach((r) => {
  if (!r.old_maker && !r.old_model) empty++;
  if (!r.replacements || !r.replacements.length) empty++;
  (r.replacements || []).forEach((x) => {
    if (!x.part && !x.note) empty++;
    if (SOURCES.indexOf(x.source) === -1) badSource++;
    if (!(DATA.sources[x.source] || {}).url) orphan++;
  });
});
check('every record names a model and has at least one replacement', empty === 0, String(empty));
check('every replacement names a source key that exists', badSource === 0, String(badSource));
check('  and that source has a URL', orphan === 0, String(orphan));
check('the sources say which charts were parsed',
      DATA.sources.pd.parsed === true && DATA.sources.powermax.parsed === true
      && DATA.sources.wfco.parsed === false);
check('  and the unparsed one says why', !!(DATA.sources.wfco.why_not_parsed));
check('  and the transcribed chart is named on the source', !!(DATA.sources.wfco.transcribed));

/* THE MAKER'S OWN TYPO MUST NOT REACH A READER AS A PART NUMBER. PD's page prints the Parallax 4435
   lithium cell doubled ("PDPD9330..."); the build reads it as PD9330 and flags it. */
(function () {
  const r = DATA.records.filter((x) => x.old_maker === 'Parallax' && x.old_model === '4435')[0];
  check('the doubled cell from the maker is read as a part number, not passed through', !!r);
  if (!r) return;
  const lith = r.replacements.filter((x) => x.battery === 'lithium')[0];
  check('  and its part is PD9330', !!lith && lith.part === 'PD9330', lith && lith.part);
  check('  and it says the chart prints it doubled',
        !!lith && /doubled/.test(lith.note), lith && lith.note);
})();

// 3. the matching, in the order the help text promises.
(function () {
  let r = T.find('Parallax 7355');
  /* TWO MATCHES, AND THAT IS THE POINT. "Parallax 7355" and "Parallax 7355R" are different units that
     take different parts, and a reader who typed the first should be shown the second rather than have
     the tool decide which one is on their bench. What has to hold is the ORDER: the exact model first. */
  check('a maker and a model finds it, and the exact model is first',
        r.matches.length >= 1 && r.matches[0].old_maker === 'Parallax'
        && r.matches[0].old_model === '7355', r.matches.map((m) => m.old_model).join(','));
  check('  and a near-miss variant is shown beside it rather than hidden',
        r.matches.some((m) => m.old_model === '7355R'), r.matches.map((m) => m.old_model).join(','));

  r = T.find('7355');
  check('the model on its own finds it, without needing the maker',
        r.matches.length >= 1 && r.matches[0].old_model === '7355');
  /* TWO MAKERS NOW CARRY A 7355, AND BOTH MUST BE SHOWN: Parallax 7355 carries PD's answer and the
     Magnetek 7355 (transcribed from WFCO's chart) carries WFCO's. The test pins both rather than
     assuming which one sorts first. */
  const p7355 = r.matches.filter((m) => m.old_maker === 'Parallax')[0];
  const m7355 = r.matches.filter((m) => m.old_maker === 'Magnetek')[0];
  check('  and both makers\' 7355 records are shown', !!p7355 && !!m7355,
        r.matches.map((m) => m.old_maker + ' ' + m.old_model).join(','));
  check('  with PD\'s answer on the Parallax record',
        !!p7355 && p7355.replacements.some((x) => x.part === 'PD4060KV'));
  check('  and WFCO\'s on the Magnetek one',
        !!m7355 && m7355.replacements.some((x) => x.part === 'WF-8955-AD'));

  /* CASE MUST NOT MATTER, because the label on the unit is upper-case and nobody types it that way. */
  const lower = T.find('parallax 7355'), upper = T.find('PARALLAX 7355');
  check('case does not change the answer',
        lower.matches.length === upper.matches.length
        && lower.matches[0].old_model === upper.matches[0].old_model,
        lower.matches.length + ' vs ' + upper.matches.length);
  check('a hyphenated entry finds it', T.find('WF-8955MBA').matches.length >= 1);

  /* A MAKER ON ITS OWN IS A BROWSE, NOT A MODEL. It returns that maker's models and no other maker's,
     which is what a reader who does not know their model number is actually asking for. */
  const browse = T.find('parallax');
  check('a maker on its own browses that maker', browse.matches.length > 5, String(browse.matches.length));
  check('  and returns only that maker\'s models',
        browse.matches.every((m) => m.old_maker === 'Parallax'));

  check('a model that is not in the charts finds nothing, rather than guessing',
        T.find('ZZZ-99999').matches.length === 0);
  check('an empty query finds nothing', T.find('').matches.length === 0);
})();

// 4. more than one match is shown as more than one, never silently narrowed.
(function () {
  const r = T.find('8955');
  check('a query matching several models returns all of them', r.matches.length > 1,
        String(r.matches.length));
  const models = r.matches.map((m) => m.old_model);
  check('  and they are the ones the charts name', models.indexOf('8955MBA') !== -1
        || models.some((m) => m.indexOf('8955') !== -1), models.join(','));
})();

// 5. the render states.
(function () {
  const twin = T.render({ step: 'found', matches: T.find('PD9245').matches, exact: 2 });
  check('two spellings of one model make one card', (twin.match(/class="form-legend"/g) || []).length === 1);
  check('the answer comes before the warning', twin.indexOf('form-legend') < twin.indexOf('Can injure you'));
  check('nothing is printed under the box until a search', T.render(null) === '');
  check('results carry no start-over button', !/Start over/.test(T.render({ step: 'none', query: 'x' })));
  const labels = (q) => T.predict(q).map((i) => i.label);
  check('an empty box lists the makers', T.predict('').every((i) => i.browse) && labels('').indexOf('Parallax') !== -1);
  check('typing 9200 offers the 9200 series and the 92xx models',
        labels('9200')[0] === 'Progressive Dynamics 9200 Series' && labels('9200').some((l) => /9260/.test(l)), labels('9200').join(', '));
  check('pd9200 finds it too', labels('pd 9200').indexOf('Progressive Dynamics 9200 Series') !== -1);
  check('part of a maker name offers the maker', labels('para')[0] === 'Parallax');
  check('a maker and part of a number narrows it', labels('parallax 73').every((l) => /^Parallax 73/.test(l)) && labels('parallax 73').length > 2);
  check('one line per model', new Set(labels('9200').map(T.norm)).size === labels('9200').length, labels('9200').join(', '));
  ['wfco 8955', 'progressive dynamics 9260', 'WFCO 9855', 'wfco 89', 'progressive dynamics 92', 'magnetek 7300', 'wfco 8900'].forEach((q) =>
    check('list is not empty for "' + q + '"', labels(q).length > 0));
  check('"wfco 8955" lists only WFCO', labels('wfco 8955').every((l) => /^WFCO /.test(l)));
  ['pd9200', 'PD9100', 'PD9000', 'progressive dynamics pd9200', 'Progressive Dynamics 9200 IntelliPower converter'].forEach((q) =>
    check(q + ' answers with its series', T.find(q).matches.some((m) => /Series/.test(m.old_model))));
  check('intellipower is Progressive Dynamics', labels('intellipower').length > 3 && labels('9200 intellipower')[0] === 'Progressive Dynamics 9200 Series');
  check('maker counts match the list', T.predict('').every((m) => {
    const n = labels(m.value).filter((l) => l.indexOf(m.label + ' ') === 0).length;
    return m.sub === (n === 1 ? 'See 1 model' : 'See all ' + n + ' models');
  }), T.predict('').map((m) => m.label + ':' + m.sub).join(', '));
  check('no doubled "did you mean" button', new Set(T.find('9206').suggestions.map(T.norm)).size === T.find('9206').suggestions.length);
  check('nonsense offers nothing', labels('zzzz').length === 0);
  check('every model offered answers when picked',
        W.records.every((r) => T.find((r.old_maker + ' ' + r.old_model).trim()).matches.length > 0));
  const none = T.render({ step: 'none', query: 'ZZZ-99999' });
  check('a no-match says so in the answer, not as an error', /No exact match/.test(none));
  check('  and it does not claim there is no replacement', /not mean there is no replacement/.test(none));
  check('  and offers to pick by size', none.indexOf('data-cf="box"') !== -1 && none.indexOf('data-cf="panel"') !== -1);
  const picked = T.render({ step: 'none', query: 'ZZZ', box: 'box' });
  check('  a box lists deck mounts with amps and size', /WF-9855-AD/.test(picked) && /55 amps/.test(picked) && !/WF-8955-AD/.test(picked));
  check('  and every no-match carries the power warning', /Before you open the panel/.test(none));

  /* NEAR NUMBERS ARE NEVER THE ANSWER. Each of these must answer nothing and offer the right button. */
  [['6345A', 'Magnetek 6345'], ['6345Q', 'Parallax 6345'], ['73SS', null], ['355', 'Parallax 7355'],
   ['7356', 'Parallax 7355'], ['3755', 'Parallax 7355'], ['63O5', null], ['7O45', null],
   ['DLS 5S', 'Iota DLS-55'], ['Paralax 7345', 'Parallax 7345'], ['magnatek 6345', 'Magnetek 6345'],
   ['PD 9260 C', 'Progressive Dynamics PD9260']].forEach(([q, want]) => {
    const res = T.find(q);
    check('"' + q + '" is not answered', res.matches.length === 0,
          res.matches.map((m) => m.old_model).join(','));
    if (want) check('  and suggests ' + want, res.suggestions.map(T.norm).indexOf(T.norm(want)) !== -1, res.suggestions.join(', '));
  });
  /* A REAL NUMBER TYPED CORRECTLY is never offered a different unit. */
  ['900', '930', '940', '950', 'Magnetek 950', '935M', '735', 'CS2000XL', 'CS3000XL', 'CS6000', 'PC-201', 'PC-301', 'PC-401',
   '6606', '6612', '6620', '6626', '7435', '775', '924', '3215', '3240PX', 'ELX-45'].forEach((q) => {
    const res = T.find(q);
    check(q + ' gets no other model offered', res.matches.length === 0 && res.suggestions.length === 0, res.suggestions.join(', '));
  });
  const other = /transfer|inverter|energy/i;
  const offered = (q) => T.find(q).suggestions.filter((l) => W.records.some((r) => (r.old_maker + ' ' + r.old_model) === l && other.test(r.kind)));
  check('a bare number is never offered a switch or an inverter',
        ['1001', '2001', '3001', '6345A', '9000'].every((q) => !offered(q).length));
  check('but a mistyped switch number still finds its switch', T.find('ITS-3OR').suggestions.indexOf('Iota ITS-30R') !== -1,
        T.find('ITS-3OR').suggestions.join(', '));

  check('letter O for zero suggests the zero', T.find('DLS3O').suggestions.indexOf('Iota DLS-30') !== -1
        || T.find('DLS3O').matches.length > 0);

  /* SERIES ADVICE is only for a model with no row, and is labelled as such. */
  const s32 = T.find('Magnetek 3240PX');
  check('3240PX gets 3200 series advice at 40 amps', !!s32.series && s32.series.kind === '3200' && s32.series.amps === 40);
  check('  without the fuse block note', s32.series.fuseBlock === false);
  check('  and B or T turns it on', T.find('3240BX').series.fuseBlock === true);
  check('6325 gets RU series advice', (T.find('6325').series || {}).kind === 'ru');
  check('a model with rows gets no series advice', T.find('6345').series === null && T.find('6345A').series === null);
  check('another maker gets no series advice', T.find('Iota 6325').series === null);
  const sr = T.render(Object.assign(s32, { step: 'none' }));
  check('series advice says it is not an exact match', /not an exact match/.test(sr) && /4400 series/.test(sr));
  const mag = T.find('Magnetek 6335');
  check('a Magnetek query now resolves',
        mag.matches.length >= 1 && mag.matches[0].old_maker === 'Magnetek',
        mag.matches.map((m) => m.old_maker + ' ' + m.old_model).join(','));
  check('  to the part WFCO\'s chart prints, WF-8935-AD',
        mag.matches.length >= 1 && mag.matches[0].replacements.some((x) => x.part === 'WF-8935-AD'));
  const mag7355 = T.find('Magnetek 7355');
  check('  and the 7300 series resolves too',
        mag7355.matches.length >= 1
        && mag7355.matches[0].replacements.some((x) => x.part === 'WF-8955-AD'));

  const rec = DATA.records.filter((x) => x.old_maker === 'Parallax' && x.old_model === '7355')[0];
  const found = T.render({ step: 'found', matches: [rec] });
  check('a found record names the model', found.indexOf('7355') !== -1);
  check('  and the replacement part', found.indexOf('PD4060KV') !== -1);
  check('  and cites the chart it came from', /progressivedyn\.com/.test(found));
  check('  and says what the thing is', /Wall Mount/.test(found));
  check('  and does not print a pill for a non-clickable label', found.indexOf('class="chip"') === -1);

  const many = T.render({ step: 'found', matches: T.find('8955').matches });
  check('several matches are introduced as several, not as one',
        /models match that/.test(many));

  const escaped = T.render({ step: 'none', query: '<script>x</script>' });
  check('a query is escaped, not injected',
        escaped.indexOf('<script>x</script>') === -1 && escaped.indexOf('&lt;script&gt;') !== -1);
})();

/* PROOF, NOT A CLAIM. Model numbers from Parallax's own papers and from real owners' question titles,
   none typed from memory. The counts are pinned so a change that loses coverage fails here. */
(function () {
  const list = ('555 775 924 935M 6606 6612 6620 6626 6720 7240 7255 PC-201 PC-301 PC-401 3215 3240PX 4435 4445 4455 '
    + '5355 5365 5375 7330 7340 7345 7355 7345R 7355R 7345RU 7355RU 7430 7435 7440 7445 7455 7465 8345 8355 8365 8375 '
    + 'ELX-20 ELX-45 ELX-60 CS2000XL CS3000XL CS6000 930 940 950 3240 6325 6332 6345').split(' ');
  const c = { answer: 0, series: 0, suggest: 0, picker: 0 };
  list.forEach((q) => {
    const r = T.find(q);
    c[r.matches.length ? 'answer' : r.series ? 'series' : r.suggestions.length ? 'suggest' : 'picker']++;
  });
  console.log('  sourced list of ' + list.length + ':', JSON.stringify(c));
  check('the sourced list keeps its exact answers and series advice', c.answer >= 28 && c.series >= 5, JSON.stringify(c));
  check('a number that only appears when a hyphen is dropped is not answered', T.find('345').matches.length === 0);
  ['900', '1000', '1800', '2000', '100', '240', '1012', '10031'].forEach((q) =>
    check('bare ' + q + ' is not answered with another product', T.find(q).matches.length === 0));
  check('9260 does not pull in the -230 model', !T.find('9260').matches.some((m) => /230/.test(m.old_model)));
  const panel = T.render({ step: 'found', matches: T.find('Parallax 7355').matches.slice(0, 1) });
  check('panel and section answers are told apart', /converter section only/.test(panel) && /complete power center/.test(panel));
  [['Parallax 7355', '8355'], ['Parallax 7345', '8345'], ['Parallax 555', '5355']].forEach(([q, part]) =>
    check(part + ' is labeled a complete power center',
          T.render({ step: 'found', matches: T.find(q).matches.slice(0, 1) }).indexOf('<b>' + part + '</b> (complete power center)') !== -1));
  const big = T.render(Object.assign(T.find('3275'), { step: 'none' }));
  check('no 4400 size is named above 55 amps', !/Replace it with a Parallax 4400/.test(big));
})();

// 6. the page wires what the tool reads, and cites what it prints.
check('the tool page exists', fs.existsSync(PAGE));
if (fs.existsSync(PAGE)) {
  const html = fs.readFileSync(PAGE, 'utf8');
  check('the page loads the record', /assets\/js\/converters\.js/.test(html));
  check('the page loads the finder', /assets\/js\/converterfinder\.js/.test(html));
  check('the page carries the result element', /id="cf-result"/.test(html));
  check('the page states the first question in its own HTML, for a reader without script',
        /id="cf-model"/.test(html) && /data-cf="find"/.test(html));
  check('  as a search box with a list under it', /role="combobox"/.test(html) && /id="cf-list"/.test(html));
  check('the page links the WFCO chart', /wfcotech\.com/.test(html));
  check('the page cites every source the record uses', Object.keys(DATA.sources).every((k) => html.indexOf(DATA.sources[k].url.replace(/&/g, '&amp;')) !== -1));
  check('the page cites the two parsed charts',
        /progressivedyn\.com/.test(html) && /powermaxconverters\.com/.test(html));
}

console.log(failed ? '\n' + failed + ' failure(s)' : '\nConverter finder: all checks passed');
process.exit(failed ? 1 : 0);
