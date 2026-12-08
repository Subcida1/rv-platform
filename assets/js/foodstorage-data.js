/* Food storage trip packer: the food list and where each figure comes from.
   Food ids and preferred spots started from the partner app GalleyKeep (commit 7d3ea07).
   A food has a day figure only when a source below states it. "units" is our own
   estimate of how much room a small amount takes. */
(function (root) {
  var SOURCES = {
    chart: { name: 'Virginia Department of Health, Cold Food Storage Chart', url: 'https://www.vdh.virginia.gov/content/uploads/sites/6/2023/07/Cold_Food_Storage_Chart.pdf' },
    umn: { name: 'University of Minnesota Extension, storage times', url: 'https://extension.umn.edu/preserving-and-preparing/storage-times-food-refrigerator-and-freezer' },
    dometic: { name: 'Dometic RM3762 and RM3962 operating instructions, page 9', url: 'https://forestriverinc.com/files/component-manuals/Appliance/Dometic%20-%20Refrigerator%20(Absorption)%20Model%20RM3762,%20RM3962%20Operating%20Instructions.pdf' },
    meat: { name: 'University of Illinois Extension, refrigerator storage', url: 'https://extension.illinois.edu/food-safety/refrigerator-storage' },
    produce: { name: 'University of Arkansas Division of Agriculture, storing fresh produce', url: 'https://www.uaex.uada.edu/media-resources/news/2026/june/06-25-2026-ark-produce-safety-basics.aspx' }
  };
  var SIZES = { small: 4, medium: 7, large: 10 };

  function food(id, name, group, spots, units, extra) {
    var f = { id: id, name: name, group: group, spots: spots.split(' '), units: units,
      rawMeat: false, readyToEat: false, gasMaker: false, gasSensitive: false,
      freezable: false, days: null, source: null, note: '' };
    for (var k in extra) f[k] = extra[k];
    return f;
  }
  function meat(id, name, days, source) {
    return food(id, name, 'meat', 'bottom freezer cooler', 2,
      { rawMeat: true, freezable: true, days: days, source: source || 'chart', note: 'Wrapped, in a tray, so nothing drips.' });
  }
  var ready = { readyToEat: true };
  function r(extra) { var o = { readyToEat: true }; for (var k in extra) o[k] = extra[k]; return o; }
  var DRY = 'Cool, dry spot with air around it.';

  var FOODS = [
    meat('raw-chicken', 'Raw chicken', [1, 2]),
    meat('raw-beef', 'Raw ground beef', [1, 2]),
    meat('pork-chops', 'Raw pork chops', [3, 5]),
    meat('fresh-fish', 'Fresh fish fillet', [1, 2], 'umn'),
    meat('bacon', 'Bacon', [7, 7]),
    food('deli-meat', 'Deli turkey', 'meat', 'top middle cooler freezer', 1, r({ freezable: true, days: [3, 5], source: 'chart' })),
    food('leftovers', 'Cooked leftovers', 'dairy', 'top middle cooler freezer', 2, r({ freezable: true, days: [3, 4], source: 'chart', note: 'Covered. Cool before it goes in.' })),
    food('milk', 'Milk', 'dairy', 'top middle cooler', 3, r({ note: 'On a shelf, not the door.' })),
    food('eggs', 'Eggs', 'dairy', 'middle top cooler', 2, r({ days: [21, 35], source: 'chart', note: 'In the carton, not the door.' })),
    food('cheese', 'Cheddar cheese', 'dairy', 'top middle cooler freezer', 1, r({ freezable: true })),
    food('butter', 'Butter', 'dairy', 'top middle cooler freezer', 1, r({ freezable: true })),
    food('yogurt', 'Yogurt', 'dairy', 'top middle cooler', 2, ready),
    food('cream-cheese', 'Cream cheese', 'dairy', 'top middle cooler', 1, ready),
    food('mayo', 'Mayonnaise (opened)', 'dairy', 'top middle door cooler', 1, r({ days: [60, 60], source: 'umn' })),
    food('potatoes', 'Potatoes', 'produce', 'pantry', 3, { note: DRY + ' Keep dark.' }),
    food('onions', 'Onions', 'produce', 'pantry', 2, { note: DRY }),
    food('garlic', 'Garlic', 'produce', 'pantry', 1, { note: DRY }),
    food('tomatoes', 'Tomatoes', 'produce', 'pantry', 2, { gasMaker: true, note: 'Room temperature until ripe.' }),
    food('cucumbers', 'Cucumbers', 'produce', 'pantry middle', 2, {}),
    food('bell-peppers', 'Bell peppers', 'produce', 'middle top cooler', 2, ready),
    food('bananas', 'Bananas', 'produce', 'pantry', 2, { gasMaker: true, note: 'Room temperature until ripe.' }),
    food('apples', 'Apples', 'produce', 'middle pantry cooler', 3, { gasMaker: true }),
    food('grapes', 'Grapes', 'produce', 'middle top', 2, r({ freezable: true })),
    food('lemons', 'Lemons and limes', 'produce', 'middle pantry top cooler', 1, ready),
    food('leafy-greens', 'Leafy greens', 'produce', 'middle top cooler', 3, r({ gasSensitive: true, note: 'Covered, and clear of the cooling fins.' })),
    food('carrots', 'Carrots', 'produce', 'middle cooler top', 2, ready),
    food('celery', 'Celery', 'produce', 'middle top cooler', 2, ready),
    food('avocados', 'Avocados', 'produce', 'pantry middle', 2, { gasMaker: true }),
    food('berries', 'Berries', 'produce', 'top middle freezer', 2, r({ freezable: true })),
    food('bread', 'Bread', 'dry', 'pantry freezer', 3, { freezable: true }),
    food('tortillas', 'Tortillas', 'dry', 'pantry freezer top', 1, { freezable: true }),
    food('pasta-grains', 'Pasta and rice', 'dry', 'pantry', 2, { note: 'Sealed.' }),
    food('cooking-oil', 'Olive oil', 'dry', 'pantry', 2, { note: 'Dark, away from the stove.' }),
    food('peanut-butter', 'Peanut butter', 'dry', 'pantry', 1, {}),
    food('coffee', 'Ground coffee', 'dry', 'pantry', 1, { note: 'Sealed.' }),
    food('condiments', 'Mustard and hot sauce', 'dry', 'door top pantry', 1, ready),
    food('crackers-chips', 'Crackers and chips', 'dry', 'pantry', 3, {}),
    food('canned-goods', 'Canned beans and soup', 'dry', 'pantry', 3, { note: 'Heavy cans go low.' })
  ];

  var data = { SOURCES: SOURCES, SIZES: SIZES, FOODS: FOODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.FS_DATA = data;
})(this);
