/* Mockup: "How long can I stay?" Power comes from the shared setup; water, tank and propane rates are rough and unsourced. */
(function () {
  'use strict';
  var A = window.RVAppliances, B = window.RVBatteryRuntime;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  var saved = A.read(), season = saved.season !== undefined ? saved.season : A.today();
  var apps = B.appsFor(season);
  A.load(apps);
  /* Rows only the solar page has, such as the air conditioner. */
  Object.keys(saved.apps || {}).forEach(function (id) {
    if (!apps.some(function (a) { return a.id === id; })) apps.push(Object.assign({ id: id }, saved.apps[id]));
  });
  B.pick(apps, season);
  var bank = saved.bank || { type: 'lead', hook: 'one', n: { one: 1 }, ah: 100 };
  var S = Object.assign({ people: 2, showers: 2, fresh: 50, gray: 35, black: 30, lb: 40, cold: 0,
    panels: saved.sun ? saved.sun.panels : 0, sky: 1 }, saved.stay);
  var months = [[11, 0, 1], [2, 3, 4], [5, 6, 7], [8, 9, 10]][season];
  var sunH = saved.sun ? months.reduce(function (t, m) { return t + saved.sun.hours[m]; }, 0) / 3 : 5;
  var place = saved.sun ? saved.sun.place : 'Moab, UT';
  if (!saved.sun) sunH = [2.9, 6.4, 7.5, 4.4][season];

  var FIELDS = [['people', 'People'], ['showers', 'Showers', [[0, 'None'], [2, 'Quick, daily'], [5, 'Normal, daily']]],
    ['fresh', 'Fresh tank (gal)'], ['gray', 'Gray tank (gal)'], ['black', 'Black tank (gal)'], ['lb', 'Propane (lb)'],
    ['cold', 'Nights', [[0, 'Warm'], [1.5, 'Chilly'], [4, 'Freezing']]], ['panels', 'Solar panels (200 W)'],
    ['sky', 'Sky', [[1, 'Sunny'], [0.6, 'Mixed'], [0.3, 'Cloudy or shade']]]];
  $('bd-fields').innerHTML = FIELDS.map(function (f) {
    return '<label>' + f[1] + (f[2] ? '<select data-k="' + f[0] + '">' + f[2].map(function (o) {
      return '<option value="' + o[0] + '"' + (+S[f[0]] === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('') + '</select>' : '<input type="number" min="0" inputmode="decimal" data-k="' + f[0] + '" value="' + S[f[0]] + '">') + '</label>';
  }).join('');

  function draw() {
    var p = +S.people || 0, sh = p * S.showers * 1.8, dish = 1.1 * p;
    var b = B.bank(bank.type, bank.hook, bank.n[bank.hook], bank.ah), use = B.dayWh(apps);
    var solar = S.panels * 200 * 0.77 * sunH * S.sky, net = use - solar;
    var rows = [['Fresh water', +S.fresh, 1.3 * p + sh + dish], ['Gray tank', +S.gray, sh + dish], ['Black tank', +S.black, 0.95 * p],
      ['Battery', b.usable, net], ['Propane', +S.lb, 0.25 + 0.08 * p + (+S.showers ? 0.12 * p : 0) + +S.cold]]
      .filter(function (r) { return r[1] > 0; })
      .map(function (r) { return { n: r[0], d: r[2] > 0 ? r[1] / r[2] : Infinity }; })
      .sort(function (x, y) { return x.d - y.d; });
    var first = rows[0], top = Math.min(30, Math.max.apply(null, rows.map(function (r) { return r.d === Infinity ? 30 : r.d; })));
    function say(d) { return d >= 30 ? '30+ days' : d < 1 ? 'Under 1 day' : Math.floor(d) + (Math.floor(d) === 1 ? ' day' : ' days'); }
    $('bd-answer').innerHTML = !p || !first ? '<p class="sz-say">Enter who is camping.</p>' :
      '<div class="sz-num"><p>You can stay about</p><b>' + (first.d >= 30 ? '30+' : first.d < 1 ? 'Under 1' : Math.floor(first.d)) + '</b> <span>' + (first.d < 2 ? 'day' : 'days') + '</span></div>' +
      '<p class="sz-say"><strong>' + first.n + '</strong> runs out first.</p>' +
      rows.map(function (r, i) {
        return '<div class="bd-row' + (i ? '' : ' first') + '"><span>' + r.n + '</span><i><u style="width:' + Math.min(100, r.d / top * 100).toFixed(1) + '%"></u></i><b>' + say(r.d) + '</b></div>';
      }).join('');
    var on = apps.filter(function (a) { return a.on; });
    $('bd-power').innerHTML = '<p>' + A.SEASONS[season] + ': <strong>' + Math.round(use).toLocaleString('en-US') + ' Wh</strong> a day from ' + on.length + ' items. Solar makes about <strong>' + Math.round(solar).toLocaleString('en-US') + ' Wh</strong> (' + esc(place) + ').</p>' +
      '<p class="note-sm">' + on.map(function (a) { return esc(a.n); }).join(', ') + '</p>' +
      '<p class="note-sm">Battery: ' + B.bankWords(bank.hook, bank.n[bank.hook]) + ', ' + Math.round(b.ah) + ' Ah, ' + (bank.type === 'lithium' ? 'lithium' : 'lead-acid') + '.</p>' +
      '<p><a href="/tools/battery-runtime">Change battery or what you run</a><br><a href="/tools/solar-sizing">Change location</a></p>';
  }
  $('bd').addEventListener('input', function (e) {
    var k = e.target.getAttribute('data-k');
    if (k) { S[k] = e.target.value; A.save({ stay: S }); draw(); }
  });
  draw();
})();
