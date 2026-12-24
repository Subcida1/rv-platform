/* OriginRV . can my truck tow it. Pure math on top (tested by scripts/test-weight-calculator.js),
 * the page wiring below. Estimates only: a certified scale is the proof. */
(function () {
  'use strict';

  var TYPES = {
    tt: { q: 'Can my truck tow it?', tongue: 0.12, low: 0.10, high: 0.15 },
    fw: { q: 'Can my truck tow it?', tongue: 0.20, low: 0.15, high: 0.25 },
    tc: { q: 'Can my truck carry it?' },
    mh: { q: 'Can my motorhome tow it?' }
  };

  var FIELDS = {
    payload: 'Payload (cargo the truck can carry)', tgvwr: 'Truck GVWR (most it can weigh)',
    tow: 'Tow rating', gcwr: 'GCWR (truck and trailer together)',
    dry: 'Trailer dry weight', rgvwr: 'Trailer GVWR (most it can weigh)',
    curb: 'Truck empty weight, full of fuel', people: 'People, gear and hitch hardware in the truck',
    gear: 'Water and gear in the trailer', tongue: 'Hitch or pin weight, if you weighed it',
    cdry: 'Camper dry weight', cgear: 'Water, gear and any uncounted propane',
    mgvwr: 'Motorhome GVWR (most it can weigh)', mgcwr: 'GCWR (motorhome and towed together)',
    hitch: 'Hitch rating', mload: 'Motorhome weight, loaded, everyone aboard, nothing hitched', car: 'Towed car or trailer weight',
    mtongue: 'Hitch weight on the motorhome (0 for a car on its own wheels)'
  };
  var ZERO_OK = { people: 1, gear: 1, cgear: 1, mtongue: 1 };
  var OPTIONAL = { tongue: 1 };

  var TRAILER = [['door', ['payload', 'tgvwr']], ['book', ['tow', 'gcwr']], ['rv', ['dry', 'rgvwr']], ['scale', ['curb', 'people', 'gear', 'tongue']]];
  var GROUPS = {
    tt: TRAILER, fw: TRAILER,
    tc: [['door', ['payload', 'tgvwr']], ['camper', ['cdry']], ['scale', ['curb', 'people', 'cgear']]],
    mh: [['coach', ['mgvwr']], ['book', ['mgcwr', 'hitch']], ['scale', ['mload', 'car', 'mtongue']]]
  };

  var EXAMPLE = {
    tt: { payload: 1700, tgvwr: 7050, curb: 5350, tow: 11000, gcwr: 16500, dry: 7200, rgvwr: 9400, gear: 800, people: 1040 },
    fw: { payload: 3200, tgvwr: 10000, curb: 6800, tow: 14000, gcwr: 22000, dry: 8800, rgvwr: 11400, gear: 800, people: 700 },
    tc: { payload: 4300, tgvwr: 12000, curb: 7700, cdry: 2800, cgear: 400, people: 500 },
    mh: { mgvwr: 26000, mload: 23300, mgcwr: 33000, hitch: 7000, car: 4300, mtongue: 0 }
  };

  /* '' -> null (not filled in), anything that is not a plain weight -> NaN. */
  function parse(s) {
    var t = String(s == null ? '' : s).replace(/[,\s]|lbs?\.?$/gi, '');
    if (!t) return null;
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }

  function lb(x) { return Math.round(x).toLocaleString('en-US') + ' lb'; }

  /* (type, typed values) -> { level: bad|none|warn|ok, verdict, why, limits[], notes{field: text} } */
  function calc(type, values) {
    var n = {}, notes = {}, limits = [], k;
    for (k in FIELDS) {
      n[k] = parse(values[k]);
      if (Number.isNaN(n[k])) notes[k] = 'Numbers only.';
      else if (n[k] === 0 && !ZERO_OK[k] && !OPTIONAL[k]) notes[k] = 'This cannot be zero.';
    }
    function have(key) { return n[key] != null && !notes[key]; }

    /* figures that cannot both be true are a typo, never an all-clear */
    if (type !== 'mh' && have('curb') && have('tgvwr') && n.curb < n.tgvwr * 0.4) notes.curb = 'Too low for this truck. Check it.';
    if (type === 'mh' && have('mload') && have('mgvwr') && n.mload < n.mgvwr * 0.4) notes.mload = 'Too low for this motorhome. Check it.';
    if (type === 'tc' && have('cdry') && n.cdry < 500) notes.cdry = 'Too low for a camper. Check it.';
    if (type === 'mh' && have('mtongue') && n.mtongue > 0 && n.mtongue < 100) notes.mtongue = 'Too low for a trailer or dolly. Check it, or use 0 for a car on its own wheels.';
    if (type !== 'mh' && have('payload') && have('tgvwr')
        && (n.payload >= n.tgvwr || (have('curb') && n.payload > n.tgvwr - n.curb + 750))) {
      notes.payload = 'Too high for this truck\u2019s GVWR and empty weight. Check all three.';
    }
    if ((type === 'tt' || type === 'fw') && have('dry') && have('rgvwr') && (n.dry > n.rgvwr || n.dry < n.rgvwr * 0.4)) {
      notes.dry = 'This does not fit the trailer GVWR. Check both.';
    }

    function add(name, needs, used, max, safe, detail) {
      var missing = needs.concat(needs.indexOf('payload') > -1 && notes.payload ? ['payload'] : []).filter(function (key) { return !have(key); });
      var u = missing.length ? 0 : used(), m = missing.length ? 0 : n[max];
      var pct = missing.length ? -1 : u / m * 100;
      var level = missing.length ? 'none' : u > m ? 'bad' : pct > safe ? 'warn' : 'ok';
      limits.push({ name: name, level: level, pct: pct, over: u - m,
        status: level === 'none' ? 'Not checked' : level === 'bad' ? 'Over by ' + lb(Math.ceil(u - m))
          : (level === 'warn' ? 'Close, ' : 'OK, ') + Math.floor(pct) + '%',
        detail: missing.length ? 'Add or fix: ' + missing.map(function (key) { return FIELDS[key].toLowerCase(); }).join(', ') + '.'
          : lb(u) + ' of ' + lb(m) + '. ' + detail });
    }

    if (type === 'mh') {
      add('Motorhome weight', ['mload', 'mgvwr', 'mtongue'], function () { return n.mload + n.mtongue; }, 'mgvwr', 90, 'Your motorhome plus any hitch weight, against its GVWR.');
      add('Motorhome and towed together', ['mload', 'car', 'mgcwr'], function () { return n.mload + n.car; }, 'mgcwr', 90, 'Against the GCWR.');
      add('Hitch', ['car', 'hitch'], function () { return n.car; }, 'hitch', 90, 'What you tow against the hitch rating.');
    } else if (type === 'tc') {
      add('Cargo on the truck', ['payload', 'cdry', 'cgear', 'people'], function () { return n.cdry + n.cgear + n.people; }, 'payload', 80, 'The camper plus people and gear.');
      add('Truck weight', ['tgvwr', 'curb', 'cdry', 'cgear', 'people'], function () { return n.curb + n.cdry + n.cgear + n.people; }, 'tgvwr', 90, 'Empty truck plus everything on it.');
    } else {
      var loaded = have('dry') && have('gear') ? n.dry + n.gear : null;
      var measured = n.tongue > 0;
      /* a mistyped scale reading must not quietly redecide the answer */
      if (measured && loaded && (n.tongue < loaded * 0.05 || n.tongue > loaded * 0.35)) {
        notes.tongue = 'That is far outside the usual range for this trailer. Check it, or leave it empty.';
      }
      var tongue = measured ? n.tongue : loaded * TYPES[type].tongue;
      var word = type === 'fw' ? 'pin' : 'hitch';
      var how = measured ? 'your weighed ' + word + ' weight' : 'the ' + word + ' weight, estimated at ' + Math.round(TYPES[type].tongue * 100) + '% of the loaded trailer';
      var t = notes.tongue ? ['tongue'] : [];
      add('Cargo on the truck', ['payload', 'dry', 'gear', 'people'].concat(t), function () { return tongue + n.people; }, 'payload', 80, 'People and gear plus ' + how + '.');
      add('Truck weight', ['tgvwr', 'curb', 'dry', 'gear', 'people'].concat(t), function () { return n.curb + tongue + n.people; }, 'tgvwr', 90, 'Empty truck plus everything on it.');
      add('Towing', ['tow', 'dry', 'gear'], function () { return loaded; }, 'tow', 80, 'Loaded trailer against the tow rating.');
      add('Truck and trailer together', ['gcwr', 'curb', 'dry', 'gear', 'people'], function () { return n.curb + n.people + loaded; }, 'gcwr', 90, 'Against the GCWR.');
      add('Trailer weight', ['rgvwr', 'dry', 'gear'], function () { return loaded; }, 'rgvwr', 90, 'Loaded trailer against its GVWR.');
    }
    /* without a weighed figure, the top of the usual range must fit too */
    var unsure = null, light = false, T = TYPES[type];
    if (type === 'tt' || type === 'fw') {
      var load = have('dry') && have('gear') ? n.dry + n.gear : 0;
      if (n.tongue > 0) light = load > 0 && !notes.tongue && n.tongue < load * T.low;
      else if (load) {
        limits.forEach(function (l) {
          if ((l.name === 'Cargo on the truck' || l.name === 'Truck weight') && (l.level === 'ok' || l.level === 'warn')
              && l.over + load * (T.high - T.tongue) > 0) {
            l.level = 'warn';
            l.status = 'Too close to call';
            l.detail += ' At ' + Math.round(T.high * 100) + '% it would be over.';
            unsure = l;
          }
        });
      }
    }
    limits.sort(function (a, b) { return b.pct - a.pct; });

    function at(l) { return limits.filter(function (x) { return x.level === l; }); }
    var over = at('bad'), none = at('none'), close = at('warn'), out;
    if (over.length) {
      out = { level: 'bad', verdict: 'No. Too heavy.', why: over[0].name + ' is over by ' + lb(Math.ceil(over[0].over)) + '.'
        + (over.length > 1 ? ' ' + (over.length - 1) + ' more over, shown below.' : '') };
    } else if (none.length) {
      out = { level: 'none', verdict: 'No answer yet', why: none.length + ' of ' + limits.length + ' limits are not checked. Fill in or fix the boxes below.' };
    } else if (light) {
      out = { level: 'warn', verdict: 'Not yet. The hitch is too light', why: 'Under ' + Math.round(T.low * 100) + '% of the trailer weight on the hitch can make it sway. Move weight forward and weigh again.' };
    } else if (unsure) {
      out = { level: 'warn', verdict: 'Too close to call', why: 'It depends on your ' + (type === 'fw' ? 'pin' : 'hitch') + ' weight. Weigh it and type it in.' };
    } else if (close.length) {
      out = { level: 'warn', verdict: 'Yes, but it is close', why: close[0].name + ' is near its limit.' };
    } else {
      out = { level: 'ok', verdict: 'Within every limit checked', why: 'Keep the load this light or lighter.' };
    }
    out.limits = limits;
    out.notes = notes;
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { calc: calc, parse: parse, TYPES: TYPES, FIELDS: FIELDS, GROUPS: GROUPS, EXAMPLE: EXAMPLE };
  }
  if (typeof document === 'undefined') return;

  var PLACES = {
    door: ['Truck door labels', 'Open the driver door. The yellow tire label gives payload, the certification label gives GVWR. No payload number? Use GVWR minus the empty weight with full fuel.', 'M14 6h30l8 16v36H14zM14 28h38', 'M20 34h16v12H20z'],
    book: ['Owner’s manual', 'The towing table for your exact cab, engine and axle.', 'M10 12c8-4 16-4 22 2 6-6 14-6 22-2v40c-8-4-16-4-22 2-6-6-14-6-22-2zM32 14v40', 'M37 24h12v6H37z'],
    rv: ['Trailer labels', 'Front left side, or inside a cabinet. Dry weight counts full propane bottles. None listed? Use GVWR minus the cargo figure. Add-ons put on later count as gear.', 'M8 14h48v34H8zM16 48v8M48 48v8', 'M14 22h18v14H14z'],
    camper: ['Camper label', 'Usually on the rear or inside a cabinet. Labels differ on propane: if yours leaves it out, add it under water and gear.', 'M8 14h48v34H8zM16 48v8M48 48v8', 'M14 22h18v14H14z'],
    coach: ['Motorhome label', 'Near the driver seat or inside a cabinet.', 'M14 6h30l8 16v36H14zM14 28h38', 'M20 34h16v12H20z'],
    scale: ['A scale, or your best guess', 'A truck scale gives the real figure. Water is 8.34 lb a gallon.', 'M6 46h52v8H6zM16 40l6-18h20l6 18z', 'M26 28h12v8H26z']
  };

  function boot() {
    var root = document.getElementById('tow');
    if (!root) return;
    var $ = function (id) { return document.getElementById(id); };
    var type = 'tt', example = true, mine = {}, tracked = false;

    function values() { return example ? EXAMPLE[type] : mine; }

    function results() {
      var r = calc(type, values());
      var card = $('tw-verdict');
      card.className = 'tw-verdict tw-' + r.level;
      card.innerHTML = (example ? '<span>Example numbers, not yours</span>' : '') + '<b>' + r.verdict + '</b><p>' + r.why + '</p>';
      $('tw-limits').innerHTML = r.limits.map(function (l) {
        return '<div class="tw-limit tw-' + l.level + '"><p><b>' + l.name + '</b><b>' + l.status + '</b></p>'
          + '<div class="tw-bar"><i style="width:' + Math.max(0, Math.min(100, l.pct)) + '%"></i></div>'
          + '<small>' + l.detail + '</small></div>';
      }).join('');
      Object.keys(FIELDS).forEach(function (k) {
        var note = $('tw-note-' + k);
        if (note) note.textContent = r.notes[k] || '';
      });
      if (!example && !tracked && r.level !== 'none' && window.RV && window.RV.track) {
        tracked = true;
        window.RV.track('tool_result', { tool: 'weight-calculator', page: location.pathname });
      }
    }

    function fields() {
      var v = values();
      $('tw-groups').innerHTML = GROUPS[type].map(function (g) {
        var p = PLACES[g[0]];
        return '<section class="sz-card tw-group"><div class="tw-place"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="' + p[2] + '"/><path class="tw-mark" d="' + p[3] + '"/></svg>'
          + '<div><h3>' + p[0] + '</h3><small>' + p[1] + '</small></div></div>'
          + g[1].map(function (k) {
            return '<label class="tw-field"><span>' + FIELDS[k] + '</span><span><input type="text" inputmode="numeric" autocomplete="off" data-k="' + k + '" value="'
              + (v[k] == null ? '' : String(v[k]).replace(/[&<>"]/g, '')) + '" aria-describedby="tw-note-' + k + '"> lb</span></label><p class="tw-note" id="tw-note-' + k + '"></p>';
          }).join('') + '</section>';
      }).join('');
    }

    function mode() {
      $('tw-mine').hidden = !example;
      $('tw-again').hidden = example;
    }

    /* The example and a reader's own figures are never mixed: the first touch empties every box. */
    function own(box) {
      if (!example) return;
      example = false;
      mine = {};
      var top = box && box.getBoundingClientRect().top;
      Array.prototype.forEach.call(root.querySelectorAll('#tw-groups input'), function (i) { i.value = ''; });
      mode();
      results();
      /* the text above changes height; keep the tapped box under the finger */
      if (box) window.scrollBy(0, box.getBoundingClientRect().top - top);
    }

    function pickType(t) {
      type = t;
      Array.prototype.forEach.call(root.querySelectorAll('[data-type]'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-type') === t ? 'true' : 'false');
      });
      $('tw-q').textContent = TYPES[t].q;
      fields();
      results();
    }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-type')) pickType(b.getAttribute('data-type'));
      else if (b.id === 'tw-mine') { own(); root.querySelector('#tw-groups input').focus(); }
      else if (b.id === 'tw-again') { example = true; mode(); fields(); results(); }
    });
    root.addEventListener('focusin', function (e) { if (e.target.hasAttribute('data-k')) own(e.target); });
    root.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-k');
      if (!k) return;
      var typed = e.target.value;
      own(e.target);
      e.target.value = typed;
      mine[k] = typed;
      results();
    });

    mode();
    pickType(type);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
