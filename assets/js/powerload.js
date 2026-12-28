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
    ['Induction cooktop, one burner', 1500, 0, 'Ask The RV Engineer: 1,200-1,800 W'],
    ['Electric kettle', 1500, 0, 'Hamilton Beach 1.7 L kettle: 1,500 W'],
    ['Instant Pot, 6 qt', 1000, 0, 'Instant Pot Duo Plus manual: 1,000 W'],
    ['Starlink, standard dish', 100, 0, 'Starlink spec sheet: 75-100 W average']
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
    dish: '<path d="M10 14h40l-6 22H16zM30 36v14M20 50h20"/>'
  };
  // Same order as APPLIANCES: [icon, short name for the gauge]
  var LOOKS = [['ac', 'AC'], ['ac', 'AC'], ['mw', 'Microwave'], ['cof', 'Coffee'], ['wh', 'Water'], ['heat', 'Heater'],
    ['hair', 'Dryer'], ['chg', 'Charger'], ['fr', 'Fridge'], ['tv', 'TV'], ['to', 'Toaster'], ['hob', 'Cooktop'],
    ['kt', 'Kettle'], ['pot', 'Pot'], ['dish', 'Starlink']];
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
    var v = { budget: budget, run: run, start: s.start };
    if (!indices.length) {
      v.level = 'idle'; v.head = 'Nothing is on'; v.text = 'Tap what you want to run.';
    } else if (headroom < 0) {
      v.level = 'bad'; v.head = 'Too much. The breaker will trip.';
      v.text = 'These draw ' + w(run) + ' W running and your hookup supplies ' + w(budget) + ' W. Turn something off.';
    } else if (service == 50 && run > LEG) {
      v.level = 'warn'; v.head = 'Only if they are split';
      v.text = 'The total fits 12,000 W, but it is more than one 6,000 W leg carries, so it only works if ' +
        'these loads are split across both legs. Each air conditioner and big appliance is wired to one leg: ' +
        'if two big ones share a leg, that leg\'s breaker trips. The labels on your breaker panel show which is which.';
    } else if (service == 50 && (s.start > LEG || run > LEG * 0.8)) {
      // shortcut: the page cannot know the wiring, so it warns on the worst case (all on one leg).
      v.level = 'warn'; v.head = 'Depends which half';
      v.text = 'A 50-amp hookup is two halves of 6,000 W each. If these all sit on one half, ' +
        (s.start > LEG ? 'starting them at once asks for ' + w(s.start) + ' W and can trip its breaker. Start them one at a time.' +
            (run > LEG * 0.8 ? ' Running, they are also over 80 percent of it, too much for hours at a time.' : '')
          : 'they are over 80 percent of it, too much for hours at a time.') +
        ' The labels on your breaker panel show which half is which.';
    } else if (budget - s.start < 0) {
      v.level = 'warn'; v.head = 'Careful at start-up';
      v.text = 'Running, these fit with ' + w(headroom) + ' W to spare, but if they all start at once the surge asks for ' +
        w(s.start) + ' W and the breaker can trip. Start them one at a time.' +
        (run > longRun ? ' Running, they are also over 80 percent of the hookup: for hours at a time, keep under about ' + w(longRun) + ' W.' : '');
    } else if (run > longRun) {
      v.level = 'warn'; v.head = 'Close to the limit';
      v.text = 'These fit, with ' + w(headroom) + ' W to spare, but that is over 80 percent of the hookup. Fine for a ' +
        'short run. For loads that run for hours, such as an air conditioner and the water heater, keep the total under ' +
        'about ' + w(longRun) + ' W, or the plug, cord and pedestal run hot.';
    } else {
      v.level = 'ok'; v.head = 'You are good';
      v.text = w(headroom) + ' W to spare, even if everything starts at once' +
        (service == 50 ? ', and even on one leg.' : '.');
    }
    // The hookup is only the first breaker: countertop outlets inside the RV often share one.
    if (v.level !== 'idle' && v.level !== 'bad' && indices.filter(function (i) { return APPLIANCES[i][1] >= 1000; }).length > 1) {
      v.text += ' This checks the hookup only. Kitchen outlets often share one 15 or 20 amp breaker, so run big countertop appliances one at a time.';
    }
    return v;
  }

  var state = { service: 30, on: [0, 8] };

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
    var over = v.level === 'bad', two = state.service == 50;
    var mark = over ? '<u class="sp-limit" style="left:' + (v.budget / scale * 100).toFixed(2) + '%"></u>' : two ? '' : '<u></u>';
    var key = over ? 'Solid line: your limit.' : two ? 'For 3 hours or more, keep each half under 4,800 W.' :
      'Dashed line: stay left of it for anything running 3 hours or more.';
    $('e-gauge').innerHTML = '<div class="sp-gauge ' + v.level + '" role="img" aria-label="' + w(v.run) + ' of ' + w(v.budget) +
      ' watts in use">' + segs + mark + '</div>' +
      '<p class="sp-ends"><span>0 W</span><span>' + (over ? w(v.run - v.budget) + ' W over the ' + w(v.budget) + ' W limit' : w(v.budget) + ' W limit') + '</span></p>' +
      '<p class="note-sm">' + key + '</p>';

    $('e-say').innerHTML = '<p class="sp-say ' + v.level + '"><b>' + esc(v.head) + '</b>' + esc(v.text) + '</p>';

    $('e-appliances').innerHTML = APPLIANCES.map(function (a, i) {
      return '<button type="button" class="sp-app" data-app="' + i + '" id="e-a' + i + '" aria-pressed="' + (state.on.indexOf(i) > -1) + '">' +
        '<svg viewBox="0 0 60 56" aria-hidden="true">' + ICONS[LOOKS[i][0]] + '</svg><b>' + esc(a[0]) + '</b><small>' + w(a[1]) + ' W' +
        (a[2] ? ', starts near ' + w(a[2]) : '') + '</small></button>';
    }).join('');

    $('e-result').innerHTML = (state.on.length ? '<ul class="sp-list">' + state.on.map(function (i) {
      return '<li><b>' + esc(APPLIANCES[i][0]) + '</b><span>' + w(APPLIANCES[i][1]) + ' W</span><small>' + esc(APPLIANCES[i][3]) + '</small></li>';
    }).join('') + '</ul>' : '<p class="note-sm">Nothing is on yet.</p>') +
      '<p class="note-sm">Typical published figures. The label on your own appliance wins, and the pedestal breaker is the source of truth.</p>';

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

  if (window.IntersectionObserver && tool) {
    var seen = {}, eye = new window.IntersectionObserver(function (es) {
      es.forEach(function (x) { seen[x.target.id] = x.isIntersecting; });
      $('e-bar').hidden = seen['e-top'] || !seen.sp;
    });
    eye.observe(tool); eye.observe($('e-top'));
  }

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
