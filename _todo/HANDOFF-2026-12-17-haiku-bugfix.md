# OriginRV bug fixes: work order for Haiku 5.5 (Max)

Written 2026-12-17 by Claude Sonnet 5.5 on Ares, diagnosed against `origin/main` at `712268fc4`.
You are the executor. The diagnosis and the fixes are already decided. Do the tasks in order.

## Rules

1. Work in your own worktree and branch. Never touch `~/Documents/rv-platform` itself (it has someone else's uncommitted drafts).
2. **Never push to `main`. Push to main = live site.** You finish by pushing your branch and opening a PR.
3. Do only the tasks below. No side fixes, no rewording nearby text, no extra cleanup.
4. Line numbers are from `712268fc4`. Find the text by searching for the quoted "Find" string. If a Find string is not there exactly once, skip that task and write it in the PR as SKIPPED with the reason. Do not improvise.
5. Never run `verify-content.py --verify`. Verifying a page needs a model stronger than the drafter. That is not you.
6. No em dashes or en dashes in anything you write. The gate rejects them.
7. One commit per task, files added by explicit path. Never `git add -A`, never `commit -a`.
8. If a check fails and the cause is not obviously your edit, stop and report the output. Never edit a test or a check to get green.

## Setup

```bash
cd ~/Documents/rv-platform && git fetch origin
```
```bash
git worktree add ~/Documents/rv-platform-haiku-fixes -b fix/review-batch-1 origin/main
```
```bash
cd ~/Documents/rv-platform-haiku-fixes && export PATH="$HOME/.local/originrv-toolchain/node-v26.15.0-linux-x64/bin:$PATH"
```

`node` is not on the default PATH on Ares. Re-run that export in every new shell.

## Do NOT "fix" these. Already checked, they are false

The source review read many pages through a paraphrasing tool. These were measured on main and are not bugs:

- **Broken jump links / anchor ids** (about 20 findings across guides). All 50,517 internal `#fragment` links resolve. Change nothing.
- "EDPM" misspelling on the exterior manuals page. The word is not in the repo.
- "/tools/food-storage is a duplicate page." It already 301s to `/guides/food-storage`.
- "The directory has no town or ZIP search box." It does (`#dm-q`).
- "The Tools menu is missing Shore Power Load." It is linked.

---

# Part A: ready to execute, no judgment needed

### A1. Businesses are missing from their own town's page (P1, the big one)

**Bug.** 298 businesses are missing from the page for the town they are based in, across 196 town pages. Example: Sutton RV Service is in Eugene and is not on `/directory/oregon/eugene`.

**Cause.** `towns_of()` in `scripts/build-town-pages.py` groups listings only by `areas` (towns they say they serve) and never reads `base` (town they are in).

**Trap.** The obvious fix pushes 150 towns over `MIN_LISTINGS` and publishes 150 new thin pages to Google. The fix below keys page creation on the `areas` count, so the page count must stay exactly 952.

**Fix.** Four replacements in `scripts/build-town-pages.py`.

1. Find:
```python
            got[key]["rows"].append(row)
    return got


def rep(
```
Replace with:
```python
            got[key]["rows"].append(row)
    # "n" is the count from `areas` alone. It decides whether a town gets a page, so adding
    # based-here businesses below fills existing pages and never publishes new ones.
    for t in got.values():
        t["n"] = len(t["rows"])
    for row in state["listings"]:
        key = canonical(row.get("base") or "")
        if key in got and not any(r is row for r in got[key]["rows"]):
            got[key]["rows"].append(row)
    return got


def rep(
```

2. Find `            if len(t["rows"]) < MIN_LISTINGS:`
Replace with `            if t["n"] < MIN_LISTINGS:`

3. Find `                         and len(towns[k]["rows"]) >= MIN_LISTINGS][:NEIGHBOURS]`
Replace with `                         and towns[k]["n"] >= MIN_LISTINGS][:NEIGHBOURS]`

4. Find `"%d RV repair businesses list %s among the towns they cover."`
Replace with `"%d RV repair businesses are based in %s or list it among the towns they cover."`

Then run `python3 scripts/build-town-pages.py`, then `python3 scripts/stamp_assets.py` (without the restamp, `verify.py` fails on "asset stamps").

This exact fix was prototyped on 712268fc4: 952 pages, and `python3 scripts/verify.py` printed ALL CHECKS PASSED.

**Done when:**
- it prints `town pages planned: 952`
- `find directory -mindepth 2 -name '*.html' | wc -l` prints `952`
- `grep -c 'Sutton RV Service' directory/oregon/eugene.html` is above 0
- `grep -c 'Century Auto' directory/texas/amarillo.html` is above 0

Commit the script plus every generated file the builder changed (check `git status`; expect hundreds of files under `directory/`, plus possibly `_data/towns.json` and `assets/js/towns.js`).

### A2. Dolly sentence says the opposite of the truth

File `guides/rv-level-towing-setup.html` (~149).
Find: `A vehicle that needs a dolly and cannot take a flat tow belongs on a flatbed trailer`
Replace: `A vehicle that can be neither flat towed nor dolly towed, such as many AWD and 4WD models, belongs on a flatbed trailer`
Done when: old string gone, new string present once.

### A3. "Nothing is charging" sends readers to the solar guide

File `guides/rv-outlets-not-working.html` (~195).
Find: `If nothing is charging at all, that is <a href="guides/rv-solar-not-charging">solar not charging</a>.`
Replace: `If the battery is not charging from anything, see <a href="guides/rv-battery-not-charging">battery not charging</a>. If only solar is failing, see <a href="guides/rv-solar-not-charging">solar not charging</a>.`

### A4. Tire guide link promises loading help, opens winter storage

File `guides/rv-tire-replacement.html` (~106).
Find: `<a href="guides/tires-winter">correctly loaded and inflated RV</a>`
Replace: `<a href="tools/weight-calculator">correctly loaded and inflated RV</a>`

### A5. Alde is listed as a Truma product (it is a separate company)

Source of truth is `_data/manuals.json`. The HTML and `assets/js/manuals/*.js` are generated. Do not hand-edit them.
Find in `_data/manuals.json`: `Combi, VarioHeat, Trumatic S and Ultraheat heaters and Alde systems`
Replace: `Combi, VarioHeat, Trumatic S and Ultraheat heaters`
Then run `python3 scripts/build-manuals-pages.py`.
Done when: `grep -rl 'and Alde systems' _data manuals assets` prints nothing.

### A6. Homepage says 61 guides in two places and 63 in two others

There are 63. File `index.html`.
- ~69: find `61 checklists that say what to test` replace with `63 checklists that say what to test`
- ~94: find `slides, leaks and 54 more.` replace with `slides, leaks and 56 more.` (7 are named, 7 + 56 = 63)

### A7. Homepage promises repair costs the parts page does not have

File `index.html` (~477).
Find: `with what each one does and what it costs when it fails.`
Replace: `with what each one does.`

### A8. Guides hub is missing one guide

`/guides/rv-solar-basics` (Adding Solar) exists and is on the homepage, but `guides/index.html` has 62 guides, not 63.
In `guides/index.html`, under `<h2 class="guide-group" id="electrical-and-charging">`, copy the structure of the existing `rv-battery-disconnect` card for `guides/rv-solar-basics`. Take the title and description from that guide's own `<h1>` and meta description, and its icon id from how `index.html` shows the same guide. Add it to the page's JSON-LD `ItemList` too and renumber `position` values so they stay sequential. Update any count on the page that says 62.
`guides/index.html` is a **verified** page, so this will make `verify-content.py --strict` report it as drifting. That is expected. List it in the PR under "Needs stronger-model verify".
If the icon does not exist in the sprite or a check fails on card structure, skip and report.

---

# Part B: safety text, wording already written

Apply verbatim, each as its own commit. These add warnings that are missing from the live site. They need a stronger-model review before merge, which is what the PR is for.

### B1. Roof snow load: tells people to clear snow from under a bowing roof

File `guides/roof-snow-load.html` (~70).
Find: `If the roof is visibly bowing, or a cover that was loose is now tight, the load is too high: remove it.`
Replace: `<b>If the roof or ceiling is visibly bowing, panels are cracking, or doors start to stick, get everyone out first and stay out from under it.</b> If there are no signs like that but a cover that was loose is now tight, the load is too high: remove it from the ground.`

### B2. Outlets: "off" leaves out the inverter and generator

File `guides/rv-outlets-not-working.html`. Two places in body text (search `pedestal`; ignore JSON-LD unless it contains the same sentence, then change both the same way).
- Find: `off means the shore cord unplugged at the pedestal rather than the breaker switched off`
  Replace: `off means the shore cord unplugged at the pedestal, the generator off with auto-start disabled, and the inverter switched off. A breaker switched off is not enough`
- Find: `If water got in, unplug the shore cord at the pedestal first.`
  Replace: `If water got in, first unplug the shore cord at the pedestal, turn off the generator and switch off the inverter.`
Read the resulting sentences. "with the voltage confirmed absent at the terminals before you touch them" must still be present.

### B3. AC guide: opens a 120 volt ceiling unit with no power-off step

File `guides/rv-air-conditioner-not-cooling.html` (~98). **Verified page**, list under "Needs stronger-model verify".
Find: `<b>Drop the ceiling grille and check the divider.</b>`
Replace: `<b>Drop the ceiling grille and check the divider.</b> First turn off the AC breaker, unplug shore power, stop the generator and switch off the inverter. Do not touch the control box or capacitors.`

### B4. Sewer smell guide never mentions that propane smells the same

File `guides/rv-sewer-smell.html`. Insert as a new paragraph directly above `<h2 id="at-the-toilet-with-the-flush-ball-open">` (~67):
```html
<p><b>Propane has a rotten-egg smell too.</b> If the smell is strongest near the stove, furnace, water heater or fridge, or the propane alarm is sounding, treat it as a leak: get everyone out, do not switch anything on or off, shut the tank valve only if you can do it safely from outside, and call 911 from a distance. See <a href="guides/rv-propane-detector-beeping">propane detector beeping</a>.</p>
```
First confirm `guides/rv-propane-detector-beeping.html` exists. If the page already has this warning, skip.

### B5. Winterizing: step 1 never says turn the pump off

File `guides/winterize-plumbing.html` (~77).
Find: `<li><b>Empty the fresh water tank.</b>`
Insert directly above it, as a new list item:
```html
<li><b>Turn off the water pump, disconnect city water, and turn the water heater off on gas and electric.</b> A pump left on runs dry against open drains, and city pressure keeps refilling the lines.</li>
```
If there is JSON-LD with a `HowTo` step list on this page, add the same step there.

---

# Part C: not for you

Each needs someone to open the maker's manual or the statute first. Do not edit. Copy this list into the PR body under "Left for a stronger model".

1. `tools/rv-anode-rod.html:104` rotten-egg fix says switch aluminum to magnesium. Likely backwards. Highest priority of these.
2. `tools/state-trailer-brake-laws.html` Pennsylvania says no weight threshold. Read 75 Pa.C.S. 4502 and 67 Pa. Code 175.
3. `guides/rv-level-towing-setup.html:118` nose-high trailer, page says raise the hitch mount. Contradicts physics and the page itself. Read the Blue Ox manual.
4. `guides/rv-lithium-battery-not-charging.html` BMS test reads the battery while the charger is still connected, so it cannot show the fault.
5. `guides/rv-entry-door-wont-latch.html` says move the striker outward in one place and inward in another.
6. `guides/rv-tire-replacement.html` and `guides/tires-winter.html` give opposite Michelin storage pressure advice.
7. `guides/rv-solar-basics.html` quotes Victron as "under no circumstances", then uses Victron's math for mixing panels.

The rest of the 761-item review (mostly low and medium wording) is a later batch. Do not start it.

---

# Finish

1. Run the full gate and save the output:
```bash
bash scripts/ci.sh 2>&1 | tee /tmp/haiku-ci.txt
```
Expected failures: only `verify-content --strict` reporting drift on verified pages you edited (A8, B3, and any other it names). Any other failure: fix it only if your edit clearly caused it, otherwise report it.

2. If a check says a generated file is stale (search index, cache buster, sitemap), run the builder it names and commit the result.

3. Push and open the PR:
```bash
git push -u origin fix/review-batch-1
```
PR title: `Review batch 1: town page bug, 7 content bugs, 5 safety warnings`
PR body must contain: each task id with DONE or SKIPPED plus reason, the tail of the ci.sh output, "Needs stronger-model verify" with the page list, "Left for a stronger model" with Part C.

4. Post one record to the shared board (see the `desktop-ssh` skill): PR link, what is done, what was skipped. Then stop. Do not merge.
