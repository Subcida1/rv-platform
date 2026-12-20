# Open review items, unverified pages, wording. Items whose flagged text is still on main or that name missing content. Generated 2026-12-18.

## https://originrv.com/
- [high] [consistency] Current: "11 Electrical and charging" (Browse section) | Problem: 12 guides are listed under it (Adding Solar is the 12th). The "13 Heating, cooling, and appliances" count is also 14 on the guides hub (it includes Food Storage there). The six home counts sum to 61, but 62 links are listed. | Fix: compute the counts from the lists.
- [medium] [consistency] Current: "Chassis Battery and Charging", "Engine Overheating", "Maintenance Schedule" under "Body, slides and jacks"; "Tank sensors" in the Heating blurb | Problem: these are misfiled, so visitors won't look for them there. | Fix: move Chassis Battery and Engine Overheating to a chassis/motorhome group (or Electrical and Towing), Maintenance Schedule to a general/Start group, and Tank Sensors to Water and plumbing.
- [low] [phrasing] Current: "the numbers that decide whether you are safe" (appears twice here, once on the guides hub) | Problem: it repeats, and it overpromises for guides like Food Storage and Trip Planner. | Fix: use it once, e.g. "what to check, in what order, and the readings that tell you what's wrong".

## https://originrv.com/guides/battery-winter-storage
- [medium] [link] Current: jump links "#flooded-lead-acid-batteries-charge-to-100-then-disconnect", "#agm-and-gel-batteries-the-lead-acid-rules-minus-the-watering", "#lifepo4-lithium-batteries-store-charged-per-the-maker-never-charge-near-freezing", "#rv-battery-parasitic-drain-what-quietly-empties-the-bank", "#solar-panels-and-charge-controllers-in-winter" | Problem: None of them match the current headings. | Fix: Check the ids and update the links.
- [low] [consistency] Current: "A 12 volt panel", "12 volt problems" vs "12-volt" in the caption; "100%" in headings vs "100 percent" in the body | Problem: The style is mixed. | Fix: Use "12-volt" as a modifier, and pick one percent style.

## https://originrv.com/guides/food-storage
- [high] [link] Current: (no link to /tools/food-storage) and /tools/food-storage serves this same guide (same H1, "RV Food Storage: What Goes Where in a Camper Galley") | Problem: The tool URL holds duplicate content rather than a tool, and the nav's tool list doesn't include it. Either the planned tool isn't live and the path was filled with the guide, or it is a duplicate page. Both are duplicate-content and canonical problems. | Fix: Check /tools/food-storage. If there's no tool yet, 301 it to /guides/food-storage (or noindex it, with a canonical to the guide). Link it from the guide once a real tool ships.
- [low] [consistency] Current: H1 "RV Food Storage: What Goes Where in a Camper Galley" | Problem: It is title case, while every other guide H1 uses sentence case after the colon. | Fix: "RV food storage: What goes where in a camper galley".
- [medium] [ux] Current: hub card "**45** listings **32** mobile **18** centers **5** both"; Eureka chips "143 listings, 72 mobile techs, 82 service centers" | Problem: the parts add up to more than the total (businesses that do both are counted twice), with no explanation. | Fix: show exclusive buckets ("27 come to you, 13 shop only, 5 both = 45") or add "(5 do both)".
- [low] [phrasing] Current: FAQ "Is it free to be listed? ... no middleman between you and the customer. Claim yours, and any corrections come straight to us." | Problem: switches audience from RVers to business owners mid-FAQ. | Fix: start the answer "For businesses: yes..." or move it next to the "List your RV business" form.
- [low] [consistency] Current: phones as "Call 503-581-5407" on cards, "(503) 581-5407" in region lists, and both formats mixed within New Mexico cards | Problem: source formatting leaks through. | Fix: normalise to "(503) 581-5407" everywhere.
- [low] [ux] Current: "Show more" shown after a list where all 45 (Oregon) / 25 (New Mexico) businesses already appear in the text | Problem: (verify) the button may show even when nothing is left to reveal. | Fix: hide "Show more" when the count is below the page size.

## https://originrv.com/guides/freeze-damage-triage
- [medium] [link] Current: jump links "#first-stop-the-pressure-before-it-thaws", "#the-water-heater-and-the-one-rule-that-protects-it" | Problem: They don't match the headings "It is still frozen: Stop the pressure" and "The water heater: Check it before you fire it". | Fix: Check the ids and update the links.
- [low] [consistency] Current: H1 "RV froze" vs title "RV Froze" | Problem: Inconsistent capitalization (minor). | Fix: Match the site's title-case pattern.

## https://originrv.com/guides/roof-snow-load
- [medium] [link] Current: jump links "#the-math-calculate-your-own-snow-load", "#ice-dams-target-the-eaves", "#the-seasonal-roof-pass" | Problem: They don't match the headings "Calculate your own snow load", "Ice dams at the eaves" and "Before the first snow". | Fix: Check the ids and update the links.

## https://originrv.com/guides/rv-awning-not-working
- [low] [phrasing] Current: "RV awning not working? To get it closed, use the manual method for your make." | Problem: The opening repeats the title as a search keyword. | Fix: "A stuck power awning can be closed by hand with your maker's method. If it is already in, check the travel lock and fuse before the motor."

## https://originrv.com/guides/rv-battery-disconnect
- [medium] [link] Current: jump link "#the-catch-22-in-the-maker-s-troubleshooting-table" | Problem: The heading is "The catch-22: the relay needs voltage to move". | Fix: Confirm the id.
- [low] [phrasing] Current: "The practical rule: a lit lamp proves there is 12 volts somewhere, and nothing about the battery." | Problem: Clumsy. | Fix: "A lit lamp only proves 12 volts is present somewhere on the system; it does not prove the battery is connected."
- [low] [consistency] Current: site nav "Winter guides" linking to https://originrv.com/guides/ | Problem: the nav label says winter guides but the page holds all guides (seen on the slide-out page nav). | Fix: label it "Guides".

## https://originrv.com/guides/rv-black-tank
- [low] [phrasing] Current: "Never anything that does not dissolve." / "Usually residue on the probes, not a broken part or a full tank." | Problem: Fragments. | Fix: Make them full sentences.

## https://originrv.com/guides/rv-black-tank-routine
- [low] [consistency] Current: H1 "RV black tank routines: How to dump, treat, store, and diagnose" | Problem: "routines" is plural while the title says "Routine", and the capital H after the colon breaks sentence case. | Fix: "RV black tank routine: how to dump, treat, store and diagnose".

## https://originrv.com/guides/rv-chassis-battery-and-charging
- [medium] [consistency] Current: "chassis voltage must be above 13.5 volts" vs "If it reads less than 13.3 volts, check the vehicle's charging system" | Problem: Two different thresholds for the same check. | Fix: Use one: "With the engine running, expect about 14 to 14.4 volts. Below 13.5 volts, check the charging system."
- [low] [phrasing] Current: "Provide a means of keeping the batteries charged during storage." | Problem: Stiff, manual-speak. | Fix: "Keep a battery maintainer on the chassis battery during storage."

## https://originrv.com/guides/rv-delamination
- [low] [grammar] Current: "Tramex says persistently high readings may indicate an osmotic condition, any diagnosis needs a thorough visual exam..." | Problem: comma splice. | Fix: split into two sentences.

## https://originrv.com/guides/rv-driving-motorhome
- [low] [consistency] Current: H2 "Hills: Go down in a lower gear, not on the brakes" | Problem: Capital after the colon. | Fix: "Hills: go down in a lower gear, not on the brakes".

## https://originrv.com/guides/rv-entry-door-wont-latch
- [high] [consistency] Current: opening "Slide it outward in steps of no more than one sixteenth of an inch at a time" vs step 3 "Slide the strike plate inward no more than one sixteenth of an inch at a time" | Problem: Opposite directions for overlapping symptoms (won't latch / hard to shut). The reader can't tell which way to move it. | Fix: State the rule once: "Hard to shut or won't latch: move the striker outward. Rattles, drafts or leaks at the latch: move it inward. Either way, 1/16 inch at a time."

## https://originrv.com/guides/rv-fridge-leveling
- [low] [link] Current: jump link "Yellow staining or the smell of ammonia" -&gt; #fires-are-a-separate-fault-not-a-leveling-problem | Problem: The switch-off advice for ammonia is in "When to switch the fridge off". | Fix: Point it to #when-to-switch-the-fridge-off.
- [low] [consistency] Current: "performance during travel is not usually affected" | Problem: The walkaround and driving guides say propane goes off at the tank before moving, so a fridge on LP stops while driving. | Fix: Add "Run it on 12 V DC while driving if your propane is off for travel."
- [low] [grammar] Current: "The two directions, and how much tilt each one allows Two views of the same coach." | Problem: Caption run-on. | Fix: "The two directions, and how much tilt each one allows. Two views of the same coach."
- [low] [phrasing] Current: "grossly overheated solution can throw that out as small hard particles" | Problem: Unclear. | Fix: "Overheated coolant can form solid crystals that block the tubes."

## https://originrv.com/guides/rv-furnace-carbon-monoxide
- [low] [ux] Current: "A CO alarm's service life A new alarm The date code on the back starts the clock. The replacement window..." | Problem: the diagram text comes out as a run-on paragraph in text form, so a screen reader or scraper gets nonsense. | Fix: give the diagram proper alt text or a short caption with one sentence per stage.
- [low] [phrasing] Current: "Suburban covers the heat exchanger through the third to fifth year." | Problem: unclear (does coverage end at year 3 or 5?). | Fix: "Suburban's warranty covers the heat exchanger in years three to five" or state exactly what the warranty says.

## https://originrv.com/guides/rv-generator-not-charging
- [low] [grammar] Current: "A reading of 12.0 volts is not "a bit low", it is half empty" | Problem: comma splice; also 12.0 V is a bit under half on Trojan's table (12.10 = 50%). | Fix: "A reading of 12.0 volts is not "a bit low". It is less than half charged."

## https://originrv.com/guides/rv-generator-sizing
- [medium] [link] Current: jump link "#start-here-what-the-makers-do-and-do-not-publish" and "#adding-it-up" | Problem: The headings are "Start here: nobody publishes the number you are looking for" and "Adding it up on your own coach". | Fix: Confirm the ids, or regenerate them.
- [low] [consistency] Current: "Sources" is an H3 | Problem: Most guides use H2 for Sources. | Fix: Make it H2.

## https://originrv.com/guides/rv-level-towing-setup
- [low] [phrasing] Current: "These are different numbers from different makers, and the spread is the point" | Problem: Robotic phrasing. | Fix: "The makers disagree, so treat the ball height as a starting point and let the pitch measurement in step 7 decide."

## https://originrv.com/guides/rv-leveling-jacks-not-working
- [medium] [consistency] Current: "On these jacks a 12 to 18 volt cordless or pneumatic screw gun is acceptable." vs. "No power tools on Lippert stabilizers." and "The manual says no power tool for any of its override procedures" | Problem: reads as contradictory; a reader with a Lippert system cannot tell which jacks allow a screw gun. | Fix: name the exact system and leg type the screw gun applies to in the same sentence, and repeat "never an impact driver".

## https://originrv.com/guides/rv-lights-not-working
- [medium] [ux] Current: list under "A group of lights out" runs 1, 2, then the warning box, then "1. Check the shared ground" and "2. Suspect water" | Problem: the callout breaks the ordered list, so steps 3 and 4 render as 1 and 2 and the order reads as two separate lists. | Fix: continue numbering (start="3") after the callout, or move the callout above step 1.
- [medium] [phrasing] Current: "Everything on the supply side of the light, the switch included, is limited only by the branch fuse, so that is a dead short. WFCO says the converter drops to zero volts and resumes once the short is cleared, but a short circuit is dangerous and the RV then needs inspection" | Problem: hard to parse; "limited only by the branch fuse" is jargon, and the WFCO aside undercuts the warning. | Fix: "Nothing on the supply side of the light limits current except the branch fuse, so touching it to the frame makes a dead short that can arc, melt wire and start a fire. If it happens, have the wiring inspected."

## https://originrv.com/guides/rv-macerator-toilet
- [medium] [link] Current: jump link "Tank gauge reads full and no water is added" -&gt; #tank-gauge-reads-full | Problem: No heading or id with that name is visible. | Fix: Add the id to the "Check the waste tank first" step, or point the link at #it-hums-and-the-bowl-will-not-empty. Also verify #where-this-stops-being-owner-work and #a-solid-object-in-the-macerator, which do not match the current headings.
- [low] [grammar] Current: "with a 6 foot rise the maximum that will not affect performance." | Problem: Missing word. | Fix: "...with a 6 foot rise as the most that will not affect performance."

## https://originrv.com/guides/rv-maintenance-schedule
- [low] [consistency] Current: "A Lippert axle is listed at 36,000 miles or 12 months instead" | Problem: Readers may treat 36,000 as the interval. For most RVs 12 months comes first. | Fix: Add "For most owners the 12 months arrives first, so plan on yearly either way."
- [low] [consistency] Current: table row "Monthly, with a generator" vs body "for two hours, once every four weeks" | Problem: Minor mismatch. | Fix: Use "monthly" in both.
- [low] [phrasing] Current: (repeats) "Drain any unused water from the fresh water system" and "disconnect the negative cable and check the voltage monthly", each twice in storage | Problem: The repetition makes the section longer. | Fix: State each once under storage and refer back.

## https://originrv.com/guides/rv-outlets-not-working
- [low] [phrasing] Current: "Do not assume an inverter outlet is dead because the inverter is off." | Problem: under the heading "Dead only on the inverter" this safety point is easy to miss and the logic is inverted for the heading. | Fix: move it to the safety callout: "Inverter outlets can be live with the inverter switched off (pass-through on shore) and with shore unplugged (inverter on)."

## https://originrv.com/guides/rv-solar-basics
- [low] [phrasing] Current: H1 "Adding solar to an RV" vs URL "rv-solar-basics" | Problem: There are no basics (watts, amp-hours, what a controller does). | Fix: Add a short "How RV solar works" intro (panel, controller, battery, fuse), or retitle to match.
- [low] [consistency] Current: intro "with the roof maker's fastener and sealant" vs body's Renogy well nut | Problem: The intro and body name different fasteners. | Fix: "with the fastener the bracket maker specifies and the sealant your roof maker approves."

## https://originrv.com/guides/rv-tire-replacement
- [medium] [phrasing] Current: "LT means light truck, and it belongs on the tow vehicle, not typically on the trailer, unless the replacement math is done carefully." | Problem: This hedges three ways in one sentence. | Fix: "LT means light truck. It is built for the tow vehicle. It can go on a trailer only if its load capacity at the pressure you run beats the original ST tire's (see the FAQ below)."
- [low] [phrasing] Current: "When to replace RV tires: The age rule that saves your trip" | Problem: The H1 is fine, but the title tag says "The 6 Year Rule" and the body never says "6 year rule". | Fix: Use "six-year rule" in the body once so the title and text match.

## https://originrv.com/guides/rv-trailer-wheel-bearings
- [low] [consistency] Current: "Lippert: 36,000 miles or 12 months, whichever comes first." | Problem: Readers may plan on 36,000. | Fix: Add "For most RVs, 12 months comes first."

## https://originrv.com/guides/rv-two-appliances-stopped
- [low] [phrasing] Current: "and says that if the two readings are not similar, the contactor is defective, not the generator." / "the readings should be equal" | Problem: "equal" and "not similar" used for the same test. | Fix: "If the two readings differ by more than a few volts, the switch's contactor is faulty, not the generator."

## https://originrv.com/guides/rv-water-heater-anode-rod
- [low] [phrasing] Current: "Only some water heaters take an RV water heater anode rod, so check the brand first" | Problem: Keyword-stuffed. | Fix: "Only Suburban tank heaters take an anode rod; Atwood and Dometic take a plain drain plug, and a rod damages them."

## https://originrv.com/guides/tires-winter
- [high] [consistency] Current: "Michelin says to reduce mounted tires below driving pressure, not to flat." / "Do not over-inflate to compensate for winter." | Problem: /guides/rv-tire-replacement says Michelin wants maximum sidewall pressure and Goodyear wants operating pressure plus 25 percent for storage. The two guides contradict each other on the same question. | Fix: Recheck Michelin's storage page and Goodyear's bulletin, then give one answer on both pages: follow your tire maker, the two makers differ, and reset to the placard before driving.
- [medium] [consistency] Current: "many ST tires are run at maximum cold inflation" | Problem: The same page says "The number molded on the sidewall is the maximum, not the recommendation" and "Do not over-inflate". Readers can't tell which applies. | Fix: "Some ST tire makers tell you to run their tires at the sidewall maximum cold pressure. If yours does, that is your spec. Never exceed the wheel's own rating."
- [medium] [link] Current: jump links "#pressure-the-coldest-number-is-the-one-that-matters", "#flat-spots-what-they-are-and-how-cold-changes-the-math", "#covers-breathable-fabric-beats-plastic-every-time", "#age-the-dot-code-is-the-number-that-matters" | Problem: None of them match the current headings. | Fix: Check the ids and update the links.
- [low] [grammar] Current: "Frame on jack stands with tires barely touching wood gives most of the benefit without removal." / "They hold condensation against rubber and wheel." | Problem: The first is a fragment and the second is missing articles. | Fix: "Putting the frame on jack stands, with the tires barely touching wood, gives most of the benefit without taking the tires off." / "They hold condensation against the rubber and the wheel."
- [low] [phrasing] Current: "Snow sitting on the roof is a weight question rather than a tire one, and that is" | Problem: The sentence trails off into a link. | Fix: "Snow on the roof is a weight problem too: see [roof snow load](/guides/roof-snow-load)."

## https://originrv.com/guides/trailer-brakes-required
- [medium] [consistency] Current: FAQ "hold the manual control full left" vs body "hold the manual control fully" | Problem: two different instructions for the same step. | Fix: use one wording in both places ("slide the manual control all the way").
- [low] [phrasing] Current: "so finding a scale is not the hard part" and later "so finding one is not the hard part." | Problem: repeated sentence. | Fix: keep one.

## https://originrv.com/guides/winterize-plumbing
- [low] [grammar] Current: "Both is best: blow out first, then run antifreeze." | Problem: Subject and verb don't agree. (The extractor gave this line two ways, so check the live text.) | Fix: "Using both is best: blow out first, then run antifreeze."
- [low] [grammar] Current: "Set the pressure your manual specifies." / "it risks lines, seals and tank." | Problem: Both sentences are missing words. | Fix: "Set the regulator to the pressure your manual gives." / "it risks the lines, seals and tank."
- [low] [consistency] Current: sulfur fix "about six ounces of household bleach per 10 gallons ... left a few days" vs "Do not go stronger for routine sanitizing; it risks lines, seals and tank." | Problem: The stronger dose sitting for days seems to contradict the warning right before it. | Fix: Say it is a one-time treatment for the smell only, not routine, and say where the figure comes from.

## https://originrv.com/tools/rv-anode-rod
- [low] [phrasing] Current: "flushes out the loose sediment naturally through the drain hole without needing to force high-pressure wands inside." | Problem: Robotic ("naturally", "force high-pressure wands"), and it contradicts the Dometic manual cited in the sources, which describes a flushing tool. | Fix: "flushes loose sediment out through the drain. A flushing wand on a hose reaches what the inlet pressure misses."
- [low] [ux] Current: "The questions go in order. Nothing is sent anywhere." (appears twice) | Problem: The same line shows above and below the tool. | Fix: Keep one.

## https://originrv.com/tools/rv-appliance-board-finder
- [medium] [consistency] Current: "it is what fails when a fridge goes warm on both gas and electric power, when it works on one and not the other" vs "A fridge that works on gas but not on electric, or the other way round, has a fault on one side of the board rather than in it" | Problem: The first says the board is the cause when one mode fails. The second says that symptom points away from the board. | Fix: Drop "when it works on one and not the other" from the first paragraph. Make the second say: "If only one mode fails, check that side first (the heating element or 120V supply for electric; the burner, igniter and gas supply for gas) before replacing the board."
- [low] [consistency] Current: "ignitor" (body) vs "the control boards and igniters" (link text) | Problem: Two spellings on one page. | Fix: Pick one ("igniter" is more common in RV manuals) and use it site-wide.
- [low] [phrasing] Current: "An air conditioner not cooling is the same split on the roof unit" | Problem: The link is a stretch (an AC has no board-vs-cooling split like this). | Fix: Replace it with links to the furnace and water heater guides, which use the ignitor boards this tool covers.

## https://originrv.com/tools/rv-converter-finder
- [medium] [phrasing] Current: "All three charts are read, two of them automatically and one by hand." ... "All three maker charts are read. The two HTML charts are parsed automatically; WFCO's is a PDF that cannot be read automatically..." | Problem: The same explanation appears twice in back-to-back paragraphs. "Parsed" and "HTML charts" are site-build jargon. | Fix: Keep one short paragraph: "The Progressive Dynamics and PowerMax charts are included in full. From WFCO's chart, the Magnetek 6300, 7300 and 8300 rows are included; for anything else, open WFCO's chart (linked below)."
- [low] [consistency] Current: H1 "RV converter and power-center finder" vs body "power center" | Problem: Hyphenated in one place, not in the other. | Fix: Use "power center" throughout.
- [low] [phrasing] Current: "Progressive Dynamics' own replacement for lead-acid or AGM batteries and for lithium, Iota, Parallax, WFCO, PowerMax and its own older series included" | Problem: Garbled list that mixes battery types and brands. | Fix: "its replacement for each model, in lead-acid/AGM and lithium versions, covering Iota, Parallax, WFCO, PowerMax and its own older series."

## https://originrv.com/tools/shore-power-load
- [medium] [phrasing] Current: "Ask The RV Engineer prints the same figure on its own air conditioner rows and warns in the same article that motor loads generally start at two to three times their running watts, so a unit at the top of that range asks for more than the arithmetic here carries: the rows use 2x." | Problem: Long, about the source, hard to follow. | Fix: "An air conditioner draws about two to three times its running watts for a few seconds when the compressor starts. This tool uses 2x, so an older or hard-starting unit may need more."

## https://originrv.com/tools/state-trailer-brake-laws
- [low] [consistency] Current: "Oregon, Kansas, Utah, Wyoming and Missouri set no trailer weight threshold in their own codes" | Problem: The table also lists Kentucky and Pennsylvania as having no weight threshold, but the intro leaves them out. | Fix: Add Kentucky (and Pennsylvania, if it stays after verification) to the sentence.
- [low] [phrasing] Current: "each state's rule appears below it, with the lowest weight figure on the route named" | Problem: "named" at the end is awkward. | Fix: "each state's rule appears below, and the lowest threshold on the route is highlighted."

## https://originrv.com/tools/tire-date-code
- [low] [phrasing] Current: "So 0308 is the third week of 2008, and 3107 is the thirty-first week of 2007." | Problem: both examples are already given just above (NHTSA's 0308 and the 3107 line); repeated a third time. | Fix: keep one sentence with both examples.

