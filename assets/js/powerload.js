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
  with starting watts where the source publishes them. An air
  conditioner's start is the one the makers put higher: Onan's
  HGLCA manual (A079E225) says "3-4 times" the running watts and
  Coleman-Mach 2.5. Ask The RV Engineer's 2x was used until Jan 1,
  2027. AC_START_MULTIPLE is 4, the careful end, and both air
  conditioner start figures are running watts times it.

  The multiplier, the two air conditioner rows and the surge
  paragraph on tools/shore-power-load.html are ONE fact. If you
  change one, change all three: scripts/test-power-load.js reads
  both files and fails the build when they drift apart.
 ============================================================ */
(function () {
  'use strict';

  var SERVICES = { 15: 1800, 20: 2400, 30: 3600, 50: 12000 };

  // Onan: "can draw 3-4 times" the running watts. Both start figures below use the top of that.
  var AC_START_MULTIPLE = 4;
  // An answer with less than this to spare at start-up is not green.
  var MIN_SPARE = 300;

  // [label, runningW, startW, source note]
  var APPLIANCES = [
    ['13,500 BTU air conditioner', 1250, 1250 * AC_START_MULTIPLE, 'Ask The RV Engineer: 1,250 W running. Onan: 3 to 4 times that to start'],
    ['15,000 BTU air conditioner', 1500, 1500 * AC_START_MULTIPLE, 'Ask The RV Engineer: 1,500 W running. Onan: 3 to 4 times that to start'],
    ['Microwave', 1500, 0, 'Published charts: 1,100 to 2,000 W drawn from the outlet'],
    ['Coffee maker', 900, 0, 'Cummins: 900-1,200 W'],
    ['Electric water heater, 6 gal', 1400, 0, 'Ask The RV Engineer: 1,400 W on electric'],
    ['Space heater', 1500, 0, 'Cummins: 750-1,500 W; most run at the top of the range'],
    ['Hair dryer', 1500, 0, 'Cummins: 1,200-1,875 W'],
    ['Converter, charging batteries', 500, 0, 'Typical charging, our estimate. A 60 amp unit can draw 1,000 W at full output (Progressive Dynamics)'],
    ['RV absorption fridge, on electric', 300, 0, 'Norcold service manual: 300 W, about 2.5 A'],
    ['Television', 100, 0, 'Cummins: 43-600 W'],
    ['Toaster', 1100, 0, 'Cummins: 800-1,400 W'],
    ['Induction cooktop, one burner', 1500, 0, 'Ask The RV Engineer: 1,200-1,800 W'],
    ['Electric kettle', 1500, 0, 'Hamilton Beach 1.7 L kettle: 1,500 W'],
    ['Instant Pot, 6 qt', 1000, 0, 'Instant Pot Duo Plus manual: 1,000 W'],
    ['Starlink, standard dish', 100, 0, 'Starlink spec sheet: 75-100 W average'],
    ['Residential refrigerator', 180, 900, 'Eugene Water and Electric Board chart: 150 to 250 W running. Starting watts are our estimate'],
    ['Air fryer', 1500, 0, 'Published wattage chart: 1,500 W'],
    ['Blender', 350, 850, 'Published wattage charts: 300 to 400 W, about 850 W to start'],
    ['Hand mixer', 250, 0, 'Hamilton Beach hand mixer: 250 W peak rating'],
    ['Electric blanket', 100, 0, 'Eugene Water and Electric Board chart'],
    ['Dehumidifier, 22 pint', 260, 0, 'Frigidaire 22 pint spec: 3.5 A'],
    ['Mini dehumidifier', 40, 0, 'HouseFresh measured a small Pro Breeze at about 40 W'],
    ['Tank heater pad', 200, 0, 'Ultra Heat 120 V 12 by 24 inch pad: 202 W'],
    ['Heated water hose, 25 ft', 150, 0, 'Our estimate from Pirit hose figures: 90 W at 12 ft, 500 W at 100 ft'],
    ['Laptop', 60, 0, 'Our estimate'],
    ['Desktop computer', 150, 0, 'Published chart: office tower and monitor, 100 to 400 W'],
    ['Gaming computer', 400, 0, 'Our estimate inside a published 200 to 800 W range'],
    ['Extra monitor', 30, 0, 'Eugene Water and Electric Board chart: 20 to 150 W'],
    ['Inkjet printer', 60, 0, 'Eugene Water and Electric Board chart: 45 to 120 W'],
    ['PlayStation 5', 210, 0, 'Sony energy disclosure: about 200 to 220 W in a game'],
    ['Xbox Series X', 155, 0, 'Microsoft lab baseline: 154 W in a game'],
    ['Xbox Series S', 75, 0, 'Microsoft lab baseline: 74 W in a game'],
    ['Nintendo Switch 2', 19, 0, 'Our estimate for docked play']
  ];

  var ICONS = {
    ac: '<rect x="6" y="14" width="48" height="16" rx="5"/><path d="M14 22h32M18 38c0 4-4 4-4 8M30 38c0 4-4 4-4 8M42 38c0 4-4 4-4 8"/>',
    mw: '<rect x="5" y="14" width="50" height="32" rx="4"/><rect x="11" y="20" width="28" height="20"/><path d="M47 22v.1M47 30v.1M47 38v.1"/>',
    cof: '<path d="M14 10h32v8H14zM18 26h20v14a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6zM38 30h5v8h-5M42 18v4"/>',
    wh: '<rect x="16" y="6" width="28" height="46" rx="8"/><path d="M30 20c-8 10-6 16 0 16s8-6 0-16z"/>',
    heat: '<rect x="8" y="16" width="44" height="28" rx="4"/><path d="M18 24v12M26 24v12M34 24v12M42 24v12M14 50h6M40 50h6"/>',
    hair: '<path d="M8 14h30a10 10 0 0 1 0 20H26l3 16h-9l-4-16L8 32zM52 18v12"/>',
    chg: '<rect x="8" y="18" width="44" height="28" rx="4"/><path d="M16 18v-5M44 18v-5M32 23l-6 9h8l-6 9"/>',
    fr: '<rect x="15" y="5" width="30" height="48" rx="4"/><path d="M15 22h30M21 12v5M21 28v9"/>',
    tv: '<rect x="6" y="12" width="48" height="30" rx="3"/><path d="M22 50h16M30 42v8"/>',
    to: '<rect x="8" y="20" width="44" height="26" rx="7"/><path d="M18 20v-7h24v7M52 28h4"/>',
    hob: '<rect x="6" y="18" width="48" height="26" rx="4"/><circle cx="30" cy="31" r="9"/><circle cx="30" cy="31" r="4"/>',
    kt: '<path d="M18 20h22l3 30H15zM40 24h8v14h-6M22 20l3-6h8l3 6M15 24l-8-6"/>',
    pot: '<rect x="14" y="20" width="32" height="30" rx="6"/><path d="M10 20h40M24 20v-6h12v6M24 36h12"/>',
    dish: '<path d="M10 14h40l-6 22H16zM30 36v14M20 50h20"/>',
    af: '<rect x="14" y="8" width="32" height="42" rx="10"/><path d="M14 26h32M26 36h8M24 16h12"/>',
    bl: '<path d="M20 8h22l-3 28H23zM23 36h16l3 16H20zM42 14h6l-2 12h-6M31 45v.1"/>',
    mx: '<path d="M12 14h30a8 8 0 0 1 0 16H20zM24 30v18M36 30v18M20 48h8M32 48h8"/>',
    bk: '<rect x="10" y="10" width="40" height="36" rx="6"/><path d="M10 22h40M20 30c0 4 4 4 4 8M34 30c0 4 4 4 4 8"/>',
    dh: '<rect x="14" y="6" width="32" height="46" rx="6"/><path d="M22 14h16M22 20h16M30 30c-7 8-6 14 0 14s7-6 0-14z"/>',
    pd: '<rect x="8" y="16" width="44" height="28" rx="4"/><path d="M16 36c4-18 8 6 12-6s8 14 16-6"/>',
    hs: '<path d="M8 44c0-20 16-20 22-12s22 8 22-12M8 44v8M52 20v-8M4 52h8M48 12h8"/>',
    lp: '<path d="M14 14h32v24H14zM6 46h48l-8-8H14z"/>',
    pc: '<rect x="5" y="12" width="34" height="26" rx="3"/><path d="M14 48h16M22 38v10"/><rect x="44" y="8" width="11" height="40" rx="2"/><path d="M49.5 15v.1"/>',
    pr: '<path d="M16 22V8h28v14M10 22h40v20H10zM18 34h24v18H18z"/>',
    pad: '<rect x="8" y="18" width="44" height="24" rx="12"/><path d="M16 30h10M21 25v10M39 27v.1M44 33v.1"/>'
  };
  // Same order as APPLIANCES: [icon, short name for the gauge]
  var LOOKS = [['ac', 'AC'], ['ac', 'AC'], ['mw', 'Microwave'], ['cof', 'Coffee'], ['wh', 'Water'], ['heat', 'Heater'],
    ['hair', 'Dryer'], ['chg', 'Charger'], ['fr', 'Fridge'], ['tv', 'TV'], ['to', 'Toaster'], ['hob', 'Cooktop'],
    ['kt', 'Kettle'], ['pot', 'Pot'], ['dish', 'Starlink'],
    ['fr', 'Fridge'], ['af', 'Air fryer'], ['bl', 'Blender'], ['mx', 'Mixer'], ['bk', 'Blanket'], ['dh', 'Dehum'], ['dh', 'Mini dehum'], ['pd', 'Tank pad'], ['hs', 'Hose'], ['lp', 'Laptop'], ['pc', 'Desktop'], ['pc', 'Gaming PC'], ['tv', 'Monitor'], ['pr', 'Printer'], ['pad', 'PS5'], ['pad', 'Xbox X'], ['pad', 'Xbox S'], ['pad', 'Switch 2']];
  /* Headings over the tiles. Each number is a row in APPLIANCES. */
  var GROUPS = [['Heat and cool', [0, 1, 5, 19, 20, 21, 22, 23]], ['Kitchen', [2, 3, 8, 15, 10, 11, 12, 13, 16, 17, 18]],
    ['Water and power', [4, 7, 6]], ['Work and fun', [9, 24, 25, 26, 27, 28, 29, 30, 31, 32, 14]]];
  var LEG = 6000;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function w(n) { return n.toLocaleString('en-US'); }

  function sumChecked(indices) {
    var run = 0, start = 0;
    indices.forEach(function (i) {
      run += APPLIANCES[i][1];
      start += Math.max(APPLIANCES[i][2], APPLIANCES[i][1]);
    });
    return { run: run, start: start };
  }

  /* Dec 18, 2026, two safety gaps from the tools check. (1) A 50-amp cord is two legs of
     6,000 W, and the page cannot see which leg each appliance is wired to, so anything over
     one leg only fits if the loads are split. (2) The page prose already says to keep a load
     that runs for hours under about 80 percent of the hookup; the verdict says it too. */
  function verdict(service, indices) {
    var budget = SERVICES[service] || 3600, s = sumChecked(indices);
    var run = s.run, headroom = budget - run, longRun = Math.round(budget * 0.8);
    var ac = indices.indexOf(0) > -1 || indices.indexOf(1) > -1;   // the two air conditioner rows
    var acs = indices.filter(function (i) { return i < 2; }).length, alone = ac && indices.length === 1;
    var v = { budget: budget, run: run, start: s.start };
    if (!indices.length) {
      v.level = 'idle'; v.head = 'Nothing is on'; v.text = 'Tap what you want to run.';
    } else if (service == 15 && ac) {
      /* Dec 31, 2026: Coleman-Mach 1976-523 asks for a 20 amp breaker and 12 gauge wire for each air
         conditioner. The running watts alone fit a 15 amp outlet, so the sum used to say it was fine. */
      v.level = 'bad'; v.head = 'Not on a 15 amp outlet';
      v.text = 'Coleman-Mach\'s 48000 series manual calls for a 20 amp breaker and 12 gauge wire for each air conditioner, and a unit that runs for hours can overheat a 15 amp outlet or cord.' +
        (headroom < 0 ? ' These also draw ' + w(run) + ' W running, more than the ' + w(budget) + ' W it supplies.' : '');
    } else if (headroom < 0) {
      v.level = 'bad'; v.head = 'Too much. The breaker will trip.';
      v.text = 'These draw ' + w(run) + ' W running and your hookup supplies ' + w(budget) + ' W. Turn something off.';
    } else if (service == 50 && run > LEG) {
      v.level = 'warn'; v.head = 'Only if they are split';
      v.text = 'The total fits 12,000 W, but it is more than one 6,000 W leg carries, so it only works if ' +
        'these loads are split across both legs. Each air conditioner and big appliance is wired to one leg: ' +
        'if two big ones share a leg, that leg\'s breaker trips. The labels on your breaker panel show which is which.';
    } else if (service == 50 && !alone && (s.start > LEG - (ac ? MIN_SPARE : 0) || run > LEG * 0.8)) {
      // shortcut: the page cannot know the wiring, so it warns on the worst case (all on one leg).
      v.level = 'warn'; v.head = 'Depends which half';
      v.text = 'A 50-amp hookup is two halves of 6,000 W each. If these all sit on one half, ' +
        (s.start > LEG - (ac ? MIN_SPARE : 0) ? 'starting them at once can ask for ' + w(s.start) + ' W' + (s.start > LEG ? ' and can trip its breaker.' : ', which leaves almost nothing spare.') + ' Start them one at a time.' +
            (run > LEG * 0.8 ? ' Running, they are also over 80 percent of it, too much for hours at a time.' : '')
          : 'they are over 80 percent of it, too much for hours at a time.') +
        ' The labels on your breaker panel show which half is which.';
    } else if (alone && service >= 30) {
      /* One unit by itself on 30 amps is how most RVs with one air conditioner run, and Coleman-Mach puts each
         unit on a 20 amp time delay breaker, so the surge alone does not turn this yellow. */
      v.level = 'ok'; v.head = 'You are good';
      v.text = w(headroom) + ' W to spare while it runs. To start, it can ask for up to ' + w(s.start) +
        ' W for a few seconds (Onan says 3 to 4 times its running watts), so start it before you turn on anything else big.';
    } else if (budget - s.start < (ac ? MIN_SPARE : 0)) {
      v.level = 'warn'; v.head = 'Careful at start-up';
      v.text = (indices.length === 1 ? 'Running, this fits with ' + w(headroom) + ' W to spare, but its start-up surge can reach ' +
        w(s.start) + ' W and the breaker can trip.' : 'Running, these fit with ' + w(headroom) + ' W to spare, but if they all start at once the surge can reach ' +
        w(s.start) + ' W and the breaker can trip. ' + (acs === 1 ? 'Start the air conditioner first, then the rest. It starts again each time it cycles, so leave it room.' : 'Start them one at a time.')) +
        (run > longRun ? ' Running, they are also over 80 percent of the hookup: for hours at a time, keep under about ' + w(longRun) + ' W.' : '');
    } else if (run > longRun) {
      v.level = 'warn'; v.head = 'Close to the limit';
      v.text = 'These fit, with ' + w(headroom) + ' W to spare, but that is over 80 percent of the hookup. Fine for a ' +
        'short run. For loads that run for hours, such as ' + (service == 15 ? 'a space heater' : 'an air conditioner and the water heater') + ', keep the total under ' +
        'about ' + w(longRun) + ' W, or the plug, cord and pedestal run hot.';
    } else {
      v.level = 'ok'; v.head = 'You are good';
      // No promise about an air conditioner starting along with everything else.
      v.text = w(budget - s.start) + ' W to spare on typical figures' + (ac ? '' : ', even if everything starts at once') +
        '.' + (service == 50 ? ' If it all sits on one ' + w(LEG) + ' W leg, that leg has ' + w(LEG - s.start) + ' W to spare.' : '') + (ac ? ' Start the air conditioner first.' : '');
    }
    // The hookup is only the first breaker: countertop outlets inside the RV often share one.
    if (v.level !== 'idle' && v.level !== 'bad' && indices.filter(function (i) { return APPLIANCES[i][1] >= 900; }).length > 1) {
      v.text += ' This checks the hookup only. Kitchen outlets often share one 15 or 20 amp breaker, so run big countertop appliances one at a time.';
    }
    return v;
  }

  var state = { service: 30, on: [] };

  function draw() {
    var v = verdict(state.service, state.on), scale = Math.max(v.budget, v.run);
    var plugs = document.querySelectorAll('[data-plug]');
    for (var p = 0; p < plugs.length; p++) {
      plugs[p].setAttribute('aria-pressed', String(+plugs[p].getAttribute('data-plug') === state.service));
    }
    var answer = $('e-answer');
    if (!answer) return;
    answer.innerHTML = '<div class="sz-num"><p>You are using</p><b>' + w(v.run) + '</b> <span>of ' + w(v.budget) + ' W</span></div>';

    var segs = state.on.map(function (i) {
      var pct = APPLIANCES[i][1] / scale * 100;
      return '<i style="width:' + pct.toFixed(2) + '%">' + (pct > 17 ? LOOKS[i][1] : '') + '</i>';
    }).join('');
    // Over the limit the bar rescales, so the limit is drawn inside it. On 50 amp the 80 percent
    // rule applies to each half, which one combined bar cannot show, so no dashed line there.
    var over = v.run > v.budget, two = state.service == 50;
    var mark = over ? '<u class="sp-limit" style="left:' + (v.budget / scale * 100).toFixed(2) + '%"></u>' : two ? '' : '<u></u>';
    var key = over ? 'Solid line: your limit.' : two ? 'For 3 hours or more, keep each half under 4,800 W.' :
      'Dashed line: stay left of it for anything running 3 hours or more.';
    $('e-gauge').innerHTML = '<div class="sp-gauge ' + v.level + '" role="img" aria-label="' + w(v.run) + ' of ' + w(v.budget) +
      ' watts in use">' + segs + mark + '</div>' +
      '<p class="sp-ends"><span>0 W</span><span>' + (over ? w(v.run - v.budget) + ' W over the ' + w(v.budget) + ' W limit' : w(v.budget) + ' W limit') + '</span></p>' +
      '<p class="note-sm">' + key + '</p>';

    $('e-say').innerHTML = '<p class="sp-say ' + v.level + '"><b>' + esc(v.head) + '</b>' + esc(v.text) + '</p>';

    $('e-appliances').innerHTML = GROUPS.map(function (g) {
      return '<h3 class="sp-group">' + g[0] + '</h3><div class="sp-apps">' + g[1].map(function (i) {
        var a = APPLIANCES[i];
        return '<button type="button" class="sp-app" data-app="' + i + '" id="e-a' + i + '" aria-pressed="' + (state.on.indexOf(i) > -1) + '">' +
          '<svg viewBox="0 0 60 56" aria-hidden="true">' + ICONS[LOOKS[i][0]] + '</svg><b>' + esc(a[0]) + '</b><small>' + w(a[1]) + ' W' +
          (a[2] ? ', start up to ' + w(a[2]) : '') + '</small></button>';
      }).join('') + '</div>';
    }).join('');

    $('e-result').innerHTML = (state.on.length ? '<ul class="sp-list">' + state.on.map(function (i) {
      return '<li><b>' + esc(APPLIANCES[i][0]) + '</b><span>' + w(APPLIANCES[i][1]) + ' W</span><small>' + esc(APPLIANCES[i][3]) + '</small></li>';
    }).join('') + '</ul>' : '<p class="note-sm">Nothing is on yet.</p>') +
      '<p class="note-sm">Typical published figures. Where the label on your own appliance differs, use the label, and the pedestal breaker is the source of truth.</p>';

    var bar = $('e-bar');
    bar.className = 'sz-bar ' + v.level;
    bar.innerHTML = '<span>' + esc(v.head) + '</span><b>' + w(v.run) + ' of ' + w(v.budget) + ' W</b>';
  }

  function set(service, on) { state.service = service; state.on = on; draw(); }

  var tool = $('sp');
  if (tool) tool.addEventListener('click', function (e) {
    var el = e.target.closest('button');
    if (!el) return;
    if (el.id === 'e-bar') { $('e-top').scrollIntoView({ block: 'start' }); $('e-top').focus({ preventScroll: true }); return; }
    var plug = el.getAttribute('data-plug'), app = el.getAttribute('data-app');
    if (plug !== null) state.service = +plug;
    else if (app !== null) {
      var i = +app, at = state.on.indexOf(i);
      if (at > -1) state.on.splice(at, 1); else state.on.push(i);
    } else return;
    draw();
    if (app !== null && $('e-a' + app)) $('e-a' + app).focus({ preventScroll: true });
    if (state.on.length && window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'shore-power-load', page: location.pathname });
  });
  draw();

  /* The bottom answer bar is handled with the other calculators in app.js. */

  // test hooks
  window.RVShoreLoad = {
    SERVICES: SERVICES,
    APPLIANCES: APPLIANCES,
    AC_START_MULTIPLE: AC_START_MULTIPLE,
    budgetFor: function (service) { return SERVICES[service] || 0; },
    LEG_WATTS: LEG,
    sumChecked: sumChecked,
    verdict: verdict,
    set: set
  };
})();
