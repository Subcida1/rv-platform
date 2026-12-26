/* Search and filter the spec tables. Every row is already in the HTML, so this only shows,
   hides and opens them, and the page reads fine with JavaScript off. */
(function () {
  'use strict';
  var input = document.getElementById('man-q');
  var status = document.getElementById('man-status');
  var list = document.getElementById('rs-list');
  if (!input || !status || !list) return;
  var chips = [].slice.call(document.querySelectorAll('.rs-types .chip'));
  var makers = [].slice.call(list.querySelectorAll('.js-maker')).map(function (el) {
    return { el: el, lines: [].slice.call(el.querySelectorAll('.rs-line')).map(function (line) {
      return { el: line, text: line.getAttribute('data-s'), type: line.getAttribute('data-t'),
        rows: [].slice.call(line.querySelectorAll('tbody tr')).map(function (row) {
          return { el: row, text: row.querySelector('a').textContent.toLowerCase() };
        }) };
    }) };
  });
  var before = status.textContent;
  var type = '';

  /* "jay flight" shows the whole line; "jay flight 28" only its matching floorplans. */
  function fits(words, line, plan) {
    var squash = function (s) { return s.replace(/[^a-z0-9]/g, ''); };
    return words.every(function (w, i) {
      /* one letter would match almost anything: after "class" it is the class, and anywhere
         else it is the start of a word still being typed */
      if (/^[a-z]$/.test(w)) {
        return words[i - 1] === 'class' ? (' ' + line + ' ').indexOf(' class ' + w + ' ') >= 0
          : (' ' + line).indexOf(' ' + w) >= 0 || plan.indexOf(w) >= 0;
      }
      if (line.indexOf(w) >= 0 || plan.indexOf(w) >= 0) return true;
      /* "jayflight" and "280-bhs" */
      var s = squash(w);
      return s.length >= 5 && (squash(line).indexOf(s) >= 0 || squash(plan).indexOf(s) >= 0);
    });
  }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function none() {
    if (type) return 'No match in this type. Pick All types to search everything.';
    var names = makers.map(function (m) { return m.el.querySelector('h2').textContent; });
    return 'No match. So far we have specs for ' + names.slice(0, -1).join(', ') + ' and ' +
      names[names.length - 1] + '.';
  }

  function run() {
    var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    var hits = [], plans = 0, open = [];
    makers.forEach(function (maker) {
      var any = false;
      maker.lines.forEach(function (line) {
        var right = !type || line.type === type;
        var shown = 0;
        line.rows.forEach(function (row) {
          var hit = right && fits(words, line.text, row.text);
          row.el.hidden = !hit;
          if (hit) shown++;
        });
        line.el.hidden = !shown;
        if (shown) { any = true; plans += shown; hits.push(line); }
      });
      maker.el.hidden = !any;
      if (any) open.push(maker);
    });
    var searching = words.length > 0;
    makers.forEach(function (m) { m.el.open = searching && open.length <= 3 && open.indexOf(m) >= 0; });
    makers.forEach(function (m) {
      m.lines.forEach(function (l) { l.el.open = searching && hits.length <= 2 && hits.indexOf(l) >= 0; });
    });
    status.textContent = !searching && !type ? before
      : !plans ? none()
      : plural(plans, 'floorplan') + ' in ' + plural(hits.length, 'model line');
  }

  var wait = null;
  input.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(run, 120); });
  chips.forEach(function (chip) {
    chip.setAttribute('aria-pressed', String(chip.classList.contains('on')));
    chip.addEventListener('click', function () {
      type = chip.getAttribute('data-type');
      chips.forEach(function (c) {
        c.classList.toggle('on', c === chip);
        c.setAttribute('aria-pressed', String(c === chip));
      });
      run();
    });
  });

  /* A link to #jayco or #jayco-jay-flight opens that maker or model line. */
  function show() {
    var el = location.hash && document.getElementById(location.hash.slice(1));
    if (!el || !list.contains(el)) return;
    for (var d = el; d && d !== list; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true;
    el.scrollIntoView();
  }
  window.addEventListener('hashchange', show);
  show();
})();
