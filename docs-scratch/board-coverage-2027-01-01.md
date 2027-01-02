# Control board finder: test and coverage, 2027-01-01

Tested against the repo at 2568c5d67. The live site's board data is identical to the repo's (loaded and compared). The live page loads on a phone with no errors. No site files were changed.

**Short answer: no, it does not cover pretty much everything.** It is strong on Dometic and Norcold gas/electric fridges, older Suburban furnaces and the older Atwood/Dometic furnace and water heater lists. It is weak on anything recent: 12V fridges, rooftop ACs, tankless heaters, newer furnaces, newer Onan boards, and Generac.

## 1. What is covered (579 searchable rows)

| Group | Rows |
|---|---|
| Dometic fridge, by old part number (some model rows mixed in) | 117 |
| Dometic fridge, by model | 62 |
| Norcold fridge, by model / by part | 52 / 20 |
| Servel | 10 (2 blank) |
| Onan generator boards | 21 |
| Ignitor boards (furnace and water heater) | 116 |
| Suburban furnace / water heater | 79 / 7 |
| Atwood/Dometic furnace / water heater | 38 / 29 |
| Norcold N series, Polar, 1200 (second list) | 19 |
| Rooftop AC | 4 |
| Furrion fridge / Everchill fridge | 3 / 1 |
| Girard tankless | 1 |
| Generac, Truma, Fogatti, Coleman-Mach, GE, Furrion heater/furnace/AC | 0 |

Source check: the Dinosaur chart rows were compared by eye with the live charts, and a script confirmed that every board and part number in our data appears somewhere on those charts (this proves presence, not pairing). Of 18 other cited links, 14 opened. Four lippert.com links refused my automated request (403), so they are unchecked, not known dead.

## 2. Test results

`scripts/test-board-finder.js` passes. Every row was then typed eight other ways.

| How it was typed | Rows that fail |
|---|---|
| As is, lowercase, no separators, spaces, dashes, padded, "#", "model X" | 0 |
| Letter O in place of zero | 291 |
| Maker name first ("Suburban SW6D") | 101 |
| "P/N X" or "Model No. X" | 104 |

### Fix first: can lead to a wrong part

1. **N621 and N641, older serials missing.** `N621` returns only "serial above 8970880 -> 628661". `N641` returns only "serial above 9044285 -> 628661". The page we already cite (rvfridgeguys, N6xx) gives Dinosaur 6212XX for the older serials.
2. **`N8` returns N811, N821 and N841 boards.** The Norcold Polar N8 uses 639593. Cause: our row is named "Polar N8", so the search matches longer names starting with N8. `N7`, `N10`, `N7X`, `N8X`, `N10DC` and `Norcold N7` all return No match for the same reason.
3. **`DFSADH12111` returns 31501MC** as a "check the letters" match to DFSD12111. That furnace has its own soft-start board, 4471015258 ([Panther](https://pantherrvproducts.com/4471015258/)).
4. **Wrong appliance from matching digits only.** `N300` (a Norcold fridge) returns Onan generator board 300C859. `LP3500` returns Dometic RM 3500. `RM 7832` also shows Atwood furnace FA7832. `9330` returns Atwood part 93307. These carry a "check the letters" warning, but a different appliance should not appear at all.
5. **Norcold 838/8310 EG2 and EG3 show "61716822*"** with no explanation of the star. Dinosaur's Norcold page says the factory recall must be done. This is a safety note and should be shown.
6. **RM2351 and RM2354: sources differ.** We give RM2351 -> 3850415.01 from Dinosaur's chart. Sellers list Dometic 3316348.900 for RM2351, which Dinosaur matches to its 3850712.01. Separately, Panther says most current RM2354 units use 4450020229. We show only two production ranges for RM2354. Not resolved: tell readers to match the number on the old board.

   Also: `1200LR` and `1200AC` return only the boards for serials up to 8981138. Newer serials, which use 628661, get no answer (source in 3A).

### Fix next: dead ends

7. **The replacement board's own number is not searchable.** No match for `628661`, `621991`, `639593`, `633275`, `521099MC`, `91367`, `3311924.000`, `3313107.076`, `P-711`, `UIB S`, `61602722`, `61647422`, `618661`. The page tells people to type the number printed on the board, so this is the most useful single fix.
8. **Maker words** other than Dometic, Norcold, Onan, Servel and Dinosaur are not stripped. `Suburban SW6D` -> No match; `SW6D` works. Same for "P/N" and "Model No.".
9. **O and zero.** `SF-3O` -> No match.
10. **Atwood 85xx and 89xx furnaces.** Our rows are "8500-IV Series" and similar, so the number actually on the furnace fails: `8516-IVDCLP`, `8531-IIIDCLP`, `8531`, `8535` -> No match.
11. **Longer model endings.** `SW6DEL`, `SW10DEM`, `SF-30VHFQ`, `300-3764-02` -> No match.

### Tidy up

12. `RM 3500`, `RM 663`, `RM 2351` show the same answer twice, once labelled as a board part number.
13. Chart leftovers show in answers: "3850415.01 Note1", "520814 Kit with ?".
14. Several boards for one part with no explanation: `520820`, `520741`, `93865`, `93851`.
15. Servel and old Norcold eyebrow boards (61647322, 61647522, D-15712, D-15639, 2943243.002, 2943244.000, 2944014.006, 2944015.003) are "Repair Only" on [Dinosaur's site](https://www.dinosaurelectronics.com/Eyebrow_boards.htm). We present them as buyable. Panther still lists three of them for sale, so stock may remain.
16. `1` and `12` match far too much. Two blank Servel rows do nothing.

Working as intended: junk (`abc`, `000`, `refrigerator`) gives No match, and the Norcold 1200/1201/1210/1211 fire recall box shows even when no board is found.

## 3. Missing boards, in order

"Likely searches" is **my judgement** from how common the appliance is. I have no search-volume data. "Verified" means I opened the page and it names the fit. Most are seller pages, not the maker.

### A. Add first

| Board | Fits | Likely searches | Source |
|---|---|---|---|
| **Suburban 520814** (wider fit) | SW4, SW6, SW10, SW12, SW16 in D, DE, DEC, DEL, DELC, DEM (DM on 6 and 10; no DELC or DEM on SW4; no DEC on SW4); VDSI6, VDSI10 | High | [Panther](https://pantherrvproducts.com/520814/) |
| **Dometic 3316348.900** (replaces 3316348.000, 3850712013; Dinosaur 3850712.01) | DM2652, DM2662, DM2663, DM2852, DM2862, DM3862, RM2351, RM2354, RM2451, RM2454, RM2551, RM2554, RM2620, RM2652, RM2662, RM2820, RM2852, RM2862, NDM1062, NDR1062. Varies by product number | High | [United RV](https://unitedrvparts.com/products/dometic-refrigerator-power-control-board-kit-3316348-900), [Dinosaur](https://www.dinosaurelectronics.com/Dom_boards.htm), [Panther](https://pantherrvproducts.com/3316348-900/) |
| **Dometic 4450020229** (replaces 4450007138, 4450020612, 4450018066) | Most current RM2354, not all: match the old board | High | [Panther](https://pantherrvproducts.com/4450020229/) |
| **Norcold 628661** (wider fit) | 1200LR and 1201LR families from serial 8981139 (one variant note at 8981138); 1200AC and 1210AC families from 9098172; also 2117 and N series | High | [usedrvparts.ca](https://www.usedrvparts.ca/products/norcold-power-supply-circuit-board-628661-2-way-ac-lp) |
| **Dometic/Atwood 91365** (old board 93851; Dinosaur RP-1111) | GCH6A-10E, GC6AA-10E, GC10A-4E, GCH10A-4E, WH6GEA, WH9GEA, WH10GEA, WH16GEA. Some old boards need adapter 92074 | High | [Panther](https://pantherrvproducts.com/91365/), [RecPro](https://recpro.com/atwood-rv-water-heater-circuit-board-91365-replacement) |
| **Suburban 521099 and 520820MC** | 521099 replaces 230483, 230587, 231328, 231427, 231741, 233012, 520741, 520820, 520871. 520820MC replaces 230587, 231328, 231427, 231741, 520741 | High | [521099](https://pantherrvproducts.com/suburban-521099-oem-furnace-igniter-control-board-12v-dc/), [520820MC](https://pantherrvproducts.com/520820mc/) |
| **Dometic 31501** (maker's own board; also NBK 11455) | Same furnaces as our 31501MC rows. Some need adapter 35325 | High | [31501](https://pantherrvproducts.com/31501/), [11455](https://pantherrvproducts.com/11455/) |
| **Dometic furnace 4471015258** (soft start) | DFSADH12111, 12121; DFSDH20111, 20121; DFMDH15131, 25111, 25121, 25131, 30111, 30121, 30131 | Medium, rising | [Panther](https://pantherrvproducts.com/4471015258/) |

### B. Newer fridges

| Board | Fits | Likely searches | Source |
|---|---|---|---|
| Norcold 640178 | N8DC, N10DC, N15DC, N2090, N2152, N2175; N20DC only to serial SE185ACDW01540086 (later: 641548) | High | [usedrvparts.ca](https://www.usedrvparts.ca/products/norcold-refrigerator-control-board-kit-for-n8dc-n10dc-n15dc-n2152-n2090-n2175) |
| Norcold 639550 (upper board) | N7X, N7X3F, N7XF, N8X, N8X3F, N8XC, N8XCF, N8XF | High | [Panther](https://pantherrvproducts.com/639550/) |
| Norcold 50801 (replaces 636852) | 2118 and its BK, IM, SS, D versions | Medium | [usedrvparts.ca](https://usedrvparts.ca/products/norcold-50801-fridge-control-circuit-board-fits-2118-series) |
| Norcold 691449 | N3150, N3104, by serial | Low | [First Choice Marine](https://www.firstchoicemarine.com/products/norcold-power-supply-board-fits-n3150-n3104-models-691449) |
| Dometic DMC: 4453002909 (power), 4453000655 (compressor) | DMC4081, DMC4101 | Medium | [power](https://pantherrvproducts.com/4453002909/), [compressor](https://pantherrvproducts.com/dmp-987/) |
| Dometic DMC temperature board 4453002906 | "DMC Series"; exact models not stated | Medium | [Panther](https://pantherrvproducts.com/dmp-357/) |
| Dometic 3851331011 | DMR702, RM1350, RM3762, RM3962 | Medium | [Panther](https://pantherrvproducts.com/3851331011/) |
| Dometic NRX: 4450037636, 4450037173 | 35/50/60/80 sizes; 115/130 sizes | Low to medium | [small](https://pantherrvproducts.com/4450037636/), [large](https://pantherrvproducts.com/4450037173/) |
| Dometic 289018942 | RM8501, RML8555, RMD8555 by product number | Low | [Panther](https://pantherrvproducts.com/289018942/) |
| Everchill 2022451391 | BCD-455WTE-B-04H | Medium | [Furrion](https://furrion.com/products/12v-refer-parts-circuit-board-bcd-455-2022451391) |
| Furrion 2022128891 (C-FCR16DCASA-060), compressor driver | 16 cu ft FCR16DCASA, from the product name only | Medium | [Furrion](https://furrion.com/products/furrion-16-cuft-dc-refrigerator-compressor-driver-board-c-fcr16dcasa-060-2022128891) |
| Furrion 2021149633 (C-FCR10DCGTA-006), compressor driver | FCR10DCGTA, inferred from the part code only | Medium | [Furrion](https://furrion.com/products/compressor-control-driver-boardr600a-2021149633) |
| Furrion 2023042924 (110600822) | FCR06DCGBA | Low | [Elkhart RV Parts](https://elkhartrvparts.com/products/furrion-control-board-sku-2023042924) |
| Dometic 2931132019MC (re-igniter) | By old part: 2931132019, 2931132027, 2933096014 | Medium | [Panther](https://pantherrvproducts.com/2931132019mc/) |

### C. Rooftop AC

| Board | Fits | Likely searches | Source |
|---|---|---|---|
| Dometic 9610005457 (9610005382, 3312226.000), CCC2 box | B59530, B57915, B59516, 640310, 640315, 640316, FJX537MHE, FJX5457M, FJX5557M, as printed | High | [Panther](https://pantherrvproducts.com/9610005457/) |
| Dometic 3313107.077 | 651916, H551916, 441003, 441004 | Medium | [Panther](https://pantherrvproducts.com/dmp-284/) |
| Dometic 3313107.078 | 641935 | Medium | [Panther](https://pantherrvproducts.com/dmp-652/) |
| Dometic 3313107.076 (have it; add models) | 641915, 641916, H541915, H541916 | Medium | [Panther](https://pantherrvproducts.com/dmp-552/) |
| Duo-Therm 3109226.005 box, 3311557.000 board (replaces 3109229.009) | 27 older 579xx, 590xx and 595xx units, listed on the first page. Not for CCC2 thermostats | Medium | [box](https://pantherrvproducts.com/3109226-005/), [board](https://pantherrvproducts.com/3311557-000/) |
| Dometic FreshJet 5: 4450037549 | FJX5557EHPBKCS, FJX5557EHPWHCS | Low, rising | [Panther](https://pantherrvproducts.com/4450037549/) |
| Coleman-Mach 6535C3209, 6536C3209, 6636A3209 | 46515/6535/6536; 6536; 6636/6795 | Medium | [6535](https://www.rvautoparts.com/products/6535c3209-coleman-mach-air-conditioner-control-board-replacement-for), [6536](https://www.rvautoparts.com/products/6536c3209-coleman-mach-air-conditioner-control-board-replacement-for), [6636](https://www.rvautoparts.com/products/6636a3209-coleman-mach-air-conditioner-control-board-replacement-for) |
| Coleman-Mach 9430A755 | 452XX, 472XX, 482XX, 492XX, cool only, multi-zone | Medium | [Panther](https://pantherrvproducts.com/9430a755/) |
| Coleman-Mach 9330C755, 9530A751 | Single zone: cool only; heat pump. No model numbers given | Medium | [9330C755](https://pantherrvproducts.com/9330c755/), [9530A751](https://pantherrvproducts.com/9530a751/) |
| Coleman-Mach 8430-3861 | 8330, 8430, 7330 control boxes | Medium | [Panther](https://pantherrvproducts.com/8430-3861) |
| Furrion Chill 2021130948, 2021132273 | FACR13HESA, FACR15HESA: single zone; multi-zone | Medium, rising | [single](https://pantherrvproducts.com/fur-948/), [multi](https://pantherrvproducts.com/2021132273/) |
| GE RGREC3A, RGREC1A | GRCS13/15 and GRHS13/15 R32 units; RGREC1A is for RV-C systems | Low, rising | [3A](https://pantherrvproducts.com/rgrec3a/), [1A](https://pantherrvproducts.com/rgrec1a/) |

Conflict to settle first: one seller says [6538C3209](https://www.sprinterpartsdepot.com/products/coleman-mach-air-conditioner-control-board-6538c3209) covers 6535 to 6538 and 6636, which overlaps the three boards above.

### D. Water heater, furnace, generator

| Board | Fits | Likely searches | Source |
|---|---|---|---|
| Girard 2GWH-8 (have it; add the model) | GSWH-2 | High | [Sprinter Parts Depot](https://www.sprinterpartsdepot.com/products/girard-water-heater-controller-2gwh-8) |
| Onan 327-1413 | KY, KYD | High | [PPL](https://www.pplmotorhomes.com/parts/rv-appliances/generator/permanent-generators/permanent-generator-replacement-parts/onan-control-board-assembly-327-1413_327-1413) |
| Onan 300-5047 | HGJAA, HGJAB, HGJAC (one seller) | Medium | [FridayParts](https://www.fridayparts.com/pcb-control-board-assembly-300-5047-for-cummins-onan-generator-hgjaa-hgjab-hgjac-premium-quality-with-3-year-warranty) |
| Dinosaur 300-4902, and old part 300-3763-04 | By old part number | Medium | [Dinosaur](https://www.dinosaurelectronics.com/Onan_boards.htm) |
| Fogatti 2.01.11.0189 | "InstaShower Series"; no exact models | Medium | [Sprinter Parts Depot](https://www.sprinterpartsdepot.com/products/fogatti-control-board-for-instashower-series-2-01-11-0189) |
| Suburban 521166 | SAW6D, SAW6DE, SAW6DEL | Low | [Panther](https://pantherrvproducts.com/521166/) |
| Atwood 30621 (120V park model furnace) | AFLA35211/221/231, AFLA40211/221/231 | Low | [Panther](https://pantherrvproducts.com/30621/) |
| Dinosaur catalog names | 61571122 is D-15711; 61565022 is D-15650 | Low | [Dinosaur](https://www.dinosaurelectronics.com/Nor_boards.htm) |

## 4. Not verified: do not publish yet

Seen only in search results, or the page refused to open:

- **Generac 092234** (also 0922340SRV, 92234, 0940390SRV, 87121): sold for RV generators, but no model list found. [Parts for Techs](https://www.partsfortechs.com/92234-0922340srv-generac-generator-control-board-092234-p-103.html). Also 076009A.
- **Onan 300-5374** for HGJAB and HGJAC. This conflicts with 300-5047 above, so spec letters matter. [Parts for Techs](https://www.partsfortechs.com/asapcart/3005374a-rv-genset-control-for-onan-hgjaa-hgjab-hgjac-p-1378.html). Also 327-1413 replacing 300-5046, and A032Y912 / A030H711.
- **GE WR87X32735** for 12V fridges GPV10FGNBB and GPV10FSNSB. [Sprinter Parts Depot](https://www.sprinterpartsdepot.com/products/ge-appliances-refrigerator-control-board-kit-wr87x32735) returned 404 to my check.
- **Everchill / Furrion 10.7 cu ft**: driver B2051-001-1414 and temperature board 2023011251. [Nomadic Supply](https://nomadicsupply.com/furrion-everchill-10-7-cu-ft-12v-rv-refrigerator-compressor-driver-board-b2051-001-1414/). Everchill EV87FR: [etrailer](https://www.etrailer.com/question-877385.html).
- **Norcold 637082 and 637081** for the 2118. **Dometic 3312022.000** (CCC2). **Panther 32596** (AFM furnace).
- **Girard 1GWH7300** (older GSWH-1): the page says it is discontinued and replaced by 1GWHM7300P, and gives no models.

Searched, no board number found: Furrion FWH09A tankless main board (only the wall controller, 2021124277), Truma AquaGo, Furrion furnace, Norcold N260/N300/N305, Norcold NA8LX/NA10LX. Truma Combi numbers turned up only at UK sellers.

Not researched: Aqua-Hot, Atwood AFLD and 8940. Slide and leveling controllers are outside this tool's stated scope.

## 5. Suggested order of work

1. Items 1 to 6 in section 2 (wrong-part and safety risks).
2. Make replacement board numbers searchable, strip all maker words, treat O as zero, name Polar rows "N7", "N8", and list the real Atwood 85xx/89xx models once a source names them.
3. Section 3A, then 3B and 3C.
4. Update the page's "what it does not cover" paragraph to match.
