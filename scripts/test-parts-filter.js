#!/usr/bin/env node
/* The RV dropdown on /parts/ must hide every part that does not fit the picked class.
 * Runs the real fitsRv() out of assets/js/parts.js against _data/parts.json. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'assets/js/parts.js'), 'utf8');
const body = src.match(/ {2}function fitsRv\(el\) \{[\s\S]*?\n {2}\}\n/)[0];
const lists = (src.match(/ {2}var (MOTORHOME|TOWABLE)_FITS = .*\n/g) || []).join('');
const fitsRv = new Function('rvPick', 'el', lists + body + 'return fitsRv(el);');
const data = JSON.parse(fs.readFileSync(path.join(root, '_data/parts.json'), 'utf8'));

const MOTOR = ['class-a', 'class-b', 'class-c', 'bus'];
const TOWED = ['travel-trailer', 'fifth-wheel', 'pop-up'];
const wrong = [];
for (const pick of [...MOTOR, ...TOWED, 'truck-camper']) {
  for (const s of data.systems) for (const p of s.parts) {
    const scope = p.scope || 'unreviewed';
    const want = scope === 'all' || scope === 'unreviewed' ||
      (scope === 'motorhome' && MOTOR.includes(pick)) ||
      (scope === 'towable' && TOWED.includes(pick)) ||
      (scope === 'specific' && (p.fit || []).some(f => pick === 'bus' ? MOTOR.includes(f) : f === pick));
    const attr = { 'data-scope': scope, 'data-fit': (p.fit || []).join(' ') };
    if (fitsRv(pick, { getAttribute: k => attr[k] }) !== want) wrong.push(pick + ': ' + p.id);
  }
}
if (wrong.length) {
  console.log('FAIL  ' + wrong.length + ' wrong show/hide decision(s), e.g. ' + wrong.slice(0, 8).join('; '));
  process.exit(1);
}
console.log('ok    the RV filter agrees with the index for every part and class');
