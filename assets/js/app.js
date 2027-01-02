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
  /* Main checks first (weight and recall), then the rest grouped by category tag. food-storage is a
     guide now (/guides/food-storage), not one of the 17 tools: linking it here sent readers through a
     redirect and listed 18 links under "tools". */
  var TOOLS = [
    ['weight-calculator', 'road', 'Weight and towing', 'Can my truck pull it?', 'tool-weight-calculator'],
    ['rv-recall-lookup', 'part', 'Recall check', 'Is my RV recalled?', 'tool-rv-recall-lookup'],
    ['tire-date-code', 'road', 'Tire date', 'How old are my tires?', 'tool-tire-date-code'],
    ['battery-runtime', 'power', 'Battery runtime', 'How long will my battery last?', 'tool-battery-runtime'],
    ['shore-power-load', 'power', 'Shore power', 'What can I run at once?', 'tool-shore-power-load'],
    ['solar-sizing', 'power', 'Solar sizing', 'How many panels do I need?', 'tool-solar-sizing'],
    ['watts-to-amps', 'power', 'Watts to amps', 'Convert an appliance label', 'tool-watts-to-amps'],
    ['fuel-cost', 'road', 'Fuel cost', 'What will the trip cost?', 'tool-fuel-cost'],
    ['state-trailer-brake-laws', 'road', 'Brake laws', 'Do I need trailer brakes?', 'tool-state-trailer-brake-laws'],
    ['snow-load', 'road', 'Snow load', 'Is my roof carrying too much?', 'tool-snow-load'],
    ['rv-loan', 'road', 'RV loan', 'What is the monthly payment?', 'tool-rv-loan'],
    ['rv-anode-rod', 'part', 'Anode rod', 'Does my water heater take one?', 'tool-rv-anode-rod'],
    ['rv-toilet-valve', 'part', 'Toilet valve', 'Find the replacement valve', 'tool-rv-toilet-valve'],
    ['rv-water-filter', 'part', 'Water filter', 'Which filter fits?', 'tool-rv-water-filter'],
    ['rv-water-pump-finder', 'part', 'Water pump', 'Replace a SHURflo pump', 'tool-rv-water-pump-finder'],
    ['rv-converter-finder', 'part', 'Converter', 'Replace an old model', 'tool-rv-converter-finder'],
    ['rv-appliance-board-finder', 'part', 'Control board', 'Fridge or generator board', 'tool-rv-appliance-board-finder']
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
  var SPRITE = '/assets/img/icons/sprite.svg?v=32db8ed4';
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="' + SPRITE + '#ic-' + n + '"/></svg>'; }

  if (tool) switcher();
  /* Runs on desktop too, so it must come before the phone-only return just below. */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', answerBars);
  else answerBars();
  if (!phone.matches) {
    if (!tool && !slug) desk();
    // A window narrowed or a tablet rotated into phone width gets the app on reload.
    if (phone.addEventListener) phone.addEventListener('change', function (e) { if (e.matches) location.reload(); });
    return;
  }

  /* ---------------- the desktop tools front page (T, 2026-12-09: "more like tools and less like
     blog posts"): four calculators that answer on the spot, then every tool as a compact link. The
     descriptive cards stay in the page, behind one button. Each calculator repeats the arithmetic of
     its full tool (batteryruntime.js, powerload.js, tiredate.js, rvloan.js): change them together. ---- */
  function desk() {
    var main = $('main'), list = $('.t-grid', main);
    if (!main || !list) return;
    var full = list.closest('.sec');
    function head(icn, name, href) {
      return '<header><span class="desk-ic">' + icon(icn) + '</span><h3>' + name + '</h3><a href="/tools/' + href + '" aria-label="' + name + ', full tool">Full tool</a></header>' +
        '<div class="desk-out" aria-live="polite"><b></b><span></span></div>';
    }
    function seg(name, label, opts, on) {
      return '<div class="desk-seg" role="group" aria-label="' + label + '" data-name="' + name + '">' + opts.map(function (o) {
        return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === on) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function field(name, label, value) {
      return '<label>' + label + '<input inputmode="decimal" autocomplete="off" data-name="' + name + '" value="' + value + '"></label>';
    }
    // name, running watts, starting watts (the figures in powerload.js)
    var LOADS = [['Air conditioner', 1250, 5000, true], ['Microwave', 1500, 1500, true], ['Coffee maker', 900, 900],
      ['Water heater', 1400, 1400], ['Space heater', 1500, 1500], ['Hair dryer', 1500, 1500]];
    var catNames = { power: 'Power', road: 'Road and towing', part: 'Parts & water' };
    /* Full card descriptions live in the static HTML cards for crawlers and no-JS readers.
       Copy them onto the matching tiles here so "Show what each tool does" expands those
       tiles in place instead of unhiding a second, duplicate grid lower on the page. */
    var copyBySlug = {};
    $$('.t-grid .t-card', full).forEach(function (card) {
      var key = (card.getAttribute('href') || '').split('/').pop();
      var copy = $('.t-copy', card);
      if (key && copy) copyBySlug[key] = copy.innerHTML;
    });
    function hero(cls, slug2, icn, eyebrow, title, pitch, cta) {
      return '<a class="desk-hero ' + cls + '" href="/tools/' + slug2 + '"><span class="desk-ic">' + icon(icn) + '</span>' +
        '<span class="desk-hero-in"><small>' + eyebrow + '</small><b>' + title + '</b><span class="desk-hero-p">' + pitch + '</span></span>' +
        '<span class="desk-hero-go">' + cta + ' <i aria-hidden="true">&rsaquo;</i></span></a>';
    }
    var home = el('<div class="desk"><div class="desk-top"><div><h2>RV tools</h2><p class="desk-lede">Every tool runs free in your browser. No account, no paywall.</p></div><input type="search" placeholder="Find a tool by name or part" aria-label="Find a tool"></div>' +
      '<div class="desk-main">' +
      hero('desk-hero-recall', 'rv-recall-lookup', 'tool-rv-recall-lookup', 'Main tool: safety recalls', 'Recall Check', 'Is your RV under recall? Check NHTSA recalls by VIN, or by year, make and model.', 'Check recalls') +
      hero('desk-hero-weight', 'weight-calculator', 'tool-weight-calculator', 'Towing and payload', 'Weight &amp; Towing Calculator', 'Can your truck pull it? See payload, GVWR, tow rating and combined weight against your setup on one drawing.', 'Run the check') +
      '</div>' +
      '<div class="desk-quick-sec"><h3 class="desk-sub-h">Quick calculators</h3><div class="desk-quick">' +
      '<section class="desk-w" data-w="tire">' + head('tool-tire-date-code', 'Tire date', 'tire-date-code') +
        '<div class="desk-in"><label class="desk-dot">Last four digits of the DOT code<input inputmode="numeric" maxlength="4" autocomplete="off" data-name="dot" value="1024"></label>' +
        '<div class="desk-presets"><button type="button" data-age="2">Try 2-year-old</button><button type="button" data-age="6">Try 6-year-old</button></div>' +
        '<p class="desk-tip">First two digits are the week, last two the year. Most makers recommend replacing by year 6.</p></div></section>' +
      '<section class="desk-w" data-w="battery">' + head('tool-battery-runtime', 'Battery runtime', 'battery-runtime') +
        '<div class="desk-in">' + seg('chem', 'Battery type', [['li', 'Lithium'], ['la', 'Lead-acid']], 'li') + field('ah', 'Amp-hours', 100) + field('watts', 'Watts running', 60) + '<p class="desk-tip">Lithium counts 80% of rated amp-hours as usable, lead-acid half.</p></div></section>' +
      '<section class="desk-w" data-w="shore">' + head('tool-shore-power-load', 'Shore power', 'shore-power-load') +
        '<div class="desk-in">' + seg('hook', 'Hookup', [['15', '15 A'], ['20', '20 A'], ['30', '30 A'], ['50', '50 A']], '30') +
        '<div class="desk-loads">' + LOADS.map(function (l) {
          return '<button type="button" data-run="' + l[1] + '" data-start="' + l[2] + '" aria-pressed="' + !!l[3] + '">' + l[0] + '</button>';
        }).join('') + '</div></div></section>' +
      '<section class="desk-w" data-w="loan">' + head('tool-rv-loan', 'RV loan', 'rv-loan') +
        '<div class="desk-in">' + field('price', 'Price', 45000) + field('down', 'Down payment', 9000) + field('apr', 'APR %', 8) +
        seg('years', 'Term', [['5', '5 yr'], ['10', '10 yr'], ['15', '15 yr']], '5') + '</div></section>' +
      '</div></div>' +
      '<div class="desk-browse"><h3 class="desk-sub-h">All 17 tools</h3><div class="desk-cats" role="group" aria-label="Filter tools by group">' +
      [['all', 'All'], ['power', 'Power'], ['road', 'Road and towing'], ['part', 'Parts & water']].map(function (c, i) {
        return '<button type="button" data-cat="' + c[0] + '" aria-pressed="' + (i === 0) + '">' + c[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="desk-all">' + TOOLS.map(function (t) {
        return '<a href="/tools/' + t[0] + '" data-cat="' + t[1] + '"><span class="desk-ic">' + icon(t[4]) + '</span><span class="desk-all-txt"><b>' + t[2] + '</b><small>' + t[3] + '</small><span class="desk-all-copy">' + (copyBySlug[t[0]] || '') + '</span></span><span class="desk-tag">' + (t[0] === 'rv-recall-lookup' ? 'Safety' : catNames[t[1]]) + '</span></a>';
      }).join('') + '<a class="desk-all-next" href="/guides/"><span class="desk-all-txt"><b>Need the how-to steps?</b><small>Every guide, grouped by system</small></span><span class="desk-next-go">Browse guides &rarr;</span></a></div><p class="desk-none" hidden>No tool matches that. Try a part name, like "valve".</p>' +
      '<div class="desk-more-row"><button type="button" class="desk-more" aria-expanded="false">Show what each tool does</button></div></div>');

    function card(name) { return $('[data-w="' + name + '"]', home); }
    function val(name) { return $('[data-name="' + name + '"]', home).value; }
    /* "45k" is 45,000 and "1.2kW" is 1,200. A unit that does not belong in the box is no answer. */
    function num(name) {
      var t = val(name).toLowerCase().replace(/[$,\s]/g, '').replace('kilowatt', 'kwatt');
      var m = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(k?)([a-z%.-]*)$/.exec(t);
      var unit = { ah: /^(ah|amp-?hours?)?\.?$/, watts: /^(w|watts?)?\.?$/, apr: /^%?$/ }[name] || /^(%|dollars?)?$/;
      if (!m || !unit.test(m[3]) || (m[2] && (name === 'ah' || name === 'apr'))) return NaN;
      return m[1] * (m[2] ? 1000 : 1);
    }
    function pick(name) { return $('[data-name="' + name + '"] [aria-pressed="true"]', home).getAttribute('data-v'); }
    function say(w, big, small, state) {
      var out = $('.desk-out', card(w));
      $('b', out).textContent = big; $('span', out).textContent = small;
      out.setAttribute('data-state', state || '');
    }
    function whole(n) { return Math.round(n).toLocaleString('en-US'); }
    function dollars(n, places) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places }); }

    function tire() {
      /* With letters typed, only the last run of digits is the date: "DOT U2LL LMLR 424" is a 1990s tire, not 2424. */
      var t = val('dot'), d = /[a-z]/i.test(t) ? (/(\d+)\s*$/.exec(t) || ['', ''])[1] : t.replace(/\D/g, ''), week = +d.slice(0, 2), year = 2000 + +d.slice(2);
      if (d.length !== 4 || week < 1 || week > 53) return say('tire', 'No date yet', 'Week, then year: four digits');
      var age = Math.floor((Date.now() - new Date(year, 0, 1 + (week - 1) * 7).getTime()) / (365.2425 * 864e5));
      if (age < 0) return say('tire', 'Check the code', 'That week has not happened yet', 'bad');
      say('tire', age < 1 ? 'Under a year' : age === 1 ? '1 year old' : age + ' years old', 'Made in week ' + week + ' of ' + year, age >= 10 ? 'bad' : age >= 5 ? 'warn' : '');
    }
    function battery() {
      var wh = num('ah') * (pick('chem') === 'li' ? 12.8 * 0.8 : 12 * 0.5), load = num('watts');
      if (!(wh > 0 && load > 0)) return say('battery', 'No answer yet', 'Amp-hours and watts, above zero');
      say('battery', (wh / load).toFixed(1) + ' hours', whole(wh) + ' usable watt-hours');
    }
    function shore() {
      var cap = HOOKUP[pick('hook')], run = 0, start = 0;
      $$('.desk-loads [aria-pressed="true"]', home).forEach(function (b) { run += +b.getAttribute('data-run'); start += +b.getAttribute('data-start'); });
      // Only the air conditioner has a start above its running watts. Same rules as powerload.js.
      var ac = start > run, alone = ac && run === 1250, leg = cap === 12000 ? 6000 : cap;
      if (cap === 1800 && ac) return say('shore', 'Not on 15 amps', 'An air conditioner needs at least a 20 amp breaker.', 'bad');
      if (run > cap) return say('shore', whole(run - cap) + ' W over', 'The breaker trips. Turn something off.', 'bad');
      if (run > leg) return say('shore', 'Only if split', 'Each half of a 50 amp cord carries 6,000 W. Spread these across both.', 'warn');
      if (start > leg - (ac ? 300 : 0) && !(alone && cap >= 3600)) return say('shore', whole(cap - run) + ' W left', alone ? 'Starting it can pull ' + whole(start) + ' W: keep everything else off' : 'Starting surge can reach ' + whole(start) + ' W: start the air conditioner first', 'warn');
      if (run > leg * 0.8) return say('shore', whole(cap - run) + ' W left', 'Fine for a short run. For hours at a time, keep it under ' + whole(leg * 0.8) + ' W.', 'warn');
      say('shore', whole(cap - run) + ' W left', whole(run) + ' of ' + whole(cap) + ' W running');
    }
    function loan() {
      var price = num('price'), apr = num('apr'), typed = val('down').trim(), down = typed ? num('down') : 0, months = +pick('years') * 12;
      if (/%/.test(typed)) down = price * down / 100;
      if (!(price > 0 && apr >= 0 && apr <= 100 && down >= 0)) return say('loan', 'No answer yet', 'Check the price, down payment and rate');
      var owed = price - down, r = apr / 1200;
      if (owed <= 0) return say('loan', 'Nothing to borrow', 'The down payment covers the price');
      var m = r > 0 ? owed * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1) : owed / months;
      say('loan', dollars(m, 2) + ' a month', dollars(m * months - owed, 0) + ' total interest');
    }
    function answer() { tire(); battery(); shore(); loan(); }

    var search = $('.desk-top input', home), cat = 'all';
    function applyFilter() {
      var q = search.value.trim().toLowerCase(), n = 0;
      $$('.desk-all a:not(.desk-all-next)', home).forEach(function (a) {
        var okCat = cat === 'all' || a.getAttribute('data-cat') === cat;
        var okQ = !q || a.textContent.toLowerCase().indexOf(q) >= 0;
        a.hidden = !(okCat && okQ);
        if (!a.hidden) n++;
      });
      $('.desk-all-next', home).hidden = cat !== 'all' || !!q;
      $('.desk-quick-sec', home).hidden = !!q;
      $('.desk-main', home).hidden = !!q;
      $('.desk-browse', home).hidden = !!q;
      $('.desk-none', home).hidden = n > 0;
    }
    home.addEventListener('input', function (e) {
      if (e.target !== search) return answer();
      applyFilter();
    });
    var more = $('.desk-more', home);
    function showAll(open) {
      $('.desk-all', home).classList.toggle('is-open', open);
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Hide the descriptions' : 'Show what each tool does';
    }
    home.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b === more) return showAll(more.getAttribute('aria-expanded') !== 'true');
      if (b.parentNode.classList.contains('desk-cats')) {
        cat = b.getAttribute('data-cat');
        $$('button', b.parentNode).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        applyFilter();
        return;
      }
      if (b.parentNode.classList.contains('desk-presets')) {
        var d = new Date(), yr = (d.getFullYear() - +b.getAttribute('data-age')) % 100;
        $('[data-name="dot"]', home).value = '10' + (yr < 10 ? '0' : '') + yr;
        tire();
        return;
      }
      var group = b.parentNode;
      if (group.classList.contains('desk-loads')) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      else $$('button', group).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      answer();
    });
    document.documentElement.classList.add('has-desk');
    full.classList.add('desk-folded');
    main.insertBefore(home, main.firstChild);
    // A link to one card (/tools/#tool-fuel-cost) still lands on that card up top.
    if (/^#tool-/.test(location.hash)) {
      var targetSlug = location.hash.slice(6), hit = null;
      $$('.desk-all a', home).forEach(function (a) {
        if ((a.getAttribute('href') || '').split('/').pop() === targetSlug) hit = a;
      });
      if (hit) hit.scrollIntoView();
    }
    answer();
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
  /* the battery type is one answer, shared with /my-rv and the checklists (rvgear.js) */
  function gear() {
    try {
      var car = JSON.parse(localStorage.getItem('myrv'));
      return car ? car.has || {} : JSON.parse(localStorage.getItem('myrv-has')) || {};
    } catch (e) { return {}; }
  }
  var known = gear(), chemKnown = known.lithium === 1 || known.leadacid === 1 || known.agm === 1 || known.lithium === 0;
  if (chemKnown) rv.chem = known.lithium === 1 ? 'lifepo4' : 'lead';
  function keepChem(chem) {
    var has = gear(), lithium = chem === 'lifepo4';
    has.lithium = lithium ? 1 : 0;
    if (lithium) has.leadacid = has.agm = 0;
    else if (has.agm !== 1) has.leadacid = 1;
    var car = JSON.parse(localStorage.getItem('myrv'));
    if (car) { car.has = has; localStorage.setItem('myrv', JSON.stringify(car)); }
    else localStorage.setItem('myrv-has', JSON.stringify(has));
  }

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

  /* ---------------- bottom answer bar, shared by every calculator that has one ----------------
     Eight pages carry a fixed button.sz-bar (solar, battery runtime, shore power, and the five
     viz calculators). Each used to hide as soon as its whole tool card scrolled away, so the bar
     vanished partway down the page. Now one controller keeps it up from when the inline answer
     leaves the screen all the way down, and stops it right above the footer (whose first band is
     Back to top) and above the fixed bottom tool dock. */
  function answerBars() {
    var bars = $$('button.sz-bar').filter(function (b) {
      return getComputedStyle(b).position === 'fixed' && b.id.indexOf('-bar') === b.id.length - 4;
    });
    if (!bars.length) return;
    var dockEls = $$('.app-dock, .app-tabs');
    var headEls = $$('nav.main, .app-bar');
    var footer = document.getElementById('site-footer') || document.querySelector('footer');
    /* The last line of every calculator ("Something wrong here?") sits right above the footer, where the
       bar parks. Leave room for the bar under it, or the line can never be read or tapped. */
    var last = document.querySelector('.page-foot'), room = 0;
    var ticking = false;
    function dockLift(vh) {
      var lift = 0;
      dockEls.forEach(function (d) {
        var cs = getComputedStyle(d);
        if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
        var r = d.getBoundingClientRect();
        if (r.height <= 0 || r.width < window.innerWidth * 0.8 || r.bottom < vh - 2 || r.top >= vh) return;
        lift = Math.max(lift, vh - r.top);
      });
      return lift;
    }
    function update() {
      ticking = false;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var base = dockLift(vh), footRise = footer ? Math.max(0, vh - footer.getBoundingClientRect().top) : 0;
      var topEdge = 0;
      headEls.forEach(function (h) {
        var cs = getComputedStyle(h);
        if ((cs.position !== 'sticky' && cs.position !== 'fixed') || cs.display === 'none' || cs.visibility === 'hidden') return;
        var r = h.getBoundingClientRect();
        if (r.height > 0 && r.top < vh && r.bottom > 0) topEdge = Math.max(topEdge, Math.min(r.bottom, 160));
      });
      bars.forEach(function (bar) {
        var anchor = document.getElementById(bar.id.slice(0, -4) + '-top');
        var bh = bar.offsetHeight || 56;
        if (last && bh + 12 > room) { room = bh + 12; last.style.marginBottom = room + 'px'; }
        var bottom = Math.max(base, footRise);
        /* Once the reader is deep inside the footer (its top edge is higher than the bar can
           rise), let go rather than floating over the footer links or the Back to top band. */
        var overFooter = bottom > vh - bh - 24;
        bar.style.bottom = Math.round(Math.min(bottom, vh - bh)) + 'px';
        if (!anchor) { bar.hidden = overFooter; return; }
        var ar = anchor.getBoundingClientRect();
        bar.hidden = overFooter || (ar.bottom > topEdge + 8 && ar.top < vh - 24);
      });
    }
    function schedule() {
      if (ticking) return;
      ticking = true;
      (window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); })(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    document.addEventListener('input', schedule);
    document.addEventListener('click', function () { setTimeout(schedule, 50); });
    if (window.ResizeObserver) new window.ResizeObserver(schedule).observe(document.body);
    update();
    schedule();
  }
  // The tools home is a different page on a wide screen and holds nothing typed, so it reloads. A tool
  // page keeps what was typed and only hides the phone pieces (app.css).
  if (!tool && phone.addEventListener) phone.addEventListener('change', function (e) { if (!e.matches) location.reload(); });

  /* ---------------- one tool ---------------- */
  function toolPage() {
    var main = $('main');
    var bar = el('<div class="app-bar"><a href="/tools/" class="app-back">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Tools</a>' +
      '<span class="app-title"></span><button type="button" class="app-share">Share</button></div>');
    $('.app-title', bar).textContent = tool[2];
    // The site's own top bar (logo and menu) comes first; the app bar sits under it.
    var siteNav = $('#site-nav');
    if (siteNav) siteNav.parentNode.insertBefore(bar, siteNav.nextSibling);
    else body.insertBefore(bar, body.firstChild);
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
    if (!profile && !chemKnown) return;
    if (slug === 'battery-runtime') {
      var ah = $('#b-ah');
      if (profile && ah && !ah.value) { ah.value = rv.ah; ah.dispatchEvent(new Event('input', { bubbles: true })); }
      var chem = $('#b-chem-seg [data-chem="' + rv.chem + '"]');
      if (chem) chem.click();
    }
    if (profile && slug === 'shore-power-load') {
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
      // At the top of the page the title bar sits lower, under the site's own bar, and used to cover this.
      var bar = $('.app-bar');
      if (bar) pill.style.top = (bar.getBoundingClientRect().bottom + 6) + 'px';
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
      '<div class="app-mine-card"><img src="' + photo + 'motorhome-camp.jpg" alt="" fetchpriority="high"><div class="app-mine-card-in"><h3>Your RV</h3><p></p><div class="app-stats">' +
      '<a href="/tools/battery-runtime"><b class="app-run"></b><span>battery runtime at 60 W</span></a>' +
      '<a href="/tools/shore-power-load"><b class="app-watts"></b><span class="app-watts-of"></span></a></div></div></div>' +
      '<a class="app-recall" href="/tools/rv-recall-lookup"><i>' + icon('tool-rv-recall-lookup') + '</i><span><b>Recall check</b><small>Is your RV recalled? Check NHTSA by VIN or make and model.</small></span><em aria-hidden="true">&rsaquo;</em></a>' +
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

    var mine = el('<div class="app-myrv" hidden><h2>My RV</h2><p>Set it once and the tools fill themselves in. Saved in this browser only.</p>' +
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
        try { localStorage.setItem('orv-my-rv', JSON.stringify(profile)); keepChem(rv.chem); } catch (err) { toast('This browser would not save it'); return; }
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
