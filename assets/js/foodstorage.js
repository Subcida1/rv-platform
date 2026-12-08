/* Food storage trip packer: the screen and the saved list. Placing rules live in
   foodstorage-engine.js. The list is kept in this browser only. */
(function (root) {
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./foodstorage-data.js') : root.FS_DATA;
  var E = node ? require('./foodstorage-engine.js') : root.FS_ENGINE;
  var KEY = 'originrv.foodstorage.v1';

  function byId(id) { return D.FOODS.filter(function (f) { return f.id === id; })[0]; }
  function within(v, min, max, fallback) { return typeof v === 'number' && v >= min && v <= max ? v : fallback; }
  function whole(v, min, max, fallback) { return Math.floor(v) === v ? within(v, min, max, fallback) : fallback; }

  /* Whole or part days still inside the limit; 0 or less means past it. */
  function daysLeft(at, limit, now) { return Math.ceil((at + limit * 864e5 - now) / 864e5); }

  /* One package gone, an unfrozen one first. Null when that was the last. */
  function useOne(i) {
    if (i.count <= 1) return null;
    var n = {}, k;
    for (k in i) n[k] = i[k];
    n.count--;
    if (n.held) { n.held = Math.min(n.held, n.count); n.froze = Math.min(n.froze, n.held); }
    return n;
  }

  /* Anything unreadable or out of range falls back rather than breaking the app. */
  function load(raw) {
    var s = null;
    try { s = JSON.parse(raw); } catch (e) { s = null; }
    s = s && typeof s === 'object' ? s : {};
    var u = s.setup || {}, std = D.FRIDGES[1];
    var list = (Array.isArray(s.list) ? s.list : []).filter(function (i) { return i && byId(i.id); })
      .map(function (i) {
        var n = { id: i.id, size: whole(i.size, 0, byId(i.id).sizes.length - 1, 0), count: whole(i.count, 1, 24, 1), at: within(i.at, 0, Date.now(), Date.now()) };
        if (whole(i.held, 1, n.count, 0)) { n.held = i.held; n.froze = whole(i.froze, 0, i.held, 0); }
        return n;
      }).filter(function (i, n, all) { return all.map(function (x) { return x.id; }).indexOf(i.id) === n; });
    return {
      setup: { type: ['absorption', 'compressor', 'residential'].indexOf(u.type) > -1 ? u.type : std.type,
        fridge: within(u.fridge, 1, 30, std.fridge), freezer: within(u.freezer, 0, 12, std.freezer),
        cooler: within(u.cooler, 0, 150, 0), pantry: whole(u.pantry, 1, 4, 2),
        pantrySize: within(u.pantrySize, 0.5, 12, 2), days: whole(u.days, 1, 60, 7) },
      list: list,
      buy: Array.isArray(s.buy) ? s.buy.filter(byId) : [],
      seen: s.seen === true,
      sample: s.sample === true
    };
  }

  if (node) { module.exports = { load: load, daysLeft: daysLeft, useOne: useOne }; return; }

  var doc = root.document, host = doc.getElementById('fs-app');
  if (!host) return;
  var E = root.FS_ENGINE, DAY = 864e5;
  var ICON = { 'raw-chicken': '🍗', 'raw-beef': '🥩', 'pork-chops': '🍖', 'fresh-fish': '🐟', bacon: '🥓', 'deli-meat': '🥪', leftovers: '🍲', milk: '🥛', eggs: '🥚', cheese: '🧀', butter: '🧈', yogurt: '🍶', 'cream-cheese': '🥯', mayo: '🫙', potatoes: '🥔', onions: '🧅', garlic: '🧄', tomatoes: '🍅', cucumbers: '🥒', 'bell-peppers': '🫑', bananas: '🍌', apples: '🍎', grapes: '🍇', lemons: '🍋', 'leafy-greens': '🥬', carrots: '🥕', celery: '🌿', avocados: '🥑', berries: '🫐', bread: '🍞', tortillas: '🫓', 'pasta-grains': '🍝', 'cooking-oil': '🫒', 'peanut-butter': '🥜', coffee: '☕', condiments: '🌭', 'crackers-chips': '🍿', 'canned-goods': '🥫' };
  var TYPES = { absorption: 'RV gas absorption', compressor: 'RV 12V compressor', residential: 'Residential' };
  var GROUPS = { meat: 'Meat', dairy: 'Dairy and cooked', produce: 'Produce', dry: 'Dry goods' };

  var raw = null;
  try { raw = root.localStorage.getItem(KEY); } catch (e) {}
  var S = load(raw), tab = 'kitchen', sel = null, query = '', timer;
  if (!S.seen) {
    /* A sample kitchen, so the first visit shows what this does. */
    var now = Date.now();
    S.list = [['raw-chicken', 0, 1], ['milk', 0, 1], ['eggs', 0, 1], ['leftovers', 1, 2], ['leafy-greens', 0, 1], ['apples', 0, 1], ['condiments', 1, 1], ['onions', 0, 1], ['potatoes', 0, 1], ['bread', 0, 1], ['canned-goods', 1, 1]]
      .map(function (a) { return { id: a[0], size: a[1], count: a[2], at: now - (a[0] === 'leftovers' ? 2 : 0) * DAY }; });
    S.seen = true;
    S.sample = true;
  }

  function save() { try { root.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(id) { return doc.getElementById(id); }
  function item(id) { return S.list.filter(function (i) { return i.id === id; })[0]; }
  function age(i) { return Math.floor((Date.now() - i.at) / DAY); }
  function wide() { return root.matchMedia('(min-width: 960px)').matches; }
  function btn(act, arg, label, cls, extra) { return '<button type="button" class="' + cls + '" data-act="' + act + '" data-arg="' + arg + '" data-key="' + act + '-' + arg + '"' + (extra || '') + '>' + label + '</button>'; }
  function pick(act, arg, label, on) { return btn(act, arg, label, 'fs-act' + (on ? ' on' : ''), ' aria-pressed="' + on + '"'); }
  function spotOf(r, id) { return r.spots.filter(function (s) { return s.items.some(function (i) { return i.id === id; }); }); }
  function cu(n) { return (Math.round(n * 10) / 10).toString(); }

  /* The day something goes in is for planning, so it may be moved around freely. After that
     it stays frozen or stays out, as it was last shown: a plan must not freeze food that
     has been sitting in the fridge, or thaw what is frozen. */
  function planned() {
    return S.list.map(function (i) {
      return age(i) ? i : { id: i.id, size: i.size, count: i.count };
    });
  }
  function plan() {
    var r = E.plan(S.setup, planned());
    S.list.forEach(function (i) {
      if (age(i) && i.held) return;
      var froze = 0, placed = 0;
      r.spots.forEach(function (s) {
        s.items.forEach(function (x) { if (x.id === i.id) { placed += x.count; if (s.id === 'freezer') froze += x.count; } });
      });
      if (placed) { i.held = i.count; i.froze = froze; }
    });
    return r;
  }

  function due(r) {
    return S.list.map(function (i) {
      var f = byId(i.id), at = spotOf(r, i.id);
      /* No clock only when every package is in the freezer. */
      if (!f.days || (at.length && at.every(function (s) { return s.id === 'freezer'; }) && i.froze >= i.count)) return null;
      return { i: i, f: f, left: daysLeft(i.at, f.days[1], Date.now()) };
    }).filter(Boolean).sort(function (a, b) { return a.left - b.left; });
  }
  function leftText(d) { return d.left <= 0 ? 'Past its time' : d.left === 1 ? 'Last day' : d.left + ' days left at most'; }

  function tile(r, id, count, soon) {
    var f = byId(id);
    var warn = soon[id] || r.problems.some(function (p) { return p.ids.length > 1 && p.ids.indexOf(id) > -1; });
    return btn('sel', id, '<i aria-hidden="true">' + ICON[id] + '</i><span>' + esc(f.name.replace(' (opened)', '')) + '</span>' +
      (count > 1 ? '<em>x' + count + '</em>' : '') + (warn ? '<u aria-label="needs attention">!</u>' : ''), 'fs-food' + (sel === id ? ' on' : '') + (warn ? ' warn' : ''));
  }
  function shelf(r, id, label, soon) {
    var s = r.spots.filter(function (x) { return x.id === id; })[0];
    return '<div class="fs-shelf fs-' + id.replace(/-\d/, '') + '"><span class="fs-lab">' + label + '</span><div class="fs-row">' +
      s.items.map(function (i) { return tile(r, i.id, i.count, soon); }).join('') + '</div></div>';
  }
  function box(cls, title, m, body) {
    var word = { room: 'Room left', filling: 'Filling up', full: 'Too full' }[m.level];
    return '<section class="fs-box ' + cls + '"><h2><span>' + title + '</span><small><b>' + word + '</b> ' + cu(m.used) + ' of ' + cu(m.cap) + ' cu ft</small></h2>' +
      '<span class="fs-meter" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(m.used / m.cap * 100)) + '%"></i></span>' + body + '</section>';
  }

  function kitchen(r) {
    var list = due(r), soon = {}, h = '';
    list.forEach(function (d) { if (d.left <= 2) soon[d.i.id] = true; });
    var out = r.problems.map(function (p) { return p.text; }).concat(r.unplaced.map(function (u) {
      return byId(u.id).name + (u.count > 1 ? ' x' + u.count : '') + ': ' + u.reason.toLowerCase() + '.';
    }));
    if (list[0] && list[0].left <= 2) h += '<div class="fs-note"><b>Eat next: ' + ICON[list[0].i.id] + ' ' + esc(list[0].f.name) + '</b>, ' + leftText(list[0]).toLowerCase() + '.</div>';
    if (out.length) h += '<div class="fs-note"><b>Sort these out</b><ul>' + out.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
    if (S.sample) h = '<div class="fs-note"><b>This is a sample kitchen.</b> Add your own food, or ' + btn('reset', '', 'start empty', 'fs-act') + '</div>' + h;
    h += '<div class="fs-boxes"><div>';
    if (r.fill.freezer) h += box('', 'Freezer', r.fill.freezer, shelf(r, 'freezer', '', soon));
    h += box('', 'Fridge', r.fill.fridge, '<div class="fs-fridge"><div>' + shelf(r, 'top', 'Top, under the fins', soon) + shelf(r, 'middle', 'Middle', soon) + shelf(r, 'bottom', 'Bottom, raw meat', soon) + '</div>' + shelf(r, 'door', 'Door', soon) + '</div>');
    h += '</div><div>';
    var p = '';
    for (var n = 1; n <= S.setup.pantry; n++) p += shelf(r, 'pantry-' + n, 'Spot ' + n, soon);
    h += box('', 'Pantry', r.fill.pantry, p);
    if (r.fill.cooler) h += box('', 'Cooler', r.fill.cooler, shelf(r, 'cooler', '', soon));
    if (r.tips.length) h += '<details class="fs-card"><summary>Loading tips</summary><ul>' + r.tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></details>';
    h += '<p class="fs-fine">Space used is an estimate. Not food safety advice: keep the fridge at 40&#176;F or below, and if in doubt, throw it out.</p></div></div>';
    return h;
  }

  function detail(r) {
    var i = sel && item(sel);
    if (!i) return '';
    var f = byId(sel), at = spotOf(r, sel), d = due(r).filter(function (x) { return x.i.id === sel; })[0];
    var where = at.map(function (s) { return s.label; }).join(' and ') || 'No room';
    var note = at.length ? at[0].items.filter(function (x) { return x.id === sel; })[0].note : '';
    return '<div class="fs-card fs-detail" role="region" tabindex="-1" aria-label="' + esc(f.name) + '"><div class="fs-head"><b>' + ICON[sel] + ' ' + esc(f.name) + '</b>' + btn('close', '', '&#10005;', 'fs-x', ' aria-label="Close"') + '</div>' +
      '<p class="fs-where">' + where + '</p>' + (note ? '<p>' + esc(note) + '</p>' : '') +
      '<p class="fs-fine">Added ' + (age(i) ? age(i) + (age(i) > 1 ? ' days ago' : ' day ago') : 'today') + (d ? '. ' + leftText(d) + ' (<a href="' + D.SOURCES[f.source].url + '" target="_blank" rel="noopener">source</a>)' : '') + '</p>' +
      '<div class="fs-row" role="group" aria-label="Package size">' + f.sizes.map(function (z, n) { return pick('size', n, z.label, i.size === n); }).join('') + '</div>' +
      '<div class="fs-row fs-count">' + btn('less', '', '-', 'fs-act', ' aria-label="One fewer"') + '<b>' + i.count + '</b>' + btn('more', '', '+', 'fs-act', ' aria-label="One more"') +
      btn('used', sel, i.count > 1 ? 'Used one' : 'Used it up', 'fs-act fs-primary') + btn('drop', sel, 'Remove', 'fs-act') + '</div></div>';
  }

  function grid() {
    var q = query.trim().toLowerCase();
    var h = Object.keys(GROUPS).map(function (g) {
      var foods = D.FOODS.filter(function (f) { return f.group === g && f.name.toLowerCase().indexOf(q) > -1; });
      return foods.length ? '<h3>' + GROUPS[g] + '</h3><div class="fs-grid">' + foods.map(function (f) {
        return btn('add', f.id, '<i aria-hidden="true">' + ICON[f.id] + '</i><span>' + esc(f.name.replace(' (opened)', '')) + '</span>', 'fs-food' + (item(f.id) ? ' on' : ''));
      }).join('') + '</div>' : '';
    }).join('');
    return h || '<p>Not in the list yet.</p>';
  }

  function eat(r) {
    var l = due(r);
    return l.length ? l.map(function (d) {
      return '<div class="fs-line"><i aria-hidden="true">' + ICON[d.i.id] + '</i><span><b>' + esc(d.f.name) + '</b><small>' + leftText(d) + '</small></span>' + btn('used', d.i.id, 'Used', 'fs-act') + '</div>';
    }).join('') : '<p>Nothing with a clock on it right now.</p>';
  }
  function buy() {
    return S.buy.length ? S.buy.map(function (id) {
      return '<div class="fs-line"><i aria-hidden="true">' + ICON[id] + '</i><span><b>' + esc(byId(id).name) + '</b></span>' + btn('add', id, 'Got it', 'fs-act fs-primary') + '</div>';
    }).join('') : '<p>Things you use up land here, ready for the next store run.</p>';
  }

  function rv() {
    var u = S.setup;
    function num(k, label, step) {
      return '<label class="fs-num">' + label + '<input type="number" inputmode="decimal" step="' + step + '" data-num="' + k + '" data-key="num-' + k + '" value="' + u[k] + '"></label>';
    }
    var chosen = D.FRIDGES.filter(function (f) { return f.type === u.type && f.fridge === u.fridge && f.freezer === u.freezer; })[0];
    return '<h3>Fridge type</h3><div class="fs-row">' + Object.keys(TYPES).map(function (t) { return pick('type', t, TYPES[t], u.type === t); }).join('') + '</div>' +
      '<h3>Size</h3><div class="fs-row">' + D.FRIDGES.map(function (f, n) { return f.type === u.type ? pick('fridge', n, f.label, chosen === f) : ''; }).join('') + '</div>' +
      '<div class="fs-nums">' + num('fridge', 'Fridge, cu ft', 0.1) + num('freezer', 'Freezer, cu ft', 0.1) + '</div>' +
      (chosen && chosen.estimated ? '<p class="fs-fine">The split between fridge and freezer for this size is our estimate. Change it if your manual says otherwise.</p>' : '') +
      '<h3>Pantry</h3><div class="fs-row">' + [[1, 'Small cabinets'], [2, 'Medium'], [4, 'Large']].map(function (a) { return pick('psize', a[0], a[1], u.pantrySize === a[0]); }).join('') + '</div>' +
      '<div class="fs-nums">' + num('pantry', 'Separate spots', 1) + num('days', 'Trip, days', 1) + '</div>' +
      '<h3>Cooler</h3><div class="fs-row">' + [[0, 'None'], [25, '25 qt'], [45, '45 qt'], [65, '65 qt']].map(function (a) { return pick('cooler', a[0], a[1], u.cooler === a[0]); }).join('') + '</div>' +
      '<h3>Your list</h3><div class="fs-row">' + btn('reset', '', 'Start over', 'fs-act') + '</div>';
  }

  var TABS = [['kitchen', '🧊', 'Kitchen', 'My RV kitchen'], ['add', '➕', 'Add', 'Add food'], ['eat', '⏳', 'Eat first', 'Eat first'], ['buy', '🛒', 'Buy again', 'Buy again'], ['rv', '🚐', 'My RV', 'My RV']];

  host.innerHTML = '<nav class="fs-nav" id="fs-nav" aria-label="App"></nav><div class="fs-main"><div class="fs-bar"><h2 id="fs-title"></h2></div>' +
    '<div class="fs-view" id="fs-view"></div></div><aside class="fs-side" id="fs-side" aria-label="Add food"><div id="fs-detail"></div>' +
    '<div id="fs-picker"><input class="fs-find" id="fs-q" type="search" autocomplete="off" aria-label="Find a food" placeholder="Find a food"><div id="fs-grid"></div></div></aside>' +
    '<div class="fs-toast" id="fs-toast" role="status"></div>';

  function render() {
    var key = doc.activeElement && doc.activeElement.getAttribute('data-key');
    var r = plan(), v = $('fs-view'), side = $('fs-side'), y = v.scrollTop, sy = side.scrollTop;
    /* On a wide screen the food picker is always beside the kitchen, so there is no Add tab. */
    if (wide() && tab === 'add') tab = 'kitchen';
    host.setAttribute('data-tab', tab);
    host.setAttribute('data-sel', sel ? '1' : '');
    var soon = due(r).filter(function (d) { return d.left <= 2; }).length;
    $('fs-title').textContent = TABS.filter(function (t) { return t[0] === tab; })[0][3];
    $('fs-nav').innerHTML = TABS.map(function (t) {
      var n = t[0] === 'eat' ? soon : t[0] === 'buy' ? S.buy.length : 0;
      return btn('tab', t[0], '<i aria-hidden="true">' + t[1] + '</i><span>' + t[2] + '</span>' + (n ? '<em>' + n + '</em>' : ''), 'fs-tab fs-tab-' + t[0] + (tab === t[0] ? ' on' : ''), tab === t[0] ? ' aria-current="page"' : '');
    }).join('');
    v.innerHTML = tab === 'eat' ? eat(r) : tab === 'buy' ? buy() : tab === 'rv' ? rv() : tab === 'add' ? '' : kitchen(r);
    $('fs-detail').innerHTML = detail(r);
    $('fs-grid').innerHTML = grid();
    v.scrollTop = y;
    side.scrollTop = sy;
    var back = key && host.querySelector('[data-key="' + key + '"]');
    if (back && back.offsetParent) back.focus({ preventScroll: true });
    clearOfCard();
  }

  /* Phone: the card opens over the kitchen, so scroll the chosen food above it. */
  function clearOfCard() {
    var v = $('fs-view'), card = host.querySelector('.fs-detail'), tile = v.querySelector('.fs-food.on');
    v.style.paddingBottom = '';
    if (wide() || !card || !tile) return;
    v.style.paddingBottom = card.offsetHeight + 24 + 'px';
    var over = tile.getBoundingClientRect().bottom - card.getBoundingClientRect().top + 8;
    if (over > 0) v.scrollTop += over;
  }

  function toast(t) { var e = $('fs-toast'); e.textContent = t; clearTimeout(timer); timer = setTimeout(function () { e.textContent = ''; }, 2600); }
  function remove(id) { S.list = S.list.filter(function (i) { return i.id !== id; }); if (sel === id) sel = null; }

  host.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act'), arg = b.getAttribute('data-arg'), i = sel && item(sel), was = sel || arg;
    if (act === 'tab') { tab = arg; sel = null; $('fs-view').scrollTop = 0; }
    if (act === 'sel') sel = sel === arg ? null : arg;
    if (act === 'close') sel = null;
    if (act === 'add') {
      if (!item(arg)) {
        S.list.push({ id: arg, size: 0, count: 1, at: Date.now() });
        var at = spotOf(E.plan(S.setup, planned()), arg)[0];
        toast(byId(arg).name + (at ? ' goes in: ' + at.label : ' does not fit'));
      }
      S.buy = S.buy.filter(function (x) { return x !== arg; });
      sel = arg;
    }
    if (act === 'size' && i) i.size = Number(arg);
    if (act === 'more' && i) i.count = Math.min(24, i.count + 1);
    if (act === 'less' && i) i.count = Math.max(1, i.count - 1);
    if (act === 'used' && item(arg)) {
      var rest = useOne(item(arg));
      if (rest) { S.list[S.list.indexOf(item(arg))] = rest; toast(byId(arg).name + ': ' + rest.count + ' left'); }
      else { remove(arg); if (S.buy.indexOf(arg) < 0) S.buy.push(arg); toast(byId(arg).name + ' moved to Buy again'); }
    }
    if (act === 'reset') { S.list = []; S.buy = []; S.sample = false; sel = null; }
    if (act === 'drop') remove(arg);
    if (act === 'type') { var first = D.FRIDGES.filter(function (f) { return f.type === arg; })[0]; S.setup.type = arg; S.setup.fridge = first.fridge; S.setup.freezer = first.freezer; }
    if (act === 'fridge') { S.setup.fridge = D.FRIDGES[arg].fridge; S.setup.freezer = D.FRIDGES[arg].freezer; }
    if (act === 'psize') S.setup.pantrySize = Number(arg);
    if (act === 'cooler') S.setup.cooler = Number(arg);
    render();
    save();
    /* Keep keyboard focus somewhere sensible when the button that was used is gone. */
    if (act === 'sel' && sel) host.querySelector('.fs-detail').focus({ preventScroll: true });
    else if (!doc.activeElement || doc.activeElement === doc.body) {
      var next = host.querySelector('.fs-detail') || host.querySelector('#fs-view [data-key="sel-' + was + '"]') || host.querySelector('.fs-tab.on');
      if (next) next.focus({ preventScroll: true });
    }
  });
  host.addEventListener('change', function (ev) {
    var k = ev.target.getAttribute('data-num');
    if (!k) return;
    /* load() already knows every limit; anything outside it falls back. */
    var next = {}, p;
    for (p in S.setup) next[p] = S.setup[p];
    if (ev.target.value !== '') next[k] = Number(ev.target.value);
    var checked = load(JSON.stringify({ setup: next })).setup;
    S.setup[k] = checked[k] === next[k] ? next[k] : S.setup[k];
    /* No redraw here: it would replace whatever is about to be tapped or tabbed to. */
    ev.target.value = S.setup[k];
    save();
  });
  $('fs-q').addEventListener('input', function (ev) { query = ev.target.value; $('fs-grid').innerHTML = grid(); });
  doc.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && sel) { sel = null; render(); } });
  root.matchMedia('(min-width: 960px)').addEventListener('change', render);
  /* The app takes the rest of the first screen, so its tabs are in reach without scrolling. */
  function fit() { if (host.getBoundingClientRect && host.style.setProperty) host.style.setProperty('--fs-top', Math.round(host.getBoundingClientRect().top + root.scrollY) + 'px'); }
  host.className = 'fs-on';
  render();
  fit();
  root.addEventListener('resize', fit);
  root.addEventListener('load', fit);
})(this);
