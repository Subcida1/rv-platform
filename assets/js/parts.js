/* Narrow the parts lists.
 *
 * The page is nine <details> lists with a <details> card per part, all in the HTML, so it opens and
 * reads without script. This only hides what the reader filtered out, opens the lists a search
 * matched, and opens whatever a #fragment points at.
 *
 * RV TYPE: a universal part (scope=all) and an unchecked one (scope=unreviewed) are never hidden.
 * motorhome and towable hide on the other side; specific hides unless data-fit names the class.
 * A converted bus drives like a motorhome and is built from the same parts, so it shows whatever a
 * Class A, B or C can have.
 * A truck camper is carried, not towed, and has no engine, so it is on neither side.
 */
(function () {
  'use strict';
  var q = document.getElementById('parts-q');
  var chips = document.getElementById('parts-rv');
  if (!q || !chips) return;

  var empty = document.getElementById('parts-empty');
  var lists = Array.prototype.slice.call(document.querySelectorAll('.parts-sys'));
  var parts = Array.prototype.slice.call(document.querySelectorAll('.part'));
  var buttons = Array.prototype.slice.call(chips.querySelectorAll('button'));
  var MOTORHOME_FITS = ['class-a', 'class-b', 'class-c', 'bus'];
  var TOWABLE_FITS = ['travel-trailer', 'fifth-wheel', 'pop-up'];
  var rvPick = '';
  var before = null; // which lists were open before the search started

  function fitsRv(el) {
    if (!rvPick) return true;
    var scope = el.getAttribute('data-scope') || 'unreviewed';
    if (scope === 'motorhome') return MOTORHOME_FITS.indexOf(rvPick) > -1;
    if (scope === 'towable') return TOWABLE_FITS.indexOf(rvPick) > -1;
    if (scope !== 'specific') return true;
    var fit = (el.getAttribute('data-fit') || '').split(/\s+/).filter(Boolean);
    if (rvPick === 'bus') return !fit.length || fit.some(function (f) { return MOTORHOME_FITS.indexOf(f) > -1; });
    return !fit.length || fit.indexOf(rvPick) > -1;
  }

  /* The site's one matching rule (search-match.js, which site.js injects), word by word. The plain
   * substring is the floor for the moment before it arrives. */
  function matcher(term) {
    var M = window.RVSearchMatch;
    var prep = M && M.prepare(term);
    if (prep) {
      var loose = function (hay) { return M.matches(M.norm(hay), prep); };
      /* A one or two letter word ("ac") sits inside half the list, so it has to be a whole word.
       * If nothing has it as a word, the reader is still typing: fall back to the site rule. */
      var tiny = prep.words.filter(function (w) { return w.length < 3 && /^\w+$/.test(w); });
      if (!tiny.length) return loose;
      var strict = function (hay) {
        var h = M.norm(hay);
        return M.matches(h, prep) && tiny.every(function (w) { return new RegExp('\\b' + w + '\\b').test(h); });
      };
      var any = parts.some(function (el) { return strict(el.getAttribute('data-search') || ''); });
      return any ? strict : loose;
    }
    var t = term.toLowerCase();
    return function (hay) { return hay.indexOf(t) > -1; };
  }

  function apply() {
    var term = q.value.trim();
    var hit = term ? matcher(term) : null;
    var total = 0;
    if (hit && !before) before = lists.map(function (l) { return l.open; });
    parts.forEach(function (el) {
      el.hidden = !(fitsRv(el) && (!hit || hit(el.getAttribute('data-search') || '')));
    });
    lists.forEach(function (list, i) {
      var n = list.querySelectorAll('.part:not([hidden])').length;
      var count = list.querySelector('.parts-n span');
      if (count) count.textContent = n;
      list.hidden = !n;
      total += n;
      if (hit) list.open = !!n;
      else if (before) list.open = before[i];
    });
    if (!hit) before = null;
    if (empty) empty.hidden = total > 0;
  }

  /* A link to #a-system or #part-a-part opens it. A filter hiding the target is cleared first. */
  function fromHash() {
    var id = ((window.location && window.location.hash) || '').slice(1);
    var el = id && document.getElementById(id);
    if (!el) return;
    var list = el.getAttribute('data-system') ?
      document.getElementById(el.getAttribute('data-system')) : el;
    if (lists.indexOf(list) < 0) return;
    if (el.hidden || list.hidden) { q.value = ''; pick(''); }
    list.open = true;
    el.open = true;
    if (el.scrollIntoView) el.scrollIntoView();
  }

  function pick(value) {
    rvPick = value;
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-rv') === value ? 'true' : 'false');
    });
    apply();
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { pick(b.getAttribute('data-rv')); });
  });
  q.addEventListener('input', apply);

  /* PAPER GETS EVERY LIST OPEN, then the page goes back the way the reader had it. */
  var shut = [];
  if (window.addEventListener) {
    window.addEventListener('beforeprint', function () {
      shut = lists.concat(parts).filter(function (d) { return !d.open; });
      shut.forEach(function (d) { d.open = true; });
    });
    window.addEventListener('afterprint', function () {
      shut.forEach(function (d) { d.open = false; });
      shut = [];
    });
    window.addEventListener('hashchange', fromHash);
  }
  apply();
  fromHash();
})();
