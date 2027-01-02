#!/usr/bin/env node
/* A runnable check for the refrigerator control-board finder.

   WHY: the tool hands somebody a board number for a part that costs real money and that they will order
   before fitting. The failures that matter are a WRONG board and a missing production-range distinction,
   because a Dometic model built with two different boards returns one number if the ranges are dropped.

   Run: node scripts/test-board-finder.js
*/
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/boardfinder.js'), 'utf8');
const MIRROR = fs.readFileSync(path.join(ROOT, 'assets/js/dinosaurboards.js'), 'utf8');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, '_data/dinosaur-boards.json'), 'utf8'));
const PAGE = path.join(ROOT, 'tools/rv-appliance-board-finder.html');

let failed = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name + (detail ? '  <- ' + detail : ''));
}

const sandbox = { module: { exports: {} }, console: console, window: {} };
sandbox.window = sandbox;
vm.runInNewContext(MIRROR, sandbox);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/moreboards.js'), 'utf8'), sandbox);
vm.runInNewContext(SRC, sandbox);
const T = sandbox.module.exports;
const W = sandbox.RV_DINOSAUR;

console.log('fridge board finder');

// 1. the mirror is the record.
check('the browser mirror carries a record', !!W && Array.isArray(W.dometic_by_part));
check('the mirror and the record have the same number of Dometic part pairs',
      W.dometic_by_part.length === DATA.dometic_by_part.length);
check('  and of Dometic models', W.dometic_by_model.length === DATA.dometic_by_model.length);
check('  and of Norcold models', W.norcold.length === DATA.norcold.length);
check('the mirror says all four charts are read',
      /all four/i.test(W.coverage || ''), W.coverage);

// 2. every row is complete and traceable.
let empty = 0, badSource = 0;
DATA.dometic_by_part.forEach((r) => {
  if (!r.old || !r.new) empty++;
  if (!DATA.sources[r.source || 'dometic']) badSource++;
});
DATA.dometic_by_model.forEach((r) => { if (!r.model) empty++; });
DATA.norcold.forEach((r) => { if (!r.model || (!r.control && !r.eyebrow)) empty++; });
check('no row is missing the thing it maps from or to', empty === 0, String(empty));
check('all four charts are named as sources with a URL',
      Object.keys(DATA.sources).length === 4
      && Object.values(DATA.sources).every((s) => /^https:\/\//.test(s.url)),
      Object.keys(DATA.sources).join(','));

/* THE PRODUCTION RANGES ARE THE POINT. A Dometic model built with two different boards must return both,
   because returning one would be a coin flip on a part the reader is about to order. */
(function () {
  const withRanges = DATA.dometic_by_model.filter((m) => m.ranges && m.ranges.length);
  check('some Dometic models carry more than one board by production range',
        withRanges.length > 0, String(withRanges.length));
  /* One range printed against two boards (NDR 1062) cannot be settled by the production number. */
  const twice = (x) => x.ranges.some((p, i) => x.ranges.some((q, j) => j > i && p.prod === q.prod && p.board !== q.board));
  const m = withRanges.find((x) => !twice(x));
  const dup = T.find('NDR 1062');
  check('two boards for one production range sends the reader to the old board',
        /number printed on your old board/.test(T.render({ step: 'found', matches: dup.matches, query: 'NDR 1062' })));
  const html = T.render({ step: 'found', matches: [{
    kind: 'dometic-model', key: m.model, label: m.model, maker: 'Dometic', board: m.board,
    ranges: m.ranges, source: 'dometic' }] });
  check('  and the answer shows every range rather than picking one',
        html.indexOf(m.ranges[0].prod) !== -1 && html.indexOf(m.ranges[0].board) !== -1);
  check('  and it says where the production number is',
        /rating plate/.test(html));
})();

/* THE MAKER'S OWN REFUSAL MUST SURVIVE. One Dometic part returns "See Service Alert" instead of a board
   number; printing that as if it were a part number would be worse than printing nothing. */
(function () {
  const alert = DATA.dometic_by_part.filter((r) => /service alert/i.test(r.new));
  check('the chart has a row that says to check a service alert', alert.length > 0, String(alert.length));
  if (!alert.length) return;
  const html = T.render({ step: 'found', matches: [{
    kind: 'dometic-part', key: alert[0].old, label: alert[0].old, maker: 'Dometic',
    board: alert[0].new, ranges: [], source: 'dometic' }] });
  check('  and the answer explains it rather than presenting it as a board',
        /does not name a replacement/.test(html) && /not a straight swap/.test(html));
})();

// 3. the matching.
(function () {
  let r = T.find('RM 2652');
  check('a Dometic model finds it', r.matches.length >= 1 && /RM ?2652/i.test(r.matches[0].label),
        r.matches.map((m) => m.label).join(','));
  /* RM 2652 has NO single board in the chart: it has three, one per production range. That is the
     ordinary case for an older Dometic and it is the whole reason the ranges are carried. */
  const m2652 = r.matches[0];
  check('  and it carries the production ranges rather than one board',
        (!m2652.board) && (m2652.ranges || []).length === 3,
        'board=' + m2652.board + ' ranges=' + (m2652.ranges || []).length);
  check('  and every range names a Dinosaur board',
        (m2652.ranges || []).every((x) => /P-711|P246|P1338|3850/.test(x.board)),
        (m2652.ranges || []).map((x) => x.board).join(', '));

  r = T.find('652 2-way (short wires)');
  check('a Norcold model finds it', r.matches.length >= 1);
  check('  and returns both the control board and the eyebrow',
        r.matches[0].board === '61647422' && r.matches[0].eyebrow === '61647322',
        r.matches[0].board + ' / ' + r.matches[0].eyebrow);

  r = T.find('2931842.01');
  check('a Dometic board part number finds it', r.matches.length >= 1);
  check('  and maps to the Dinosaur board', r.matches[0].board === 'Micro P-711', r.matches[0].board);

  check('case does not matter', T.find('rm 2652').matches.length === T.find('RM 2652').matches.length);
  check('something not in the charts finds nothing', T.find('ZZZ-99999').matches.length === 0);
  check('an empty query finds nothing', T.find('').matches.length === 0);
})();

// 4. the render states.
(function () {
  const none = T.render({ step: 'none', query: 'ZZZ-99999' });
  check('a no-match says so rather than failing', /No match/.test(none));
  check('  and does not claim there is no replacement',
        /not the same as there being no replacement/.test(none));
  check('  and says our lists were searched', /None of our lists/.test(none));
  check('  and sends the reader to the number printed on the board', /number printed on it/.test(none));
  check('  and does not claim a chart was left unread', !/not read/i.test(none));

  const escaped = T.render({ step: 'none', query: '<script>x</script>' });
  check('a query is escaped, not injected',
        escaped.indexOf('<script>x</script>') === -1 && escaped.indexOf('&lt;script&gt;') !== -1);

  const one = T.render({ step: 'found', matches: T.find('RM 2652').matches });
  check('a found record cites the chart it came from', /dinosaurelectronics\.com/.test(one));
  check('  and does not print a pill for a non-clickable label', one.indexOf('class="chip"') === -1);
})();

// 5. the page wires what the tool reads.
check('the tool page exists', fs.existsSync(PAGE));
if (fs.existsSync(PAGE)) {
  const html = fs.readFileSync(PAGE, 'utf8');
  check('the page loads the record', /assets\/js\/dinosaurboards\.js/.test(html));
  check('the page loads the finder', /assets\/js\/boardfinder\.js/.test(html));
  check('the page carries the result element', /id="bf-result"/.test(html));
  check('the page states the first question in its own HTML, for a reader without script',
        /id="bf-model"/.test(html) && /data-bf="find"/.test(html));
  check('the page cites all four charts', ['Dom_Chart','Nor_chart','Msc_Chart','UIB_Chart']
        .every((f) => html.indexOf(f + '.htm') !== -1));
  check('the page no longer says any chart is unread', !/not read/i.test(html));
}

// 6. the generator and ignitor charts, added 2026-10-11.
(function () {
  check('the record carries the Onan chart', (DATA.onan || []).length > 10, String((DATA.onan||[]).length));
  check('  and the Servel models', (DATA.servel || []).length > 5, String((DATA.servel||[]).length));
  check('  and the ignitor chart', (DATA.ignitor || []).length > 50, String((DATA.ignitor||[]).length));

  let r = T.find('300-0859');
  check('an Onan part number finds its replacement', r.matches.length >= 1 && r.matches[0].board === '300C859',
        r.matches.length ? r.matches[0].board : 'no match');

  r = T.find('S520 2-way');
  check('a Servel model finds the SR1 power supply', r.matches.length >= 1 && r.matches[0].board === 'SR1',
        r.matches.length ? r.matches[0].board : 'no match');
  check('  and the answer shows both eyebrow lengths',
        r.matches.length && r.matches[0].eyebrowLong && r.matches[0].eyebrowShort);

  r = T.find('Mark 10-12-1-12-12-E340');
  check('an ignitor part number finds its replacement', r.matches.length >= 1,
        r.matches.length ? r.matches[0].board : 'no match');

  /* "NONE" IS AN ANSWER, NOT A PART. Dinosaur prints it where it makes no substitute, and printing it as
     a board number would be worse than printing nothing. */
  const noneRow = (DATA.ignitor || []).concat(DATA.onan || []).filter((x) => /^\s*none\s*$/i.test(x.new || ''));
  check('the charts carry rows whose replacement is NONE', noneRow.length > 0, String(noneRow.length));
  if (noneRow.length) {
    const html = T.render({ step: 'found', matches: [{ kind: 'ignitor-part', key: noneRow[0].old,
      label: noneRow[0].old, maker: 'Ignitor', board: noneRow[0].new, ranges: [], source: 'ignitor' }] });
    check('  and the answer explains it rather than printing NONE as a board',
          /lists no replacement/.test(html) && /does not build a substitute/.test(html));
  }
})();

// Dec 25, 2026: Norcold board numbers, the table the importer used to skip.
(function () {
  check('the record carries the Norcold board numbers', (DATA.norcold_by_part || []).length === 20,
        String((DATA.norcold_by_part || []).length));
  check('  and the mirror carries the same ones',
        JSON.stringify(W.norcold_by_part) === JSON.stringify(DATA.norcold_by_part));
  [['621267', '6212XX', '621267'], ['619360', '6212XX', '621269'], ['632168.001', '6212XX', '621267'],
   ['618198', 'N991', '618198']].forEach((x) => {
    const m = T.find(x[0]).matches[0] || {};
    check(x[0] + ' takes ' + x[1] + ' with the jumper at ' + x[2], m.board === x[1] && m.jumper === x[2],
          m.board + ' / ' + m.jumper);
  });
  const r = T.find('619360');
  const h = T.render({ step: 'found', matches: r.matches, query: '619360' });
  check('  and the answer prints the jumper position', /Set its jumper to 621269/.test(h));
  check('  with the refrigerator warnings', /ammonia/.test(h));
  /* Jan 1, 2027: Dinosaur's chart and its board sheet disagree on this one, so no jumper is given as the answer. */
  const two = T.render({ step: 'found', matches: T.find('619361').matches, query: '619361' });
  check('619361 is told to call Dinosaur, and no jumper is set for it', /Call Dinosaur before you set the jumper or turn on the gas/.test(two) && !/Set its jumper to/.test(two) && /621270/.test(two) && /621267/.test(two));
  check('  and its neighbor still gets its jumper', /Set its jumper to 621267/.test(T.render({ step: 'found', matches: T.find('619353').matches, query: '619353' })));
  check('a maker name in the search does not break it',
        T.find('Dometic RM 2652').matches.length === T.find('RM 2652').matches.length
        && T.find('Norcold 619360').matches.length === r.matches.length);
  check('typing the maker alone lists nothing', T.predict('norcold').length === 0);
  check('the list predicts while typing', T.predict('RM26').some((x) => /2652/.test(x.label)));
})();

// Dec 18, 2026: a near match says so, and every result carries the power and propane callout.
(function () {
  const r = T.find('DM2652');
  check('DM2652 is matched by number, and tagged that way', r.matches.length > 0 && r.matches[0].match === 'number');
  const h = T.render({ step: 'found', matches: r.matches, query: 'DM2652' });
  check('a number-only match tells the reader to check the letters', /Check the letters/.test(h));
  check('every result carries the power-off and propane callout', /shut the propane off at the tank/.test(h));
  check('a refrigerator result points to the fire recalls and the ammonia warning', /rv-refrigerator-not-cooling#why-an/.test(h) && /ammonia/.test(h));
  /* NHTSA 10E-049: the recalled Norcold models lead with the recall, found or not. */
  ['Norcold 1200', '1201', 'N1210', '1211LR', '2005 Norcold 1200', 'Norcold refrigerator 1210'].forEach((q) => {
    const n = T.find(q);
    check(q + ' leads with the fire recall', /^<div[^>]*><span class="flag-h">Fire recall/.test(T.render({ step: n.matches.length ? 'found' : 'none', matches: n.matches, query: q })));
  });
  check('other fridges do not carry the Norcold recall', !/Fire recall</.test(h));
  const e = T.find('RM 2652');
  const he = T.render({ step: 'found', matches: e.matches.filter(m => m.match === 'exact'), query: 'RM 2652' });
  check('an exact match carries no check-the-letters line', !/Check the letters/.test(he));
})();

// A maker or appliance word must not hide the model's row, and different letters are a different part.
['Atwood DFSD12111', 'Suburban SHD2542', 'Norcold refrigerator N621', 'fridge N821'].forEach((q) => {
  check(q + ' still finds its board', T.find(q).matches.length > 0);
});
check('Norcold N 300 is not an Onan part', T.find('Norcold N 300').matches.length === 0);
check('DFSADH 12111 is not DFSD12111', T.find('DFSADH 12111').matches.length === 0);
check('Onan 300-3056 still answers', T.find('Onan 300-3056').matches.length > 0);
check('Onan genset 300-3056 still answers', T.find('Onan genset 300-3056').matches.length > 0);
check('N300 is not an Onan part', T.find('N300').matches.length === 0);
check('DFSADH12111 is not DFSD12111', T.find('DFSADH12111').matches.length === 0);

// Maker pages only: new 12V fridge and air conditioner boards.
[['BCD-455WTE-B-04H', '2022451391'], ['FCR16DCASA', '2022128891'], ['FCR16DCASA', '2026066404'],
 ['6535A320', '6535C3209'], ['6636-320', '6636A3209']].forEach(([q, board]) => {
  const m = T.find(q).matches.filter((x) => x.board === board);
  check(q + ' answers ' + board, m.length === 1);
  check(q + ' ' + board + ' shows its warning or note', /<p class="body-15"><b>(The new|This is|12-volt)/.test(T.render({ step: 'found', matches: m, query: q })));
});

console.log(failed ? '\n' + failed + ' failure(s)' : '\nBoard finder: all checks passed');
process.exit(failed ? 1 : 0);
