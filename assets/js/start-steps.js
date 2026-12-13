/* The first six steps on the new owner guide: one at first, the next as you reach it.
   Every step is in the HTML already; this only hides and shows, and remembers the ticks. */
(function () {
  var box = document.querySelector('.steps');
  if (!box) return;
  var cards = [].slice.call(box.querySelectorAll('.step-card'));
  var chips = [].slice.call(box.querySelectorAll('.step-nav a'));
  var nav = box.querySelector('.step-nav');
  var more = box.querySelector('.step-more');
  if (!nav || !more || !cards.length) return;
  var ticks = {};
  var shown = 0;
  var current = -1;
  var lastY = scrollY;
  try { ticks = JSON.parse(localStorage.getItem('rv-first-steps') || '{}'); } catch (e) {}

  box.querySelectorAll('input[data-tick]').forEach(function (input) {
    input.checked = !!ticks[input.getAttribute('data-tick')];
    input.addEventListener('change', function () {
      ticks[input.getAttribute('data-tick')] = input.checked;
      try { localStorage.setItem('rv-first-steps', JSON.stringify(ticks)); } catch (e) {}
    });
  });

  function show(count) {
    while (shown < count && shown < cards.length) cards[shown++].removeAttribute('hidden');
    more.hidden = shown >= cards.length;
    if (!more.hidden) more.textContent = 'Keep going: ' + chips[shown].textContent;
  }

  function mark() {
    var at = 0;
    cards.forEach(function (card, i) {
      if (!card.hasAttribute('hidden') && card.getBoundingClientRect().top < innerHeight * 0.4) at = i;
    });
    if (at === current) return;
    current = at;
    chips.forEach(function (chip, i) { chip.classList.toggle('on', i === at); });
    nav.scrollLeft = chips[at].offsetLeft - 16;
  }

  function pin() {
    var head = document.querySelector('nav.main');
    if (head) nav.style.top = (head.offsetHeight - 1) + 'px';
  }

  /* A jump to something further down must not add steps above it while the page is still
     scrolling, or it lands short. Open them all first. */
  function openFor(hash) {
    var target = hash && document.getElementById(hash.slice(1));
    if (!target || box.contains(target) || !(box.compareDocumentPosition(target) & 4)) return null;
    show(cards.length);
    return target;
  }

  function fromHash() {
    var m = /^#step-([1-6])$/.exec(location.hash);
    if (!m) {
      var target = openFor(location.hash);
      if (target) target.scrollIntoView();
      return;
    }
    show(+m[1]);
    cards[+m[1] - 1].scrollIntoView();
  }

  cards.forEach(function (card, i) {
    card.setAttribute('hidden', 'until-found');
    card.addEventListener('beforematch', function () { show(i + 1); });
  });
  show(1);

  addEventListener('scroll', function () {
    /* Only while reading downward: adding a step when scrolling back up would move the page. */
    var top = more.getBoundingClientRect().top;
    if (!more.hidden && scrollY > lastY && top > 0 && top < innerHeight + 200) show(shown + 1);
    lastY = scrollY;
    mark();
  }, { passive: true });
  more.addEventListener('click', function () { show(shown + 1); });
  chips.forEach(function (chip, i) {
    chip.addEventListener('click', function (event) {
      event.preventDefault();
      show(i + 1);
      history.replaceState(null, '', location.pathname + '#step-' + (i + 1));
      cards[i].scrollIntoView();
      mark();
    });
  });
  addEventListener('hashchange', fromHash);
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href*="#"]');
    if (link && link.pathname === location.pathname) openFor(link.hash);
  }, true);
  addEventListener('beforeprint', function () { show(cards.length); });
  addEventListener('resize', pin);
  pin();
  fromHash();
  mark();
})();
