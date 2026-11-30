# SPEC — `tools/fuel-cost.html`

**Written:** 2026-11-29 · **Status:** verified 2026-11-29 (fuel-tool fix pass)
**Template:** the tool-page variant of `_specs/roof-snow-load.md`

---

## 1. What the page is for

Answer *"what will this trip cost at the pump?"* from three things the reader has: the miles, an MPG
figure and the price of a gallon. The engine is `assets/js/fuelcost.js`; the page is the site's own
shell plus that one script, and the arithmetic lives in one `calc()` so the live page and the test
cannot drift.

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
- **Secondary:** `rv mpg average`, `rv miles per gallon`, `generator fuel consumption per hour`.
- **Intent:** a budgeting decision before a trip or before a purchase, by a reader who does not know
  their own MPG yet. That is why the type preset exists at all, and why it is the *second* field.

## 4. Claims list

Every claim carrying a number or a safety step was read at the source on 2026-11-29.

| # | Claim | Source it should carry | Status |
|---|---|---|---|
| C1 | **the EPA publishes no official fuel economy rating for motorhomes, and a towable has no MPG figure of its own** | fueleconomy.gov "Which Vehicles Are Tested": vehicles with GVWR over 8,500 lb are exempt from the test requirements, and a motorhome chassis is far above that; Camper Smarts says the same in prose | CONFIRMED |
| C2 | **the seven MPG ranges: Class A gas 6 to 8, Class A diesel 7 to 10, Class C gas 8 to 11, Class C diesel 12 to 16, Class B 14 to 20, travel trailer 8 to 14, fifth wheel 8 to 12** | Camper Smarts, "Typical Real-World MPG by RV Type", read 2026-11-29; all seven match the printed table | CONFIRMED |
| C3 | **Super C diesel, 8 to 12 MPG, stands in that same table and is NOT offered as a preset** | the same table; recorded here as a deliberate omission rather than an oversight | CONFIRMED as recorded |
| C4 | **a gasoline motorhome generator burns about 0.5 to 1 gallon per hour under load** | Camper Smarts, "Don't Forget Generator Use (Motorhomes)": "Most gasoline motorhome generators consume approximately 0.5 to 1 gallon per hour under load" | CONFIRMED |
| C5 | **the estimate is miles divided by MPG, times the price of a gallon** | Camper Smarts, "The Basic Formula", worked there with 1,200 miles, 8 MPG and $3.75 | CONFIRMED |
| C6 | **the 10 to 15 percent cushion is the source's advice for an estimate** | Camper Smarts, "Add a Buffer". The tool applies the TOP of the band, 15 percent, and only to a single measured figure, which is the conservative end. | READ |
| C7 | **the two towable figures are the MPG of the tow vehicle, not the trailer** | Camper Smarts, "Towable RVs": most tow vehicles lose 2 to 5 MPG when pulling a trailer | CONFIRMED |
| C8 | **fueleconomy.gov lists the EPA rating for every model year back to 1984** | fueleconomy.gov "Download Fuel Economy Data": "Datasets for All Model Years (1984 to 2026)" | CONFIRMED |
| C9 | **an EPA rating is a figure for the vehicle on its own, without a trailer** | the rating comes from the lab city and highway cycles over the vehicle alone (fueleconomy.gov, "Detailed Test Information"), and the towing loss is the 2 to 5 MPG in C7 | READ |
| C10 | **fuel price pointers: AAA daily national average, GasBuddy station prices, EIA weekly benchmark** | the three sites linked in the sources card, each read for what it publishes | CONFIRMED |
| C11 | **the tool refuses without an MPG source and names the thing that is missing** | its own behaviour; pinned in `scripts/test-fuel-cost.js` | CONFIRMED |
| C12 | **the type select opens on an empty option, so no preset is applied to a reader who never chose one** | its own markup; pinned in the test | CONFIRMED |
| C13 | **the ends of a published range are printed as the efficient end and the thirsty end, never as best and worst** | its own render; pinned on the literal panel text in the test | CONFIRMED |
| C14 | **no budget row is lower than the row printed above it: for a range the thirsty end IS the budget, and the 15 percent allowance applies only to a single figure** | its own render; pinned in the test | CONFIRMED |
| C15 | **"Last reviewed on" provenance line** | per T's fine-print ruling, the same line every page carries | CONFIRMED |

## 5. Heading tree

```
H1  RV fuel cost calculator
H2  Your RV's fuel economy            (form panel)
H2  Your trip                         (form panel)
H2  Where the MPG figures come from
H2  What the answer means
H2  Where to go next
H3  Sources and data vintage
```

## 6. The engine's rules

These are the site's tool-page rules, applied here and repeated in the script header so an editor
meets them before touching a number:

1. **A range in gives a range out.** A preset keeps its whole range in the headline; the midpoint
   rides on a second line and is never the headline.
2. **No default that changes the answer.** The select opens empty. With no MPG at all the tool
   refuses rather than assuming a Class C.
3. **Inputs are ordered by fidelity.** The reader's measured MPG is field one; the preset is the
   helper under it, and the page says a measured figure beats any average.
4. **The ends of a published range are named.** "Efficient end" and "thirsty end, the figure to
   budget for", never best and worst, because a real trip can land outside the range.
5. **No total below a row above it.** A generator row is added, and the budget row that includes it
   is printed, so the biggest number on the panel is never smaller than a row it sits under.
6. **One source of truth for the numbers.** `RANGES`, `CUSHION`, `GEN_LOW` and `GEN_HIGH` in
   `assets/js/fuelcost.js`; the page quotes them back in prose rather than holding a copy.

## 7. Sources, and the date they carry

The MPG table and the generator band are both from
`https://campersmarts.com/how-to-improve-rv-gas-mileage`. The article displays
**"This post was updated on September 7th, 2026"**, and that is the vintage the page and the script
now state.

**Corrected 2026-11-29:** the page previously cited "Camper Smarts, February 2026", a date the live
article does not show. The ranges themselves were unchanged and matched the table exactly; only the
cited date was wrong, and it now reads as the source reads.

## 8. Decisions made, 2026-11-29

1. **No car or light-truck presets.** An RV page does not win those queries, and the reader who owns
   a car types the same MPG into field one and gets the same arithmetic. The DOE paragraph that used
   to explain the fleet averages went with the presets.
2. **The generator is a guest, not a resident.** Its natural question is the inverse (how long on a
   tank), which is a different tool. Until that tool ships, the band is printed as a range on its own
   row and repeated in the budget line, and it names the source whose band it is.
3. **The band stopped being called assumed.** It was labelled "assumed, no named source yet" because
   nobody had gone back to the article for it. The article does name it (C4), so the row says whose
   band it is, and the four differences that remain (diesel sets, portables, load, age) are why it
   stays a range rather than a figure.
4. **Super C is left out of the presets on purpose.** The published table has eight rows and the
   select offers seven. Adding a preset is a content change rather than a fix, so it waits for T's
   go; a Super C owner enters their own figure in field one meanwhile.

## 9. Open items

- **The generator runtime tool is not built.** The generator row is therefore interim: it prices
  hours, not "how long will my tank last". This page should hand that job off when the tool exists.
- **The eight-row table, seven presets.** See decision 4 above. The cheapest honest change is one
  more `<option>`, one more range and one more test, whenever T wants it.
- **The layout classes are borrowed.** The page reuses the weight calculator's `wc-layout`,
  `wc-form` and `wc-out` scaffolding rather than owning a duplicate. If the weight calculator is
  restyled, this page moves with it; that is the intent, not an accident.

## 10. Verification, 2026-11-29

- `node scripts/test-fuel-cost.js`: **74 passed, 0 failed**, including the render pins for C11 to C14.
- Every source URL returns 200: Camper Smarts, fueleconomy.gov, AAA fuel prices, GasBuddy, EIA.
- `bash scripts/ci.sh` is the gate. The row-alignment stage is a browser check and is subject to a
  headless-Chrome socket dying when another gate runs at the same time; it is unrelated to this page
  and was re-run on its own to confirm.
