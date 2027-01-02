/* OriginRV . RV solar sizing, by season (rebuilt 2026-12-23).
   Panels: watt-hours used in the hardest month of the year, divided by that month's sun, divided by the
   0.77 system loss (NREL PVWatts default), plus 25 percent (Battle Born: add 20 to 30), in whole
   200 W panels. A month counts as enough only when it clears that same 25 percent. Sun is NASA POWER 2001-2025 on a flat surface (solarplaces.js).
   Battery: daily Wh x days without sun / usable share / volts (lithium 80% at 12.8, lead-acid 50% at 12.0).
   Controller: array watts / 12 V, rounded up to a shelf size. 120 V items are divided by the shared 0.88 for inverter loss.
   Appliance watts: Ask The RV Engineer (12 V) and Cummins (120 V); newer items from their makers, all cited on the page. */
(function () {
  'use strict';
  var DERATE = 0.77, MARGIN = 0.25, PANEL = 200, SQFT = 12, DCDC_WH_PER_H = 384;
  var BANK = [{ label: 'Lithium', usable: 0.8, volts: 12.8 }, { label: 'Lead-acid', usable: 0.5, volts: 12.0 }];
  /* Watts one 100 A controller takes on a 12-volt battery at most: Victron's 150/100 lists 1,450, Renogy's Rover 1,300. */
  var ONE_100A = 1450;
  var LADDER = [10, 20, 30, 40, 50, 60, 80, 100];
  var MONTHS = 'January February March April May June July August September October November December'.split(' ');
  var ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  var A = window.RVAppliances;

  /* The shared list, plus the rows only solar needs. */
  var APPS = A.list(['fridge12', 'lights', 'furnace', 'vent', 'pump', 'phones', 'laptop']).concat([
    { cat: 'Heat and cool', n: 'Air conditioner, 13,500 BTU', w4: [1250, 1250, 1250, 1250], h4: [0, 1, 5, 1], step: 0.5, inv: 1, on: 0, summer: 1, note: 'Hours the compressor runs' },
    { cat: 'Everyday', n: 'Propane fridge controls', w4: [18, 18, 18, 18], h4: [24, 24, 24, 24], step: 0, inv: 0, on: 0, note: '' },
    { cat: 'Yours', n: 'Inverter left switched on', w4: [0, 0, 0, 0], h4: [24, 24, 24, 24], step: 0.5, inv: 0, on: 0, type: 1, note: 'Type the idle watts from its spec sheet' },
    { cat: 'Yours', n: 'Your own appliance', w4: [0, 0, 0, 0], h4: [1, 1, 1, 1], step: 0.5, inv: 1, on: 0, type: 1, own: 1, note: '' }
  ]);
  function pick(list, s) { list.forEach(function (a) { a.w = a.w4[s]; a.h = a.h4[s]; }); }
  APPS.forEach(function (a) { a.name = a.n; });
  pick(APPS, 3);

  var SEASONS = [['Winter', [11, 0, 1]], ['Spring', [2, 3, 4]], ['Summer', [5, 6, 7]], ['Fall', [8, 9, 10]]];

  /* ---------- pure arithmetic, tested by scripts/test-solar-sizing.js ---------- */
  function appWh(a) { return a.w * a.h * (a.inv && !a.v12 ? 1 / A.INVERTER : 1); }
  function dayUse(apps, m) {
    var s = A.season(m);
    return apps.reduce(function (t, a) {
      return t + (a.on ? appWh(a.w4 ? { w: a.w4[s], h: a.h4[s], inv: a.inv, v12: a.v12 } : a) : 0);
    }, 0);
  }
  /* A month with almost no sun (northern Alaska) cannot be sized for, so it is left out and named. */
  function panelsFor(months, use, sun) {
    var worst = 0;
    months.forEach(function (m) { if (sun[m] >= 0.5) worst = Math.max(worst, use(m) / sun[m]); });
    return Math.max(1, Math.ceil(worst / DERATE * (1 + MARGIN) / PANEL));
  }
  function made(panels, hours) { return panels * PANEL * DERATE * hours; }
  function bankAh(wh, days, chem) { return Math.ceil(wh * days / BANK[chem].usable / BANK[chem].volts / 10) * 10; }
  function controller(panels) {
    var amps = panels * PANEL / 12;
    for (var i = 0; i < LADDER.length; i++) if (LADDER[i] >= amps) return LADDER[i] + ' A';
    return Math.ceil(amps / 100) + ' x 100 A';
  }
  /* Why the row shows more than one: dividing by 12 volts is the careful way, and a maker may rate one higher. */
  function controllerWhy(panels) {
    var watts = panels * PANEL, amps = watts / 12;
    if (amps <= 100) return '';
    return ' ' + watts.toLocaleString('en-US') + ' W / 12 V = ' + Math.round(amps) + ' A.' + (watts <= ONE_100A ? ' One may do. See How this is figured.' : '');
  }
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f'\u2018\u2019]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').replace(/\bsaint\b/g, 'st').trim();
  }
  var STATES = { alabama: 'al', alaska: 'ak', arizona: 'az', arkansas: 'ar', california: 'ca', colorado: 'co', connecticut: 'ct', delaware: 'de', florida: 'fl', georgia: 'ga', hawaii: 'hi', idaho: 'id', illinois: 'il', indiana: 'in', iowa: 'ia', kansas: 'ks', kentucky: 'ky', louisiana: 'la', maine: 'me', maryland: 'md', massachusetts: 'ma', michigan: 'mi', minnesota: 'mn', mississippi: 'ms', missouri: 'mo', montana: 'mt', nebraska: 'ne', nevada: 'nv', 'new hampshire': 'nh', 'new jersey': 'nj', 'new mexico': 'nm', 'new york': 'ny', 'north carolina': 'nc', 'north dakota': 'nd', ohio: 'oh', oklahoma: 'ok', oregon: 'or', pennsylvania: 'pa', 'rhode island': 'ri', 'south carolina': 'sc', 'south dakota': 'sd', tennessee: 'tn', texas: 'tx', utah: 'ut', vermont: 'vt', virginia: 'va', washington: 'wa', 'west virginia': 'wv', wisconsin: 'wi', wyoming: 'wy' };
  /* "Klamath, CA" style names, bigger places first. Digits search ZIP codes. */
  function search(data, q, limit) {
    q = norm(q);
    var long = q.match(/^(.+?) (west virginia|new [a-z]+|north [a-z]+|south [a-z]+|rhode island|[a-z]+)$/);
    if (long && STATES[long[2]]) q = long[1] + ' ' + STATES[long[2]];
    var out = [], later = [], i;
    if (!q) return out;
    if (/^\d+$/.test(q)) {
      if (q.length < 3 || q.length > 5) return out;
      for (i = 0; i < data.zips.length && out.length < limit; i += 8) {
        var z = data.zips.substr(i, 5);
        if (z.indexOf(q) === 0) out.push({ name: 'ZIP ' + z, cell: parseInt(data.zips.substr(i + 5, 3), 16) });
      }
      return out;
    }
    for (i = 0; i < data.places.length; i++) {
      var p = data.places[i], n = p[2] || (p[2] = norm(p[0]));   // normalised once
      var hit = { name: p[0], cell: p[1] };
      if (n.indexOf(q) === 0) out.push(hit);
      else if ((' ' + n).indexOf(' ' + q) > -1) later.push(hit);
      if (out.length >= limit) break;
    }
    return out.concat(later).slice(0, limit);
  }
  function hrs(h) {
    var t = Math.round(h * 60);
    if (t < 60) return t + ' min';
    return t % 60 ? Math.floor(t / 60) + ' hr ' + t % 60 + ' min' : t / 60 + (t === 60 ? ' hour' : ' hours');
  }

  window.RVSolarSizing = { pick: pick, APPS: APPS, appWh: appWh, dayUse: dayUse, panelsFor: panelsFor, made: made,
    bankAh: bankAh, controller: controller, controllerWhy: controllerWhy, search: search, norm: norm, hrs: hrs };

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  if (!$('s-result')) return;
  function f(n) { return Math.round(n).toLocaleString('en-US'); }
  function pl(n) { return n + (n === 1 ? ' panel' : ' panels'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function number(v) { var m = /^(\d+(?:\.\d+)?|\.\d+)(?![ok])[a-z.]*$/i.exec(String(v).replace(/[,\s]/g, '')), n = m ? Number(m[1]) : 0; /* one whole number, never the first digits of a typo */ return n > 0 ? n : 0; }

  var S = {
    place: 'Moab, UT', sun: [2.67, 3.56, 5.15, 6.5, 7.5, 8.3, 7.53, 6.68, 5.75, 4.34, 3.08, 2.32],
    extra: null, days: 2, chem: 0, edit: false, season: A.today(),
    apps: APPS.map(function (a) { return Object.assign({}, a, { w4: a.w4.slice(), h4: a.h4.slice() }); })
  };
  pick(S.apps, S.season);

  function stepper(i, a) {
    var label = esc(a.n);
    if (!a.step) return '<div class="sz-step"><output>All day</output><button type="button" id="sz-t' + i + '" data-act="off" data-i="' + i + '" aria-label="Remove ' + label + '">&times;</button></div>';
    return '<div class="sz-step"><button type="button" id="sz-m' + i + '" data-act="less" data-i="' + i + '" aria-label="' + (a.h ? 'Less time for ' : 'Remove ') + label + '">' + (a.h ? '&minus;' : '&times;') + '</button>' +
      '<output>' + (a.h ? hrs(a.h) : 'Off') + '</output>' +
      '<button type="button" id="sz-t' + i + '" data-act="more" data-i="' + i + '" aria-label="More time for ' + label + '">+</button></div>';
  }
  function subline(a) {
    if (a.bad) return 'Type one number in watts, like 150. Not counted yet';
    var sub = a.on && a.w ? f(appWh(a)) + ' Wh a day' : a.w ? a.w + ' W' : '';
    if (a.note) sub += (sub ? ', ' : '') + a.note;
    /* The sizing reads the hardest month, so an air conditioner added in winter is still sized for
       its summer hours. Say so on the row, or the answer jumps with no reason on screen. */
    if (a.summer && a.on && S.season !== 2 && a.h4[2] > a.h) sub += '. The size counts ' + hrs(a.h4[2]) + ' a day in summer. Tap Summer to change that';
    return sub;
  }
  function appRow(a, i) {
    var sub = esc(subline(a));
    var fields = '';
    if (a.on && (a.type || S.edit)) {
      fields = '<div class="sz-fields">' +
        (a.own ? '<input type="text" id="sz-n' + i + '" data-field="n" data-i="' + i + '" placeholder="Name" aria-label="Name of your appliance" value="' + (a.n === a.name ? '' : esc(a.n)) + '">' : '') +
        '<label><input type="text" inputmode="decimal" id="sz-w' + i + '" data-field="w" data-i="' + i + '" value="' + (a.w || '') + '" placeholder="watts" aria-label="Watts for ' + esc(a.n) + '"> W</label>' +
        (a.own ? '<label class="sz-check"><input type="checkbox" id="sz-v' + i + '" data-field="v12" data-i="' + i + '"' + (a.v12 ? ' checked' : '') + '> Runs on 12 V</label>' : '') +
        '</div>';
    }
    return '<div class="sz-app"><div class="sz-name"><b>' + esc(a.n) + '</b><small>' + sub + '</small></div>' + stepper(i, a) + fields + '</div>';
  }
  function appList() {
    var on = '', off = {}, order = [];
    S.apps.forEach(function (a, i) {
      if (a.on) { on += appRow(a, i); return; }
      if (!off[a.cat]) { off[a.cat] = ''; order.push(a.cat); }
      off[a.cat] += '<button type="button" class="sz-chip" id="sz-t' + i + '" data-act="add" data-i="' + i + '" aria-label="Add ' + esc(a.n) + '"><span aria-hidden="true">+</span> ' + esc(a.n) + '</button>';
    });
    return on + order.map(function (c) { return '<h3 class="sz-lab">Add: ' + c.toLowerCase() + '</h3><div class="sz-chips">' + off[c] + '</div>'; }).join('');
  }
  function and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  /* "in December", "from November to February", or a count when the months are scattered */
  function when(ms) {
    if (ms.length === 12) return 'in any month';
    var starts = ms.filter(function (m) { return ms.indexOf((m + 11) % 12) < 0; });
    if (ms.length > 2 && starts.length === 1) return 'from ' + MONTHS[starts[0]] + ' to ' + MONTHS[(starts[0] + ms.length - 1) % 12];
    return ms.length < 4 ? 'in ' + and(ms.map(function (m) { return MONTHS[m]; })) : 'in ' + ms.length + ' months';
  }
  function current() {
    var typed = A.read(($('s-wh') || {}).value, 'wh'), bad = isNaN(typed);
    typed = typed || 0;
    var use = function (m) { return typed || dayUse(S.apps, m); };
    var rec = panelsFor(ALL, use, S.sun);
    return { typed: typed, bad: bad, use: use, rec: rec, p: S.extra === null ? rec : S.extra };
  }
  /* Swap the chart in, then let each bar slide from its old height to the new one. */
  function slide(host, html) {
    var old = [].map.call(host.querySelectorAll('i,u'), function (e) { return e.style.cssText; });
    host.innerHTML = html;
    [].forEach.call(host.querySelectorAll('i,u'), function (e, k) {
      var to = e.style.cssText;
      if (!old[k] || old[k] === to) return;
      e.style.cssText = old[k]; void e.offsetWidth; e.style.cssText = to;
    });
  }

  function draw(keep) {
    var c = current(), use = c.use, p = c.p, rec = c.rec;
    var day = Math.max.apply(null, ALL.map(use)), low = Math.min.apply(null, ALL.map(use)), ah = bankAh(day, S.days, S.chem);
    var need = function (m) { return use(m) * (1 + MARGIN); };
    var dark = ALL.filter(function (m) { return S.sun[m] < 0.5; });
    var lit = ALL.filter(function (m) { return S.sun[m] >= 0.5; });
    var wants = function (ms) { return ms.some(use) ? panelsFor(ms, use, S.sun) : 0; };
    var ok = function (m) { return S.sun[m] >= 0.5 ? wants([m]) <= p : !use(m); };
    var short = lit.filter(function (m) { return !ok(m); });
    var worst = lit.reduce(function (a, b) { return made(p, S.sun[b]) * need(a) < made(p, S.sun[a]) * need(b) ? b : a; });
    var every = dark.length ? 'in every month with usable sun' : 'every month';

    /* The answer */
    $('sz-answer').innerHTML = '<div class="sz-num"><p>' + (p === rec || !day ? 'You need' : 'If you had') + '</p><b>' + (day ? p : 0) + '</b> <span>solar ' + (p === 1 && day ? 'panel' : 'panels') + '<small>200 W each</small></span></div>' +
      '<div class="sz-side">' + (p === rec || !day ? '' : '<button type="button" class="sz-link" id="sz-pr" data-act="preset">Back to ' + pl(rec) + '</button>') + '<div class="sz-step sz-big"><button type="button" id="sz-pm" data-act="pless" aria-label="One panel fewer"' + (day ? '' : ' disabled') + '>&minus;</button><button type="button" id="sz-pp" data-act="pmore" aria-label="One panel more"' + (day ? '' : ' disabled') + '>+</button></div></div>';
    var say = '', tip = '', drive = '';
    if (!day) say = 'Add something you run and your answer shows here.';
    else if (short.length) {
      say = 'Not enough ' + when(short) + '.';
      tip = 'In ' + MONTHS[worst] + ' you would get only ' + Math.floor(made(p, S.sun[worst]) / need(worst) * 100) + '% of the power you need.';
      var mins = Math.ceil((need(worst) - made(p, S.sun[worst])) / DCDC_WH_PER_H * 12) * 5;
      if (mins <= 240) drive = 'Driving about ' + mins + ' minutes a day can make up the rest in ' + MONTHS[worst] + ', with a DC-DC charger putting out its full 30 amps.';
    } else {
      say = 'Enough power ' + every + (p === rec && !dark.length ? ', even ' + MONTHS[worst] : '') + '.';
      if (p > rec) tip = 'That is more than you need. ' + pl(rec) + ' would do it.';
      else {
        var sum = wants(SEASONS[2][1]);
        tip = sum && sum < rec ? 'Only camp in summer? ' + pl(sum) + (sum === 1 ? ' is' : ' are') + ' enough.' : 'Sized for ' + S.place + (c.typed ? ' and the watt-hours you typed.' : ' and the list of what you run.');
      }
    }
    if (day && dark.length) tip += ' There is almost no sun ' + when(dark) + ', so plan on another way to charge.';
    $('sz-say').innerHTML = (day ? '<span class="sr-status">' + pl(p) + '. </span>' : '') + '<b class="' + (short.length || !day ? 'low' : 'ok') + '">' + say + '</b> <span>' + esc(tip) + '</span>';
    $('sz-drive').textContent = drive;

    /* Twelve months, always on show */
    var top = Math.max.apply(null, ALL.map(function (m) { return Math.max(made(p, S.sun[m]), need(m)); })) * 1.04 || 1;
    slide($('sz-chart'), '<div class="sz-four" role="img" aria-label="Solar power by month with ' + pl(p) + '. ' + (!day ? 'Nothing added yet' : short.concat(dark).length ? 'Not enough: ' + short.concat(dark).map(function (m) { return MONTHS[m]; }).join(', ') : 'Enough in every month') + '.">' +
      SEASONS.map(function (s) {
        return '<div class="sz-bars">' + s[1].map(function (m) {
          return '<div class="' + (ok(m) ? 'ok' : 'low') + '"><span class="sz-col"><i style="height:' + (day ? made(p, S.sun[m]) / top * 100 : 0).toFixed(1) + '%"></i><u style="bottom:' + (need(m) / top * 100).toFixed(1) + '%"></u></span><b>' + MONTHS[m].slice(0, 3) + '</b></div>';
        }).join('') + '</div>';
      }).join('') + '</div>');
    $('sz-seas').innerHTML = SEASONS.map(function (s, si) {
      var n = wants(s[1]), none = n && s[1].every(function (m) { return S.sun[m] < 0.5; }), good = s[1].every(ok);
      var cur = si === S.season;
      return '<li class="' + (good ? 'ok' : 'low') + (cur ? ' is-sel' : '') + '"' + (cur ? ' aria-current="true"' : '') + '>' + A.icon(si) + '<span>' + s[0] + '</span><b>' + (none ? '-' : n) + '</b><span>' + (none ? 'No sun' : n === 1 ? 'panel' : 'panels') + '</span>' +
        '<em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (!day ? '' : good ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v9M12 18.5v.5') + '"/></svg>' + (!day ? 'Nothing yet' : good ? 'Enough' : none ? 'Too dark' : n <= p ? 'Part dark' : 'Short') + '</em></li>';
    }).join('');

    $('sz-season').innerHTML = A.picker(S.season);

    /* The shopping list */
    var roof = number(($('s-roof') || {}).value), area = p * SQFT, rn = $('sz-roof');
    rn.className = 'sz-note' + (roof && area > roof ? ' warn' : '');
    rn.textContent = !roof || !day ? '' : area <= roof ? 'It should fit by area. Measure around vents, the AC and skylights.' :
      'Your roof has room for ' + pl(Math.floor(roof / SQFT)) + ', not ' + p + '. A DC-DC charger, a portable panel or using less can cover the rest.';
    $('s-result').innerHTML = !day ? '<p class="sz-note">Add something you run to see what to buy.</p>' :
      '<div class="sz-row"><div><b>Solar panels</b><small>200 W each, ' + f(p * PANEL) + ' W in all. Takes about ' + area + ' sq ft of roof.</small></div><strong>' + pl(p) + '</strong></div>' +
      '<div class="sz-row"><div><b>Battery bank</b><small>' + BANK[S.chem].label + ', lasts ' + S.days + (S.days === 1 ? ' day' : ' days') + ' with no sun.</small></div><strong>' + f(ah) + ' Ah</strong></div>' +
      '<div class="sz-row"><div><b>Charge controller</b><small>MPPT, 12 V system. Check the panels\' cold-weather open-circuit voltage stays under its limit.' + controllerWhy(p) + '</small></div><strong>' + controller(p) + '</strong></div>';

    $('sz-tot').innerHTML = c.typed ? 'Using your own figure of <b>' + f(c.typed) + ' Wh</b> a day. Clear the box below to use the list again.' :
      !day ? 'Nothing added yet.' : A.SEASONS[S.season] + ' adds up to <b>' + f(use(SEASONS[S.season][1][0])) + ' watt-hours (Wh)</b> a day.' + (f(low) === f(day) ? '' : ' Over the year it runs ' + f(low) + ' to ' + f(day) + ' Wh.');
    if ($('s-wh-note')) $('s-wh-note').textContent = c.bad ? 'Type one number, like 2400. Until then the answer uses the list above.' : '';
    $('sz-apps').className = c.typed ? 'sz-mute' : '';
    if (keep !== 'apps') $('sz-apps').innerHTML = appList();
    $('sz-edit').textContent = S.edit ? 'Done' : 'Edit watts';
    $('sz-edit').setAttribute('aria-pressed', String(S.edit));
    var bar = $('sz-bar');
    if (bar) bar.innerHTML = !day ? '<b>Nothing added yet</b>' : '<b>' + pl(p) + '</b><span>' + (short.length ? 'Not enough ' + when(short) : 'Enough ' + every) + '</span>';
  }

  /* One tool_result a visit, and only once the person has changed something. */
  var counted = false;
  function used() {
    var day = Math.max.apply(null, ALL.map(current().use));
    if (counted || !day || !window.RV || !window.RV.track) return;
    counted = true;
    window.RV.track('tool_result', { tool: 'solar-sizing', page: location.pathname });
  }

  function act(btn) {
    var d = btn.getAttribute('data-act'), i = +btn.getAttribute('data-i'), a = S.apps[i];
    if (d === 'season') { S.season = i; pick(S.apps, i); }
    else if (d === 'add') { a.on = 1; if (!a.h) a.h = window.RVAppliances.setHours(a, S.season, a.step || 0.5); }
    else if (d === 'off') a.on = 0;
    else if (d === 'more' || d === 'less') {
      if (d === 'less' && !a.h) a.on = 0;
      a.h = window.RVAppliances.setHours(a, S.season, Math.min(24, Math.max(0, Math.round((a.h + a.step * (d === 'more' ? 1 : -1)) * 60) / 60)));
    } else if (d === 'pless' || d === 'pmore') {
      var c = current(), next = Math.max(1, c.p + (d === 'pmore' ? 1 : -1));
      S.extra = next === c.rec ? null : next;
    } else if (d === 'preset') S.extra = null;
    else if (d === 'edit') S.edit = !S.edit;
    else if (d === 'top') {
      $('sz-top').setAttribute('tabindex', '-1');
      $('sz-top').focus({ preventScroll: true });
      $('sz-top').scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
      return;
    } else if (d === 'days') { S.days = i; press('s-days', btn); }
    else if (d === 'chem') { S.chem = i; press('s-chem', btn); }
    var id = btn.id;
    draw();
    if (d !== 'edit') used();
    var el = id && ($(id) || (d === 'preset' ? $('sz-pm') : a && $('sz-t' + i)));
    if (el && el.focus) el.focus({ preventScroll: true });
  }
  function press(group, btn) {
    var all = $(group).querySelectorAll('button');
    for (var k = 0; k < all.length; k++) {
      all[k].classList.toggle('is-on', all[k] === btn);
      all[k].setAttribute('aria-pressed', String(all[k] === btn));
    }
  }

  var tool = $('sz');
  if (tool) {
    tool.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('button[data-act]');
      if (btn) act(btn);
    });
    tool.addEventListener('input', function (e) {
      var t = e.target, field = t.getAttribute && t.getAttribute('data-field');
      if (t.id === 's-wh' || t.id === 's-roof') { draw(); used(); }
      else if (field) {
        var a = S.apps[+t.getAttribute('data-i')];
        if (field === 'w') { a.w = A.read(t.value, 'w'); a.bad = isNaN(a.w); a.w = a.w || 0; a.w4 = [a.w, a.w, a.w, a.w]; }
        else if (field === 'n') a.n = t.value || a.name;
        else a.v12 = t.checked;
        draw('apps');          // leave the rows alone so focus and taps survive
        used();
        var row = t.closest('.sz-app'), small = row && row.querySelector('.sz-name small');
        if (small) small.textContent = subline(a);
        if (field === 'n') row.querySelector('.sz-name b').textContent = a.n;
      }
    });
  }

  /* The place box stays put and lists matches as you type. The data loads when it is first used. */
  var input = $('s-place'), list = $('s-list'), clear = $('s-clear');
  if (input && list) {
    var items = [], active = -1, loading = false, shown = '';
    var load = function () {
      if (window.RVSolarPlaces || loading) return;
      loading = true;
      var s = document.createElement('script');
      s.src = input.getAttribute('data-src');
      s.onload = function () { loading = false; if (input.value) open(); };
      s.onerror = function () { loading = false; s.remove(); $('s-place-now').textContent = 'The place list did not load. Check your connection and try again.'; };
      document.body.appendChild(s);
    };
    var close = function () {
      list.hidden = true; active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    };
    var open = function () {
      clear.hidden = !input.value;
      if (!window.RVSolarPlaces) { load(); return; }
      items = search(window.RVSolarPlaces, input.value, 8);
      active = -1;
      if (!input.value.trim()) { close(); return; }
      list.innerHTML = items.length ? items.map(function (it, i) {
        return '<div class="srch-opt" role="option" aria-selected="false" id="sz-opt-' + i + '" data-i="' + i + '"><span class="srch-t">' + esc(it.name) + '</span></div>';
      }).join('') : '<div class="srch-opt"><span class="srch-d">No match. Try a nearby town or a ZIP code.</span></div>';
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };
    var choose = function (i) {   // not "pick": that name fills in the season's hours
      var it = items[i];
      if (!it) return;
      S.place = it.name; shown = it.name;
      S.sun = window.RVSolarPlaces.sun[it.cell].map(function (n) { return n / 100; });
      S.extra = null;
      input.value = it.name;
      $('s-place-now').textContent = 'Showing the answer for ' + it.name + '.';
      close(); input.blur(); draw(); used();
    };
    input.addEventListener('focus', function () { load(); input.select(); });
    input.addEventListener('input', open);
    /* Leaving the box never shows one town while figuring another. */
    input.addEventListener('blur', function () {
      setTimeout(function () {
        if (document.activeElement === input) return;
        close();
        if (!input.value.trim() || !window.RVSolarPlaces || input.value === shown) return;
        var hit = search(window.RVSolarPlaces, input.value, 8);
        var same = hit.filter(function (h) { return norm(h.name) === norm(input.value) || h.name === 'ZIP ' + input.value.trim(); })[0];
        if (same) { items = [same]; choose(0); }
        else input.value = shown;
        clear.hidden = !input.value;
      }, 150);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden) choose(active > -1 ? active : 0); return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !list.hidden && items.length) {
        e.preventDefault();
        if (list.children[active]) { list.children[active].classList.remove('on'); list.children[active].setAttribute('aria-selected', 'false'); }
        active = (active + (e.key === 'ArrowDown' ? 1 : active < 0 ? 0 : -1) + items.length) % items.length;
        list.children[active].classList.add('on');
        list.children[active].setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', list.children[active].id);
      }
    });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    list.addEventListener('click', function (e) {
      var o = e.target.closest('.srch-opt[data-i]');
      if (o) choose(+o.getAttribute('data-i'));
    });
    clear.addEventListener('click', function () { input.value = ''; clear.hidden = true; close(); input.focus(); });
  }

  draw();

  /* The bottom answer bar is shown, hidden and stopped above the footer by app.js, so all
     eight calculator pages behave the same and it never covers the footer or Back to top. */
})();
