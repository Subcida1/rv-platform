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
          /* the line's model year, or the row's own where that floorplan is another year */
          var own = row.querySelector('th small:not(.rs-kind)'), at = own || line.querySelector('.rs-small');
          /* a toy hauler inside a travel trailer line: found under both types, and by the words */
          var kind = row.querySelector('.rs-kind'), words = kind ? kind.textContent.toLowerCase() : '';
          return { el: row, text: (row.querySelector('a').textContent.toLowerCase() + ' ' + words).trim(), type: words.replace(' ', '-'),
            year: (/\b20\d\d\b/.exec(at.textContent) || [''])[0] };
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

  /* the words of a search that name a maker, model or type we have */
  function known(words) {
    return words.filter(function (w) {
      return w.length > 1 && makers.some(function (m) {
        return m.lines.some(function (l) { return (!type || l.type === type || l.rows.some(function (r) { return r.type === type; })) && fits([w], l.text, ''); });
      });
    });
  }

  function run() {
    var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    var found = filter(words), some = words.length > 1 && !found.plans ? known(words) : [];
    /* "jay flight 264bh" is a model we have and a floorplan we do not: show what we have */
    if (some.length) {
      var rest = words.filter(function (w) { return some.indexOf(w) < 0; });
      found = filter(some);
      if (found.plans && rest.length) {
        status.textContent = 'We do not have "' + rest.join(' ') + '". Here is what we have for "' + some.join(' ') + '": ' + tally(found) + '.';
        return;
      }
    }
    status.textContent = !words.length && !type ? before : !found.plans ? none() : tally(found);
  }
  function tally(f) { return plural(f.plans, 'floorplan') + ' in ' + plural(f.hits, 'model line'); }

  function filter(words) {
    var hits = [], plans = 0, open = [];
    makers.forEach(function (maker) {
      var any = false;
      maker.lines.forEach(function (line) {
        var shown = 0;
        line.rows.forEach(function (row) {
          /* "2027 jay flight": the year is not part of a floorplan's name */
          var right = !type || line.type === type || row.type === type;
          var hit = right && fits(words.filter(function (w) { return w !== row.year; }), line.text, row.text);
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
    return { plans: plans, hits: hits.length };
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

  /* "Save to My RV" takes the model along, and the floorplan when the search has left only one. */
  function carry(line) {
    var rows = line.querySelectorAll('tbody tr:not([hidden]) th a');
    line.querySelector('.rs-save a').hash = 'pick=' + line.id +
      (rows.length === 1 ? '/' + encodeURIComponent(rows[0].textContent) : '');
  }
  list.addEventListener('toggle', function (e) {
    if (e.target.classList.contains('rs-line') && e.target.open) carry(e.target);
  }, true);
  list.addEventListener('click', function (e) {
    var a = e.target.closest('.rs-save a');
    if (a) carry(a.closest('.rs-line'));
  });

  /* A link to #jayco or #jayco-jay-flight opens that maker or model line, whatever was searched. */
  function show() {
    var el = location.hash && document.getElementById(location.hash.slice(1));
    if (!el || !list.contains(el)) return;
    if (el.hidden || el.closest('[hidden]')) { input.value = ''; chips[0].click(); }
    for (var d = el; d && d !== list; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true;
    el.scrollIntoView();
  }
  window.addEventListener('hashchange', show);
  show();
  /* coming back, the browser refills the box but not the list */
  window.addEventListener('pageshow', function () { if (input.value) run(); });
})();
