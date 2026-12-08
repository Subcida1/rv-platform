/* Food storage trip packer: decides where each food goes. No screen code here.
   Same list, same plan, whatever order the food was tapped in.
   A list entry may carry held and froze: of its first `held` packages, `froze` are already
   frozen and stay in the freezer, and the rest have been out of it and stay out. */
(function (root) {
  var D = typeof module !== 'undefined' && module.exports ? require('./foodstorage-data.js') : root.FS_DATA;
  var LABELS = { freezer: 'Freezer', top: 'Fridge top shelf', middle: 'Fridge middle shelf',
    bottom: 'Fridge bottom shelf', door: 'Fridge door', cooler: 'Cooler' };
  var FRIDGE = ['top', 'middle', 'bottom', 'door'];

  /* Cubic inches. Only part of any space is usable: air has to move and packages
     never tile perfectly. These shares are our estimates. */
  var FOOT = 1728, USABLE = 0.65;
  function makeSpots(setup) {
    var spots = [];
    function add(id, kind, label, cuft) { spots.push({ id: id, kind: kind, label: label, cap: Math.round(cuft * FOOT), used: 0, items: [], foods: [] }); }
    var f = setup.fridge * USABLE;
    if (setup.freezer) add('freezer', 'freezer', LABELS.freezer, setup.freezer * USABLE);
    ['top', 'middle', 'bottom'].forEach(function (k) { add(k, k, LABELS[k], f * 0.28); });
    add('door', 'door', LABELS.door, f * 0.16);
    /* A cooler gives about half its inside to ice. */
    if (setup.cooler) add('cooler', 'cooler', LABELS.cooler, setup.cooler / 29.9 * 0.5);
    for (var i = 1; i <= setup.pantry; i++) add('pantry-' + i, 'pantry', 'Pantry spot ' + i, setup.pantrySize * USABLE);
    return spots;
  }

  /* Never allowed, however full everything else is. */
  function blocked(food, spot) {
    var raw = spot.foods.some(function (f) { return f.rawMeat; });
    if (spot.kind === 'bottom') return !food.rawMeat && raw && (food.readyToEat || food.group === 'produce');
    if (spot.kind === 'cooler') {
      if (food.rawMeat) return spot.foods.some(function (f) { return !f.rawMeat; });
      return raw;
    }
    return false;
  }

  /* Allowed if there is nowhere better, and then reported. */
  function clash(a, b) {
    var pair = a.id + ' ' + b.id;
    if (pair === 'onions potatoes' || pair === 'potatoes onions') return 'make each other spoil faster';
    if ((a.gasMaker && b.gasSensitive) || (b.gasMaker && a.gasSensitive)) return 'should not share a spot: ripening gas';
    return '';
  }

  function plan(setup, list) {
    var wantedBy = {};
    (list || []).forEach(function (i) { if (!(i.id in wantedBy)) wantedBy[i.id] = i; });
    var chosen = D.FOODS.filter(function (f) { return f.id in wantedBy; });
    function froze(f) { return wantedBy[f.id].froze > 0 ? 1 : 0; }
    /* Food already frozen keeps its room first, then raw meat. */
    chosen.sort(function (a, b) { return froze(b) - froze(a) || (b.rawMeat ? 1 : 0) - (a.rawMeat ? 1 : 0); });

    var spots = makeSpots(setup), unplaced = [], problems = [], told = {};
    function problem(ids, text) { if (!told[text]) { told[text] = true; problems.push({ ids: ids, text: text }); } }

    chosen.forEach(function (food) {
      var want = wantedBy[food.id];
      var pack = food.sizes[want.size] || food.sizes[0];
      var short = !!food.days && food.days[0] < setup.days;
      var kinds = food.spots.slice();
      if (short && food.freezable) kinds = ['freezer'].concat(kinds.filter(function (k) { return k !== 'freezer'; }));

      /* One package at a time, so six cans or three jugs can spread over shelves. */
      for (var n = 0; n < want.count; n++) {
        var best = null, bestClashes = null, exists = false;
        var kept = n < (want.held || 0) ? (n < want.froze ? 'frozen' : 'out') : '';
        var order = kept === 'frozen' ? ['freezer'] : kept === 'out' ? kinds.filter(function (x) { return x !== 'freezer'; }) : kinds;
        for (var k = 0; k < order.length && !(best && !bestClashes.length); k++) {
          for (var s = 0; s < spots.length; s++) {
            var spot = spots[s];
            if (spot.kind !== order[k]) continue;
            exists = true;
            if (blocked(food, spot) || spot.used + pack.cuin > spot.cap) continue;
            var clashes = spot.foods.filter(function (o) { return o.id !== food.id && clash(food, o); });
            if (!best || clashes.length < bestClashes.length) { best = spot; bestClashes = clashes; }
            if (!clashes.length) break;
          }
        }
        if (!best) {
          var reason = exists ? 'No room' : 'Needs a freezer or cooler';
          var last = unplaced[unplaced.length - 1];
          if (last && last.id === food.id) last.count++;
          else unplaced.push({ id: food.id, count: 1, reason: reason });
          continue;
        }
        bestClashes.forEach(function (o) {
          problem([o.id, food.id], o.name + ' and ' + food.name.toLowerCase() + ' ' + clash(food, o) + '. There was no separate spot with room.');
        });
        var note = food.note;
        if (short && best.kind === 'freezer') note = food.rawMeat ? 'Freeze it. Thaw it in the fridge, low down, in a tray.' : 'Freeze it; thaw in the fridge.';
        else if (short) problem([food.id], food.name + ' will not last the whole trip. Eat it early or leave it behind.');
        best.used += pack.cuin;
        var there = best.items.filter(function (i) { return i.id === food.id; })[0];
        if (there) there.count++;
        else { best.foods.push(food); best.items.push({ id: food.id, size: want.size, count: 1, note: note }); }
      }
    });

    function level(kinds) {
      var used = 0, cap = 0, over = false;
      spots.forEach(function (s) { if (kinds.indexOf(s.kind) > -1) { used += s.used; cap += s.cap; } });
      if (!cap) return null;
      /* Full if something that belongs here was left out for lack of room. */
      over = unplaced.some(function (u) {
        var f = D.FOODS.filter(function (x) { return x.id === u.id; })[0];
        return u.reason === 'No room' && kinds.indexOf(f.spots[0]) > -1;
      });
      var ratio = used / cap;
      return { level: over || ratio > 0.85 ? 'full' : ratio > 0.6 ? 'filling' : 'room', used: used / FOOT, cap: cap / FOOT };
    }

    var eatFirst = [];
    spots.forEach(function (s) {
      if (FRIDGE.indexOf(s.kind) < 0 && s.kind !== 'cooler') return;
      s.foods.forEach(function (f) { if (f.days) eatFirst.push({ id: f.id, days: f.days }); });
    });
    eatFirst.sort(function (a, b) { return a.days[1] - b.days[1] || a.days[0] - b.days[0]; });

    var inFridge = spots.filter(function (s) { return FRIDGE.indexOf(s.kind) > -1 && s.items.length; });
    var tips = [];
    if (inFridge.length) {
      tips.push('Leave gaps so air can move. A stuffed fridge runs warmer.');
      tips.push('Cool the fridge before you load it. Cool leftovers quickly and get them in within two hours.');
      tips.push('The coldest spots are under the cooling fins and at the bottom.');
      if (inFridge.some(function (s) { return s.foods.some(function (f) { return f.group === 'produce'; }); })) tips.push('Cover vegetables so they stay crisp.');
    }

    return {
      spots: spots.map(function (s) { return { id: s.id, label: s.label, items: s.items, used: s.used, cap: s.cap }; }),
      unplaced: unplaced,
      problems: problems,
      fill: { fridge: level(FRIDGE), freezer: level(['freezer']), cooler: level(['cooler']), pantry: level(['pantry']) },
      eatFirst: eatFirst,
      tips: tips
    };
  }

  var engine = { plan: plan };
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else root.FS_ENGINE = engine;
})(this);
