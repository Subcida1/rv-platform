# SPEC: `tools/shore-power-load.html`

**Written:** 2026-12-02 | **Status:** verified 2026-12-02 (split out of the watts-to-amps page, slice 2)
**Template:** the tool-page variant of `_specs/fuel-cost.md`, same as `_specs/watts-to-amps.md`

---

## 1. What the page is for

One question: **what is left on my hookup.** The reader picks the campsite hookup they are plugged into, ticks the appliances they expect to run at the same time, and the page says whether the loads fit and how much of the service is left, in watts and amps.

This page is the load half of the old one-page watts/amps tool. The converter stayed at `tools/watts-to-amps.html`; this is the half that needs a hookup, a list of loads and a surge rule. The design ruling (`_specs/watts-to-amps.md` section 8, Claude desktop 2026-11-30) split them because fusing a one-division conversion with a twelve-checkbox load check is what made the old page feel, in T's words, "a bit, random".

The engine is `assets/js/powerload.js`; the page is the site's own shell plus that one script, and the arithmetic lives in that file only, so the live page and the test cannot drift.

Slice 2 moved the behavior **unchanged**. Slices 4 to 9 still redesign it (hookup opens empty, the surge claim narrows, the list becomes page data, ranges replace single figures, fifty amp becomes two legs, one "another load" row). This spec describes the page as it stands today and records the target in section 8.

## 2. Title and target query

| | |
|---|---|
| **Target query** | `rv shore power calculator` / `how much power is left on my hookup` / `what can i run on 30 amp rv` |
| **Title (whole string)** | **RV Shore Power Load Calculator: What Your Hookup Can Run** |
| **H1** | What your campsite hookup can run |
| **Meta description** | Choose your RV hookup, tick what runs at the same time, and see how many watts and amps are left on a 15, 20, 30 or 50 amp service. |
| **Decision** | Fresh page, so the title, H1 and description are written here once and match the ruling's own H1 (`What your campsite hookup can run`). |

## 3. Intent, and the page's real footprint

- **Primary intent:** a load check. The reader already knows their hookup, or is standing at the pedestal reading it, and wants to know whether a set of appliances fits.
- **Footprint:** none yet. This is a brand-new URL, created 2026-12-02. The ruling is explicit that this is **not** an SEO play: the generic `watts to amps` term is owned by general converters, and the honest argument for building the load page is that the converter URL earns conversions and the load question is not being asked there at all (`_specs/watts-to-amps.md` section 3: 61 impressions, 0 clicks, zero queries about a hookup).
- **Honest note on demand:** the question-shaped phrase (can I run the air conditioner and the microwave on 30 amp) is real RV language and this is the only page on the site that answers it, but no demand figure is claimed. Nothing on the page claims to be the most accurate or the best.

## 4. Claims list

Every claim carrying a number was read at the source, or carried over from the pre-split engine where slice 1 already reconciled it. The three source links are in the page's own Sources card.

| # | Claim | Source it should carry | Status |
|---|---|---|---|
| C1 | **a 15 amp hookup carries 1,800 W, 20 amp 2,400 W, 30 amp 3,600 W at 120 volts** | Cummins, RV generator power basics; the 20 and 30 amp outlet figures also in Sokol | CONFIRMED |
| C2 | **a 50 amp hookup is two 50 amp legs of 6,000 W each, so 12,000 W and not 6,000** | Mike Sokol, RVelectricity, 30-amp vs 50-amp power | CONFIRMED |
| C3 | **an air conditioner starts at twice its running watts: 13,500 BTU at 1,250 W running and 15,000 BTU at 1,500 W running** | Ask The RV Engineer amp-draw table, both air conditioner rows read 2026-11-30, each carrying "Starting watts 2x!" | CONFIRMED |
| C4 | **the same article warns that motor loads generally start at two to three times their running watts** | the same page, its rules-of-thumb section | CONFIRMED |
| C5 | **the page's arithmetic uses 2x, and says so, rather than the top of that range** | its own render; `AC_START_MULTIPLE` in the engine and the surge paragraph must agree, pinned in `scripts/test-power-load.js` | CONFIRMED |
| C6 | **an absorption refrigerator starts at 2x to 3x its running watts** | Ask The RV Engineer, the refrigerator row's own note | CONFIRMED |
| C7 | **the appliance running figures are published ranges, and the single figure the tool uses is one pick inside that range** | Cummins common power requirements chart and the Ask The RV Engineer tables, both printing ranges; both read 2026-11-30 | READ. Named open item, not a hidden one: slice 7 makes the totals ranges with both ends carried. |
| C8 | **everything printed is an estimate, the label on the appliance wins, and the pedestal breaker is the source of truth** | the page's own disclaimer | CONFIRMED |
| C9 | **with nothing ticked the tool does not answer, it says what to tick** | its own render | CONFIRMED |

Claims that are **not** made, and must not be introduced without a source that returns 200: any power factor figure, any diversity or demand factor allowance, any wire gauge or fuse sizing, any battery runtime, any inverter efficiency number.

## 5. Heading tree

```
H1  What your campsite hookup can run
H2  Your hookup                        (form panel)
H2  What will run at the same time     (form panel)
H2  Why the hookup matters more than the appliance
H2  Starting surge, the hidden number
H2  Where to go next
H3  Sources
```

## 6. The engine's rules

The site's tool-page rules, repeated in the script header so an editor meets them before touching a number:

1. **One fact, one statement, in one place.** The air conditioner start figure lives in `AC_START_MULTIPLE`, in the two appliance rows that use it, and in the surge paragraph. `scripts/test-power-load.js` reads all three and fails the build when they drift.
2. **No default that changes the answer.** The hookup select may not open on a value the reader did not choose, and no option may carry `selected`. Today it opens on 30 amp (carried over from the old page); slice 4 removes it.
3. **A figure the reader supplied is never replaced, and the page says which one it used.** The verdict and the per-appliance rows name the figures they summed.
4. **Where the tool will not answer, it says so and names what is missing**, rather than guessing.

## 7. Sources, and the vintage they carry

- `https://www.cummins.com/en-na/generators/rv-generators/power-basics`: the volts times amps formula, the 30-amp cord at 3,600 W and the 50-amp cord at 12,000 W, and the appliance wattage ranges used in the checklist.
- `https://rvelectricity.com/30-amp-vs-50-amp-power/`: the two-leg explanation of why 50 amp service is 12,000 W, the 20 and 30 amp outlet figures, and the dogbone adapter warning.
- `https://askthervengineer.com/whats-my-rv-appliance-amp-draw/`: the air conditioner, water heater and converter figures, and the starting-watts notes. Read in full 2026-11-30 while reconciling the air conditioner figure (see `_specs/watts-to-amps.md` section 7 for the word-for-word quotes).

The link 200s are evidenced by the CI link check and by the fact that the same links already ship on the converter page, not by a shell fetch here.

## 8. The redesign: the ruling, and the slice order

The ruling is `_specs/watts-to-amps.md` section 8 (Claude desktop, 2026-11-30); it is not repeated here. The slices that belong to this page:

- **Slice 4. The hookup opens empty.** First option `Choose your hookup`, no `selected`, refusals naming what is missing, and the plug hint with a source link.
- **Slice 5. The surge claim narrowed.** Red depends only on the running total; the start row is running plus the single largest extra start and is amber, never red; the "stagger" language and the naive "everything starts at once" sum go; a "not a prediction of a tripped breaker" sentence is added.
- **Slice 6. The list becomes page data**, grouped and ordered by one visible rule, television removed, `waste-*` classes gone, per-appliance output rows dropped.
- **Slice 7. Ranges with both ends named**, the running total a range, red on the low end and amber on the high end, only one row called a plan figure.
- **Slice 8. Fifty amp is two legs**, with amps per leg when the loads split evenly and the 6,000 W one-leg limit.
- **Slice 9. One "another load" row.** Blank ignored, invalid refused by name.
- **Slice 10. The reviewed line** comes from the verify record or is deleted.
- **Slice 11 (optional). Remember the hookup**, never the ticks.

Slice 2 (this split) delivered the page with the behavior of the pre-split engine unchanged, so slices 4 to 9 have a green, independently shippable base to build on.

## 9. Open items

- **The hookup default that changes the answer.** The select opens on 30 amp via `selected` (inherited from the old page). Slice 4.
- **The appliance list is arbitrary.** Twelve rows in engine code, no grouping, no visible order, no way to add an off-list load, three rows at 1,200 W beside two at 1,500 W. Slice 6.
- **The naive start sum.** Every ticked appliance's start is added together as if every compressor started in the same instant, and the page then tells the reader to stagger starts to cover a number it invented. Slice 5.
- **Borrowed class names.** `waste-grid` and `waste-box` are another tool's names. Slice 6.
- **The reviewed line** says Nov 28, 2026, a claim that expires. Slice 10.
- **Decisions for T, not for a worker:** accepting that the converter stays a thin page; whether the television row comes back (its source range is 43 to 600 W, fourteen times wide); and whether an 80 percent continuous load note is built, which needs a source that returns 200 first.

## 10. Verification, 2026-12-02

- `node scripts/test-power-load.js`: see the commit note for the literal pass count. It carries the budget behavior cases moved from `scripts/test-watts-amps.js` (the same pinned sums: 3,850 W over-budget, the 50 amp fit, the 4,000 W surge warn case) plus the air conditioner consistency checks against `assets/js/powerload.js` and this page.
- `node scripts/test-watts-amps.js`: rewritten for the converter alone, and now fails if `SERVICES`, `APPLIANCES`, `AC_START_MULTIPLE`, `id="e-appliances"` or `id="e-service"` reappear on the converter.
- `bash scripts/build-all.sh`: the hub card parses as the sixteenth card, the sitemap picks up the new URL, and the counts regenerate from disk.
- `bash scripts/ci.sh`: see the commit note for the literal last line.
