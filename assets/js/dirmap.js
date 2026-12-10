/* The map layout for a state directory page: a list and a map that point at each other.
 *
 * finder.js owns what a typed place means and how businesses rank against it (window.RV_FINDER);
 * this file owns the list, the filters and the map. The region list lower on the page is static
 * HTML, so a reader without script still has every business.
 */
(function () {
  'use strict';
  var F = window.RV_FINDER;
  if (!F) return;
  var DATA = window['RV_LISTINGS_' + F.state] || [];
  var CO = window['RV_COORDS_' + F.state] || { city: {}, zip: {} };
  var PAGE = 20;

  function pick(user, kind, text) {
    var words = (text || '').toLowerCase().split(/\s+/).filter(Boolean);
    var rows = DATA.map(function (x, i) { return F.rowFor(x, i, user); }).filter(function (r) {
      var x = r.x;
      if (kind === 'e' && !x.e) return false;
      if (kind === 'r' && !x.r) return false;
      if (kind === 'mobile' && x.t === 'center') return false;
      if (kind === 'center' && x.t === 'mobile') return false;
      if (!words.length) return true;
      var hay = [x.n, x.c, (x.g || []).join(' '), x.spec || ''].join(' ').toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) > -1; });
    });
    F.rowFor(DATA[0] || {}, 0, user); // compare() ranks against the same reader
    return rows.sort(F.compare);
  }

  /* ONE BOX, THREE THINGS: a ZIP, a town, or a business. A ZIP or an exact town is a place. Then a
     name or tag that matches is a filter, so "boondock" is not read as Boonville. Anything else
     gets the resolver's best guess, including a town in another state. */
  function read(raw) {
    var q = String(raw || '').trim();
    if (!q) return { text: '' };
    var c = F.canon(q);
    var exact = /^\d{5}$/.test(q) || CO.city[c];
    if (!exact && pick(null, '', q).length) return { text: q.toLowerCase() };
    var got = F.resolve(q);
    if (got.u) return { user: got.u, text: '' };
    if (got.other) return { other: got.other, zip: got.r && got.r.zip, text: '', typed: got.typed };
    return { text: q.toLowerCase(), unknown: true };
  }

  window.RVDirMap = { pick: pick, read: read };

  var $ = function (id) { return document.getElementById(id); };
  var box = $('dm'), list = $('dm-res'), input = $('dm-q'), chips = $('dm-kind'),
    more = $('dm-more'), line = $('dm-note'), mapEl = $('dm-map');
  if (!box || !list || !input || !chips || !more || !line || !mapEl || !list.appendChild) return;

  var kind = '', user = null, text = '', shown = PAGE, view = [], map = null, marks = [];
  var KINDS = { mobile: 'Comes to you', center: 'Repair shop', both: 'Shop and mobile' };
  // tags that only repeat the kind or the emergency flag
  var DULL = /^(shop|mobile|center|mobile service|mobile rv repair|rv repair|mobile only|shop only|emergency)$/i;

  function el(tag, cls, str) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (str) n.textContent = str;
    return n;
  }
  function out(a, x, kindName) {
    a.setAttribute('data-lk', x.n);
    a.setAttribute('data-lk-st', F.state);
    a.setAttribute('data-lk-kind', kindName);
    return a;
  }
  function areas(x) {
    var a = (x.areas || []).map(F.title);
    return a.length ? 'Also serves ' + a.slice(0, 4).join(', ') + (a.length > 4 ? ' and ' + (a.length - 4) + ' more' : '') : '';
  }

  function card(r, i) {
    var x = r.x, li = el('li', 'dm-card');
    li.hidden = i >= shown;
    var head = el('div', 'dm-head');
    var name = el('button', 'dm-name', x.n);
    name.type = 'button';
    name.setAttribute('aria-pressed', 'false');
    head.appendChild(name);
    if (r.d != null) head.appendChild(el('span', 'dm-mi', r.d < 3 ? 'In your town' : Math.round(r.d) + ' mi'));
    li.appendChild(head);
    li.appendChild(el('p', 'dm-where', x.c));
    var tags = el('p', 'dm-tags');
    tags.appendChild(el('i', 'tg tg-fix', KINDS[x.t] || ''));
    if (user && r.serves && !(r.d != null && r.d < 3)) tags.appendChild(el('i', 'tg tg-ok', 'Serves your area'));
    if (x.e) tags.appendChild(el('i', 'tg tg-key', 'Emergency mobile repair'));
    if (x.r) tags.appendChild(el('i', 'tg tg-key', 'Roadside help'));
    (x.g || []).forEach(function (t) {
      if (!DULL.test(t)) tags.appendChild(el('i', 'tg', t.charAt(0).toUpperCase() + t.slice(1)));
    });
    li.appendChild(tags);
    if (x.spec) li.appendChild(el('p', 'dm-spec', x.spec));
    if (areas(x)) li.appendChild(el('p', 'dm-areas', areas(x)));
    li.appendChild(el('p', 'dm-desc', x.d));
    var acts = el('p', 'dm-acts');
    if (x.p) {
      var call = el('a', 'btn btn-primary btn-sm', 'Call ' + x.p);
      call.href = 'tel:' + String(x.p).replace(/[^0-9+]/g, '');
      acts.appendChild(out(call, x, 'tel'));
    }
    if (x.u) {
      var site = el('a', 'btn btn-gb btn-sm', 'Website');
      site.href = x.u; site.target = '_blank'; site.rel = 'noopener';
      acts.appendChild(out(site, x, 'site'));
    }
    li.appendChild(acts);
    if (x.seen) li.appendChild(el('p', 'dm-seen', 'Details checked ' + x.seen));
    li.addEventListener('click', function (e) {
      if (!(e.target.closest && e.target.closest('a'))) select(i, false);
    });
    return li;
  }

  function reveal(i) {
    if (i < shown) return;
    shown = i + 1;
    Array.prototype.forEach.call(list.children, function (li, k) { li.hidden = k >= shown; });
    more.hidden = shown >= view.length;
  }

  function select(i, scroll) {
    reveal(i);
    Array.prototype.forEach.call(list.children, function (li, k) {
      li.classList.toggle('on', k === i);
      var b = li.querySelector('.dm-name');
      if (b) b.setAttribute('aria-pressed', k === i ? 'true' : 'false');
    });
    marks.forEach(function (m) { m.getElement().classList.toggle('on', m.row === i); });
    var r = view[i];
    if (map && r.base) map.easeTo({ center: [r.base[1], r.base[0]], zoom: Math.max(map.getZoom(), 8) });
    if (scroll) list.children[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function pins() {
    marks.forEach(function (m) { m.remove(); });
    marks = [];
    if (!map) return;
    var taken = {};
    view.forEach(function (r, i) {
      if (!r.base) return;
      var key = r.base.join(), n = taken[key] = (taken[key] || 0) + 1, a = n * 2.4;
      var dot = el('button', 'dm-pin');
      dot.type = 'button';
      var m = new window.maplibregl.Marker({ element: dot,
        offset: n > 1 ? [Math.cos(a) * 14, Math.sin(a) * 14] : [0, 0] })
        .setLngLat([r.base[1], r.base[0]]).addTo(map);
      dot.setAttribute('aria-label', r.x.n);
      dot.title = r.x.n;
      m.row = i;
      dot.addEventListener('click', function (e) { e.stopPropagation(); select(i, true); });
      marks.push(m);
    });
  }

  function say(msg) {
    var n = view.length + (view.length === 1 ? ' business' : ' businesses');
    line.textContent = msg || n + (user ? ', nearest to ' + user.label + ' first' : '');
  }

  function draw(msg) {
    shown = PAGE;
    view = pick(user, kind, text);
    list.textContent = '';
    view.forEach(function (r, i) { list.appendChild(card(r, i)); });
    more.hidden = shown >= view.length;
    say(msg);
    pins();
  }

  function fly() {
    if (map && user) map.easeTo({ center: [user.ll[1], user.ll[0]], zoom: 8 });
  }

  function search(final) {
    var got = read(input.value);
    if (got.other) {
      // only a finished entry leaves the page; half a word must not
      if (final) {
        line.textContent = '"' + got.typed + '" is in ' + got.other.code + '. Opening that directory.';
        window.location.href = window.RV_LOCATE_URL(got.other, got.zip);
      }
      return;
    }
    user = got.user || null;
    text = got.text;
    draw(got.unknown && final ? 'We could not place that. Try a town, a 5-digit ZIP or a business name.' : '');
    fly();
  }

  chips.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    kind = b.getAttribute('data-k');
    Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    draw();
  });
  input.addEventListener('input', function () { search(false); });
  input.addEventListener('change', function () { search(true); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); search(true); } });
  more.addEventListener('click', function () {
    var from = shown;
    shown += PAGE;
    Array.prototype.forEach.call(list.children, function (li, k) { li.hidden = k >= shown; });
    more.hidden = shown >= view.length;
    var next = list.children[from] && list.children[from].querySelector('.dm-name');
    if (next) next.focus();
  });
  var use = $('dm-use');
  if (use) use.addEventListener('click', function () {
    if (!navigator.geolocation) { say('This browser cannot share a location. Type a town or ZIP instead.'); return; }
    say('Asking your device for a location...');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var ll = [pos.coords.latitude, pos.coords.longitude], t = F.nearestTown(ll);
      user = { ll: ll, label: t ? F.title(t) : 'you', town: t || '' };
      text = ''; input.value = '';
      draw();
      fly();
    }, function () { say('We could not get a location. Type a town or ZIP instead.'); },
    { timeout: 10000, maximumAge: 600000 });
  });

  box.classList.add('dm-live');
  var pre = null;
  try { pre = new URLSearchParams(window.location.search).get('loc'); } catch (e) { pre = null; }
  if (pre) { input.value = pre; search(true); } else draw();

  /* THE MAP IS A GUEST. The list works before it arrives and without it. */
  function noMap() { box.classList.add('dm-nomap'); }
  /* THE STATE LINE, so the reader can see where this page's listings stop. A missing file only
     means no line. */
  function outline() {
    var ink = window.getComputedStyle(mapEl).getPropertyValue('--tint-ink').trim();
    map.addSource('state', { type: 'geojson', data: 'assets/geo/' + F.state.toLowerCase() + '.json' });
    map.addLayer({ id: 'state-line', type: 'line', source: 'state',
      layout: { 'line-join': 'round' },
      paint: { 'line-color': ink, 'line-width': 2 } });
  }
  function startMap() {
    if (!window.maplibregl) return noMap();
    try {
      map = new window.maplibregl.Map({
        container: mapEl, style: 'https://tiles.openfreemap.org/styles/positron',
        bounds: [[-124.4, 32.6], [-114.2, 42]], fitBoundsOptions: { padding: 24 },
        attributionControl: { compact: true },
        cooperativeGestures: !!(window.matchMedia && window.matchMedia('(max-width:840px)').matches),
      });
    } catch (e) { return noMap(); }
    map.addControl(new window.maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', outline);
    pins();
    fly();
  }
  if (document.head && document.head.appendChild) {
    var LIB = 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.';
    var css = el('link');
    css.rel = 'stylesheet'; css.href = LIB + 'css';
    var js = el('script');
    js.src = LIB + 'js'; js.onload = startMap; js.onerror = noMap;
    document.head.appendChild(css);
    document.head.appendChild(js);
  }
})();
