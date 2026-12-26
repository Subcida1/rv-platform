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
    [120, 'an RV outlet or a 30-amp hookup'],
    [240, 'across both legs of a 50-amp hookup'],
    [12, 'a battery or a 12-volt outlet']
  ];

  // Sanity bounds on what the reader typed. These are entry checks,
  // not claims about RVs: a figure outside them is a typo, and the
  // page refuses it by name rather than folding it into a row.
  var MAX_WATTS = 20000;
  var MAX_AMPS = 500;

  var HINT = 'volts times amps is watts, so amps are watts divided by volts';
  // The figure the battery runtime tool uses for an inverter (assets/js/batteryruntime.js).
  var INVERTER_EFF = 0.88;
  // About 80 percent of a 15 amp breaker, the long-run figure the amps hint on this page states.
  var LONG_RUN_15A = 12;

  // Which box the reader typed in last. Only used to name the box to clear
  // when both carry a figure; it never chooses which one gets converted.
  var lastTyped = 'e-watts';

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
  function fmt(n, dp) {
    var d = (dp === undefined) ? 1 : dp;
    return Number(n).toFixed(d);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // Thousands separators for the integer part, and the decimals the caller
  // asked for are kept as written: fmt() decides the decimal places and this
  // only groups the digits in front of them. Going through Number() here would
  // turn "12.50" back into "12.5", which reads as a different figure.
  function grp(n) {
    var s = String(n);
    var parts = s.split('.');
    var whole = parts[0], frac = parts.length > 1 ? '.' + parts[1] : '';
    var neg = whole.charAt(0) === '-';
    if (neg) whole = whole.slice(1);
    try {
      whole = Number(whole).toLocaleString('en-US');
    } catch (e) { /* no separator support: the plain digits still print */ }
    return (neg ? '-' : '') + whole + frac;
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
      return 'Check the watts. Enter ' + grp(MAX_WATTS) + ' or less.';
    }
    if (amps !== null && amps > MAX_AMPS) {
      return 'Check the amps. Enter ' + MAX_AMPS + ' or less.';
    }
    return null;
  }

  function rowsFor(watts, amps) {
    var out = '';
    for (var i = 0; i < VOLTS.length; i++) {
      var v = VOLTS[i][0];
      var line, big;
      if (watts !== null) {
        big = grp(fmt(watts / v, 2)) + ' amps';
        line = grp(watts) + ' watts at ' + v + ' volts';
      } else {
        big = grp(Math.round(amps * v * 100) / 100) + ' watts';
        line = fmt(amps, 1) + ' amps at ' + v + ' volts';
      }
      out += '<div class="w-total"><span>' + line + '</span><b>' + big + '</b><small>' +
        esc(VOLTS[i][1].charAt(0).toUpperCase() + VOLTS[i][1].slice(1)) + '</small></div>';
      out += noteFor(v, watts);
    }
    return out;
  }

  /* Dec 18, 2026: a converter that prints 125 amps at 12 volts and says nothing about what
     that current needs is the unsafe half of the answer. One plain line under the 120 and
     12 volt rows, only when watts were given, so an amps-to-watts answer stays clean. */
  function noteFor(v, watts) {
    if (watts === null) return '';
    if (v === 120 && watts / 120 > LONG_RUN_15A) {
      return '<p class="note-sm">Over 12 amps: fine for a short run, but too much to run for hours on a ' +
        '15 amp outlet. Plug it straight into a wall outlet, never an extension cord or power strip.</p>';
    }
    if (v === 12) {
      var inv = watts / 12 / INVERTER_EFF;
      return '<p class="note-sm">Through an inverter the battery side carries about <b>' +
        grp(fmt(inv, 0)) + ' amps</b> (88 percent efficient, the figure the battery runtime tool uses). ' +
        'Size the battery cable and fuse for that current from the inverter maker\'s manual. An undersized ' +
        'cable or a missing fuse at 12 volts is a fire risk.</p>';
    }
    return '';
  }

  function update() {
    var host = $('e-result');
    if (!host) return;
    var watts = num('e-watts');
    var amps = num('e-amps');

    var stop = refusal(watts, amps);
    if (stop) {
      host.innerHTML = '<div class="w-refuse">' + esc(stop) + '</div>';
      return;
    }

    if (watts === null && amps === null) {
      host.innerHTML = '<div class="w-idle">Type watts or amps and read the other at all three ' +
        'voltages.<br><span>Everything updates as you type. No button.</span></div>';
      return;
    }

    var naming = (watts !== null)
      ? 'Converting ' + grp(watts) + ' watts.'
      : 'Converting ' + fmt(amps, 1) + ' amps.';

    host.innerHTML = '<p class="w-naming">' + esc(naming) + '</p>' + rowsFor(watts, amps) +
      '<p class="note-sm">How it is worked out: ' + esc(HINT) + '.</p>';
    if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'watts-to-amps', page: location.pathname });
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
  update();

  // test hooks
  window.RVWattsAmps = {
    compute: function (watts, volts) { return watts / volts; },
    VOLTS: VOLTS,
    MAX_WATTS: MAX_WATTS,
    MAX_AMPS: MAX_AMPS
  };
})();
