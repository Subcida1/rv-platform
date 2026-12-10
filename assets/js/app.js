/* OriginRV . the tool switcher along the bottom of every tool page (T, 2026-12-09: "the selector is
   always visible"), and the phone app layout for /tools/ (T, 2026-12-09: "feel like some web app").
   Phones only, and only on top of the finished page: the cards, forms and article stay in the HTML
   for search engines, desktop and readers without script. Styles: assets/css/app.css, every rule of
   which is gated on html.app, the class this file sets. Loaded at the end of <main>, not deferred,
   so the app layout is in place before the first paint. */
(function () {
  'use strict';
  var phone = window.matchMedia('(max-width: 600px)');
  var body = document.body;

  // slug, group, name, the question it answers, icon
  var TOOLS = [
    ['battery-runtime', 'power', 'Battery runtime', 'How long will my battery last?', 'battery-charge'],
    ['shore-power-load', 'power', 'Shore power', 'What can I run at once?', 'power-cord'],
    ['solar-sizing', 'power', 'Solar sizing', 'How many panels do I need?', 'panel-solar'],
    ['watts-to-amps', 'power', 'Watts to amps', 'Convert an appliance label', 'plug'],
    ['weight-calculator', 'road', 'Weight and towing', 'Can my truck pull it?', 'hitch'],
    ['tire-date-code', 'road', 'Tire date', 'How old are my tires?', 'tire'],
    ['fuel-cost', 'road', 'Fuel cost', 'What will the trip cost?', 'fuel'],
    ['state-trailer-brake-laws', 'road', 'Brake laws', 'Do I need trailer brakes?', 'stop'],
    ['snow-load', 'road', 'Snow load', 'Is my roof carrying too much?', 'mountain'],
    ['rv-loan', 'road', 'RV loan', 'What is the monthly payment?', 'calculator'],
    ['rv-recall-lookup', 'part', 'Recall check', 'Is my RV recalled?', 'checklist'],
    ['rv-anode-rod', 'part', 'Anode rod', 'Does my water heater take one?', 'water-heater'],
    ['rv-toilet-valve', 'part', 'Toilet valve', 'Find the replacement valve', 'toilet'],
    ['rv-water-filter', 'part', 'Water filter', 'Which filter fits?', 'faucet'],
    ['rv-converter-finder', 'part', 'Converter', 'Replace an old model', 'power-cord'],
    ['rv-appliance-board-finder', 'part', 'Control board', 'Fridge or generator board', 'gears'],
    ['food-storage', 'part', 'Food storage', 'Where food goes in the galley', 'fridge']
  ];
  var HOOKUP = { 15: 1800, 20: 2400, 30: 3600, 50: 12000 };

  var path = location.pathname.replace(/\.html$/, '');
  var slug = path.split('/').pop();
  if (slug === 'index' || slug === 'tools') slug = '';
  var tool = null;
  TOOLS.forEach(function (t) { if (t[0] === slug) tool = t; });

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="/assets/img/icons/sprite.svg#ic-' + n + '"/></svg>'; }

  if (tool) switcher();
  if (!phone.matches) {
    // A window narrowed or a tablet rotated into phone width gets the app on reload.
    if (phone.addEventListener) phone.addEventListener('change', function (e) { if (e.matches) location.reload(); });
    return;
  }

  /* ---------------- every tool, one tap away, at every width ---------------- */
  function switcher() {
    var dock = el('<nav class="app-dock" aria-label="Switch tool">' +
      '<button type="button" class="app-dock-step" data-step="-1" aria-label="Scroll tools back">&lsaquo;</button>' +
      '<div class="app-dock-track"><a href="/tools/"><i>' + icon('gears') + '</i>All tools</a>' + TOOLS.map(function (t) {
        return '<a href="/tools/' + t[0] + '"' + (t[0] === slug ? ' aria-current="page"' : '') + '><i>' + icon(t[4]) + '</i>' + t[2] + '</a>';
      }).join('') + '</div>' +
      '<button type="button" class="app-dock-step" data-step="1" aria-label="Scroll tools forward">&rsaquo;</button></nav>');
    document.documentElement.classList.add('has-dock');
    body.appendChild(dock);
    var track = $('.app-dock-track', dock);
    // The current tool sits in the middle, so its neighbours are the next tap either way.
    var on = $('[aria-current]', track);
    function center() { track.scrollLeft = on.offsetLeft - (track.clientWidth - on.offsetWidth) / 2; }
    center();
    window.addEventListener('load', center);
    dock.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) track.scrollBy({ left: b.getAttribute('data-step') * track.clientWidth * 0.7, behavior: 'smooth' });
    });
  }

  var profile = null;
  try { profile = JSON.parse(localStorage.getItem('orv-my-rv')); } catch (e) {}
  var rv = { ah: (profile && profile.ah) || '100', chem: (profile && profile.chem) || 'lifepo4', hook: (profile && profile.hook) || '30' };

  var toastTimer;
  function toast(text) {
    var t = $('.app-toast') || body.appendChild(el('<div class="app-toast" role="status"></div>'));
    t.textContent = text; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  document.documentElement.classList.add('app');

  /* ---------------- bottom navigation, every tools page ---------------- */
  var tabs = [['/tools/', 'Tools', 'gears', 'tools'], ['/guides/', 'Guides', 'checklist', 'guides'],
    ['/directory/', 'Service', 'wrench', 'service'], ['/tools/#my-rv', 'My RV', 'hitch', 'rv']];
  var tabbar = el('<nav class="app-tabs" aria-label="App">' + tabs.map(function (t) {
    return '<a href="' + t[0] + '" data-tab="' + t[3] + '"><i>' + icon(t[2]) + '</i>' + t[1] + '</a>';
  }).join('') + '</nav>');
  // On a tool the switcher takes the bottom of the screen; the tabs belong to the tools home.
  if (!tool) body.appendChild(tabbar);
  function setTab(name) {
    $$('a', tabbar).forEach(function (a) {
      if (a.getAttribute('data-tab') === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  setTab('tools');

  if (tool) toolPage(); else if (!slug) hub();

  /* ---------------- one tool ---------------- */
  function toolPage() {
    var main = $('main');
    var bar = el('<div class="app-bar"><a href="/tools/" class="app-back">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Tools</a>' +
      '<span class="app-title"></span><button type="button" class="app-share">Share</button></div>');
    $('.app-title', bar).textContent = tool[2];
    body.insertBefore(bar, body.firstChild);
    $('.app-share', bar).addEventListener('click', function () {
      var data = { title: document.title, url: location.href };
      if (navigator.share) { navigator.share(data).catch(function () {}); return; }
      if (navigator.clipboard) { navigator.clipboard.writeText(location.href).then(function () { toast('Link copied'); }); return; }
      toast('Copy the link from the address bar');
    });
    // The tool scripts run after this file's tag, so the rest waits for the whole page.
    document.addEventListener('DOMContentLoaded', function () {
      $$('input[type="number"]', main).forEach(function (i) { if (!i.getAttribute('inputmode')) i.setAttribute('inputmode', 'decimal'); });
      shortenHints(main);
      prefill();
      peek(main);
    });
  }

  // Long field help shows two lines with a More button; the full text stays in the page.
  function shortenHints(main) {
    $$('.wc-form .hint', main).forEach(function (h) {
      if (h.textContent.length < 110) return;
      var b = el('<button type="button" class="app-more" aria-expanded="false">More</button>');
      h.classList.add('app-clamp');
      h.parentNode.insertBefore(b, h.nextSibling);
      b.addEventListener('click', function () {
        var open = !h.classList.toggle('app-clamp');
        b.textContent = open ? 'Less' : 'More';
        b.setAttribute('aria-expanded', String(open));
      });
    });
  }

  // My RV fills a tool only when the reader saved one.
  function prefill() {
    if (!profile) return;
    if (slug === 'battery-runtime') {
      var ah = $('#b-ah');
      if (ah && !ah.value) { ah.value = rv.ah; ah.dispatchEvent(new Event('input', { bubbles: true })); }
      var chem = $('#b-chem-seg [data-chem="' + rv.chem + '"]');
      if (chem) chem.click();
    }
    if (slug === 'shore-power-load') {
      var svc = $('#e-service');
      if (svc) { svc.value = rv.hook; svc.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  }

  // The headline answer stays pinned under the title bar whenever the full result is off screen.
  function peek(main) {
    var out = $('.wc-out', main);
    if (!out) return;
    var pill = el('<button type="button" class="app-peek" hidden><span></span><b></b></button>');
    body.appendChild(pill);
    var key = null, seen = false;
    function read() {
      key = $('.w-total', out) || (slug === 'shore-power-load' ? $$('.v-row', out)[1] : null);
      var label = key && $('span, .v-txt b', key), value = key && (key.querySelector(':scope > b') || $('.v-val', key));
      if (!label || !value) { key = null; pill.hidden = true; return; }
      $('span', pill).textContent = label.textContent;
      $('b', pill).textContent = value.textContent;
      pill.classList.toggle('bad', key.classList.contains('bad'));
      place();
    }
    function place() {
      if (!key) return;
      var r = key.getBoundingClientRect();
      seen = r.bottom > 56 && r.top < window.innerHeight - 70;
      pill.hidden = seen;
    }
    pill.addEventListener('click', function () { if (key) key.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
    new MutationObserver(read).observe(out, { childList: true, subtree: true, characterData: true });
    window.addEventListener('scroll', place, { passive: true });
    read();
  }

  /* ---------------- the tools home ---------------- */
  function hub() {
    var main = $('main');
    var photo = '/assets/img/shelf/shelf-';
    function tile(s, img, name, line) {
      return '<a class="app-tile" href="/tools/' + s + '"><img src="' + photo + img + '.jpg" alt="" loading="lazy"><span><b>' + name + '</b><small>' + line + '</small></span></a>';
    }
    var home = el('<div class="app-home">' +
      '<div class="app-top"><a class="app-brand" href="/"><img src="/assets/img/brand/icon-192.png" alt="" width="30" height="30">OriginRV</a></div>' +
      '<h2 class="app-hello">What do you need at camp?</h2>' +
      '<div class="app-searchwrap"><label class="app-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
      '<input type="search" placeholder="Try &quot;battery&quot; or &quot;toilet&quot;" aria-label="Search the tools" autocomplete="off"></label></div>' +
      '<div class="app-feature">' +
      '<div class="app-mine-card"><img src="' + photo + 'motorhome-camp.jpg" alt=""><div class="app-mine-card-in"><h3>Your RV</h3><p></p><div class="app-stats">' +
      '<a href="/tools/battery-runtime"><b class="app-run"></b><span>battery runtime at 60 W</span></a>' +
      '<a href="/tools/shore-power-load"><b class="app-watts"></b><span class="app-watts-of"></span></a></div></div></div>' +
      '<h3 class="app-h">Before you roll out</h3><div class="app-rail">' +
      tile('weight-calculator', 'towing', 'Weight and towing', 'Check the truck can pull it') +
      tile('tire-date-code', 'tire-code', 'Tire date', 'Read the 4 digits on the sidewall') +
      tile('fuel-cost', 'fuel-station', 'Fuel cost', 'Price the whole trip') +
      tile('solar-sizing', 'ground-solar', 'Solar sizing', 'Panels and battery bank') +
      tile('rv-water-filter', 'water-inlet', 'Water filter', 'Match your inlet and housing') + '</div>' +
      season(photo) + '</div>' +
      '<h3 class="app-h">All tools</h3><div class="app-chips" role="group" aria-label="Filter tools">' +
      [['all', 'All'], ['power', 'Power'], ['road', 'Road and towing'], ['part', 'Parts']].map(function (c, i) {
        return '<button type="button" data-cat="' + c[0] + '" aria-pressed="' + (i === 0) + '">' + c[1] + '</button>';
      }).join('') + '</div><ul class="app-list">' + TOOLS.map(function (t) {
        return '<li data-cat="' + t[1] + '"><a href="/tools/' + t[0] + '"><i class="app-ic-' + t[1] + '">' + icon(t[4]) + '</i><span><b>' + t[2] + '</b><small>' + t[3] + '</small></span></a></li>';
      }).join('') + '</ul><p class="app-none" hidden>No tool matches that. Try a part name, like "valve".</p></div>');

    var mine = el('<div class="app-myrv" hidden><h2>My RV</h2><p>Set it once and the tools fill themselves in. Saved on this phone only.</p>' +
      '<h3>House battery</h3>' + segment('chem', [['lifepo4', 'Lithium'], ['lead', 'Lead-acid']]) +
      '<label class="app-field">Amp-hours<input inputmode="decimal" autocomplete="off"></label>' +
      '<h3>Usual hookup</h3>' + segment('hook', [['15', '15 amp'], ['20', '20 amp'], ['30', '30 amp'], ['50', '50 amp']]) +
      '<button type="button" class="app-save">Save my RV</button></div>');
    function segment(name, opts) {
      return '<div class="app-seg" data-name="' + name + '">' + opts.map(function (o) {
        return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (rv[name] === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    $('input', mine).value = rv.ah;
    main.insertBefore(mine, main.firstChild);
    main.insertBefore(home, mine);

    function card() {
      var lithium = rv.chem === 'lifepo4';
      var wh = parseFloat(rv.ah) * (lithium ? 12.8 * 0.8 : 12 * 0.5);
      $('.app-run', home).textContent = wh > 0 ? (wh / 60).toFixed(1) + ' hr' : 'Set it';
      $('.app-watts', home).textContent = HOOKUP[rv.hook].toLocaleString('en-US') + ' W';
      $('.app-watts-of', home).textContent = 'from your ' + rv.hook + ' amp hookup';
      $('.app-mine-card p', home).textContent = (profile ? '' : 'Example: ') + rv.ah + ' Ah ' + (lithium ? 'lithium' : 'lead-acid') + ' battery, ' + rv.hook + ' amp hookup';
    }

    var cat = 'all', search = $('input', home);
    function filter() {
      var q = search.value.trim().toLowerCase(), n = 0;
      $$('.app-list li', home).forEach(function (li) {
        var on = (cat === 'all' || li.getAttribute('data-cat') === cat) && li.textContent.toLowerCase().indexOf(q) > -1;
        li.hidden = !on; if (on) n++;
      });
      $('.app-none', home).hidden = n > 0;
      $('.app-feature', home).hidden = !!q;
      $('.app-hello', home).hidden = !!q;
    }
    search.addEventListener('input', filter);
    $('.app-chips', home).addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      cat = b.getAttribute('data-cat');
      $$('button', b.parentNode).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      filter();
    });
    mine.addEventListener('click', function (e) {
      var b = e.target.closest('.app-seg button');
      if (b) {
        rv[b.parentNode.getAttribute('data-name')] = b.getAttribute('data-v');
        $$('button', b.parentNode).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      }
      if (e.target.closest('.app-save')) {
        var ah = parseFloat($('input', mine).value);
        if (!(ah > 0)) { toast('Amp-hours has to be a number above zero'); return; }
        rv.ah = String(ah); profile = { ah: rv.ah, chem: rv.chem, hook: rv.hook };
        try { localStorage.setItem('orv-my-rv', JSON.stringify(profile)); } catch (err) { toast('This browser would not save it'); return; }
        card(); toast('Saved');
      }
    });

    function route() {
      var my = location.hash === '#my-rv';
      mine.hidden = !my; home.hidden = my;
      setTab(my ? 'rv' : 'tools');
      if (my) window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', route);
    card(); route();
  }

  // The seasonal card follows the calendar.
  function season(photo) {
    var m = new Date().getMonth();
    var s = (m >= 10 || m <= 2)
      ? ['snow-load', 'snow', 'Snow on the roof?', 'See the load in pounds per square foot.', 'Check snow load']
      : ['tire-date-code', 'towing', 'Heading out?', 'Check how old your tires are first.', 'Read a tire date'];
    return '<a class="app-season" href="/tools/' + s[0] + '"><span><b>' + s[2] + '</b><small>' + s[3] + '</small><em>' + s[4] + '</em></span><img src="' + photo + s[1] + '.jpg" alt="" loading="lazy"></a>';
  }
})();
