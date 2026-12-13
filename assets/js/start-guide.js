/* The new owner guide: search, bookmarks, the contents rail and the "where you are" bar.
   The whole guide and its index are in the HTML; this only adds to them. */
(function () {
  var guide = document.querySelector('.g-guide');
  if (!guide) return;
  var $ = function (s) { return guide.querySelector(s); };
  var all = function (s, root) { return [].slice.call((root || guide).querySelectorAll(s)); };
  var bar = $('.g-bar'), rail = $('.g-rail'), sheet = $('.g-sheet'), top = $('.g-top');
  var index = $('.g-index'), search = $('.g-search');
  var chapters = all('.g-ch');
  var heads = all('.g-sec > h3, .g-sec > summary');
  if (!bar || !rail || !sheet || !top || !index || !search) return;
  var KEY = 'rv-guide-saved';
  var saved = [];
  try { saved = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {}
  var url = location.pathname.replace(/^\//, '');
  var nameOf = {};
  heads.forEach(function (h) { nameOf[h.id] = h.textContent; });

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function link(id, text) {
    var a = el('a', '', text);
    a.href = url + '#' + id;
    return a;
  }

  /* The rail and the sheet are copies of the index in the page, with the saved topics above. */
  function draw() {
    [rail, sheet.querySelector('div')].forEach(function (box) {
      box.textContent = '';
      var mine = el('nav', 'g-saved');
      mine.appendChild(el('p', '', 'Saved (' + saved.length + ')'));
      saved.forEach(function (id) { if (nameOf[id]) mine.appendChild(link(id, nameOf[id])); });
      if (!saved.length) mine.appendChild(el('span', '', 'Tap the star on any topic.'));
      box.appendChild(mine);
      var copy = index.cloneNode(true);
      copy.className = 'g-index g-copy';
      box.appendChild(copy);
    });
    all('.g-save').forEach(function (b) {
      var on = saved.indexOf(b.getAttribute('data-id')) > -1;
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? '★' : '☆';
    });
    current = '';
    spy();
  }

  heads.forEach(function (h) {
    if (h.tagName !== 'H3') return;
    var b = el('button', 'g-save');
    b.type = 'button';
    b.setAttribute('data-id', h.id);
    b.setAttribute('aria-label', 'Save ' + h.textContent);
    h.parentNode.appendChild(b);
    b.addEventListener('click', function () {
      var at = saved.indexOf(h.id);
      if (at > -1) saved.splice(at, 1); else saved.push(h.id);
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}
      draw();
    });
  });

  /* Where the reader is. */
  var current = '';
  function offset() {
    var nav = document.querySelector('nav.main');
    return nav && getComputedStyle(nav).position === 'sticky' ? nav.offsetHeight : 0;
  }
  function spy() {
    var line = offset() + 90, ch = null, sec = null;
    chapters.forEach(function (c) { if (c.getBoundingClientRect().top < line) ch = c; });
    if (ch) all('.g-sec > h3, .g-sec > summary', ch).forEach(function (h) {
      if (h.getBoundingClientRect().top < line) sec = h;
    });
    var box = guide.getBoundingClientRect();
    var done = Math.min(1, Math.max(0, -box.top / (box.height - innerHeight)));
    bar.querySelector('i').style.width = 100 * done + '%';
    top.hidden = -box.top < 1500;
    var key = (ch ? ch.getAttribute('data-ch') : '') + '/' + (sec ? sec.id : '');
    if (key === current) return;
    current = key;
    var title = ch ? ch.querySelector('h2').textContent : 'New RV Owner Starter Guide';
    bar.querySelector('small').textContent = ch ? ch.querySelector('.sec-eyebrow').textContent + ': ' + title : 'You are at the top';
    bar.querySelector('b').textContent = sec ? sec.textContent : title;
    all('.g-rail .g-copy li[data-ch], .g-sheet .g-copy li[data-ch]').forEach(function (li) {
      li.classList.toggle('on', !!ch && li.getAttribute('data-ch') === ch.getAttribute('data-ch'));
    });
    all('.g-rail .g-copy ul a, .g-sheet .g-copy ul a').forEach(function (a) {
      a.classList.toggle('on', !!sec && a.hash === '#' + sec.id);
    });
  }

  /* A jump lands below the sticky bars. Photographs above the target can still be loading,
     so settle once more after the first scroll. */
  function go(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var box = target.closest('details');
    if (box) box.open = true;
    var at = target.tagName === 'H2' ? target.closest('.g-ch') || target : target;
    function jump() {
      var by = at.getBoundingClientRect().top - (offset() + bar.offsetHeight + 8);
      scrollBy({ top: by, behavior: 'instant' });
    }
    jump();
    requestAnimationFrame(jump);
    setTimeout(jump, 120);
    history.replaceState(null, '', location.pathname + '#' + id);
  }
  document.addEventListener('click', function (event) {
    var a = event.target.closest && event.target.closest('a[href*="#"]');
    if (!a || a.pathname !== location.pathname || !document.getElementById(a.hash.slice(1))) return;
    event.preventDefault();
    if (sheet.open) sheet.close();
    go(a.hash.slice(1));
  });

  bar.querySelector('button').addEventListener('click', function () {
    sheet.showModal();
    sheet.scrollTop = 0;
  });
  sheet.querySelector('button').addEventListener('click', function () { sheet.close(); });
  top.addEventListener('click', function () {
    (getComputedStyle(index).display === 'none' ? guide : index).scrollIntoView({ behavior: 'instant' });
  });

  /* One search box over this guide and the rest of the site. */
  var input = search.querySelector('input'), hits = search.querySelector('ul'), topics = null;
  var SAME = { fridge: 'refrigerator', ac: 'air condition', poop: 'black tank', smell: 'odor', heater: 'furnace' };
  function has(text, word) { return text.indexOf(word) > -1 || (!!SAME[word] && text.indexOf(SAME[word]) > -1); }
  function score(words, title, text) {
    var found = 0, points = 0;
    words.forEach(function (w) {
      if (has(title, w)) { found++; points += 3; } else if (has(text, w)) { found++; points += 1; }
    });
    return found === words.length || (words.length > 2 && found === words.length - 1) ? points : 0;
  }
  function best(list, words, title, text, n) {
    return list.map(function (x) { return [score(words, title(x), text(x)), x]; })
      .filter(function (p) { return p[0]; })
      .sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, n).map(function (p) { return p[1]; });
  }
  function row(a, note) {
    var li = el('li');
    a.appendChild(el('small', '', note));
    li.appendChild(a);
    hits.appendChild(li);
  }
  function run() {
    var words = input.value.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; });
    hits.textContent = '';
    if (!words.length) return;
    if (!topics) topics = heads.map(function (h) {
      var chapter = h.closest('.g-ch').querySelector('h2').textContent;
      return { id: h.id, name: h.textContent, title: h.textContent.toLowerCase(),
        text: (h.parentNode.textContent + ' ' + chapter).toLowerCase(), chapter: chapter };
    });
    best(topics, words, function (t) { return t.title; }, function (t) { return t.text; }, 6)
      .forEach(function (t) { row(link(t.id, t.name), 'In this guide: ' + t.chapter); });
    var site = (window.RV_SEARCH || []).filter(function (x) { return /^\/?(guides|tools|parts)\b/.test(x.u); });
    best(site, words, function (x) { return String(x.t).toLowerCase(); },
      function (x) { return (String(x.k || '') + ' ' + String(x.d || '')).toLowerCase(); }, 4)
      .forEach(function (x) {
        var a = el('a', '', x.t);
        a.href = x.u;
        row(a, 'Elsewhere on OriginRV');
      });
    if (!hits.children.length) hits.appendChild(el('li', '', 'Nothing matches. Try one word.'));
  }
  input.addEventListener('focus', function () {
    if (window.RV_SEARCH || window.RV_GUIDE_INDEX) return;
    window.RV_GUIDE_INDEX = 1;
    var s = document.createElement('script');
    s.src = 'assets/js/search-index.js';
    s.onload = run;
    document.head.appendChild(s);
  });
  input.addEventListener('input', run);

  function pin() { guide.style.setProperty('--g-top', offset() + 'px'); }

  guide.classList.add('g-on');
  bar.hidden = false;
  search.hidden = false;
  pin();
  draw();
  addEventListener('scroll', spy, { passive: true });
  addEventListener('resize', function () { pin(); spy(); });
  if (location.hash) go(location.hash.slice(1));
})();
