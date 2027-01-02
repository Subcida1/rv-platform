/* RV water pump finder. Rows are SHURflo's conversion chart, revised June 2015. Models are other makers' own
   printed numbers: they identify a pump and never name a replacement. _data/pumps.json is the record. */
(function () {
  var CHART = 'https://www.pentair.com/content/dam/extranet/spray-specialty/product-related/hypro_shurflo/shurflo/RV-Pump-Conversion-Chart.pdf';
  // [old number, replacement, volts, kind, owner part]
  var ROWS = [["200","2088","","series",""],
    ["1901-0003","105-003","12","factory","105-013"],
    ["1901-0013","105-013","12","owner",""],
    ["205-213","4008-101-E65","12","owner",""],
    ["2088-403-144","4008-101-A65","12","factory","4008-101-E65"],
    ["2088-403-444","4008-101-E65","12","owner",""],
    ["2088-422-144","4008-101-A65","12","factory","4008-101-E65"],
    ["2088-422-444","4008-101-E65","12","owner",""],
    ["2088-473-143","4008-131-A65","24","factory","4008-131-E65"],
    ["2088-473-443","4008-131-E65","24","owner",""],
    ["2088-422-154","4008-101-G65","12","factory",""],
    ["2088-422-174","4008-101-F65","12","factory",""],
    ["2093-204-113","4028-100-A54","12","factory","4028-100-E54"],
    ["2093-204-413","4028-100-E54","12","owner",""],
    ["2088-492-144","4008-171-A65","115","factory","4008-171-E65"],
    ["2088-492-444","4008-171-E65","115","owner",""],
    ["4900-0201","4048-153-A75","12","factory","4048-153-E75"],
    ["4900-0211","4048-153-E75","12","owner",""],
    ["5900-0201","4048-153-A75","12","factory","4048-153-E75"],
    ["5900-0211","4048-153-E75","12","owner",""]];

  // [number, maker, volts, flow GPM, switch PSI, source]
  var MODELS = [["R3526144","Flojet","12","2.9","50","https://www.depcopump.com/datasheets/flojet/R3526-Series_IOM_Manual.pdf"],
    ["03526-144","Flojet","12","2.9","50","https://newpar.newmarcorp.com/instance1Env99NEWMAR/html/images/110044.pdf"],
    ["R3626344","Flojet","24","2.9","40","https://www.depcopump.com/datasheets/flojet/R3526-Series_IOM_Manual.pdf"],
    ["R3426144","Flojet","12","2.9","25","https://www.depcopump.com/datasheets/flojet/R3526-Series_IOM_Manual.pdf"],
    ["R3426344","Flojet","24","2.9","25","https://www.depcopump.com/datasheets/flojet/R3526-Series_IOM_Manual.pdf"],
    ["R3426148","Flojet","12","2.0","25","https://www.depcopump.com/datasheets/flojet/R3526-Series_IOM_Manual.pdf"],
    ["R3426348","Flojet","24","2.0","25","https://www.depcopump.com/datasheets/flojet/R3526-Series_IOM_Manual.pdf"],
    ["R3426504A","Flojet","12","1.4","30","https://www.xylem.com/siteassets/brand/flojet/resources/technical-brochure/flojet-rv-water-pump-r3426504a-datasheet.pdf"],
    ["3214-1C4-82L","Remco","12","3.2","45","https://remcoindustries.com/wp-content/uploads/2021/10/3214-1C4-82L-Spec-Sheet.pdf"],
    ["90-3214-1C4-82L-SB","Remco","12","3.2","45","https://remcoindustries.com/wp-content/uploads/2021/10/3214-1C4-82L-Spec-Sheet.pdf"],
    ["3214-1C4-731A","Remco","24","3.2","45","https://remcoindustries.com/wp-content/uploads/2021/10/3214-1C4-731A-Spec-Sheet.pdf"],
    ["3214-1C4-731A-B","Remco","24","3.2","45","https://remcoindustries.com/wp-content/uploads/2021/10/3214-1C4-731A-Spec-Sheet.pdf"],
    ["689052","Lippert","12","3.2","45","https://cdn.shopify.com/s/files/1/0461/7758/3255/files/LIPERTE00001_147.pdf"],
    ["DS-01233-D","Lippert","12","3.2","45","https://cdn.shopify.com/s/files/1/0461/7758/3255/files/LIPERTE00001_147.pdf"],
    ["689054","Lippert","115","","","https://cdn.shopify.com/s/files/1/0461/7758/3255/files/LIPERTE00001_147.pdf"]];

  function norm(s) {
    return String(s).toUpperCase()
      .replace(/^\s*((SHUR[- ]?FLO|FLO[- ]?JET|REMCO|LIPPERT|FLOW[- ]?MAX)\s*)*((MODEL|MOD|P\/N|PN|PART)(?![A-Z])[\s.:#]*(NO\b\.?|NUMBER\b)?[\s.:#]*)?/, '')
      .replace(/\s*\bREV\b.*$/, '')
      .replace(/[^A-Z0-9]/g, '');
  }

  /* find(text) -> { row } chart number, { from } a chart replacement, { model } another maker's pump,
     { near } the start of a number, { none } when we have none of those. */
  function find(text) {
    var q = norm(text);
    if (!q) return {};
    var row = ROWS.filter(function (r) { return norm(r[0]) === q; })[0];
    if (row) return { row: row };
    var from = ROWS.filter(function (r) { return r[3] !== 'series' && norm(r[1]) === q; });
    if (from.length) return { from: from };
    var model = MODELS.filter(function (m) { return norm(m[0]) === q; })[0];
    if (model) return { model: model };
    // Remco's picture of the label shows a 3200- number; its spec sheets print 3214 part numbers.
    if (q.indexOf('3200') === 0) return { remco3200: true };
    var near = ROWS.concat(MODELS).filter(function (r) { return q.length >= 3 && norm(r[0]).indexOf(q) === 0; });
    if (near.length) return { near: near };
    return q.length >= 3 ? { none: true } : {};
  }

  function card(title, body) {
    return '<div class="panel panel-24"><p class="body-15">' + title + '</p>' + body
      + '<p class="note-sm">From <a class="link" href="' + CHART + '" target="_blank" rel="noopener">SHURflo\'s conversion chart</a>, revised June 2015.</p></div>';
  }

  function part(n) { return '<p><strong class="h-sec-sm">' + n + '</strong></p>'; }

  var CHECK = '<p class="body-15"><b>Before you buy:</b> check the volts, flow, fittings and mounting holes against your old pump.</p>';

  /* render(result) builds HTML from the table above only, never from what was typed. */
  function render(res) {
    var r = res.row;
    if (res.remco3200) {
      return '<div class="panel panel-24"><p class="body-15">That is a Remco 3200 series pump</p>'
        + '<p class="body-15">Remco\'s spec sheets list 3214 part numbers, so we cannot match a 3200 number. Read the volts, flow and pressure off your label and match those.</p></div>';
    }
    if (res.model) {
      var m = res.model;
      return '<div class="panel panel-24"><p class="body-15">That is a ' + m[1] + ' pump</p>' + part(m[0])
        + '<p class="body-15">' + m[2] + ' volt' + (m[3] ? ', ' + m[3] + ' gallons a minute' : '')
        + (m[4] ? ', switch shuts off at ' + m[4] + ' PSI' : '') + '.</p>'
        + '<p class="body-15">We found no ' + m[1] + ' chart that says what replaces it. Match the volts first, then flow, pressure, fittings and mounting holes. Makers measure flow in different ways, so treat it as a rough guide.</p>'
        + '<p class="note-sm">From <a class="link" href="' + m[5] + '" target="_blank" rel="noopener">this ' + m[1] + ' document</a>.</p></div>';
    }
    if (res.from) {
      var f = res.from[0];
      return card('That is a replacement number on the chart', part(f[1])
        + '<p class="body-15">The chart lists it to replace ' + res.from.map(function (x) { return x[0]; }).join(', ') + '.</p>'
        + (f[3] === 'factory' ? '<p class="body-15">It is a factory part, listed for RV makers only.'
          + (f[4] ? ' The owner part is <b>' + f[4] + '</b>.' : '') + '</p>' : '') + CHECK);
    }
    if (res.near) {
      return '<div class="panel panel-24"><p class="body-15">Which one is yours?</p><div class="chips">' + res.near.map(function (n) {
        return '<button type="button" class="chip" data-pf="' + n[0] + '">' + n[0] + '</button>';
      }).join('') + '</div></div>';
    }
    if (res.none) {
      return '<div class="panel panel-24"><p class="body-15">We do not have that number</p><p class="body-15">We do not guess. That does not mean there is no replacement. '
        + 'Check the number on the label, then read the volts, flow and pressure off it and match those.</p></div>';
    }
    if (!r) return '';
    var volts = r[2] ? '<p class="body-15">' + r[2] + ' volt</p>' : '';
    if (r[3] === 'series') {
      return card('SHURflo lists this for ' + r[0], part(r[1])
        + '<p class="body-15">The chart gives only 2088, not a full part number.</p>' + CHECK);
    }
    if (r[3] === 'owner') return card('SHURflo lists this for ' + r[0], part(r[1]) + volts + CHECK);
    if (r[4]) {
      return card(r[0] + ' is a factory number', '<p class="body-15">Buy this one:</p>' + part(r[4]) + volts
        + '<p class="body-15">SHURflo says owners with a factory number should buy the owner (aftermarket) part. The factory version is ' + r[1] + '.</p>' + CHECK);
    }
    return card(r[0] + ' is a factory number', '<p class="body-15">SHURflo lists only a factory part:</p>' + part(r[1]) + volts
      + '<p class="body-15">The chart says factory parts are for RV makers only, and it gives no owner version for this one. '
      + 'Ask SHURflo at <a class="link" href="mailto:customer_service@SHURFLO.com">customer_service@SHURFLO.com</a>.</p>' + CHECK);
  }

  function boot() {
    var input = document.getElementById('pf-model');
    var out = document.getElementById('pf-result');
    if (!input || !out) return;
    var tracked = '';
    function show() {
      var res = find(input.value);
      out.innerHTML = render(res);
      var hit = res.row || res.model;
      if (hit && tracked !== hit[0] && window.RV && window.RV.track) {
        tracked = hit[0];
        window.RV.track('tool_result', { tool: 'rv-water-pump-finder', page: location.pathname });
      }
    }
    var chips = document.querySelector('[data-pickset]');
    if (chips) chips.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      [].forEach.call(chips.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      [].forEach.call(document.querySelectorAll('[data-mk]'), function (p) { p.hidden = p.getAttribute('data-mk') !== b.value; });
    });
    input.addEventListener('input', show);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
    out.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pf]');
      if (b) { input.value = b.getAttribute('data-pf'); show(); }
    });
    show(); // the browser may restore typed text
  }

  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', boot);
  if (typeof module !== 'undefined' && module.exports) module.exports = { ROWS: ROWS, MODELS: MODELS, CHART: CHART, find: find, render: render };
})();
