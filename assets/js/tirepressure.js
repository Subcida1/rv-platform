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
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
    return isFinite(n) ? n : NaN;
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

    var endLoad, estimated = false;
    if (axle.method === 'wheels') {
      var l = num(axle.left), r = num(axle.right);
      if (l === null || r === null) return { ok: false, error: 'Enter the weight on both sides of this axle.' };
      if (isNaN(l) || isNaN(r) || l <= 0 || r <= 0) return { ok: false, error: 'Weights have to be numbers above zero.' };
      endLoad = Math.max(l, r);
    } else {
      var a = num(axle.axle);
      if (a === null) return { ok: false, error: 'Enter the weight on this axle.' };
      if (isNaN(a) || a <= 0) return { ok: false, error: 'Weights have to be numbers above zero.' };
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

  function calculate(opts, axles) {
    var out = [];
    for (var i = 0; i < axles.length; i++) out.push(axleResult(opts, axles[i]));
    return out;
  }

  var api = {
    TIRES: TIRES, LOAD_RANGE_PSI: LOAD_RANGE_PSI, HEAVY_SIDE_SHARE: HEAVY_SIDE_SHARE,
    findTire: findTire, rangeMax: rangeMax, usableRows: usableRows, axleResult: axleResult, calculate: calculate
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TirePressureByLoad = api;
})(this);

/* Page behavior. Runs only in a browser with the form on the page. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !document.getElementById('tpl-form')) return;
  var T = window.TirePressureByLoad;
  var KEY = 'originrv-tire-pressure-by-load';
  var $ = function (id) { return document.getElementById(id); };
  var size = $('tpl-size'), range = $('tpl-range'), dual = $('tpl-dual'), dualWrap = $('tpl-dual-wrap');
  var axlesSel = $('tpl-axles'), fields = $('tpl-axle-fields'), out = $('tpl-results');
  var groupWrap = $('tpl-group-wrap'), group = $('tpl-group'), margin = $('tpl-margin'), placard = $('tpl-placard');
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }

  var placard2 = $('tpl-placard2'), kindWas = null;
  function kind() { var t = T.findTire(size.value); return t ? t.kind : null; }
  var METHOD_HELP = {
    wheels: 'Type the weight under the left and right side of each axle.',
    axle: 'Type one weight per axle. The tool assumes the heavier side carries 55 percent, since you can not see which side is heavy.',
    group: 'Type the one number the scale gave for all the trailer axles. The tool splits it evenly between axles and assumes the heavier side carries 55 percent. This is a rough estimate.'
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function method() { var m = document.querySelector('input[name="tpl-method"]:checked'); return m ? m.value : 'wheels'; }

  // Tire size list, grouped.
  var groups = { ST: 'Trailer tires (ST)', LT: 'Light truck tires (LT)', MH: 'Motorhome tires' };
  Object.keys(groups).forEach(function (k) {
    var og = document.createElement('optgroup'); og.label = groups[k];
    T.TIRES.forEach(function (t) { if (t.kind === k) { var o = document.createElement('option'); o.value = t.id; o.textContent = t.size; og.appendChild(o); } });
    size.appendChild(og);
  });

  function fillRanges(keep) {
    var tire = T.findTire(size.value);
    range.innerHTML = '';
    if (!tire) { range.disabled = true; range.innerHTML = '<option value="">Pick a size first</option>'; return; }
    range.disabled = false;
    var o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Pick the load range'; range.appendChild(o0);
    tire.ranges.forEach(function (r) { var o = document.createElement('option'); o.value = r; o.textContent = r + ' (up to ' + T.rangeMax(tire, r) + ' psi)'; range.appendChild(o); });
    if (keep && tire.ranges.indexOf(keep) !== -1) range.value = keep;
    else if (tire.ranges.length === 1) range.value = tire.ranges[0];
  }

  // A motorhome has a front and a rear pressure and no "all axles together" weight to split.
  function fitKind() {
    var mh = kind() === 'MH';
    $('tpl-placard2-wrap').hidden = !mh;
    $('tpl-placard-label').textContent = mh ? 'Front pressure on the RV\'s tire sticker (psi)' : 'Pressure on the RV\'s tire sticker (psi)';
    $('tpl-method-group').hidden = mh;
    if (mh && method() === 'group') document.querySelector('input[name="tpl-method"][value="axle"]').checked = true;
    if (kindWas && (kindWas === 'MH') !== mh) (saved.axles || []).forEach(function (a) { delete a.dual; });
    kindWas = kind();
  }

  function buildAxles() {
    var n = parseInt(axlesSel.value, 10) || 1, m = method(), html = '';
    var vals = saved.axles || [];
    var tire = T.findTire(size.value), pairs = !!(tire && tire.dual);
    groupWrap.hidden = m !== 'group';
    dualWrap.hidden = !(pairs && m === 'group');
    if (dualWrap.hidden) dual.checked = false;
    $('tpl-method-help').textContent = METHOD_HELP[m];
    if (m === 'group') { fields.innerHTML = ''; return; }
    for (var i = 0; i < n; i++) {
      var v = vals[i] || {};
      html += '<div class="tp-axle"><h3 class="form-legend">Axle ' + (i + 1) + (n > 1 && i === 0 ? ' (front)' : '') + '</h3>';
      if (m === 'wheels') {
        html += '<div class="form-row"><div class="field"><label for="tpl-l' + i + '">Left side (lb)</label>' +
          '<input type="text" id="tpl-l' + i + '" data-axle="' + i + '" data-side="left" inputmode="numeric" autocomplete="off" placeholder="2300" value="' + esc(v.left || '') + '"></div>' +
          '<div class="field"><label for="tpl-r' + i + '">Right side (lb)</label>' +
          '<input type="text" id="tpl-r' + i + '" data-axle="' + i + '" data-side="right" inputmode="numeric" autocomplete="off" placeholder="2400" value="' + esc(v.right || '') + '"></div></div>';
      } else {
        html += '<div class="form-row"><div class="field"><label for="tpl-a' + i + '">Weight on this axle (lb)</label>' +
          '<input type="text" id="tpl-a' + i + '" data-axle="' + i + '" data-side="axle" inputmode="numeric" autocomplete="off" placeholder="4700" value="' + esc(v.axle || '') + '"></div></div>';
      }
      if (pairs) {
        // Front is single and the drive axle is dual. A third axle can be either, so it is asked, never assumed.
        var two = v.dual == null ? (tire.kind === 'MH' && i > 0 ? (i === 1 ? true : null) : false) : v.dual;
        html += '<div class="field"><label for="tpl-d' + i + '">Tires on each side of this axle</label><select id="tpl-d' + i + '">' +
          (two === null ? '<option value="">Pick one or two</option>' : '') +
          '<option value="1"' + (two === false ? ' selected' : '') + '>One</option>' +
          '<option value="2"' + (two ? ' selected' : '') + '>Two (duals)</option></select></div>';
      }
      html += '</div>';
    }
    fields.innerHTML = html;
  }

  function readAxles() {
    var n = parseInt(axlesSel.value, 10) || 1, m = method(), list = [];
    if (m === 'group') {
      var raw = String(group.value).replace(/,/g, '').trim();
      var total = raw === '' ? '' : parseFloat(raw);
      for (var g = 0; g < n; g++) list.push({ method: 'axle', axle: total === '' ? '' : (isFinite(total) ? total / n : 'x') });
      return list;
    }
    for (var i = 0; i < n; i++) {
      var a = { method: m === 'wheels' ? 'wheels' : 'axle' };
      if (m === 'wheels') { a.left = ($('tpl-l' + i) || {}).value || ''; a.right = ($('tpl-r' + i) || {}).value || ''; }
      else a.axle = ($('tpl-a' + i) || {}).value || '';
      if ($('tpl-d' + i)) a.dual = $('tpl-d' + i).value ? $('tpl-d' + i).value === '2' : null;
      if (kind() === 'MH') a.placardPsi = i === 0 ? placard.value : placard2.value;
      list.push(a);
    }
    return list;
  }

  function save(axles) {
    var keep = { size: size.value, range: range.value, dual: dual.checked, method: method(), axlesN: axlesSel.value,
      group: group.value, margin: margin.value, placard: placard.value, placard2: placard2.value,
      axles: axles.map(function (a) { return { left: a.left, right: a.right, axle: a.axle, dual: a.dual }; }) };
    if (method() !== 'group') saved.axles = keep.axles; else keep.axles = saved.axles || [];
    try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) { /* private mode */ }
  }

  function row(cls, name, body, val) {
    return '<div class="v-row' + (cls ? ' ' + cls : '') + '"><div class="v-dot"></div><div class="v-txt"><b>' + name + '</b><span>' +
      body + '</span></div><div class="v-val">' + val + '</div></div>';
  }
  function card(r, i, n) {
    var name = 'Axle ' + (i + 1) + (n > 1 && i === 0 ? ' (front)' : '');
    if (!r.ok) return row('', name, esc(r.error), 'No answer yet');
    var tireWord = r.dual ? 'Each of the two tires on the heavier end' : 'The heavier tire';
    var lines = [];
    if (r.status === 'over') {
      return row('bad', name, tireWord + ' carries about ' + fmt(r.perTire) + ' lb, ' + fmt(r.overBy) +
        ' lb more than this tire can carry at its ' + r.maxPsi + ' psi maximum (' + fmt(r.maxLbs) + ' lb). More air will not fix this. ' +
        'Take weight off, move it off the heavy side or axle, or fit a tire with a higher load range or a bigger size that suits your wheels. ' +
        '<a href="/tools/tire-pressure-by-load#over">What to do</a>', 'Over capacity');
    }
    if (r.placardNote === 'above') {
      return row('bad', name, 'Your RV\'s tire sticker shows more air than this tire\'s ' + r.maxPsi + ' psi maximum, so the sticker was likely written for a different tire. ' +
        'Check the numbers you typed, then have a tire shop check that these tires fit your RV.', 'Check tires');
    }
    lines.push(tireWord + ' carries about ' + fmt(r.perTire) + ' lb' + (r.estimated ? ' (estimated)' : '') + '.');
    lines.push('At ' + r.psi + ' psi the table rates each tire for ' + fmt(r.placardNote === 'raised' ? rowAt(r) : r.psiLbs) + ' lb, ' + reserve(r) + ' percent more than it carries.');
    if (r.status === 'ok' && r.minPsi < r.psi && r.placardNote !== 'raised') lines.push('The bare minimum for this weight is ' + r.minPsi + ' psi. The rest is your ' + r.marginPct + ' percent margin.');
    var tbl = T.usableRows(T.findTire(size.value), r.range, r.dual) || [];
    if (tbl.length && r.psi === tbl[0].psi) lines.push('That is the lowest pressure in the maker\'s table. These tires have plenty of capacity for this weight.');
    if (r.status === 'thin') lines.push('That is less than the ' + r.marginPct + ' percent margin you asked for, even at the ' + r.maxPsi + ' psi maximum. Lighten the load or consider a higher load range.');
    if (r.placardNote === 'raised') lines.push('Raised to match your RV\'s tire sticker, which the pressure should never go below.');
    lines.push('Never above ' + r.maxPsi + ' psi on this tire, or the limit on your wheels or valve stems if that is lower.');
    return row(r.status === 'ok' ? 'ok' : 'warn', name, lines.join(' '), r.psi + ' psi');
  }
  function rowAt(r) {
    var rows = T.usableRows(T.findTire(size.value), r.range, r.dual) || [];
    for (var i = rows.length - 1; i >= 0; i--) if (rows[i].psi <= r.psi) return rows[i].lbs;
    return r.psiLbs;
  }
  function reserve(r) { return Math.round(((r.placardNote === 'raised' ? rowAt(r) : r.psiLbs) / r.perTire - 1) * 100); }

  function run() {
    var axles = readAxles();
    save(axles);
    var any = axles.some(function (a) { return (a.left || a.right || a.axle) !== '' && (a.left || a.right || a.axle) != null; });
    if (!size.value || !range.value || !any) {
      var need = !size.value ? 'Pick your tire size.' : !range.value ? 'Pick the load range printed on your tire.' : 'Type your scale weights.';
      out.innerHTML = '<div class="w-idle">' + need + ' The cold pressure for each axle appears here.<br><span>It works as you type. No button.</span></div>';
      return;
    }
    var opts = { tireId: size.value, range: range.value, dual: dual.checked, marginPct: margin.value, placardPsi: placard.value };
    var res = T.calculate(opts, axles), html = '', good = res.filter(function (r) { return r.ok && r.psi; });
    var over = res.some(function (r) { return r.ok && r.status === 'over'; });
    var n = res.length;
    if (over) {
      html += '<div class="w-total"><span>Result</span><b>Over capacity</b><small>At least one axle carries more than these tires can. Fix that before you drive.</small></div>';
    } else if (res.some(function (r) { return r.placardNote === 'above'; })) {
      html += '<div class="w-total bad"><span>Result</span><b>Tires don\'t match the sticker</b><small>The sticker calls for more air than these tires can hold, so there is no safe number to give.</small></div>';
    } else if (good.length && good.length < n) {
      // One axle's number is not the RV's number, so the headline waits for the rest.
      html += '<div class="w-idle">Finish every axle to get the answer.</div>';
    } else if (good.length) {
      var hi = Math.max.apply(null, good.map(function (r) { return r.psi; }));
      var lo = Math.min.apply(null, good.map(function (r) { return r.psi; }));
      var frontRear = kind() === 'MH' && n === 2 && good.length === 2;
      // Until the sticker is typed in, the number is the table's alone, and it says so.
      var typed = frontRear ? placard.value && placard2.value : placard.value;
      html += '<div class="w-total"><span>' + (frontRear ? 'Front and rear, cold' : 'Cold pressure') + '</span><b>' +
        (frontRear ? res[0].psi + ' / ' + res[1].psi + ' psi' : hi === lo ? hi + ' psi' : lo + ' to ' + hi + ' psi') + '</b><small>' +
        (frontRear ? 'Front tires ' + res[0].psi + ' psi, rear tires ' + res[1].psi + ' psi, checked cold.' :
          hi === lo ? 'Every tire' + (n > 1 ? ' on every axle' : ' on this axle') + ', checked cold.' :
          'Each axle is listed below. Running every tire at ' + hi + ' psi also stays inside the limits for every axle.') +
        '</small>' + (typed ? '' : '<small><strong>If your RV\'s tire sticker shows a higher pressure, use the sticker\'s.</strong></small>') + '</div>';
    }
    res.forEach(function (r, i) { html += card(r, i, n); });
    html += '<div class="w-disclaimer">Go by the maximum on your tire\'s sidewall and your RV maker\'s tire sticker: never above the first, never below the second. ' +
      'The answer is only as good as the weights, so weigh each wheel position where you can.</div>' +
      '<p class="note-sm">Check how old these tires are with the <a href="/tools/tire-date-code">tire date code decoder</a>, or <a href="/directory/">find a tire shop</a>.</p>';
    out.innerHTML = html;
    if ((over || good.length) && window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'tire-pressure-by-load', page: location.pathname });
  }

  // Restore saved inputs.
  if (saved.size && T.findTire(saved.size)) { size.value = saved.size; }
  fillRanges(saved.range);
  if (saved.dual) dual.checked = true;
  if (saved.method) { var mr = document.querySelector('input[name="tpl-method"][value="' + saved.method + '"]'); if (mr) mr.checked = true; }
  if (saved.axlesN) axlesSel.value = saved.axlesN;
  if (saved.group) group.value = saved.group;
  if (saved.margin) margin.value = saved.margin;
  if (saved.placard) placard.value = saved.placard;
  if (saved.placard2) placard2.value = saved.placard2;
  fitKind();
  buildAxles();
  run();

  size.addEventListener('change', function () {
    if (method() !== 'group') saved.axles = readAxles();
    fillRanges(range.value); fitKind(); buildAxles(); run();
  });
  range.addEventListener('change', run);
  axlesSel.addEventListener('change', function () { if (method() !== 'group') saved.axles = readAxles(); buildAxles(); run(); });
  Array.prototype.forEach.call(document.querySelectorAll('input[name="tpl-method"]'), function (el) {
    el.addEventListener('change', function () { buildAxles(); run(); });
  });
  document.getElementById('tpl-form').addEventListener('input', function (e) { if (e.target.tagName === 'INPUT') run(); });
  document.getElementById('tpl-form').addEventListener('change', function (e) { if (e.target === dual || e.target === margin || /^tpl-d\d/.test(e.target.id)) run(); });
  document.getElementById('tpl-form').addEventListener('submit', function (e) { e.preventDefault(); });
})();
