# SPEC — `tools/fuel-cost.html`

**Written:** 2026-11-29 · **Rebuilt:** 2026-11-30 · **Status:** verified 2026-11-30 (fuel-tool rebuild)
**Template:** the tool-page variant of `_specs/roof-snow-load.md`

---

## 1. What the page is for

Answer *"what will this trip cost at the pump, and how many fuel stops is that?"* from four things the
reader has: the miles, an MPG figure, the price of a gallon, and the tank size. The engine is
`assets/js/fuelcost.js`; the page is the site's own shell plus that one script, and the arithmetic
lives in one `calc()` so the live page and the test cannot drift.

The page is an **estimate, not a promise**. Everything it prints is either the reader's own number or
a published range with both ends named, and where there is no MPG to price it refuses and says which
input is missing instead of inventing a figure.

## 2. Title and target query

| | |
|---|---|
| **Target query** | `rv fuel cost calculator` / `how much does it cost to drive an rv` / `rv gas cost per mile` |
| **Title (whole string)** | **RV Fuel Cost Calculator: Gas or Diesel Cost for Your Trip** |
| **H1** | RV fuel cost calculator |
| **Meta description** | What a trip costs in fuel for an RV. Enter the miles, your MPG and the pump price, and the estimate is a real-world range, not a single invented figure. |
| **Decision** | Both stay. The title carries the query and names the two fuels; the H1 is the plain noun phrase the reader searched. |

## 3. Target query and intent

- **Primary:** `rv fuel cost calculator`, `rv gas cost calculator`, `cost to drive an rv`.
- **Secondary:** `rv mpg average`, `rv miles per gallon`, `how many fuel stops on a trip`.
- **Intent:** a budgeting decision before a trip or before a purchase, by a reader who does not know
  their own MPG yet. That is why the type preset exists at all, and why it is the *second* field.
- **Honest note on demand:** this page's whole 90 day footprint was 7 impressions at positions 72 and
  73, no clicks, and rankings will not move for a long time. This rebuild is **not** an SEO play. It is
  built so the one person who reaches it gets something no car calculator can give, and comes back for
  it. Nothing on the page claims to be the best or the most modern; that would be a precision claim.

## 4. Claims list

Every claim carrying a number or a safety step was read at the source on 2026-11-29.

| # | Claim | Source it should carry | Status |
|---|---|---|---|
| C1 | **the EPA publishes no official fuel economy rating for motorhomes, and a towable has no MPG figure of its own** | fueleconomy.gov "Which Vehicles Are Tested": vehicles with GVWR over 8,500 lb are exempt from the test requirements, and a motorhome chassis is far above that; Camper Smarts says the same in prose | CONFIRMED |
| C2 | **the seven MPG ranges: Class A gas 6 to 8, Class A diesel 7 to 10, Class C gas 8 to 11, Class C diesel 12 to 16, Class B 14 to 20, travel trailer 8 to 14, fifth wheel 8 to 12** | Camper Smarts, "Typical Real-World MPG by RV Type", read 2026-11-29; all seven match the printed table | CONFIRMED |
| C3 | **Super C diesel, 8 to 12 MPG, stands in that same table and is NOT offered as a preset** | the same table; recorded here as a deliberate omission rather than an oversight | CONFIRMED as recorded |
| C4 | **the estimate is miles divided by MPG, times the price of a gallon** | Camper Smarts, "The Basic Formula", worked there with 1,200 miles, 8 MPG and $3.75 | CONFIRMED |
| C5 | **the two towable figures are the MPG of the tow vehicle, not the trailer** | Camper Smarts, "Towable RVs": most tow vehicles lose 2 to 5 MPG when pulling a trailer | CONFIRMED |
| C6 | **fueleconomy.gov lists the EPA rating for every model year back to 1984** | fueleconomy.gov "Download Fuel Economy Data": "Datasets for All Model Years (1984 to 2026)" | CONFIRMED |
| C7 | **an EPA rating is a figure for the vehicle on its own, without a trailer** | the rating comes from the lab city and highway cycles over the vehicle alone (fueleconomy.gov, "Detailed Test Information"), and the towing loss is the 2 to 5 MPG in C5 | READ |
| C8 | **fuel price pointers: AAA daily state and national average, EIA weekly national benchmark** | the two sites linked in the field hint and the sources card, each read for what it publishes | CONFIRMED |
| C9 | **the tool refuses without an MPG source and names the thing that is missing** | its own behaviour; pinned in `scripts/test-fuel-cost.js` | CONFIRMED |
| C10 | **the type select opens on an empty option, so no preset is applied to a reader who never chose one** | its own markup; pinned in the test | CONFIRMED |
| C11 | **the ends of a published range are named by what they are, never called best and worst** | its own render; pinned on the literal panel text in the test | CONFIRMED |
| C12 | **there is exactly one budget row, and it is the top of the printed range** | its own render; pinned in the test | CONFIRMED |
| C13 | **fuel stops are planned with a quarter tank held in reserve** | a stated planning assumption, not a source. The page says so in as many words. Change `RESERVE_FRACTION` and the page's own sentence has to change with it. | READ, as a stated assumption |
| C14 | **one stop buys three quarters of the tank, priced at the reader's own gallons and price** | its own arithmetic; pinned on a hand-worked case in the test | CONFIRMED |
| C15 | **the reader's MPG, RV type and tank size are kept in the browser, and the trip facts never are** | its own behaviour; pinned in the test | CONFIRMED |
| C16 | **"Last reviewed on" provenance line** | per T's fine-print ruling, the same line every page carries | CONFIRMED |

## 5. Heading tree

```
H1  RV fuel cost calculator
H2  Your RV                           (form panel)
H2  Your trip                         (form panel)
H2  Where the MPG figures come from
H2  What the answer means
H2  Where to go next
H3  Sources and data vintage
```

## 6. The engine's rules

These are the site's tool-page rules, applied here and repeated in the script header so an editor
meets them before touching a number:

1. **A range in gives a range out.** A preset keeps its whole range in the headline; the tool never
   headlines a bare midpoint taken from a spread.
2. **No default that changes the answer.** The select opens empty. With no MPG at all the tool
   refuses rather than assuming a Class C. A remembered value is the reader's own earlier input
   sitting visible in its field, which is not a default.
3. **Inputs are ordered by fidelity.** The reader's measured MPG is field one; the preset is the
   helper under it, and the page says a measured figure beats any average.
4. **The ends of a published range are named by what they are.** The high end is called the figure to
   budget for, never "worst case", because a real trip can land outside the range.
5. **A figure the reader supplied is never replaced by a preset, and the page says which one it used.**
6. **Only one row is ever called a budget, and it is the top of the printed range.** There is no
   second, padded budget row, because padding a range double-counts the spread the range already has.
7. **The page never guesses a tank.** The fuel stop block appears only when the reader gave a tank
   size, and says where to find it when they have not.
8. **One source of truth for the numbers.** `RANGES`, `RESERVE_FRACTION`, `MPG_MIN/MAX` and
   `TANK_MIN/MAX` in `assets/js/fuelcost.js`; the page quotes them back in prose rather than holding a
   copy.

## 7. Sources, and the date they carry

The MPG table is from `https://campersmarts.com/how-to-improve-rv-gas-mileage`. The article displays
**"This post was updated on September 7th, 2026"**, and that is the vintage the page and the script
now state.

**Corrected 2026-11-29:** the page previously cited "Camper Smarts, February 2026", a date the live
article does not show. The ranges themselves were unchanged and matched the table exactly; only the
cited date was wrong, and it now reads as the source reads.

## 8. Decisions made, 2026-11-30 (the rebuild)

Ruling from a Claude desktop design pass, reviewed and applied here. The ten calculators reviewed were
GasBuddy, AAA, fueleconomy.gov, Google Maps, RV Trip Wizard, Roadtrippers, TollGuru, the blog-embedded
calculators, Camplify and the fleet tools.

**Build:**

1. **Fuel stops from the tank size.** The one thing no car calculator can answer, because a car's tank
   is not a planning unit. An RVer feels fuel as the stop: a few hundred dollars at a time, and how
   far the tank carries them between. `stops = ceil(miles / (usable gallons x MPG)) - 1`, because you
   leave the driveway full. One stop buys three quarters of the tank, priced at the reader's own price.
2. **The diesel/gasoline price label.** The RV type already says what fuel the RV burns, so the price
   field says "Diesel price" for a diesel type and "Gasoline price" for a gas one. A label, not data:
   the page stores no prices.
3. **Remembered RV facts.** MPG, type and tank size persist in this browser. The trip facts (miles,
   price) never do, because a stale mileage would price a trip nobody asked about.
4. **Named refusals.** The page says which input is missing, by name, rather than blaming both.

**Cut:**

5. **The generator row and field, deleted.** It priced an extra rather than driving fuel, its natural
   question is the inverse (how long on a tank), and the separate `/tools/generator-runtime` tool was
   never built, so the row sat on a page it did not belong to. Removing it also removes a burn band
   this page cannot cite to a source it would stand behind on a calculator about miles.
6. **The 15 percent budget allowance, deleted.** It was an unsourced number, and on the own-MPG case it
   padded an honest answer. There is now one budget row and it is the top of the printed range.
7. **The "Efficient end" row, deleted.** The low number of the headline range IS the efficient end, so
   the row repeated it.
8. **Car, SUV, pickup and motorcycle presets, already gone** (2026-11-29) and staying gone.
9. **Refused, and why:** route distance (a static no-key site cannot route; a straight-line estimate is
   the exact defect class that burned the RV Overland Navigator), elevation and grade (no citable
   source), speed and wind (a false-precision trap with no published curve), per-leg splitting (doubles
   the input surface for a case the published ranges do not separate), days and cost per day (fuel only
   is not a trip budget), side-by-side vehicle compare (a buy decision, and the ranges table already
   compares them), cost per mile, lives-per-100km units, and tolls.

**Still open, and deliberately not built here:** inbound prefill from the address bar, so another
OriginRV page can link to the tool already set to a Class C diesel. Read only, whitelisted keys, never
rewritten. A real second slice, not a stub.

## 9. Open items

- **Super C is left out of the presets on purpose.** The published table has eight rows and the select
  offers seven. Adding a preset is a content change rather than a fix, so it waits for T's go; a Super C
  owner enters their own figure in field one meanwhile.
- **A generator runtime tool is not built and is out of this sequence.** It is its own job, and it would
  want to reuse the tank field added here.
- **The layout classes are borrowed.** The page reuses the weight calculator's `wc-layout`, `wc-form`
  and `wc-out` scaffolding rather than owning a duplicate. If the weight calculator is restyled, this
  page moves with it; that is the intent, not an accident.

## 10. Verification, 2026-11-30

- `node scripts/test-fuel-cost.js`: **108 passed, 0 failed**, including the render pins for C9 to C15
  and hand-worked fuel-stop arithmetic.
- A real-browser render of six scenarios (diesel preset with a tank, own MPG with a tank, empty form,
  missing price only, tank with no MPG source, towed trailer): every row, the price label, the helper
  line and the refusal copy read as designed, with no page console errors.
- Every source URL returns 200 in a real browser. **AAA answers 403 to an automated request** (its bot
  filter) while serving normal browsers fine, confirmed by loading the page in Chrome; it is not a dead
  link.
- The MPG ranges and the reserve are the only numbers the page prints that it did not receive from the
  reader, and both are named on the page.
