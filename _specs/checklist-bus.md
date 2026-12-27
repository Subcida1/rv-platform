# Converted buses across the site (2026-12-27)

T, 2026-12-27: buses should be covered wherever the site asks for an RV type, with a checklist of their own.

## Where the site asks for a type
- 15 checklists: "Converted bus" added, tags `bus motorhome bigmotor wheels road`. Steps that are wrong for a bus carry `!bus` and have a bus version beside them (inspection, cold-living, winterize). `delivery` is about dealer handover, so it points to `checklists/bus` instead.
- `checklists/bus`: only what is different about a bus. Sources are in the JSON and shown on the page.
- Parts filter: a bus shows whatever a Class A, B or C can have (rule in `assets/js/parts.js`, no data change).
- Fuel cost: 6 to 7 MPG, the Department of Energy's 6.6 school bus average rounded down and up.
- Towing calculator and tire pressure: the motorhome choice now says "or bus". The math is the same. 10R22.5 and 11R22.5 are not in the tire table yet.
- Recall lookup: Blue Bird, IC Bus and Thomas Built Buses, spelled as NHTSA files them (Thomas under three spellings). NHTSA also files some 2005 buses under "IC", left out because it would match any make starting with IC.
- My RV: not done here. Three open PRs (140 to 142) rewrite it. When it is done, add `bus` to TYPEWORDS in `myrv.js` before adding any bus-only step to monthly, quarterly or yearly, or every type will show "If you have bus".
- RV specs and the maker pages: factory models only, so no bus choice.

## Left out for want of a source
- Roof raise and structural cutting: how to do it safely.
- Seats and seat belts added after the seats came out.
- How many ways out a finished bus must have.
- Lithium, solar and 120 volt wiring standards for a bus build.
- Which campground chains refuse buses. Only forum counts found.
- Hydraulic brakes: only the pedal hold from the Virginia school bus manual. No maker's own check found.
- Whether the Department of Energy's 6.6 MPG is per gallon of gasoline or a gasoline equivalent. The table only says "mpg Gasoline", and the page says so.
