/* ============================================================
  Shore power load check. The second half of what used to be one
  page (tools/watts-to-amps.html). Split out 2026-12-02 so each
  page answers one question: the converter changes units, this
  page compares what the reader ticks with what their hookup
  carries. Behavior is unchanged from the pre-split engine.

  SERVICES: the watts each hookup carries. A 50-amp cord is two
  120-volt legs of 50 amps, 6,000 W each, so 12,000 W total, not
  6,000 (Cummins; Sokol's two-leg explanation).

  The appliance figures come from Cummins' "common power
  requirements" chart and Ask The RV Engineer's amp-draw tables,
  with starting watts where the source publishes them. Ask The RV
  Engineer prints "Starting watts 2x!" on both air conditioner
  rows, so AC_START_MULTIPLE is 2 and both air conditioner start
  figures are running watts times it.

  The multiplier, the two air conditioner rows and the surge
  paragraph on tools/shore-power-load.html are ONE fact. If you
  change one, change all three: scripts/test-power-load.js reads
  both files and fails the build when they drift apart.
 ============================================================ */
(function () {
  'use strict';

  var SERVICES = { 15: 1800, 20: 2400, 30: 3600, 50: 12000 };

  // Ask The RV Engineer: "Starting watts 2x!" on both air
  // conditioner rows. Both start figures below use this.
  var AC_START_MULTIPLE = 2;

  // [label, runningW, startW, source note]
  var APPLIANCES = [
    ['13,500 BTU air conditioner', 1250, 1250 * AC_START_MULTIPLE, 'Ask The RV Engineer: 1,250 W running, starting 2x'],
    ['15,000 BTU air conditioner', 1500, 1500 * AC_START_MULTIPLE, 'Ask The RV Engineer: 1,500 W running, starting 2x'],
    ['Microwave', 1200, 0, 'Cummins: 750-1,500 W; a 900 W microwave draws about 1,200'],
    ['Coffee maker', 1200, 0, 'Cummins: 900-1,200 W'],
    ['Electric water heater, 6 gal', 1400, 0, 'Ask The RV Engineer: 1,400 W on electric'],
    ['Space heater', 1500, 0, 'Cummins: 750-1,500 W; most run at the top of the range'],
    ['Hair dryer', 1500, 0, 'Cummins: 1,200-1,875 W'],
    ['Converter, charging batteries', 1000, 0, 'Cummins: 500-1,000 W; Ask The RV Engineer: up to 1,500 W'],
    ['RV refrigerator, on electric', 500, 1000, 'Cummins: 400-1,000 W running; Ask The RV Engineer: absorption fridges start 2x-3x'],
    ['Television', 100, 0, 'Cummins: 43-600 W'],
    ['Toaster', 1100, 0, 'Cummins: 800-1,400 W'],
    ['Induction cooktop, one burner', 1500, 0, 'Ask The RV Engineer: 1,200-1,800 W']
  ];

  function $(id) { return document.getElementById(id); }
  function num(id) {
    var el = $(id);
    if (!el) return null;
    var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
    return isNaN(v) ? null : v;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function buildApplianceList() {
    var host = $('e-appliances');
    if (!host) return;
    var html = '';
    for (var i = 0; i < APPLIANCES.length; i++) {
      var a = APPLIANCES[i];
      html += '<label class="waste-box"><input type="checkbox" data-idx="' + i + '"> <span>' + esc(a[0]) +
        ' <small>' + a[1] + ' W' + (a[2] ? ', starts near ' + a[2] : '') + '</small></span></label>';
    }
    host.innerHTML = html;
    var boxes = host.querySelectorAll('input[type="checkbox"]');
    for (var j = 0; j < boxes.length; j++) boxes[j].addEventListener('change', update);
  }

  function update() {
    var host = $('e-result');
    if (!host) return;
    var service = num('e-service') || 30;
    var budget = SERVICES[service] || 3600;

    var rows = '';

    // Shore power budget
    rows += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>Your service</b>' +
      '<span>' + service + '-amp service supplies ' + budget.toLocaleString('en-US') + ' watts total' +
      (service == 50 ? ', two 50-amp legs at 6,000 watts each' : '') + '</span></div>' +
      '<div class="v-val">' + budget.toLocaleString('en-US') + ' W</div></div>';

    // Checked appliances
    var host2 = $('e-appliances');
    var boxes = host2 ? host2.querySelectorAll('input[type="checkbox"]') : [];
    var runSum = 0, startSum = 0, checked = 0;
    var detail = '';
    for (var i = 0; i < boxes.length; i++) {
      if (!boxes[i].checked) continue;
      checked++;
      var a = APPLIANCES[parseInt(boxes[i].getAttribute('data-idx'), 10)];
      runSum += a[1];
      startSum += Math.max(a[2], a[1]);
      detail += '<div class="v-row ok"><div class="v-dot"></div><div class="v-txt"><b>' + esc(a[0]) + '</b>' +
        '<span>' + esc(a[3]) + '</span></div><div class="v-val">' + a[1].toLocaleString('en-US') + ' W</div></div>';
    }

    if (checked > 0) {
      var headroom = budget - runSum;
      var surgeHeadroom = budget - startSum;
      /* Dec 18, 2026, two safety gaps from the tools check. (1) A 50-amp cord is two legs of
         6,000 W, and the page cannot see which leg each appliance is wired to, so anything over
         one leg only fits if the loads are split. (2) The page prose already says to keep a load
         that runs for hours under about 80 percent of the hookup; the verdict now says it too. */
      var LEG = 6000;
      var longRun = Math.round(budget * 0.8);
      var verdict, verdictText;
      if (headroom < 0) {
        verdict = 'bad';
        verdictText = 'These together draw ' + runSum.toLocaleString('en-US') + ' W running, over the ' +
          budget.toLocaleString('en-US') + ' W your service supplies. The breaker trips. Turn something off.';
      } else if (service == 50 && runSum > LEG) {
        verdict = 'warn';
        verdictText = 'The total fits 12,000 W, but it is more than one 6,000 W leg carries, so it only works if ' +
          'these loads are split across both legs. Each air conditioner and big appliance is wired to one leg: ' +
          'if two big ones share a leg, that leg\'s breaker trips. The labels on your breaker panel show which is which.';
      } else if (surgeHeadroom < 0) {
        verdict = 'warn';
        verdictText = 'Running, these fit with ' + headroom.toLocaleString('en-US') + ' W to spare, but if they all start at once the surge asks for ' +
          startSum.toLocaleString('en-US') + ' W and the breaker can trip. Stagger the starts.';
      } else if (runSum > longRun) {
        verdict = 'warn';
        verdictText = 'These fit, with ' + headroom.toLocaleString('en-US') + ' W to spare, but that is over 80 percent of the ' +
          'hookup. Fine for a short run. For loads that run for hours, such as an air conditioner and the water heater, keep ' +
          'the total under about ' + longRun.toLocaleString('en-US') + ' W, or the plug, cord and pedestal run hot.';
      } else {
        verdict = 'ok';
        verdictText = 'These fit inside your service with ' + headroom.toLocaleString('en-US') +
          ' W to spare, even if everything starts at once' + (service == 50 && startSum <= LEG ? ', and even on one leg.' : '.');
      }
      rows += '<div class="v-row ' + verdict + '"><div class="v-dot"></div><div class="v-txt"><b>Running all ' + checked + ' at once</b>' +
        '<span>' + esc(verdictText) + '</span></div>' +
        '<div class="v-val">' + runSum.toLocaleString('en-US') + ' W</div></div>';
      rows += detail;
    }

    if (checked === 0) {
      host.innerHTML = '<div class="w-idle">Choose your hookup, then tick the appliances you run at the same time.<br>' +
        '<span>Everything updates as you tick. No button.</span></div>';
      return;
    }

    rows += '<div class="w-disclaimer">Estimates from published typical figures. The label on your own appliance wins, and the pedestal breaker is the source of truth.</div>';
    host.innerHTML = rows;
    if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'shore-power-load', page: location.pathname });
  }

  var svc = $('e-service');
  if (svc) svc.addEventListener('change', update);
  buildApplianceList();
  update();

  // test hooks
  window.RVShoreLoad = {
    SERVICES: SERVICES,
    APPLIANCES: APPLIANCES,
    AC_START_MULTIPLE: AC_START_MULTIPLE,
    budgetFor: function (service) { return SERVICES[service] || 0; },
    LEG_WATTS: 6000,
    sumChecked: function (indices) {
      var run = 0, start = 0;
      indices.forEach(function (i) {
        run += APPLIANCES[i][1];
        start += Math.max(APPLIANCES[i][2], APPLIANCES[i][1]);
      });
      return { run: run, start: start };
    }
  };
})();
