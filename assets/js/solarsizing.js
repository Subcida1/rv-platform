/* OriginRV . RV solar sizing, by season (rebuilt 2026-12-23).
   Panels: watt-hours used in the worst month camped, divided by that month's sun, divided by the
   0.77 system loss (NREL PVWatts default), plus 25 percent (Battle Born: add 20 to 30), in whole
   200 W panels. Sun is NASA POWER 2001-2025 on a flat surface (solarplaces.js).
   Battery: daily Wh x days without sun / usable share / volts (lithium 80% at 12.8, lead-acid 50% at 12.0).
   Controller: array watts / 12 V, rounded up to a shelf size. 120 V items add 15 percent inverter loss.
   Appliance watts: Ask The RV Engineer (12 V) and Cummins (120 V), cited on the page. */
(function () {
  'use strict';
  var DERATE = 0.77, MARGIN = 0.25, LOSS = 0.15, PANEL = 200, SQFT = 12, DCDC_WH_PER_H = 384;
  var BANK = [{ label: 'Lithium', usable: 0.8, volts: 12.8 }, { label: 'Lead-acid', usable: 0.5, volts: 12.0 }];
  var LADDER = [10, 20, 30, 40, 50, 60, 80, 100];
  var MONTHS = 'January February March April May June July August September October November December'.split(' ');
  var COLD = [0, 1, 2, 3, 9, 10, 11], HOT = [4, 5, 6, 7, 8], ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

  /* n name, w watts, h hours, on, step in hours (0 = runs all day), m months it runs, note, inv = 120 V */
  var APPS = [
    { n: '12 V compressor fridge', w: 24, h: 24, on: 1, note: 'watts are an all-day average, not the label number' },
    { n: 'LED lights', w: 30, h: 4, on: 1, step: 0.5 },
    { n: 'Furnace fan', w: 50, h: 8, on: 1, step: 0.5, m: COLD, note: 'October to April' },
    { n: 'Vent fan', w: 30, h: 8, on: 1, step: 0.5, m: HOT, note: 'May to September' },
    { n: 'Water pump', w: 80, h: 0.25, on: 1, step: 1 / 12 },
    { n: 'Phones and USB', w: 25, h: 3, on: 1, step: 0.5 },
    { n: 'Laptop', w: 65, h: 3, on: 1, step: 0.5, inv: 1 },
    { n: 'Television', w: 100, h: 2, on: 0, step: 0.5, inv: 1 },
    { n: 'Coffee maker', w: 1200, h: 1 / 6, on: 0, step: 1 / 6, inv: 1 },
    { n: 'Microwave', w: 1200, h: 1 / 6, on: 0, step: 1 / 12, inv: 1 },
    { n: 'Propane fridge controls', w: 18, h: 24, on: 0 },
    { n: 'Inverter left switched on', w: 0, h: 24, on: 0, type: 1, note: 'Type the idle watts from its spec sheet' },
    { n: 'Your own appliance', w: 0, h: 1, on: 0, step: 0.5, inv: 1, type: 1, own: 1 }
  ];

  /* season, months, icon */
  var SEASONS = [
    ['Winter', [11, 0, 1], 'M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5'],
    ['Spring', [2, 3, 4], 'M12 6c-3-6 6-6 0 0M14 8c6-3 6 6 0 0M12 10c3 6-6 6 0 0M10 8c-6 3-6-6 0 0M12 13v9M12 19c3 0 5-1 5-3M14 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z'],
    ['Summer', [5, 6, 7], 'M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z'],
    ['Fall', [8, 9, 10], 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM3 21l10-10']
  ];

  /* ---------- pure arithmetic, tested by scripts/test-solar-sizing.js ---------- */
  function appWh(a) { return a.w * a.h * (a.inv && !a.v12 ? 1 + LOSS : 1); }
  function dayUse(apps, m) {
    return apps.reduce(function (t, a) { return t + (a.on && (!a.m || a.m.indexOf(m) > -1) ? appWh(a) : 0); }, 0);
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

  window.RVSolarSizing = { APPS: APPS, appWh: appWh, dayUse: dayUse, panelsFor: panelsFor, made: made,
    bankAh: bankAh, controller: controller, search: search, norm: norm, hrs: hrs };

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  if (!$('s-result')) return;
  function f(n) { return Math.round(n).toLocaleString('en-US'); }
  function pl(n) { return n + (n === 1 ? ' panel' : ' panels'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function number(v) { var n = parseFloat(String(v).replace(/,/g, '')); return n > 0 ? n : 0; }

  var S = {
    place: 'Moab, UT', sun: [2.67, 3.56, 5.15, 6.5, 7.5, 8.3, 7.53, 6.68, 5.75, 4.34, 3.08, 2.32],
    months: [5, 6, 7], extra: null, days: 2, chem: 0, edit: false,
    apps: APPS.map(function (a) { return Object.assign({}, a); })
  };

  function stepper(i, a) {
    var label = esc(a.n);
    if (!a.step) return '<div class="sz-step"><button type="button" id="sz-t' + i + '" data-act="off" data-i="' + i + '" aria-label="Remove ' + label + '">&minus;</button><output>All day</output><span class="sz-gap"></span></div>';
    return '<div class="sz-step"><button type="button" id="sz-m' + i + '" data-act="less" data-i="' + i + '" aria-label="Less time for ' + label + '">&minus;</button>' +
      '<output>' + hrs(a.h) + '</output>' +
      '<button type="button" id="sz-t' + i + '" data-act="more" data-i="' + i + '" aria-label="More time for ' + label + '">+</button></div>';
  }
  function subline(a) {
    var sub = a.on && a.w ? f(appWh(a)) + ' Wh a day' : a.w ? a.w + ' W' : '';
    if (a.note) sub += (sub ? ', ' : '') + a.note;
    return sub;
  }
  function appRow(a, i) {
    var sub = esc(subline(a));
    var fields = '';
    if (a.on && (a.type || S.edit)) {
      fields = '<div class="sz-fields">' +
        (a.own ? '<input type="text" id="sz-n' + i + '" data-field="n" data-i="' + i + '" placeholder="Name" aria-label="Name of your appliance" value="' + (a.n === APPS[i].n ? '' : esc(a.n)) + '">' : '') +
        '<label><input type="text" inputmode="decimal" id="sz-w' + i + '" data-field="w" data-i="' + i + '" value="' + (a.w || '') + '" placeholder="watts" aria-label="Watts for ' + esc(a.n) + '"> W</label>' +
        (a.own ? '<label class="sz-check"><input type="checkbox" id="sz-v' + i + '" data-field="v12" data-i="' + i + '"' + (a.v12 ? ' checked' : '') + '> Runs on 12 V</label>' : '') +
        '</div>';
    }
    return '<div class="sz-app' + (a.on ? '' : ' off') + '"><div class="sz-name"><b>' + esc(a.n) + '</b><small>' + sub + '</small></div>' +
      (a.on ? stepper(i, a) : '<div class="sz-step"><button type="button" class="sz-add" id="sz-t' + i + '" data-act="add" data-i="' + i + '" aria-label="Add ' + esc(a.n) + '">Add</button></div>') +
      fields + '</div>';
  }

  function draw(keep) {
    var typed = number(($('s-wh') || {}).value);
    var use = function (m) { return typed || dayUse(S.apps, m); };
    var ms = S.months, rec = panelsFor(ms, use, S.sun), p = S.extra === null ? rec : S.extra;
    var top = Math.max.apply(null, ALL.map(function (m) { return Math.max(made(p, S.sun[m]), use(m)); })) * 1.04 || 1;
    var short = ms.filter(function (m) { return made(p, S.sun[m]) < use(m); });
    var worst = ms.reduce(function (a, b) { return made(p, S.sun[b]) - use(b) < made(p, S.sun[a]) - use(a) ? b : a; });
    var day = Math.max.apply(null, ms.map(use)), ah = bankAh(day, S.days, S.chem);

    var head, why;
    var dark = ms.filter(function (m) { return S.sun[m] < 0.5; }).map(function (m) { return MONTHS[m]; });
    var yearDark = ALL.filter(function (m) { return S.sun[m] < 0.5; }).length;
    if (!day) { head = 'Add what you run'; why = 'Tap Add below, or type your daily watt-hours.'; }
    else if (short.length) {
      head = pl(p) + (p === 1 ? ' is' : ' are') + ' not enough in ' + (short.length === 1 ? MONTHS[short[0]] : short.length + ' of your ' + ms.length + ' months');
      var gap = use(worst) - made(p, S.sun[worst]);
      var mins = Math.ceil(gap / DCDC_WH_PER_H * 12) * 5;
      why = 'In ' + MONTHS[worst] + ' ' + (p === 1 ? 'it makes' : 'they make') + ' only ' + Math.round(made(p, S.sun[worst]) / use(worst) * 100) + '% of what you use. ' +
        (mins > 240 ? 'Driving will not make up a gap that big.' : 'Driving about ' + mins + ' minutes a day can make up the rest, with a DC-DC charger putting out its full 30 amps.');
      if (S.sun[worst] < 0.5) why = 'There is almost no sun here in ' + MONTHS[worst] + '. Plan on another way to charge.';
    } else { head = 'You need ' + pl(p); why = 'That makes more power than you use in every month you picked, even ' + MONTHS[worst] + '.'; }
    if (dark.length && !(S.sun[worst] < 0.5 && short.length)) why += ' There is almost no sun in ' + dark.join(', ') + ', so the panel count does not cover ' + (dark.length === 1 ? 'that month.' : 'those months.');
    $('sz-say').textContent = head;
    $('sz-why').textContent = why;

    $('sz-seas').innerHTML = SEASONS.map(function (s, k) {
      var n = s[1].filter(function (m) { return ms.indexOf(m) > -1; }).length;
      return '<div class="sz-sea sz-s' + k + '"><button type="button" class="sz-sname" id="sz-s' + k + '" data-act="season" data-i="' + k + '" aria-pressed="' + (n === 3) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + s[2] + '"/></svg>' + s[0] + '<small>' + (n === 3 ? 'Camping' : n ? n + ' of 3' : 'Tap to add') + '</small></button>' +
        '<div class="sz-bars">' + s[1].map(function (m) {
          var on = ms.indexOf(m) > -1, low = made(p, S.sun[m]) < use(m);
          return '<button type="button" id="sz-mo' + m + '" data-act="month" data-i="' + m + '" class="' + (on ? 'on' : '') + (low ? ' low' : '') + '" aria-pressed="' + on + '" aria-label="' +
            MONTHS[m] + ': makes ' + f(made(p, S.sun[m])) + ' watt-hours a day, you use ' + f(use(m)) + '">' +
            '<span class="sz-col"><i style="height:' + (made(p, S.sun[m]) / top * 100).toFixed(1) + '%"></i><u style="bottom:' + (use(m) / top * 100).toFixed(1) + '%"></u></span><b>' + MONTHS[m].slice(0, 3) + '</b></button>';
        }).join('') + '</div></div>';
    }).join('');

    var roof = number(($('s-roof') || {}).value), need = p * SQFT, roofLine = '';
    if (roof) {
      var fits = Math.floor(roof / SQFT);
      roofLine = '<p class="sz-note' + (need > roof ? ' warn' : '') + '">' + (need <= roof ? 'It should fit by area. Measure around vents, the AC and skylights.' :
        'Your roof has room for ' + pl(fits) + ', not ' + p + '. A DC-DC charger, a portable panel or using less can cover the rest.') + '</p>';
    }
    $('s-result').innerHTML = !day ? '<p class="sz-note">Add something you run to see what to buy.</p>' :
      '<div class="sz-row"><div><b>Solar panels, 200 W each</b><small>' + f(p * PANEL) + ' W, about ' + need + ' sq ft of roof. ' + (p === rec ? (dark.length ? 'Sized for the months with usable sun.' : 'Recommended for your months.') : 'We suggest ' + rec + '.') + '</small></div>' +
      '<div class="sz-step"><button type="button" id="sz-pm" data-act="pless" aria-label="One panel fewer">&minus;</button><output>' + pl(p) + '</output><button type="button" id="sz-pp" data-act="pmore" aria-label="One panel more">+</button></div></div>' +
      '<div class="sz-row"><div><b>Battery bank</b><small>' + BANK[S.chem].label + ', ' + S.days + (S.days === 1 ? ' day' : ' days') + ' with no sun</small></div><strong>' + f(ah) + ' Ah</strong></div>' +
      '<div class="sz-row"><div><b>Charge controller</b><small>MPPT, 12 V system. Check the panels\' cold-weather open-circuit voltage stays under its limit.</small></div><strong>' + controller(p) + '</strong></div>' +
      roofLine +
      '<div class="sz-vs"><div><span>Summer only</span><b>' + pl(panelsFor(SEASONS[2][1], use, S.sun)) + '</b></div><div><span>All year' + (yearDark ? ', except near-dark months' : '') + '</span><b>' + pl(panelsFor(ALL, use, S.sun)) + '</b></div></div>';

    $('sz-tot').textContent = typed ? 'Using your own figure of ' + f(typed) + ' Wh a day.' : 'Up to ' + f(day) + ' Wh a day in the months you camp.';
    if (keep !== 'apps') $('sz-apps').innerHTML = S.apps.map(appRow).join('');
    var bar = $('sz-bar-l');
    if (bar) {
      bar.textContent = !day ? 'Nothing added yet' : short.length ? 'Not enough in ' + short.length + (short.length === 1 ? ' month' : ' months') : 'Enough power';
      $('sz-bar-r').textContent = day ? pl(p) + ' + ' + f(ah) + ' Ah battery' : '';
    }
  }

  function act(btn) {
    var d = btn.getAttribute('data-act'), i = +btn.getAttribute('data-i'), a = S.apps[i];
    if (d === 'season') {
      var q = SEASONS[i][1], all = q.every(function (m) { return S.months.indexOf(m) > -1; });
      var next = S.months.filter(function (m) { return q.indexOf(m) === -1; }).concat(all ? [] : q);
      if (next.length) S.months = next;
    } else if (d === 'month') {
      if (S.months.indexOf(i) === -1) S.months = S.months.concat(i);
      else if (S.months.length > 1) S.months = S.months.filter(function (m) { return m !== i; });
    } else if (d === 'add') { a.on = 1; a.h = a.h || a.step; }
    else if (d === 'off') a.on = 0;
    else if (d === 'more' || d === 'less') {
      a.h = Math.min(24, Math.max(0, Math.round((a.h + a.step * (d === 'more' ? 1 : -1)) * 60) / 60));
      if (!a.h) a.on = 0;
    } else if (d === 'pless' || d === 'pmore') {
      var typed = number($('s-wh').value);
      var now = S.extra !== null ? S.extra : panelsFor(S.months, function (m) { return typed || dayUse(S.apps, m); }, S.sun);
      var next_ = Math.max(1, now + (d === 'pmore' ? 1 : -1));
      var best = panelsFor(S.months, function (m) { return typed || dayUse(S.apps, m); }, S.sun);
      S.extra = next_ === best ? null : next_;
    } else if (d === 'days') { S.days = i; press('s-days', btn); }
    else if (d === 'chem') { S.chem = i; press('s-chem', btn); }
    var id = btn.id;
    draw();
    var el = id && ($(id) || (a && $('sz-t' + i)));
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
      if (t.id === 's-wh' || t.id === 's-roof') draw();
      else if (field) {
        var a = S.apps[+t.getAttribute('data-i')];
        if (field === 'w') a.w = number(t.value);
        else if (field === 'n') a.n = t.value || APPS[+t.getAttribute('data-i')].n;
        else a.v12 = t.checked;
        draw('apps');          // leave the rows alone so focus and taps survive
        var row = t.closest('.sz-app'), small = row && row.querySelector('.sz-name small');
        if (small) small.textContent = subline(a);
        if (field === 'n') row.querySelector('.sz-name b').textContent = a.n;
      } else if (t.id === 's-editw') { S.edit = t.checked; draw(); }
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
    var pick = function (i) {
      var it = items[i];
      if (!it) return;
      S.place = it.name; shown = it.name;
      S.sun = window.RVSolarPlaces.sun[it.cell].map(function (n) { return n / 100; });
      S.extra = null;
      input.value = it.name;
      $('s-place-now').textContent = 'Using the sun at ' + it.name + '.';
      close(); input.blur(); draw();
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
        if (same) { items = [same]; pick(0); }
        else input.value = shown;
        clear.hidden = !input.value;
      }, 150);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden) pick(active > -1 ? active : 0); return; }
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
      if (o) pick(+o.getAttribute('data-i'));
    });
    clear.addEventListener('click', function () { input.value = ''; clear.hidden = true; close(); input.focus(); });
  }

  draw();

  /* The bar repeats the answer only while the answer itself is off screen. */
  var barBox = $('sz-bar');
  if (barBox && window.IntersectionObserver) {
    new window.IntersectionObserver(function (es) { barBox.hidden = es[0].isIntersecting; }).observe($('s-result'));
  }
})();
