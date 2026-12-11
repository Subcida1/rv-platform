/* The directory map: one list and one map for the whole country, on the hub and on every state page.
 *
 * A state page opens on its state, the hub on the country. Picking a state, or typing a town or ZIP,
 * loads that state's files (and its neighbours', because "nearby" does not stop at a state line).
 * The businesses sit in a card grid under the map, local ones first. Moving the map by hand lists
 * what is in view.
 * locate.js owns what a typed place means; finder.js owns the click counting. The region list lower
 * on a state page is static HTML, so a reader without script still has every business.
 */
(function () {
  'use strict';
  var STATES = window.RV_DIR_STATES || [];
  var MAX_PHOTOS = 5, PAGE = 12, MAX_VIEW_STATES = 12, LOCAL_MILES = 3, ACROSS_MILES = 150;
  var USA = [[-125, 24], [-66, 50]];
  var CLUSTER_PX = 40;   // screen distance inside which pins merge into one count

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

  /* WHAT THE MAP MAY CLAIM. A solid pin only for a shop we have coordinates for; any other shop is
     "somewhere in town"; a mobile business comes to the reader, so it gets a faded square at its
     home town, there to be found and never mistaken for a shop. */
  function markerKind(x) { return x.t === 'mobile' ? 'mobile' : x.ll ? 'shop' : 'approx'; }
  function directions(x) {
    return x.t === 'mobile' || !x.addr ? ''
      : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(x.n + ', ' + x.addr);
  }

  // the towns a business that travels works in: home first, then each it names, as far as we know them
  function served(x, co) {
    var seen = {};
    return [x.base].concat(x.areas || []).filter(function (t) {
      if (!t || !co.city[t] || seen[t]) return false;
      seen[t] = true;
      return true;
    }).map(function (t) { return co.city[t]; });
  }

  // [[west, south], [east, north]] around [lat, lon] points, when there is more than one to show
  function bounds(pts) {
    if (pts.length < 2) return null;
    var lat = pts.map(function (p) { return p[0]; }), lng = pts.map(function (p) { return p[1]; });
    return [[Math.min.apply(null, lng), Math.min.apply(null, lat)],
      [Math.max.apply(null, lng), Math.max.apply(null, lat)]];
  }

  /* HOW FAR THEY GO, as one circle: the distance their own text gives, else out to the farthest
     town they name. Held under a ceiling so one distant town cannot cover the map. */
  var STATED = [/\b(\d{2,3})[- ]miles?\s+(?:standard\s+)?(?:radius|service area)/i,
    /\b(?:within|up to)\s+(?:a\s+)?(\d{2,3})\s+miles/i, /\b(\d{2,3})\s+miles in any direction/i];
  var ALONE_MILES = 8, FAR_MILES = 75;
  function reach(x, co) {
    if (x.t === 'center') return null;
    var text = (x.spec || '') + ' ' + (x.d || ''), said = x.radius || 0;
    STATED.forEach(function (re) {
      var m = !said && re.exec(text);
      if (m) said = +m[1];
    });
    if (said) return { miles: said, stated: true };
    var home = x.base && co.city[x.base], out = ALONE_MILES;
    if (home) served(x, co).forEach(function (p) { out = Math.max(out, miles(home, p)); });
    return { miles: Math.min(Math.round(out), FAR_MILES), stated: false };
  }
  // a circle on the ground as [lng, lat] points, so it stays true to size at every zoom
  function ring(ll, radius) {
    var pts = [], dLat = radius / 69.1, dLng = dLat / Math.cos(ll[0] * Math.PI / 180);
    for (var i = 0; i <= 64; i++) {
      var a = (i % 64) / 64 * 2 * Math.PI;
      pts.push([ll[1] + dLng * Math.sin(a), ll[0] + dLat * Math.cos(a)]);
    }
    return pts;
  }
  // the open business's circle, centred on where it works from
  function circleOf(r) {
    var got = r.base && reach(r.x, coords(r.st));
    return got ? ring(r.base, got.miles) : null;
  }

  /* Points close enough on screen share a bubble: shops with shops, mobile with mobile, so a
     mobile business is never hidden in a shop count. The open business always stands alone. */
  function cluster(pts, openId) {
    var placed = {}, groups = [];
    var away = function (b) { return markerKind(b.r.x) === 'mobile'; };
    var alone = function (b) { return !!openId && b.r.x.id === openId; };
    pts.forEach(function (seed, s) {
      if (placed[s]) return;
      var group = [];
      pts.forEach(function (b, k) {
        if (placed[k]) return;
        var dx = b.p.x - seed.p.x, dy = b.p.y - seed.p.y;
        var joins = k === s || (!alone(seed) && !alone(b) && away(b) === away(seed)
          && dx * dx + dy * dy < CLUSTER_PX * CLUSTER_PX);
        if (joins) { placed[k] = true; group.push(b); }
      });
      groups.push(group);
    });
    return groups;
  }

  // two shapes: a building (dotted when we do not know which one) and a van
  var BLOCK = 'M3 22V3h18v19h-6v-5H9v5z';   // flat roof: a business, not a house
  function icon(what) {
    var open = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="';
    if (what === 'mobile') {
      return open + 'dm-van"><path d="M1 5h13.5l5.5 5.5 3 1V18h-2.6a3 3 0 0 0-5.8 0H9.4a3 3 0 0 0-5.8 0H1zm13.5 2.5v4h4z" fill-rule="evenodd"/>'
        + '<circle cx="6.5" cy="18.5" r="2.2"/><circle cx="17.5" cy="18.5" r="2.2"/></svg>';
    }
    if (what === 'approx') {
      return open + 'dm-building dm-dotted"><path d="' + BLOCK + '" stroke-width="2" stroke-dasharray="3 2"/></svg>';
    }
    return open + 'dm-building"><path d="' + BLOCK + 'M7 6v3h3V6zm7 0v3h3V6zM7 11v3h3v-3zm7 0v3h3v-3z" fill-rule="evenodd"/></svg>';
  }

  // what a listing is, in the map's own symbols; a shop that also travels is both
  function badges(x) { return x.t === 'both' ? [markerKind(x), 'mobile'] : [markerKind(x)]; }

  // the nearest nudge from where a marker wants to sit to where it covers no other one
  function clearSpot(p, placed, want) {
    var free = function (o) {
      return !placed.some(function (q) { return Math.abs(p.x + o[0] - q.x) < 40 && Math.abs(p.y + o[1] - q.y) < 36; });
    };
    if (free(want)) return want;
    for (var r = 36; r <= 144; r += 18) {
      for (var i = 0; i < 12; i++) {
        var a = Math.PI / 4 + i / 12 * 2 * Math.PI;
        var o = [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
        if (free(o)) return o;
      }
    }
    return want;
  }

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
        var base = x.ll || (x.base ? co.city[x.base] || null : null);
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

  /* What the map is showing: the businesses inside its box, nearest to the reader (or else to the
     middle of the map) first. A business with no home town has no place on a map. */
  function within(codes, box, user, kind, text) {
    var mid = [(box[1] + box[3]) / 2, (box[0] + box[2]) / 2];
    var rows = pick(codes, null, kind, text).filter(function (r) {
      return r.base && r.base[1] >= box[0] && r.base[1] <= box[2] && r.base[0] >= box[1] && r.base[0] <= box[3];
    });
    rows.forEach(function (r) {
      r.d = user ? miles(user.ll, r.base) : null;
      r.serves = !!user && r.d < LOCAL_MILES;
      r.from = miles(user ? user.ll : mid, r.base);
    });
    return rows.sort(function (a, b) { return a.from - b.from || a.i - b.i; });
  }
  function boxed(box) {
    return STATES.filter(function (s) {
      return s.b[0] <= box[2] && s.b[2] >= box[0] && s.b[1] <= box[3] && s.b[3] >= box[1];
    }).map(function (s) { return s.c; });
  }

  window.RVDirMap = { pick: pick, read: read, point: point, within: within, boxed: boxed,
    markerKind: markerKind, directions: directions, served: served, bounds: bounds, reach: reach, ring: ring,
    cluster: cluster, icon: icon, badges: badges, clearSpot: clearSpot };

  var $ = function (id) { return document.getElementById(id); };
  var box = $('dm'), list = $('dm-res'), input = $('dm-q'), chips = $('dm-kind'),
    more = $('dm-more'), line = $('dm-note'), mapEl = $('dm-map'), sel = $('dm-state');
  if (!box || !list || !input || !chips || !more || !line || !mapEl || !sel || !list.appendChild) return;

  var home = (document.body.getAttribute('data-state') || '').toUpperCase();
  var current = home, kind = '', user = null, text = '', shown = PAGE, seq = 0;
  var view = [], cards = [], map = null, marks = [];
  var area = null, touched = false;   // the map box being listed; whether the reader has acted
  var opened = '', linked = '';       // the profile showing; a search result to put first
  var CLUSTER_OFF = 13;  // at this zoom and closer, every business keeps its own pin
  var KINDS = { mobile: 'Comes to you', center: 'Repair shop', both: 'Shop and mobile' };
  // tags that only repeat the kind or the emergency flag
  var DULL = /^(shop|mobile|center|mobile service|mobile rv repair|rv repair|rv repair shop|mobile only|shop only|emergency)$/i;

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

  // a short card that opens in place into the business's whole profile
  function card(r, i) {
    var x = r.x, li = el('li', 'dm-card');
    var where = x.c + (user && r.st !== user.st ? ' (' + r.st + ')' : '');
    var head = el('div', 'dm-head');
    var name = el('button', 'dm-name', x.n);
    name.type = 'button';
    name.setAttribute('aria-expanded', 'false');
    var who = el('div', 'dm-who');
    who.appendChild(name);
    var line = el('p', 'dm-where', [KINDS[x.t], where, mileage(r)].filter(Boolean).join(' \u00b7 '));
    line.insertAdjacentHTML('afterbegin', badges(x).map(icon).join(''));
    who.appendChild(line);
    if (x.addr) who.appendChild(el('p', 'dm-where dm-addr', x.addr));
    head.appendChild(who);
    if (x.ph && x.ph.length) head.appendChild(photo(x, x.ph[0], 'dm-thumb'));
    li.appendChild(head);

    var tags = el('p', 'dm-tags');
    if (r.serves && !(r.d != null && r.d < LOCAL_MILES)) tags.appendChild(el('i', 'tg tg-ok', 'Serves your area'));
    if (x.e) tags.appendChild(el('i', 'tg tg-key', 'Emergency mobile repair'));
    if (x.r) tags.appendChild(el('i', 'tg tg-key', 'Roadside help'));
    (x.g || []).forEach(function (t) {
      if (!DULL.test(t)) tags.appendChild(el('i', 'tg', t.charAt(0).toUpperCase() + t.slice(1)));
    });
    if (tags.firstChild) li.appendChild(tags);
    li.appendChild(el('p', 'dm-desc', about(x)));

    var acts = el('p', 'dm-acts');
    var route = directions(x);
    if (route) {
      var go_ = el('a', 'btn btn-primary btn-sm', 'Directions');
      go_.href = route; go_.target = '_blank'; go_.rel = 'noopener';
      acts.appendChild(go_);
    }
    if (x.p) {
      var call = el('a', 'btn ' + (route ? 'btn-gb' : 'btn-primary') + ' btn-sm', 'Call ' + x.p);
      call.href = 'tel:' + String(x.p).replace(/[^0-9+]/g, '');
      acts.appendChild(out(call, r, 'tel'));
    }
    if (x.u) {
      var site = el('a', 'btn btn-gb btn-sm', 'Website');
      site.href = x.u; site.target = '_blank'; site.rel = 'noopener';
      acts.appendChild(out(site, r, 'site'));
    }
    li.appendChild(acts);
    li.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a, .dm-profile, .dm-close')) return;
      if (li.classList.contains('open') && e.target.closest && e.target.closest('.dm-name')) return shut();
      if (!li.classList.contains('open')) select(i, false);
    });
    return li;
  }
  function about(x) {
    var lead = x.spec ? String(x.spec).replace(/\.?$/, '. ') : '';
    return lead + (x.d || '');
  }
  function photo(x, src, cls) {
    var img = el('img', cls);
    img.src = src;
    img.alt = 'Photo supplied by ' + x.n;
    img.loading = 'lazy';
    img.width = 960;
    img.height = 540;
    return img;
  }

  /* ---------- the open profile ---------- */
  function profile(r) {
    var x = r.x, box_ = el('div', 'dm-profile');
    var shots = (x.ph || []).slice(0, MAX_PHOTOS);
    if (shots.length) {
      var gallery = el('div', 'dm-gallery');
      var main = photo(x, shots[0], 'dm-photo');
      gallery.appendChild(main);
      if (shots.length > 1) {
        var strip = el('div', 'dm-strip');
        shots.forEach(function (src, k) {
          var b = el('button', 'dm-shot');
          b.type = 'button';
          b.setAttribute('aria-label', 'Photo ' + (k + 1) + ' of ' + shots.length);
          b.setAttribute('aria-pressed', k ? 'false' : 'true');
          b.appendChild(photo(x, src, ''));
          b.addEventListener('click', function () {
            main.src = src;
            Array.prototype.forEach.call(strip.children, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          });
          strip.appendChild(b);
        });
        gallery.appendChild(strip);
      }
      box_.appendChild(gallery);
    }
    var info = el('div', 'dm-about');
    info.appendChild(el('p', 'dm-full', about(x)));
    if (x.areas && x.areas.length) {
      info.appendChild(el('h3', 'dm-sub', 'Service area'));
      info.appendChild(el('p', 'dm-areas', x.areas.map(title).join(', ')));
    }
    var far = reach(x, coords(r.st));
    if (far) {
      info.appendChild(el('p', 'dm-areas', 'Map circle: about ' + far.miles + ' miles, '
        + (far.stated ? 'the distance they give.' : 'estimated from the towns they name. Call to confirm.')));
    }
    var foot = el('p', 'dm-seen');
    if (x.seen) foot.appendChild(el('span', '', 'Details checked ' + x.seen));
    if (x.id && navigator.clipboard) {
      var share = el('button', 'claim-linkbtn dm-share', 'Copy link');
      share.type = 'button';
      share.addEventListener('click', function () {
        var url = window.location.origin + '/directory/' + slugOf(r.st) + '#' + x.id;
        navigator.clipboard.writeText(url).then(function () { share.textContent = 'Link copied'; });
      });
      foot.appendChild(share);
    }
    info.appendChild(foot);
    box_.appendChild(info);
    return box_;
  }
  function slugOf(code) { var s = stateOf(code); return s ? s.n.toLowerCase().replace(/ /g, '') : ''; }

  // one profile at a time; its card takes the whole row
  function expand(i) {
    cards.forEach(function (li, k) {
      var was = li.querySelector('.dm-profile');
      if (was && k !== i) {
        li.removeChild(was);
        li.removeChild(li.querySelector('.dm-close'));
        li.classList.remove('open');
        li.querySelector('.dm-name').setAttribute('aria-expanded', 'false');
      }
    });
    var li = cards[i];
    if (!li || li.querySelector('.dm-profile')) return;
    var close = el('button', 'dm-close', '\u00d7');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close ' + view[i].x.n);
    close.addEventListener('click', function (e) { e.stopPropagation(); shut(); });
    li.appendChild(close);
    li.appendChild(profile(view[i]));
    li.classList.add('open');
    li.querySelector('.dm-name').setAttribute('aria-expanded', 'true');
  }
  function address(id) {
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + (id ? '#' + id : ''));
    }
  }
  function shut() {
    var k = -1;
    cards.forEach(function (li, n) { if (li.classList.contains('open')) k = n; });
    opened = '';
    expand(-1);
    cover();
    pins();
    marks.forEach(function (m) { m.getElement().classList.remove('on'); });
    cards.forEach(function (li) { li.classList.remove('on'); });
    address('');
    if (cards[k]) cards[k].querySelector('.dm-name').focus();
  }

  function paged() {
    cards.forEach(function (li, k) { li.hidden = k >= shown; });
    more.hidden = shown >= view.length;
  }
  function reveal(i) { if (i >= shown) { shown = i + 1; paged(); } }

  function select(i, fromPin) {
    reveal(i);
    var r = view[i];
    opened = r.x.id || '';
    expand(i);
    cover();
    pins();
    cards.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    marks.forEach(function (m) { m.getElement().classList.toggle('on', m.row === i); });
    address(opened);
    // a business that travels: fit its circle; anything else: go to its marker
    var line = circleOf(r);
    if (map && line) {
      map.fitBounds(bounds(line.map(function (p) { return [p[1], p[0]]; })), { padding: 24, maxZoom: 10 });
    }
    else if (map && r.base) map.easeTo({ center: [r.base[1], r.base[0]], zoom: Math.max(map.getZoom(), 8) });
    // a click on the card itself only scrolls if the opened profile would sit off screen
    if (cards[i].scrollIntoView) cards[i].scrollIntoView({ block: fromPin ? 'start' : 'nearest', behavior: 'smooth' });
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
    if (!current && !user && !text && !area) {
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
    function pin(r, i, offset) {
      var what = markerKind(r.x), town = title(r.x.base || r.x.c);
      var dot = el('button', what === 'shop' ? 'dm-pin' : 'dm-pin ' + what);
      dot.type = 'button';
      dot.innerHTML = icon(what);
      var label = r.x.n + (what === 'approx' ? ', somewhere in ' + town
        : what === 'mobile' ? ', comes to you from ' + town : '');
      dot.setAttribute('aria-label', label);
      dot.title = label;
      if (opened && r.x.id === opened) dot.className += ' on';
      mark(dot, [r.base[1], r.base[0]], offset).row = i;
      dot.addEventListener('click', function (e) { e.stopPropagation(); select(i, true); });
    }
    // ZOOMED IN (CLUSTER_OFF and closer) every business keeps its own pin. Duplicates at one
    // address fan out in a ring so each one can be tapped.
    if (map.getZoom() >= CLUSTER_OFF) {
      var taken = {};
      view.forEach(function (r, i) {
        if (!r.base) return;
        var key = r.base.join(), n = taken[key] = (taken[key] || 0) + 1, a = n * 2.4;
        pin(r, i, n > 1 ? [Math.cos(a) * 24, Math.sin(a) * 24] : null);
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
    var away = function (group) { return group.every(function (g) { return markerKind(g.r.x) === 'mobile'; }); };
    var rank = function (group) { return group[0].r.x.id === opened ? 0 : away(group) ? 2 : 1; };
    var placed = [];
    // the open business is placed first, then shops, then vans, which move aside for them
    cluster(pts, opened).sort(function (a, b) { return rank(a) - rank(b); }).forEach(function (group) {
      var seed = group[0];
      var aside = clearSpot(seed.p, placed, away(group) ? [16, 14] : [0, 0]);
      placed.push({ x: seed.p.x + aside[0], y: seed.p.y + aside[1] });
      if (group.length === 1) { pin(seed.r, seed.i, aside); return; }
      var vans = away(group);
      var b = el('button', vans ? 'dm-count mobile' : 'dm-count', String(group.length));
      if (vans) b.insertAdjacentHTML('afterbegin', icon('mobile'));
      b.type = 'button';
      mark(b, [seed.r.base[1], seed.r.base[0]], aside);
      b.setAttribute('aria-label', group.length + ' businesses here. Zoom in to see each one.');
      b.title = group.length + ' businesses here';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var lng = 0, lat = 0;
        group.forEach(function (g) { lng += g.r.base[1]; lat += g.r.base[0]; });
        map.easeTo({ center: [lng / group.length, lat / group.length], zoom: Math.min(CLUSTER_OFF, map.getZoom() + 2) },
          { originalEvent: e });
      });
    });
  }

  /* WHERE THEY COME TO: one circle for the open profile, when it travels. */
  function cover() {
    var src = map && map.getSource && map.getSource('coverage');
    if (!src) return;
    var open = view.filter(function (r) { return opened && r.x.id === opened; })[0];
    var line = open && circleOf(open);
    src.setData({ type: 'FeatureCollection', features: line
      ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [line] } }] : [] });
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

  function nationwide() { return !current && !user && !text && !area; }

  function say(msg) {
    if (msg) { line.textContent = msg; return; }
    if (nationwide()) { line.textContent = 'Pick a state, zoom the map, or type your town or ZIP.'; return; }
    var n = view.length + (view.length === 1 ? ' business' : ' businesses');
    var s = current && stateOf(current);
    line.textContent = area ? n + ' in this map area'
      : n + (user ? ', nearest to ' + user.label + ' first' : s ? ' in ' + s.n : '');
  }

  // with no place chosen the grid offers the states, so the space under the map is never empty
  function tiles() {
    STATES.forEach(function (s) {
      var li = el('li', 'dm-tile'), b = el('button');
      b.type = 'button';
      b.appendChild(el('span', 'dm-tile-n', s.n));
      b.appendChild(el('span', 'dm-tile-k', s.k + ' businesses'));
      b.addEventListener('click', function () { choose(s.c); });
      li.appendChild(b);
      list.appendChild(li);
    });
  }

  function draw(msg) {
    var mine = ++seq, codes = area ? boxed(area) : scope();
    line.textContent = 'Loading...';
    return load(codes).then(function () {
      if (mine !== seq) return;
      view = area ? within(codes, area, user, kind, text) : pick(codes, user, kind, text);
      // a business reached from search leads the list
      var at = -1;
      view.forEach(function (r, i) { if (linked && r.x.id === linked) at = i; });
      if (at > 0) view.unshift(view.splice(at, 1)[0]);
      shown = PAGE;
      list.textContent = '';
      cards = [];
      if (nationwide()) tiles();
      var near = !area && user && view.length && view[0].serves;
      view.forEach(function (r, i) {
        if (near && i === 0) group('Near ' + user.label);
        if (near && !r.serves && view[i - 1].serves) group('Nearby');
        cards.push(card(r, i));
        list.appendChild(cards[i]);
      });
      paged();
      say(msg);
      pins();
      var show = -1;
      view.forEach(function (r, i) { if (opened && r.x.id === opened) show = i; });
      if (show > -1) { reveal(show); expand(show); cards[show].classList.add('on'); }
      cover();
    });
  }

  /* THE LIST FOLLOWS THE MAP, but only a move the reader made: our own camera moves already have
     the right list. Zoomed out past a region it goes back to the whole country. */
  function follow() {
    linked = '';
    var b = map.getBounds();
    var box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    var wide = boxed(box).length > MAX_VIEW_STATES;
    touched = true;
    area = wide ? null : box;
    current = '';
    sel.value = '';
    if (wide) { user = null; text = ''; input.value = ''; }
    outline();
    draw();
  }

  function choose(code) {
    opened = linked = '';
    touched = true;
    area = null;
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
    opened = linked = '';
    touched = true;
    area = null;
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
    touched = true;
    navigator.geolocation.getCurrentPosition(function (pos) {
      area = null;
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
  /* A SEARCH RESULT lands as #biz-...: put that business first with its profile open. The static
     list lower down carries the same id for readers without script, so it gives the id up. */
  function wanted() {
    var m = /^#(biz-[0-9a-f]+)$/.exec((window.location && window.location.hash) || '');
    return m ? m[1] : '';
  }
  function showLinked() {
    var twin = $(linked);
    if (twin && twin.removeAttribute) twin.removeAttribute('id');
    return draw().then(function () {
      var first = cards[0];
      if (!first || view[0].x.id !== linked) return;
      if (map && view[0].base) map.easeTo({ center: [view[0].base[1], view[0].base[0]], zoom: 9 });
      if (first.scrollIntoView) first.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function go(id) {
    choose(home);
    opened = linked = id;
    showLinked();
  }
  if (window.addEventListener) window.addEventListener('hashchange', function () {
    var id = wanted();
    if (id && id !== opened) go(id);
  });
  // a business named lower on this same page opens up top, even when its address is already showing
  if (document.addEventListener) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="#biz-"]');
    if (!a || a.pathname !== window.location.pathname || a.search || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var id = a.hash.slice(1);
    address(id);
    go(id);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && opened) shut(); });

  if (pre) { input.value = pre; search(true); }
  else if (home && wanted()) {
    opened = linked = wanted();
    // after load, so the browser's own jump to the fragment cannot undo ours
    if (document.readyState === 'complete') showLinked();
    else window.addEventListener('load', showLinked);
  } else draw();

  // the hub opens on the reader's own state, when the edge can say which and they have not acted
  if (!home && !pre && window.RV_LOCATE_HOME) {
    window.RV_LOCATE_HOME(function (code) {
      if (!touched && stateOf(code)) choose(code);
    });
  }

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
    var key = el('p', 'dm-key');
    [['shop', 'Shop'], ['approx', 'Shop, exact spot unknown'], ['mobile', 'Comes to you']].forEach(function (k) {
      var item = el('span', '', k[1]);
      item.insertAdjacentHTML('afterbegin', icon(k[0]));
      key.appendChild(item);
    });
    key.appendChild(el('span', 'dm-key-area', 'Area served'));
    mapEl.appendChild(key);
    map.addControl(new window.maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('moveend', function (e) {
      if (e.originalEvent) follow();
      else pins();
    });
    map.on('load', function () {
      var ink = window.getComputedStyle(mapEl).getPropertyValue('--tint-ink').trim();
      var deep = window.getComputedStyle(mapEl).getPropertyValue('--ink').trim() || ink;
      map.addSource('state', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'state-line', type: 'line', source: 'state',
        layout: { 'line-join': 'round' },
        paint: { 'line-color': ink, 'line-width': 2 } });
      map.addSource('coverage', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      // --ink stays dark at night, as the map under it stays light
      map.addLayer({ id: 'coverage', type: 'fill', source: 'coverage',
        paint: { 'fill-color': deep, 'fill-opacity': 0.08 } });
      map.addLayer({ id: 'coverage-edge', type: 'line', source: 'coverage',
        paint: { 'line-color': deep, 'line-width': 2, 'line-opacity': 0.75 } });
      outline();
      cover();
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
