/* Food storage trip packer: the food list and where each figure comes from.
   Food ids and preferred spots started from the partner app GalleyKeep (commit 7d3ea07).
   A food has a day figure only when a source below states it. "units" is our own
   estimate of how much room a small amount takes.
   Package sizes are common US retail sizes. The cubic inches each one takes up are
   our own estimate of its outside box. Fridge totals are maker figures; where a
   maker gives no fridge and freezer split, we estimate it. */
(function (root) {
  var SOURCES = {
    chart: { name: 'Virginia Department of Health, Cold Food Storage Chart', url: 'https://www.vdh.virginia.gov/content/uploads/sites/6/2023/07/Cold_Food_Storage_Chart.pdf' },
    umn: { name: 'University of Minnesota Extension, storage times', url: 'https://extension.umn.edu/preserving-and-preparing/storage-times-food-refrigerator-and-freezer' },
    dometic: { name: 'Dometic RM3762 and RM3962 operating instructions, page 9', url: 'https://forestriverinc.com/files/component-manuals/Appliance/Dometic%20-%20Refrigerator%20(Absorption)%20Model%20RM3762,%20RM3962%20Operating%20Instructions.pdf' },
    meat: { name: 'University of Illinois Extension, refrigerator storage', url: 'https://extension.illinois.edu/food-safety/refrigerator-storage' },
    produce: { name: 'University of Arkansas Division of Agriculture, storing fresh produce', url: 'https://www.uaex.uada.edu/media-resources/news/2026/june/06-25-2026-ark-produce-safety-basics.aspx' }
  };
  /* type, label, fridge cu ft, freezer cu ft, estimated split */
  var FRIDGES = [
    ['absorption', '6 cu ft, two door', 4.3, 1.7, true],
    ['absorption', '8 cu ft, two door', 5.8, 2.2, true],
    ['absorption', '12 cu ft, four door', 8.4, 3.6, false],
    ['absorption', '3 cu ft, under counter', 2.5, 0.5, true],
    ['compressor', '10.7 cu ft', 7.3, 3.4, false],
    ['compressor', '4.5 cu ft', 3.8, 0.7, true],
    ['compressor', '3.3 cu ft', 2.8, 0.5, true],
    ['compressor', '17 cu ft, French door', 11.5, 5.5, true],
    ['residential', '18 cu ft', 13, 5, true],
    ['residential', '10 cu ft', 7, 3, true]
  ].map(function (a) { return { type: a[0], label: a[1], fridge: a[2], freezer: a[3], estimated: a[4] }; });
  var SIZES_BY_ID = {};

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

  SIZES_BY_ID['raw-chicken'] = [['1 lb pack', 70],['3 lb family pack', 190],['5 lb whole bird', 420]];
  SIZES_BY_ID['raw-beef'] = [['1 lb pack', 55],['3 lb pack', 150]];
  SIZES_BY_ID['pork-chops'] = [['1 lb pack', 60],['2.5 lb pack', 140]];
  SIZES_BY_ID['fresh-fish'] = [['1 fillet', 25],['1 lb', 55]];
  SIZES_BY_ID['bacon'] = [['12 oz pack', 35],['3 lb box', 150]];
  SIZES_BY_ID['deli-meat'] = [['8 oz tub', 30],['1 lb', 55]];
  SIZES_BY_ID['leftovers'] = [['2 cup container', 40],['4 cup container', 75],['9x13 dish', 240]];
  SIZES_BY_ID['milk'] = [['Half gallon', 135],['Gallon', 290],['Quart', 70]];
  SIZES_BY_ID['eggs'] = [['Dozen', 195],['18 pack', 290],['Half dozen', 100]];
  SIZES_BY_ID['cheese'] = [['8 oz block', 20],['2 lb block', 70]];
  SIZES_BY_ID['butter'] = [['1 stick', 8],['1 lb box', 32]];
  SIZES_BY_ID['yogurt'] = [['32 oz tub', 80],['4 pack of cups', 60],['1 cup', 15]];
  SIZES_BY_ID['cream-cheese'] = [['8 oz brick', 14],['16 oz tub', 35]];
  SIZES_BY_ID['mayo'] = [['15 oz jar', 45],['30 oz jar', 80]];
  SIZES_BY_ID['potatoes'] = [['5 lb bag', 300],['10 lb bag', 560],['2 potatoes', 50]];
  SIZES_BY_ID['onions'] = [['3 lb bag', 220],['1 onion', 25]];
  SIZES_BY_ID['garlic'] = [['1 bulb', 8],['3 pack', 25]];
  SIZES_BY_ID['tomatoes'] = [['1 lb', 80],['Pint of cherry', 45]];
  SIZES_BY_ID['cucumbers'] = [['1 cucumber', 25],['3 pack', 75]];
  SIZES_BY_ID['bell-peppers'] = [['1 pepper', 40],['3 pack', 130]];
  SIZES_BY_ID['bananas'] = [['Bunch of 6', 200],['2 bananas', 70]];
  SIZES_BY_ID['apples'] = [['3 lb bag', 250],['2 apples', 40]];
  SIZES_BY_ID['grapes'] = [['2 lb bag', 150],['1 lb', 75]];
  SIZES_BY_ID['lemons'] = [['1 fruit', 10],['2 lb bag', 130]];
  SIZES_BY_ID['leafy-greens'] = [['5 oz clamshell', 150],['1 lb tub', 350],['1 head', 200]];
  SIZES_BY_ID['carrots'] = [['1 lb bag', 55],['2 lb bag', 110]];
  SIZES_BY_ID['celery'] = [['1 bunch', 140],['Hearts', 80]];
  SIZES_BY_ID['avocados'] = [['1 avocado', 15],['4 pack', 70]];
  SIZES_BY_ID['berries'] = [['1 pint', 55],['1 lb clamshell', 90]];
  SIZES_BY_ID['bread'] = [['1 loaf', 320],['Half loaf', 160]];
  SIZES_BY_ID['tortillas'] = [['10 pack', 50],['20 pack', 100]];
  SIZES_BY_ID['pasta-grains'] = [['1 lb box', 60],['5 lb bag', 200]];
  SIZES_BY_ID['cooking-oil'] = [['16 oz bottle', 45],['1 liter bottle', 80]];
  SIZES_BY_ID['peanut-butter'] = [['16 oz jar', 40],['40 oz jar', 90]];
  SIZES_BY_ID['coffee'] = [['12 oz bag', 90],['2 lb can', 230]];
  SIZES_BY_ID['condiments'] = [['1 bottle', 25],['3 bottles', 75]];
  SIZES_BY_ID['crackers-chips'] = [['1 box', 140],['Family bag of chips', 600]];
  SIZES_BY_ID['canned-goods'] = [['1 can', 20],['6 cans', 130]];
  FOODS.forEach(function (f) {
    f.sizes = SIZES_BY_ID[f.id].map(function (z) { return { label: z[0], cuin: z[1] }; });
    delete f.units;
  });
  var data = { SOURCES: SOURCES, FRIDGES: FRIDGES, FOODS: FOODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.FS_DATA = data;
})(this);
