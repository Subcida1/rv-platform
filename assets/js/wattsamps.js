/* ============================================================
  Watts to amps converter. This page does ONE job: change units
  either way at the voltage the reader picks, and show all three
  voltages an RVer meets (120 at the outlets, 240 across the two
  legs of a 50-amp cord, 12 on the house batteries).

  The load check (tick appliances, compare against a hookup) used
  to live here too. It moved to tools/shore-power-load.html and
  assets/js/powerload.js on 2026-12-02, so each page answers one
  question. This file no longer holds SERVICES, APPLIANCES or any
  verdict.
 ============================================================ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function num(id) {
    var el = $(id);
    if (!el) return null;
    var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
    return isNaN(v) ? null : v;
  }
  function fmt(n, dp) {
    var d = (dp === undefined) ? 1 : dp;
    return Number(n).toFixed(d);
  }

  function update() {
    var host = $('e-result');
    if (!host) return;
    var volts = num('e-volts') || 120;
    var watts = num('e-watts');
    var amps = num('e-amps');

    var rows = '';

    if (watts !== null && watts > 0) {
      rows += '<div class="w-total"><span>' + fmt(watts, 0) + ' watts at ' + fmt(volts, 0) + ' volts</span><b>' +
        fmt(watts / volts, 2) + ' amps</b><small>volts times amps is watts, so amps are watts divided by volts</small></div>';
    } else if (amps !== null && amps > 0) {
      rows += '<div class="w-total"><span>' + fmt(amps, 1) + ' amps at ' + fmt(volts, 0) + ' volts</span><b>' +
        fmt(amps * volts, 0) + ' watts</b><small>volts times amps is watts</small></div>';
    }

    if (!rows) {
      host.innerHTML = '<div class="w-idle">Enter watts or amps to see the other at the voltage you pick.<br>' +
        '<span>Everything updates as you type. No button.</span></div>';
      return;
    }

    host.innerHTML = rows;
  }

  ['e-watts', 'e-amps'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('input', update);
  });
  var v = $('e-volts');
  if (v) v.addEventListener('change', update);
  update();

  // test hooks
  window.RVWattsAmps = {
    compute: function (watts, volts) { return watts / volts; }
  };
})();
