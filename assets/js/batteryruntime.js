/* OriginRV . RV battery runtime (rebuilt 2026-12-23). Look and row controls follow solarsizing.js.
   Bank: amp-hours of one battery x strings side by side x bank volts (lead-acid 12.0, lithium 12.8).
   Usable: 50% of lead-acid, 80% of lithium (Battle Born, Renogy). Runtime: usable Wh / Wh used in a day.
   Outlet items: watt-hours / 0.88 for the inverter (inside Victron's 87 to 92 percent peak band).
   Appliance watts: Ask The RV Engineer (12 V) and Cummins (120 V); newer items are cited on the page. The fridge average is our estimate.
   The /tools/ front page repeats this bank arithmetic in app.js: change them together. */
(function () {
  'use strict';
  var A = window.RVAppliances;
  var INVERTER = A.INVERTER;
  var TYPES = { lead: { usable: 0.5, volts: 12 }, lithium: { usable: 0.8, volts: 12.8 } };
  var START = ['fridge12', 'lights', 'furnace', 'vent', 'pump', 'phones'];
  /* per = batteries in one string, step = how the count moves, ah = where the Ah box starts */
  var HOOKS = {
    one: { per: 1, step: 0, n: 1, ah: 100, label: '12 V' },
    side: { per: 1, step: 1, n: 2, ah: 100, label: '12 V' },
    chain: { per: 2, step: 2, n: 2, ah: 225, label: '6 V' }
  };
  /* The shared list, plus the two rows the reader fills in. */
  function appsFor(season) {
    var list = A.list(START);
    list.push({ cat: 'Yours', n: 'Inverter left switched on', w4: [0, 0, 0, 0], h4: [24, 24, 24, 24], step: 0.5, inv: 0, type: 1, note: 'Type the idle watts from its spec sheet' },
      { cat: 'Yours', n: 'Your own appliance', w4: [0, 0, 0, 0], h4: [1, 1, 1, 1], step: 0.5, inv: 1, type: 1, own: 1, note: '' });
    list.forEach(function (a) { a.name = a.n; a.big = a.inv && a.w4[0] >= 900 ? 1 : 0; });
    pick(list, season);
    return list;
  }
  /* Show one season: each row's watts and hours become that season's. */
  function pick(list, s) { list.forEach(function (a) { a.w = a.w4[s]; a.h = a.h4[s]; }); }

  /* ---------- pure arithmetic, tested by scripts/test-battery-runtime.js ---------- */
  function bank(type, hook, n, ah) {
    var t = TYPES[type], strings = n / HOOKS[hook].per, wh = ah * strings * t.volts;
    return { strings: strings, ah: ah * strings, volts: t.volts, wh: wh, usable: wh * t.usable };
  }
  function draw12(a) { return a.w / (a.inv ? INVERTER : 1); }        // watts taken from the battery
  function appWh(a) { return draw12(a) * a.h; }
  function dayWh(apps) { return apps.reduce(function (t, a) { return t + (a.on ? appWh(a) : 0); }, 0); }
  /* Amps with everything listed running, short heavy loads left out. */
  function steadyAmps(apps, volts) {
    return apps.reduce(function (t, a) { return t + (a.on && !a.big ? draw12(a) : 0); }, 0) / volts;
  }
  function tooFast(type, b, amps) { return type !== 'lithium' && amps > b.ah / 10; }
  function trim(n) { return n.toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  /* Days, or hours and minutes under a day. All of them round down, so 1.96 days never reads as 2. */
  function lasts(days) {
    if (days >= 1) { var d = trim(days < 10 ? Math.floor(days * 10 + 1e-9) / 10 : Math.floor(days + 1e-9)); return [d, d === '1' ? 'day' : 'days']; }
    var h = days * 24;
    if (h < 1) { var m = Math.floor(h * 60); return m < 1 ? ['Under 1', 'minute'] : [String(m), m === 1 ? 'minute' : 'minutes']; }
    var s = trim(h < 10 ? Math.floor(h * 10) / 10 : Math.floor(h));
    return [s, s === '1' ? 'hour' : 'hours'];
  }
  function hrs(h) {
    var t = Math.round(h * 60);
    if (t < 60) return t + ' min';
    return t % 60 ? Math.floor(t / 60) + ' hr ' + t % 60 + ' min' : t / 60 + (t === 60 ? ' hour' : ' hours');
  }
  /* The bank as drawn: red joins every string's positive, black every string's negative, and the two
     leads leave from opposite ends. Inside a chain one cable joins negative to positive. */
  function diagram(hook, n) {
    var H = HOOKS[hook], cols = n <= 4 ? n : H.per === 2 ? 4 : Math.ceil(n / 2), rows = Math.ceil(n / cols);
    var W = 22 + cols * 66, black = '', red = '', cases = '', i;
    function line(cls, d) { return '<path class="' + cls + '" d="' + d + '"/>'; }
    for (var r = 0; r < rows; r++) {
      var y = 14 + r * 90, count = Math.min(cols, n - r * cols), lastRed = 0, firstBlack = 0;
      for (i = 0; i < count; i++) {
        var x = 16 + i * 66, p = x + 11, m = x + 45, first = i % H.per === 0, last = i % H.per === H.per - 1;
        if (first) { red += line('bt-gap', 'M' + p + ' ' + (y + 30) + 'V' + (y + 5)) + line('bt-pos', 'M' + p + ' ' + (y + 30) + 'V' + y); lastRed = p; }
        if (last) { black += line('bt-neg', 'M' + m + ' ' + (y + 30) + 'V' + (y + 10)); firstBlack = firstBlack || m; }
        else black += line('bt-neg', 'M' + m + ' ' + (y + 30) + 'V' + (y + 20) + 'H' + (p + 66) + 'V' + (y + 30));
        cases += '<rect class="bt-case" x="' + x + '" y="' + (y + 36) + '" width="56" height="36" rx="4"/>' +
          line('bt-pos bt-post', 'M' + p + ' ' + (y + 36) + 'v-5') + line('bt-neg bt-post', 'M' + m + ' ' + (y + 36) + 'v-5') +
          '<text x="' + (x + 28) + '" y="' + (y + 59) + '">' + H.label + '</text>';
      }
      red += line('bt-pos', 'M6 ' + y + 'H' + lastRed);
      black += line('bt-neg', 'M' + firstBlack + ' ' + (y + 10) + 'H' + (W - 6));
    }
    var end = 14 + (rows - 1) * 90;
    black += line('bt-neg', 'M' + (W - 6) + ' 14V' + (end + 10));
    red += line('bt-pos', 'M6 14V' + end);
    return '<svg viewBox="0 0 ' + W + ' ' + (end + 78) + '" style="width:' + Math.round(W * 1.2) + 'px" role="img" aria-label="' + bankWords(hook, n) + '">' +
      black + red + cases + '<text class="bt-plus" x="6" y="10">+</text><text x="' + (W - 6) + '" y="10">&minus;</text></svg>';
  }
  function bankWords(hook, n) {
    if (hook === 'one') return 'One 12 V battery';
    if (hook === 'side') return n + ' batteries side by side';
    return n === 2 ? 'One chain of two 6 V batteries' : n / 2 + ' chains of two 6 V batteries, side by side';
  }

  window.RVBatteryRuntime = { appsFor: appsFor, pick: pick, HOOKS: HOOKS, bank: bank, appWh: appWh, dayWh: dayWh,
    steadyAmps: steadyAmps, tooFast: tooFast, lasts: lasts, hrs: hrs, diagram: diagram, bankWords: bankWords };

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  if (!$('bt-answer')) return;
  function f(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function number(v) { var m = /^(\d+(?:\.\d+)?|\.\d+)(?![ok])[a-z.]*$/i.exec(String(v).replace(/[,\s]/g, '')), n = m ? Number(m[1]) : 0; /* one whole number, never the first digits of a typo */ return n > 0 && isFinite(n) ? n : 0; }

  /* The Ah box. A label also prints watt-hours, and 1280Wh read as 1,280 Ah said five days for a ten hour battery. */
  function isWh(v) { return /w/i.test(String(v)); }
  function readAh(v) { return isWh(v) ? 0 : number(v); }

  var now = A.today();
  var S = { type: 'lead', hook: 'one', n: { one: 1, side: 2, chain: 2 }, ah: 100, own: false, edit: false,
    season: now, apps: appsFor(now) };

  function stepper(i, a) {
    var label = esc(a.n);
    if (!a.step) return '<div class="sz-step"><output>All day</output><button type="button" id="bt-p' + i + '" data-act="off" data-i="' + i + '" aria-label="Remove ' + label + '">&times;</button></div>';
    return '<div class="sz-step"><button type="button" id="bt-m' + i + '" data-act="less" data-i="' + i + '" aria-label="' + (a.h ? 'Less time for ' : 'Remove ') + label + '">' + (a.h ? '&minus;' : '&times;') + '</button>' +
      '<output>' + (a.h ? hrs(a.h) : 'Off') + '</output>' +
      '<button type="button" id="bt-p' + i + '" data-act="more" data-i="' + i + '" aria-label="More time for ' + label + '">+</button></div>';
  }
  function subline(a) {
    var sub = a.bad ? 'Type one number in watts, like 150. Not counted yet' : a.w ? trim(a.w) + ' W' + (a.inv ? ' on an outlet' : '') + ', ' + f(appWh(a)) + ' Wh a day' : a.own ? 'Type its watts' : '';
    return sub + (a.note ? (sub ? '. ' : '') + a.note : '');
  }
  function appRow(a, i) {
    var fields = '';
    if (a.type || S.edit) {
      fields = '<div class="sz-fields">' +
        (a.own ? '<input type="text" id="bt-n' + i + '" data-field="n" data-i="' + i + '" placeholder="Name" aria-label="Name of your appliance" value="' + (a.n === a.name ? '' : esc(a.n)) + '">' : '') +
        '<label><input type="text" inputmode="decimal" id="bt-w' + i + '" data-field="w" data-i="' + i + '" value="' + (a.w || '') + '" placeholder="Watts" aria-label="Watts for ' + esc(a.n) + '"> W</label>' +
        (a.own ? '<div class="seg" role="group" aria-label="Where it plugs in">' + [['Outlet', 1], ['12 V', 0]].map(function (o) {
          var on = !!a.inv === !!o[1];
          return '<button type="button" class="seg-opt' + (on ? ' is-on' : '') + '" id="bt-v' + o[1] + '" data-act="plug" data-i="' + i + '" data-v="' + o[1] + '" aria-pressed="' + on + '">' + o[0] + '</button>';
        }).join('') + '</div>' : '') + '</div>';
    }
    return '<div class="sz-app"><div class="sz-name"><b>' + esc(a.n) + '</b><small>' + esc(subline(a)) + '</small></div>' + stepper(i, a) + fields + '</div>';
  }
  function appList() {
    var on = '', off = {}, order = [];
    S.apps.forEach(function (a, i) {
      if (a.on) { on += appRow(a, i); return; }
      if (!off[a.cat]) { off[a.cat] = ''; order.push(a.cat); }
      off[a.cat] += '<button type="button" class="sz-chip" id="bt-p' + i + '" data-act="add" data-i="' + i + '" aria-label="Add ' + esc(a.n) + '"><span aria-hidden="true">+</span> ' + esc(a.n) + '</button>';
    });
    return on + order.map(function (c) { return '<h3 class="sz-lab">Add: ' + c.toLowerCase() + '</h3><div class="sz-chips">' + off[c] + '</div>'; }).join('');
  }

  /* The battery in the answer: day blocks fill the part you can use, the rest stays in. */
  function picture(b, day, days, time) {
    var use = TYPES[S.type].usable * 100, blocks = '', fits = Math.floor(days + 1e-9);
    if (day && b.wh) {
      if (days < 1) blocks = '<i class="low" style="width:100%">' + time + '</i>';
      else if (days > 12) blocks = '<i style="width:100%">' + time + '</i>';
      else {
        for (var k = 1; k <= fits; k++) blocks += '<i style="width:' + (100 / days).toFixed(2) + '%">' + (days < 3 ? 'Day ' : '') + (days < 7 ? k : '') + '</i>';
        if (days - fits > 0.02) blocks += '<i class="part" style="width:' + ((days - fits) / days * 100).toFixed(2) + '%"></i>';
      }
    }
    return '<div class="bt-shell" role="img" aria-label="You can use ' + use + '% of the bank' + (day && b.wh ? ', which lasts ' + time : '') + '. The other ' + (100 - use) + '% stays in."><div class="bt-fill" style="width:' + use + '%">' + blocks + '</div><div class="bt-keep">Leave ' + (100 - use) + '%' + (use < 60 ? ' in' : '') + '</div></div>';
  }

  function draw(keep) {
    var H = HOOKS[S.hook], n = S.n[S.hook], b = bank(S.type, S.hook, n, S.ah), lead = S.type !== 'lithium';
    var day = dayWh(S.apps), ready = day > 0 && S.ah > 0, days = ready ? b.usable / day : 0, t = ready ? lasts(days) : null;
    var time = t ? t.join(' ') : '', ask = S.wh ? 'That is watt-hours. Type the Ah number.' : !S.ah ? 'Type the Ah printed on your battery and your answer shows here.' : 'Add something you run and your answer shows here.';

    $('bt-answer').innerHTML = '<div class="sz-num"><p>Your battery lasts about</p>' + (t ? '<b>' + t[0] + '</b> <span>' + t[1] + '</span>' : '<b>0</b> <span>days</span>') + '</div>';
    $('bt-say').innerHTML = !ready ? '<b class="low">' + ask + '</b>' :
      '<span class="sr-status">' + time + '. </span>You use <strong>' + f(day) + ' Wh</strong> a day. This bank gives you <strong>' + f(b.usable) + ' Wh</strong>.';
    $('bt-pic').innerHTML = picture(b, day, days, time);

    var amps = steadyAmps(S.apps, b.volts), warn = $('bt-warn');
    warn.innerHTML = (S.ah > 600 ? '<p class="bt-note warn">' + trim(S.ah) + ' Ah is a lot for one battery. If the label says Wh, that is watt-hours: type the Ah number instead.</p>' : '') + (ready && tooFast(S.type, b, amps) ? '<p class="bt-note warn">Leaving out short heavy loads like a kettle or microwave, everything on at once pulls about ' + f(amps) + ' amps. At that rate a lead-acid bank this size delivers less than its label says, so expect a shorter time.</p>' : '') +
      (S.apps.some(function (a) { return a.on && (a.big || (a.inv && a.w >= 1000)); }) ? '<p class="bt-note">This figures energy only. It does not check that your inverter or battery can run a big load like a kettle or microwave.</p>' : '');

    ['lead', 'lithium'].forEach(function (k) { $('bt-t-' + k).setAttribute('aria-pressed', String(k === S.type)); });
    ['one', 'side', 'chain'].forEach(function (k) { $('bt-h-' + k).setAttribute('aria-pressed', String(k === S.hook)); });
    $('bt-use').textContent = lead ? 'You can use about 50% of a lead-acid battery. Going lower wears it out faster.' : 'You can use about 80% of a lithium battery.';

    $('bt-season').innerHTML = A.picker(S.season);
    $('bt-count').hidden = !H.step;
    $('bt-n').textContent = n;
    $('bt-fewer').disabled = n <= 2;
    $('bt-more').disabled = n >= 8;
    if (keep !== 'ah') $('b-ah').value = S.ah || '';
    $('bt-draw').innerHTML = diagram(S.hook, n);
    $('bt-bank').innerHTML = '<b>' + bankWords(S.hook, n) + '</b>' + (S.ah ? '<strong>' + trim(b.ah) + ' Ah at ' + b.volts + ' volts</strong><span>' +
      (b.strings > 1 ? b.strings + (H.per === 2 ? ' chains' : ' batteries') + ' x ' + trim(S.ah) + ' Ah. ' : '') +
      'That holds ' + f(b.wh) + ' watt-hours (Wh), and you can use about ' + f(b.usable) + '.</span>' : '');

    $('bt-tot').innerHTML = day ? A.SEASONS[S.season] + ' adds up to <b>' + f(day) + ' watt-hours (Wh)</b> a day.' : 'Nothing added yet.';
    if (keep !== 'apps') $('bt-apps').innerHTML = appList();
    $('bt-edit').textContent = S.edit ? 'Done' : 'Edit watts';
    $('bt-edit').setAttribute('aria-pressed', String(S.edit));
    $('bt-bar').innerHTML = t ? '<span>Your battery lasts about</span><b>' + time + '</b>' : '<b>' + (S.ah ? 'Nothing added yet' : 'Type the battery Ah') + '</b>';
  }

  /* One tool_result a visit, and only once the person has changed something. */
  var counted = false;
  function used() {
    if (counted || !(S.ah > 0 && dayWh(S.apps) > 0) || !window.RV || !window.RV.track) return;
    counted = true;
    window.RV.track('tool_result', { tool: 'battery-runtime', page: location.pathname });
  }

  function act(btn) {
    var d = btn.getAttribute('data-act'), i = +btn.getAttribute('data-i'), v = btn.getAttribute('data-v'), a = S.apps[i];
    if (d === 'type') S.type = v;
    else if (d === 'hook') { S.hook = v; if (!S.own) { S.ah = HOOKS[v].ah; S.wh = false; } }
    else if (d === 'count') S.n[S.hook] = Math.min(8, Math.max(2, S.n[S.hook] + HOOKS[S.hook].step * v));
    else if (d === 'ah') { S.wh = false; S.ah = Math.max(5, S.ah + 5 * v); S.own = true; }
    else if (d === 'season') { S.season = i; pick(S.apps, i); }
    else if (d === 'add') { a.on = 1; if (!a.h) a.h = window.RVAppliances.setHours(a, S.season, a.step); }
    else if (d === 'off') a.on = 0;
    else if (d === 'plug') a.inv = +v;
    else if (d === 'more' || d === 'less') {
      if (d === 'less' && !a.h) a.on = 0;
      a.h = window.RVAppliances.setHours(a, S.season, Math.min(24, Math.max(0, Math.round((a.h + a.step * (d === 'more' ? 1 : -1)) * 60) / 60)));
    } else if (d === 'edit') S.edit = !S.edit;
    else if (d === 'top') {
      $('bt-top').setAttribute('tabindex', '-1');
      $('bt-top').focus({ preventScroll: true });
      $('bt-top').scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    var id = btn.id;
    draw();
    if (d !== 'edit') used();
    var el = id && ($(id) || $('bt-p' + i));
    if (el && el.disabled) el = $(id === 'bt-more' ? 'bt-fewer' : 'bt-more');
    if (el && el.focus) el.focus({ preventScroll: true });
  }

  /* A battery saved under My RV on the tools page is the whole 12 V bank. */
  try {
    var mine = JSON.parse(window.localStorage.getItem('orv-my-rv'));
    if (mine && readAh(mine.ah)) {
      S.ah = readAh(mine.ah); S.own = true; S.hook = 'one';
      S.type = mine.chem === 'lead' ? 'lead' : 'lithium';
    }
  } catch (e) { /* storage blocked: keep the defaults */ }

  var tool = $('bt');
  tool.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('button[data-act]');
    if (btn) act(btn);
  });
  tool.addEventListener('input', function (e) {
    var t = e.target, field = t.getAttribute('data-field');
    if (t.id === 'b-ah') { S.wh = isWh(t.value); S.ah = readAh(t.value); S.own = S.ah > 0; draw('ah'); used(); }
    else if (field) {
      var i = +t.getAttribute('data-i'), a = S.apps[i], row = t.closest('.sz-app');
      if (field === 'w') { a.w = A.read(t.value, 'w'); a.bad = isNaN(a.w); a.w = a.w || 0; a.w4 = [a.w, a.w, a.w, a.w]; a.big = a.inv && a.w >= 900 ? 1 : 0; }
      else a.n = t.value.trim() || a.name;
      draw('apps');            // leave the rows alone so focus and taps survive
      used();
      row.querySelector('.sz-name small').textContent = subline(a);
      row.querySelector('.sz-name b').textContent = a.n;
    }
  });

  draw();

  /* The bottom answer bar is handled with the other calculators in app.js. */
})();
