#!/usr/bin/env node
/* The four quick calculators on /tools/ (assets/js/app.js). They answer beside the full tools, so
 * they must not say yes where the full tool warns. Runs the cards' own code with stubbed inputs. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const bad = [];
const is = (name, got, want) => { if (got !== want) bad.push(name + ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };

const src = read('assets/js/app.js');
const cut = (from, to) => {
  const a = src.indexOf(from), b = src.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('app.js changed: cannot find ' + (a < 0 ? from : to));
  return src.slice(a, b);
};
const inputs = {}, picks = {}, out = {};
let on = [];
const box = {
  inputs, picks, out, on: () => on,
  home: {}, $: () => ({ getAttribute: () => '' }),
};
box.$$ = () => on.map((l) => ({ getAttribute: (k) => String(k === 'data-run' ? l[1] : l[2]) }));
vm.runInNewContext(cut('var HOOKUP', '\n') + cut('var LOADS', 'var catNames') +
  cut('function num(name)', 'function pick(name)') + cut('function whole(n)', 'function answer()') +
  'function val(n){return inputs[n]} function pick(n){return picks[n]}' +
  'function say(w,b,s,st){out[w]={big:b,small:s,state:st||""}}' +
  'this.api={num,tire,battery,shore,loan,LOADS};', box);
const api = box.api;

// Shore power: every set of loads on every hookup gets the same color as the full tool.
const sand = { window: {}, document: { getElementById: () => null, querySelectorAll: () => [] } };
vm.runInNewContext(read('assets/js/powerload.js'), sand);
const full = sand.window.RVShoreLoad;
const rows = [0, 2, 3, 4, 5, 6]; // the same six loads in powerload.js
let seen = 0;
for (const plug of ['15', '20', '30', '50']) {
  for (let set = 1; set < 64; set++) {
    const pressed = rows.map((r, i) => i).filter((i) => set & (1 << i));
    on = pressed.map((i) => api.LOADS[i]);
    picks.hook = plug;
    api.shore();
    const want = full.verdict(+plug, pressed.map((i) => rows[i])).level;
    is(plug + ' A with ' + on.map((l) => l[0]).join(' + '), out.shore.state || 'ok', want);
    seen++;
  }
}
is('load sets compared', seen, 252);

// The plain card that search engines and readers without scripts get: same figures as the full tool.
const plain30 = full.verdict(30, [0, 2]), w = (n) => n.toLocaleString('en-US') + ' W';
const html = read('tools/index.html');
for (const s of ['<b>' + w(plain30.budget - plain30.run) + '</b> left', 'draw ' + w(plain30.run) + ' of the ' + w(plain30.budget), 'up to ' + w(plain30.start)]) is('plain shore card says ' + s, html.includes(s), true);

// Battery: lithium, 100 amp-hours, unless said otherwise.
const hours = (ah, watts) => { inputs.ah = ah; inputs.watts = watts; picks.chem = 'li'; api.battery(); return out.battery.big; };
is('100 Ah, 60 W', hours('100', '60'), '17.1 hours');
for (const t of ['1500', '1,500', '1.5k', '1.5 kW', '1500 watts', '1.5 kilowatts']) is('watts ' + t, hours('100', t), '0.7 hours');
for (const t of ['', '0', '-60', '1500 Wh', '1.5kWh', '100-200', '13,500 BTU']) is('watts ' + t, hours('100', t), 'No answer yet');
for (const t of ['1280Wh', '1280W', '1280 watt hours', '1k', '-100', '']) is('amp-hours ' + t, hours(t, '60'), 'No answer yet');

// Loan: 45,000 at 8 percent over 5 years.
const loan = (price, down, apr) => { Object.assign(inputs, { price, down, apr }); picks.years = '5'; api.loan(); return out.loan.big; };
const plain = loan('45000', '9000', '8');
is('down in dollars', plain, '$729.95 a month');
is('down in percent', loan('45k', '20%', '8%'), plain);
is('down left blank', loan('45000', '', '8'), '$912.44 a month');
for (const [d, r] of [['-9000', '8'], ['9000', '7 3/4'], ['9000', '800'], ['abc', '8'], ['9000', '']]) is('down ' + d + ', rate ' + r, loan('45000', d, r), 'No answer yet');

// Tire: a date with letters in front, and the colors at 5 and 10 years.
const tire = (dot) => { inputs.dot = dot; api.tire(); return out.tire; };
// The code of a tire made n years and about two months ago.
const made = (n) => {
  const d = new Date(Date.now() - (n * 365.25 + 60) * 864e5), y = d.getFullYear();
  const week = 1 + Math.floor((d - new Date(y, 0, 1)) / (7 * 864e5));
  return String(week).padStart(2, '0') + String(y).slice(2);
};
is('1990s code', tire('424').big, 'No date yet');
is('3 years', tire(made(3)).state, '');
is('5 years', tire(made(5)).state, 'warn');
is('10 years', tire(made(10)).state, 'bad');

if (bad.length) { console.error(bad.slice(0, 20).join('\n') + '\n' + bad.length + ' failed'); process.exit(1); }
console.log('tools page cards: ' + seen + ' load sets match the full tool, other inputs ok');
