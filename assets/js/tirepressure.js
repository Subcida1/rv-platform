/* OriginRV tire pressure by load: data and math.
   Load tables: Goodyear "Load/Inflation Information" (doc 052097, 08/17, tables current as of 06/16/17).
   Motorhome (MH) sizes, added 2026-12-25: the same Goodyear document's G670 RV tables, checked against
   Toyo's "RV Load Inflation Tables". Where the two makers differ, the lower load is used. Goodyear prints
   two rows for 275/70R22.5; the lower one is used.
   Loads are pounds per tire at each cold inflation pressure.
   Works in the browser (window.TirePressureByLoad) and in Node (module.exports) for tests. */
(function (root) {
  'use strict';

  var ST_PSI = [25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 95, 110];

  // Max cold pressure for each load range on trailer and light truck tires.
  var LOAD_RANGE_PSI = { C: 50, D: 65, E: 80, F: 95, G: 110 };

  // Motorhome tables step every 5 psi from the first pressure the makers print.
  function step(first, loads) {
    return loads.map(function (lbs, i) { return { psi: first + 5 * i, lbs: lbs }; });
  }

  function row(psiList, loads) {
    var out = [];
    for (var i = 0; i < loads.length; i++) {
      if (loads[i] != null) out.push({ psi: psiList[i], lbs: loads[i] });
    }
    return out;
  }

  var TIRES = [
    { id: 'st205-75r14', size: 'ST205/75R14', kind: 'ST', ranges: ['C', 'D'],
      single: row(ST_PSI, [1170, 1300, 1430, 1530, 1640, 1760, 1850, 1950, 2040]) },
    { id: 'st215-75r14', size: 'ST215/75R14', kind: 'ST', ranges: ['C', 'D'],
      single: row(ST_PSI, [1270, 1410, 1520, 1660, 1790, 1870, 2010, 2120, 2200]) },
    { id: 'st205-75r15', size: 'ST205/75R15', kind: 'ST', ranges: ['C', 'D'],
      single: row(ST_PSI, [1220, 1360, 1480, 1610, 1720, 1820, 1940, 2040, 2150]) },
    { id: 'st225-75r15', size: 'ST225/75R15', kind: 'ST', ranges: ['C', 'D', 'E'],
      single: row(ST_PSI, [1430, 1600, 1760, 1880, 2020, 2150, 2270, 2380, 2540, 2620, 2720, 2830]) },
    { id: 'st235-80r16', size: 'ST235/80R16', kind: 'ST', ranges: ['D', 'E'],
      single: row(ST_PSI, [1720, 1920, 2090, 2270, 2430, 2600, 2730, 2870, 3000, 3140, 3260, 3420]) },
    { id: 'st235-85r16', size: 'ST235/85R16', kind: 'ST', ranges: ['E', 'F', 'G'],
      single: row(ST_PSI, [1830, 2040, 2200, 2400, 2580, 2760, 2910, 3060, 3200, 3360, 3480, 3640, 3960, 4400]) },
    { id: 'st255-85r16', size: 'ST255/85R16', kind: 'ST', ranges: ['D', 'E'],
      single: row(ST_PSI, [2110, 2360, 2600, 2780, 2980, 3200, 3360, 3520, 3640, 3860, 4020, 4080]) },
    { id: 'lt235-85r16', size: 'LT235/85R16', kind: 'LT', ranges: ['D', 'E', 'G'],
      single: row([35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110],
        [1700, 1870, 2030, 2205, 2335, 2485, 2623, 2765, 2905, 3042, 3170, 3300, 3415, 3550, 3675, 3750]),
      dual: row([35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110],
        [1545, 1700, 1845, 2006, 2125, 2260, 2381, 2515, 2645, 2778, 2885, 3005, 3085, 3230, 3345, 3415]) },
    { id: 'mh225-70r195', size: '225/70R19.5', kind: 'MH', ranges: ['F', 'G'],
      single: step(70, [2895, 3040, 3195, 3315, 3450, 3640, 3715, 3845, 3970]),
      dual: step(70, [2720, 2860, 3000, 3115, 3245, 3415, 3490, 3615, 3750]) },
    { id: 'mh245-70r195', size: '245/70R19.5', kind: 'MH', ranges: ['F', 'G'],
      single: step(80, [3640, 3740, 3890, 4080, 4190, 4335, 4540]),
      dual: step(80, [3415, 3515, 3655, 3860, 3940, 4075, 4300]) },
    { id: 'mh245-75r225', size: '245/75R22.5', kind: 'MH', ranges: ['G'],
      single: step(70, [3470, 3645, 3860, 3975, 4140, 4300, 4455, 4610, 4675]),
      dual: step(70, [3160, 3315, 3525, 3615, 3765, 3970, 4055, 4195, 4300]) },
    { id: 'mh255-70r225', size: '255/70R22.5', kind: 'MH', ranges: ['G', 'H'], max: { H: 120 },
      single: step(80, [4190, 4370, 4550, 4675, 4895, 5065, 5205, 5400, 5510]),
      dual: step(80, [3970, 4110, 4275, 4410, 4455, 4610, 4675, 4915, 5070]) },
    { id: 'mh265-75r225', size: '265/75R22.5', kind: 'MH', ranges: ['G'],
      single: step(70, [3875, 4070, 4300, 4440, 4620, 4805, 4975, 5150, 5205]),
      dual: step(70, [3525, 3705, 3860, 4040, 4205, 4410, 4525, 4685, 4805]) },
    { id: 'mh275-70r225', size: '275/70R22.5', kind: 'MH', ranges: ['H'], max: { H: 125 },
      single: step(85, [4885, 5080, 5305, 5530, 5750, 5965, 6185, 6400, 6610]),
      dual: step(85, [4535, 4750, 4960, 5165, 5370, 5575, 5775, 5975, 6175]) },
    { id: 'mh275-80r225', size: '275/80R22.5', kind: 'MH', ranges: ['H'], max: { H: 125 },
      single: step(90, [5500, 5745, 5985, 6225, 6460, 6700, 6930, 7160]),
      dual: step(90, [5080, 5305, 5530, 5750, 5965, 6185, 6400, 6610]) },
    { id: 'mh295-80r225', size: '295/80R22.5', kind: 'MH', ranges: ['H'], max: { H: 125 },
      single: step(80, [5475, 5750, 6020, 6285, 6545, 6810, 7065, 7320, 7575, 7830]),
      dual: step(80, [4855, 5095, 5335, 5570, 5805, 6035, 6265, 6490, 6715, 6940]) },
    { id: 'mh315-80r225', size: '315/80R22.5', kind: 'MH', ranges: ['L'], max: { L: 130 },
      single: step(85, [6415, 6670, 6940, 7190, 7440, 7610, 7920, 8270, 8680, 9090]),
      dual: step(85, [5840, 6070, 6395, 6540, 6770, 6940, 7210, 7610, 7940, 8270]) }
  ];

  // Share of an axle the heavier side is assumed to carry when only an axle weight is known.
  // This is OriginRV's cautious assumption, not a tire maker's figure. Weighing each side replaces it.
  var HEAVY_SIDE_SHARE = 0.55;

  function findTire(id) {
    for (var i = 0; i < TIRES.length; i++) if (TIRES[i].id === id) return TIRES[i];
    return null;
  }

  // The most air a load range takes. Motorhome tires above G are set per size.
  function rangeMax(tire, range) { return (tire.max && tire.max[range]) || LOAD_RANGE_PSI[range]; }

  // The table rows a tire of this load range may use: no pressure above the load range max.
  function usableRows(tire, range, dual) {
    var maxPsi = rangeMax(tire, range);
    var table = dual ? tire.dual : tire.single;
    if (!table || !maxPsi || tire.ranges.indexOf(range) === -1) return null;
    return table.filter(function (r) { return r.psi <= maxPsi; });
  }

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    /* The whole entry has to be a number. parseFloat stops at the first stray character, so "2 300"
       was read as 2 pounds and answered 25 psi (Dec 26, 2026). */
    var s = String(v).replace(/,/g, '').replace(/\s+/g, '').replace(/(pounds|lbs?|#|psi)\.?$/i, '');
    if (s === '') return null;
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }

  /* Work out one axle.
     opts: { tireId, range, dual, marginPct, placardPsi }
     axle: { method: 'wheels' | 'axle', left, right, axle, dual?, placardPsi? }
       dual and placardPsi on the axle win over the ones in opts: a motorhome is single in front and dual behind
       left/right: weight on that axle end (both tires on that end when dual)
     Returns { ok, error?, ... } */
  function axleResult(opts, axle) {
    var tire = findTire(opts.tireId);
    if (!tire) return { ok: false, error: 'Pick your tire size.' };
    if (axle.dual === null && tire.dual) return { ok: false, error: 'Pick how many tires are on each side of this axle.' };
    var dual = !!(axle.dual === undefined ? opts.dual : axle.dual) && !!tire.dual;
    var rows = usableRows(tire, opts.range, dual);
    if (!rows || !rows.length) return { ok: false, error: 'Pick the load range printed on your tire.' };

    /* The lowest weight taken as real. A dropped digit is a tenth of the true weight, so a side under a
       tenth of what its tires can carry is asked about, never answered with a low pressure. 400 and
       1,000 are OriginRV's own floors, not a tire maker's. */
    var low = Math.max(400, rows[rows.length - 1].lbs * (dual ? 2 : 1) / 10), lowAxle = Math.max(1000, 2 * low);
    var endLoad, estimated = false;
    if (axle.method === 'wheels') {
      var l = num(axle.left), r = num(axle.right);
      if (l === null || r === null) return { ok: false, error: 'Enter the weight on both sides of this axle.' };
      if (isNaN(l) || isNaN(r) || l <= 0 || r <= 0) return { ok: false, error: 'Weights have to be numbers above zero.' };
      if (Math.min(l, r) < low) return { ok: false, error: 'One side looks too low. Type the full number, like 2300.' };
      if (Math.min(l, r) * 2 < Math.max(l, r)) return { ok: false, error: 'One side is less than half the other. Check both numbers.' };
      endLoad = Math.max(l, r);
    } else {
      var a = num(axle.axle);
      if (a === null) return { ok: false, error: 'Enter the weight on this axle.' };
      if (isNaN(a) || a <= 0) return { ok: false, error: 'Weights have to be numbers above zero.' };
      if (a < lowAxle) return { ok: false, error: 'That weight looks too low for an axle. Type the full number, like 4600.' };
      endLoad = a * HEAVY_SIDE_SHARE;
      estimated = true;
    }
    if (endLoad > 40000) return { ok: false, error: 'That weight looks too high for one axle. Check the number.' };

    var perTire = dual ? endLoad / 2 : endLoad;
    var margin = num(opts.marginPct);
    if (margin === null || isNaN(margin) || margin < 0) margin = 0;
    var target = perTire * (1 + margin / 100);

    var top = rows[rows.length - 1];
    var maxPsi = top.psi, maxLbs = top.lbs;
    var res = {
      ok: true, size: tire.size, kind: tire.kind, range: opts.range, dual: dual,
      endLoad: Math.round(endLoad), perTire: Math.round(perTire), target: Math.round(target),
      marginPct: margin, estimated: estimated, maxPsi: maxPsi, maxLbs: maxLbs,
      usePct: Math.round(perTire / maxLbs * 100)
    };

    if (perTire > maxLbs) {
      res.status = 'over';
      res.overBy = Math.round(perTire - maxLbs);
      res.psi = null;
      return res;
    }

    var minRow = null, tgtRow = null;
    for (var i = 0; i < rows.length; i++) {
      if (!minRow && rows[i].lbs >= perTire) minRow = rows[i];
      if (!tgtRow && rows[i].lbs >= target) tgtRow = rows[i];
    }
    res.minPsi = minRow.psi;
    res.minPsiLbs = minRow.lbs;
    if (tgtRow) {
      res.status = 'ok';
      res.psi = tgtRow.psi;
      res.psiLbs = tgtRow.lbs;
    } else {
      res.status = 'thin';
      res.psi = maxPsi;
      res.psiLbs = maxLbs;
    }
    res.reservePct = Math.round((res.psiLbs / perTire - 1) * 100);

    var placard = num(axle.placardPsi === undefined ? opts.placardPsi : axle.placardPsi);
    if (placard !== null && !(placard >= 20)) return { ok: false, error: 'The pressure on the sticker has to be one number, like 65.' };
    if (placard !== null && !isNaN(placard) && placard > 0) {
      if (placard > maxPsi) {
        res.placardNote = 'above';
      } else if (placard > res.psi) {
        res.psi = placard;
        res.placardNote = 'raised';
      }
    }
    if (res.psi < 25) res.psi = 25;
    return res;
  }

  /* One number for all the trailer axles, split evenly. */
  function groupAxle(raw, n) {
    var total = num(raw);
    return total === null ? '' : total / n;
  }

  function calculate(opts, axles) {
    var out = [];
    for (var i = 0; i < axles.length; i++) out.push(axleResult(opts, axles[i]));
    return out;
  }

  var api = {
    TIRES: TIRES, LOAD_RANGE_PSI: LOAD_RANGE_PSI, HEAVY_SIDE_SHARE: HEAVY_SIDE_SHARE,
    findTire: findTire, rangeMax: rangeMax, usableRows: usableRows, num: num, groupAxle: groupAxle, axleResult: axleResult, calculate: calculate
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TirePressureByLoad = api;
})(this);

/* Page behavior. Runs only in a browser with the form on the page. Drawings and wiring: viz.js. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !document.getElementById('tpl-form')) return;
  var T = window.TirePressureByLoad, V = window.RVViz, f = V.f;
  var KEY = 'originrv-tire-pressure-by-load';
  var $ = function (id) { return document.getElementById(id); };
  var size = $('tpl-size'), range = $('tpl-range'), kind = $('tpl-kind'), method = $('tpl-method'), axlesSel = $('tpl-axles');
  var dual = $('tpl-dual'), group = $('tpl-group'), margin = $('tpl-margin'), placard = $('tpl-placard'), placard2 = $('tpl-placard2');

  /* The page opens on an example so the picture means something. Every example weight is marked in `ex`
     until the reader types over it, and the page says so for as long as one is left. The example TIRE is
     marked too (exSize, exRange): the reader's own weights are never answered with a tire they did not pick,
     because the wrong load range gives a confident, wrong pressure. */
  var EXAMPLE = {
    tt: { size: 'st225-75r15', range: 'E', group: '8700', axles: [{ left: '2050', right: '2300', axle: '4400' }, { left: '2100', right: '2150', axle: '4300' }] },
    mh: { size: 'mh275-70r225', range: 'H', group: '', axles: [{ left: '5000', right: '5200', axle: '10200' }, { left: '9000', right: '9400', axle: '18400' }] }
  };
  function example(k) {
    var e = EXAMPLE[k];
    size.value = e.size; range.value = e.range; group.value = e.group; axlesSel.value = '2'; placard.value = placard2.value = '';
    saved.exGroup = !!e.group; saved.exSize = saved.exRange = true;
    saved.axles = e.axles.map(function (a) { return { left: a.left, right: a.right, axle: a.axle, ex: { left: 1, right: 1, axle: 1 } }; });
  }

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  if (!saved.axles) saved.axles = [];

  function mh() { return kind.value === 'mh'; }
  function tire() { return T.findTire(size.value); }
  function count() { return parseInt(axlesSel.value, 10) || 1; }
  function axleName(i) {
    var n = count();
    if (n === 1) return 'Axle';
    if (i === 0) return 'Front axle';
    if (mh()) return i === 1 ? 'Rear axle' : 'Third axle';
    return n === 3 && i === 1 ? 'Middle axle' : 'Back axle';
  }
  // Front is single and the drive axle is dual. A third motorhome axle can be either, so it is asked, never assumed.
  function pairs(i) {
    var t = tire(), v = saved.axles[i] || {};
    if (t ? !t.dual : !mh()) return false;
    if (method.value === 'group') return dual.checked;
    if (v.dual != null) return v.dual;
    return mh() && i > 0 ? (i === 1 ? true : null) : false;
  }

  function buildTire() {
    var names = { ST: 'Trailer tires (ST)', LT: 'Light truck tires (LT)', MH: 'Motorhome tires' };
    var t = tire();
    size.innerHTML = (t ? '' : '<option value="" selected>Pick the size on the sidewall</option>') + Object.keys(names).filter(function (k) { return (k === 'MH') === mh(); }).map(function (k) {
      return '<optgroup label="' + names[k] + '">' + T.TIRES.filter(function (t) { return t.kind === k; }).map(function (t) {
        return '<option value="' + t.id + '"' + (t.id === size.value ? ' selected' : '') + '>' + t.size + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    if (t && t.ranges.indexOf(range.value) < 0) range.value = t.ranges.length === 1 ? t.ranges[0] : '';
    $('tpl-ranges').innerHTML = !t ? '<p class="note-sm">Pick a size first.</p>' : t.ranges.map(function (r) {
      return '<button type="button" data-set="tpl-range" data-v="' + r + '" aria-pressed="' + (r === range.value) + '">' + r + '<small>Up to ' + T.rangeMax(t, r) + ' psi</small></button>';
    }).join('');
    drawSidewall();
    $('tpl-placard2-wrap').hidden = !mh();
    $('tpl-placard-label').textContent = mh() ? 'Front pressure' : 'Pressure on the sticker';
    $('tpl-method-group').hidden = mh();
  }
  function drawSidewall() {
    $('tpl-sidewall').innerHTML = V.sidewall('tpl-arc', '<tspan class="yl">' + (tire() ? tire().size : 'TIRE SIZE ?') + '</tspan>&#160;&#160;LOAD RANGE <tspan class="bl">' + (range.value || '?') + '</tspan>');
  }

  /* The weights go on the wheels they belong to, seen from above. */
  function buildAxles() {
    var n = count(), m = method.value, html = '', t = tire(), duals = t ? !!t.dual : mh();
    $('tpl-group-wrap').hidden = m !== 'group';
    $('tpl-dual-wrap').hidden = !(duals && m === 'group');
    if ($('tpl-dual-wrap').hidden) dual.checked = false;
    $('tpl-method-help').textContent = {
      wheels: '',
      axle: 'We count the heavier side as 55 percent, since one number can\'t show which side is heavy.',
      group: 'We split this evenly between the axles and count the heavier side as 55 percent. It is a rough estimate.'
    }[m];
    for (var i = 0; i < n; i++) {
      var v = saved.axles[i] || {}, nm = axleName(i), two = pairs(i);
      var tw = '<span class="w"></span>' + (two ? '<span class="w"></span>' : '');
      var box = function (id, side, label) {
        return '<input type="text" inputmode="numeric" autocomplete="off" id="' + id + i + '" data-axle="' + i + '" data-side="' + side + '" aria-label="' + nm + label + ', pounds" placeholder="lb" value="' + V.esc(v[side] || '') + '">';
      };
      html += '<div class="ax" id="tpl-ax' + i + '"><div class="l">' + (m === 'wheels' ? box('tpl-l', 'left', ', left side') : '') + tw + '</div>' +
        '<div class="m">' + (m === 'axle' ? box('tpl-a', 'axle', '') : '') + nm + '<b id="tpl-p' + i + '"></b>' +
        (duals && m !== 'group' ? '<select id="tpl-d' + i + '" aria-label="' + nm + ', tires on each side">' + (two === null ? '<option value="">1 or 2?</option>' : '') +
          '<option value="1"' + (two === false ? ' selected' : '') + '>1 a side</option><option value="2"' + (two ? ' selected' : '') + '>2 a side</option></select>' : '') +
        '</div><div>' + tw + (m === 'wheels' ? box('tpl-r', 'right', ', right side') : '') + '</div></div>';
    }
    $('tpl-axle-fields').innerHTML = '<div class="vz-top ' + (mh() ? 'mh' : 'tt') + '">' + (mh() ? '' : '<div class="hitch"></div>') +
      '<div class="frame"><div class="body"></div><div class="rows">' + html + '</div></div></div>';
  }

  function readAxles() {
    var n = count(), m = method.value, list = [];
    for (var i = 0; i < n; i++) {
      var v = saved.axles[i] || {}, a;
      if (m === 'group') {
        list.push({ method: 'axle', axle: T.groupAxle(group.value, n) });
        continue;
      }
      a = m === 'wheels' ? { method: 'wheels', left: v.left || '', right: v.right || '' } : { method: 'axle', axle: v.axle || '' };
      if (tire() && tire().dual) a.dual = pairs(i);
      if (mh()) a.placardPsi = i === 0 ? placard.value : placard2.value;
      list.push(a);
    }
    return list;
  }
  function stillExample() {
    var m = method.value;
    if (saved.exSize || saved.exRange) return true;
    if (m === 'group') return !!saved.exGroup;
    return saved.axles.slice(0, count()).some(function (a) { return a && a.ex && (m === 'wheels' ? a.ex.left || a.ex.right : a.ex.axle); });
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ kind: kind.value, size: size.value, range: range.value, dual: dual.checked, method: method.value, axlesN: axlesSel.value,
        group: group.value, exGroup: saved.exGroup, exSize: saved.exSize, exRange: saved.exRange, margin: margin.value, placard: placard.value, placard2: placard2.value, axles: saved.axles }));
    } catch (e) { /* private mode */ }
  }

  function rowsFor(r) { return T.usableRows(tire(), r.range, r.dual) || []; }
  function holds(r, psi) {
    var rows = rowsFor(r);
    for (var i = rows.length - 1; i >= 0; i--) if (rows[i].psi <= psi) return rows[i].lbs;
    return rows[0].lbs;
  }
  // One column per pressure in the maker's table. Everything left of the answer is amber: too low for this RV.
  function chart(r, name) {
    var rows = rowsFor(r), mx = Math.max(rows[rows.length - 1].lbs, r.perTire) * 1.06, pick = -1, h = r.perTire / mx * 100;
    if (r.psi && r.placardNote !== 'above') rows.forEach(function (x, i) { if (x.psi <= r.psi) pick = i; });
    return '<div><p class="vz-cap">' + name + '</p><div class="vz-chart" role="img" aria-label="' + name + '. Your tire carries ' + f(r.perTire) + ' pounds' + (pick >= 0 ? ' and needs ' + r.psi + ' psi' : '') + '.">' +
      rows.map(function (x, i) {
        return '<i class="' + (i === pick ? 'pick' : (pick >= 0 ? i < pick : x.lbs < r.perTire) ? 'low' : '') + '" data-t="' + r.psi + ' psi" style="height:' + (x.lbs / mx * 100).toFixed(1) + '%"></i>';
      }).join('') + '<u class="' + (pick >= 0 && pick < rows.length / 2 ? 'rt' : '') + '" style="bottom:' + h.toFixed(1) + '%"><span>Your tire carries ' + f(r.perTire) + ' lb</span></u></div>' +
      '<div class="vz-x">' + rows.map(function (x) { return '<span>' + x.psi + '</span>'; }).join('') + '</div></div>';
  }

  function answer(res) {
    var label = 'Cold tire pressure', n = res.length, many = mh() && n > 1;
    var bad = res.filter(function (r) { return !r.ok; }), good = res.filter(function (r) { return r.ok; });
    var over = good.filter(function (r) { return r.status === 'over'; }).sort(function (a, b) { return b.overBy - a.overBy; })[0];
    var above = good.filter(function (r) { return r.placardNote === 'above'; })[0];
    // An axle that is already too heavy is said at once. Otherwise the answer waits for every axle.
    if (bad.length && !over && !above) {
      var i = res.indexOf(bad[0]);
      V.done('', bad[0].error);
      return V.top(label, 'Not yet', '', true) + V.say('', bad[0].error, n > 1 && good.length ? axleName(i) + '. The answer waits for every axle.' : 'The answer appears here as you type.');
    }
    var pick = over || above, html;
    if (!pick) pick = good.slice().sort(function (a, b) { return b.psi - a.psi || b.perTire - a.perTire; })[0];
    var psis = good.map(function (r) { return r.psi; }), hi = Math.max.apply(null, psis), lo = Math.min.apply(null, psis);
    if (over) {
      html = V.top(label, 'Too heavy', '', true) + V.say('bad', f(over.overBy) + ' lb too much on one tire', 'More air will not fix this. It holds ' + f(over.maxLbs) + ' lb at its ' + over.maxPsi +
        ' psi maximum. Fix that before you drive: take weight off, move it, or fit tires that carry more. <a href="/tools/tire-pressure-by-load#over">What to do</a>');
      V.done('bad', f(over.overBy) + ' lb over on one tire', 'Too heavy');
    } else if (above) {
      html = V.top(label, 'Check the tires', '', true) + V.say('bad', 'The sticker asks for more than this tire holds', 'This tire stops at ' + above.maxPsi + ' psi, so there is no safe number to give. Check what you typed, then have a tire shop look: these may be the wrong tires for this RV.');
      V.done('bad', 'Sticker is above this tire\'s limit', 'Check tires');
    } else {
      var spare = Math.min.apply(null, good.map(function (r) { return Math.floor((holds(r, many ? r.psi : hi) / r.perTire - 1) * 100 + 1e-6); }));
      var thin = good.some(function (r) { return r.status === 'thin'; }), num = many ? psis.join(' / ') : hi;
      var thinHead = spare < 5 ? 'Right at the limit' : 'Less spare than you asked for';
      html = V.top(many ? (n === 2 ? 'Front and rear' : 'Front to back') + ', checked cold' : 'Every tire, checked cold', num, 'psi') +
        (thin ? V.say('warn', thinHead, 'Even at its maximum, a tire here has only ' + spare + ' percent to spare, and you asked for ' + margin.value + '. Lighten the load, or fit tires that carry more.')
          : V.say('ok', 'Your tires can carry it', 'At this pressure every tire has at least ' + spare + ' percent to spare.')) +
        '<p class="note-sm">' + (!many && hi !== lo ? 'The lighter axle needs only ' + lo + '. ' + hi + ' suits every axle. ' : '') +
        (good.some(function (r) { return r.placardNote === 'raised'; }) ? 'Raised to match your RV\'s tire sticker. ' : '') +
        (good.some(function (r) { return r.estimated; }) ? 'Estimated: weighing each side is better. ' : '') +
        'Never above ' + Math.min.apply(null, good.map(function (r) { return r.maxPsi; })) + ' psi on this tire, or the limit on your wheels or valve stems if that is lower.' +
        ((many ? V.n(placard.value) > 0 && V.n(placard2.value) > 0 : V.n(placard.value) > 0) ? '' : ' <b>If your RV\'s tire sticker shows a higher pressure, use the sticker\'s.</b>') + '</p>';
      V.done(thin ? 'warn' : 'ok', thin ? thinHead : 'Checked cold', num + ' psi');
    }
    if (!tire()) return html;
    html += '<p class="note-sm">For ' + (/^ST|^LT/.test(tire().size) ? 'an ' : 'a ') + tire().size + ' tire, load range ' + range.value + '.</p>';
    var key = '<div class="sz-key"><span class="low"><i></i>' + (over || above ? 'Too soft for this weight' : 'Too low for your RV') + '</span>' +
      (over || above ? '' : '<span><i></i>Use this</span>') + (over ? '' : '<span class="soft"><i></i>' + (above ? 'Strong enough by weight' : 'Also strong enough') + '</span>') + '</div>';
    if (many) return html + '<div class="vz-pair two">' + good.map(function (r) { return chart(r, axleName(res.indexOf(r)) + ', ' + (r.dual ? 'two tires' : 'one tire') + ' a side'); }).join('') + '</div>' + key;
    return '<div class="vz-two"><div>' + html + '</div><div>' + chart(pick, 'What one tire can carry at each pressure (psi)') + key + '</div></div>';
  }

  function run() {
    var res = T.calculate({ tireId: size.value, range: range.value, dual: dual.checked, marginPct: margin.value, placardPsi: placard.value }, readAxles());
    $('tpl-ex').hidden = !stillExample();
    $('tpl-results').innerHTML = answer(res);
    res.forEach(function (r, i) {
      var p = $('tpl-p' + i), stop = r.ok && (r.status === 'over' || r.placardNote === 'above');
      if (!p) return;
      p.textContent = !r.ok ? '' : stop ? 'Stop' : r.psi + ' psi';
      $('tpl-ax' + i).className = 'ax' + (stop ? ' hot' : '');
    });
    if (res.every(function (r) { return r.ok; })) V.track('tire-pressure-by-load');
  }
  function all() { buildTire(); buildAxles(); run(); V.sync(); }

  // Restore saved inputs, or open on the example.
  var was = T.findTire(saved.size);
  if (was || saved.kind) {   // a saved kind with no size is a reader who had typed weights and not picked a tire yet
    kind.value = (was ? was.kind === 'MH' : saved.kind === 'mh') ? 'mh' : 'tt';
    range.value = was && saved.range || '';
    dual.checked = !!saved.dual;
    if (saved.method) method.value = saved.method;
    if (saved.axlesN) axlesSel.value = saved.axlesN;
    if (saved.group) group.value = saved.group;
    if (saved.margin) margin.value = saved.margin;
    if (saved.placard) placard.value = saved.placard;
    if (saved.placard2) placard2.value = saved.placard2;
    // buildTire fills the size list, and a list only takes a value it holds.
    size.innerHTML = '<option value="' + (was ? saved.size : '') + '" selected></option>';
  } else { size.innerHTML = '<option value="' + EXAMPLE.tt.size + '" selected></option>'; example('tt'); }
  all();

  var form = $('tpl-form'), kept = {}, kindWas = kind.value, sizeWas = size.value;
  form.addEventListener('input', function (e) {
    var el = e.target, i = el.getAttribute('data-axle');
    if (el.tagName !== 'INPUT' || el.type === 'checkbox') return;
    if (i !== null) {
      var side = el.getAttribute('data-side'), a = saved.axles[i] = saved.axles[i] || {};
      a[side] = el.value;
      if (a.ex) delete a.ex[side];
    }
    if (el === group) saved.exGroup = false;
    if (saved.exSize || saved.exRange) {
      if (saved.exSize) size.value = '';
      if (saved.exRange || !size.value) range.value = '';
      saved.exSize = saved.exRange = false;
      buildTire();
    }
    run(); sizeWas = size.value; save();
  });
  form.addEventListener('change', function (e) {
    var el = e.target;
    if (el === kind) {
      // Tapping the one already picked changes nothing. A real switch keeps this RV's entries for the way back.
      if (kind.value === kindWas) return;
      kept[kindWas] = { size: sizeWas, range: range.value, dual: dual.checked, method: method.value, axlesN: axlesSel.value, group: group.value,
        placard: placard.value, placard2: placard2.value, axles: saved.axles, exGroup: saved.exGroup, exSize: saved.exSize, exRange: saved.exRange };
      var back = kept[kind.value];
      size.innerHTML = '<option value="' + (back ? back.size : EXAMPLE[kind.value].size) + '" selected></option>';
      if (back) {
        range.value = back.range; dual.checked = back.dual; method.value = back.method; axlesSel.value = back.axlesN; group.value = back.group;
        placard.value = back.placard; placard2.value = back.placard2; saved.axles = back.axles;
        saved.exGroup = back.exGroup; saved.exSize = back.exSize; saved.exRange = back.exRange;
      } else {
        if (method.value === 'group') method.value = 'axle';
        dual.checked = false; example(kind.value);
      }
      kindWas = kind.value;
      all();
    } else if (el === size) {
      if (saved.exRange) range.value = '';
      saved.exSize = saved.exRange = false;
      all();
    } else if (el === range) { saved.exRange = false; drawSidewall(); run(); }
    else if (el === method || el === axlesSel || el === dual) { buildAxles(); run(); }
    else if (/^tpl-d\d/.test(el.id)) {
      var i = +el.id.slice(5);
      saved.axles[i] = saved.axles[i] || {};
      saved.axles[i].dual = el.value ? el.value === '2' : null;
      buildAxles(); run();
      $(el.id).focus({ preventScroll: true });
    } else if (el === margin) run();
    else return;
    sizeWas = size.value; save();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
})();
