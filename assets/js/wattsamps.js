/* ============================================================
  Watts to amps converter. This page does ONE job: change units
  either way, and show all three voltages an RVer meets (120 at
  the outlets, 240 across the two legs of a 50-amp cord, 12 on
  the house batteries) side by side, so the reader never picks a
  voltage and never gets a row that is not theirs.

  There is NO voltage control and NO default behind one. The old
  e-volts select shipped 120 V `selected`, which is the exact
  defect class the fuel tool had removed: a default that changes
  the answer. Three rows at once remove the question instead of
  guessing at it.

  The load check (tick appliances, compare against a hookup) used
  to live here too. It moved to tools/shore-power-load.html and
  assets/js/powerload.js on 2026-12-02, so each page answers one
  question. This file no longer holds SERVICES, APPLIANCES or any
  verdict.
 ============================================================ */
(function () {
  'use strict';

  // The three voltages, and what each one is in an RV. Order is the
  // order an RVer meets them: the outlet first, the 50-amp legs
  // second, the battery third. Every row is always printed.
  var VOLTS = [
    [120, 'An RV outlet or a 30-amp hookup',
      '<rect x="17" y="12" width="56" height="60" rx="16"/><path class="sp-pin" d="M34 28v14M56 28v14"/><circle cx="45" cy="56" r="5"/>'],
    [240, 'Across both legs of a 50-amp hookup',
      '<rect x="10" y="8" width="70" height="68" rx="14"/><path class="sp-pin" d="M27 34v18M63 34v18M45 54v12"/><circle cx="45" cy="24" r="5"/>'],
    [12, 'A battery or a 12-volt outlet',
      '<rect x="12" y="26" width="66" height="42" rx="5"/><path d="M24 26v-8h10v8M56 26v-8h10v8M24 46h10M56 46h10M61 41v10"/>']
  ];

  // Sanity bounds on what the reader typed. These are entry checks,
  // not claims about RVs: a figure outside them is a typo, and the
  // page refuses it by name rather than folding it into a row.
  var MAX_WATTS = 20000;
  var MAX_AMPS = 500;

  // The figure the battery runtime tool uses for an inverter (assets/js/batteryruntime.js).
  var INVERTER_EFF = 0.88;
  // What one 100 Ah battery gives there: lithium 12.8 V x 80 percent, lead-acid 12 V x 50 percent.
  var LITHIUM_WH = 1024, LEAD_WH = 600;
  // A load that runs three hours or more stays under this share of the breaker (NFPA 70, cited on the page).
  var LONG_RUN = 80;

  // Which box the reader typed in last. Only used to name the box to clear
  // when both carry a figure; it never chooses which one gets converted.
  var lastTyped = 'e-watts';

  var V = window.RVViz;
  function $(id) { return document.getElementById(id); }
  // One box as { v: the number or null, why: what to say when it cannot be read }. A figure copied off a label
  // carries units: "1.5kW" is 1,500 watts, "500mA" is half an amp, and "12V 60W" is 60 watts, not 1,260. Two
  // figures in the box's own unit ("1500-1800") are asked about, never read as the low one. Jan 1, 2027.
  function read(id) {
    var el = $(id), isW = id === 'e-watts', raw = el ? String(el.value) : '', all = [], m;
    if (/\d\s*(k\s*|kilo)?(wh|watt-?\s?h|ah\b|amp-?\s?h|btu)/i.test(raw)) return { v: null, why: 'That is not ' + (isW ? 'watts' : 'amps') + '. Use the ' + (isW ? 'W or watts' : 'A or amps') + ' number on the label.' };
    var text = raw.replace(/(\d)[,\s](?=\d{3}(?!\d))/g, '$1').replace(/milli\s*(?=amp|watt)/ig, 'm').replace(/kilo\s*(?=watt)/ig, 'k').replace(/(\d\s*k?)va\b/ig, '$1w');
    var re = /(\d+(?:\.\d+)?|\.\d+)\s*(k|m(?=(?:a|amps?|w|watts?)\b))?\s*([wav])?/ig;
    while ((m = re.exec(text))) all.push({ v: parseFloat(m[1]) * (/k/i.test(m[2] || '') ? 1000 : m[2] ? 0.001 : 1), u: (m[3] || '').toLowerCase() });
    if (!all.length) return { v: null, why: '' };
    var own = all.filter(function (x) { return x.u === (isW ? 'w' : 'a'); });
    if (!own.length) own = all.filter(function (x) { return !x.u; });
    if (own.length !== 1) return { v: null, why: own.length ? 'Type one number. For a range, use the higher one.' : 'Type the ' + (isW ? 'watts' : 'amps') + ' in this box, like ' + (isW ? '1500.' : '12.5.') };
    return { v: /^\s*-/.test(text) ? -own[0].v : own[0].v, why: '' };
  }
  function num(id) { return read(id).v; }
  // A reader's own figure is never replaced: the panel names which
  // one it converted, and only that one is converted. The two boxes
  // are cleared against each other on input so the reader cannot
  // leave two figures behind, and this is the backstop for the case
  // where they arrive together anyway (paste, autofill, a browser
  // that restored the page).
  //
  // The both-filled branch names the box to clear by the one most
  // recently typed in, because that is the one the reader still has
  // in mind. A page that says "clear one" while refusing an answer
  // is guessing; this says which.
  function refusal(watts, amps) {
    var why = read('e-watts').why || read('e-amps').why;
    if (why) return why;
    if (watts !== null && amps !== null) {
      var stale = (lastTyped === 'e-watts') ? 'the amps box' : 'the watts box';
      return 'Both boxes have a number. Clear ' + stale + ', so the page knows which way to convert.';
    }
    if (watts !== null && !(watts > 0)) {
      return 'Watts has to be a number above zero.';
    }
    if (amps !== null && !(amps > 0)) {
      return 'Amps has to be a number above zero.';
    }
    if (watts !== null && watts > MAX_WATTS) {
      return 'Check the watts. Enter ' + V.f(MAX_WATTS) + ' or less.';
    }
    if (amps !== null && amps > MAX_AMPS) {
      return 'Check the amps. Enter ' + MAX_AMPS + ' or less.';
    }
    return null;
  }

  function trim(n) { return V.f(n, 2); }

  // One card per voltage: the plug picture, the answer, and where that voltage is.
  function rowsFor(watts, amps) {
    return VOLTS.map(function (v) {
      var a = watts !== null ? watts / v[0] : amps;
      return '<div class="r"><svg class="vz-l" viewBox="0 0 90 84" aria-hidden="true">' + v[2] + '</svg>' +
        '<div><b>' + (watts !== null ? trim(a) + ' amps' : trim(amps * v[0]) + ' watts') + '</b><strong>' + v[0] + ' volts</strong>' + v[1] + '</div></div>';
    }).join('');
  }

  /* Dec 18, 2026: a converter that prints 125 amps at 12 volts and says nothing about what that
     current needs is the unsafe half of the answer. Only when watts were given. */
  var CORD = 'never an extension cord or power strip.';
  // The running watts of an air conditioner fit a 15 amp breaker, so the sum alone said "Fine". The shore power
  // tool refuses it, and so does this one.
  function hasAc() { return chosen.some(function (i) { return i.id === 'air-conditioner'; }); }
  var NO_AC = 'Do not run an air conditioner from a 15 amp outlet. Coleman-Mach\'s 48000 series manual calls for a 20 amp breaker. ';
  function outletWarning(watts) {
    var a = watts / 120, out = hasAc() ? NO_AC : '';
    if (chosen.length < 2) {
      if (a <= 12) return out;
      return out + 'Over 12 amps at 120 volts: plug it straight into a wall outlet, ' + CORD + (a > 15 ? ' Too much for a 15 amp outlet.' : ' Too much to run for hours on a 15 amp outlet.');
    }
    var big = chosen.filter(function (i) { return i.w / 120 > 12; }).map(function (i) { return i.name; });
    if (big.length) out += big.join(' and ') + ': over 12 amps ' + (big.length > 1 ? 'each' : 'on its own') + '. Plug ' + (big.length > 1 ? 'each' : 'it') + ' straight into a wall outlet, ' + CORD + ' ';
    if (a > 30) out += 'Together that is more than a 30 amp hookup can supply. On 30 amps, run fewer at once, and never run it all through one cord or power strip. <a class="link" href="/tools/shore-power-load">What your hookup can run</a>';
    else if (a > 15) out += 'Together that is too much for a 15 amp circuit. Split it between circuits, and never run it all through one cord or power strip.';
    else if (a > 12) out += 'Together that is too much to run for hours on a 15 amp circuit. Split it between circuits, and never run it all through one cord or power strip.';
    return out;
  }
  function note(watts) {
    if (watts === null) return '<p class="note-sm">Same amps, same wire. More volts, more power. Watts are volts times amps.</p>';
    var allDc = chosen.length > 0 && chosen.every(function (i) { return i.dc; });
    var batt = chosen.length ? total(chosen).amps : watts / 12 / INVERTER_EFF;
    var amps = '<b>' + V.f(batt, batt < 10 ? 1 : 0) + ' amps</b>';
    var wall = outletWarning(watts);
    return (wall ? '<p class="wa-warn">' + wall + '</p>' : '') +
      '<p class="note-sm">' + (allDc ? 'From a battery on the maker\'s DC adapter, plan on about ' + amps + '.' : chosen.some(function (i) { return i.dc; }) ? 'From a battery, plan on about ' + amps + '. Items with a DC adapter skip the inverter loss. The rest run through an inverter (88 percent efficient).' : 'From a battery through an inverter, plan on about ' + amps + ' (88 percent efficient).') + '</p>' +
      (batt <= 10 ? '' : '<p class="wa-warn">Too much for a 12-volt outlet. Size the battery cable and fuse for that current from the inverter maker\'s manual. An undersized cable or a missing fuse at 12 volts is a fire risk.</p>');
  }

  // The appliances that are tapped on. Each carries its own hours, so a microwave is not counted all day.
  var chosen = [];
  // Battery draw of a list: an appliance on its maker's DC adapter skips the inverter loss.
  function total(list) {
    var t = { w: 0, wh: 0, ah: 0, amps: 0, dc: 0 };
    list.forEach(function (i) {
      t.w += i.w; t.amps += i.w / 12 / (i.dc ? 1 : INVERTER_EFF); t.wh += i.w * i.h; t.ah += i.w * i.h / 12 / (i.dc ? 1 : INVERTER_EFF); if (i.dc) t.dc++;
    });
    return t;
  }
  // Hours in the slider's own steps, so the slider, the boxes and the math never disagree.
  function quarter(h) { return V.clamp(Math.round((parseFloat(h) || 0) * 4) / 4, 0.25, 24); }
  function hours(h) { return V.f(h, 2) + (h === 1 ? ' hour' : ' hours'); }
  function battery(watts, fromAmps) {
    var host = $('e-batt'), slide = $('e-hours');
    if (!host || !slide) return;
    var one = parseFloat(slide.value) || 24;
    $('e-hl').textContent = hours(one);
    if (watts === null) { host.innerHTML = ''; return; }
    var t = chosen.length ? total(chosen) : total([{ w: watts, h: one, dc: false }]);
    var loss = !t.dc ? 'Includes inverter loss.' : t.dc === chosen.length ? 'Counted with the maker\'s DC adapter, so no inverter loss.' : 'Items with a DC adapter skip the inverter loss. The rest include it.';
    // Counted like the battery runtime tool: a 100 Ah lithium battery gives 80 percent of 1,280 Wh, and the same
    // size in lead-acid half of 1,200. Rounded up, because a battery short is the costly mistake.
    var li = t.ah * 12 / LITHIUM_WH;
    host.innerHTML = V.top('', V.f(t.ah), 'amp-hours a day') + '<p class="note-sm">' + V.f(t.wh) + ' watt-hours. ' +
      (li <= 1 ? 'About ' + Math.ceil(li * 100 - 1e-9) + '% of what one 100 Ah lithium battery gives.' : 'That is ' + V.f(Math.ceil(li * 10 - 1e-9) / 10, 1) + ' lithium batteries of 100 Ah, using 80 percent of each.') +
      ' Lead-acid needs about ' + V.f(LITHIUM_WH / LEAD_WH, 1) + ' times the bank. ' + loss +
      (fromAmps ? ' This counts your amps as 120-volt amps. For a 12-volt device, type its watts.' : '') + '</p>';
  }

  function breakers(a) {
    var host = $('e-breakers');
    if (!host) return;
    host.innerHTML = a === null ? '' : [15, 20, 30].map(function (b) {
      var p = a / b * 100, noAc = b === 15 && hasAc(), k = noAc || p > 100 ? 'bad' : p > LONG_RUN ? 'warn' : 'ok';
      return '<div><p><b>' + b + ' amp breaker</b><span>' + (noAc ? 'Not for an air conditioner' : k === 'bad' ? 'Too much' : k === 'warn' ? 'Short runs only' : 'Fine') + ', ' + V.f(a, 1) + ' A</span></p>' +
        '<div class="sp-gauge ' + k + '" aria-hidden="true"><i style="width:' + Math.min(100, p).toFixed(1) + '%"></i><u></u></div></div>';
    }).join('');
  }

  function stopped(head, text) {
    breakers(null);
    battery(null);
    V.done('', head);
    return V.top('Watts and amps', 'Not yet', '', true) + V.say('', head, text);
  }

  function update() {
    if ($('wa-share')) $('wa-share').textContent = 'Copy link to this answer';
    var host = $('e-result');
    if (!host) return;
    var watts = num('e-watts');
    var amps = num('e-amps');
    if (chosen.length && total(chosen).w !== watts) { chosen = []; paint(); }

    var stop = refusal(watts, amps);
    if (stop) { host.innerHTML = stopped(stop); return; }
    if (watts === null && amps === null) { host.innerHTML = stopped('Type watts or amps', 'You see the other at all three voltages.'); return; }

    host.innerHTML = (watts !== null ? V.top('To run', trim(watts), 'watts, the wire carries') : V.top('A wire carrying', trim(amps), 'amps delivers')) +
      '<div class="vz-cab">' + rowsFor(watts, amps) + '</div>' + note(watts);
    breakers(watts !== null ? watts / 120 : amps);
    battery(watts !== null ? watts : amps * 120, watts === null);
    V.done('ok', 'At 120 volts', watts !== null ? trim(watts / 120) + ' amps' : trim(amps * 120) + ' watts');
    V.track('watts-to-amps');
  }

  // The two boxes are one answer, not two. Typing in one clears the
  // other, so the panel never converts a figure the reader replaced
  // and the page's own line ("when you type in one box, the other
  // clears") stays true even when only this script is running.
  function clearOther(id) {
    var other = $(id === 'e-watts' ? 'e-amps' : 'e-watts');
    if (other && other.value !== '') other.value = '';
    lastTyped = id;
  }

  ['e-watts', 'e-amps'].forEach(function (id) {
    var el = $(id);
    if (!el) return;
    // `input` is the reader typing: clear the other box, then answer.
    el.addEventListener('input', function () { clearOther(id); update(); });
    // `change` fires after a paste, an autofill or a restored page settles,
    // and it does NOT clear the other box. If both boxes now carry a figure,
    // update() refuses by name instead of converting a figure the reader
    // never chose. This is the only path that can reach that state.
    el.addEventListener('change', function () { update(); });
  });
  var tiles = Array.prototype.slice.call(document.querySelectorAll('.wa [data-h]'));
  function item(b) {
    var name = b.querySelector('b').textContent;
    return { el: b, name: name, id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), w: +b.getAttribute('data-v'), h: +b.getAttribute('data-h'), dc: b.hasAttribute('data-dc'), one: b.getAttribute('data-one') };
  }
  // Light the tiles, list what is on, and give each thing its own hours once there are two.
  function paint() {
    tiles.forEach(function (b) { b.setAttribute('aria-pressed', String(chosen.some(function (i) { return i.el === b; }))); });
    var on = $('e-on'), each = $('e-each'), slide = $('e-slide');
    if (on) on.innerHTML = chosen.length ? '<span><b>On:</b> ' + chosen.map(function (i) { return i.name; }).join(', ') + '. ' + V.f(total(chosen).w) + ' watts.</span> <button type="button" id="e-clear">Clear all</button>' : '';
    if ($('e-clear')) $('e-clear').addEventListener('click', function () { chosen = []; apply(); });
    if (chosen.length === 1 && $('e-hours')) $('e-hours').value = String(chosen[0].h);
    if (slide) slide.hidden = chosen.length > 1;
    if (!each) return;
    each.hidden = chosen.length < 2;
    each.innerHTML = chosen.length < 2 ? '' : '<p class="note-sm">Hours a day for each:</p>' + chosen.map(function (i, n) {
      return '<label class="wa-each"><span>' + i.name + '</span><input type="number" inputmode="decimal" min="0.25" max="24" step="0.25" value="' + i.h + '" data-n="' + n + '"></label>';
    }).join('');
    Array.prototype.forEach.call(each.querySelectorAll('input'), function (el) {
      el.addEventListener('input', function (e) {
        e.stopPropagation();
        chosen[+el.getAttribute('data-n')].h = quarter(el.value);
        update();
      });
      // Once the reader leaves the box, show the figure that is being counted.
      el.addEventListener('change', function () { el.value = String(chosen[+el.getAttribute('data-n')].h); });
    });
  }
  // The watts box always holds the sum of what is on.
  function apply() {
    var w = total(chosen).w;
    $('e-amps').value = '';
    $('e-watts').value = chosen.length ? String(w) : '';
    lastTyped = 'e-watts';
    paint();
    // A change event, so viz.js knows the reader acted and nothing clears the boxes.
    var box = $('e-watts');
    if (box.dispatchEvent) box.dispatchEvent(new Event('change', { bubbles: true }));
  }
  tiles.forEach(function (b) {
    b.addEventListener('click', function () {
      var was = chosen.length;
      chosen = chosen.filter(function (i) { return i.el !== b; });
      if (chosen.length === was) {
        var add = item(b);
        if (add.one) chosen = chosen.filter(function (i) { return i.one !== add.one; });
        chosen.push(add);
      }
      apply();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.wa [data-cat]'), function (t) {
    t.addEventListener('click', function () {
      var c = t.getAttribute('data-cat');
      Array.prototype.forEach.call(document.querySelectorAll('.wa [data-cat]'), function (x) { x.setAttribute('aria-pressed', String(x === t)); });
      Array.prototype.forEach.call(document.querySelectorAll('.wa [data-group]'), function (g) { g.hidden = g.getAttribute('data-group') !== c; });
    });
  });
  // All day suits a dish, not a typed number that could be a heater: a typed figure starts at one hour
  // until the reader moves the slider.
  var moved = false;
  if ($('e-hours')) {
    $('e-hours').addEventListener('input', function () { moved = true; if (chosen.length === 1) chosen[0].h = parseFloat(this.value); update(); });
    ['e-watts', 'e-amps'].forEach(function (id) {
      // A typed number is the reader's own appliance: take the tapped ones off.
      if ($(id)) $(id).addEventListener('input', function (e) { if (!e.inputType) return; if (chosen.length) { chosen = []; paint(); } if (!moved) $('e-hours').value = '1'; update(); });
    });
  }
  if ($('wa-share')) $('wa-share').addEventListener('click', function () {
    var w = num('e-watts'), a = num('e-amps'), btn = this;
    var url = location.origin + location.pathname;
    if (chosen.length) url += '?on=' + chosen.map(function (i) { return i.id + ':' + i.h; }).join(',');
    else if (w !== null || a !== null) url += (w !== null ? '?w=' + w : '?a=' + a) + '&h=' + $('e-hours').value;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { btn.textContent = 'Link copied'; }, function () { window.prompt('Copy this link', url); });
    else window.prompt('Copy this link', url);
  });
  // A shared link opens on its own figure. A plain visit keeps the tile the page ships switched on.
  if (typeof location !== 'undefined') {
    var search = location.search;
    try { search = decodeURIComponent(search); } catch (e) { /* a broken link: read it as it is */ }
    var on = /[?&]on=([a-z0-9\-:.,]+)/.exec(search);
    var q = /[?&]([wa])=(\d+(?:\.\d+)?)(?:&|$)/.exec(search);
    var hq = /[?&]h=(\d+(?:\.\d+)?)(?:&|$)/.exec(search);
    if (on) {
      on[1].split(',').forEach(function (part) {
        var p = part.split(':');
        tiles.forEach(function (b) {
          var i = item(b);
          if (i.id !== p[0]) return;
          if (p[1] !== undefined) i.h = quarter(p[1]);
          // Same rules as tapping: no repeats, one dish.
          chosen = chosen.filter(function (c) { return c.id !== i.id && !(i.one && c.one === i.one); });
          chosen.push(i);
        });
      });
    } else if (q) {
      if ($('e-hours')) $('e-hours').value = hq ? hq[1] : '1';
      $(q[1] === 'w' ? 'e-watts' : 'e-amps').value = q[2]; $(q[1] === 'w' ? 'e-amps' : 'e-watts').value = '';
    }
    if (chosen.length) { $('e-watts').value = String(total(chosen).w); $('e-amps').value = ''; }
    // Links copied before the tiles could stack carried dc=1.
    if (q && !on && q[1] === 'w' && /[?&]dc=1(?:&|$)/.test(search)) {
      tiles.some(function (b) { var i = item(b); if (i.dc && i.w === +q[2]) { i.h = hq ? quarter(hq[1]) : 1; chosen = [i]; return true; } return false; });
    }
    if (!chosen.length && !q && num('e-watts') !== null) tiles.some(function (b) {
      if (b.getAttribute('aria-pressed') === 'true' && +b.getAttribute('data-v') === num('e-watts')) { chosen = [item(b)]; return true; }
      return false;
    });
    paint();
  }
  update();

  // test hooks
  window.RVWattsAmps = {
    compute: function (watts, volts) { return watts / volts; },
    total: total,
    read: read,
    INVERTER_EFF: INVERTER_EFF,
    LITHIUM_WH: LITHIUM_WH,
    LEAD_WH: LEAD_WH,
    VOLTS: VOLTS,
    MAX_WATTS: MAX_WATTS,
    MAX_AMPS: MAX_AMPS
  };
})();
