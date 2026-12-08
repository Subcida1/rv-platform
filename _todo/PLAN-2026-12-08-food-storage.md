# Food Storage Trip Packer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the vendored food storage bundle with a native tool that turns a food list into a "put this here" plan.

**Architecture:** Three plain scripts: data, pure engine (runs in Node), screen. The engine places food and reports fill, conflicts and eat-first order; the screen only renders it and saves to the browser.

**Tech Stack:** Vanilla JS, the site's `style.css` tokens, Node test script.

**Spec:** `_specs/food-storage-redesign.md`

Work in `/home/user/Documents/OriginRV/rv-platform-food` on branch `feat/food-storage-trip-packer`.
Commit locally per task. Do not push or merge until T says so.

## Global Constraints

- Never say food is "safe". A clean plan reads "No conflicts found".
- No storage time without a source. No source, no number.
- Fill is words only: `Room left`, `Filling up`, `Too full`. Labeled a rough estimate.
- Site copy rules: no em or en dash, no middot, no U+2212, "RV" never "rig", US spelling (comments too).
- Colors only through existing tokens; day and night both work. Tap and keyboard, no drag only.
- Saved data stays in the browser. The tool works with storage blocked.
- Never put the plan or the spec under `docs/` (that folder would be published).

## Review Focus

1. Saved data that is corrupt, from an older shape, or names a removed food: starts clean or drops that food, never a blank tool (Task 3).
2. `localStorage` throws (private window): everything works for the visit (Task 3).
3. No freezer, no cooler, one pantry spot: unplaceable food is listed with a reason, never silently dropped (Task 2).
4. Onions and potatoes with one pantry spot: a problem is reported, not hidden (Task 2).
5. Trip longer than the food keeps: it goes to the freezer if possible, otherwise it is flagged (Task 2).

## Sources (checked 2026-12-08)

| Key | Source | Supports |
|---|---|---|
| `chart` | https://www.vdh.virginia.gov/content/uploads/sites/6/2023/07/Cold_Food_Storage_Chart.pdf | Meat, eggs, leftovers times |
| `umn` | https://extension.umn.edu/preserving-and-preparing/storage-times-food-refrigerator-and-freezer | Mayonnaise 2 months |
| `dometic` | https://forestriverinc.com/files/component-manuals/Appliance/Dometic%20-%20Refrigerator%20(Absorption)%20Model%20RM3762,%20RM3962%20Operating%20Instructions.pdf (p. 9) | Free air circulation; do not overpack; cool the fridge first; no hot food; cover vegetables and strong odors; coldest under the fins and at the bottom, warmest upper door shelves; precool meat before freezing |
| `meat` | https://extension.illinois.edu/food-safety/refrigerator-storage | Raw meat, poultry, seafood on the bottom shelf |
| `produce` | https://extension.unl.edu/statewide/buffalo/Proper%20Produce%20Storage%2C%20November%2019%2C%202011.pdf | Ethylene makers and sensitive produce |

foodsafety.gov and fsis.usda.gov refuse automated fetches; do not retry them.

Fridge days `[min, max]`: raw chicken `[1,2]`, ground beef `[1,2]`, pork chops `[3,5]`, fish `[1,2]` (lean fish row is blank in `chart`; use `umn` 1-2), bacon `[7,7]`, deli meat `[3,5]`, leftovers `[3,4]`, eggs `[21,35]`, mayonnaise `[60,60]` (`umn`). Milk, cheese, butter, yogurt, cream cheese: no figure.

## File Structure

| File | Role |
|---|---|
| `assets/js/foodstorage-data.js` | `FS_DATA`: foods, sources, size presets |
| `assets/js/foodstorage-engine.js` | `FS_ENGINE.plan()`, pure |
| `assets/js/foodstorage.js` | screen and saving |
| `scripts/test-food-storage.js` | replaced: tests data and engine |
| `tools/food-storage.html` | new tool markup, existing reference text kept |
| `_todo/food-storage-preview.html` | clickable version for T before wiring |

---

### Task 1: Food data

**Files:** Create `assets/js/foodstorage-data.js`; replace `scripts/test-food-storage.js`.

**Interfaces — Produces:** `window.FS_DATA` and `module.exports` (same object):

```js
{ SOURCES: { key: {name, url} },
  SIZES: { small: 4, medium: 7, large: 10 },   // cubic feet
  FOODS: [ { id, name, group: 'meat'|'dairy'|'produce'|'dry',
             spots: ['bottom','freezer','cooler'],  // preference order; kinds: freezer top middle bottom door cooler pantry
             units: 2,                               // space at quantity 1
             rawMeat, readyToEat, gasMaker, gasSensitive,  // booleans
             freezable, days: [1,2] | null, source: 'chart' | null,
             note: 'In a tray, so nothing drips.' } ] }
```

Port the 38 foods and their `id`s from Sim's `src/data/storageData.ts` (repo `Sim-Mp4/RV-Food-Storage-Interactive-Chart` at `7d3ea07`, read with `gh api`). `idealZones` then `acceptableZones` become `spots`; `dark-box`, `mesh-bag`, `open-drawer`, `cabinet` all become `pantry`, and their dark or airflow need moves into `note`. Do not port `baseShelfDays*` or `freezerShelfDays`. `units` is our estimate, 1 to 4.

- [ ] Fetch the `meat` and `produce` pages (PDF: `pdftotext -layout`). Set `gasMaker`/`gasSensitive` only for foods the page names. Keep the onion and potato rule only if a fetched page states it; otherwise find an extension page that does, or drop it and tell T. Record each URL used in `SOURCES`.
- [ ] Write the failing tests:

```js
const D = require('../assets/js/foodstorage-data.js');
const by = id => D.FOODS.find(f => f.id === id);
check('38 foods, unique ids', D.FOODS.length === 38 && new Set(D.FOODS.map(f => f.id)).size === 38);
check('every day figure has a source', D.FOODS.every(f => !f.days || D.SOURCES[f.source]));
check('chicken', by('raw-chicken').days.join() === '1,2' && by('raw-chicken').spots[0] === 'bottom');
check('eggs', by('eggs').days.join() === '21,35' && !by('eggs').freezable);
check('no dairy figures', ['milk','cheese','butter','yogurt','cream-cheese'].every(i => by(i).days === null));
check('cold food never in pantry', D.FOODS.filter(f => f.rawMeat || f.group === 'dairy').every(f => !f.spots.includes('pantry')));
check('no banned characters or words', !/[–—·−]|\brigs?\b|\bsafe\b/i.test(JSON.stringify(D.FOODS)));
```

(Keep the existing `check()` helper and exit code from the old script.)

- [ ] `node scripts/test-food-storage.js` fails (module missing). Write the data. It passes.
- [ ] Commit `Food storage: sourced food data`.

### Task 2: Placing engine

**Files:** Create `assets/js/foodstorage-engine.js`; extend `scripts/test-food-storage.js`.

**Interfaces — Consumes:** `FS_DATA`. **Produces:** `FS_ENGINE.plan(setup, list)` (also `module.exports`):

```js
setup = { cuft: 7, freezer: true, cooler: false, pantry: 2, days: 7 }   // pantry 1..4, days 1..60
list  = [ { id: 'eggs', qty: 1 } ]                                       // qty 1 a little, 2 some, 3 a lot
result = {
  spots:    [ { id: 'bottom' | ... | 'pantry-1', label, items: [ {id, qty, note} ] } ],  // only spots that exist
  unplaced: [ { id, reason } ],
  problems: [ { ids: [], text } ],
  fill:     { fridge, freezer, cooler, pantry },   // 'room' | 'filling' | 'full' | null when absent
  eatFirst: [ { id, days: [min,max] } ],           // fridge or cooler items with figures, shortest max first
  tips:     [ string ]                             // from the dometic source, only when relevant
}
```

Rules, in order:
1. Place raw meat first, then the rest in `FS_DATA.FOODS` order, so input order never matters.
2. A food with `days[1] < setup.days` that is `freezable` goes to the freezer first, note `Freeze it; thaw in the fridge.` If it cannot, it is placed normally and gets a problem `Will not last the whole trip.`
3. Raw meat goes only to `bottom`, `freezer`, or `cooler`; never a cooler holding ready-to-eat food, nor ready-to-eat food into a cooler holding raw meat. Ready-to-eat food never goes on `bottom` when raw meat is there.
4. Pantry: pick the first pantry spot with room and no conflict (onions with potatoes; a gas maker with a gas sensitive food). If every spot with room conflicts, place it in the one with fewest and add a problem naming both.
5. Capacity in units: `top`, `middle`, `bottom` each `round(cuft * 0.8)`; `door` `round(cuft * 0.6)`; `freezer` `round(cuft * 1)`; `cooler` 12; each pantry spot 8. A food takes `units * qty`. No spot with room: `unplaced` with reason `No room` or `Needs a freezer or cooler`.
6. Fill per area is used over capacity: up to 0.6 `room`, up to 0.85 `filling`, above `full`. Fridge is the three shelves plus door.

- [ ] Write the failing tests:

```js
const E = require('../assets/js/foodstorage-engine.js');
const base = { cuft: 7, freezer: true, cooler: false, pantry: 2, days: 2 };
const L = (...ids) => ids.map(id => ({ id, qty: 1 }));
const where = (r, id) => (r.spots.find(s => s.items.some(i => i.id === id)) || {}).id;
check('raw meat lowest', where(E.plan(base, L('raw-chicken','milk')), 'raw-chicken') === 'bottom');
check('ready food off the meat shelf', where(E.plan(base, L('raw-chicken','leftovers')), 'leftovers') !== 'bottom');
check('long trip freezes chicken', where(E.plan({...base, days: 10}, L('raw-chicken')), 'raw-chicken') === 'freezer');
check('long trip, no freezer, flagged', E.plan({...base, days: 10, freezer: false}, L('raw-chicken')).problems.some(p => p.ids.includes('raw-chicken')));
check('onions apart from potatoes', where(E.plan(base, L('onions','potatoes')), 'onions') !== where(E.plan(base, L('onions','potatoes')), 'potatoes'));
check('one pantry spot reports it', E.plan({...base, pantry: 1}, L('onions','potatoes')).problems.some(p => p.ids.includes('onions') && p.ids.includes('potatoes')));
const big = E.plan({ cuft: 4, freezer: false, cooler: false, pantry: 1, days: 3 }, D.FOODS.map(f => ({ id: f.id, qty: 3 })));
check('nothing vanishes', big.unplaced.length + big.spots.reduce((n, s) => n + s.items.length, 0) === 38);
check('overfull says so', big.fill.fridge === 'full' && big.fill.freezer === null);
check('order independent', JSON.stringify(E.plan(base, L('milk','raw-beef'))) === JSON.stringify(E.plan(base, L('raw-beef','milk'))));
check('unknown id ignored', E.plan(base, L('nope')).unplaced.length === 0);
check('empty list', E.plan(base, []).problems.length === 0);
```

- [ ] Run: fails. Write the engine. Run: passes.
- [ ] Commit `Food storage: placing engine`.

### Task 3: Screen, as a clickable preview (stop for T)

**Files:** Create `assets/js/foodstorage.js`, `_todo/food-storage-preview.html`.

**Interfaces — Consumes:** `FS_DATA`, `FS_ENGINE.plan`. **Produces:** `FS_APP.load(raw: string|null) -> {setup, list, packed: []}` (exported for Node); mounts on `#fs-app`. Storage key `originrv.foodstorage.v1`. Default setup `{cuft: 7, freezer: true, cooler: false, pantry: 2, days: 7}`.

Layout follows the design's "What the visitor sees", using `.wc-layout`, `.panel`, `.field`, `.chip` / `.chip.on`. Setup collapses to one summary line once saved. Each chosen food has a three-step quantity control and a remove button; tapping shows where, why, keep away from. Plan order: problems, fill, spots, tips, eat first. Each placed item has a "packed" checkbox. "Start over" clears ticks and asks before clearing food. Under the plan: `Estimates, not food safety advice. Check your fridge with a thermometer; it should be 40°F or below. If in doubt, throw it out.` Plan region is `aria-live="polite"`. Search with no match reads `Not in the list yet.`

- [ ] Add failing tests, then `load`:

```js
const A = require('../assets/js/foodstorage.js');
check('corrupt save starts clean', A.load('{oops').list.length === 0);
check('old shape starts clean', A.load('[1,2]').setup.cuft === 7);
check('removed food dropped', A.load(JSON.stringify({ list: [{id:'gone',qty:1},{id:'eggs',qty:2}] })).list.map(i => i.id).join() === 'eggs');
```

Every `localStorage` call sits in `try/catch`.
- [ ] Build the screen. Serve with `python3 scripts/serve-static.py <free port>`; in the browser check phone (375) and desktop, day and night, no sideways scroll, keyboard only, storage blocked, no console errors.
- [ ] Commit `Food storage: trip packer screen`.
- [ ] **Stop. Give T the preview and wait.** Apply changes and repeat until T says to wire it in.

### Task 4: Put it on the page and remove the bundle

**Files:** Modify `tools/food-storage.html`, `assets/js/site.js` (the three `#food-storage-app` mode mirrors), `scripts/check-page-scripts.js` (drop the food-storage exemption), `assets/css/style.css` (drop the `#food-storage-app>div>header` rule), `scripts/ci.sh` (step comment), `_specs/food-storage.md` (rewrite for the native tool). Delete `assets/food-storage/`, `_todo/food-storage-preview.html`.

- [ ] Add failing tests: page has one `id="fs-app"`, loads the three scripts in data, engine, app order, has no `assets/food-storage` reference; `assets/food-storage` does not exist.
- [ ] Swap the markup. In the static text keep the zone table and FAQ, add the sources above to the Sources block, and correct any line that disagrees with the new rules.
- [ ] `node scripts/build-shell.mjs`, `python3 scripts/stamp_assets.py`, `python3 scripts/build-sitemap.py --write`, tests pass.
- [ ] `bash scripts/ci.sh > <scratch>/ci.log 2>&1; echo $?` ends `every check passed`. A visible-copy change drifts content verification: it needs a pass by a reviewer who did not write it (`scripts/verify-content.py`); ask T before dispatching one.
- [ ] Commit `Food storage: native trip packer replaces the bundle`. Report; T decides on push and tells Sim first.
