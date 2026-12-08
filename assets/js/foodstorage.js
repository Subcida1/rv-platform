/* Food storage trip packer: the screen and the saved list. Placing rules live in
   foodstorage-engine.js. The list is kept in this browser only. */
(function (root) {
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./foodstorage-data.js') : root.FS_DATA;
  var E = node ? require('./foodstorage-engine.js') : root.FS_ENGINE;
  var KEY = 'originrv.foodstorage.v1';

  function byId(id) { return D.FOODS.filter(function (f) { return f.id === id; })[0]; }
  function whole(v, min, max, fallback) { return typeof v === 'number' && v >= min && v <= max && Math.floor(v) === v ? v : fallback; }

  /* Anything unreadable or out of range falls back rather than breaking the tool. */
  function load(raw) {
    var s = null;
    try { s = JSON.parse(raw); } catch (e) { s = null; }
    s = s && typeof s === 'object' ? s : {};
    var u = s.setup || {};
    var list = (Array.isArray(s.list) ? s.list : []).filter(function (i) { return i && byId(i.id); })
      .map(function (i) { return { id: i.id, qty: whole(i.qty, 1, 3, 1) }; });
    return {
      setup: { cuft: whole(u.cuft, 2, 30, 7), freezer: u.freezer !== false, cooler: u.cooler === true,
        pantry: whole(u.pantry, 1, 4, 2), days: whole(u.days, 1, 60, 7) },
      list: list,
      packed: Array.isArray(s.packed) ? s.packed.filter(byId) : [],
      ready: s.ready === true
    };
  }

  if (node) { module.exports = { load: load }; return; }
  var host = root.document.getElementById('fs-app');
  if (!host) return;
  var doc = root.document;

  var raw = null;
  try { raw = root.localStorage.getItem(KEY); } catch (e) {}
  var state = load(raw), open = null, query = '', editing = !state.ready;

  function save() { try { root.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(id) { return doc.getElementById(id); }
  function inList(id) { return state.list.filter(function (i) { return i.id === id; })[0]; }
  function btn(act, arg, label, on, extra) {
    return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="' + act + '" data-arg="' + arg + '" data-key="' + act + '-' + arg + '"' + (extra || '') + '>' + label + '</button>';
  }

  function setupHtml() {
    var s = state.setup;
    if (!editing) {
      return '<p class="fs-summary"><span><b>' + s.cuft + ' cu ft fridge</b>, ' + (s.freezer ? 'freezer, ' : '') + (s.cooler ? 'cooler, ' : '') +
        s.pantry + ' pantry spot' + (s.pantry > 1 ? 's' : '') + ', ' + s.days + ' day trip</span>' + btn('edit', '', 'Change', false) + '</p>';
    }
    function num(k, label, min, max) {
      return '<div class="field"><label for="fs-' + k + '">' + label + '</label><input id="fs-' + k + '" data-num="' + k + '" type="number" inputmode="numeric" min="' + min + '" max="' + max + '" value="' + s[k] + '"></div>';
    }
    var sizes = Object.keys(D.SIZES).map(function (k) {
      return btn('size', D.SIZES[k], k.charAt(0).toUpperCase() + k.slice(1), s.cuft === D.SIZES[k], ' aria-pressed="' + (s.cuft === D.SIZES[k]) + '"');
    }).join('');
    return '<h2 class="form-legend">My RV</h2><div class="fs-chips" role="group" aria-label="Fridge size">' + sizes + '</div>' +
      '<div class="fs-nums">' + num('cuft', 'Fridge, cu ft', 2, 30) + num('pantry', 'Pantry spots', 1, 4) + num('days', 'Trip, days', 1, 60) + '</div>' +
      '<div class="fs-chips">' + btn('toggle', 'freezer', 'Freezer', s.freezer, ' aria-pressed="' + s.freezer + '"') +
      btn('toggle', 'cooler', 'Cooler', s.cooler, ' aria-pressed="' + s.cooler + '"') + '</div>' +
      '<p><button type="button" class="btn btn-primary btn-sm" data-act="done" data-key="done-">Done</button></p>';
  }

  function chipsHtml() {
    var q = query.trim().toLowerCase();
    var names = { meat: 'Meat', dairy: 'Dairy and cooked', produce: 'Produce', dry: 'Dry goods' };
    var html = Object.keys(names).map(function (g) {
      var foods = D.FOODS.filter(function (f) { return f.group === g && f.name.toLowerCase().indexOf(q) > -1; });
      if (!foods.length) return '';
      return '<h3 class="fs-group">' + names[g] + '</h3><div class="fs-chips">' + foods.map(function (f) {
        return btn('food', f.id, esc(f.name), !!inList(f.id), ' aria-pressed="' + !!inList(f.id) + '"');
      }).join('') + '</div>';
    }).join('');
    return html || '<p class="note-sm">Not in the list yet.</p>';
  }

  /* The quick answer for one food: where, why, keep away from. */
  function answerHtml() {
    var f = open && byId(open), item = open && inList(open);
    if (!f || !item) return '';
    var away = [];
    if (f.id === 'onions') away.push('potatoes');
    if (f.id === 'potatoes') away.push('onions');
    D.FOODS.forEach(function (o) { if ((f.gasMaker && o.gasSensitive) || (f.gasSensitive && o.gasMaker)) away.push(o.name.toLowerCase()); });
    if (f.rawMeat) away.push('anything ready to eat');
    /* Say where this plan actually put it, which may not be its first choice. */
    var put = null;
    E.plan(state.setup, state.list).spots.forEach(function (s) {
      s.items.forEach(function (i) { if (i.id === f.id) put = { label: s.label, note: i.note }; });
    });
    return '<div class="fs-answer"><p><b>' + esc(f.name) + '</b>: ' + (put ? put.label + '. ' + esc(put.note) : 'no room in this plan.') + '</p>' +
      (away.length ? '<p>Keep away from ' + away.join(', ') + '.</p>' : '') +
      (f.days ? '<p>Keeps ' + days(f.days) + ' in the fridge (<a href="' + D.SOURCES[f.source].url + '" target="_blank" rel="noopener">source</a>).</p>' : '') +
      '<div class="fs-chips" role="group" aria-label="How much">' + ['A little', 'Some', 'A lot'].map(function (l, i) {
        return btn('qty', i + 1, l, item.qty === i + 1, ' aria-pressed="' + (item.qty === i + 1) + '"');
      }).join('') + btn('remove', f.id, 'Remove', false) + '</div></div>';
  }

  function days(d) { return d[0] === d[1] ? 'about ' + d[0] + ' days' : d[0] + ' to ' + d[1] + ' days'; }

  function planHtml() {
    if (!state.list.length) return '<h2 class="form-legend">Your plan</h2><p class="fs-idle">Tap the food you are bringing. Each thing gets a spot here.</p>';
    var r = E.plan(state.setup, state.list), h = '<h2 class="form-legend">Your plan</h2>';
    var trouble = r.problems.map(function (p) { return '<li>' + esc(p.text) + '</li>'; })
      .concat(r.unplaced.map(function (u) { return '<li><b>' + esc(byId(u.id).name) + '</b>: ' + u.reason.toLowerCase() + '.</li>'; }));
    h += trouble.length ? '<div class="fs-trouble"><h3>Sort these out</h3><ul>' + trouble.join('') + '</ul></div>' : '<p class="fs-clear">No conflicts found</p>';
    var words = { room: 'Room left', filling: 'Filling up', full: 'Too full' };
    var names = { fridge: 'Fridge', freezer: 'Freezer', cooler: 'Cooler', pantry: 'Pantry' };
    h += '<dl class="fs-fill">' + Object.keys(names).filter(function (k) { return r.fill[k]; }).map(function (k) {
      return '<div class="fs-' + r.fill[k] + '"><dt>' + names[k] + '</dt><dd>' + words[r.fill[k]] + '</dd><span class="fs-bar" aria-hidden="true"><i></i></span></div>';
    }).join('') + '</dl><p class="note-sm">Fill is a rough estimate from typical package sizes.</p>';
    r.spots.forEach(function (s) {
      if (!s.items.length) return;
      h += '<h3 class="fs-spot">' + s.label + '</h3><ul class="fs-items">' + s.items.map(function (i) {
        var done = state.packed.indexOf(i.id) > -1;
        return '<li><label><input type="checkbox" data-pack="' + i.id + '" data-key="pack-' + i.id + '"' + (done ? ' checked' : '') + '><span><b>' +
          esc(byId(i.id).name) + '</b>' + (i.note ? '<small>' + esc(i.note) + '</small>' : '') + '</span></label></li>';
      }).join('') + '</ul>';
    });
    if (r.eatFirst.length) {
      h += '<h3 class="fs-spot">Eat first</h3><ol class="fs-eat">' + r.eatFirst.map(function (e) {
        return '<li>' + esc(byId(e.id).name) + ' <small>' + days(e.days) + '</small></li>';
      }).join('') + '</ol>';
    }
    if (r.tips.length) h += '<h3 class="fs-spot">Loading the fridge</h3><ul class="fs-tips">' + r.tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
    var packed = state.list.filter(function (i) { return state.packed.indexOf(i.id) > -1; }).length;
    h += '<p class="note-sm">' + packed + ' of ' + state.list.length + ' packed. Your list is saved in this browser for next time.</p>' +
      '<div class="fs-chips">' + btn('unpack', '', 'New trip, untick all', false) + btn('clear', '', 'Clear my food', false) + '</div>';
    h += '<p class="note-sm">Estimates, not food safety advice. Check your fridge with a thermometer; it should be 40&#176;F or below. If in doubt, throw it out.</p>';
    return h;
  }

  host.innerHTML = '<div class="wc-layout"><div class="wc-form"><div class="panel panel-24" id="fs-setup"></div>' +
    '<div class="panel panel-24"><h2 class="form-legend">My food</h2><div class="field"><label for="fs-q">Find a food</label>' +
    '<input id="fs-q" type="search" autocomplete="off" placeholder="eggs"></div><div id="fs-answer"></div><div id="fs-foods"></div><p class="fs-jump" id="fs-jump"></p></div></div>' +
    '<div class="wc-out" id="fs-plan" aria-live="polite"></div></div>';

  function render() {
    var key = doc.activeElement && doc.activeElement.getAttribute('data-key');
    $('fs-setup').innerHTML = setupHtml();
    $('fs-answer').innerHTML = answerHtml();
    $('fs-foods').innerHTML = chipsHtml();
    $('fs-plan').innerHTML = planHtml();
    $('fs-jump').innerHTML = state.list.length ? '<button type="button" class="btn btn-primary" data-act="jump" data-key="jump-">See my plan (' + state.list.length + ')</button>' : '';
    var back = key && host.querySelector('[data-key="' + key + '"]');
    if (back) back.focus({ preventScroll: true });
  }

  host.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act'), arg = b.getAttribute('data-arg');
    if (act === 'jump') { $('fs-plan').scrollIntoView(); return; }
    var before = b.getBoundingClientRect().top;
    if (act === 'edit') editing = true;
    if (act === 'done') { editing = false; state.ready = true; }
    if (act === 'size') state.setup.cuft = Number(arg);
    if (act === 'toggle') state.setup[arg] = !state.setup[arg];
    if (act === 'food') {
      /* First tap adds it and answers; tapping a chosen food shows its answer again. */
      if (!inList(arg)) state.list.push({ id: arg, qty: 1 });
      open = arg;
    }
    if (act === 'qty' && inList(open)) inList(open).qty = Number(arg);
    if (act === 'remove') {
      state.list = state.list.filter(function (i) { return i.id !== arg; });
      state.packed = state.packed.filter(function (i) { return i !== arg; });
      open = null;
    }
    if (act === 'unpack') state.packed = [];
    if (act === 'clear' && root.confirm('Clear your food list?')) { state.list = []; state.packed = []; open = null; }
    save();
    render();
    /* The answer box above the list changes height; keep the tapped button under the thumb. */
    var same = host.querySelector('[data-key="' + act + '-' + arg + '"]');
    if (act === 'food' && same) root.scrollBy({ top: same.getBoundingClientRect().top - before, behavior: 'instant' });
  });
  host.addEventListener('change', function (ev) {
    var pack = ev.target.getAttribute('data-pack'), num = ev.target.getAttribute('data-num');
    if (pack) {
      state.packed = state.packed.filter(function (i) { return i !== pack; });
      if (ev.target.checked) state.packed.push(pack);
    }
    if (num) {
      var v = Math.round(Number(ev.target.value)), min = Number(ev.target.min), max = Number(ev.target.max);
      if (v) state.setup[num] = Math.min(max, Math.max(min, v));
    }
    if (pack || num) { save(); render(); }
  });
  $('fs-q').addEventListener('input', function (ev) { query = ev.target.value; $('fs-foods').innerHTML = chipsHtml(); });
  render();
})(this);
