/* RV converter and power-center finder.
 *
 * WHAT THIS DOES. An owner types the model on a dead converter or power center and gets what the makers
 * publish as its replacement, each line cited. Every row comes from _data/converters.json, built by
 * scripts/fetch-converter-charts.py.
 *
 * IT REFUSES TO GUESS. A wrong part number is the one failure this tool must not have. Only the model
 * typed (or a longer version of it, such as 7355 and 7355R) is ever shown as an answer. A number that
 * is merely close is offered as a "Did you mean" button the reader has to press. A model with no row
 * of its own gets the maker's advice for its whole series, labeled as that, or a list to measure by.
 */
(function () {
  'use strict';

  var DATA = (typeof window !== 'undefined' && window.RV_CONVERTERS) || { records: [], sources: {} };

  /* Upper-case and strip everything that is not a letter or a digit, so "WF-8955", "wf 8955" and
   * "WF8955MBA" all collapse to something comparable. */
  function norm(s) {
    return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  /* The digits and letters that identify a model inside a longer string. "WF-8955-AD" -> "8955AD"? No:
   * the trailing letters are a variant, not the model. The core is the leading run of digits after any
   * letter prefix, which is how these charts name things (PD4045KV, WF-8955-MBA, DLS-55). */
  /* Not normalised first: stripping the hyphen would make "PM3-45" read as the number 345. */
  function core(s) {
    var m = String(s == null ? '' : s).match(/\d{3,}/);
    return m ? m[0] : '';
  }

  function records() { return DATA.records || []; }

  var MAKERS = ['PROGRESSIVEDYNAMICS', 'PRECISIONCIRCUITS', 'TODDENGINEERING', 'PARALLAX', 'MAGNETEK',
    'POWERMAX', 'GOPOWER', 'INTELLITEC', 'XANTREX', 'FURRION', 'MAGNUM', 'WFCO', 'IOTA', 'BW'];

  /* True when a and b differ by one wrong, missing, extra or swapped-neighbour character. */
  function oneOff(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    var i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length === b.length) {
      return a.slice(i + 1) === b.slice(i + 1)
          || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    }
    var l = a.length > b.length ? a : b, sh = l === a ? b : a;
    return l.slice(i + 1) === sh.slice(i);
  }

  /* A letter O typed for a zero, only where it touches a digit. */
  function zeros(s) {
    var prev;
    do { prev = s; s = s.replace(/(\d)O/g, '$10').replace(/O(\d)/g, '0$1'); } while (s !== prev);
    return s;
  }

  function label(r) { return (r.old_maker ? r.old_maker + ' ' : '') + r.old_model; }

  /* Real models the makers' own papers name that no chart lists: Magnetek's 700 and 900 series, the
     6600 units, the 7435 and Phillips PC-x01. Typed correctly, they are not typos of anything else. */
  var REAL_UNLISTED = /^([79]\d\d[A-Z]?|66(06|12|20|26)|7435|PC[234]01)$/;

  function letters(s) { return (s.match(/^[A-Z]*/) || [''])[0]; }

  /* "Paralax" and "Magnatek" are misspelled makers, not part of the model. */
  function dropMisspelledMaker(qm) {
    var w = letters(qm);
    return w.length >= 4 && MAKERS.some(function (m) { return oneOff(w, m); }) ? qm.slice(w.length) : qm;
  }

  /* Near numbers, for buttons only. Same number (extra letters) beats one digit off. A button must be the
     same kind of thing: letters that disagree block it, and transfer switches and inverters are offered
     only to somebody who typed their letters. */
  function suggest(qm, maker, sr) {
    var qn = zeros(qm), qd = core(qn), qp = letters(qn), found = [];
    if (REAL_UNLISTED.test(qn)) return [];
    records().forEach(function (r) {
      var mod = norm(r.old_model), rd = core(r.old_model), rp = letters(mod), score = 9;
      if (/transfer|inverter|energy/i.test(r.kind || '') && (!qp || qp !== rp)) return;
      if (qp && qp !== rp && !(oneOff(qp, rp) && qd === rd)) return;
      if (sr && rd.slice(0, 2) !== qd.slice(0, 2)) return;        // series advice leads; stay in the series
      if (mod === qn) score = 0;
      else if (qd && qd === rd) score = 1;
      else if (qd.length === 3 && !qp) { if (rd.length === 4 && oneOff(qd, rd)) score = 2; }  // a digit left off
      else if ((qd.length >= 4 && rd && oneOff(qd, rd)) || (qn.length >= 4 && oneOff(qn, mod))
               || (qd.length >= 4 && mod.indexOf(qn) === 0)) score = 2;
      if (score < 9) found.push({ r: r, score: score, other: maker && norm(r.old_maker) !== maker ? 1 : 0 });
    });
    found.sort(function (a, b) { return a.score - b.score || a.other - b.other; });
    if (found.length && found[0].score < 2) found = found.filter(function (f) { return f.score < 2; });
    return found.slice(0, 10).map(function (f) { return label(f.r); });
  }

  /* A maker's advice for a whole series, for a model with no row of its own. */
  function series(qm, maker) {
    if (maker && ['MAGNETEK', 'PARALLAX', 'BW'].indexOf(maker) === -1) return null;
    var m = zeros(qm).match(/^(32|63|73)(\d\d)([A-Z]{0,4})$/);
    if (!m) return null;
    if (m[1] === '32') {
      return maker === 'BW' || m[2] === '00' ? null
        : { kind: '3200', amps: Number(m[2]), fuseBlock: /[BT]/.test(m[3]) };
    }
    return m[2] === '00' ? null : { kind: 'ru' };
  }

  /* find(query) -> { matches, exact, suggestions, series, query }
   *
   * matches is the answer: an exact maker-and-model, an exact model, the same number typed bare, or a
   * longer version of what was typed. A longer NUMBER is not a longer version: "735" is not 7355. */
  function find(query) {
    var q = norm(query);
    var res = { matches: [], exact: 0, suggestions: [], series: null, query: query };
    if (!q) return res;
    var maker = MAKERS.filter(function (m) { return q.indexOf(m) === 0; })[0] || '';
    var qm = q.slice(maker.length);
    var exact = [], prefix = [], byCore = [];
    records().forEach(function (r) {
      var full = norm(r.old_maker + r.old_model), mod = norm(r.old_model);
      var sameMaker = !maker || norm(r.old_maker) === maker;
      if (full === q || mod === q) { exact.push(r); return; }
      if (!qm) { if (sameMaker) prefix.push(r); return; }          // a maker on its own is a browse
      var target = mod.indexOf(q) === 0 ? mod : full.indexOf(q) === 0 ? full : '';
      if (target && !/^\d\d/.test(target.slice(q.length - 1))) { prefix.push(r); return; }
      // bare number: only PD or WF may sit in front of it, and no digits after (900 is not SW-900)
      if (sameMaker && /^\d{3,}$/.test(qm) && new RegExp('^(PD|WF)?' + qm + '[A-Z]*$').test(mod)) byCore.push(r);
    });
    res.matches = exact.concat(prefix, byCore);
    res.exact = exact.length;
    if (!res.matches.length) {
      var model = dropMisspelledMaker(qm), num = core(zeros(model));
      // a number some chart lists is a typo of that row, not a series case
      if (!records().some(function (r) { return core(r.old_model) === num; })) res.series = series(model, maker);
      res.suggestions = suggest(model, maker, res.series);
    }
    return res;
  }

  /* The replacements for one record, grouped by the maker that publishes them, so the answer reads as
   * "Progressive Dynamics says X, PowerMax says Y" rather than as an undifferentiated list. */
  function grouped(rec) {
    var order = [], byMaker = {};
    for (var i = 0; i < (rec.replacements || []).length; i++) {
      var x = rec.replacements[i];
      if (!byMaker[x.maker]) { byMaker[x.maker] = []; order.push(x.maker); }
      byMaker[x.maker].push(x);
    }
    return order.map(function (m) { return { maker: m, items: byMaker[m] }; });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* A whole panel and the converter part of one are different purchases, so every line says which. */
  function partType(pn) {
    if (/^PD46\d\d|MBA$|-REP$|TCRU$|^[578]\d{3}RU?$/.test(pn)) {
      return 'converter section only, your panel stays';
    }
    if (/^(5355|83[45]5)$/.test(pn)) return 'complete power center';   // Parallax all-in-ones; 54xx are deck mounts
    if (pn === 'WF-8855E') return 'not in WFCO\'s product list, so confirm with WFCO';
    if (/^PD4[015]\d\d/.test(pn)) return 'complete power center; the wall opening may need changing';
    if (/^WF-(8712|8[5789]\d\d|9[5]\d\d)(-AD)?(-\d+)?$/.test(pn)) return 'complete power center';
    return '';
  }

  function srcLink(key) {
    var s = (DATA.sources || {})[key];
    if (!s) return '';
    return '<a class="link" href="' + esc(s.url) + '" target="_blank" rel="noopener">'
         + esc(s.title) + '</a>';
  }

  function recordHtml(rec) {
    var h = '<div class="panel panel-24">';
    h += '<h2 class="form-legend">' + esc((rec.old_maker ? rec.old_maker + ' ' : '') + rec.old_model) + '</h2>';
    if (rec.kind) h += '<p class="body-15"><b>What it is</b>: ' + esc(rec.kind) + '.</p>';
    var g = grouped(rec);
    if (!g.length) {
      h += '<p class="body-15">A record exists for this model, but the charts this tool reads name no '
         + 'replacement for it.</p>';
    }
    for (var i = 0; i < g.length; i++) {
      h += '<p class="body-15"><b>' + esc(g[i].maker) + '</b> publishes '
         + (g[i].items.length === 1 ? 'this replacement' : 'these replacements') + ':</p><ul>';
      /* Dec 18, 2026: one line per part. When the lead-acid and the lithium part are the same
         number (PD4060KV), the chart lists it twice; say once that it covers both. */
      var parts = [], byPart = {};
      for (var j = 0; j < g[i].items.length; j++) {
        var x = g[i].items[j];
        var pn = String(x.part || '').replace(/^Pm(?=\d)/, 'PM');
        var pk = pn + '|' + (x.note || '') + '|' + (x.source || '');
        if (!byPart[pk]) { byPart[pk] = { part: pn, note: x.note, source: x.source, batteries: [] }; parts.push(byPart[pk]); }
        if (x.battery && byPart[pk].batteries.indexOf(x.battery) === -1) byPart[pk].batteries.push(x.battery);
      }
      for (var k = 0; k < parts.length; k++) {
        var y = parts[k];
        h += '<li><b>' + esc(y.part || '(no part number in the chart)') + '</b>'
           + (partType(y.part) ? ' (' + partType(y.part) + ')' : '')
           + (y.batteries.length ? ', for ' + esc(y.batteries.join(' and ')) + ' batteries' : '')
           + (y.note ? ': ' + esc(y.note) : '')
           + ' <span class="note-sm">(' + srcLink(y.source) + ')</span></li>';
      }
      h += '</ul>';
    }
    h += '</div>';
    return h;
  }

  /* Dec 18, 2026: the power-off warning. A power center holds the 120-volt breakers as well as the
     12-volt fuses. */
  var WARNING = '<div class="callout flag flag-injury"><span class="flag-h">Can injure you</span><p class="body-15">'
    + '<b>Before you open the panel:</b> unplug shore power, switch off the generator and the inverter, and '
    + 'disconnect the battery. A converter or power center carries 120 volts behind its cover even when '
    + 'the lights are off. If you are not sure, a mobile technician from the '
    + '<a href="/directory/">directory</a> can swap it.</p></div>';

  var RESET = '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" '
    + 'data-cf="reset">Start over</button></p>';

  function didYouMean(list, heading) {
    if (!list.length) return '';
    return '<div class="panel panel-24"><h2 class="form-legend">' + heading + '</h2>'
      + '<p class="body-15">These are close to what you typed. Press one only if it matches the label on '
      + 'your unit.</p><div class="chips">'
      + list.map(function (l) {
          return '<button type="button" class="chip" data-cf="try" data-q="' + esc(l) + '">' + esc(l) + '</button>';
        }).join('')
      + '</div></div>';
  }

  function seriesHtml(sr, query) {
    var h = '<div class="panel panel-24"><h2 class="form-legend">Advice for your series, not an exact match</h2>'
      + '<p class="body-15">No chart lists <b>' + esc(query) + '</b> on its own. Parallax, whose history includes '
      + 'MagneTek\'s line, gives this advice for the whole series:</p>';
    if (sr.kind === '3200') {
      if (sr.amps > 55) {
        h += '<p class="body-15">Parallax recommends a newer deck mount converter (a box on its own). Yours is '
          + sr.amps + ' amps, bigger than the 4400 series goes, so ask Parallax or a technician which one.</p>';
      } else {
        h += '<p class="body-15"><b>Replace it with a Parallax 4400 series converter</b> (a box on its own). '
          + 'It comes in <b>35, 45 and 55 amps</b>. Yours is ' + sr.amps + ' amps, so pick the closest.</p>';
      }
      h += '<p class="body-15"><b>Going bigger?</b> Have the battery cable and its fuse or breaker checked first. '
        + 'Parallax gives 50 to 55 amps as the biggest fuse or breaker for 8 AWG cable with 90 C insulation.</p>';
      h += sr.fuseBlock
        ? '<p class="body-15"><b>Your number has a B or T in it.</b> That means the fuses are built into the '
          + 'old unit, so you also need a separate 12-volt fuse panel.</p>'
        : '<p class="body-15">If your old unit has fuses built into it (a B or T after the number), you also '
          + 'need a separate 12-volt fuse panel.</p>';
      h += '<p class="body-15">Do not move the old fuse block somewhere else; Parallax says that is not safe. '
        + 'The new converter plugs into a 15 amp, 120-volt outlet. If yours is wired straight in, have a '
        + 'technician or electrician add the outlet.</p>'
        + '<p class="note-sm">From ' + srcLink('parallax3200') + '. That 2006 paper names the 7400 series, '
        + 'which ' + srcLink('parallax') + ' says the 4400 series has replaced.</p></div>';
    } else {
      h += '<p class="body-15"><b>Only if yours is a panel with breakers.</b> If it is a box on its own, this '
        + 'does not apply.</p>'
        + '<p class="body-15">Parallax sells RU Series lower sections, which replace the converter part at '
        + 'the bottom of 6300 and 7300 power centers. Match the amps on your label. If you have to go bigger, '
        + 'have the battery cable and its fuse checked first.</p>'
        + '<p class="body-15">Its guide lists 45TCRU, 55TCRU, 65TCRU and 75TCRU (45 to 75 amps). Its product '
        + 'page lists 6345RU, 8345RU and 8355RU.</p>'
        + '<p class="note-sm">From ' + srcLink('parallaxru') + ' and ' + srcLink('parallax') + '.</p></div>';
    }
    return h;
  }

  /* No row and no series: let the reader shop by amps and size. */
  function pickerHtml(box) {
    var cur = DATA.current || {};
    var h = '<div class="panel panel-24"><h2 class="form-legend">Find one by amps and size</h2>'
      + '<p class="body-15">What do you have?</p><p>'
      + '<button type="button" class="btn btn-sm ' + (box === 'box' ? 'btn-primary' : 'btn-secondary')
      + '" data-cf="box">A box on its own</button> '
      + '<button type="button" class="btn btn-sm ' + (box === 'panel' ? 'btn-primary' : 'btn-secondary')
      + '" data-cf="panel">A panel with breakers and fuses</button></p>';
    if (box && cur[box]) {
      h += '<p class="body-15">Find the amps on your old label, then measure the space. These are WFCO\'s '
        + 'models, size in inches as width x height x depth. A matching amp number does not mean it fits.</p><ul>';
      cur[box].forEach(function (c) {
        h += '<li><b>' + esc(c[0]) + '</b>: ' + c[1] + ' amps, ' + esc(c[2]) + '</li>';
      });
      h += '</ul><p class="note-sm">From ' + srcLink(cur.source) + '.</p>';
    }
    return h + '</div>';
  }

  /* render(state) -> HTML. States: 'idle', 'found', 'none'. */
  function render(state) {
    state = state || { step: 'idle' };

    if (state.step === 'none') {
      var sug = state.suggestions || [], out = '';
      if (state.series) {
        out += WARNING + seriesHtml(state.series, state.query) + didYouMean(sug, 'Typed it wrong?');
      } else {
        out += didYouMean(sug, 'Did you mean?');
        out += '<div class="panel panel-24"><h2 class="form-legend">No exact match</h2>'
          + '<p class="body-15">None of the maker charts here list <b>' + esc(state.query) + '</b>. That does '
          + 'not mean there is no replacement. Check the number on the label, or pick by size below.</p></div>'
          + WARNING + pickerHtml(state.box);
      }
      return out + RESET;
    }

    if (state.step === 'found') {
      var many = state.matches.length > 1;
      var h = WARNING;
      if (many) {
        h += '<div class="panel panel-24"><h2 class="form-legend">'
          + (state.exact ? (state.exact === 1 ? 'The exact model is first' : 'The ' + state.exact + ' exact models are first') + ', then ' + String(state.matches.length - state.exact)
              + ' similar' : String(state.matches.length) + ' models match that') + '</h2>'
          + '<p class="body-15">They take different parts, so check which one is on your unit '
          + 'before using the numbers below. The model is printed on the converter itself, usually '
          + 'on a label on the case.</p></div>';
      }
      for (var i = 0; i < state.matches.length; i++) h += recordHtml(state.matches[i]);
      return h + RESET;
    }

    return '<div class="panel panel-24">'
         + '<h2 class="form-legend">What converter do you have?</h2>'
         + '<div class="field">'
         + '<label for="cf-model">The model number on the unit<span class="req">*</span></label>'
         + '<input id="cf-model" name="cf-model" type="text" autocomplete="off" spellcheck="false" '
         + 'placeholder="Parallax 7355" aria-describedby="cf-model-help cf-result">'
         + '<p id="cf-model-help" class="muted"><b>Where to find it:</b> the converter is usually behind '
         + 'the breaker panel or under the bed. Its number is on a sticker, something like <b>7355</b>, '
         + '<b>DLS-55</b> or <b>PD9160</b>. The number alone is enough.</p>'
         + '</div>'
         + '<button class="btn btn-primary" type="button" data-cf="find">Find the replacement</button>'
         + '</div>';
  }

  /* ---- wiring, browser only ---- */
  function boot() {
    var out = document.getElementById('cf-result');
    if (!out) return;
    var input = document.getElementById('cf-model');
    
    var last = null;

    function show(state) {
      last = state;
      out.innerHTML = render(state);
    }

    function run(q) {
      if (!q) { show({ step: 'idle' }); return; }
      var res = find(q);
      res.step = res.matches.length ? 'found' : 'none';
      show(res);
      out.scrollIntoView({ block: 'nearest' });
      if ((res.matches.length || res.series) && window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'rv-converter-finder', page: location.pathname });
    }

    function typed() { return input ? String(input.value || '').trim() : ''; }

    out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-cf]') : null;
      if (!b) return;
      var what = b.getAttribute('data-cf');
      if (what === 'reset') { show({ step: 'idle' }); input = document.getElementById('cf-model'); }
      if (what === 'find') run(typed());
      if (what === 'try') run(b.getAttribute('data-q'));
      if (what === 'box' || what === 'panel') { last.box = what; show(last); }
    });
    out.addEventListener('keydown', function (e) {
      if (e.target.id !== 'cf-model') return;
      if (e.key === 'Enter') { e.preventDefault(); run(typed()); }
    });

    out.innerHTML = render({ step: 'idle' });
    input = document.getElementById('cf-model');
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { norm: norm, core: core, find: find, grouped: grouped, render: render, DATA: DATA };
  }
})();
