
/* The directory finder. One file, shared by every state page.

   This was three byte-identical copies inlined in directory/oregon.html,
   washington.html and california.html, and they drifted: all three printed
   "anywhere in Oregon" on the Washington and California pages, because only one
   copy was ever corrected. One file cannot drift from itself.

   The page declares its own identity in two attributes on <body>, written by
   scripts/build-listings.py, and asserted against the script tags and the data
   files by scripts/verify.py:
     data-state="CA"  data-state-name="California"

   Data comes from per-state globals (window.RV_COORDS_CA, window.RV_LISTINGS_CA),
   built from the attribute above, so a page that loads the wrong state's file
   fails loudly with an undefined global instead of ranking against the wrong map.
   This file is never the source of the state name: it reads the page. */

(function () {
  'use strict';

  var body = document.body;
  var ST = (body && body.getAttribute && body.getAttribute('data-state')) || '';
  var STATE_NAME = (body && body.getAttribute && body.getAttribute('data-state-name')) || '';
  /* ---------- click counting ----------
     One delegated listener on the document, registered once. The browse rows
     are static HTML and the finder cards are built later, so delegation is the
     only shape that covers both without a listener per card (there can be
     hundreds after "show more").

     Counting must never cost the reader the click. The navigation is NOT
     prevented and the request is fired in the background with keepalive, so a
     tel: handoff or a new tab is never delayed or blocked by this. If the
     request fails, nothing is shown and nothing is retried: a lost count is a
     lost count, and a spinner over a phone call would be worse than a missing
     number.

     `data-lk-kind` is what makes this work without guessing from the href.
     Only tel and site are counted; anything else is ignored here AND refused
     by the Worker. */
  function counted(ev) {
    var el = ev.target;
    while (el && el !== document.body && !(el.getAttribute && el.getAttribute('data-lk'))) {
      el = el.parentNode;
    }
    if (!el || el === document.body || !el.getAttribute) return;
    var kind = el.getAttribute('data-lk-kind');
    if (kind !== 'tel' && kind !== 'site') return;
    // data-lk is the business NAME (not the key) and data-lk-st is the state
    // code. The Worker slugs both and builds the key itself, so the client
    // never supplies a key and a forged attribute cannot write a count onto a
    // listing that is not the one clicked.
    var name = el.getAttribute('data-lk');
    var st = el.getAttribute('data-lk-st');
    if (!name || !st) return;
    var url = (window.RV_CONFIG && window.RV_CONFIG.countEndpoint) || '';
    if (!url) return;
    try {
      fetch(url, {
        method: 'POST',
        mode: 'cors',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ st: st, n: name, k: kind }),
      }).catch(function () { /* a count is not worth an error in the reader's face */ });
    } catch (e) { /* never break the click */ }
  }
  /* Registered defensively, because this file runs under a minimal DOM stub in
     scripts/test-directory.js whose `document` has getElementById,
     querySelectorAll, createElement, body and head but NO addEventListener. An
     unguarded call at parse time threw "document.addEventListener is not a
     function" and failed the directory-rendering gate on all 50 state pages,
     which is the harness doing its job: it ran the file and the file broke.
     The guard is not for the harness, it is for the real world too -- a
     document without this method means nothing is clickable anyway, so there
     is nothing to count. */
  if (document && typeof document.addEventListener === 'function') {
    document.addEventListener('click', counted, true);
  }
  // the directory hub covers every state: it takes the click counting and nothing else
  if (!ST && document.getElementById('dm')) return;

  if (!ST || !STATE_NAME) {
    throw new Error('directory page is missing data-state / data-state-name on <body>');
  }

  // "Bend OR", "Bend Oregon", "Vancouver WA". One list, in this one file, instead
  // of five states hardcoded in three copies.
  var USPS = ('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT '
    + 'NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC').split(' ');
  var NAMES = ('alabama alaska arizona arkansas california colorado connecticut delaware florida '
    + 'georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland '
    + 'massachusetts michigan minnesota mississippi missouri montana nebraska nevada '
    + 'new hampshire new jersey new mexico new york north carolina north dakota ohio oklahoma '
    + 'oregon pennsylvania rhode island south carolina south dakota tennessee texas utah '
    + 'vermont virginia washington west virginia wisconsin wyoming').split(' ');
  var SUFFIX = new RegExp('\\s+(' + USPS.join('|').toLowerCase() + '|' + NAMES.join('|') + ')$');

    var DATA = window['RV_LISTINGS_' + ST];
    var CO = window['RV_COORDS_' + ST];
    if (!DATA || !CO) {
      // A page loading the wrong state's files, or one whose shard failed to load.
      // This used to run with empty defaults, which reads as "no listings yet".
      var missing = [];
      if (!DATA) missing.push('RV_LISTINGS_' + ST);
      if (!CO) missing.push('RV_COORDS_' + ST);
      if (window.console && console.error) {
        console.error('directory: ' + missing.join(' and ') + ' did not load. The page \n'
          + 'declares data-state="' + ST + '"; check the two data script tags in its HTML.');
      }
    }
    DATA = DATA || [];
    CO = CO || { city: {}, zip: {} };
    var STEPS = [25, 50, 100, 200, null];
    var PAGE = 6;

    var state = { route: null, q: '', user: null, step: 0, limit: PAGE };
    var $ = function (id) { return document.getElementById(id); };

    function esc(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function title(s) {
      return String(s).replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
    }
    // Straight-line miles between two [lat, lng] points.
    function miles(a, b) {
      var rad = Math.PI / 180, R = 3958.8;
      var dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
      var s1 = Math.sin(dLat / 2), s2 = Math.sin(dLng / 2);
      var h = s1 * s1 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * s2 * s2;
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    }
    function nearestTown(ll) {
      var best = null, bd = Infinity;
      for (var k in CO.city) {
        if (!CO.city.hasOwnProperty(k)) continue;
        var d = miles(ll, CO.city[k]);
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    }
    // The tables in coords-<st>.js are keyed by scripts/build-coords.py's canonical()
    // form. A reader's input has to reach the same form or nothing matches: "St.
    // Helens" is stored as "saint helens", and a listing's "Mt. Shasta" as "mount
    // shasta". Same rules, and only the input side is applied here because the
    // listing side is canonicalised when the shard is built.
    function canon(s) {
      return String(s || '').trim().toLowerCase()
        // accents folded, because the coordinate table's keys have none and a reader
        // typing "La Cañada Flintridge" must reach the same place as "La Canada Flintridge"
        .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[.,']/g, '')
        .replace(/^st\s+/, 'saint ')
        .replace(/^mt\s+/, 'mount ')
        .replace(/\s+/g, ' ').trim();
    }
    function locate(raw) {
      var q = canon(raw)
        .replace(SUFFIX, '')
        .replace(/\s+/g, ' ').trim();
      if (!q) return null;
      if (/^\d{5}$/.test(q)) {
        var z = CO.zip[q];
        if (!z) return null;
        var tz = nearestTown(z);
        return { ll: z, label: q, town: tz || '', near: tz ? title(tz) : '' };
      }
      if (CO.city[q]) return { ll: CO.city[q], label: title(q), town: q };
      var keys = Object.keys(CO.city);
      var hits = keys.filter(function (k) { return k.indexOf(q) === 0; });
      if (!hits.length) hits = keys.filter(function (k) { return k.indexOf(q) >= 0; });
      if (!hits.length) return null;
      hits.sort(function (a, b) { return a.length - b.length || (a < b ? -1 : 1); });
      return { ll: CO.city[hits[0]], label: title(hits[0]), town: hits[0] };
    }

    function rowFor(x, i) {
      var base = x.base ? CO.city[String(x.base).toLowerCase()] : null;
      var d = (base && state.user) ? miles(state.user.ll, base) : null;
      var serves = false;
      if (state.user && x.areas && x.areas.length) {
        serves = x.areas.some(function (a) { return String(a).toLowerCase() === state.user.town; });
      }
      if (!serves && d != null && x.radius && d <= x.radius) serves = true;
      // Being based in your own town is the strongest claim there is: a mobile
      // tech is minutes away, and a shop is a short drive. Without this, a
      // business that merely NAMES your town from 30 miles off ranked above one
      // already here, which is backwards.
      if (!serves && d != null && d < 3) serves = true;
      return { x: x, i: i, base: base, d: d, serves: serves };
    }
    function passes(r) {
      var x = r.x;
      if (state.route === 'roadside' && !x.r) return false;
      // "both" means the business comes to you AND takes drop-offs, so it
      // belongs in either route. Only an explicit mismatch excludes it.
      if (state.route === 'mobile' && x.t === 'center') return false;
      if (state.route === 'center' && x.t === 'mobile') return false;
      // the emergency pill: a failure inside the coach, not a breakdown on the road
      if (state.route === 'emergency' && !x.e) return false;
      if (state.q) {
        var hay = [x.n, x.c, (x.g || []).join(' '), x.region || '', (x.areas || []).join(' ')].join(' ').toLowerCase();
        if (hay.indexOf(state.q) < 0) return false;
      }
      return true;
    }
    // Being based in your own town is the strongest match there is: a mobile
    // tech is minutes away, and a shop is a short drive. A business that only
    // NAMES your town as an area it covers has to travel to reach you, so it
    // ranks alongside rather than above one that is already here. Distance
    // breaks the tie, so the business in your town still comes first.
    function rankTier(r) {
      if (r.d != null && r.d < 3) return 0;
      if (r.serves) return 0;
      if (r.d != null) return 1;
      return 2;
    }
    function compare(a, b) {
      if (!state.user) {
        var ab = a.base ? 0 : 1, bb = b.base ? 0 : 1;
        return ab - bb || a.i - b.i;
      }
      var as = rankTier(a), bs = rankTier(b);
      if (as !== bs) return as - bs;
      // Among businesses that all claim your area, the one we can place on the
      // map closest to you comes first, and one with no stated base goes last.
      if (as === 0) {
        var ad = a.d == null ? Infinity : a.d;
        var bd = b.d == null ? Infinity : b.d;
        return ad - bd || a.i - b.i;
      }
      if (as === 1) return a.d - b.d;
      return a.i - b.i;
    }
    function inRadius(r, step) {
      var R = STEPS[step];
      if (R == null) return true;
      if (r.serves) return true;
      if (r.d == null) return false;
      return r.d <= R;
    }

    var PHONE_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h3l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>';

    function telHref(p) { return String(p).replace(/[^0-9+]/g, ''); }

    function card(r) {
      var x = r.x, tags = (x.g || []).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
      var badge = '';
      if (r.d != null && r.d < 3) badge = '<span class="listing-dist">In your town</span>';
      else if (r.serves) badge = '<span class="listing-dist serves">Serves your area</span>';
      else if (r.d != null) badge = '<span class="listing-dist">about ' + Math.round(r.d) + ' mi</span>';
      else if (x.region) badge = '<span class="listing-dist region">' + esc(x.region) + '</span>';
      // Both can be true: a mobile tech with a 24-hour line that also does brakes and axles
      // serves a coach failure AND a vehicle breakdown. Showing one label and hiding the other
      // told the reader less than the data knows. Until 2026-09-28 the data model forbade the
      // combination outright, which was worse.
      var emerg = '';
      if (x.r) emerg += '<span class="listing-emerg roadside">Roadside / stuck</span>';
      if (x.e) emerg += '<span class="listing-emerg">Emergency mobile repair</span>';
      // Scope label. A glass-only or roof-only business is worth listing in a
      // sparse region, but the visitor has to know that is all it does.
      var spec = x.spec ? '<span class="listing-spec">' + esc(x.spec) + '</span>' : '';
      var flags = (emerg || spec) ? '<div class="listing-flags">' + emerg + spec + '</div>' : '';
      // Someone broken down wants to call, so the phone leads and the site follows.
      // Both carry data-lk, the listing's identity for the click counter: the same
      // `<state>:<slug>` string the browse rows carry and the Worker rebuilds server
      // side. The slug rule lives in one place per language and is pinned by
      // _todo/proof-2026-10-27/counter_proof.py. Sending the identity and letting the
      // Worker re-derive it means a forged data-lk cannot write a click to a listing
      // that does not exist.
      // The RAW name rides alongside the key, because the Worker rebuilds the key
      // from state + name rather than trusting the client's key. Sending the key
      // itself would let anyone POST a key for a business that is not theirs.
      var lkn = esc(x.n);
      var call = x.p
        ? '<a class="btn btn-gb btn-sm listing-call" href="tel:' + esc(telHref(x.p)) + '" data-lk="' + lkn + '" data-lk-st="' + esc(ST) + '" data-lk-kind="tel">' + PHONE_ICON + esc(x.p).replace(/-/g, '&#8209;').replace(/ /g, '&nbsp;') + '</a>'
        : '<span class="listing-call none">Phone on their site</span>';
      // A couple of these businesses have lost their website (one domain is
      // parked, one was replaced by an unrelated template). Render the name as
      // plain text and drop the link rather than send someone to dead air.
      var name = x.u
        ? '<a href="' + esc(x.u) + '" target="_blank" rel="noopener" data-lk="' + lkn + '" data-lk-st="' + esc(ST) + '" data-lk-kind="site">' + esc(x.n) + '</a>'
        : esc(x.n);
      var site = x.u
        ? '<a class="listing-go" href="' + esc(x.u) + '" target="_blank" rel="noopener" data-lk="' + lkn + '" data-lk-st="' + esc(ST) + '" data-lk-kind="site">Visit site &rarr;</a>'
        : '';
      // A photo the OWNER supplied, rehosted by scripts/apply-claims.py. It is the one
      // piece of a card that says "a real business, still trading" faster than prose.
      // 16:9 box reserved by CSS so the reserved space does not shift as it loads, and
      // lazy, because a state page can hold sixty of them and most are below the fold.
      var photo = (x.ph && x.ph.length)
        ? '<img class="listing-photo" src="' + esc(x.ph[0]) + '" alt="" loading="lazy" decoding="async" width="960" height="540">'
        : '';
      return '<div class="card listing-card">' +
        '<div class="listing-top"><div class="listing-ic">' + (x.t === 'center' ? '&#127970;' : '&#128295;') + '</div>' +
        '<div class="listing-head"><div class="listing-name">' + name + '</div>' +
        '<div class="listing-loc">' + esc(x.c) + '</div></div>' +
        badge + '</div>' +
        photo +
        flags +
        '<p class="listing-desc">' + esc(x.d) + '</p>' +
        '<div class="listing-tags">' + tags + '</div>' +
        '<div class="listing-foot">' + call + site + '</div></div>';
    }

    function render(resetLimit) {
      if (resetLimit) state.limit = PAGE;
      var all = DATA.map(rowFor).filter(passes).sort(compare);

      // Widen until the first screen is worth looking at, never narrow.
      while (state.step < STEPS.length - 1 && all.filter(function (r) { return inRadius(r, state.step); }).length < PAGE) {
        state.step++;
      }
      var within = all.filter(function (r) { return inRadius(r, state.step); });
      var shown = within.slice(0, state.limit);

      $('d-grid').innerHTML = shown.map(card).join('');
      $('d-empty').style.display = all.length ? 'none' : 'block';
      $('d-empty-msg').textContent = DATA.length
        ? 'Try another city or ZIP, or drop the search words.'
        : 'Listings are loading. If this stays empty, reload the page.';

      $('d-count').textContent = shown.length;
      $('d-more-wrap').style.display = within.length > shown.length ? 'block' : 'none';

      var note, where = '';
      if (state.user) {
        where = STEPS[state.step] == null
          ? ' anywhere in ' + STATE_NAME
          : ' within ' + STEPS[state.step] + ' mi of ' + state.user.label;
      }
      note = (within.length > shown.length)
        ? 'Showing ' + shown.length + ' of ' + within.length + ' listings' + where
        : within.length + (within.length === 1 ? ' listing' : ' listings') + where;
      $('d-sort').textContent = note;

      var active = state.route || state.q;
      $('d-clear').style.display = active ? '' : 'none';
      return shown.length;
    }

    /* ---------- the map page ---------- */
    // A page with no card grid (the map layout, assets/js/dirmap.js) takes the resolver and the
    // click counting from here and draws its own list.
    if (!document.getElementById('d-grid')) {
      window.RV_FINDER = { state: ST, miles: miles, canon: canon, title: title, resolve: resolve,
        nearestTown: nearestTown, rowFor: function (x, i, user) {
          state.user = user;
          return rowFor(x, i);
        }, compare: compare };
      return;
    }

    /* ---------- route buttons ---------- */
    // ONE place writes the route's pressed state, so the three route cards and the
    // stat strip below them can never disagree about what is filtered.
    function syncRoutes() {
      Array.prototype.forEach.call(document.querySelectorAll('.finder-route, .finder-stat'),
        function (b) {
          var on = b.getAttribute('data-r') === state.route;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }
    function setRoute(r) {
      // 'all' is the listings pill: it means no filter rather than a filter of its own
      state.route = (r === 'all' || state.route === r) ? null : r;
      syncRoutes();
      state.step = 0;
      render(true);
      var top = $('d-results');
      if (top && top.scrollIntoView) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    Array.prototype.forEach.call(document.querySelectorAll('.finder-route, .finder-stat'),
      function (btn) {
        btn.addEventListener('click', function () { setRoute(btn.getAttribute('data-r')); });
      });

    /* ---------- location ---------- */
    function note(msg, bad) {
      var el = $('loc-note');
      el.textContent = msg;
      el.style.color = bad ? '#b42338' : '';
    }
    function applyUser(u) {
      state.user = u;
      state.step = 0;
      render(true);
    }
    /* WHAT A TYPED LOCATION MEANS IS DECIDED IN ONE PLACE: assets/js/locate.js. This page
       used to carry its own copy of that rule -- strip a state suffix, look the name up in
       this state's own coordinate table, fall back to a substring scan. That copy could only
       ever resolve towns this one state already knew, so a reader who typed their town on
       the California page and got nothing had no way to know the site had never heard of it.
       It also disagreed with the search box, which resolved the same words differently.

       THE RESOLVER ANSWERS WITH PLACES, so this page keeps the job it is good at: turning a
       town into a point and sorting by distance. `prefer` is this page's own state, because
       a reader on the California page typing "Klamath" almost never means Oregon. */
    /* What a typed place means, with no page behind it, so the map page asks the same question
       the same way: { u } is a point to sort from, { other } is a place in another state. */
    function resolve(raw) {
    /* TWO RESOLVERS, ONE ANSWER, because the place table is not always there. On a state page
         it is loaded (build-listings.py adds the tag), and RV_LOCATE knows every town in the
         country, so a reader who types a town in ANOTHER state gets sent to the page that can
         help. In a harness, and on any page where the table failed to load, RV_LOCATE reports
         nothing and this falls back to `locate()`, which searches THIS state's coordinate
         table: the behavior before 2026-10-30, kept as the floor rather than the ceiling.
         Falling back is not a compromise: the coordinate table is exact for every town in the
         state, and it is the only source that always exists on the page that needs it. */
      var r = window.RV_LOCATE ? window.RV_LOCATE(raw, { prefer: ST }) : null;
      var own = r ? r.matches.filter(function (m) { return m.code === ST; })[0] : null;
      var u = null;
      if (own) {
        var town = String(own.name || '').toLowerCase();
        var ll = CO.city[canon(town)] || (r.zip ? CO.zip[r.zip] : null);
        if (!ll) {
          var near = Object.keys(CO.city).filter(function (k) { return k.indexOf(canon(town)) === 0; });
          if (near.length) ll = CO.city[near.sort()[0]];
        }
        if (ll) u = { ll: ll, label: own.name + ', ' + ST, town: canon(town), near: '' };
      }
      if (!u) u = locate(raw);        // this state's own table, or null
      if (u) return { u: u, r: r };
      return { r: r, typed: (r && r.name) || raw.trim(),
        other: r && r.matches.filter(function (m) { return m.code !== ST; })[0] };
    }
    function fromInput() {
      var raw = $('loc').value;
      if (!raw.trim()) { applyUser(null); note('A city or ZIP is enough. We use it to sort by how close they are, nothing else.'); return; }
        var got = resolve(raw);
      var u = got.u, r = got.r;
      if (!u) {
        // A place in ANOTHER state, or one this page's table cannot place. Sending the
        // reader to the page that CAN answer beats telling them this page has nothing.
        if (got.other) {
          note('"' + got.typed + '" is in ' + got.other.code + '. Opening the ' + got.other.code +
               ' directory, which has the shops near it.', true);
          window.location.href = window.RV_LOCATE_URL(got.other, r.zip);
          return;
        }
        note('We could not place "' + got.typed + '". Try a town name, a 5-digit ZIP, or the button to use your location.', true);
        return;
      }
      applyUser(u);
      var said = r && r.corrected ? ' (you typed "' + r.said + '")' : '';
      note('Sorted for ' + u.label + (u.near ? ' (near ' + u.near + ')' : '') + said + '. Change the town or ZIP any time.');
    }
    $('loc-go').addEventListener('click', fromInput);
    $('loc').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fromInput(); } });
    $('loc').addEventListener('change', fromInput);

    /* A LOCATION CAN ARRIVE IN THE URL, so a link from anywhere on the site lands on the
       right state with the reader's own town already applied:
         /directory/or?loc=97401
       Ty, 2026-10-05: "i envision you being able to put your zip or location into the
       search bar and it brings up service centers near you." Without this the homepage
       could only send someone to the hub and ask them to pick a state, which is the step
       this exists to remove. Read on load and handed to fromInput(), so the arrival path
       is the same code as the typed path and cannot drift from it. */
    var pre = null;
    try { pre = new URLSearchParams(window.location.search).get('loc'); } catch (e) { pre = null; }
    if (pre) { $('loc').value = pre; fromInput(); }

    $('loc-use').addEventListener('click', function () {
      if (!navigator.geolocation) { note('This browser cannot share a location. Type a town or ZIP instead.', true); return; }
      note('Asking your device for a location...');
      navigator.geolocation.getCurrentPosition(function (pos) {
        var ll = [pos.coords.latitude, pos.coords.longitude];
        var t = nearestTown(ll);
        applyUser({ ll: ll, label: t ? ('near ' + title(t)) : 'your location', town: t || '' });
        note('Sorted for ' + (t ? title(t) : 'your location') + '. Nothing is stored or sent.');
        var top = $('d-results');
        if (top && top.scrollIntoView) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, function () {
        note('We could not get a location. Type a town or ZIP instead.', true);
      }, { timeout: 10000, maximumAge: 600000 });
    });

    /* ---------- search + paging ---------- */
    var si = $('d-search');
    si.addEventListener('input', function () {
      var v = (si.value || '').trim().toLowerCase();
      state.q = v.length >= 2 ? v : '';
      state.step = 0;
      render(true);
    });
    $('d-more').addEventListener('click', function () {
      var within = DATA.map(rowFor).filter(passes).sort(compare)
        .filter(function (r) { return inRadius(r, state.step); });
      state.limit += PAGE;
      // Nothing left inside this radius: open it up rather than stub the button.
      if (within.length < state.limit && state.step < STEPS.length - 1) state.step++;
      render(false);
    });
    $('d-clear').addEventListener('click', function () {
      state.route = null; state.q = ''; si.value = '';
      syncRoutes();
      state.step = 0;
      render(true);
    });

    /* The claim form's submit handler moved to site.js on 2026-10-01, because the card is now
       on the hub too and site.js is the only script on every page. This file still owns the
       finder; it no longer owns the form. */

    /* ---------- stats + first paint ---------- */
    $('stat-total').textContent = DATA.length;
    $('stat-mobile').textContent = DATA.filter(function (x) { return x.t !== 'center'; }).length;
    $('stat-center').textContent = DATA.filter(function (x) { return x.t !== 'mobile'; }).length;
    $('stat-road').textContent = DATA.filter(function (x) { return x.r; }).length;
    $('stat-emerg').textContent = DATA.filter(function (x) { return x.e; }).length;
    render(true);
  })();
