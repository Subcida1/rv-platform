# Duet recheck of the live batch, 2026-12-18: items still open or partly fixed

Source: Claude Duet's 9-part review "OriginRV live batch check, Dec 18, 2026" (read from live pages 02:00 to 02:15 UTC, mostly through a paraphrasing page reader). Wording below is the report's own. Severity is as the report gave it: "safety" means a safety item, "safety, medium/high" means a medium or high severity safety-type item, "high" is stated where the report said so, otherwise "unrated". Status: OPEN or PARTLY. Nothing here has been checked by this session unless marked CHECKED.

Report totals for context: 762 rows, 166 fixed (22%), 89 partly (12%), 475 open (62%), 32 can't tell (4%). Safety-severity items 36: 19 fixed, 16 partly, 1 open. Medium or high safety-type items 28: 2 fixed, 4 partly, 22 open. The report lists only the items below by name; the rest of the 475 are in Duet's own batch files, not in this report.

## Guides

### /guides/rv-air-conditioner-not-cooling
- [safety, OPEN] No step to shut off 120V (breaker, shore power, generator off) before dropping the ceiling grille, opening the shroud or cleaning coils. Only a capacitor warning that says "Disconnect the power" without naming sources. No roof-work warning for taking the unit off the roof. (Fixed in PR 27, per this session's edit.)

### /guides/rv-frame-cracks
- [safety, PARTLY] "lower it back onto the gear before anyone works under it" reads as permission to work under a trailer resting on its landing gear. Should say: chock the wheels, set rated jack stands at the frame, and never work under a trailer held only by its landing gear or jacks. (Edited in PR 27.)
- [safety, medium/high, OPEN] No chocks before uncoupling or lifting. (Edited in PR 27.)

### /guides/rv-tire-replacement
- [safety, OPEN] "six years from first mounting when you can prove it" is still there, with only Michelin's 10-year cap from the manufacture date, so a tire that sat years before mounting has no general outer limit. (Edited in PR 27.)
- [unrated, broken link claim] "#five-ten-or-twelve-years-and-what-decides-which" jump link broken after a heading rename. (Not reproduced by this session: site-wide anchor check found 0 broken.)

### /guides/rv-lithium-battery-not-charging
- [safety, PARTLY] Cold-charging rule now correct, but it is buried in a lead-in, not its own step.

### /guides/rv-heating-off-grid
- [safety, PARTLY] Unattended use of an unvented heater not covered (only sleeping); diesel heater exhaust "never ends under the RV" still missing. (Held: needs a source.)

### /guides/rv-macerator-toilet
- [safety, PARTLY] Power-off order now correct, but no "confirm the pump will not run" check.

### /guides/battery-winter-storage
- [safety, PARTLY] "do not charge a frozen battery" is in, but no "let it thaw" and no signs to look for. (This session found "Let it thaw" already in the text.)
- [safety, medium/high, OPEN] No negative-first disconnect order or eye protection. (Edited on converter page; not on this page.)

### /guides/rv-solar-basics
- [safety, PARTLY] Fusing added, but not "close to the battery".
- [safety, medium/high, OPEN] No roof-work or high-voltage series array (over 100 V DC) warning; no live-panel advice. (Held: needs a source.)

### /guides/rv-solar-not-charging
- [safety, medium/high, OPEN] No roof-work or high-voltage series array (over 100 V DC) warning; no live-panel advice. (Held: needs a source.)

### /guides/rv-outlets-not-working
- [safety, medium/high, OPEN] Hot-skin step still "UNPLUG FROM SHORE POWER IMMEDIATELY." in caps, no breaker-first order, no don't-touch-the-body line, no tester. (Edited in PR 27; no tester line added.)

### /guides/rv-roof-leak-repair
- [safety, medium/high, OPEN] Step 1 still cuts only 12V; 120V sources only in step 2. (Edited in PR 27.)

### /guides/rv-battery-not-charging
- [safety, medium/high, OPEN] No hydrogen, sparks or eye protection warning. (Edited in PR 27.)

### /guides/rv-lights-not-working
- [safety, medium/high, OPEN] Ground lead to frame test with no meter check or fused jumper. (Edited in PR 27.)

### /guides/rv-water-heater-not-heating
- [safety, medium/high, OPEN] ECO reset still doesn't say to shut off gas first (page unchanged). (Edited in PR 27.)

### /guides/rv-refrigerator-not-cooling and /guides/rv-driving-motorhome
- [safety, medium/high, OPEN] No propane-off rule at fuel stops, tunnels or ferries. (Edited in PR 27 on driving-motorhome only; fridge page not edited for this.)

### /guides/freeze-damage-triage
- [safety, medium/high, OPEN] No heater safety while thawing (tip-over, unattended, CO).

### /guides/rv-condensation-inside
- [safety, OPEN] Still never says not to heat with the range or oven. (Edited in PR 27.)
- [unrated, broken link claim] "#what-the-makers-say-to-actually-do" jump link broken. (Not reproduced.)

### /guides/rv-converter-not-charging
- [safety, OPEN] No negative-first disconnect order or eye protection. (Edited in PR 27.)

### /guides/rv-level-towing-setup
- [safety, OPEN] No chocks before uncoupling or lifting. (Edited in PR 27.)

### /guides/rv-black-tank-clogged
- [safety, OPEN] No warning against household drain cleaner. (Edited in PR 27.)

### /guides/rv-propane-detector-beeping
- [safety, OPEN] Gas test has no "unlit lighter, never a flame" method. (Held: needs a source.)

### /guides/rv-entry-steps-not-working
- [safety, OPEN] Direct battery jumper with no inline fuse. (Edited in PR 27.)
- [unrated, broken link claim] "#ground-and-the-rule-about-the-circuit" jump link broken. (Not reproduced.)

### /guides/rv-engine-overheating
- [safety, OPEN] No pull-off-safely or hazard lights step. (Edited in PR 27.)

### /guides/rv-toilet-not-flushing and /guides/rv-sewer-smell
- [safety, OPEN] Roof vent check with no ladder caution. (Edited in PR 27.)

### /guides/rv-sewer-smell
- [safety, PARTLY] Propane-leak line added but doesn't say to put out flames. (Edited in PR 27.)

### /guides/roof-snow-load
- [safety, PARTLY] Bowing roof now says get everyone out, but no follow-on step.

### /guides/tires-winter
- [safety, PARTLY] Jack stand box has no "or have a shop do it". (Edited in PR 27.)
- [unrated] Cross-page conflict: start-here and tire-replacement quote Goodyear's "operating pressure plus 25 percent" for storage, while tires-winter says "Do not over-inflate to compensate for winter" and never mentions Goodyear's figure. Pick one framing for all three pages. (Edited in PR 27.)

### /guides/rv-slide-out-not-working
- [unrated, broken link claim] "Stuck out" link to the emergency section broken. (Not reproduced.)

### /guides/rv-entry-door-wont-latch
- [unrated] House-rule word "honest" is back in new text: "the honest position is that the makers publish repairs rather than a diagnosis tree."

### /guides/rv-water-heater-anode-rod
- [unrated, OPEN] Cites Suburban for bleach sanitizing but gives no dose.

### Guides, general
- [unrated, OPEN] Stop-and-call-a-pro sections: only about 27 of 62 guides read have one, and none link /directory/. Missing on, among others: lights, battery, trailer brakes, slide-out, tank sensors, heating off-grid, level towing, propane tank, entry door, frame cracks, black tank, driving motorhome, pre-trip walkaround, generator sizing, battery disconnect, 12-volt hub, converter, generator not charging, water pump, water pressure, towing, both tire guides, fridge, solar, food storage. (PR 27 added sections to 26 guides.)
- [unrated, OPEN] Several "What are you seeing?" anchors don't match heading slugs. (Not reproduced.)
- [unrated, OPEN] Meta titles out of step with new H1s on the generator page and the black tank routine page.
- [unrated, OPEN] /guides lists 62 and leaves out Adding Solar; home page says 63 guides. (Not reproduced: all 63 guide files are linked from /guides.)
- [unrated, OPEN] Two quotes of Intellitec's 13.3 V line are not word for word.
- [unrated, OPEN, could not verify] Four Ford claims could not be checked (Ford PDFs unreadable): four-wheels-down model list, tow dolly steps and drivetrain line on rv-level-towing-setup; fuse 29 "10 A" on rv-chassis-battery-and-charging.

## Tools

### /tools/tire-date-code
- [safety, OPEN, the one fully open safety item] Still no RV-specific age guidance (yearly inspection from year 5, common 5 to 7 year replacement on trailer ST tires). Only Michelin's 10-year figure. (Edited in PR 27 with inspect from year 5 and maker limits; the 5 to 7 year figure not added.)

### /tools/shore-power-load
- [safety, PARTLY] 80 percent line is in the text (2,880 W on 30A), but the meter may still treat 3,600 W as fine, and there is no "a hot plug or cord means you are over" warning. (Held: needs a source.)

### /tools/rv-appliance-board-finder
- [safety, OPEN] Yellow powder (ammonia leak residue) sign still missing.

### /tools/rv-anode-rod
- [safety, OPEN] No warning about hot water spraying from the T&P valve when opening it.

### /tools/watts-to-amps
- [safety, medium/high, OPEN] No warning that 1,500 W at 12V is about 125 to 140 A through the inverter cables and fuse.

### /tools/solar-sizing
- [safety, medium/high, OPEN] Nothing on fusing, wire size or sealing roof holes.

### /tools/weight-calculator
- [unrated, OPEN] The whole page body is drawn by script. A real browser shows everything; plain fetchers (and possibly some crawlers and AI readers) see only the H1 and one sentence. Worth server-rendering the explanatory text for SEO.
- [unrated, OPEN] British spellings "tyre" and "licence" still there.

### /tools/state-trailer-brake-laws
- [high, OPEN] Pennsylvania "no weight threshold" row unchanged.
- [unrated, OPEN] Mississippi row talks about the page's sourcing and gives no guidance.

### /tools/snow-load
- [unrated, OPEN] Newly edited sentence "clear the snow rather than to keep measuring it" has broken grammar.

### /tools/battery-runtime
- [unrated, OPEN] Capacity label "for ONE battery" conflicts with help text telling people to enter the bank total.

### /tools/rv-converter-finder
- [safety, OPEN] Power-off before swap (listed among fixed items in part 5 as "converter finder power-off before swap"; part 5 is a fixed list, so this entry is not an open item. Kept here only as a pointer.)

## Core pages and manuals

### /parts
- [safety, OPEN] Lug nuts: now "recheck after the first short drive", no distance. Should give the re-torque schedule (for example Dexter: 10, 25 and 50 miles) and stop linking the tire-age guide here. (Edited in PR 27.)
- [safety, OPEN] Extend-a-stay: no soapy-water leak test, no "cylinder upright and outside", no warning against unvented indoor appliances. (Edited in PR 27 except the unvented indoor appliance warning.)
- [safety, OPEN] Portable heat: no CO alarm line on portable heaters. (Edited in PR 27.)
- [unrated, OPEN] Reference now says the same thing twice (new sentence plus the old run-on).

### /manuals/start-here
- [safety, OPEN] CO: symptoms added, but nothing on not going back in until the source is found, and nothing about never silencing the alarm and staying inside. (Edited in PR 27.)

### Manuals category pages
- [unrated, OPEN] Only kitchen-and-appliances has a recall line in the body; the other 7 rely on nav and footer links. The kitchen line never says the Norcold and Dometic recalls were for fire risk. (Edited in PR 27.)
- [unrated, OPEN] Pages changed after Dec 16 (kitchen recall line, Alde removed from heating) without a stamp change. (Stamps updated in PR 27 on pages rebuilt.)
- [unrated, OPEN] /manuals/brands uses a spaced hyphen as a dash ("2018-2020 - 2022-2027", Catalina Destination Series).
- [unrated, check by eye] Directory town page breadcrumbs may use a middot ("Texas . Amarillo").

### /manuals (stamps)
- [unrated, flag only] Every guide, tool and manuals page reads "Last reviewed on Dec 11, 2026" (start-here Dec 12), including pages edited on Dec 17. (Approved by T and updated on edited pages in PR 27.)

## Directory and other

### /directory Truth or Consequences page
- [unrated, OPEN] Says 2 businesses "are based in Truth or Consequences or list it among the towns they cover", but neither is based there and one lists only Las Cruces.

### /privacy
- [unrated, OPEN] "This policy describes what the site actually does; it isn't a template." (argues trust, talks about the page).

## Report's own fix list (parts 9)
1 AC power-off step and roof-work line. 2 Frame-cracks wording. 3 One tire age rule across tire-date-code, rv-tire-replacement and start-here. 4 /parts lug nut, extend-a-stay, CO on portable heat. 5 Electrical shock steps (outlets, roof leak, lights, battery hydrogen and eye protection on battery-not-charging, converter-not-charging and battery-winter-storage). 6 Propane (fuel stops on fridge and driving guides, ECO reset gas off, sewer-smell flames, condensation range and oven). 7 Tire storage pressure agreement across start-here, rv-tire-replacement and tires-winter. 8 Start-here CO. 9 Recall line on the kitchen page and one-line pointer on the other 7 manuals pages. 10 Stop-and-call sections on guides that lack one, each linking /directory/. 11 Broken jump links and 63 vs 62 count. 12 Update "Last reviewed" stamps only if T approves. 13 Remaining 475 open non-safety items by batch file (manuals category pages are 0 of 51 fixed and are the biggest untouched block).

## Confirmed fine by the report (not open)
Nevada brake row correct; 0 em or en dashes, 0 "rig"; 39 maker claims checked, 28 match, 7 fair paraphrases, 0 wrong; NDSU anode source exists.
