/* The checklist pages: ticks, the questions about today, and the saved RV from My RV.
 * The equipment rules and the fill-out dialog are in rvgear.js. Nothing here leaves the device. */
(function () {
  'use strict';
  var root = document.getElementById('cl'), G = window.RVGear;
  if (!root || !G) return;
  var KEY = 'orv-checklist-' + root.dataset.list, buying = 'buying' in root.dataset;
  var notFor = (root.dataset.notFor || '').split(' ');
  var showHidden = false, unsaved = null, seen = null;
  var TYPE_FOR = { tt: 'travel-trailer', fw: 'fifth-wheel', popup: 'pop-up', tc: 'truck-camper', b: 'class-b', c: 'class-c', a: 'class-a', bus: 'bus' };
  var KIT_FOR = { bumper: 'toy-hauler-bumper', fifth: 'toy-hauler-fifth', thm: 'toy-hauler-motor' };
  var PLURAL = { pm: 'park models', bus: 'converted buses' };

  function all(q, from) { return Array.prototype.slice.call((from || root).querySelectorAll(q)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function raw() { try { return localStorage.getItem('myrv'); } catch (e) { return null; } }
  /* the saved RV, or what was said on this visit when the browser will not keep it */
  function saved() {
    var rv = unsaved || read('myrv');
    return rv && Object.prototype.hasOwnProperty.call(G.TYPES, rv.ty) ? rv : null;
  }
  function name(rv) {
    return rv.md ? rv.yr + ' ' + String(rv.mk).replace(/ (RV|towables)$/, '') + ' ' + rv.md : G.TYPES[rv.ty][0];
  }

  /* ---------------- ticks: the same key and ids as before, so old ticks stay ---------------- */
  var ticks = read(KEY) || {};
  function key(i) { return i.dataset.id || i.name + ':' + i.value; }
  all('input').forEach(function (i) { if (key(i) in ticks) i.checked = ticks[key(i)]; });
  function keep() {
    all('input').forEach(function (i) { ticks[key(i)] = i.checked; });
    try { localStorage.setItem(KEY, JSON.stringify(ticks)); } catch (e) { /* ticks last for this visit */ }
  }

  /* ---------------- what fits ---------------- */
  /* the answers on the page. Words from a question about today are 1 or 0, never unknown. */
  function today(on) {
    all('fieldset').forEach(function (f) {
      var ins = all('input', f), words = function (i) { return [i.value].concat((i.dataset.tags || '').split(' ')).filter(Boolean); };
      var first = ins[0].name;
      if (first === 'type' || first === 'hitch') return;
      var radio = ins[0].type === 'radio';
      ins.forEach(function (i) { words(i).forEach(function (w) { on[w] = 0; }); });
      ins.forEach(function (i) { i.parentNode.hidden = G.fit(on, i.parentNode.dataset.when) === 0; });
      var open = ins.filter(function (i) { return !i.parentNode.hidden; });
      if (radio && open.length && !open.some(function (i) { return i.checked; })) open[0].checked = true;
      f.hidden = !open.length || (radio && open.length < 2);
      open.forEach(function (i) { if (i.checked) words(i).forEach(function (w) { on[w] = 1; }); });
    });
    return on;
  }
  /* buying lists are about an RV you do not own yet: the type is asked on the page */
  function viewed() {
    var type = root.querySelector('input[name="type"]:checked'), kit = root.querySelector('input[name="hitch"]:checked');
    var kitBox = root.querySelector('input[name="hitch"]');
    if (kitBox) kitBox.closest('fieldset').hidden = !type || type.value !== 'th';
    if (!type) return null;
    return { ty: type.value === 'th' ? KIT_FOR[kit ? kit.value : 'bumper'] : TYPE_FOR[type.value] };
  }
  /* for a hidden step: is it the RV that rules it out, or only today's answers? */
  function byRv(rv, rule) { return G.fit(G.tokens(rv), rule) === 0; }

  function box(html) {
    var el = document.getElementById('cl-rv');
    if (el && el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
  }
  function rvLine(rv, skipped) {
    if (buying) return '';
    var pic = function (t) { return '<span class="rv-pic" aria-hidden="true">' + (window.RVPics ? window.RVPics(t) : '') + '</span>'; };
    if (skipped) {
      var code = G.TYPES[skipped.ty][1];
      return '<p class="note-sm">This list is not written for ' + PLURAL[code] + '.' +
        (code === 'bus' ? ' Use the <a class="link" href="checklists/bus">converted bus checklist</a>.' : '') + '</p>';
    }
    if (!rv) {
      return '<section class="invite" aria-label="My RV"><h2>Make this list fit your RV</h2>' + pic('travel-trailer') +
        '<p>Tell us what you have once. Most checklists then hide the steps that do not fit.</p>' +
        '<button type="button" class="btn btn-primary" data-fill="type">Add my RV</button><p class="fine">No account. Saved in this browser.</p></section>';
    }
    return '<div class="mine">' + pic(G.TYPES[rv.ty][2]) + '<a href="my-rv"><b>' + esc(name(rv)) + '</b><span>' + esc(rv.md ? G.TYPES[rv.ty][0] : 'My RV') + '</span></a>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-fill="type" aria-label="Edit my RV">Edit</button></div>' +
      (unsaved ? '<p class="note-sm" role="alert">This browser would not save it, so it lasts for this visit only.</p>' : '');
  }

  function said(id) { return id === '!noheater' ? 'a water heater' : G.SAYS[id]; }

  function label(el, html) {
    var was = el.querySelector('.iff');
    if (was) { if (was.innerHTML === html) return; was.remove(); }
    if (!html) return;
    var p = document.createElement('p');
    p.className = 'iff';
    p.innerHTML = html;
    el.querySelector('label').after(p);
  }

  function draw() {
    seen = raw();
    var mine = saved(), skipped = null, rv = buying ? viewed() : mine;
    if (rv && !buying && notFor.indexOf(G.TYPES[rv.ty][1]) >= 0) { skipped = rv; rv = null; mine = null; }
    var on = today(G.tokens(rv)), hidden = 0, done = 0, total = 0;
    box(rvLine(buying ? null : mine, skipped));
    all('[data-step]').forEach(function (el) {
      var rule = el.dataset.when, f = G.fit(on, rule), tick = el.querySelector('input'), off = false, html = '';
      if (f === 0) {
        if (rv && !buying && byRv(rv, rule)) {
          hidden++;
          if (showHidden) {
            off = true;
            var w = G.why(on, rule, rv.has);
            html = esc(w.text) + (w.id ? ' <button type="button" data-yes="' + w.id + '">I do have this</button>' : ' <button type="button" data-fill="type">Edit my RV</button>');
          }
        }
      } else if (f === undefined) {
        var m = G.maybe(on, rule);
        if (m && m.id === 'propane' && mine && (mine.has || {}).propane === 0) {
          html = 'Your fridge or heater uses propane. <button type="button" data-fill="type">Edit my RV</button>';
        } else if (m) {
          html = mine && !buying && m.id ? 'Do you have ' + esc(said(m.id)) + '? <button type="button" data-yes="' + m.id + '" aria-label="Yes, I have ' + esc(said(m.id)) +
            '">Yes</button> <button type="button" data-no="' + m.id + '" aria-label="No, I do not have ' + esc(said(m.id)) + '">No</button>' : esc(m.text);
        }
      }
      el.hidden = f === 0 && !off;
      el.classList.toggle('off', off);
      tick.disabled = off;
      label(el, html);
      if (!el.hidden && !off) { total++; if (tick.checked) done++; }
    });
    all('li[data-when],p[data-when],span[data-when]').forEach(function (el) {
      var f = G.fit(on, el.dataset.when);
      el.hidden = el.tagName === 'P' ? f !== 1 : f === 0;
    });
    all('section[data-group]').forEach(function (x) { x.hidden = !x.querySelector('[data-step]:not([hidden])'); });
    document.getElementById('cl-count').textContent = done + ' of ' + total + ' done';
    var bar = document.getElementById('cl-bar');
    bar.max = total || 1;
    bar.value = done;
    var see = document.getElementById('cl-hidden');
    see.hidden = !hidden;
    see.setAttribute('aria-expanded', String(showHidden));
    see.textContent = showHidden ? 'Hide the ' + hidden + ' that do not fit' : 'See ' + hidden + ' hidden ' + (hidden === 1 ? 'step' : 'steps');
  }

  /* ---------------- saving the RV from this page ---------------- */
  function write(values) {
    var ok = false;
    try { ok = G.commit(values, localStorage); } catch (e) { ok = false; }
    unsaved = ok ? null : values.myrv;
  }
  /* true when another tab changed the RV since this page drew it: draw again and save nothing */
  function moved() {
    if (raw() === seen) return false;
    draw();
    return true;
  }
  /* ticked boxes from before My RV. Only boxes that meant the same everywhere and started empty. */
  var SAME = 'autolevel steps ice washer flush tankpads dieselheat woodstove ac awning aquahot alde truma slides generator solar lithium leadacid absorption compressor resfridge dropbed inverter towcar airbrake pets unvented fuel fishhouse tentends propane';
  function guess() {
    var rv = { has: {} };
    ['arriving', 'boondocking', 'cold-living', 'emergency', 'leaving', 'monthly', 'quarterly', 'roadside', 'spring', 'storage', 'summer', 'winterize', 'yearly'].forEach(function (list) {
      var old = read('orv-checklist-' + list) || {};
      Object.keys(old).forEach(function (k) {
        var p = k.split(':'), v = p[1];
        if (!old[k]) return;
        if (p[0] === 'has-' + v && SAME.split(' ').indexOf(v) >= 0 && !(v === 'propane' && /^(spring|winterize|yearly)$/.test(list))) rv.has[v] = 1;
        if (p[0] === 'toilet' && list !== 'arriving' && /^(cassette|composting|notoilet)$/.test(v)) rv.has[v] = 1;
        if (p[0] === 'type' && v !== 'tt' && TYPE_FOR[v]) rv.ty = TYPE_FOR[v];
      });
    });
    return rv;
  }
  function counted(rv) {
    var on = today(G.tokens(rv)), any = today(G.tokens(null)), steps = all('[data-step]');
    var total = steps.filter(function (el) { return G.fit(any, el.dataset.when) !== 0; }).length;
    var n = steps.filter(function (el) { return G.fit(on, el.dataset.when) !== 0; }).length;
    return n + ' of ' + total + ' steps on this list fit your RV';
  }
  function save(old, next, opened) {
    /* another tab may have redrawn this page while the dialog was open, so compare with then */
    if (raw() !== opened) { draw(); window.alert('Your saved RV changed in another tab, so nothing was saved. Try again.'); return; }
    var other = !!old && (G.changed(old, next) || (!!old.yr && !!next.yr && old.yr !== next.yr));
    var jobs = Object.keys(read('myrv-done') || {}).length;
    if (other && (old.md || old.has || jobs) && !window.confirm('You have a ' + name(old) + ' saved. Saving this one replaces it' + (jobs ? ' and clears the jobs you marked Done.' : '.'))) return;
    if (!old || other || old.mk !== next.mk || old.md !== next.md) {
      delete next.alt;
      delete next.fp;
      var m = next.md && window.RVData && window.RVData.models.filter(function (x) { return x[0] === next.mk && x[1] === next.md; })[0];
      if (m && m[5]) next.alt = m[5];
    }
    write(other ? { myrv: next, 'myrv-done': {} } : { myrv: next });
  }
  function fill() {
    var old = saved(), opened = raw();
    G.openFlow({ rv: old || guess(), guessed: !old, step: 'type', done: 'Show my checklist', count: counted,
      save: function (next) { save(old, next, opened); draw(); var at = root.querySelector('[data-fill]'); if (at) at.focus(); } });
  }
  function say(el, id, yes) {
    if (moved()) return;
    var rv = saved();
    if (!rv) return;
    var no = id.charAt(0) === '!';
    rv.has = G.answer(rv.has || {}, no ? id.slice(1) : id, no ? !yes : yes);
    write({ myrv: rv });
    draw();
    var tick = el.querySelector('input[data-id]');
    (el.hidden || tick.disabled ? document.getElementById('cl-hidden') : tick).focus({ preventScroll: true });
  }

  root.addEventListener('change', function () { keep(); draw(); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-fill')) fill();
    else if (b.dataset.yes) say(b.closest('[data-step]'), b.dataset.yes, true);
    else if (b.dataset.no) say(b.closest('[data-step]'), b.dataset.no, false);
    else if (b.id === 'cl-hidden') { showHidden = !showHidden; draw(); }
    else if (b.id === 'cl-reset') { all('[data-step] input').forEach(function (i) { i.checked = false; }); keep(); draw(); }
  });
  var pics = document.getElementById('cl-pics');
  if (pics) {
    var shut = function () { return all('details').some(function (d) { return !d.open && !d.closest('[hidden]'); }); };
    pics.addEventListener('click', function () { var open = shut(); all('details').forEach(function (d) { d.open = open; }); });
    all('details').forEach(function (d) { d.addEventListener('toggle', function () { pics.textContent = shut() ? 'Show all pictures' : 'Hide all pictures'; }); });
  }
  window.addEventListener('storage', draw);
  window.addEventListener('pageshow', draw);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) draw(); });
  draw();
})();
