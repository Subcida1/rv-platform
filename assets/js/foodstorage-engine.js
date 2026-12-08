/* Food storage trip packer: decides where each food goes. No screen code here.
   Same list, same plan, whatever order the food was tapped in. */
(function (root) {
  var D = typeof module !== 'undefined' && module.exports ? require('./foodstorage-data.js') : root.FS_DATA;
  var LABELS = { freezer: 'Freezer', top: 'Fridge top shelf', middle: 'Fridge middle shelf',
    bottom: 'Fridge bottom shelf', door: 'Fridge door', cooler: 'Cooler' };
  var FRIDGE = ['top', 'middle', 'bottom', 'door'];

  function makeSpots(setup) {
    var cu = setup.cuft, spots = [];
    function add(id, kind, label, cap) { spots.push({ id: id, kind: kind, label: label, cap: cap, used: 0, items: [], foods: [] }); }
    if (setup.freezer) add('freezer', 'freezer', LABELS.freezer, Math.round(cu));
    ['top', 'middle', 'bottom'].forEach(function (k) { add(k, k, LABELS[k], Math.round(cu * 0.8)); });
    add('door', 'door', LABELS.door, Math.round(cu * 0.6));
    if (setup.cooler) add('cooler', 'cooler', LABELS.cooler, 12);
    for (var i = 1; i <= setup.pantry; i++) add('pantry-' + i, 'pantry', 'Pantry spot ' + i, 8);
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
    var qty = {};
    (list || []).forEach(function (i) { if (!(i.id in qty)) qty[i.id] = i.qty; });
    var chosen = D.FOODS.filter(function (f) { return f.id in qty; });
    chosen.sort(function (a, b) { return (b.rawMeat ? 1 : 0) - (a.rawMeat ? 1 : 0); });

    var spots = makeSpots(setup), unplaced = [], problems = [], wanted = {};

    chosen.forEach(function (food) {
      var short = !!food.days && food.days[1] < setup.days;
      var kinds = food.spots.slice();
      if (short && food.freezable) kinds = ['freezer'].concat(kinds.filter(function (k) { return k !== 'freezer'; }));
      var size = food.units * qty[food.id];
      var best = null, bestClashes = null, exists = false;

      for (var k = 0; k < kinds.length && !(best && !bestClashes.length); k++) {
        for (var s = 0; s < spots.length; s++) {
          var spot = spots[s];
          if (spot.kind !== kinds[k]) continue;
          exists = true;
          if (blocked(food, spot)) continue;
          if (spot.used + size > spot.cap) { wanted[spot.kind] = true; continue; }
          var clashes = spot.foods.filter(function (o) { return clash(food, o); });
          if (!best || clashes.length < bestClashes.length) { best = spot; bestClashes = clashes; }
          if (!clashes.length) break;
        }
      }

      if (!best) {
        unplaced.push({ id: food.id, reason: exists ? 'No room' : 'Needs a freezer or cooler' });
        return;
      }
      bestClashes.forEach(function (o) {
        problems.push({ ids: [o.id, food.id], text: o.name + ' and ' + food.name.toLowerCase() + ' ' + clash(food, o) + '. There was no separate spot with room.' });
      });
      var note = food.note;
      if (short && best.kind === 'freezer') note = 'Freeze it; thaw in the fridge.';
      else if (short) problems.push({ ids: [food.id], text: food.name + ' will not last the whole trip. Eat it early or leave it behind.' });
      best.used += size;
      best.foods.push(food);
      best.items.push({ id: food.id, qty: qty[food.id], note: note });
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
      return over || ratio > 0.85 ? 'full' : ratio > 0.6 ? 'filling' : 'room';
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
      tips.push('Cool the fridge before you load it, and never put hot food in.');
      tips.push('The coldest spots are under the cooling fins and at the bottom.');
      if (inFridge.some(function (s) { return s.foods.some(function (f) { return f.group === 'produce'; }); })) tips.push('Cover vegetables so they stay crisp.');
    }
    if (spots.some(function (s) { return s.kind === 'freezer' && s.foods.some(function (f) { return f.rawMeat; }); })) tips.push('Chill meat in the fridge before it goes in the freezer.');

    return {
      spots: spots.map(function (s) { return { id: s.id, label: s.label, items: s.items }; }),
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
