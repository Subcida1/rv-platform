#!/usr/bin/env node
/* A runnable check for the tire pressure by load tool.

   WHY: the tool tells a reader what cold pressure their tires need for the weight on them.
   A wrong row in the table, or a pick between two columns, under-inflates a loaded tire.
   So each case below is a row of Goodyear's published table, worked by hand.

   Run: node scripts/test-tire-pressure.js
*/
// Checks the tool against rows of Goodyear's published load/inflation table (doc 052097, 08/17).
const assert = require('assert');
const T = require('../assets/js/tirepressure.js');
let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }
const one = (opts, axle) => T.axleResult(opts, axle);
const W = (l, r) => ({ method: 'wheels', left: l, right: r });

// 1. Table lookups at exact table loads, no margin: min pressure equals the table column.
t('ST225/75R15 E: 2830 lb at 80 psi (table max)', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', marginPct: 0 }, W(2830, 2700));
  assert.equal(r.status, 'ok'); assert.equal(r.psi, 80); assert.equal(r.minPsi, 80);
});
t('ST225/75R15 D: 2540 lb is the D max at 65 psi', () => {
  const r = one({ tireId: 'st225-75r15', range: 'D', marginPct: 0 }, W(2540, 2000));
  assert.equal(r.psi, 65); assert.equal(r.maxPsi, 65); assert.equal(r.maxLbs, 2540);
});
t('ST225/75R15 C: max is 50 psi, 2150 lb', () => {
  const r = one({ tireId: 'st225-75r15', range: 'C', marginPct: 0 }, W(2000, 2000));
  assert.equal(r.maxPsi, 50); assert.equal(r.maxLbs, 2150); assert.equal(r.psi, 45); // 45 psi = 2020
});
t('ST205/75R14 C: 1760 lb at 50 psi', () => {
  const r = one({ tireId: 'st205-75r14', range: 'C', marginPct: 0 }, W(1760, 1500));
  assert.equal(r.psi, 50);
});
t('ST235/80R16 E: 3000 lb needs 65 psi, 3001 lb needs 70', () => {
  assert.equal(one({ tireId: 'st235-80r16', range: 'E', marginPct: 0 }, W(3000, 10)).psi, 65);
  assert.equal(one({ tireId: 'st235-80r16', range: 'E', marginPct: 0 }, W(3001, 10)).psi, 70);
});
t('Never rounds down: 2021 lb on ST225/75R15 needs 50 psi (2150), not 45 (2020)', () => {
  assert.equal(one({ tireId: 'st225-75r15', range: 'E', marginPct: 0 }, W(2021, 1)).psi, 50);
});
t('ST235/85R16 G: between 80 and 95 there is no 85 or 90 column, so 3700 lb goes to 95', () => {
  const r = one({ tireId: 'st235-85r16', range: 'G', marginPct: 0 }, W(3700, 3600));
  assert.equal(r.psi, 95); assert.equal(r.psiLbs, 3960);
});
t('ST235/85R16 E caps at 80 psi even though the table goes to 110', () => {
  const r = one({ tireId: 'st235-85r16', range: 'E', marginPct: 0 }, W(3700, 3600));
  assert.equal(r.status, 'over'); assert.equal(r.maxPsi, 80); assert.equal(r.overBy, 60);
});

// 2. Heaviest side sets the axle.
t('Heaviest wheel position sets the axle', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', marginPct: 0 }, W(1800, 2300));
  assert.equal(r.perTire, 2300); assert.equal(r.psi, 60); // 55=2270, 60=2380
});

// 3. Margin.
t('10% margin: 2300 lb -> target 2530 -> 65 psi (2540) on ST225/75R15 E', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', marginPct: 10 }, W(2300, 2100));
  assert.equal(r.target, 2530); assert.equal(r.psi, 65); assert.equal(r.minPsi, 60);
});
t('Margin can not be met but load fits: thin reserve, sidewall max', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', marginPct: 10 }, W(2700, 2600));
  assert.equal(r.status, 'thin'); assert.equal(r.psi, 80); assert.equal(r.reservePct, 5);
});

// 4. Over capacity.
t('Over capacity is flagged, no pressure given', () => {
  const r = one({ tireId: 'st205-75r14', range: 'D', marginPct: 10 }, W(2100, 1900));
  assert.equal(r.status, 'over'); assert.equal(r.psi, null); assert.equal(r.overBy, 60);
});

// 5. Duals (LT235/85R16 table): end load split over two tires, dual column used.
t('LT235/85R16 E dual: 5556 lb end = 2778 per tire = 80 psi dual', () => {
  const r = one({ tireId: 'lt235-85r16', range: 'E', dual: true, marginPct: 0 }, W(5556, 5000));
  assert.equal(r.perTire, 2778); assert.equal(r.psi, 80); assert.equal(r.maxLbs, 2778);
});
t('LT235/85R16 E single: 2623 lb = 65 psi', () => {
  assert.equal(one({ tireId: 'lt235-85r16', range: 'E', marginPct: 0 }, W(2623, 2000)).psi, 65);
});
t('Dual ignored on a size with no dual table', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', dual: true, marginPct: 0 }, W(2000, 2000));
  assert.equal(r.dual, false); assert.equal(r.perTire, 2000);
});

// 6. Axle-only weight uses the 55% heavy side assumption.
t('Axle weight 4600 -> heavier side 2530, flagged as estimate', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', marginPct: 0 }, { method: 'axle', axle: 4600 });
  assert.equal(r.perTire, 2530); assert.equal(r.estimated, true); assert.equal(r.psi, 65);
});

// 7. Placard floor and never above sidewall max.
t('Placard higher than table pressure raises it', () => {
  const r = one({ tireId: 'st225-75r15', range: 'E', marginPct: 0, placardPsi: 80 }, W(1500, 1500));
  assert.equal(r.psi, 80); assert.equal(r.placardNote, 'raised');
});
t('Placard above the tire max is flagged, not used', () => {
  const r = one({ tireId: 'st225-75r15', range: 'D', marginPct: 0, placardPsi: 80 }, W(1500, 1500));
  assert.equal(r.psi, 30); assert.equal(r.placardNote, 'above'); // 30 psi = 1600
});
t('Pressure is never above the load range max', () => {
  for (const tire of T.TIRES) for (const rg of tire.ranges) for (const dual of [false, true]) {
    for (let w = 500; w <= 6000; w += 37) {
      const r = one({ tireId: tire.id, range: rg, dual, marginPct: 20, placardPsi: 200 }, W(w, w));
      if (r.ok && r.psi !== null) assert.ok(r.psi <= T.LOAD_RANGE_PSI[rg], tire.size + rg);
      if (r.ok && r.status !== 'over') assert.ok(r.psiLbs >= r.perTire || r.placardNote, 'capacity');
    }
  }
});

// 8. Missing and bad inputs.
t('Missing size', () => assert.equal(one({ range: 'E' }, W(1, 1)).ok, false));
t('Load range not made in that size', () => assert.equal(one({ tireId: 'st205-75r14', range: 'E' }, W(1, 1)).ok, false));
t('Missing one side', () => assert.equal(one({ tireId: 'st225-75r15', range: 'E' }, W(2000, '')).ok, false));
t('Negative or text weight', () => {
  assert.equal(one({ tireId: 'st225-75r15', range: 'E' }, W(-5, 2000)).ok, false);
  assert.equal(one({ tireId: 'st225-75r15', range: 'E' }, W('abc', 2000)).ok, false);
});
t('Commas accepted', () => assert.equal(one({ tireId: 'st225-75r15', range: 'E', marginPct: 0 }, W('2,300', '2,100')).perTire, 2300));
t('Absurd weight rejected', () => assert.equal(one({ tireId: 'st225-75r15', range: 'E' }, W(999999, 1)).ok, false));

// 9. Data sanity: loads rise with pressure in every table.
t('Every table rises with pressure', () => {
  for (const tire of T.TIRES) for (const tb of [tire.single, tire.dual]) if (tb)
    for (let i = 1; i < tb.length; i++) assert.ok(tb[i].lbs > tb[i - 1].lbs && tb[i].psi > tb[i - 1].psi, tire.size);
});
console.log('\nall ' + n + ' tests passed');
