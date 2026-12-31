#!/usr/bin/env node
/* A runnable check for the RV toilet water valve finder.

   WHY: the tool exists to hand somebody a part number, so a wrong number is the one
   failure that matters. Two things are therefore asserted rather than assumed:
   1. the number the page can print is the number a maker's document supports, and
   2. the number we could NOT confirm is not printed at all.
   The tool's own data record is _data/toilet-valves.json, so this file holds the JS
   and the JSON to the same facts, which is the only thing stopping the two drifting.

   Run: node scripts/test-toilet-valve.js
*/
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/toiletvalve.js'), 'utf8');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, '_data/toilet-valves.json'), 'utf8'));
const PAGE = path.join(ROOT, 'tools/rv-toilet-valve.html');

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

const jsonById = {};
DATA.families.forEach((f) => { jsonById[f.id] = f; });

// 1. every family the JS can show exists in the record, with the same part number.
Object.keys(T.FAMILIES).forEach((id) => {
  const js = T.FAMILIES[id];
  const j = jsonById[id];
  check('the record has a family ' + id, !!j);
  if (!j) return;
  if (j.source_status === 'owed') {
    /* The number is recorded but deliberately not printed, so the JS must NOT carry it. */
    check('  and the JS withholds the unconfirmed number for ' + id, js.part === null,
          String(js.part));
  } else {
    check('  and the two agree on the part number for ' + id,
          String(js.part || '') === String(j.part || ''),
          'js ' + js.part + ' vs json ' + j.part);
  }
  check('  and the two agree on the maker for ' + id, js.maker === j.maker);
  check('  and the family names its source document for ' + id, !!js.sourceUrl && !!js.sourceTitle);
});

// 2. every family in the record can actually be reached by answering the questions.
const ROUTES = {
  'dometic-300-400-gravity': { flush: 'foot', brand: 'dometic', dometic_valve: 'base' },
  'dometic-traveler-vacuflush': { flush: 'foot', brand: 'dometic', dometic_valve: 'pedal' },
  'thetford-aqua-magic-v-vi': { flush: 'hand', brand: 'thetford' },
  'thetford-residence-style-ii': { flush: 'foot', brand: 'thetford', thetford_bowl: 'ceramic' },
  'thetford-style-plus-lite': { flush: 'foot', brand: 'thetford', thetford_bowl: 'ceramic' },
  'thetford-bravura': { flush: 'foot', brand: 'thetford', thetford_bowl: 'plastic' }
};
DATA.families.forEach((f) => {
  const route = ROUTES[f.id];
  check('the record\'s family ' + f.id + ' has a route through the questions', !!route);
  if (!route) return;
  const out = T.identify(route);
  check('  and that route lands on it', out.result === 'family' ? out.family === f.id : out.result === 'several' && out.families.indexOf(f.id) !== -1,
        JSON.stringify(out));
});

// 3. every number has a maker document behind it.
check('no family has an unconfirmed number', DATA.families.every((f) => f.source_status === 'confirmed'));

// 4. the forks that are not a part number, and the very first question.
check('no answer asks the first question', T.identify({}).ask === 'flush');
check('a foot pedal asks the maker next', T.identify({ flush: 'foot' }).ask === 'brand');
check('an electric switch is out of scope, not a guess',
      T.identify({ flush: 'electric' }).result === 'electric');
check('an unknown maker does not guess a part number',
      T.identify({ flush: 'foot', brand: 'unsure' }).result === 'brand-unknown');
/* A pedal Thetford is never handed one number: the Style Plus, Style Lite and Bravura used to be sent
   to the Style II, Residence or VI kit (found Dec 26, 2026). */
[['plastic', ['31705', '42049', '31113']], ['ceramic', ['42049', '34100']]].forEach((x) => {
  const o = T.identify({ flush: 'foot', brand: 'thetford', thetford_bowl: x[0] });
  const h = T.render(o);
  check('a ' + x[0] + ' Thetford foot pedal shows every kit it could be', o.result === 'several' && o.families.length === x[1].length && x[1].every((n) => h.indexOf('<b>' + n + '</b>') !== -1));
  check('  and never says it must be one of them', !/It is one of these/.test(h) && /none of these is your kit/.test(h));
  check('  and says the data tag decides', /data tag decides/.test(h) && !/undefined|null/.test(h));
});
check('a ball gate is not called proof of a Dometic', /a ball can be either maker/.test(T.render({ result: 'brand-unknown' })));
check('a hand lever Thetford is the Aqua-Magic V kit',
      (function () { const o = T.identify({ flush: 'hand', brand: 'thetford' });
        return T.FAMILIES[o.family].part === '31705'; })());
check('a Dometic foot pedal asks where the valve is',
      T.identify({ flush: 'foot', brand: 'dometic' }).ask === 'dometic_valve');
/* The two Dometic kits do not swap. A Traveler has no pump, so "no pump" used to send it to the 300
   series kit (found Dec 25, 2026). */
[['base', '385311641'], ['pedal', '385314349']].forEach((x) => {
  const o = T.identify({ flush: 'foot', brand: 'dometic', dometic_valve: x[0] });
  check('a Dometic valve at the ' + x[0] + ' is ' + x[1], o.result === 'family' && T.FAMILIES[o.family].part === x[1]);
});
(function () {
  const o = T.identify({ flush: 'foot', brand: 'dometic', dometic_valve: 'unsure' });
  const h = T.render(o);
  check('a Dometic owner who cannot tell sees both kits', /385311641/.test(h) && /385314349/.test(h) && !/Thetford/.test(h));
})();

// 5. the rendered answer actually carries the number and the source link.
(function () {
  const html = T.render({ result: 'family', family: 'dometic-300-400-gravity' });
  check('the rendered answer names the part number', html.indexOf('385311641') !== -1);
  check('the rendered answer links the source document',
        html.indexOf('dometic-310-rv-toilet_62809.pdf') !== -1);
  const q = T.render({ ask: 'flush' });
  check('a question renders its buttons', q.indexOf('data-tv="flush"') !== -1
        && q.indexOf('data-tv-value="foot"') !== -1);
})();

// 6. the page wires the script and the element it draws into.
check('the tool page exists', fs.existsSync(PAGE));
if (fs.existsSync(PAGE)) {
  const html = fs.readFileSync(PAGE, 'utf8');
  check('the page loads toiletvalve.js', /assets\/js\/toiletvalve\.js/.test(html));
  check('the page carries the result element', /id="tv-result"/.test(html));
  check('the page states the first question in its own HTML, for a reader without script',
        /data-tv="flush"/.test(html));
  check('the page cites the Dometic 310 manual',
        /dometic-310-rv-toilet_62809\.pdf/.test(html));
  check('the page cites the Thetford water module sheet',
        /water-module-31705\.pdf/.test(html));

  /* EVERY CITED URL IS ONE THE RECORD LISTS. A hand-written source line can otherwise name a
     document that nothing in _data/toilet-valves.json stands behind, which is how the page first
     came to cite the Aqua-Magic VI installation manual for a rough-in figure that manual does not
     print. The slice stops at the end of the sources list, so a link in the body copy or a script
     tag is not read as a source. */
  const srcsStart = html.indexOf('<div class="card srcs">');
  const srcsEnd = html.indexOf('</ul>', srcsStart);
  const cited = (html.slice(srcsStart, srcsEnd).match(/https?:\/\/[^"'\s)]+/g) || []);
  const known = new Set(Object.keys(DATA.sources).map((k) => DATA.sources[k].url));
  const unknown = cited.filter((u) => !known.has(u));
  check('every source URL on the page is one the record lists', unknown.length === 0,
        unknown.join(', '));
}

// My RV equipment answers that never map to a pedal/hand-lever kit.
const allKitParts = Object.values(T.FAMILIES).map((f) => String(f.part));
['composting', 'cassette', 'notoilet'].forEach((fl) => {
  const out = T.identify({ flush: fl });
  const h = T.render(out);
  check(fl + ' from My RV lands on the non-valve answer, not a kit',
        out.result === 'no-flush-valve' && allKitParts.every((p) => h.indexOf(p) === -1) && /data-tv="reset"/.test(h));
});
check('macerator prefill via electric flush lands on the honest electric result',
      T.identify({ flush: 'electric' }).result === 'electric' && T.render(T.identify({ flush: 'electric' })).indexOf('385311641') === -1);

console.log(failed ? '\n' + failed + ' failure(s)' : '\nToilet valve finder: all checks passed');
process.exit(failed ? 1 : 0);
