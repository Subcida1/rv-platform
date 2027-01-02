#!/usr/bin/env node
/* A runnable check for the tire date decoder.

   WHY: the decoder turns four digits into a date, and a date is the whole point of the
   page. NHTSA's own worked example is 0308 = the third week of 2008, so that case is
   asserted against the regulator's wording rather than against my reading of it. The
   rejections matter as much as the decodes: a decoder that answers confidently on input
   it cannot read is worse than one that says nothing.

   Run: node scripts/test-tire-date.js
*/
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/tiredate.js'), 'utf8');

let failed = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name + (detail ? '  <- ' + detail : ''));
}

// The module exports itself; no DOM is needed for the pure half.
const sandbox = { module: { exports: {} }, console: console };
vm.runInNewContext(SRC, sandbox);
const T = sandbox.module.exports;

// NHTSA: "The last four digits of the TIN indicate the week and year the tire was made.
// If the TIN reads 0308 it was made in the third week of 2008."
const nhtsa = T.decode('0308');
check('0308 decodes to week 3 of 2008, as NHTSA states it',
      nhtsa && nhtsa.week === 3 && nhtsa.year === 2008,
      JSON.stringify(nhtsa));
check('NHTSA\'s second example, 3107, is the 31st week of 2007', (function () {
  const d = T.decode('3107');
  return d && d.week === 31 && d.year === 2007;
})());

// The rendered sentence is what a reader sees, so it is asserted too.
check('the sentence names the week in words, not digits',
      T.render(T.decode('0308'), new Date(2010, 0, 1)).indexOf('third week of 2008') !== -1,
      T.render(T.decode('0308'), new Date(2010, 0, 1)));
check('week 53 is accepted, because a 53-week year exists', T.decode('5301') !== null);
check('week 00 is rejected', T.decode('0008') === null);
check('week 54 is rejected', T.decode('5408') === null);

// Age, which is the number a reader actually wants.
check('a 2015 tire read in 2026 is about eleven years old', (function () {
  const age = T.ageInYears(T.decode('0115'), new Date(2026, 0, 1));
  return age > 10.9 && age < 11.1;
})(), String(T.ageInYears(T.decode('0115'), new Date(2026, 0, 1))));
check('a tire from this year reads as under a year old',
      T.render(T.decode('0126'), new Date(2026, 5, 1)).indexOf('under a year old') !== -1,
      T.render(T.decode('0126'), new Date(2026, 5, 1)));

// The window row. Classified on the whole years the page displays, so the row and the
// sentence can never disagree. The boundaries are pinned on both sides.
check('under five years reads Under 5 years', T.windowFor(4).value === 'Under 5 years');
check('five years reads Inspect or replace (Michelin, Carlisle)', T.windowFor(5).value === 'Inspect or replace');
check('six years reads Replace soon (Goodyear six-year RV rule)', T.windowFor(6).value === 'Replace soon');
check('seven years, the Dec 18 safety gap, no longer reads as fine', T.windowFor(7).value === 'Replace soon' && T.windowFor(7).cls === 'warn');
check('nine years still reads Replace soon', T.windowFor(9).value === 'Replace soon');
check('ten years reads Replace now and is marked bad', T.windowFor(10).value === 'Replace now' && T.windowFor(10).cls === 'bad');
check('trailer tires: Carlisle five-year rule shows from year five on', [5, 6, 7, 9].every(function (y) { return /Carlisle says to replace the tires after five years in all cases/.test(T.windowFor(y).note); }));
check('trailer tires: under five years names the three-year line', /Carlisle says to consider replacing the tires after three years/.test(T.windowFor(4).note));
check('every age carries a one-line note', [0,5,6,10,20].every(function (y) { return T.windowFor(y).note.length > 20; }));

// The derived sentences must never print a hole, which is what a reader would see.
check('the explanation carries no undefined or NaN', (function () {
  const r = T.resultFor('0308', new Date(2026, 5, 1));
  const lines = T.explain(r.decoded, r);
  return lines.length === 2 && lines.join(' ').indexOf('undefined') === -1 &&
    lines.join(' ').indexOf('NaN') === -1;
})(), JSON.stringify(T.explain(T.resultFor('0308', new Date(2026, 5, 1)).decoded,
  T.resultFor('0308', new Date(2026, 5, 1)))));

// A year that has not happened yet is a typo, and gets told so rather than a negative age.
check('a future year is refused, not aged backwards',
      T.resultFor('0199', new Date(2026, 0, 1)).state === 'future');
check('a valid code resolves to the ok state', T.resultFor('0308', new Date(2026, 0, 1)).state === 'ok');

// Rejections. These are the cases where a wrong answer is worse than none.
check('empty input is rejected', T.decode('') === null);
check('three digits are rejected', T.decode('038') === null);
check('five digits are rejected', T.decode('03081') === null);
check('letters are rejected', T.decode('ABCD') === null);
check('null is rejected', T.decode(null) === null);
check('undefined is rejected', T.decode(undefined) === null);

// Separation between the digits and the marks: extra characters are stripped, as a
// reader copying "DOT 0308" off a sidewall should still get an answer.
check('a paste of "DOT 0308" still decodes', (function () {
  const d = T.decode('DOT 0308');
  return d && d.week === 3 && d.year === 2008;
})());

/* Jan 1, 2027: a plant code's digit joined a three-digit 1990s date, and a tire from before 2000 read as two
   years old, in green. Only the last group is the date. */
['U2LL LMLR 424', 'DOT U2LL LMLR 424', 'DOTU2LLLMLR424', 'A2 425', '2 424', 'U2LL LMLR', 'DOT 1B2 424'].forEach(function (x) {
  check('"' + x + '" is not read as a four-digit date', T.decode(x) === null, JSON.stringify(T.decode(x)));
});
['U2LL LMLR 3511', 'DOT U2LL LMLR 3511', 'DOTU2LLLMLR3511', 'DOT 1B2 3511', 'wk 35 11', '35 11', '35/11', '3511.'].forEach(function (x) {
  const d = T.decode(x);
  check('"' + x + '" reads as week 35 of 2011', d && d.week === 35 && d.year === 2011, JSON.stringify(d));
});

// A year written in full is not a date code: "35/2023" used to read as week 20 of 2023.
['35/2023', '35 2023', 'week 35 2019', 'week 5 2019', 'DOT U2LL LMLR 35 2019', '8/2019', '35-1998.'].forEach(function (x) {
  check('"' + x + '" is refused, not read from its year', T.decode(x) === null, JSON.stringify(T.decode(x)));
});
['2019', 'U2LL LMLR 2019', 'DOT 1B2 2019', 'DOT U211 2019'].forEach(function (x) {
  const d = T.decode(x);
  check('"' + x + '" still reads as week 20 of 2019', d && d.week === 20 && d.year === 2019, JSON.stringify(d));
});

// The page must load the script it depends on, or the tool is a dead form.
const PAGE = path.join(ROOT, 'tools/tire-date-code.html');
check('the tool page exists', fs.existsSync(PAGE));
if (fs.existsSync(PAGE)) {
  const html = fs.readFileSync(PAGE, 'utf8');
  check('the page loads tiredate.js', /assets\/js\/tiredate\.js/.test(html));
  check('the page carries the four-digit input', /id="dot-code"/.test(html));
  check('the page carries the result element', /id="dot-result"/.test(html));
  check('the page quotes NHTSA rather than paraphrasing it',
        /last four digits of the TIN indicate the week and year/.test(html));
}

console.log(failed ? '\n' + failed + ' failure(s)' : '\nTire date decoder: all checks passed');
process.exit(failed ? 1 : 0);
