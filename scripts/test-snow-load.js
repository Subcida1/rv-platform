#!/usr/bin/env node
/* ============================================================
   test-snow-load.js -- the snow load calculator's arithmetic.

   WHY THIS EXISTS. The tool turns two numbers into a weight a reader might act on by going up a
   ladder, and the only thing that makes it trustworthy is that it reproduces the Weather Service's
   own method and Keystone's stated equivalence rather than a plausible-looking approximation of it.

   TWO RULES THIS FILE FOLLOWS, BOTH LEARNED FROM A PASSING SUITE THAT HID A BUG:
   1. CALL THE SHIPPED FUNCTION; never reimplement its logic in the test. Every number below comes
      from the module's own compute(), read off window.RVSnowLoad.
   2. ASSERT A LABELED STRING, never a bare number. "70" appears inside "470", so a check for a lone
      figure false-passes on a longer number elsewhere in the same HTML. Each check below names the
      thing it means.

   THE STRONGEST CASE IS THE SOURCE'S OWN WORKED EXAMPLE. The Weather Service note does the sum
   itself: a water equivalent of 2.0 inches on a flat roof is 10.4 pounds per square foot. And
   Keystone's own equivalence: 30 pounds per square foot is about two feet of snow, so 24 inches of
   snow is 30 pounds per square foot. If our code gives anything other than those numbers, it is not
   their method.

   Run: node scripts/test-snow-load.js
   ============================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/viz.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'assets/js/snowload.js'), 'utf8');

let failed = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name + (detail ? '  <- ' + detail : ''));
}

/* Load the module into a sandbox just real enough for it: the init() path reads the input ids and
   writes the result host plus the folded working. Returns { api, html, how } so a
   check can name which one it is reading. */
function load(vals) {
  const byId = {};
  const el = () => ({
    value: '', innerHTML: '', textContent: '', hidden: false,
    style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, removeAttribute() {}, setAttribute() {}, getAttribute: () => null,
  });
  Object.keys(vals).forEach(k => { byId[k] = el(); byId[k].value = String(vals[k]); });
  ['snow-result', 'snow-how'].forEach(k => { byId[k] = el(); });
  const doc = {
    getElementById: id => byId[id] || null,
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
    readyState: 'complete',
  };
  const sandbox = { console, document: doc, window: {}, location: { pathname: '/' },
    setTimeout, clearTimeout, Date, Math, Number, parseFloat, isNaN, String };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window.location = sandbox.location;
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox, { filename: 'snowload.js' });
  return {
    api: sandbox.window.RVSnowLoad,
    html: byId['snow-result'].innerHTML,
    how: byId['snow-how'].innerHTML,
  };
}

console.log('snow load calculator');

/* THE MODULE EXPOSES ITS REAL FUNCTIONS. If it does not, the whole suite below is silently testing
   a stub, so this is the first check. */
{
  const L = load({ depth: '12' });
  check('the module exposes compute() and the constants', !!(L.api && L.api.compute &&
    L.api.PER_IN_DEPTH === 1.25 && L.api.PER_IN_WE === 5.2 && L.api.REF_RATING === 30),
    L.api ? JSON.stringify(Object.keys(L.api)) : 'no api');
}

/* THE PRIMARY PATH IS DEPTH, because that is the number a reader actually has. The bridge is
   Keystone's published equivalence: 30 pounds per square foot stated as about two feet of snow,
   which is 1.25 pounds per square foot per inch. */
let L = load({ depth: '24' });
check('two feet of snow reads 30, which is Keystone own rating for it',
  /30(\.0)? lb\/ft/.test(L.html), L.html.slice(0, 200));
check('and it says where the bridge came from', /Keystone/.test(L.html));

L = load({ depth: '12' });
check('one foot of snow reads 15, half of the two-foot figure', /15(\.0)? lb\/ft/.test(L.html));

/* NO PITCH INPUT, AND THAT IS THE POINT. The flat figure is the higher of the two, so leaving the
   pitch out errs toward safety. */
check('the flat figure is called the safe direction',
  /slightly less, so the flat number is the safe direction/.test(L.how));

/* THE WATER EQUIVALENT IS AN INPUT MODE NOW, not a hidden override, and it keeps the Weather
   Service figures intact: 2.0 inches of water is 10.4 lb/sq ft. */
L = load({ mode: 'water', depth: '24', we: '2.0' });
check('water mode reads the source example: 2.0 inches of water is 10.4 lb/ft sq',
  /10\.4 lb\/ft/.test(L.html), L.html.slice(0, 200));

/* THE MODE IS EXCLUSIVE: the inactive field must not leak into the math even if it still holds a
   number. Phase one of the old tool let the water equivalent win silently; this pins the fix. */
L = load({ mode: 'depth', depth: '24', we: '9' });
check('in depth mode a stale water value does not change the answer: 24 inches is still 30',
  /30(\.0)? lb\/ft/.test(L.html) && !/46\.8/.test(L.html), L.html.slice(0, 200));
{
  const r = load({ mode: 'depth', depth: '24', we: '9' }).api.compute({ mode: 'depth', depth: '24', we: '9' });
  check('compute() ignores the inactive field and names its basis as snow',
    Math.abs(r.load - 30) < 1e-9 && r.mode === 'depth', 'load=' + r.load + ' mode=' + r.mode);
}

/* THE RATING COMPARISON, all three directions. 24 inches is 30 lb/ft2. */
L = load({ depth: '16', rating: '40' });   // Keystone's figure 50 percent, old or wet 83
check('inside a rating, wet or not, reads inside', /Inside your roof's rating/.test(L.html), L.html.slice(0, 160));
L = load({ depth: '24', rating: '40' });   // Keystone's figure 75 percent, old or wet 125: the heavy reading decides
check('fine at the Keystone figure but over when old or wet says clear the snow', /<b>Clear the snow<\/b>/.test(L.html) && /old or wet, it is 125 percent/.test(L.html));
L = load({ depth: '14', rating: '30' });   // old or wet 29.2 against 30, the edge band (97)
check('at the edge when wet reads clear it soon', /<b>Clear it soon<\/b>/.test(L.html), L.html.slice(0, 160));
/* Dec 31, 2026: at 21 lb/ft2 a foot these two came out green. Late-winter snow is 25 or more (USDA). */
check('15 inches against a 30 rating says clear the snow', /<b>Clear the snow<\/b>/.test(load({ depth: '15', rating: '30' }).html));
check('10 inches against a 20 rating says clear the snow', /<b>Clear the snow<\/b>/.test(load({ depth: '10', rating: '20' }).html));
L = load({ depth: '30', rating: '30' });
check('over the rating tells the reader to clear it', /<b>Clear the snow<\/b>/.test(L.html) && /That is 125 percent/.test(L.html));
check('and links how to do it safely', /snow-load#clear/.test(L.html));

/* ROUNDING vs VERDICT. The verdict is chosen from the SAME rounded number the reader sees. Water mode
   has no wet reading, so it shows the edges cleanly. Jan 1, 2027: a share rounds up. 5.79 inches of water is
   30.1, 100.4 percent of 30, and it used to show as 100 and "Clear it soon". */
L = load({ mode: 'water', we: '5.79', rating: '30' });
check('100.4 percent is over, and never shows as 100', /That is 101 percent/.test(L.html) && /<b>Clear the snow<\/b>/.test(L.html), L.html.slice(0, 160));
L = load({ depth: '14.4', rating: '30' });   // old or wet is exactly 30
check('a shown 100 percent is the edge, not over', /old or wet, it is 100 percent/.test(L.html) && /<b>Clear it soon<\/b>/.test(L.html), L.html.slice(0, 260));
{
  const r = L.api.compute({ mode: 'depth', depth: '21.6', rating: '30' });
  check('exactly 90 percent is still under', r.shown === 90 && r.verdict === 'UNDER THE RATING');
}

/* THE TOTAL IN POUNDS: load x length x 8 feet, to the nearest 50. 12 inches on 28 feet: 15 x 224 = 3,360; old or wet 25 x 224 = 5,600. */
L = load({ depth: '12', len: '28' });
check('12 inches on 28 feet is about 3,350 lb', /<b>3,350<\/b> <span>lb/.test(L.html), L.html.slice(0, 200));
check('and up to 5,600 lb old or wet', /5,600 lb/.test(L.html));
check('it says how big a roof it assumed', /28 feet long and about 8 wide/.test(L.html));

/* LENGTH: 28'6" used to read as 286 and was cut to 60 feet. */
check('28 feet 6 inches is read as 28.5', ["28'6\"", "28' 6\"", '28 ft 6 in', '28.5'].every(x => /28\.5 feet long/.test(load({ depth: '12', len: x }).html)));
check('a length it cannot read or use is asked about', ['286', 'abc', '3', '28-6'].every(x => /Check the RV length/.test(load({ depth: '12', len: x }).html)));
check('a blank length is the 28 foot example', /28 feet long/.test(load({ depth: '12', len: '' }).html));

/* ICE (Jan 1, 2027). FEMA: a little under 5 lb/ft2 an inch. 8 inches of snow over 2 of ice on a 20 rating came out green. */
L = load({ depth: '8', ice: '2', rating: '20' });
check('8 inches of snow over 2 of ice is past a 20 rating', /<b>Clear the snow<\/b>/.test(L.html) && /old or wet, it is 134 percent/.test(L.html), L.html.slice(0, 400));
check('and the ice sum is shown', /Ice: 2 x 5 = 10 lb/.test(L.how));
L = load({ depth: '', ice: '2' });
check('2 inches of ice alone, no rating, warns as Jayco does', /<b>Clear it soon<\/b>/.test(L.html) && /2 inches of ice</.test(L.html) && !/inches of snow over/.test(L.html));
check('and it is not compared with the makers', !/less snow than/.test(L.html) && !/less snow than/.test(load({ depth: '3', ice: '1' }).html));
L = load({ depth: '2' });
check('2 inches with no ice typed says it counts snow only', /less snow than Jayco and Keystone/.test(L.html) && /counts snow only/.test(L.html));
check('a green answer says it counts snow only', /sp-say ok/.test(load({ depth: '4', rating: '30' }).html) && /counts snow only/.test(load({ depth: '4', rating: '30' }).html));
check('ice counts in the water box too', Math.abs(L.api.compute({ mode: 'water', we: '1', ice: '1' }).load - 10.2) < 1e-9);
['2 ft', '1-2', 'abc', '-1', '30', '1/2'].forEach(x => check('ice typed as ' + x + ' is asked about', /Check the ice/.test(load({ depth: '4', ice: x, rating: '30' }).html)));
check('ice does not rescue a depth it cannot read', /Snow depth has to be a number/.test(load({ depth: 'abc', ice: '1' }).html));
{
  const page = fs.readFileSync(path.join(ROOT, 'tools/snow-load.html'), 'utf8');
  check('the page has the ice box and names both Jayco manuals', /id="ice"/.test(page) && /pop-up camping trailers gives no depth/.test(page));
  check('Keystone\'s figure carries its manual year', /Keystone's 2026 (owner's )?manual/.test(page) && !/Keystone rates the roofs/.test(page));
}

/* NOTHING ENTERED IS NOT AN ERROR. */
L = load({ depth: '', we: '' });
check('with nothing entered it asks for a depth rather than showing a number', /Enter how deep/.test(L.html));
check('and it shows no load', !/lb\/ft/.test(L.html));

/* BAD INPUT IS TREATED AS NO INPUT, not as zero or NaN leaking into a figure. */
{
  const r = load({ depth: 'abc' }).api.compute({ mode: 'depth', depth: 'abc' });
  check('a non-number is treated as no input, not as zero', r.valid === false && r.load === 0,
    JSON.stringify({ valid: r.valid, load: r.load }));
  const z = load({ depth: '0' }).api.compute({ mode: 'depth', depth: '0' });
  check('a zero depth gives no load and no verdict', z.valid === false && z.load === 0);
  const n = load({ depth: '-5' }).api.compute({ mode: 'depth', depth: '-5' });
  check('a negative depth gives no load', n.valid === false && n.load === 0);
}

// Jayco's depth limit: with no rating, 8 inches must never read as a light load.
check('no rating, 8 inches is not called light', !/say ok/.test(load({ depth: '8' }).html) &&
  load({ depth: '8' }).html.indexOf('<b>Clear it soon</b>') !== -1);
/* NO RATING IS NEVER GREEN (Dec 26, 2026): nothing published says what an unrated roof can hold. */
['1', '4', '7', '7.9', '8', '14', '18'].forEach((d) => check('no rating, ' + d + ' inches is never green', !/sp-say ok/.test(load({ depth: d }).html)));
['0.5', '1.9', '2', '3.8', '6'].forEach((w) => check('no rating, ' + w + ' inches of water is never green', !/sp-say ok/.test(load({ mode: 'water', we: w }).html)));
check('no rating, 7 inches says we cannot tell', /can't tell if your roof can hold this/.test(load({ depth: '7' }).html));
/* 8 inches at Keystone's figure is 10 lb/ft2, which is 1.92 inches of water: the two boxes warn at the same load. */
check('water box warns at Jayco\'s load', /Clear it soon/.test(load({ mode: 'water', we: '2' }).html) && !/Clear it soon/.test(load({ mode: 'water', we: '1.9' }).html));
['30/40', '30-40', '3000', '0', 'abc'].forEach((g) => check('a rating typed as ' + g + ' is asked about, not used',
  /Check the roof rating/.test(load({ depth: '12', rating: g }).html) && !/sp-say ok/.test(load({ depth: '12', rating: g }).html)));
['30 lb/ft2', '30 psf', ' 30 '].forEach((g) => check('a rating typed as ' + g + ' is 30', /percent of the 30 lb/.test(load({ depth: '12', rating: g }).html)));
check('a depth range is asked about', /Type one number/.test(load({ depth: '10-20', rating: '30' }).html));
['2 ft 2 in', '2ft', '2 feet', '1 foot', "2'", "2' 2\""].forEach((d) => { const h = load({ depth: d, rating: '30' }).html;
 check('a depth typed as ' + d + ' is asked for in inches', /Type it in inches/.test(h) && !/sp-say ok/.test(h)); });
['2 f', '2 fr', '2 fet', '2 f t', '2 f.t.', '2\u2018', '2\u00b4', '2`', '1 yd', '1 m', '2 cm'].forEach((d) => { ['depth', 'water'].forEach((m) => { const h = load(m === 'depth' ? { depth: d, rating: '30' } : { mode: 'water', we: d, rating: '30' }).html;
 check(m + ' box never goes green for ' + d, !/sp-say ok/.test(h)); }); });
['26', '26 in', '26 in.', '26 inches', '26"', '.5'].forEach((d) => check(d + ' still reads', /percent/.test(load({ depth: d, rating: '30' }).html)));
check('a depth typed with inches still reads', /percent/.test(load({ depth: '26 in', rating: '30' }).html));
check('a typed rating can still read as inside it', /sp-say ok/.test(load({ depth: '4', rating: '30' }).html));
check('no rating names the Jayco depth', load({ depth: '8' }).html.indexOf('Jayco calls 8 inches of snow or more excessive') !== -1);
check('a typed non-number depth is named', load({ depth: 'abc' }).html.indexOf('Snow depth has to be a number') !== -1);
check('an empty depth keeps the prompt', load({ depth: '' }).html.indexOf('Enter how deep') !== -1);

// The heavy end of the range: 25 lb/ft2 per foot, late-winter snow at 40 percent water (USDA). FEMA's 21 is fresh snow only.
(function () {
  const api = load({ depth: '18', rating: '30' }).api;
  const r = api.compute({ mode: 'depth', depth: '18', rating: '30' });
  check('18 inches: Keystone 22.5, old or wet 37.5', Math.abs(r.load - 22.5) < 1e-9 && Math.abs(r.wetLoad - 37.5) < 1e-9);
  check('18 inches old or wet is 125 percent of a 30 rating', r.wetShown === 125);
  const html = load({ depth: '18', rating: '30' }).html;
  check('the wet-snow bar is on the page, past the rating', /class="r bad"><span>Old or wet, heavy/.test(html) && /<b>Clear the snow<\/b>/.test(html));
  const w = api.compute({ mode: 'water', we: '2' });
  check('water mode shows no wet row (the water figure is already exact)', w.wetLoad === null);
  const big = api.compute({ mode: 'depth', depth: '500' });
  check('500 inches is refused as a typo', big.valid === false);
  check('the refusal names the limit', /120 inches or less/.test(load({ depth: '500' }).html));
})();

/* NO RATING: advice, not a label (Dec 25, 2026). Jayco's depth, then Keystone's weight against the wet end. */
check('14 inches with no rating says clear it soon', /Clear it soon/.test(load({ depth: '14' }).html));         // old or wet 29.2
check('18 inches with no rating says clear the snow', /Clear the snow/.test(load({ depth: '18' }).html));       // old or wet 37.5
check('and says the reader\'s own roof may be built for less', /Yours may be built for less/.test(load({ depth: '4' }).html));
check('a typed rating is measured against, not the makers\' figures', !/Boxabl/.test(load({ depth: '18', rating: '40' }).html));

const iceOnly = load({ depth: '', ice: '1', rating: '30' }).html;
check('ice with no snow says nothing about old or wet snow, and never to chop it', !/If the snow is old/.test(iceOnly) && /Never chop or chip/.test(iceOnly));

console.log('\n' + (failed ? failed + ' failure(s)' : 'snow load calculator: all checks passed'));
process.exit(failed ? 1 : 0);
