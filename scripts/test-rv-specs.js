#!/usr/bin/env node
/* The search on /manuals/rv-specs, and the figures the page prints, against _data/rv/specs/.
 * Runs the real fits() out of assets/js/manuals/rv-specs.js on the rows in the built page. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const src = read('assets/js/manuals/rv-specs.js');
const fits = new Function(src.match(/ {2}function fits\([\s\S]*?\n {2}\}\n/)[0] + 'return fits;')();
const html = read('manuals/rv-specs.html');
const bad = [];

// every floorplan in the data is on the page once, with its own weight, GVWR and source beside it
const lines = {};
for (const m of html.matchAll(/<details class="rs-line" id="([^"]+)" data-t="[^"]+" data-s="([^"]+)">([\s\S]*?)<\/details>/g)) {
  const cols = [...m[3].matchAll(/<th scope="col">([^<]+)/g)].map((x) => x[1]).slice(1);
  const rows = [...m[3].matchAll(/<tr><th scope="row"><a class="link" href="([^"]+)"[^>]*>([^<]+)<\/a>(.*?)<\/th>(.*?)<\/tr>/g)]
    .map((r) => ({ src: r[1], plan: r[2], kind: (/<small class="rs-kind">([^<]+)/.exec(r[3]) || ['', ''])[1], cell: Object.fromEntries([...r[4].matchAll(/<td>(.*?)<\/td>/g)].map((c, i) => [cols[i], c[1]])) }));
  lines[m[1]] = { text: m[2], rows };
}
const dir = path.join(root, '_data/rv/specs');
let plans = 0;
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  for (const model of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).models) {
    for (const p of model.floorplans) {
      plans++;
      const row = ((lines[model.id] || { rows: [] }).rows.filter((r) => r.plan === p.floorplan && r.src.replace(/&amp;/g, '&') === p.src))[0];
      const name = model.id + ' ' + p.floorplan;
      if (!row) { bad.push(name + ' is not on the page'); continue; }
      const same = (col, v) => {
        const shown = (row.cell[col] || '').replace(/[,*]/g, '');
        if (v == null ? /\d/.test(shown) : parseFloat(shown) !== v) bad.push(name + ' ' + col + ': page "' + shown + '", data ' + v);
      };
      if (!row.kind !== !(p.type && p.type !== model.type)) bad.push(name + ' type: page "' + row.kind + '", data ' + p.type);
      same('GVWR (lb)', p.gvwr_lb);
      same('Dry weight (lb)', p.dry_weight_lb);
      same('Shipping weight (lb)', p.shipping_weight_lb);
      same('Cargo (lb)', p.cargo_lb);
      same('Fresh water (gal)', p.fresh_gal);
      same('Sleeps', p.sleeps);
    }
  }
}
const shown = Object.values(lines).reduce((n, l) => n + l.rows.length, 0);
if (shown !== plans) bad.push('page shows ' + shown + ' floorplans, data has ' + plans);

// what a reader types finds what they meant
const find = (q) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return Object.entries(lines).flatMap(([id, l]) => l.rows.filter((r) => fits(words, l.text, (r.plan + ' ' + r.kind).toLowerCase().trim())).map((r) => id + '/' + r.plan));
};
for (const [q, want] of [['280bhs', 'jayco-jay-flight/280BHS'], ['Jay Flight 280', 'jayco-jay-flight/280BHS'], ['jayco 280 bhs', 'jayco-jay-flight/280BHS']])
  if (!find(q).includes(want)) bad.push('"' + q + '" does not find ' + want);
// a toy hauler in a travel trailer line is found by those words, without the rest of its line
if (find('jay flight toy hauler').join() !== 'jayco-jay-flight/265TH') bad.push('"jay flight toy hauler" finds ' + (find('jay flight toy hauler').join() || 'nothing'));
if (find('alta toy hauler').join() !== 'east-to-west-alta/2400KTH,east-to-west-alta/2870KTH') bad.push('"alta toy hauler" finds ' + (find('alta toy hauler').join() || 'nothing'));
// a class search shows that class only, and a company search shows its brands
const only = (q, ok) => {
  const ids = [...new Set(find(q).map((x) => x.split('/')[0]))];
  if (!ids.length || !ids.every((id) => ok(lines[id].text))) bad.push('"' + q + '" shows the wrong lines, or none');
};
const all = Object.values(lines);
for (const c of ['class a', 'class b', 'class c']) {
  only(c, (t) => t.includes(c + ' '));
  const want = all.filter((l) => l.text.includes(' ' + c + ' ')).reduce((n, l) => n + l.rows.length, 0);
  if (find(c).length !== want) bad.push('"' + c + '" shows ' + find(c).length + ' floorplans, not ' + want);
}
only('jayflight', (t) => t.includes('jay flight'));
if (!find('jay f').includes('jayco-jay-flight/280BHS')) bad.push('"jay f", half typed, loses Jay Flight');
if (all.some((l) => l.text.startsWith('coachmen'))) only('forest river', (t) => /^(coachmen|east to west|forest river)/.test(t));
if (find('jay flight').length !== lines['jayco-jay-flight'].rows.length) bad.push('"jay flight" does not show exactly that line');
if (find('zzzz').length) bad.push('"zzzz" finds something');

if (bad.length) {
  console.log('FAIL  ' + bad.length + ' problem(s):\n  ' + bad.slice(0, 12).join('\n  '));
  process.exit(1);
}
console.log('ok    ' + plans + ' floorplans on the page match their data, and search finds them');
