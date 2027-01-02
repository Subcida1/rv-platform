/* RV refrigerator control-board finder.
 *
 * WHAT THIS DOES. A fridge stops cooling, the board is the usual cause, and the question is which board to
 * fit. Dinosaur Electronics publishes the only public answer: charts mapping the OEM's own part numbers and
 * refrigerator models to the board that replaces them. This reads those charts and answers from the
 * reader's side.
 *
 * WHERE THE NUMBERS COME FROM. Every board here is a maker's, taken from a chart cited beside it and
 * written by scripts/fetch-dinosaur-charts.py. Dinosaur builds aftermarket replacements for Dometic and
 * Norcold boards; the OEM part numbers in the charts are the originals the reader is holding.
 *
 * IT REFUSES TO GUESS, AND IT REFUSES TO FLATTEN. A Dometic model often has more than one board because
 * the maker changed it mid-production, so those models return their production ranges rather than a single
 * number. A model with no published board says so. A model Dinosaur says to check a service alert for
 * returns that instruction rather than a part number.
 */
(function () {
  'use strict';

  var DATA = (typeof window !== 'undefined' && window.RV_DINOSAUR) || {};
  var MORE = (typeof window !== 'undefined' && window.RV_MOREBOARDS) || { sources: [], rows: [] };
  /* The part of the name before a serial note, so "N611 (serial above 9056491)" is found as N611. */
  function bare(s) { return String(s).replace(/\s*\(.*$/, ''); }

  function norm(s) {
    return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  /* Limits a buyer must see beside a part number. Keyed by the row label. */
  var BETWEEN = 'Only for the serial numbers in the title. Between 8,970,880 and 9,126,825 sellers disagree: '
    + 'ask the seller to check your serial before you order.';
  var NOTES = {
    'N621 (serial 9126825 and up)': BETWEEN,
    'N821 (serial 9126825 and up)': BETWEEN,
    'N621 (serial above 8970880)': BETWEEN,
    'N641 (2-way from 9044286, 3-way from 8938728)': 'Older than that, sellers list a 6212XX board, and its jumper must match your old board number.',
    'N841 (2-way from 9044286, 3-way from 8938728)': 'Check whether yours is 2-way or 3-way: the serial limit differs.',
    'N841 (serial below 9044285)': '3-way models from serial 8938728 take 628661 instead.',
    '1200 (serial 8981139 and up)': 'Gas/electric models. All-electric models need serial 9098172 or higher.',
    'Polar N7': 'Gas models (2-way or 3-way), not the 12V-only DC models.',
    'Polar N8': 'Gas models (2-way or 3-way), not the 12V-only DC models.',
    'Polar N10': 'Gas models (2-way or 3-way), not the 12V-only DC models.',
    '6535-320': 'The new board is wired differently: follow Coleman-Mach\'s instructions. Older sheets give kit 6536C3209 for 6536 heat pumps and 6538C3209 for 6537 and 6538 heat pumps, so check your unit model first.',
    '6535A320': 'The new board is wired differently: follow Coleman-Mach\'s instructions. Older sheets give kit 6536C3209 for 6536 heat pumps and 6538C3209 for 6537 and 6538 heat pumps, so check your unit model first.',
    '6535B320': 'The new board is wired differently: follow Coleman-Mach\'s instructions. Older sheets give kit 6536C3209 for 6536 heat pumps and 6538C3209 for 6537 and 6538 heat pumps, so check your unit model first.',
    '6795-320': 'The new board is wired differently: follow Coleman-Mach\'s instructions. Coleman-Mach sheets give two kit numbers for it: 6636A3209 (sheet 1976-344) and 6535C3209 (the later sheet 1976-532). Ask a dealer which is current before you order.',
    '6795A320': 'The new board is wired differently: follow Coleman-Mach\'s instructions. Coleman-Mach sheets give two kit numbers for it: 6636A3209 (sheet 1976-344) and 6535C3209 (the later sheet 1976-532). Ask a dealer which is current before you order.',
    '6636-320': 'The new board is wired differently: follow Coleman-Mach\'s instructions. Coleman-Mach sheets give two kit numbers for it: 6636A3209 (sheet 1976-344) and 6535C3209 (the later sheet 1976-532). Ask a dealer which is current before you order.',
    'BCD-455WTE-B-04H': '12-volt fridge circuit board.',
    'FCR16DCASA|2022128891': 'This is the compressor driver board, not the main control board (2026066404). Check which one failed.',
    'FCR16DCASA|2026066404': 'This is the main control board, not the compressor driver board (2022128891). Check which one failed.'
  };
  /* The letters before the first digit: DFSD12111 and DFSADH12111 share a number, not a board. */
  function lead(s) {
    /* Only the word holding the number: "Atwood DFSD12111" has the letters DFSD. A short letter word
       just before a bare number belongs to it ("N 300"), unless it is an everyday word. */
    var words = String(s).split(/\s+/).map(norm).filter(Boolean);
    for (var i = 0; i < words.length; i++) {
      if (!/\d{3}/.test(words[i])) continue;
      var own = words[i].match(/^[A-Z]*/)[0], before = words[i - 1] || '';
      if (own || !/^[A-Z]{1,6}$/.test(before)) return own;
      return /^(ONAN|ATWOOD|GIRARD|FRIDGE|WATER|HEATER|PART|MODEL|BOARD|NUMBER|NUM|NO|MY|THE|RV|AC|FOR|IS|A)$/.test(before) ? '' : before;
    }
    return '';
  }

  /* "Norcold 1210" and "Dometic RM2652" are how people write it; the charts hold the number alone. */
  function strip(s) {
    return String(s == null ? '' : s).replace(/\b(dometic|norcold|onan|servel|dinosaur|model|board|part)\b/gi, ' ').trim();
  }

  function core(s) {
    var m = norm(s).match(/\d{3,}/);
    return m ? m[0] : '';
  }

  /* Every searchable row, flattened once at load, each carrying what it is and how to show it. */
  var INDEX = null;
  function index() {
    if (INDEX) return INDEX;
    INDEX = [];
    var i, r;
    for (i = 0; i < (DATA.dometic_by_part || []).length; i++) {
      r = DATA.dometic_by_part[i];
      INDEX.push({ kind: 'dometic-part', key: r.old, label: r.old, maker: 'Dometic',
                   board: r.new, ranges: [], section: r.section, source: 'dometic' });
    }
    for (i = 0; i < (DATA.dometic_by_model || []).length; i++) {
      r = DATA.dometic_by_model[i];
      INDEX.push({ kind: 'dometic-model', key: r.model, label: r.model, maker: 'Dometic',
                   board: r.board, ranges: r.ranges || [], section: r.section, source: 'dometic' });
    }
    for (i = 0; i < (DATA.norcold || []).length; i++) {
      r = DATA.norcold[i];
      INDEX.push({ kind: 'norcold-model', key: r.model, label: r.model, maker: 'Norcold',
                   board: r.control, eyebrow: r.eyebrow, ranges: [], source: 'norcold' });
    }
    for (i = 0; i < MORE.rows.length; i++) {
      r = MORE.rows[i];
      INDEX.push({ kind: 'more', key: bare(r[2]), label: r[2], maker: r[1], appliance: r[0],
                   board: r[3], ranges: [], from: MORE.sources[r[4]] });
    }
    for (i = 0; i < (DATA.norcold_by_part || []).length; i++) {
      r = DATA.norcold_by_part[i];
      INDEX.push({ kind: 'norcold-part', key: r.old, label: r.old, maker: 'Norcold',
                   board: r.new, jumper: r.jumper, ranges: [], source: 'norcold' });
    }
    for (i = 0; i < (DATA.onan || []).length; i++) {
      r = DATA.onan[i];
      INDEX.push({ kind: 'onan-part', key: r.old, label: r.old, maker: 'Onan',
                   board: r.new, ranges: [], source: 'onan' });
    }
    for (i = 0; i < (DATA.servel || []).length; i++) {
      r = DATA.servel[i];
      INDEX.push({ kind: 'servel-model', key: r.model, label: r.model, maker: 'Servel',
                   board: r.supply, ranges: [], source: 'onan',
                   eyebrowLong: r.eyebrow_long, eyebrowShort: r.eyebrow_short });
    }
    for (i = 0; i < (DATA.ignitor || []).length; i++) {
      r = DATA.ignitor[i];
      INDEX.push({ kind: 'ignitor-part', key: r.old, label: r.old, maker: 'Ignitor',
                   board: r.new, ranges: [], source: 'ignitor' });
    }
    return INDEX;
  }

  /* find(query) -> { matches, query }. Exact key first, then key prefix, then a shared numeric core. */
  function find(query) {
    var bare = strip(query), q = norm(bare), qc = core(bare);
    if (!q) return { matches: [], query: query };
    var exact = [], prefix = [], byCore = [], rows = index();
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], k = norm(r.key);
      if (k === q || k === 'POLAR' + q) { exact.push(r); continue; }
      if (k.indexOf(q) === 0) { prefix.push(r); continue; }
      // N300 is not the Onan part 300-xxxx, and a parts-list row needs the same starting letters.
      if (qc && qc.length >= 3 && core(r.key) === qc && !(lead(bare) && !lead(r.key) && r.kind === 'onan-part' && !/onan/i.test(query))
          && !(r.kind === 'more' && lead(bare) && lead(r.key) && lead(bare) !== lead(r.key))) byCore.push(r);
    }
    /* Dec 18, 2026: each match carries how it matched, so a near match (DM2652 shown as RM 2652)
       says so instead of passing silently as the reader's own model. */
    function tag(r, how) {
      var c = {}; for (var p in r) if (Object.prototype.hasOwnProperty.call(r, p)) c[p] = r[p];
      c.match = how; return c;
    }
    var out = [], j;
    for (j = 0; j < exact.length; j++) out.push(tag(exact[j], 'exact'));
    for (j = 0; j < prefix.length; j++) out.push(tag(prefix[j], 'prefix'));
    for (j = 0; j < byCore.length; j++) out.push(tag(byCore[j], 'number'));
    var seen = {}, uniq = [];
    for (j = 0; j < out.length; j++) {
      var key = out[j].kind + '|' + out[j].label + '|' + out[j].board;
      if (seen[key]) continue;
      seen[key] = 1; uniq.push(out[j]);
    }
    /* 621267 and 621267.001 take the same board and jumper: an exact hit is not shown twice. */
    function answer(r) { return JSON.stringify([r.board, r.jumper, r.eyebrow, r.ranges]); }
    uniq = uniq.filter(function (r) {
      return r.match === 'exact' || !uniq.some(function (e) { return e.match === 'exact' && e.kind === r.kind && answer(e) === answer(r); });
    });
    return { matches: uniq, query: query };
  }

  var KIND = { 'dometic-part': 'Dometic board number', 'dometic-model': 'Dometic refrigerator',
    'norcold-model': 'Norcold refrigerator', 'norcold-part': 'Norcold board number',
    'onan-part': 'Onan generator board', 'servel-model': 'Servel refrigerator',
    'ignitor-part': 'Igniter board' };

  /* predict(text) -> the rows for the list under the box while the reader types. */
  function predict(text) {
    if (norm(strip(text)).length < 2) return [];
    var seen = {}, out = [];
    find(text).matches.forEach(function (m) {
      if (seen[norm(m.label)] || out.length === 12) return;
      seen[norm(m.label)] = 1;
      out.push({ value: bare(m.label), label: m.label, sub: m.kind === 'more' ? m.maker + ' ' + m.appliance : KIND[m.kind] });
    });
    return out;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function srcLink(key) {
    var s = (DATA.sources || {})[key];
    return s ? '<a class="link" href="' + esc(s.url) + '" target="_blank" rel="noopener">'
             + esc(s.title) + '</a>' : '';
  }

  /* "NONE" IS A VALUE IN THESE CHARTS, and it is not a part number. Dinosaur prints it where it makes no
   * replacement, so it has to be read as an answer rather than shown as a board. */
  function noReplacement(board) {
    return !board || /^\s*none\s*$/i.test(board);
  }

  function recordHtml(r) {
    if (r.kind === 'more') {
      var note = NOTES[r.label + '|' + r.board] || NOTES[r.label];
      var type = r.from[1], who = /^maker instructions/.test(type) ? 'the maker\'s instructions' : /^maker/.test(type) ? 'a parts list from the maker' : /^aftermarket/.test(type) ? 'an aftermarket board maker' : 'a parts seller';
      return '<div class="panel panel-24"><h2 class="form-legend">' + esc(r.maker + ' ' + r.label) + '</h2>'
        + '<p class="body-15">' + esc(r.appliance.charAt(0).toUpperCase() + r.appliance.slice(1)) + ' control board.</p>'
        + (r.match === 'number' && r.query ? '<p class="body-15"><b>Check the letters.</b> You typed <b>' + esc(r.query) + '</b>. Confirm your rating plate says <b>' + esc(r.label) + '</b> before you order.</p>' : '')
        + '<p class="body-15"><b>' + esc(r.board) + '</b> is listed as the replacement.</p>'
        + (note ? '<p class="body-15"><b>' + esc(note) + '</b></p>' : '')
        + (r.board === '91367' ? '<p class="body-15">Older edge-connector boards also need the 92075 adapter.</p>' : '')
        + '<p class="note-sm">From ' + who + ': <a class="link" href="' + esc(r.from[0]) + '" target="_blank" rel="noopener">see the listing</a>. Match your part number and serial number there before you buy.</p></div>';
    }
    var h = '<div class="panel panel-24">';
    var label = r.kind === 'ignitor-part' ? r.label : (r.maker + ' ' + r.label);
    h += '<h2 class="form-legend">' + esc(label) + '</h2>';
    var what = r.kind === 'dometic-part' ? 'a Dometic board part number'
             : r.kind === 'norcold-model' ? 'a Norcold refrigerator model'
             : r.kind === 'norcold-part' ? 'a Norcold control board number'
             : r.kind === 'servel-model' ? 'a Servel refrigerator model'
             : r.kind === 'onan-part' ? 'an Onan generator part number'
             : r.kind === 'ignitor-part' ? 'a part number from an appliance maker'
             : 'a Dometic refrigerator model';
    h += '<p class="body-15">That is ' + what + '.</p>';
    if (r.match === 'number' && r.query) {
      h += '<p class="body-15"><b>Check the letters.</b> You typed <b>' + esc(r.query) + '</b>, and the chart '
         + 'lists <b>' + esc(r.label) + '</b>. They share the number, not the whole model name, so confirm the '
         + 'name on your rating plate matches before you order a board.</p>';
    }

    if (/service alert/i.test(r.board || '')) {
      h += '<p class="body-15">Dinosaur\'s chart does not name a replacement for this one. It says '
         + '<b>see service alert</b>, which means the substitution is not a straight swap and the '
         + 'maker has a note about it. ' + srcLink(r.source) + '</p>';
    } else if (noReplacement(r.board) && !(r.ranges && r.ranges.length)) {
      h += '<p class="body-15">Dinosaur\'s chart lists no replacement for this one. That is an answer '
         + 'rather than a gap in the data: the chart names the part and puts <b>NONE</b> against it, '
         + 'which means the maker does not build a substitute. ' + srcLink(r.source) + '</p>';
    } else if (r.board) {
      h += '<p class="body-15"><b>' + esc(r.board) + '</b> replaces it.</p>';
    } else if (!(r.ranges && r.ranges.length)) {
      h += '<p class="body-15">The chart names no board for this model.</p>';
    }

    if (r.kind === 'norcold-model' && /\*\s*$/.test(r.label)) {
      h += '<p class="body-15"><b>The factory recall must be done on this refrigerator</b>, says Dinosaur. '
         + 'Check that it was before you order a board.</p>';
    }
    if (r.kind === 'dometic-model') {
      h += '<p class="body-15"><b>Read the number on the board in your fridge before you order.</b> Dinosaur says its chart is a guide only.</p>';
    }
    if (/P-711/i.test(JSON.stringify([r.board, r.ranges]))) {
      h += '<p class="body-15">If someone fitted a Dometic Universal Power Board kit (3308741.002 or 3308742.000), the P-711 will '
         + 'not work. Dinosaur says its 3850415.01 board will.</p>';
    }

    /* Jan 1, 2027: for this one number Dinosaur's web chart and its board instruction sheet give different
       jumpers, and the board runs the gas valve. Neither is printed as the answer. */
    if (r.kind === 'norcold-part' && r.label === '619361') {
      h += '<p class="body-15"><b>Call Dinosaur before you set the jumper or turn on the gas.</b> Its papers disagree on this one: '
         + 'the web chart says <b>621270</b>, and the <a class="link" href="https://images.camperid.com/dinosaur-electronics/items/pdf/6212xx-instruction-sheet.pdf" target="_blank" rel="noopener">instruction sheet for the board</a> '
         + 'says position <b>67</b>, which is 621267. This board runs the gas valve, and the sheet says the jumper must match the board you are replacing.</p>';
    } else if (r.jumper) {
      h += '<p class="body-15"><b>Set its jumper to ' + esc(r.jumper) + '.</b> This one board stands in for several '
         + 'Norcold boards, and the jumper is what matches it to yours.</p>';
    }

    if (r.eyebrow && !/^\s*n\/?a\s*$/i.test(r.eyebrow)) {
      h += '<p class="body-15">The <b>eyebrow board</b> is <b>' + esc(r.eyebrow) + '</b>. It is a '
         + 'separate part from the control board. Check whether yours needs replacing too.</p>';
    }
    if (r.eyebrowLong || r.eyebrowShort) {
      h += '<p class="body-15">The eyebrow board comes in two lengths and the chart names both, '
         + 'because the refrigerator was built with either. ' + srcLink(r.source) + '</p><ul>';
      if (r.eyebrowLong) h += '<li><b>' + esc(r.eyebrowLong) + '</b></li>';
      if (r.eyebrowShort) h += '<li><b>' + esc(r.eyebrowShort) + '</b></li>';
      h += '</ul>';
    }

    if (r.ranges && r.ranges.length) {
      var same = r.ranges.some(function (x, i) { return r.ranges.some(function (y, j) { return j > i && y.prod === x.prod && y.board !== x.board; }); });
      h += same ? '<p class="body-15">The chart lists more than one board for the same production numbers. Go by the number printed on your old board.</p><ul>'
         : '<p class="body-15">This model was built with more than one board, so the production number '
         + 'decides which you need. That number is on the refrigerator\'s own rating plate, inside the '
         + 'door on most Dometic models.</p><ul>';
      for (var i = 0; i < r.ranges.length; i++) {
        h += '<li><b>' + esc(r.ranges[i].board) + '</b> for production ' + esc(r.ranges[i].prod) + '</li>';
      }
      h += '</ul>';
    }
    h += '<p class="note-sm">Source: ' + srcLink(r.source) + '.</p>';
    h += '</div>';
    return h;
  }

  /* Dec 18, 2026: the safety callout the tools check found missing. One per result, above the
     records. Refrigerator wording follows the refrigerator guide (ammonia or yellow staining:
     switch off and shut the gas at the tank). */
  function beforeHtml(matches) {
    var fridge = false;
    for (var i = 0; i < matches.length; i++) {
      if (/dometic-model|norcold-model|norcold-part|servel-model|dometic-part/.test(matches[i].kind) || matches[i].appliance === 'refrigerator') fridge = true;
    }
    var h = '<div class="callout flag flag-injury"><span class="flag-h">Can injure you</span><p class="body-15"><b>Before you open the appliance up:</b> switch it off, '
          + 'shut the propane off at the tank, unplug shore power and turn off the 12-volt supply. A control board '
          + 'carries 120 volts on many refrigerators.</p>';
    if (fridge) {
      h += '<p class="body-15">Check your refrigerator for a '
         + '<a href="/guides/rv-refrigerator-not-cooling#why-an-absorption-rv-fridge-must-stay-level">fire recall</a> first. If it is recalled and was never repaired, turn it off and do not run it. If you smell ammonia, switch the fridge off, '
         + 'open the windows and doors and leave the RV. If you see yellow staining behind it, stop: that is the cooling unit, not the board, and the '
         + '<a href="/guides/rv-refrigerator-not-cooling#the-expensive-failure-the-ammonia-cooling-unit">refrigerator guide</a> '
         + 'says what to do.</p>';
    }
    return h + '</div>';
  }

  /* NHTSA 10E-049: Norcold 1200, 1201, 1210 and 1211 were recalled for fire, and the notice says not to
     run one until it is repaired. Said first, before any board number. */
  function recallHtml(query, matches) {
    var hit = /(^|[^0-9A-Z]|NORCOLD|\bN)12(00|01|10|11)(?!\d)/i.test(String(query)) || (matches || []).some(function (m) {
      return m.maker === 'Norcold' && /^N?12(00|01|10|11)(?!\d)/.test(norm(bare(m.label)));
    });
    return !hit ? '' : '<div class="callout flag flag-injury" role="alert"><span class="flag-h">Fire recall</span><p class="body-15">'
      + 'Norcold 1200, 1201, 1210 and 1211 refrigerators with serial numbers from 315525 to 13088811 may be recalled, '
      + 'depending on the cooling unit\u2019s own serial number. If yours was never repaired, turn it off, unplug it and do not run it. '
      + 'Do not fit a board until the recall is checked. '
      + '<a class="link" href="/guides/rv-refrigerator-not-cooling#why-an-absorption-rv-fridge-must-stay-level">What the recall says</a></p></div>';
  }

  function render(state) {
    state = state || {};

    if (state.step === 'none') {
      return recallHtml(state.query) + '<div class="panel panel-24">'
         + '<h2 class="form-legend">No match. Try the number on the board itself</h2>'
         + '<p class="body-15">None of our lists have <b>' + esc(state.query) + '</b>. That is '
         + 'not the same as there being no replacement.</p><ul>'
         + '<li><b>Norcold refrigerators:</b> if the model is not found, turn the power and propane off, '
         + 'find the control board on the back of the refrigerator, and type the number printed on it, like '
         + '<b>621267</b>.</li>'
         + '<li><b>Dometic:</b> check the model on the rating plate inside the door, like <b>RM 2652</b>.</li>'
         + '<li><b>Still nothing?</b> The appliance maker\'s parts list, or a dealer given the model and serial '
         + 'number, names the board.</li></ul>'
         + '<p class="body-15">Before you buy one, the <a href="/guides/rv-refrigerator-not-cooling">refrigerator '
         + 'guide</a> covers what else to check.</p></div>';
    }

    if (state.step === 'found') {
      var out = recallHtml('', state.matches);
      if (state.matches.length > 1) {
        out += '<div class="panel panel-24"><h2 class="form-legend">'
             + String(state.matches.length) + ' match that</h2>'
             + '<p class="body-15">They may need a different board or jumper setting, so check which one you have '
             + 'before ordering.</p></div>';
      }
      // One match: the answer first, the warning straight after it. Several: the warning leads.
      var before = beforeHtml(state.matches), single = state.matches.length === 1;
      if (!single) out += before;
      for (var i = 0; i < state.matches.length; i++) {
        state.matches[i].query = state.query;
        out += recordHtml(state.matches[i]);
      }
      if (single) out += before;
      return out;
    }

    return '';
  }

  /* The search box stays put; the answer appears under it (T, 2026-12-23). Same keys and list as the
     converter finder. */
  function boot() {
    var out = document.getElementById('bf-result'), input = document.getElementById('bf-model');
    var list = document.getElementById('bf-list'), box = document.getElementById('bf-search');
    var clear = document.getElementById('bf-clear');
    if (!out || !input || !list || !box || !clear) return;
    var items = [], active = -1;

    function touch() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
    function shown() { clear.hidden = !input.value; }
    function close() {
      list.hidden = true; active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function open() {
      items = predict(input.value); active = -1;
      input.removeAttribute('aria-activedescendant');
      if (!items.length) { close(); return; }
      list.innerHTML = items.map(function (it, i) {
        return '<div class="srch-opt" role="option" aria-selected="false" id="bf-opt-' + i + '" data-i="' + i + '">'
          + '<span class="srch-t">' + esc(it.label) + '</span><span class="srch-d">' + esc(it.sub) + '</span></div>';
      }).join('');
      list.scrollTop = 0; list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }
    function highlight(i) {
      var old = list.children[active];
      if (old) { old.classList.remove('on'); old.setAttribute('aria-selected', 'false'); }
      active = (i + items.length) % items.length;
      var el = list.children[active];
      el.classList.add('on'); el.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', el.id);
      el.scrollIntoView({ block: 'nearest' });
    }
    function run() {
      close(); shown();
      var q = input.value.trim();
      if (!q) { out.innerHTML = ''; return; }
      var res = find(q);
      out.innerHTML = render({ step: res.matches.length ? 'found' : 'none', matches: res.matches, query: q });
      if (touch()) input.blur();
      box.scrollIntoView({ block: 'start', behavior: 'smooth' });
      if (res.matches.length && window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'rv-appliance-board-finder', page: location.pathname });
    }
    function choose(it) { input.value = it.value; run(); }
    function empty() { input.value = ''; shown(); close(); out.innerHTML = ''; }

    shown();
    input.addEventListener('input', function () { if (!input.value) out.innerHTML = ''; shown(); open(); });
    input.addEventListener('focus', function () { if (touch()) box.scrollIntoView({ block: 'start' }); open(); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) open();
        if (items.length) highlight(active < 0 && e.key === 'ArrowUp' ? -1 : active + (e.key === 'ArrowDown' ? 1 : -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0 && !list.hidden) choose(items[active]); else run();
      } else if (e.key === 'Escape') {
        if (!list.hidden) { e.preventDefault(); close(); } else if (input.value) empty();
      }
    });
    clear.addEventListener('mousedown', function (e) { e.preventDefault(); });
    clear.addEventListener('click', function () { empty(); input.focus(); });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    list.addEventListener('click', function (e) {
      var o = e.target.closest('[data-i]');
      if (o) choose(items[Number(o.getAttribute('data-i'))]);
    });
    box.addEventListener('click', function (e) { if (e.target.closest('button[data-bf="find"]')) run(); });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { norm: norm, core: core, find: find, predict: predict, render: render, index: index, DATA: DATA };
  }
})();

/* Plate pictures: the appliance chips show one drawing at a time. */
(function () {
  if (typeof document === 'undefined' || !document.querySelectorAll) return;
  var buttons = document.querySelectorAll('[data-pickset="data-ap"] button');
  Array.prototype.forEach.call(buttons, function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(buttons, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-ap]'), function (e) { e.hidden = e.getAttribute('data-ap') !== b.value; });
    });
  });
})();
