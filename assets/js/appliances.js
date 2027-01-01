/* OriginRV . one appliance list for the power tools, so they never disagree.
   w watts, or [winter, spring, summer, fall] when the season changes it. s starting watts.
   h hours a day [winter, spring, summer, fall], for a typical camper and not deep cold. These are our estimates.
   v 120 means it needs a wall outlet. step is the plus and minus step in hours (0 = runs all day).
   Watt sources are listed on each tool page. */
(function (root) {
  'use strict';
  var T10 = 1 / 6, T5 = 1 / 12;
  var LIST = [
    /* cat, id, name, w, h, step, extra */
    ['Everyday', 'fridge12', '12 V compressor fridge', [30, 35, 45, 35], 24, 0, { note: 'All-day average, our estimate' }],
    ['Everyday', 'lights', 'LED lights', 30, [6, 4.5, 3, 5], 0.5],
    ['Everyday', 'pump', 'Water pump', 80, [T5 * 3, T5 * 3, T5 * 4, T5 * 3], T5],
    ['Everyday', 'phones', 'Phones and USB', 25, 3, 0.5],

    /* Furnace blower cycles rather than running nonstop: about 6 hr of blower run time on a
       winter day, 2 hr in spring and 2.5 hr in fall (Nov nights cool early), none in summer.
       The pump runs a few seconds per tap, adding up to about 15 min a day (20 min in summer). */
    ['Heat and cool', 'furnace', 'Furnace fan', 85, [6, 2, 0, 2.5], 0.5, { note: 'Bigger furnaces draw 8 to 12 amps, about 100 to 140 W' }],
    ['Heat and cool', 'vent', 'Roof vent fan', 30, [1, 3, 8, 3], 0.5],
    ['Heat and cool', 'blanket', 'Electric blanket', 100, [6, 2, 0, 2], 0.5, { v: 120 }],
    ['Heat and cool', 'dehumMini', 'Mini dehumidifier', 40, [8, 4, 2, 4], 0.5, { v: 120 }],
    ['Heat and cool', 'dehum', 'Dehumidifier, 22 pint', 260, [6, 3, 2, 3], 0.5, { v: 120 }],
    ['Heat and cool', 'tankpad', 'Tank heater pad', 200, [8, 0, 0, 0], 0.5, { v: 120 }],
    ['Heat and cool', 'hose', 'Heated water hose, 25 ft', 150, [12, 0, 0, 0], 0.5, { v: 120 }],

    ['Kitchen', 'coffee', 'Coffee maker', 900, T10, T10, { v: 120 }],
    ['Kitchen', 'micro', 'Microwave', 1500, [T10, T10, T10, T10], T5, { v: 120 }],
    ['Kitchen', 'kettle', 'Electric kettle', 1500, T5, T5, { v: 120 }],
    ['Kitchen', 'instant', 'Instant Pot, 6 qt', 1000, 0.5, 0.5, { v: 120 }],
    ['Kitchen', 'airfryer', 'Air fryer', 1500, 0.25, T5, { v: 120 }],
    ['Kitchen', 'blender', 'Blender', 350, T5, T5, { v: 120, s: 850 }],
    ['Kitchen', 'mixer', 'Hand mixer', 250, T5, T5, { v: 120 }],

    ['Work', 'laptop', 'Laptop', 60, [4, 3, 3, 3], 0.5, { v: 120 }],
    ['Work', 'desktop', 'Desktop computer', 150, [4, 3, 3, 3], 0.5, { v: 120, note: 'Tower and monitor' }],
    ['Work', 'monitor', 'Extra monitor', 30, [4, 3, 3, 3], 0.5, { v: 120 }],
    ['Work', 'printer', 'Inkjet printer', 60, T5, T5, { v: 120 }],
    ['Work', 'dish', 'Starlink dish', 100, 24, 0.5, { v: 120, note: 'Older dishes average 75 to 100 W, newer ones less' }],
    ['Work', 'mini', 'Starlink Mini', 40, 24, 0.5, { note: 'On a DC cord' }],
    ['Work', 'router', 'Cellular router', 8, 24, 0.5],
    ['Work', 'booster', 'Cell signal booster', 22, 24, 0.5],

    ['Fun and health', 'tv12', '12 V RV TV, 32 inch', 40, [4, 3, 2, 3], 0.5],
    ['Fun and health', 'tv', 'Television, 40 to 50 inch', 100, [4, 3, 2, 3], 0.5, { v: 120 }],
    ['Fun and health', 'gaming', 'Gaming computer', 400, [3, 2, 1.5, 2], 0.5, { v: 120, note: 'Tower and monitor' }],
    ['Fun and health', 'ps5', 'PlayStation 5', 210, [3, 2, 1.5, 2], 0.5, { v: 120 }],
    ['Fun and health', 'xboxX', 'Xbox Series X', 155, [3, 2, 1.5, 2], 0.5, { v: 120 }],
    ['Fun and health', 'xboxS', 'Xbox Series S', 75, [3, 2, 1.5, 2], 0.5, { v: 120 }],
    ['Fun and health', 'switch2', 'Nintendo Switch 2', 19, [3, 2, 1.5, 2], 0.5, { v: 120 }],
    ['Fun and health', 'cpap', 'CPAP with humidifier', 45, 8, 0.5, { note: 'Heated tube on a 12 V converter. No humidifier about 11 W' }]
  ];
  var SEASONS = ['Winter', 'Spring', 'Summer', 'Fall'];
  /* A row with the same hours all year (or the reader's own) changes in every season, so the
     sizing, which reads the worst month, sees the edit. A seasonal row changes this season only. */
  function setHours(a, s, h) {
    var flat = !a.h4 || a.cat === 'Yours' || a.type || !a.seasonal && a.h4.every(function (x) { return x === a.h4[0]; });
    if (flat) a.h4 = [h, h, h, h]; else { a.seasonal = true; a.h4 = a.h4.slice(); a.h4[s] = h; }
    return h;
  }
  function four(x) { return Array.isArray(x) ? x : [x, x, x, x]; }
  var APPS = LIST.map(function (r) {
    var x = r[6] || {};
    return { cat: r[0], id: r[1], n: r[2], w4: four(r[3]), h4: four(r[4]), step: r[5], inv: x.v ? 1 : 0, s: x.s || 0, note: x.note || '' };
  });
  var ICON = [
    'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 6.5l2.5-2M9.5 19.5l2.5-2 2.5 2',
    'M12 21v-7M12 14c-4 0-6-2-6-6 3 0 5 1 6 3 1-2 3-3 6-3 0 4-2 6-6 6zM12 8V4',
    'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.8 1.8M17.2 17.2L19 19M19 5l-1.8 1.8M6.8 17.2L5 19',
    'M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 20l8-8'
  ];
  function icon(s) { return '<svg class="szn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[s] + '"/></svg>'; }
  /* The four season buttons both battery tools use. */
  function picker(on) {
    return SEASONS.map(function (n, s) {
      return '<button type="button" id="szn-' + s + '" data-act="season" data-i="' + s + '" aria-pressed="' + (s === on) + '">' + icon(s) + n + '</button>';
    }).join('');
  }
  /* One saved setup for the power tools. Saved only after the reader changes something. */
  var KEY = 'orv-setup';
  function read() { try { return JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(part, list) {
    var s = Object.assign(read(), part);
    s.apps = s.apps || {};
    (list || []).forEach(function (a) {
      if (a.id) s.apps[a.id] = { on: a.on, w4: a.w4, h4: a.h4, inv: a.inv, v12: a.v12, n: a.n, cat: a.cat };
    });
    try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ }
  }
  function load(list) {
    var s = read(), apps = s.apps || {};
    list.forEach(function (a) {
      var v = a.id && apps[a.id];
      if (v) { a.on = v.on; a.w4 = v.w4.slice(); a.h4 = v.h4.slice(); a.inv = v.inv; a.v12 = v.v12; a.n = v.n; }
    });
    return s;
  }
  root.RVAppliances = {
    read: read,
    save: save,
    load: load,
    setHours: setHours,
    icon: icon,
    picker: picker,
    SEASONS: SEASONS,
    APPS: APPS,
    /* Today's season. RV_SEASON pins it so the prerendered pages never change with the calendar. */
    today: function () { return root.RV_SEASON === undefined ? this.season(new Date().getMonth()) : root.RV_SEASON; },
    /* season of a month number, 0 = January */
    season: function (m) { return [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0][m]; },
    /* a fresh, editable copy with the starting items switched on */
    list: function (on) {
      return APPS.map(function (a) {
        return Object.assign({}, a, { w4: a.w4.slice(), h4: a.h4.slice(), on: on.indexOf(a.id) > -1 ? 1 : 0 });
      });
    }
  };
})(typeof window === 'undefined' ? globalThis : window);
