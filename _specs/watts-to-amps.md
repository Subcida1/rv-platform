# SPEC: `tools/watts-to-amps.html`

**Written:** 2026-11-30 | **Rebuilt:** slices 1 and 2 of 11 landed (slice 1 2026-11-30, slice 2 2026-12-02) | **Status:** verified 2026-12-02 (watts/amps split, slice 2)
**Template:** the tool-page variant of `_specs/fuel-cost.md`

---

## 1. What the page is for

The page answers **two different questions**, and that is the defect the rebuild exists to fix.

1. **A conversion.** Watts to amps, or amps to watts, at a voltage.
2. **A load check.** Whether the appliances a reader ticks fit inside the campsite hookup they pick.

They are asked by different people at different moments. A conversion needs one number and no hookup. A load check needs a hookup, a list of loads and a rule about starting watts. Fused on one page the converter answer sits under a wall of twelve checkboxes, and the load answer is unreachable for a reader who only wanted 12.5 amps at 120 volts. That fusion is what T described as "a bit, random".

The engine is `assets/js/wattsamps.js`; the page is the site's own shell plus that one script, and the arithmetic lives in that file only, so the live page and the test cannot drift.

The design ruling in section 8 **splits these into two pages**: the converter keeps this URL and shrinks to one division; the load check moves to `/tools/shore-power-load`. **Slice 2 (2026-12-02) landed the split**, so this page is now the converter alone: the engine is `assets/js/wattsamps.js`, it holds one division and nothing else, and the load check with its own engine and spec lives at `tools/shore-power-load.html` (`_specs/shore-power-load.md`). Slices 3 and 10/11 still apply to this page; slices 4 to 9 belong to the load page.

## 2. Title and target query

| | |
|---|---|
| **Target query** | `watts to amps` / `watts to amps calculator` / `rv watts to amps` |
| **Title (whole string)** | **Watts to Amps Calculator for RVs: What Your Hookup Can Run** |
| **H1** | Watts to amps, and what your hookup can run |
| **Meta description** | Convert watts and amps either way, and check the appliances you run at the same time against what a 30 or 50 amp RV hookup actually supplies. |
| **Decision** | Slice 2 (2026-12-02) already gave this page the converter-only title, H1 and description shown above and gave the load page its own. Slice 3 rewrites the body further (three voltage rows at once, no voltage control, exclusive fields). |

## 3. Intent, and the page's real footprint

- **Primary intent:** convert a number. The queries in the wild are bare conversions with a figure in them, not questions about a hookup.
- **The real footprint**, Search Console pull of 2026-11-30 covering 90 days to 2026-11-29: **61 impressions, 0 clicks, average position 33.3.** The page is submitted, indexed and PASSing in the coverage sweep (crawled 2026-11-15), so this is a demand number, not a technical one.
- **The queries it actually earned**, every one of them a single impression and no click: `3380 watts to amps` (position 25), `5600 watts to amps` (16), `3,000 watts to amps at 240 volts` (72), `how many amps in 7500 watts` (72), `how many amps is 13000 watts` (60), `how many amps is 3000 watts` (37), `50 watts to amps` (50), `watt amps calculator` (38), `wattage amps calculator` (37).
- **Zero** of them ask what a hookup can run. That is the honest argument for the split in section 8: the URL earns conversions, and the load question is not being asked here at all.
- **Honest note on demand:** 61 impressions in 90 days is thin, and the generic `watts to amps` term is owned by general converters. This rebuild is **not** an SEO play and nothing on the page claims to be the most accurate or the best.

## 4. Claims list

Every claim carrying a number was read at the source. The three source links are in the page's own Sources card.

| # | Claim | Source it should carry | Status |
|---|---|---|---|
| C1 | **watts equals volts times amps, so the conversion is one division** | Cummins, RV generator power basics, linked in Sources; worked on the page with 1,500 W at 120 V | CONFIRMED |
| C2 | **15 amp is 1,800 W, 20 amp is 2,400 W, 30 amp is 3,600 W at 120 volts** | Cummins, the same page; the 20 and 30 amp outlet figures also in Sokol | CONFIRMED |
| C3 | **a 50 amp hookup is two 50 amp legs of 6,000 W each, so 12,000 W and not 6,000** | Mike Sokol, RVelectricity, 30-amp vs 50-amp power, linked in Sources | CONFIRMED |
| C4 | **the dogbone adapter changes the plug shape, not the power available** | Sokol, the same page | CONFIRMED |
| C5 | **an air conditioner starts at twice its running watts: 13,500 BTU at 1,250 W running and 15,000 BTU at 1,500 W running** | Ask The RV Engineer amp-draw table, both air conditioner rows read 2026-11-30, each carrying the note "Starting watts 2x!" | CONFIRMED |
| C6 | **the same article warns that motor loads generally start at two to three times their running watts** | the same page, read 2026-11-30, in its rules-of-thumb section | CONFIRMED |
| C7 | **the page's arithmetic uses 2x, and says so, rather than the top of that range** | its own render; `AC_START_MULTIPLE` in the engine and the surge paragraph must agree, pinned in `scripts/test-watts-amps.js` | CONFIRMED |
| C8 | **an absorption refrigerator starts at 2x to 3x its running watts** | Ask The RV Engineer, the refrigerator row's own note | CONFIRMED |
| C9 | **the appliance running figures are published ranges, and the single figure the tool uses is one pick inside that range** | Cummins common power requirements chart and the Ask The RV Engineer tables, both of which print ranges; both read 2026-11-30 | READ. The pick inside the range is a named open item, not a hidden one: slice 7 makes the totals ranges with both ends carried. |
| C10 | **everything printed is an estimate, the label on the appliance wins, and the pedestal breaker is the source of truth** | the page's own disclaimer, restated in the estimate panel | CONFIRMED |
| C11 | **with neither watts nor amps entered the tool does not answer, it says what to enter** | its own render; the empty state names both inputs | CONFIRMED |
| C12 | **1,250 watts divided by 120 volts does not give a motor's own amp label: an air conditioner rated at 1,250 W carries a 10.9 A label** | Ask The RV Engineer amp-draw article, its 120 V table read 2026-11-30, the air conditioner row printing 1250 W beside 10.9 A. The page prints no power factor number and no efficiency figure, and names no source: the label is the instruction. Corroborated on the load page's side by RV Tech Library, which prints the same mismatch for other appliances: 1,000 W against 8.3 A, and 1,200 W against 10.0 A | READ, not a contradiction. One source's single row, quoted as an example rather than as a rule |
| C13 | **motors are the exception, and their own label wins** | RV Tech Library appliance load chart, read 2026-12-02, live 200: "Electric motors typically have a surge draw of many more amps than their normal running load ... high inductive load applications such as air conditioners" and "As always, be sure to check the nameplate for the rated current draw to get the exact rating for your particular appliance" | CONFIRMED |

Claims that are **not** made, and must not be introduced without a source that returns 200: any power factor figure, any diversity or demand factor allowance, any wire gauge or fuse sizing, any battery runtime, any inverter efficiency number.

## 5. Heading tree

```
H1  Watts to amps, and what your hookup can run
H2  Convert either way                (form panel)
H2  Your campsite service             (form panel)
H2  The one formula, and the two numbers people mix up
H2  Starting surge, the hidden number
H2  Where to go next
H3  Sources
```

After the split (slice 2, landed): this page keeps H1 `Watts to amps, and amps to watts` and dropped `Your campsite service` and `Starting surge`, which moved to the load page.

## 6. The engine's rules

The site's tool-page rules, repeated in the script header so an editor meets them before touching a number:

1. **One fact, one statement, in one place.** The air conditioner start figure lives in `AC_START_MULTIPLE`, in the two appliance rows that use it, and in the surge paragraph. `scripts/test-watts-amps.js` reads all three and fails the build when they drift. (That test existed but **was never wired into `scripts/ci.sh`**, so it had never run in the gate; slice 1 wired it in.)
2. **No default that changes the answer.** Neither the voltage select nor the hookup select may open on a value the reader did not choose, and no option in either may carry `selected`. Today both violate this, recorded in section 9.
3. **A figure the reader supplied is never replaced, and the page says which one it used.** The converter panel names the figure it converted.
4. **Where the tool will not answer, it says so and names what is missing**, rather than guessing or blaming both inputs.

## 7. Sources, and the vintage they carry

- `https://www.cummins.com/en-na/generators/rv-generators/power-basics`: the volts times amps formula and the appliance wattage ranges.
- `https://rvelectricity.com/30-amp-vs-50-amp-power/`: the two-leg explanation of why 50 amp service is 12,000 watts, and the dogbone warning.
- `https://askthervengineer.com/whats-my-rv-appliance-amp-draw/`: the air conditioner, water heater and converter figures, and the starting-watts notes. **Read in full 2026-11-30** while reconciling the air conditioner figure. Its 120 V table prints, word for word: `Air Conditioner 13.5k BTU, Cooling Mode | 1250 | 10.9 | ... Starting watts 2x!` and the same for the 15k row, while its rules-of-thumb prose says motor loads "usually 2-3x their running power". The page and the engine now state 2x, which is what the air conditioner rows themselves carry, and the prose names the 2 to 3 times warning as the source's own general rule.

A direct `curl` to that host from this machine timed out while the page was being read through the extractor, so the link's 200 is evidenced by the CI link check and by the fact that the link already ships on the live page, not by a shell fetch here.

## 8. The rebuild: the ruling, and the slice order

The design pass (Claude desktop, 2026-11-30) ruled after reading the page, the engine and the brief. It was reviewed here, and where the local web pass disagreed, the disagreement is recorded.

**The split, and why.** Two tools, two URLs, two engines, one stylesheet. The converter keeps `/tools/watts-to-amps` because that URL earns conversion queries (section 3). The load check moves to `/tools/shore-power-load` and is rebuilt around the question an RVer actually has: what is left on my hookup, in amps. Not tabs on one page: a tab hides a panel at first paint, each job needs its own H1 and its own estimate panel above its own sources, and a tab state is one more thing the test stub must model.

**Adopted:** the formula printed beside the answer; running and starting as two columns; amps as the headline unit for a hookup question; amps per leg for a 50 amp hookup; appliance figures as published ranges with both ends named; exactly one "another load" row.

**Refused:** a power factor input (a reader cannot supply it, so the assumption is stated instead); three-phase; any opening voltage; a diversity factor (no source on the page supports one); wire gauge, fuse sizing and voltage drop (safety claims needing code sources); battery runtime and solar (a different tool); an inverter loss number; save or share.

**The RV only insight.** An RVer does not ask how many amps 1,500 watts is. They ask what is left on a 30 amp pedestal with the air conditioner already running. Three things a house calculator does not know: the pedestal, the breaker and any energy management display speak in amps; the hookup is a fixed ceiling rather than a circuit you size; and a 50 amp hookup is two legs of 6,000 W, which is 12,000 W only if the loads split across them. Ranked honestly against the footprint in section 3, this is not a traffic play. It is built so the one reader who reaches it gets the answer in the unit their pedestal speaks.

**Where the local web pass disagreed with the ruling.** The ruling states that no RV load calculator treats a 50 amp hookup as two legs. The pass found a crowded field of RV-specific shore power load calculators (rvpowercalc, rvtrove, rv4campers, camppowercalc, rvcostcalculator, amptowattformula, rvcampatlas, rvhelpcenter, tinykitchenlab, wattcalcs), and at least one, rvtrove, prints the two-leg sentence and claims to split loads across the legs. So the two-leg point is **not unoccupied ground**. What the field still gets wrong, checked page by page: rvcostcalculator prints "50 Amp Service 6,000W max", which is the classic error this page already documents correctly; camppowercalc mixes 12 V DC and 120 V AC loads and adds a 25 percent headroom assumption; rv4campers is the most honest of the set, refusing to call a positive margin approval and telling the reader to enter their own label amps. None of them states what is left in amps as the headline. The differentiator has to be correctness and refusal, not the two-leg fact alone.

**Slice order.** Each slice is one commit, gate green on its own, independently shippable.

1. **One air conditioner fact.** LANDED 2026-11-30. `AC_START_MULTIPLE` in `assets/js/wattsamps.js`, the two air conditioner rows computed from it, the surge paragraph stating that the arithmetic uses 2x and naming the source's 2 to 3 times warning, the refrigerator source note naming its source, and `scripts/test-watts-amps.js` wired into `scripts/ci.sh` with a static consistency test that reads both files.
2. **Split the page, behavior unchanged.** LANDED 2026-12-02. New `tools/shore-power-load.html`, `assets/js/powerload.js` and `scripts/test-power-load.js` (wired into `scripts/ci.sh`); the budget code was moved verbatim out of `assets/js/wattsamps.js`, which now holds one division; the hub card added (`tool-shore-power-load`) and the sitemap picked the page up; each page links to the other; `scripts/test-watts-amps.js` was rewritten to check the converter alone and to fail if budget code reappears here.
3. **Converter rebuild.** Three voltage rows shown at once, no voltage control, exclusive watts and amps fields, named refusals, bounds as named constants.
4. **The hookup opens empty.** First option `Choose your hookup`, no `selected`, refusals naming what is missing.
5. **The surge claim narrowed.** Red depends only on the running total; the start row is running plus the single largest start and is amber, never red; the "stagger" language and the naive start sum go.
6. **The list becomes page data**, grouped and ordered by one visible rule, television removed, `waste-*` classes gone.
7. **Ranges with both ends named**, the running total a range, red on the low end and amber on the high end.
8. **Fifty amp is two legs**, with amps per leg when the loads split evenly and the 6,000 W one-leg limit.
9. **One "another load" row.**
10. **The reviewed line** comes from the verify record or is deleted, instead of a hand-typed date.
11. **Optional: remember the hookup**, never the ticks.

## 9. Open items

Named so the next worker does not rediscover them. Slices 1 to 5 are what makes the two pages consistent; 6 to 11 are what makes the load page what it should be.

- **Two defaults that change the answer today.** The voltage select opens on 120 V and the hookup select on 30 amp, both via `selected`. Slices 3 and 4 remove both.
- **The two text inputs are not exclusive.** Type a figure in each and the watts branch silently wins. Slice 3 makes typing in one empty the other, with a refusal as the backstop.
- **The appliance list is arbitrary.** Twelve rows in engine code, no grouping, no visible order, no way to add an off-list load, and three rows at 1,200 W beside two at 1,500 W. Slice 6.
- **The naive start sum.** Every ticked appliance's start is added together as if every compressor started in the same instant, and the page then tells the reader to stagger starts to cover a number it invented. Slice 5.
- **Borrowed class names.** `waste-grid` and `waste-box` are another tool's names. Slice 6.
- **The reviewed line** says Nov 28, 2026, which is a claim that expires. Slice 10.
- **Decisions for T, not for a worker:** the new page's slug (`/tools/shore-power-load` recommended); accepting that the converter becomes a thin page; whether the television row comes back (its source range is 43 to 600 W, fourteen times wide, and at 100 W it decides nothing); and whether an 80 percent continuous load note is built, which needs a source that returns 200 first.

## 10. Verification, 2026-11-30

- `node scripts/test-watts-amps.js`: **30 passed, 0 failed**, including the new static consistency checks for C5, C7 and C8.
- **Negative control:** with the surge paragraph's multiplier changed to 3x, the test fails on `no multiplier in the prose disagrees with the engine constant` and reports 29 passed, 1 failed. The check bites.
- The test was previously absent from `scripts/ci.sh`, so none of it had ever run in the gate. It is wired in as of this slice.
- `python3 scripts/stamp_assets.py`: stamped, one page updated.
- `bash scripts/ci.sh`: see the commit note for the literal last line.
