#!/usr/bin/env node
/* Check for the RV water pump finder: the page can only print numbers in _data/pumps.json,
   and a factory number is never answered with a factory part when the chart lists an owner one.
   Run: node scripts/test-pump-finder.js */
const assert = require('assert');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const T = require(path.join(ROOT, 'assets/js/pumpfinder.js'));
const DATA = require(path.join(ROOT, '_data/pumps.json'));

assert.deepStrictEqual(T.ROWS, DATA.rows.map((r) => [r.old, r.replacement, r.volts, r.kind, r.owner_part]));
assert.strictEqual(T.CHART, DATA.source.url);
assert.strictEqual(T.ROWS.length, 20);
T.ROWS.forEach((r) => {
  assert.strictEqual(T.find(r[0]).row, r, r[0]);
  assert.ok(T.render(T.find(r[0])).includes(r[4] || r[1]), r[0]);
  if (r[4]) assert.ok(T.ROWS.some((o) => o[3] === 'owner' && o[1] === r[4]), 'owner part is on the chart: ' + r[4]);
});
assert.strictEqual(T.find('SHURflo 2088 422 444').row[1], '4008-101-E65');
assert.strictEqual(T.find('2088-422').near.length, 4);
assert.ok(T.find('2088-554-144').none);
assert.deepStrictEqual(T.find('2'), {});
['Model 2088-422-444', 'MODEL: 2088-422-444', 'P/N 2088-422-444', 'Model No. 2088-422-444', '2088-422-444 REV A']
  .forEach((s) => assert.strictEqual(T.find(s).row[0], '2088-422-444', s));
assert.ok(T.render(T.find('4008-101-E65')).includes('replacement number'));
assert.ok(T.render(T.find('4008-101-A65')).includes('4008-101-E65'));
assert.ok(!T.render(T.find('<img src=x>')).includes('<img'));
assert.deepStrictEqual(T.MODELS, DATA.models.map((m) => [m.model, m.maker, m.volts, m.gpm, m.psi, m.source]));
const page = require('fs').readFileSync(path.join(ROOT, 'tools/rv-water-pump-finder.html'), 'utf8');
T.MODELS.forEach((m) => {
  assert.strictEqual(T.find(m[1] + ' ' + m[0]).model, m, m[0]);
  assert.ok(!T.ROWS.some((r) => r[0] === m[0] || r[1] === m[0]), 'not a chart number: ' + m[0]);
  assert.ok(T.render(T.find(m[0])).includes('We found no ' + m[1] + ' chart'), m[0]);
  assert.ok(page.includes(m[5]), 'source listed on the page: ' + m[5]);
});
['lippert flow max 689052', 'PN689052', 'P/N689052'].forEach((s) => assert.strictEqual(T.find(s).model[0], '689052', s));
// every number circled on a drawn label gets an answer
(page.match(/class="ring">[^<]+/g) || []).forEach((s) => {
  const r = T.find(s.slice(13));
  assert.ok(r.row || r.model || r.remco3200, s);
});
console.log('  ok   water pump finder: ' + T.ROWS.length + ' chart rows, ' + T.MODELS.length + ' other models');
