/* The directory map: one list and one map for the whole country, on the hub and on every state page.
 *
 * A state page opens on its state, the hub on the country. Picking a state, or typing a town or ZIP,
 * loads that state's files (and its neighbours', because "nearby" does not stop at a state line).
 * Local businesses come first as full cards; everything else is a row that opens to the same detail.
 * locate.js owns what a typed place means; finder.js owns the click counting. The region list lower
 * on a state page is static HTML, so a reader without script still has every business.
 */
(function () {
  'use strict';
  var STATES = window.RV_DIR_STATES || [];
  var PAGE = 20, LOCAL_MILES = 3, ACROSS_MILES = 150;
  var USA = [[-125, 24], [-66, 50]];

  function stateOf(code) {
    return STATES.filter(function (s) { return s.c === code; })[0] || null;
  }
  // the same form scripts/build-coords.py keys its tables by
  function canon(s) {
    return String(s || '').trim().toLowerCase()
      .normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[.,']/g, '').replace(/^st\s+/, 'saint ').replace(/^mt\s+/, 'mount ')
      .replace(/\s+/g, ' ').trim();
  }
  function title(s) { return String(s).replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }); }
  function miles(a, b) {
    var rad = Math.PI / 180;
    var s1 = Math.sin((b[0] - a[0]) * rad / 2), s2 = Math.sin((b[1] - a[1]) * rad / 2);
    var h = s1 * s1 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * s2 * s2;
    return 7917.6 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function listings(code) { return window['RV_LISTINGS_' + code] || []; }
  function coords(code) { return window['RV_COORDS_' + code] || { city: {}, zip: {} }; }

  /* Every business of the given states that passes the filters, best first. With a reader's point,
     those in or serving their town lead, then the rest by distance; another state's business is
     only listed within ACROSS_MILES of them or when it names their town. */
  function pick(codes, user, kind, text) {
    var words = (text || '').toLowerCase().split(/\s+/).filter(Boolean);
    var rows = [];
    codes.forEach(function (code) {
      var co = coords(code);
      listings(code).forEach(function (x) {
        if (kind === 'e' && !x.e) return;
        if (kind === 'r' && !x.r) return;
        if (kind === 'mobile' && x.t === 'center') return;
        if (kind === 'center' && x.t === 'mobile') return;
        if (words.length) {
          var hay = [x.n, x.c, (x.g || []).join(' '), x.spec || ''].join(' ').toLowerCase();
          if (!words.every(function (w) { return hay.indexOf(w) > -1; })) return;
        }
        var base = x.base ? co.city[x.base] || null : null;
        var d = base && user ? miles(user.ll, base) : null;
        var home = !!user && code === user.st;
        var serves = home && (x.areas || []).indexOf(user.town) > -1;
        if (d != null && (d < LOCAL_MILES || (x.radius && d <= x.radius))) serves = true;
        if (user && !home && !serves && !(d != null && d <= ACROSS_MILES)) return;
        rows.push({ x: x, st: code, base: base, d: d, serves: serves, i: rows.length });
      });
    });
    var far = function (r) { return r.d == null ? 1e9 : r.d; };
    return rows.sort(function (a, b) {
      if (!user) return (a.base ? 0 : 1) - (b.base ? 0 : 1) || a.i - b.i;
      return (a.serves ? 0 : 1) - (b.serves ? 0 : 1) || far(a) - far(b) || a.i - b.i;
    });
  }

  /* ONE BOX, THREE THINGS: a ZIP, a town, or a business. A ZIP or an exact town is a place. Then a
     name or tag that matches is a filter, so "boondock" is not read as Boonville. Only a finished
     entry that matches no business takes the resolver's best guess. */
  function read(raw, current, named, final) {
    var q = String(raw || '').trim();
    if (!q) return { text: '' };
    var got = window.RV_LOCATE ? window.RV_LOCATE(q, { prefer: current || '' }) : null;
    var m = got && got.matches[0];
    var place = m && { st: m.code, name: m.name, zip: got.zip || (/^\d{5}$/.test(q) ? q : '') };
    var typed = canon(q.replace(/[, ]+[A-Za-z]{2}$/, ''));
    if (place && (/^\d{5}$/.test(q) || canon(m.name) === typed)) return { place: place, text: '' };
    if (named(q.toLowerCase())) return { text: q.toLowerCase() };
    if (place && final) return { place: place, text: '' };
    return { text: q.toLowerCase() };
  }

  /* The point a resolved place sorts from, once that state's coordinate table is in. */
  function point(place) {
    var co = coords(place.st), name = canon(place.name);
    var ll = (place.zip && co.zip[place.zip]) || co.city[name];
    if (!ll) {
      var near = Object.keys(co.city).filter(function (k) { return k.indexOf(name) === 0; }).sort();
      if (near.length) ll = co.city[near[0]];
    }
    return ll ? { st: place.st, ll: ll, town: name, label: (place.zip || place.name) + ', ' + place.st } : null;
  }

  window.RVDirMap = { pick: pick, read: read, point: point };

  var $ = function (id) { return document.getElementById(id); };
  var box = $('dm'), list = $('dm-res'), input = $('dm-q'), chips = $('dm-kind'),
    more = $('dm-more'), line = $('dm-note'), mapEl = $('dm-map'), sel = $('dm-state');
  if (!box || !list || !input || !chips || !more || !line || !mapEl || !sel || !list.appendChild) return;

  var home = (document.body.getAttribute('data-state') || '').toUpperCase();
  var current = home, kind = '', user = null, text = '', shown = PAGE, seq = 0;
  var view = [], cards = [], map = null, marks = [];
  var CLUSTER_PX = 40;   // screen distance inside which pins merge into one count
  var CLUSTER_OFF = 13;  // at this zoom and closer, every business keeps its own pin
  var KINDS = { mobile: 'Comes to you', center: 'Repair shop', both: 'Shop and mobile' };
  // tags that only repeat the kind or the emergency flag
  var DULL = /^(shop|mobile|center|mobile service|mobile rv repair|rv repair|mobile only|shop only|emergency)$/i;

  /* ---------- loading a state ---------- */
  var asked = {};
  function script(src) {
    if (!asked[src]) {
      asked[src] = new Promise(function (done) {
        var s = document.createElement('script');
        s.src = src;
        s.onload = done;
        s.onerror = function () { asked[src] = null; done(); };
        document.head.appendChild(s);
      });
    }
    return asked[src];
  }
  function load(codes) {
    var jobs = [];
    codes.forEach(function (c) {
      var lc = c.toLowerCase();
      if (!window['RV_COORDS_' + c]) jobs.push(script('assets/js/coords-' + lc + '.js'));
      if (!window['RV_LISTINGS_' + c]) jobs.push(script('assets/js/listings/listings-' + lc + '.js'));
    });
    return Promise.all(jobs);
  }
  function around(code) {
    var s = stateOf(code);
    return code ? [code].concat(s ? s.a : []) : [];
  }
  // what the list covers: the reader's surroundings, one state, or (for a name search) all of them
  function scope() {
    if (user) return around(user.st);
    if (current) return [current];
    return text ? STATES.map(function (s) { return s.c; }) : [];
  }

  /* ---------- cards ---------- */
  function el(tag, cls, str) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (str) n.textContent = str;
    return n;
  }
  function out(a, r, kindName) {
    a.setAttribute('data-lk', r.x.n);
    a.setAttribute('data-lk-st', r.st);
    a.setAttribute('data-lk-kind', kindName);
    return a;
  }
  function mileage(r) { return r.d == null ? '' : r.d < LOCAL_MILES ? 'In your town' : Math.round(r.d) + ' mi'; }

  // everything a business can tell us, in one order on every card
  function detail(into, r) {
    var x = r.x;
    var tags = el('p', 'dm-tags');
    tags.appendChild(el('i', 'tg tg-fix', KINDS[x.t] || ''));
    if (r.serves && !(r.d != null && r.d < LOCAL_MILES)) tags.appendChild(el('i', 'tg tg-ok', 'Serves your area'));
    if (x.e) tags.appendChild(el('i', 'tg tg-key', 'Emergency mobile repair'));
    if (x.r) tags.appendChild(el('i', 'tg tg-key', 'Roadside help'));
    (x.g || []).forEach(function (t) {
      if (!DULL.test(t)) tags.appendChild(el('i', 'tg', t.charAt(0).toUpperCase() + t.slice(1)));
    });
    into.appendChild(tags);
    (x.ph || []).forEach(function (src) {
      var img = el('img', 'dm-photo');
      img.src = src;
      img.alt = 'Photo supplied by ' + x.n;
      img.loading = 'lazy';
      img.width = 960;
      img.height = 540;
      into.appendChild(img);
    });
    if (x.spec) into.appendChild(el('p', 'dm-spec', x.spec));
    into.appendChild(el('p', 'dm-desc', x.d));
    if (x.areas && x.areas.length) into.appendChild(el('p', 'dm-areas', 'Also serves ' + x.areas.map(title).join(', ')));
    var acts = el('p', 'dm-acts');
    if (x.p) {
      var call = el('a', 'btn btn-primary btn-sm', 'Call ' + x.p);
      call.href = 'tel:' + String(x.p).replace(/[^0-9+]/g, '');
      acts.appendChild(out(call, r, 'tel'));
    }
    if (x.u) {
      var site = el('a', 'btn btn-gb btn-sm', 'Website');
      site.href = x.u; site.target = '_blank'; site.rel = 'noopener';
      acts.appendChild(out(site, r, 'site'));
    }
    into.appendChild(acts);
    if (x.seen) into.appendChild(el('p', 'dm-seen', 'Details checked ' + x.seen));
  }

  function card(r, i) {
    var x = r.x, big = r.serves, li = el('li', 'dm-card ' + (big ? 'dm-big' : 'dm-small'));
    var where = x.c + (user && r.st !== user.st ? ' (' + r.st + ')' : '');
    if (big) {
      var head = el('div', 'dm-head');
      var name = el('button', 'dm-name', x.n);
      name.type = 'button';
      head.appendChild(name);
      head.appendChild(el('span', 'dm-mi', mileage(r)));
      li.appendChild(head);
      li.appendChild(el('p', 'dm-where', where));
      detail(li, r);
      li.addEventListener('click', function (e) {
        if (!(e.target.closest && e.target.closest('a'))) select(i, false);
      });
    } else {
      var box_ = el('details', 'dm-more-info'), sum = el('summary');
      var top = el('span', 'dm-head');
      top.appendChild(el('span', 'dm-name', x.n));
      top.appendChild(el('span', 'dm-mi', mileage(r)));
      sum.appendChild(top);
      sum.appendChild(el('span', 'dm-where', where));
      box_.appendChild(sum);
      detail(box_, r);
      li.appendChild(box_);
      sum.addEventListener('click', function () { if (!box_.open) select(i, false); });
    }
    return li;
  }

  function paged() {
    cards.forEach(function (li, k) { li.hidden = k >= shown; });
    more.hidden = shown >= view.length;
  }
  function reveal(i) { if (i >= shown) { shown = i + 1; paged(); } }

  function select(i, fromPin) {
    reveal(i);
    cards.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    marks.forEach(function (m) { m.getElement().classList.toggle('on', m.row === i); });
    var r = view[i];
    if (map && r.base) map.easeTo({ center: [r.base[1], r.base[0]], zoom: Math.max(map.getZoom(), 8) });
    if (fromPin) {
      var d = cards[i].querySelector('details');
      if (d) d.open = true;
      cards[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  /* ---------- map ---------- */
  function pins() {
    marks.forEach(function (m) { m.remove(); });
    marks = [];
    if (!map) return;
    function mark(dot, lnglat, offset) {
      var m = new window.maplibregl.Marker({ element: dot, offset: offset || [0, 0] }).setLngLat(lnglat).addTo(map);
      marks.push(m);
      return m;
    }
    // the whole country: one count per state
    if (!current && !user && !text) {
      STATES.forEach(function (s) {
        var b = el('button', 'dm-count', String(s.k));
        b.type = 'button';
        mark(b, [(s.b[0] + s.b[2]) / 2, (s.b[1] + s.b[3]) / 2]);
        b.setAttribute('aria-label', s.n + ', ' + s.k + ' businesses');
        b.title = s.n;
        b.addEventListener('click', function (e) { e.stopPropagation(); choose(s.c); });
      });
      return;
    }
    // ZOOMED IN (CLUSTER_OFF and closer) every business keeps its own pin. Duplicates at one
    // address fan out in a ring so each one can be tapped.
    if (map.getZoom() >= CLUSTER_OFF) {
      var taken = {};
      view.forEach(function (r, i) {
        if (!r.base) return;
        var key = r.base.join(), n = taken[key] = (taken[key] || 0) + 1, a = n * 2.4;
        var dot = el('button', 'dm-pin');
        dot.type = 'button';
        var m = mark(dot, [r.base[1], r.base[0]], n > 1 ? [Math.cos(a) * 24, Math.sin(a) * 24] : null);
        dot.setAttribute('aria-label', r.x.n);
        dot.title = r.x.n;
        m.row = i;
        dot.addEventListener('click', function (e) { e.stopPropagation(); select(i, true); });
      });
      return;
    }
    // ZOOMED OUT, pins that would sit on top of each other become one counted bubble. Walk the
    // businesses in order: each one still unplaced starts a group and takes every other unplaced
    // business within CLUSTER_PX of it. Bubbles are CLUSTER_PX apart, so none of them overlap.
    var pts = [];
    view.forEach(function (r, i) {
      if (r.base) pts.push({ i: i, r: r, p: map.project([r.base[1], r.base[0]]) });
    });
    var placed = {};
    pts.forEach(function (seed) {
      if (placed[seed.i]) return;
      var group = [];
      pts.forEach(function (b) {
        if (placed[b.i]) return;
        var dx = b.p.x - seed.p.x, dy = b.p.y - seed.p.y;
        if (dx * dx + dy * dy < CLUSTER_PX * CLUSTER_PX) { placed[b.i] = true; group.push(b); }
      });
      if (group.length === 1) {
        var dot = el('button', 'dm-pin');
        dot.type = 'button';
        var m = mark(dot, [seed.r.base[1], seed.r.base[0]]);
        dot.setAttribute('aria-label', seed.r.x.n);
        dot.title = seed.r.x.n;
        m.row = seed.i;
        dot.addEventListener('click', function (e) { e.stopPropagation(); select(seed.i, true); });
        return;
      }
      var b = el('button', 'dm-count', String(group.length));
      b.type = 'button';
      mark(b, [seed.r.base[1], seed.r.base[0]]);
      b.setAttribute('aria-label', group.length + ' businesses here. Zoom in to see each one.');
      b.title = group.length + ' businesses here';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var lng = 0, lat = 0;
        group.forEach(function (g) { lng += g.r.base[1]; lat += g.r.base[0]; });
        map.easeTo({ center: [lng / group.length, lat / group.length], zoom: Math.min(CLUSTER_OFF, map.getZoom() + 2) });
      });
    });
  }

  function camera() {
    if (!map) return;
    var s = current && stateOf(current);
    if (user) map.easeTo({ center: [user.ll[1], user.ll[0]], zoom: 8 });
    else map.fitBounds(s ? [[s.b[0], s.b[1]], [s.b[2], s.b[3]]] : USA, { padding: 24 });
    outline();
  }

  /* THE STATE LINE, so the reader can see which state they are looking at. A missing file only
     means no line. */
  function outline() {
    if (!map || !map.getSource) return;
    var src = map.getSource('state');
    if (src) src.setData(current ? 'assets/geo/' + current.toLowerCase() + '.json'
      : { type: 'FeatureCollection', features: [] });
  }

  /* ---------- drawing ---------- */
  function group(label) { list.appendChild(el('li', 'dm-group', label)); }

  function say(msg) {
    if (msg) { line.textContent = msg; return; }
    if (!current && !user && !text) { line.textContent = 'Pick a state on the map, or type your town or ZIP.'; return; }
    var n = view.length + (view.length === 1 ? ' business' : ' businesses');
    var s = current && stateOf(current);
    line.textContent = n + (user ? ', nearest to ' + user.label + ' first' : s ? ' in ' + s.n : '');
  }

  function draw(msg) {
    var mine = ++seq, codes = scope();
    line.textContent = 'Loading...';
    return load(codes).then(function () {
      if (mine !== seq) return;
      view = pick(codes, user, kind, text);
      shown = PAGE;
      list.textContent = '';
      cards = [];
      var near = user && view.length && view[0].serves;
      view.forEach(function (r, i) {
        if (near && i === 0) group('Near ' + user.label);
        if (near && !r.serves && view[i - 1].serves) group('Nearby');
        cards.push(card(r, i));
        list.appendChild(cards[i]);
      });
      paged();
      say(msg);
      pins();
    });
  }

  function choose(code) {
    current = code;
    user = null;
    text = '';
    input.value = '';
    sel.value = code;
    camera();
    draw();
  }

  function named(q) {
    return pick(scope().length ? scope() : (current ? [current] : []), null, '', q).length > 0;
  }

  function search(final) {
    var got = read(input.value, current, named, final);
    if (got.place) {
      var mine = ++seq;
      load(around(got.place.st)).then(function () {
        if (mine !== seq) return;
        var u = point(got.place);
        user = u; text = '';
        current = got.place.st;
        sel.value = current;
        camera();
        draw(u ? '' : 'We could not place that on the map. Showing the whole state.');
      });
      return;
    }
    user = null;
    text = got.text;
    camera();
    draw();
  }

  STATES.forEach(function (s) {
    var o = el('option', '', s.n);
    o.value = s.c;
    sel.appendChild(o);
  });
  sel.value = current;
  sel.addEventListener('change', function () { choose(sel.value); });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    kind = b.getAttribute('data-k');
    Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    draw();
  });
  var timer = 0;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { search(false); }, 300);
  });
  function finish() { clearTimeout(timer); search(true); }
  input.addEventListener('change', finish);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); finish(); } });
  more.addEventListener('click', function () {
    var from = shown;
    shown += PAGE;
    paged();
    var next = cards[from] && cards[from].querySelector('summary, .dm-name');
    if (next) next.focus();
  });
  var use = $('dm-use');
  if (use) use.addEventListener('click', function () {
    if (!navigator.geolocation) { say('This browser cannot share a location. Type a town or ZIP instead.'); return; }
    say('Asking your device for a location...');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var ll = [pos.coords.latitude, pos.coords.longitude];
      // the states whose box holds the point; the nearest known town among them says which one
      var codes = STATES.filter(function (s) {
        return ll[1] >= s.b[0] && ll[1] <= s.b[2] && ll[0] >= s.b[1] && ll[0] <= s.b[3];
      }).map(function (s) { return s.c; });
      load(codes).then(function () {
        var best = null;
        codes.forEach(function (c) {
          var city = coords(c).city;
          Object.keys(city).forEach(function (t) {
            var d = miles(ll, city[t]);
            if (!best || d < best.d) best = { d: d, st: c, town: t };
          });
        });
        if (!best) { say('We could not place you in the United States. Type a town or ZIP instead.'); return; }
        user = { st: best.st, ll: ll, town: best.town, label: title(best.town) + ', ' + best.st };
        current = best.st; sel.value = current; text = ''; input.value = '';
        camera();
        draw();
      });
    }, function () { say('We could not get a location. Type a town or ZIP instead.'); },
    { timeout: 10000, maximumAge: 600000 });
  });

  box.classList.add('dm-live');
  var pre = null;
  try { pre = new URLSearchParams(window.location.search).get('loc'); } catch (e) { pre = null; }
  if (pre) { input.value = pre; search(true); } else draw();

  /* THE MAP IS A GUEST. The list works before it arrives and without it. */
  function noMap() { box.classList.add('dm-nomap'); }
  function startMap() {
    if (!window.maplibregl) return noMap();
    var s = current && stateOf(current);
    try {
      map = new window.maplibregl.Map({
        container: mapEl, style: 'https://tiles.openfreemap.org/styles/positron',
        bounds: s ? [[s.b[0], s.b[1]], [s.b[2], s.b[3]]] : USA, fitBoundsOptions: { padding: 24 },
        attributionControl: { compact: true },
        cooperativeGestures: !!(window.matchMedia && window.matchMedia('(max-width:840px)').matches),
      });
    } catch (e) { return noMap(); }
    map.addControl(new window.maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('zoomend', function () { pins(); });
    map.on('load', function () {
      var ink = window.getComputedStyle(mapEl).getPropertyValue('--tint-ink').trim();
      map.addSource('state', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'state-line', type: 'line', source: 'state',
        layout: { 'line-join': 'round' },
        paint: { 'line-color': ink, 'line-width': 2 } });
      outline();
    });
    pins();
    if (user) camera();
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
