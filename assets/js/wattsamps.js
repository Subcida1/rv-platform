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
  // A load that runs three hours or more stays under this share of the breaker (NFPA 70, cited on the page).
  var LONG_RUN = 80;

  // Which box the reader typed in last. Only used to name the box to clear
  // when both carry a figure; it never chooses which one gets converted.
  var lastTyped = 'e-watts';

  var V = window.RVViz;
  function $(id) { return document.getElementById(id); }
  function num(id) {
    var el = $(id);
    if (!el) return null;
    var raw = String(el.value);
    var v = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
    if (isNaN(v)) return null;
    // "1.5kW" or "1.5 k" is kilowatts: read it as 1,500 watts, not 1.5. Dec 18, 2026.
    if (id === 'e-watts' && /\d\s*k/i.test(raw)) v = v * 1000;
    return v;
  }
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

  // One wire per voltage, drawn as thick as the current in it.
  function rowsFor(watts, amps) {
    var most = watts !== null ? watts / 12 : amps;
    return VOLTS.map(function (v) {
      var a = watts !== null ? watts / v[0] : amps;
      return '<div class="r"><svg class="vz-l" viewBox="0 0 90 84" aria-hidden="true">' + v[2] + '</svg>' +
        '<div class="c"><i style="height:' + V.clamp(a * 40 / Math.max(most, 150), 2, 40).toFixed(1) + 'px"></i></div>' +
        '<div><b>' + (watts !== null ? trim(a) + ' amps' : trim(amps * v[0]) + ' watts') + '</b>' + v[0] + ' volts. ' + v[1] + '</div></div>';
    }).join('');
  }

  /* Dec 18, 2026: a converter that prints 125 amps at 12 volts and says nothing about what that
     current needs is the unsafe half of the answer. Only when watts were given. */
  function note(watts) {
    if (watts === null) return '<p class="note-sm">Same amps, same wire. More volts, more power. Watts are volts times amps.</p>';
    var batt = watts / 12 / INVERTER_EFF;
    return (watts / 120 > 12 ? '<p class="wa-warn">Over 12 amps at 120 volts: plug it straight into a wall outlet, never an extension cord or power strip. Too much to run for hours on a 15 amp outlet.</p>' : '') +
      '<p class="note-sm">From a battery through an inverter, plan on about <b>' + V.f(batt, batt < 10 ? 1 : 0) + ' amps</b> (88 percent efficient).</p>' +
      (batt > 10 ? '<p class="wa-warn">Too much for a 12-volt outlet. Size the battery cable and fuse for that current from the inverter maker\'s manual. An undersized cable or a missing fuse at 12 volts is a fire risk.</p>' : '');
  }

  // Set by tapping an appliance: its watts, and whether it can run on a DC cord (no inverter loss).
  var picked = null;
  function battery(watts, fromAmps) {
    var host = $('e-batt'), slide = $('e-hours');
    if (!host || !slide) return;
    var h = parseFloat(slide.value) || 24;
    $('e-hl').textContent = V.f(h, 2) + (h === 1 ? ' hour' : ' hours');
    if (watts === null) { host.innerHTML = ''; return; }
    var dc = !!(picked && picked.dc && picked.w === watts);
    var ah = watts * h / 12 / (dc ? 1 : INVERTER_EFF);
    host.innerHTML = V.top('', V.f(ah), 'amp-hours a day') + '<p class="note-sm">' + V.f(watts * h) + ' watt-hours. ' +
      (ah < 100 ? 'About ' + V.f(Math.max(1, ah)) + '% of one 100 Ah lithium battery.' : 'That is ' + V.f(ah / 100, 1) + ' lithium batteries of 100 Ah.') +
      ' Lead-acid needs about twice the bank. ' + (dc ? 'Counted with the maker\'s DC adapter, so no inverter loss.' : 'Includes inverter loss.') +
      (fromAmps ? ' This counts your amps as 120-volt amps. For a 12-volt device, type its watts.' : '') + '</p>';
  }

  function breakers(a) {
    var host = $('e-breakers');
    if (!host) return;
    host.innerHTML = a === null ? '' : [15, 20, 30].map(function (b) {
      var p = a / b * 100, k = p > 100 ? 'bad' : p > LONG_RUN ? 'warn' : 'ok';
      return '<div><p><b>' + b + ' amp breaker</b><span>' + (k === 'bad' ? 'Too much' : k === 'warn' ? 'Short runs only' : 'Fine') + ', ' + V.f(a, 1) + ' A</span></p>' +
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
  // Appliance tiles: remember DC and set sensible hours before viz.js fills the watts box.
  Array.prototype.forEach.call(document.querySelectorAll('.wa [data-h]'), function (b) {
    b.addEventListener('click', function () {
      picked = { w: +b.getAttribute('data-v'), dc: b.hasAttribute('data-dc') };
      if ($('e-hours')) $('e-hours').value = b.getAttribute('data-h');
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
    $('e-hours').addEventListener('input', function () { moved = true; update(); });
    ['e-watts', 'e-amps'].forEach(function (id) {
      // A typed number is the reader's own appliance: forget the tapped one and its DC flag.
      if ($(id)) $(id).addEventListener('input', function (e) { if (!e.inputType) return; picked = null; if (!moved) $('e-hours').value = '1'; update(); });
    });
  }
  if ($('wa-share')) $('wa-share').addEventListener('click', function () {
    var w = num('e-watts'), a = num('e-amps'), btn = this;
    var url = location.origin + location.pathname + (w !== null ? '?w=' + w : a !== null ? '?a=' + a : '');
    if ($('e-hours') && (w !== null || a !== null)) url += '&h=' + $('e-hours').value + (picked && picked.dc && picked.w === w ? '&dc=1' : '');
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { btn.textContent = 'Link copied'; }, function () { window.prompt('Copy this link', url); });
    else window.prompt('Copy this link', url);
  });
  // A shared link opens on its own figure.
  if (typeof location !== 'undefined') {
    var q = /[?&]([wa])=(\d+(?:\.\d+)?)(?:&|$)/.exec(location.search);
    var hq = /[?&]h=(\d+(?:\.\d+)?)(?:&|$)/.exec(location.search);
    if (q && q[1] === 'w' && /[?&]dc=1(?:&|$)/.test(location.search)) picked = { w: +q[2], dc: true };
    if (q) { if ($('e-hours')) $('e-hours').value = hq ? hq[1] : '1'; $(q[1] === 'w' ? 'e-watts' : 'e-amps').value = q[2]; $(q[1] === 'w' ? 'e-amps' : 'e-watts').value = ''; }
  }
  update();

  // test hooks
  window.RVWattsAmps = {
    compute: function (watts, volts) { return watts / volts; },
    VOLTS: VOLTS,
    MAX_WATTS: MAX_WATTS,
    MAX_AMPS: MAX_AMPS
  };
})();
