# Open review items, verified pages, wording. Items whose flagged text is still on main or that name missing content. Generated 2026-12-18.

## https://originrv.com/about
- [medium] [grammar] Current: "Every tool on OriginRV was made because it was a real question or issue" | Problem: a tool is not a question. | Fix: "Every tool on OriginRV started as a real question I had on the road, and all of them are free."
- [medium] [phrasing] Current: "allowing users to easily locate, identify and find information on nearly any RV part you can imagine" | Problem: it's a run-on, switches from "users" to "you", repeats itself (locate/find) and ends on a sales phrase. | Fix: "The parts reference names every RV component by system and says what each one does."
- [low] [phrasing] Current: "The weight calculator is a tool I used myself to figure out just how the weight was situated in my setup" | Problem: it's wordy and vague. | Fix: "I built the weight calculator to check how my trailer's load was balanced."

## https://originrv.com/guides
- [high] [link] Current: (missing) | Problem: "Adding Solar" (/guides/rv-solar-basics) is on the home page's browse list and linked from start-here, but it isn't on the guides hub. | Fix: add it under Electrical and charging.
- [medium] [consistency] Current: "Food Storage: What Goes Where" filed under Heating, cooling, and appliances | Problem: it's not a fault guide, and it isn't in that group on the home page. | Fix: move it to a "Living in your RV" or "Planning" group, or under Kitchen.
- [medium] [consistency] Current: "Chassis Battery and Charging", "Engine Overheating", "Maintenance Schedule" under Body, slides and jacks; "RV Tank Sensors Reading Wrong" under Heating, cooling, and appliances; "Winterize Your Plumbing" under Water and plumbing, not Winter storage | Problem: these are misfiled. | Fix: add a "Motorhome chassis" group (chassis battery, overheating), put Maintenance Schedule in Start here or Tires and towing, move tank sensors to Water and plumbing, and list winterizing under Winter storage.
- [medium] [consistency] Current: "Black Tank" ("Dump it, treat it, keep it"), "Black Tank Routine" ("Dump, treat, store, diagnose"), "Black Tank Clogged" | Problem: two near-duplicate guides with near-identical descriptions; visitors can't tell which to open, and they compete in search. | Fix: merge Black Tank and Black Tank Routine, or retitle one (e.g. "Black tank: first-time setup" vs "Black tank: weekly routine").

## https://originrv.com/guides/rv-black-tank-clogged
- [low] [phrasing] Current: "Thetford says enzymes stop working in cold and are overpowered by odor in heat" | Problem: "Overpowered by odor" doesn't make sense. | Fix: Restate Thetford's point plainly, e.g. "enzymes slow down in cold, and in heat odor builds faster than they can work."
- [low] [phrasing] Current: "Can injure you Keep your face away" | Problem: The callout label runs into the sentence in page text (no punctuation). It's probably styled, but screen readers and snippets read it as one line. | Fix: End the label with a colon or period in the markup.
- [low] [ux] Current: "Check the tank vent" | Problem: The vent check is quick and free but comes after the full fill-and-soak routine. A slow dump caused by the vent would make the reader repeat soaks for nothing. | Fix: Add a line near the top: "If the dump is slow but the tank isn't mounded, try the vent check first."

## https://originrv.com/guides/rv-furnace-not-working
- [low] [phrasing] Current: "They are made inside the furnace with power on"; "so a burner the board keeps lit is being sensed" | Problem: awkward. | Fix: "These measurements are taken inside the furnace with power on"; "if the board keeps the burner lit, it is sensing the flame."

## https://originrv.com/guides/rv-propane-furnace-wont-light
- [low] [phrasing] Current: "Put out any flame, do not touch a switch, a phone or an appliance, get everyone out," and later "Put out any flame, do not operate switches, appliances or a phone, get everyone out," | Problem: the same instruction appears twice in slightly different words. | Fix: keep one version and link to it.

## https://originrv.com/guides/rv-refrigerator-not-cooling
- [medium] [link] Current: jump links "#the-free-checks-for-an-rv-fridge-that-is-not-cooling", "#confirm-the-heat-source-is-actually-firing", "#the-expensive-failure-the-ammonia-cooling-unit", "#s-12-volt-compressor-refrigerators-the-modern-alternative", "#rv-fridge-power-draw-why-the-mode-matters" | Problem: None of them match the headings ("Free checks for an absorption fridge", "Is the heat source working?", and so on), and one has a stray "s-" prefix. | Fix: Check the ids and point each link at its heading's real id.
- [low] [phrasing] Current: "suits off-grid owners with the battery or solar to feed it" / "The running draw times the hours it actually runs." | Problem: Both read as fragments. | Fix: "suits owners who camp off grid and have the battery and solar to run it." / "Daily use is the running draw multiplied by the hours it actually runs."
- [low] [consistency] Current: H1 "RV refrigerator not cooling: The complete troubleshooting guide" vs title "RV Fridge Not Cooling: Absorption vs Compressor Fridge" | Problem: The H1 and title use different names and different angles. | Fix: Line them up, e.g. title "RV Fridge Not Cooling: Absorption and Compressor Troubleshooting".

## https://originrv.com/guides/rv-slide-out-not-working
- [low] [phrasing] Current: intro "For an RV slide-out not working, check for an obstruction..." | Problem: dangling, keyword-stuffed opening. | Fix: "If the slide-out will not move, first check for something in its way..."

## https://originrv.com/guides/rv-water-heater-not-heating
- [low] [grammar] Current: "Dry-fire: an empty tank burns out the electric element in seconds: confirm the tank is full" | Problem: Two colons in one sentence. | Fix: "Dry-fire: an empty tank burns out the electric element in seconds. Confirm the tank is full..."
- [low] [phrasing] Current: "about 10 ohms at the 1400 W Dometic sizes the wiring for" | Problem: Hard to parse. | Fix: "about 10 ohms for a 1400 W element, the size Dometic wires for."
- [low] [consistency] Current: "Furrion limits compressed air to 50 PSI" | Problem: The winterizing guide says to start at 30 psi when the limit is unknown. Also "PSI" here, "psi" elsewhere. | Fix: Use lowercase "psi", and add "and never more than your RV's own limit" so the two pages agree.

## https://originrv.com/tools
- [medium] [ux] Current: group tags "Tires &amp; fuel" (Fuel Cost, Tire Date Code), "Towing &amp; weight" (Roof Snow Load), "Finders" (Recall Lookup only), while the Converter, Board, Valve, Anode and Filter finders sit under Electrical or Water | Problem: the grouping is inconsistent, and the cards aren't ordered by group (Fuel, Watts, Shore, Solar, Loan, Weight...). | Fix: group by job: Electrical (watts/amps, shore load, solar, battery runtime), Towing and weight (weight, brake laws, tire date), Parts finders (converter, board, valve, anode, filter), Planning (fuel, loan, recall, snow load). Show the cards under group headings.

## https://originrv.com/tools/battery-runtime
- [medium] [ux] Current: "the sizing formula this tool follows" (per fetch; the formula itself is never written out) | Problem: the method is not shown, so readers cannot check the answer. | Fix: add one line: "Hours = amp-hours x usable share x battery volts / watts. With an inverter, divide by 0.88."
- [medium] [ux] Current: "printed on the battery label as Ah, for ONE battery." with wiring option "One 12 V battery, or several in parallel" | Problem: the fetched text shows no field for how many batteries are in parallel; if there is none, a reader with four batteries has nowhere to say so. (Could not confirm visually: no screenshot possible.) | Fix: confirm a battery-count field exists and is labeled "Number of batteries"; if not, add it, or change the label to "total amp-hours of the bank".

## https://originrv.com/tools/fuel-cost
- [low] [phrasing] Current: "Fuel price pointers: AAA and the EIA, checked at each pass." | Problem: "at each pass" is internal jargon. | Fix: "Fuel price sources: AAA and the EIA."
- [low] [phrasing] Current: "Camper Smarts, article updated September 2026" (stated three times) | Problem: repetitive. | Fix: give the date once, in Sources.

## https://originrv.com/tools/rv-loan
- [medium] [consistency] Current: "A score below 580 may not qualify for RV financing at all, and rates climb fast below it." | Problem: contradicts the lender table on the same page (GreatRVLoan minimum 550, Southeast Financial 575); "rates climb fast below it" also makes little sense right after "may not qualify". | Fix: "Below 580, few lenders will finance an RV, and those that do charge much higher rates."
- [low] [phrasing] Current: "a 50,000 dollar loan at 7.99 percent costs about 1,014 a month over 5 years and 10,815 in interest" | Problem: the dollar amounts have no units, so it reads oddly. | Fix: "a $50,000 loan at 7.99% costs about $1,014 a month over 5 years and $10,815 in interest".

## https://originrv.com/tools/rv-recall-lookup
- [low] [phrasing] Current: "This is the fact that makes a plain RV VIN lookup unreliable, and it is worth two minutes before you use the tool." and "It is not a fringe concern." | Problem: Filler and argumentative. | Fix: Delete both sentences. The surrounding paragraphs make the point.
- [low] [consistency] Current: "the source of the snapshot below" (Sources list) | Problem: The snapshot is above the Sources list, not below it. | Fix: "the source of the Canadian snapshot above."

## https://originrv.com/tools/rv-water-filter
- [medium] [phrasing] Current: "The inline filters in this tool's record", "Cartridges the record lists", "the record's rule says exactly that" | Problem: "The record" is internal jargon a reader won't understand, and it writes about the tool. | Fix: Use "This tool covers..." once, then "Cartridges in this format:".
- [low] [consistency] Current: "close enough that the two engage part way and then cross" vs "and the two threads never screw together" | Problem: The page says the threads partly engage, then says they never screw together. | Fix: "...the two threads can start but will not seal; never force one onto the other."
- [low] [consistency] Current: Big Blue "4.5 inches by 9 7/8 inches, or 9.84 by 4.50 inches" | Problem: The second figure flips to length by diameter, unlike every other format. | Fix: "or 4.50 by 9.84 inches".
- [low] [phrasing] Current: "A 20 inch cartridge never goes in a 10 inch housing: the nominal length is the housing size, not a cartridge that fits any bowl." | Problem: The second clause doesn't parse. | Fix: "A 20 inch cartridge never fits a 10 inch housing. The nominal length names the housing it fits."
- [low] [link] Current: Sources "http://www.ntsupply.com/files/products/CBSeries.pdf" and an m.media-amazon.com PDF | Problem: One link isn't https, and one goes to a retailer's file host, not the maker. | Fix: Link the https or maker-hosted copy where one exists.

## https://originrv.com/tools/solar-sizing
- [low] [phrasing] Current: "Renogy suggests sizing for 2 to 3 days without sun in sunny areas." | Problem: reads as if sunny areas need more days; cloudy areas need more. | Fix: "Renogy suggests planning for 2 to 3 days without sun, and more in cloudy regions."
- [low] [link] Current: "NREL's PVWatts calculator" linked to https://pvwatts.nlr.gov/ | Problem: the text says NREL but the host is nlr.gov. | Fix: confirm the link resolves and match the lab name in the text to the current one.

