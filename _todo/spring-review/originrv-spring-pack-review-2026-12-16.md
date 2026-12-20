# OriginRV spring pack review, 2026-12-16: full list

Source: the spring pack sent to this session by session_019e4mnkCUz8i28kF4vvZGY5, in 4 parts, on 2026-12-16. Each part was saved verbatim with the envelope's 4-space indent removed. The per-part files are in OriginRV/Research/originrv-spring-pack-review-2026-12-16-parts/. This file joins parts 1 to 4 in order.

Totals, checked by grep: 81 issues (66 page-table rows, 8 site items W01 to W12, 7 plan items P01), 18 safety, 8 files (summary, site items, gaps, and five page reviews).
Status: review only. The pack says its source is a local branch, content/spring-startup-guide at 9fb0ee4b7, not pushed and not live. Nothing here is committed or changed on the site.
Caveat: every rewrite changes sourced text, so each page needs new claim records and an independent review before it can publish. Merge with the laptop drafts (bypass page, AC cover, propane fix) first.

---

SPRING PACK, part 1 of 4 (about 90 KB total, 81 issues, 18 safety)

===== FILE: summary.md =====

# OriginRV spring pack review, 2026-12-16

Reviewed: the spring pack pasted from rv-platform branch content/spring-startup-guide at 9fb0ee4b7 (local, not pushed, not live). Every page item (P02 to P06) and site item (W01 to W12) was read in full, plus the plan (P01). The manifest, review trail and board records were read as context only. Not read: T's laptop drafts (bypass page, AC cover, propane fix). Nothing was committed, pushed or posted.

## The three most important fixes

1. **Propane leak test runs on a dry system.** The leak test page never says to open the tank valve before soaping the fittings, or to turn the appliances off first, and the de-winterize page says to "check the tank, then test the furnace" without linking the leak test at all. A reader can pass a test that could not show a leak, then light the furnace. Fixed in `rv-propane-leak-test.md` and `de-winterize-rv.md`, with Dometic's and Safe-T-Alert's gas-smell steps on the page instead of "follow the label".
2. **No alarm checks anywhere in the spring set.** Smoke, LP and CO alarms are not tested or date-checked on any of the five pages. Added to the hub, de-winterize and propane pages, sourced to the US Fire Administration (smoke, monthly test, 10-year life) and the Safe-T-Alert manual (LP and CO, test after storage, five-year life).
3. **Water heater and battery steps in the wrong order.** De-winterize puts the heater bypass step after flushing with no "drain plug back in first" and no "keep gas and electric off until full", and its battery step says "reconnect, then rest and read" followed by "disconnect every load". Both rewritten into one clear sequence.

## Issues by page

| Page or item | Issues | Safety | File |
|---|---:|---:|---|
| spring-rv-checklist (hub) | 14 | 3 | spring-rv-checklist.md |
| de-winterize-rv | 16 | 6 | de-winterize-rv.md |
| rv-roof-inspection | 12 | 1 | rv-roof-inspection.md |
| rv-hail-and-storm-safety | 13 | 5 | rv-hail-and-storm-safety.md |
| rv-propane-leak-test | 11 | 3 | rv-propane-leak-test.md |
| Plan (P01) | 7 | 0 | site-items.md |
| Site changes (W01 to W12) | 8 | 0 | site-items.md |
| **Total** | **81** | **18** | |

## Top gaps

- Fresh tank sanitizing: now on de-winterize with figures; worth its own page if OpenSEO shows the volume.
- Rodents and nests: CDC cleanup added now; the full pest page could move up from June to March.
- Trailer brake and breakaway check: the site only has the legal page.
- Motorhome engine and generator startup: wave 2.
- Live pages the hub links to that carry Dec 16 safety flags: rv-water-heater-anode-rod (no refill before power), rv-sewer-smell (no propane warning), rv-tire-replacement (no outer age limit), tools/tire-date-code (pre-2000 tires), battery-winter-storage (cable order, frozen battery). Fix these before the hub publishes, since it sends readers straight to them.

Full list with page assignments: gaps.md.

## New sources checked on Dec 16

CDC rodent cleanup; PHMSA "Is Your Cylinder Safe to Fill?"; NHTSA Tires; US Fire Administration smoke alarms; NWS lightning tips; Ready.gov Floods; Dometic support "Gas smell"; Safe-T-Alert 25-741 manual (Forest River copy); San Antonio Metropolitan Health District fresh tank guide. Ready.gov Tornadoes did not load; the tornado lines keep only claims already recorded in the manifest.

## Before anything ships

- Every rewrite changes sourced text, so each page needs new claim records and an independent review under the site's own rule. These rewrites have not been reviewed by anyone else.
- Merge with T's laptop drafts (bypass page, AC cover in the hub, propane fix) before review.
- Labelled "OriginRV's view" lines are unsourced by design; the reviewer can cut any that should not stand on the site's own word.
- Brand check run on every file here: no em or en dashes, no middots, no "rig". Every guide and tool link points to a page in the branch's own lists.


===== FILE: site-items.md =====

# Review: plan (P01) and site changes (W01 to W12)

## P01, spring program plan (7 issues)

1. **Verified status will lapse.** Section 5 marks all five pages "verified after independent review". Every rewrite in this folder changes sourced text, so each page needs new claim records and a fresh independent review before it can publish. The rewrites here were not reviewed by anyone else.
2. **Water ownership.** The topic map says fresh water de-winterizing is "covered" by the winterize-plumbing spring section. With the rewrite, `de-winterize-rv` holds the sanitize steps. Point the hub and the map at it, and keep winterize-plumbing's spring section as the short version.
3. **Alarms are missing from the map.** Smoke, LP and CO alarm testing and replacement are not a row in section 4. They are now in the hub, de-winterize and propane rewrites. Add a "Safety alarms" row.
4. **Rodents.** The map puts rodents in the September pipeline by search volume, but spring is when owners find the droppings and chewed wire. The rewrites add a short sourced CDC cleanup step now; the full page can stay on the 2027-06-01 date.
5. **Topics with no row:** fresh tank sanitizing, fire extinguisher, brake and breakaway test, lightning, insurance after storage cover, first-trip shakedown, campground water hookup (pressure regulator, drinking water hose). See gaps.md for where each goes.
6. **Stale count.** Section 8 says the homepage ItemList has 80 items (16 tools, 64 guides). W02 on the same branch has 84 (16 tools, 68 guides). Update the plan line.
7. **Wording.** Section 2 point 5 and section 9 item 3 discuss "rv storage" at 49,500 a month. Recommendation to leave it to the directory is sound; no change.

## W items (8 issues)

| Item | Issue | Fix |
|---|---|---|
| W01 hub group note | "Bring the RV out of storage in order, then check the roof, the propane and the storm damage" has no full stop and "the storm damage" assumes there is some. | "Bring the RV out of storage in order, then check the roof, the propane and any storm damage." |
| W01 vs W02 | Hub card title "De-winterize Your RV"; homepage ItemList and page H1 "How to De-winterize an RV". | Use one name in both. Suggest "How to De-winterize an RV". |
| W02 homepage line 167 | "the numbers that decide whether you are safe" argues for the page rather than stating what it is. Pre-existing, not spring. | "each one a checklist: what to check, in what order, and the numbers to check against." |
| W12 roof block | "Once the walk finds water" implies walking the roof. | "Once the inspection finds water, the leak repair guide takes over." |
| W12 hail block | "the roof walk is the next check". | "After a storm, the roof check comes next." |
| W12 propane block | "why" mentions the furnace guides, but neither link is a furnace guide. | "A leak check leads to the detector signals and the heating manuals." Or swap the manuals link for `guides/rv-propane-furnace-wont-light`. |
| W12 | No block for de-winterize-rv. | Suggested block in de-winterize-rv.md. |
| Anchors | The roof rewrite removes `#seams-joints-and-sealant`, `#attachments-where-sealant-is-used` and `#roof-vents`. | Grep the repo for those anchors before shipping. Nothing in this pack links to them. |

No problems found in W03 to W11 (manual link lines, data entries, icons, scripts).


===== FILE: gaps.md =====

# Spring RV coverage: gaps and where each one belongs

Scope: everything an RV owner deals with from February to May, checked against the five spring pages, the plan's topic map and the guide list on the branch. "Added" means one of the rewrites in this folder now covers it. Links are only to pages that exist on the branch.

## Closed by the rewrites in this folder

| Topic | Now on | Source |
|---|---|---|
| Smoke, LP and CO alarm test and replacement | hub, de-winterize, propane | USFA, Safe-T-Alert manual |
| Leak test before lighting, tank valve open, every appliance off | de-winterize, propane | Jayco (method), OriginRV's view (order) |
| What to do when you smell gas or the LP alarm sounds | propane | Dometic, Safe-T-Alert |
| Propane cylinder 12-year requalification and damage | hub, de-winterize, propane | PHMSA |
| Water heater: switches off, plug in, out of bypass, fill until no air, then power | hub, de-winterize | Suburban, Keystone |
| Fresh tank sanitizing amounts and times | de-winterize | San Antonio Metro Health, Keystone |
| Leak check under pressure (pump cycling), filter cartridge, outside shower and ice maker lines | de-winterize, hub | OriginRV's view |
| Mice droppings cleanup | hub, de-winterize | CDC |
| Nests in appliance vents before lighting | hub, de-winterize | OriginRV's view |
| Battery read-then-reconnect order, eye protection, frozen battery | de-winterize, hub | Trojan, OriginRV's view |
| Tire pressure from the maker's label, not the sidewall | hub, de-winterize | NHTSA |
| Brake test and breakaway pin test | hub, de-winterize | OriginRV's view |
| Lights, coupler and chains | hub, de-winterize | OriginRV's view |
| Fire extinguisher gauge | hub | OriginRV's view |
| Registration, insurance after storage cover, recall lookup | hub, de-winterize | OriginRV's view, links the recall tool |
| Lightning shelter | hub, hail page | NWS |
| Where not to park in flood season | hail page | Ready.gov, OriginRV's view |
| After hail: vents, skylights, AC shroud, solar, photos, insurance | hail page | Keystone (warranty), OriginRV's view |
| Roof type, ladder-first, skylights, mounts, soft spots | roof page | Keystone, Dicor, OriginRV's view |
| Short first trip (shakedown) | hub, de-winterize | OriginRV's view |

## Still open: sections to add to existing pages

Ordered by safety first, then search interest.

1. **rv-water-heater-anode-rod** (live): add "refill until a hot tap runs with no air before power or gas". Flagged safety on Dec 16 (findings-F). The spring hub links straight to it.
2. **tools/rv-anode-rod** (live): same refill gap, plus turn off gas and pump before draining (findings-D).
3. **rv-sewer-smell** (live): add a propane warning at the top; the odorant smells like sewer gas (findings-H, high). The de-winterize page links its trap section.
4. **rv-tire-replacement** (live): add the outer age limit from the date code, so it agrees with the Goodyear six-year line on de-winterize (findings-I).
5. **tools/tire-date-code** (live): a three-digit code means a tire made before 2000; say replace it (findings-C).
6. **battery-winter-storage** (live): spring reconnect section (plan wave 2), the unsourced solar sentence (plan section 10), cable order and frozen battery warning (findings-I).
7. **rv-air-conditioner-not-cooling**: a spring startup section: cover off, filter, shroud check, test on a mild day, roof safety for coil work (findings-H). The laptop AC cover draft belongs here or in the hub.
8. **rv-refrigerator-not-cooling**: spring start (run a day before loading), ammonia smell or yellow residue means stop, and a recall check, since several absorption fridges have fire recalls (findings-B, D).
9. **rv-slide-out-not-working** and **rv-slide-out-leaking**: spring run-in, seal care, and the maker's lubricant; never stand on the slide roof (findings-G).
10. **rv-awning-not-working**: spring open-and-dry check, mildew on the fabric, generic close steps for other makers (findings-F).
11. **rv-water-pressure**: at the first campground, use a pressure regulator and a drinking water hose. Good fit for spring travel.
12. **rv-black-tank-routine**: check the sewer hose for cracks before the first trip.
13. **rv-pre-trip-walkaround**: breakaway cable before chains, alarms tested after storage (findings-F facts line).
14. **rv-driving-motorhome** and **rv-towing-trailer**: spring wind; a high-profile vehicle in crosswinds, when to pull over. Needs a source (NHTSA or a chassis maker).
15. **rv-condensation-inside**: musty smell and mold after storage, ventilate, find the water source.
16. **winterize-plumbing**: add a "when to call a technician" stop line for spring (findings-I).

## Still open: new pages worth building

| Page (suggested slug) | Why | Priority |
|---|---|---|
| How to sanitize an RV fresh water tank (`sanitize-rv-water-tank`) | A steady year-round query, likely larger than "de-winterize rv"; not measured in the plan. Measure in OpenSEO first. The de-winterize steps can seed it. | High, if volume confirms |
| RV water heater bypass (laptop draft) | Already drafted on T's laptop, partly sourced (B14). Finish and review. | High |
| Mice and pests in an RV (`rv-mice-and-pests`) | Plan has it for 2027-06-01 by search peak. Spring is when owners find the damage. Wasps and nests in vents belong on it. | Medium; consider moving to March |
| Trailer brake and breakaway check (`trailer-brake-check`) | The site only has the legal page. Adjusting electric brakes, magnets, the breakaway battery and the controller gain are not covered. Needs Dexter or Lippert manuals. | Medium |
| Motorhome spring startup (engine, chassis, generator) | Plan wave 2. Fluids, belts, hoses, wipers, chassis brakes, mice in the air filter, generator exercise and oil. | Medium |
| RV generator service | Plan pipeline, 2027-06-01. | Pipeline |
| Roof sealant and cleaning | Plan pipeline, 2027-03-31, 12,100 a month. | Pipeline, high volume |
| Printable spring checklist | Plan wave 3. Wait until the hub verifies. | Low |
| Campground season and reservations | Plan wave 3. Thin on RV maintenance value. | Low |

## Considered and left out

- **Pollen and allergens.** A real spring nuisance (filters, vents), but nothing RV-specific beyond the AC filter line already added. No page.
- **Tornado shelters by state, or campgrounds with shelters.** No reliable source to cite.
- **Hail insurance claim steps.** Policies differ too much to write steps; the hail page now says "photograph, check your policy" and stops there.


===== FILE: spring-rv-checklist.md =====

# Review: guides/spring-rv-checklist.html (hub)

Source reviewed: pack item P02 (branch content/spring-startup-guide at 9fb0ee4b7). Not live.

## Issues found (14)

| # | Kind | Where | Issue | Fix |
|---|---|---|---|---|
| 1 | Safety | Whole page | The page is called a checklist but holds no checks, only links. A reader never sees "refill the water heater before power" or "leak test propane before lighting anything". | Each section now opens with the checks themselves, then links. |
| 2 | Safety | Power and propane | No smoke, CO or LP alarm test anywhere on the hub. These are the most important spring checks. | New "Alarms and fire safety" block with sourced test and replacement rules. |
| 3 | Safety | Water and waste | Water heater line only covers the anode rod. Nothing about bypass, refill and air before power. | Water heater line now states the refill rule (Suburban). |
| 4 | Accuracy | Lede vs sections | Lede order (roof, water, power, appliances, tires, trip) differs from the de-winterize order (look, water, power, propane, tires, trip) and from the page's own sections. | One order across both pages. |
| 5 | Accuracy | Fresh water | Links to the winterize-plumbing spring section, not to the new de-winterize page that now owns the water steps. | Points to de-winterize first. |
| 6 | Accuracy | Brakes | Links only to the legal "when brakes are required" page. Nothing on testing brakes or the breakaway switch. | Adds the brake and breakaway test (OriginRV's view), keeps the legal link. |
| 7 | Gap | Pests | No mice, droppings or nest check, though spring is when owners find them. | New check with the CDC cleanup rule. |
| 8 | Gap | Propane | No cylinder date or condition check. | Adds the PHMSA 12-year requalification rule. |
| 9 | Gap | Tires | Pressure source not stated; readers use the sidewall number. | Adds NHTSA: cold pressure, the placard figure, not the sidewall. |
| 10 | Gap | Appliances | No AC cover, filter or generator oil check. | Adds them, labelled OriginRV's view where unsourced. |
| 11 | Gap | Paperwork | No registration, insurance or recall check. | Adds a short block, links the recall lookup tool. |
| 12 | Gap | Weather | Only a link. No lightning or alert advice. | Adds NWS lightning shelter rule and alerts. |
| 13 | Clarity | Solar line | "Adding solar to an RV" is an install guide, not a spring check. | Replaced with the solar-not-charging page and the reconnect order. |
| 14 | Pack | B14 | A laptop draft folds AC cover points into this page. Not read here. | Merge the laptop AC cover text into "Appliances" below, keep whichever is sourced. |

## Improved page body, ready to paste

Replace everything between `&lt;main id="main"&gt;` and `&lt;/main&gt;`. Head, nav and footer are unchanged. Update the title and meta description only if you want; suggested meta description: "RV spring checklist in the order to do it: look for winter damage, then water, power, propane and alarms, appliances, roof, tires and brakes, and the first trip."

```html
&lt;main id="main"&gt;
&lt;div class="wrap page-intro w-820"&gt;
&lt;a href="/guides/" class="btn btn-ghost back"&gt;&amp;#8592; All guides&lt;/a&gt;
&lt;h1&gt;RV Spring Checklist: Every System, in Order&lt;/h1&gt;
&lt;p class="lede"&gt;Bring an RV out of storage in this order: look for winter damage, then restore water, power and propane, test the alarms, start the appliances, check the roof, tires and brakes, and make a short first trip. The order is OriginRV's view.&lt;/p&gt;
&lt;p class="reviewed"&gt;By &lt;a class="link" href="/about"&gt;OriginRV&lt;/a&gt;. Last reviewed on Dec 15, 2026.&lt;/p&gt;
&lt;/div&gt;

&lt;div class="sec prose"&gt;
&lt;div class="wrap narrow"&gt;
&lt;nav class="fix-pick" aria-label="Where are you starting?"&gt;&lt;p&gt;&lt;b&gt;Where are you starting?&lt;/b&gt;&lt;/p&gt;
&lt;a href="/guides/spring-rv-checklist#look-first"&gt;Look for winter damage&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#water-and-waste"&gt;Water and waste&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#power"&gt;Batteries and power&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#propane-and-alarms"&gt;Propane and alarms&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#appliances-and-engine"&gt;Appliances and engine&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#roof-and-body"&gt;Roof and body&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#tires-brakes-and-running-gear"&gt;Tires, brakes and hitch&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#papers"&gt;Registration, insurance and recalls&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#storms-and-weather"&gt;Storms and weather&lt;/a&gt;
&lt;a href="/guides/spring-rv-checklist#before-the-first-trip"&gt;Before the first trip&lt;/a&gt;
&lt;/nav&gt;

&lt;p&gt;The full step-by-step order is in &lt;a href="guides/de-winterize-rv"&gt;How to de-winterize an RV&lt;/a&gt;. This page is the short list, with a link to the guide for each item.&lt;/p&gt;

&lt;h2 id="look-first"&gt;1. Look for winter damage before you connect anything&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Ceilings and walls.&lt;/b&gt; Look for water stains, soft spots and bubbled panels. A stain means water got in through the roof, a window or a slide. See &lt;a href="guides/rv-roof-leak-repair"&gt;RV roof leak repair&lt;/a&gt; and &lt;a href="guides/rv-delamination"&gt;RV delamination&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Mice and nests.&lt;/b&gt; Look in cabinets, under the sink, behind drawers and in the outside bays for droppings, nesting and chewed wire. The CDC says not to sweep or vacuum droppings: air the space out, wear gloves, soak the mess with a bleach solution for 5 minutes, then wipe it up with paper towels.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Vents and screens.&lt;/b&gt; Look into the furnace, water heater and refrigerator vents for nests before you light any of them.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Freeze damage.&lt;/b&gt; Look for cracked fittings, a split pump housing or a drip under the coach. If anything froze, work through &lt;a href="guides/freeze-damage-triage"&gt;RV froze: what to check&lt;/a&gt; before you refill.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="water-and-waste"&gt;2. Water and waste&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Fresh water.&lt;/b&gt; Close the drains, flush out the RV antifreeze, then sanitize the fresh tank and lines. The steps are in &lt;a href="guides/de-winterize-rv#restore-the-water-system"&gt;the de-winterize guide&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Water heater.&lt;/b&gt; Put the drain plug or anode rod back, take the heater out of bypass, and fill it until a hot faucet runs a steady stream with no air. Suburban's manual says to refill the heater and remove all air before electrical power is turned on. See &lt;a href="guides/rv-water-heater-anode-rod"&gt;RV water heater anode rod and flush&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Leaks under pressure.&lt;/b&gt; Run the pump until it stops, then listen. A pump that cycles on by itself with every tap closed points to a leak. If it will not prime, see &lt;a href="guides/rv-water-pump-wont-prime"&gt;RV water pump won't prime&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Water filter.&lt;/b&gt; Fit a new cartridge if you took the old one out for winter. &lt;a href="tools/rv-water-filter"&gt;The RV water filter finder&lt;/a&gt; shows which one fits.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Tanks and valves.&lt;/b&gt; Dump the antifreeze from the gray and black tanks, then check that each valve opens and closes cleanly. See &lt;a href="guides/rv-black-tank-routine"&gt;RV black tank routines&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="power"&gt;3. Batteries and power&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;House battery.&lt;/b&gt; Read the resting voltage before you charge it, against the table in &lt;a href="guides/battery-winter-storage"&gt;RV battery winter storage&lt;/a&gt;. Wear eye protection, clean the terminals and, on a flooded battery, check the water level.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Lithium in cold weather.&lt;/b&gt; Victron's manual says its lithium cells are damaged by charging below 5°C (41°F). Check the battery maker's limit before you plug in on a cold morning. See &lt;a href="guides/rv-lithium-battery-not-charging"&gt;lithium battery not charging&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Chassis battery.&lt;/b&gt; On a motorhome, check it too. See &lt;a href="guides/rv-chassis-battery-and-charging"&gt;chassis battery and charging&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Shore power.&lt;/b&gt; Check the cord and plug for burn marks before you connect. If outlets are dead, see &lt;a href="guides/rv-outlets-not-working"&gt;RV outlets not working&lt;/a&gt;. If the battery will not charge, see &lt;a href="guides/rv-converter-not-charging"&gt;converter not charging&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Solar.&lt;/b&gt; Reconnect the battery before the panels, and follow the charge controller's manual. That order is OriginRV's view. If it will not charge, see &lt;a href="guides/rv-solar-not-charging"&gt;RV solar not charging&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="propane-and-alarms"&gt;4. Propane and alarms&lt;/h2&gt;
&lt;ul class="checks"&gt;

----- END PART 1 (parts 2 to 4 follow) -----

SPRING PACK, part 2 of 4

&lt;li&gt;&lt;b&gt;Cylinder date and condition.&lt;/b&gt; Look at the date stamped on each portable cylinder. PHMSA says a cylinder must be requalified within 12 years of manufacture, and a filler should refuse one with heavy rust, dents, bulges or a leaking valve.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Leak test before you light anything.&lt;/b&gt; With every appliance off, open the tank valve slowly and run the soapy water check in &lt;a href="guides/rv-propane-leak-test"&gt;RV propane leak test&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;LP and CO alarm.&lt;/b&gt; Press the test button. Safe-T-Alert's manual for its LP and CO alarm says to test it after storage, before each trip and weekly in use, and to replace it after five years of service. Check the date on your own alarm's label. See &lt;a href="guides/rv-propane-detector-beeping"&gt;RV propane detector beeping&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Smoke alarm.&lt;/b&gt; The US Fire Administration says to test smoke alarms monthly and replace them 10 years from the manufacture date.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Fire extinguisher.&lt;/b&gt; Check that the gauge reads in the green and the pin and seal are in place. That check is OriginRV's view; your extinguisher's label sets its own rules.&lt;/li&gt;
&lt;/ul&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;If a carbon monoxide alarm sounds, get everyone outside to fresh air and call 911.&lt;/b&gt; Do not go back in until the emergency responders say you can. See &lt;a href="guides/rv-furnace-carbon-monoxide"&gt;the furnace and carbon monoxide guide&lt;/a&gt;.&lt;/div&gt;

&lt;h2 id="appliances-and-engine"&gt;5. Appliances and engine&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Furnace.&lt;/b&gt; Run it once the leak test passes. If it will not light, see &lt;a href="guides/rv-propane-furnace-wont-light"&gt;RV furnace will not light&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Water heater.&lt;/b&gt; Turn on gas or electric only once the tank is full. If it will not heat, see &lt;a href="guides/rv-water-heater-not-heating"&gt;RV water heater not heating&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Refrigerator.&lt;/b&gt; Run it a day ahead on each power source it has. See &lt;a href="guides/rv-refrigerator-not-cooling"&gt;RV refrigerator not cooling&lt;/a&gt; and &lt;a href="guides/rv-fridge-leveling"&gt;why the fridge needs to be level&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Air conditioner.&lt;/b&gt; Take off any winter cover, clean or replace the return air filter, then run it on a mild day so you find a fault before the first hot one. See &lt;a href="guides/rv-air-conditioner-not-cooling"&gt;RV air conditioner not cooling&lt;/a&gt;. Removing the cover first is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Generator.&lt;/b&gt; Check the oil, make sure the exhaust is clear, and run it under load. See &lt;a href="guides/rv-generator-not-charging"&gt;generator not charging&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Engine.&lt;/b&gt; On a motorhome, check oil, coolant, belts, hoses and wipers before the first drive. See &lt;a href="guides/rv-engine-overheating"&gt;RV engine overheating&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Service dates.&lt;/b&gt; The &lt;a href="guides/rv-maintenance-schedule"&gt;RV maintenance schedule&lt;/a&gt; lists each service item and when it falls due.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="roof-and-body"&gt;6. Roof and body&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Roof.&lt;/b&gt; Check every seam, vent, skylight and fixture for cracked or lifted sealant. See &lt;a href="guides/rv-roof-inspection"&gt;RV roof inspection&lt;/a&gt;, including whether your roof can be walked on.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Slide-outs.&lt;/b&gt; Run each slide out and in, look at the seals, and clear anything on the slide roof from a ladder. See &lt;a href="guides/rv-slide-out-leaking"&gt;slide-out leaking&lt;/a&gt; and &lt;a href="guides/rv-slide-out-not-working"&gt;slide-out not working&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Awning.&lt;/b&gt; Open it on a dry, calm day, look for mildew, tears and loose arms, and let a damp fabric dry before you roll it up. See &lt;a href="guides/rv-awning-not-working"&gt;RV awning not working&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Windows and door.&lt;/b&gt; See &lt;a href="guides/rv-window-leaking"&gt;RV window leaking&lt;/a&gt; and &lt;a href="guides/rv-entry-door-wont-latch"&gt;entry door won't latch&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Steps and jacks.&lt;/b&gt; Run the entry steps and leveling jacks once. See &lt;a href="guides/rv-entry-steps-not-working"&gt;entry steps not working&lt;/a&gt; and &lt;a href="guides/rv-leveling-jacks-not-working"&gt;leveling jacks not working&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="tires-brakes-and-running-gear"&gt;7. Tires, brakes and hitch&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Tire age.&lt;/b&gt; Read the date code on every tire, the spare included, with the &lt;a href="tools/tire-date-code"&gt;tire date code decoder&lt;/a&gt;. NHTSA says you cannot detect tire aging by looking at the tire. &lt;a href="guides/rv-tire-replacement"&gt;When to replace RV tires&lt;/a&gt; sets the age rule.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Tire pressure.&lt;/b&gt; Check it cold, before driving. NHTSA says the right pressure is the one the vehicle maker lists on the tire and loading label or in the owner's manual, not the number on the tire. See &lt;a href="guides/tires-winter#the-spring-check"&gt;the spring check&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Lug nuts.&lt;/b&gt; Torque them to the figure in your manual before the first trip.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Bearings.&lt;/b&gt; See &lt;a href="guides/rv-trailer-wheel-bearings"&gt;trailer bearings&lt;/a&gt; for when they need grease.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Brakes and breakaway.&lt;/b&gt; Test the trailer brakes at walking pace, pull the breakaway pin to check that it locks the brakes, then put it back. That test is OriginRV's view. For the legal rules, see &lt;a href="guides/trailer-brakes-required"&gt;when trailer brakes are required&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Hitch, chains and lights.&lt;/b&gt; Check the coupler, safety chains, plug and every light with a helper. See &lt;a href="guides/rv-level-towing-setup"&gt;level towing setup&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="papers"&gt;8. Registration, insurance and recalls&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Registration and insurance.&lt;/b&gt; Check the dates on both. A policy that was cut back to storage cover over winter may need to be changed back before you drive. That is OriginRV's view; your insurer sets the terms.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Recalls.&lt;/b&gt; Run your VIN through the &lt;a href="tools/rv-recall-lookup"&gt;RV recall lookup&lt;/a&gt; before the season.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="storms-and-weather"&gt;9. Storms and weather&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Tornado, hail and flood.&lt;/b&gt; Do not shelter in an RV during a tornado warning. &lt;a href="guides/rv-hail-and-storm-safety"&gt;RV hail damage and storm safety&lt;/a&gt; covers where to go, the roof check after hail and flood water.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Lightning.&lt;/b&gt; The National Weather Service counts a substantial building, or an enclosed metal-topped vehicle with the windows up, as safe shelter. Many RVs have fiberglass or rubber roofs, so OriginRV's view is to use a building, or the tow vehicle or car, instead.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Alerts.&lt;/b&gt; Turn on emergency alerts on your phone and ask each campground where its storm shelter is when you check in. That is OriginRV's view.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="before-the-first-trip"&gt;10. Before the first trip&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Shakedown.&lt;/b&gt; Make the first trip short and close to home, so a problem shows up near help. That is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Walkaround.&lt;/b&gt; Use &lt;a href="guides/rv-pre-trip-walkaround"&gt;the RV pre-trip walkaround checklist&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Weight.&lt;/b&gt; Weigh the loaded RV before the first long trip. See &lt;a href="guides/rv-pin-weight-and-payload"&gt;pin weight and payload&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Route.&lt;/b&gt; &lt;a href="guides/rv-trip-planner"&gt;RV trip planner&lt;/a&gt; covers routing, campsites, fuel and overnight stops.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Driving.&lt;/b&gt; For a motorhome, see &lt;a href="guides/rv-driving-motorhome"&gt;How to drive a motorhome&lt;/a&gt;. For a towable, see &lt;a href="guides/rv-towing-trailer"&gt;How to tow a travel trailer&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="related-guides"&gt;Related guides&lt;/h2&gt;
&lt;div class="card"&gt;
&lt;p&gt;The storage side of the winter is covered in &lt;a href="guides/winterize-plumbing"&gt;How to winterize RV plumbing&lt;/a&gt;, &lt;a href="guides/battery-winter-storage"&gt;RV battery winter storage&lt;/a&gt; and &lt;a href="guides/tires-winter"&gt;RV tires through winter storage&lt;/a&gt;.&lt;/p&gt;
&lt;/div&gt;

 &lt;div class="flex between gap spread"&gt;
 &lt;a class="btn btn-gb" href="guides/de-winterize-rv"&gt;How to de-winterize an RV&lt;/a&gt;
 &lt;a class="btn btn-secondary" href="manuals/start-here"&gt;Start here manuals →&lt;/a&gt;
 &lt;/div&gt;

&lt;div class="card srcs"&gt;
&lt;h2 id="sources"&gt;Sources&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;a href="https://library.suburbanrv.com/wp-content/uploads/2023/04/206244_Suburban_Water_Heaters_RevA_03-22-2023.pdf" target="_blank" rel="noopener"&gt;Suburban tank water heaters operation and maintenance guide, part 206244 (PDF)&lt;/a&gt;, for refilling the heater and removing the air before electrical power is turned on&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.cdc.gov/healthy-pets/rodent-control/clean-up.html" target="_blank" rel="noopener"&gt;CDC, How to Clean Up After Rodents&lt;/a&gt;, for not sweeping or vacuuming droppings, gloves, and the bleach soak&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.victronenergy.com/upload/documents/Lithium_Battery_Smart/15958-Manual_Lithium_Smart_Battery-pdf-en.pdf" target="_blank" rel="noopener"&gt;Victron Energy, Lithium Smart battery manual (PDF)&lt;/a&gt;, for the 5°C charging limit&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.phmsa.dot.gov/sites/phmsa.dot.gov/files/2023-08/Is-Your-Cylinder-Safe-to-Fill-PHH50-0201-0323.pdf" target="_blank" rel="noopener"&gt;PHMSA, Is Your Cylinder Safe to Fill? (PDF)&lt;/a&gt;, for the 12-year requalification and the conditions that stop a fill&lt;/li&gt;
&lt;li&gt;&lt;a href="https://forestriverinc.com/files/Component-Manuals/Safety/Safe%20T%20Alert%20-%20LPCO%20Alarm%20Model%2025-741%20User's%20Manual.pdf" target="_blank" rel="noopener"&gt;Safe-T-Alert LP and CO alarm model 25-741 user's manual (PDF, Forest River copy)&lt;/a&gt;, for testing after storage, before each trip and weekly, and replacement after five years&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/" target="_blank" rel="noopener"&gt;US Fire Administration, Smoke alarms&lt;/a&gt;, for the monthly test and the 10-year replacement&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.cpsc.gov/safety-education/safety-guides/carbon-monoxide/carbon-monoxide-fact-sheet" target="_blank" rel="noopener"&gt;US Consumer Product Safety Commission, carbon monoxide fact sheet&lt;/a&gt;, for the alarm response&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.nhtsa.gov/vehicle-safety/tires" target="_blank" rel="noopener"&gt;NHTSA, Tires&lt;/a&gt;, for tire aging, cold pressure and the maker's listed pressure&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.weather.gov/safety/lightning-tips" target="_blank" rel="noopener"&gt;National Weather Service, lightning safety tips&lt;/a&gt;, for what counts as safe shelter&lt;/li&gt;
&lt;/ul&gt;
&lt;/div&gt;

&lt;/div&gt;
&lt;/div&gt;
 &lt;p class="page-foot"&gt;Something wrong here, or something missing? &lt;a href="/contact"&gt;Tell us&lt;/a&gt;.&lt;/p&gt;
&lt;/main&gt;
```

Notes for the build:
- `de-winterize-rv#restore-the-water-system` is an anchor that exists on the de-winterize page in this pack.
- All other links point to pages in the guides hub list or the tools list in this pack (W01, W02). No new pages are linked.
- The CDC and lightning URLs were read on 2026-12-16; add claim records for every new sourced line before review.


===== FILE: de-winterize-rv.md =====

# Review: guides/de-winterize-rv.html

Source reviewed: pack item P03. Not live. Note: the pasted copy of this page has the pack's batch break (a code fence and "Batch 04 of 15") inside the first damage callout. That is a paste artifact, not page text, but check the branch file to be sure.

## Issues found (16)

| # | Kind | Where | Issue | Fix |
|---|---|---|---|---|
| 1 | Safety | Propane and appliances | The propane bullet says "check the tank and its valve, then test the furnace". It never says to leak test before lighting, and never links the new leak test page. | Leak test is now an explicit step before any appliance is lit. |
| 2 | Safety | Water heater | The heater steps never say to keep both the electric and gas switches off until the tank is full, and the bypass step comes after flushing and sanitizing with no instruction to put the drain plug back first. | One clear heater sequence: switches off, plug or rod in, out of bypass, fill until a hot tap runs with no air, then power. |
| 3 | Safety | Batteries step 1 | "Reconnect, then rest and read" then says to disconnect every load and wait 6 to 24 hours. Contradictory, and it reconnects before checking. | Read the resting voltage first (the battery has rested all winter), then reconnect. |
| 4 | Safety | Batteries | No eye protection, no hydrogen warning, no word on a frozen lead-acid battery. | Added, labelled OriginRV's view. |
| 5 | Safety | Propane and appliances | No vent or nest check before lighting the furnace, water heater or fridge on gas. | Added. |
| 6 | Safety | Propane detector bullet | "Check that it alarms" with no method and no date check. | Test button, plus the five-year service life from the Safe-T-Alert manual. |
| 7 | Gap | Whole page | No smoke alarm or fire extinguisher check. | Added. |
| 8 | Gap | Look first | Rodent droppings with no cleanup safety. | CDC wet-cleaning rule added. |
| 9 | Gap | Water | Sanitizing steps live on another page. The lead spring guide should hold them. | Steps added from San Antonio Metro Health's fresh tank guide. |
| 10 | Gap | Water | No leak check under pressure, no filter, no outside shower, ice maker or washer lines. | Added. |
| 11 | Gap | Tires | Pressure figure source not stated. | NHTSA placard rule added. |
| 12 | Gap | Running gear | No breakaway test, no light check. | Added as OriginRV's view. |
| 13 | Clarity | Look first, Inside | The Jayco P-trap sentence ("water from the P-traps may spill during travel") is about driving, not storage, and reads oddly here. | Replaced with the plain point: run water into each drain to refill the traps. |
| 14 | Clarity | Look first | "Look for drips at the water heater" before any water is connected cannot find drips. | Now "look for cracked fittings and old water marks". |
| 15 | Wording | Look first | "Rinse off road salt" assumes it was driven on salted roads. | Made conditional. |
| 16 | Structure | End of page | No next-guide block (W12 has none for this page). | Suggested block below. |

## Improved page body, ready to paste

Replace everything between `&lt;main id="main"&gt;` and `&lt;/main&gt;`.

```html
&lt;main id="main"&gt;
&lt;div class="wrap page-intro w-820"&gt;
&lt;a href="/guides/" class="btn btn-ghost back"&gt;&amp;#8592; All guides&lt;/a&gt;
&lt;h1&gt;How to De-winterize an RV: The Spring Startup Order&lt;/h1&gt;
&lt;p class="lede"&gt;To de-winterize an RV, look for winter damage first, then restore the water system, the batteries, and the propane, test the alarms, and only then light the appliances. Refill the water heater before you turn it on, and leak test the propane before you light anything. The order is OriginRV's view.&lt;/p&gt;
&lt;p class="reviewed"&gt;By &lt;a class="link" href="/about"&gt;OriginRV&lt;/a&gt;. Last reviewed on Dec 15, 2026.&lt;/p&gt;
&lt;/div&gt;

&lt;div class="sec prose"&gt;
&lt;div class="wrap narrow"&gt;
&lt;nav class="fix-pick" aria-label="What do you need?"&gt;&lt;p&gt;&lt;b&gt;What do you need?&lt;/b&gt;&lt;/p&gt;
&lt;a href="/guides/de-winterize-rv#look-before-you-energize"&gt;Checking what the winter did&lt;/a&gt;
&lt;a href="/guides/de-winterize-rv#restore-the-water-system"&gt;Restoring the water system&lt;/a&gt;
&lt;a href="/guides/de-winterize-rv#batteries-and-shore-power"&gt;Batteries and shore power&lt;/a&gt;
&lt;a href="/guides/de-winterize-rv#propane-and-appliances"&gt;Propane, alarms and appliances&lt;/a&gt;
&lt;a href="/guides/de-winterize-rv#tires-brakes-and-running-gear"&gt;Tires, brakes and running gear&lt;/a&gt;
&lt;a href="/guides/de-winterize-rv#before-the-first-trip"&gt;Before the first trip&lt;/a&gt;
&lt;/nav&gt;

&lt;h2 id="look-before-you-energize"&gt;Look before you energize&lt;/h2&gt;
&lt;p&gt;Walk the coach before you connect water or power. You are looking for leaks, freeze damage and anything that moved in over the winter.&lt;/p&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Roof and seals.&lt;/b&gt; Look for cracked sealant, lifted edges and water stains on the ceilings. See &lt;a href="guides/rv-roof-inspection"&gt;RV roof inspection&lt;/a&gt; and &lt;a href="guides/rv-roof-leak-repair"&gt;roof leak repair&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Slides and awning.&lt;/b&gt; Check the slide seals and the awning arms. See &lt;a href="guides/rv-slide-out-leaking"&gt;slide-out leaking&lt;/a&gt; and &lt;a href="guides/rv-awning-not-working"&gt;awning not working&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Tires and the spare.&lt;/b&gt; Check every sidewall and date code. See &lt;a href="/guides/tires-winter#the-spring-check"&gt;the spring check&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Underbody and wet bay.&lt;/b&gt; If the coach was driven on salted roads, rinse the underside. Look for cracked fittings, a split pump housing and old water marks around the water heater and pump.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Mice and nests.&lt;/b&gt; Look in cabinets, bays and behind drawers for droppings, nesting and chewed wire. The CDC says not to sweep or vacuum droppings. Air the space out, wear rubber or plastic gloves, spray the droppings with a mix of 1.5 cups of household bleach to 1 gallon of water until very wet, wait 5 minutes, then wipe it up with paper towels.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Vents.&lt;/b&gt; Look into the furnace, water heater and refrigerator vents for nests. Clear them before any of those run on gas.&lt;/li&gt;
&lt;/ul&gt;
&lt;div class="callout flag flag-damage"&gt;&lt;span class="flag-h"&gt;May cause damage&lt;/span&gt;
&lt;b&gt;If anything froze, check it before you refill.&lt;/b&gt; Work through &lt;a href="guides/freeze-damage-triage"&gt;RV froze: what to check&lt;/a&gt; before you turn the pump on.&lt;/div&gt;

&lt;h2 id="restore-the-water-system"&gt;Restore the water system&lt;/h2&gt;
&lt;p&gt;Water comes first. Suburban's manual says to refill a water heater with water, and remove all the air from its tank and lines, before the electrical power is turned on.&lt;/p&gt;
&lt;div class="callout flag flag-damage"&gt;&lt;span class="flag-h"&gt;May cause damage&lt;/span&gt;
&lt;b&gt;Keep the water heater switched off, on gas and electric, until its tank is full.&lt;/b&gt; Suburban's manual says to refill the tank and remove all air before electrical power is turned on. Keeping the gas side off as well is OriginRV's view.&lt;/div&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Close the drains.&lt;/b&gt; Close the low-point drains and the tank drains. Put the water heater's drain plug back. If the anode rod came out for winter, it goes back in place of the plug. Suburban's manual describes storing the rod and fitting a drain plug in its place. See &lt;a href="guides/rv-water-heater-anode-rod"&gt;which heaters take an anode rod&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Flush out the antifreeze.&lt;/b&gt; Leave the heater in bypass for now. Fill the fresh tank with a hose. With the pump on, open the cold side of each faucet and the shower until the water runs clear, then the hot side. Flush the toilet until clear water runs into the bowl. Do the same for the outside shower, ice maker or washer line if you have one. If RV antifreeze was used, Keystone's manual says it is generally pink.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Sanitize the fresh tank and lines.&lt;/b&gt; Keystone's manual says a plumbing system that was winterized for storage must be flushed and sanitized before use. San Antonio Metropolitan Health District's fresh tank guide gives these figures: use 1/4 cup of household bleach for every 15 gallons of tank capacity, run each faucet until you can smell bleach, leave the solution in the system for 2 to 4 hours, then drain, refill with fresh water and flush until there is no bleach odor.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Take the heater out of bypass and fill it.&lt;/b&gt; With the drain plug or rod in place, turn the bypass valve to let water into the heater. Keystone's manual says the bypass lets water enter the tank, and not to turn the heater on while the system is still winterized. Open a hot faucet and run it until it gives a steady stream with no air.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Check for leaks under pressure.&lt;/b&gt; Close every faucet, let the pump build pressure and stop, then listen. A pump that starts again by itself points to a leak. Fit a new filter cartridge if you removed the old one.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Dump the tanks.&lt;/b&gt; Dump the antifreeze and flush water from the gray and black tanks, then close the valves. Run a little water into each drain so the traps hold water and keep sewer gas out. See &lt;a href="/guides/rv-sewer-smell#traps"&gt;the dry trap section&lt;/a&gt;.&lt;/li&gt;
&lt;/ol&gt;
&lt;p&gt;Turn the heater on only after step 4. If the pump will not prime, go to &lt;a href="guides/rv-water-pump-wont-prime"&gt;the pump guide&lt;/a&gt;.&lt;/p&gt;

&lt;h2 id="batteries-and-shore-power"&gt;Batteries and shore power&lt;/h2&gt;
&lt;p&gt;Check the battery before anything with a motor or a charger runs.&lt;/p&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;Wear eye protection, and keep sparks and flame away from a lead-acid battery.&lt;/b&gt; Lead-acid batteries give off hydrogen while charging. Do not charge or jump a lead-acid battery with a bulged case or ice in the cells. That is OriginRV's view; see the battery maker's own warnings.&lt;/div&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Read before you reconnect.&lt;/b&gt; A battery that sat disconnected all winter has already rested, so read its voltage first. For a battery that has just been in use, Trojan says to disconnect every load and leave a lead-acid battery idle for at least 6 hours, preferably 24, before reading. Trojan's open-circuit voltage table puts 70 percent charge at 12.37 volts for a 12-volt battery, and Trojan says to charge a battery that registers 70 percent or less. See &lt;a href="guides/battery-winter-storage"&gt;batteries in cold&lt;/a&gt; for the full table.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Clean and reconnect.&lt;/b&gt; Clean any corrosion off the terminals. On a flooded battery, check that the plates are covered. Reconnect the positive cable first and the negative last, so a wrench touching the frame cannot short the battery. That order is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Use the right charger.&lt;/b&gt; Trojan recommends a 3-stage charger, which it also calls a smart charger. On lithium, set the charger to the battery maker's voltages. For its 12.8-volt lithium batteries, Victron's manual recommends 14.2 volts absorption and 13.5 volts float.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Look for a drain that does not stop.&lt;/b&gt; If the voltage falls over a few days, test for an unexpected draw. See &lt;a href="/guides/battery-winter-storage#rv-battery-parasitic-drain-what-quietly-empties-the-bank"&gt;what quietly empties the bank&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Reconnect solar last.&lt;/b&gt; OriginRV's view is to connect the battery first, then the panels, and to follow the charge controller's manual. See &lt;a href="/guides/battery-winter-storage#solar-panels-and-charge-controllers-in-winter"&gt;solar and shore power in winter&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Check shore power.&lt;/b&gt; Look over the cord and plug for burn marks before you plug in. Then test the outlets and the converter with &lt;a href="guides/rv-outlets-not-working"&gt;outlets not working&lt;/a&gt; and &lt;a href="guides/rv-converter-not-charging"&gt;converter not charging&lt;/a&gt;.&lt;/li&gt;
&lt;/ol&gt;
&lt;div class="callout flag flag-damage"&gt;&lt;span class="flag-h"&gt;May cause damage&lt;/span&gt;

----- END PART 2 (parts 3 and 4 follow) -----

SPRING PACK, part 3 of 4

&lt;b&gt;Do not charge lithium below 5°C (41°F).&lt;/b&gt; Victron's manual says a lithium battery cell sustains permanent damage when charged below 5°C. See &lt;a href="/guides/battery-winter-storage#why-is-cold-charging-lithium-harmful"&gt;why cold charging harms lithium&lt;/a&gt;.&lt;/div&gt;
&lt;p&gt;On a motorhome, check the chassis battery too, with &lt;a href="guides/rv-chassis-battery-and-charging"&gt;chassis battery and charging&lt;/a&gt;. If the battery disconnect will not reconnect, see &lt;a href="guides/rv-battery-disconnect"&gt;why a battery disconnect will not reconnect&lt;/a&gt;.&lt;/p&gt;

&lt;h2 id="propane-and-appliances"&gt;Propane, alarms and appliances&lt;/h2&gt;
&lt;p&gt;OriginRV's view is to bring propane back last, once the water and power are back, and to light nothing until the leak test passes.&lt;/p&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;Carbon monoxide is odorless.&lt;/b&gt; If a carbon monoxide alarm sounds, do not try to find the source. Move everyone outside to fresh air and call 911. Do not reenter until the emergency responders give you permission. See &lt;a href="guides/rv-furnace-carbon-monoxide"&gt;the furnace and carbon monoxide guide&lt;/a&gt;.&lt;/div&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Test the alarms.&lt;/b&gt; Press the test button on the LP and CO alarm and on each smoke alarm. Safe-T-Alert's manual for its LP and CO alarm says to test it after storage and before each trip, and to replace it after five years of service. The US Fire Administration says to replace smoke alarms 10 years from the manufacture date. See &lt;a href="guides/rv-propane-detector-beeping"&gt;propane detector beeping&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Check the cylinders.&lt;/b&gt; PHMSA says a portable cylinder must be requalified within 12 years of its manufacture date, and should not be filled if it has heavy rust, dents, bulges or a leaking valve.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Leak test.&lt;/b&gt; With every appliance off, open the tank valve slowly and run the soapy water check in &lt;a href="guides/rv-propane-leak-test"&gt;RV propane leak test&lt;/a&gt;. If you find a bubble, close the tank valve and do not light anything.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Light one appliance at a time.&lt;/b&gt; OriginRV's view is to start with a stove burner, which shows quickly whether gas is reaching the coach, then the furnace, the water heater once it is full, and the refrigerator on gas. If the furnace will not light, see &lt;a href="guides/rv-propane-furnace-wont-light"&gt;furnace will not light&lt;/a&gt;. If the water heater will not heat, see &lt;a href="guides/rv-water-heater-not-heating"&gt;water heater not heating&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Refrigerator.&lt;/b&gt; Check that it cools on each power source it has. Run it a day before you load food. See &lt;a href="guides/rv-refrigerator-not-cooling"&gt;refrigerator not cooling&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Air conditioner.&lt;/b&gt; Take off any winter cover and clean the filter, then test it before the first hot day with &lt;a href="guides/rv-air-conditioner-not-cooling"&gt;air conditioner not cooling&lt;/a&gt;. Removing the cover first is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Generator.&lt;/b&gt; Check the oil and that the exhaust is clear, then run it under load. If it will not charge the batteries, see &lt;a href="guides/rv-generator-not-charging"&gt;generator not charging the batteries&lt;/a&gt;.&lt;/li&gt;
&lt;/ol&gt;

&lt;h2 id="tires-brakes-and-running-gear"&gt;Tires, brakes and running gear&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Tires.&lt;/b&gt; Check every date code, the spare included. Goodyear recommends replacing any tire that has been in service six years, even if it appears serviceable. See &lt;a href="/guides/tires-winter#the-spring-check"&gt;the spring check&lt;/a&gt; and the &lt;a href="tools/tire-date-code"&gt;tire date code tool&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Pressure.&lt;/b&gt; Check it cold, before you drive. NHTSA says the right pressure is the one the vehicle maker lists, not the number on the tire.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Lug nuts.&lt;/b&gt; Jayco's Alante manual says lugs should be checked after winter storage. Its vehicle operation section also says to check and re-torque after the first 10, 25 and 50 miles.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Brakes and bearings.&lt;/b&gt; If you tow, test the trailer brakes at walking pace and pull the breakaway pin to check that it locks the brakes. That test is OriginRV's view. For grease intervals see &lt;a href="guides/rv-trailer-wheel-bearings"&gt;trailer bearings&lt;/a&gt;, and for the legal rules see &lt;a href="guides/trailer-brakes-required"&gt;when trailer brakes are required&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Lights and hitch.&lt;/b&gt; Check every running, brake and turn light with a helper, and the coupler and safety chains. See &lt;a href="guides/rv-level-towing-setup"&gt;level towing setup&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Motorhome engine.&lt;/b&gt; Check oil, coolant, belts, hoses and wipers before the first drive. See &lt;a href="guides/rv-engine-overheating"&gt;engine overheating&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="before-the-first-trip"&gt;Before the first trip&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;b&gt;Walk around the coach.&lt;/b&gt; Use the &lt;a href="guides/rv-pre-trip-walkaround"&gt;pre-trip walkaround checklist&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Weigh it.&lt;/b&gt; Weigh the loaded RV before the first long trip. See &lt;a href="guides/rv-pin-weight-and-payload"&gt;pin weight and payload&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Check the papers.&lt;/b&gt; Check the registration and insurance dates, and run your VIN through the &lt;a href="tools/rv-recall-lookup"&gt;recall lookup&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Make it short.&lt;/b&gt; Take the first trip close to home. Feel for a thump that does not fade, and stop if a tire, brake or wheel feels wrong. That is OriginRV's view.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="related-guides"&gt;Related guides&lt;/h2&gt;
&lt;div class="card"&gt;
&lt;p&gt;The short version of this order is the &lt;a href="guides/spring-rv-checklist"&gt;RV spring checklist&lt;/a&gt;. For winter storage, see &lt;a href="guides/winterize-plumbing"&gt;how to winterize RV plumbing&lt;/a&gt;, &lt;a href="guides/battery-winter-storage"&gt;batteries in cold&lt;/a&gt;, &lt;a href="guides/tires-winter"&gt;tires through winter&lt;/a&gt; and &lt;a href="guides/roof-snow-load"&gt;roof under snow load&lt;/a&gt;.&lt;/p&gt;
&lt;/div&gt;

&lt;div class="card srcs"&gt;
&lt;h2 id="sources"&gt;Sources&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;a href="https://library.suburbanrv.com/wp-content/uploads/2023/04/206244_Suburban_Water_Heaters_RevA_03-22-2023.pdf" target="_blank" rel="noopener"&gt;Suburban tank water heaters operation and maintenance guide, part 206244 (PDF)&lt;/a&gt;, for refilling the heater and removing the air before electrical power is turned on, and the anode rod swap&lt;/li&gt;
&lt;li&gt;&lt;a href="https://keystonerv-prod.zaneray.com/cms/media/f3a743e0-aad5-47d3-af2c-1cdc14be2b7f_Keystone_Owners_Manual_2023_web.pdf" target="_blank" rel="noopener"&gt;Keystone owners manual (PDF), section 10, plumbing system&lt;/a&gt;, for flushing, the flush and sanitize rule before use, the heater bypass, and the pink color of RV antifreeze&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.sa.gov/files/assets/main/v/1/samhd/documents/disinfecting-your-fresh-water-tank.pdf" target="_blank" rel="noopener"&gt;San Antonio Metropolitan Health District, Disinfecting your fresh water tank (PDF)&lt;/a&gt;, for the bleach amount, the 2 to 4 hour contact time and the flush&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.cdc.gov/healthy-pets/rodent-control/clean-up.html" target="_blank" rel="noopener"&gt;CDC, How to Clean Up After Rodents&lt;/a&gt;, for the wet cleanup of droppings&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.jayco.com/uploads/rvs/manuals/555-2022-Jayco-Alante-OM.pdf" target="_blank" rel="noopener"&gt;Jayco Alante owner's manual, 2022 (PDF)&lt;/a&gt;, for lug checks after winter storage and the re-torque after the first 10, 25 and 50 miles&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.trojanbattery.com/resources/battery-maintenance" target="_blank" rel="noopener"&gt;Trojan Battery, battery maintenance&lt;/a&gt;, for the open-circuit table, the six-hour rest and the three-stage charger&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.victronenergy.com/upload/documents/Lithium_Battery_Smart/15958-Manual_Lithium_Smart_Battery-pdf-en.pdf" target="_blank" rel="noopener"&gt;Victron Energy, Lithium Smart battery manual (PDF)&lt;/a&gt;, for the 5°C charging limit and the charge voltages&lt;/li&gt;
&lt;li&gt;&lt;a href="https://forestriverinc.com/files/Component-Manuals/Safety/Safe%20T%20Alert%20-%20LPCO%20Alarm%20Model%2025-741%20User's%20Manual.pdf" target="_blank" rel="noopener"&gt;Safe-T-Alert LP and CO alarm model 25-741 user's manual (PDF)&lt;/a&gt;, for testing after storage and the five-year replacement&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/" target="_blank" rel="noopener"&gt;US Fire Administration, Smoke alarms&lt;/a&gt;, for the 10-year replacement&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.phmsa.dot.gov/sites/phmsa.dot.gov/files/2023-08/Is-Your-Cylinder-Safe-to-Fill-PHH50-0201-0323.pdf" target="_blank" rel="noopener"&gt;PHMSA, Is Your Cylinder Safe to Fill? (PDF)&lt;/a&gt;, for the 12-year requalification and the damage that stops a fill&lt;/li&gt;
&lt;li&gt;&lt;a href="https://static.nhtsa.gov/odi/tsbs/2022/MC-10226806-0001.pdf" target="_blank" rel="noopener"&gt;Goodyear, product service bulletin on RV tire service life (PDF, federal copy)&lt;/a&gt;, for the six-year replacement rule&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.nhtsa.gov/vehicle-safety/tires" target="_blank" rel="noopener"&gt;NHTSA, Tires&lt;/a&gt;, for cold pressure and the maker's listed figure&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.cpsc.gov/safety-education/safety-guides/carbon-monoxide/carbon-monoxide-fact-sheet" target="_blank" rel="noopener"&gt;US Consumer Product Safety Commission, carbon monoxide fact sheet&lt;/a&gt;, for the odorless gas and the alarm response&lt;/li&gt;
&lt;/ul&gt;
&lt;/div&gt;

&lt;/div&gt;
&lt;/div&gt;
 &lt;p class="page-foot"&gt;Something wrong here, or something missing? &lt;a href="/contact"&gt;Tell us&lt;/a&gt;.&lt;/p&gt;
&lt;/main&gt;
```

## Suggested next-guide block for _data (W12 has none for this page)

```json
"de-winterize-rv": {
  "links": [
    { "label": "RV propane leak test", "href": "guides/rv-propane-leak-test" },
    { "label": "RV roof inspection", "href": "guides/rv-roof-inspection" }
  ],
  "why": "Once the water and power are back, leak test the propane, then check the roof."
}
```

## Notes for the reviewer

- The stove-first order is labelled OriginRV's view in the text; it has no cited source.
- The Sources heading is now an h2 inside a `card srcs` div, matching the other spring pages. The old version used an h3.
- The six-year Goodyear line is kept, but `rv-tire-replacement` on the live site was flagged on Dec 16 for having no outer limit from the manufacture date (findings-I). Keep the two pages saying the same thing.


===== FILE: rv-roof-inspection.md =====

# Review: guides/rv-roof-inspection.html

Source reviewed: pack item P04. Not live.

## Issues found (12)

| # | Kind | Where | Issue | Fix |
|---|---|---|---|---|
| 1 | Safety | Whole page | The only fall warning is "not every roof is walkable". No ladder, weather, edge or skylight advice, and the page then sends the reader up to scrub and reseal. | New "Before you go up" block: inspect from a ladder first, dry calm day, never step on skylights or vents, a helper at the ladder. Labelled OriginRV's view where unsourced. |
| 2 | Gap | Whole page | No step to find out the roof type, though the cleaning and sealant rules depend on it (EPDM rubber, TPO, fiberglass, aluminum). | New first step: find the roof type in the manual. |
| 3 | Gap | What to check | Only seams and vents. Missing: front and rear cap joints, skylights, AC shroud and gasket, antenna, solar mounts, ladder mounts, edge trim, plumbing vent caps, soft spots. | New full checklist. |
| 4 | Gap | Inside | Nothing on reading the ceiling from inside, which is the safest first check. | Added. |
| 5 | Accuracy | Lede | Leads with Keystone's 90-day rule as if it applies to every RV. | Lede now says "Keystone's manual, for example". |
| 6 | Clarity | Seams vs attachments vs vents | Three sections repeat the same Keystone sentence. | Merged into one checklist. |
| 7 | Clarity | Whole page | "Keystone says" or "Dicor says" opens almost every sentence, so the page reads as a list of quotes, not instructions. | Instructions first, source named once per point. |
| 8 | Accuracy | Reseal | Does not say Dicor's self-leveling lap sealant is for flat surfaces. Using it on a vertical joint runs. | Kept the product list as Dicor's, added the horizontal or vertical point as OriginRV's view to check on the tube. |
| 9 | Accuracy | Cleaning | Steps are for a Dicor (EPDM) roof but the heading reads as general. | Heading and lead say rubber roof; TPO and fiberglass sent to the maker's instructions. |
| 10 | Gap | After hail or a branch strike | No link to the storm page. | Added. |
| 11 | Gap | When to call a technician | One sentence. | Lists soft spots, a cut membrane larger than a patch kit covers, and water inside. OriginRV's view. |
| 12 | Structure | Sources | Fine. Keep. | |

## Improved page body, ready to paste

```html
&lt;main id="main"&gt;
&lt;div class="wrap page-intro w-820"&gt;
&lt;a href="/guides/" class="btn btn-ghost back"&gt;&amp;#8592; All guides&lt;/a&gt;
&lt;h1&gt;RV Roof Inspection: Seams, Vents and Sealant in Spring&lt;/h1&gt;
&lt;p class="lede"&gt;Inspect the roof every spring, from a ladder first, and check every seam, vent, skylight and fixture where sealant is used. Look for cracks, shrinkage and gaps in the sealant. Keystone's manual, for example, asks for this inspection at least every 90 days.&lt;/p&gt;
&lt;p class="reviewed"&gt;By &lt;a class="link" href="/about"&gt;OriginRV&lt;/a&gt;. Last reviewed on Dec 15, 2026.&lt;/p&gt;
&lt;/div&gt;

&lt;div class="sec prose"&gt;
&lt;div class="wrap narrow"&gt;
&lt;nav class="fix-pick" aria-label="What are you checking?"&gt;&lt;p&gt;&lt;b&gt;What are you checking?&lt;/b&gt;&lt;/p&gt;
&lt;a href="/guides/rv-roof-inspection#before-you-go-up"&gt;Before you go up&lt;/a&gt;
&lt;a href="/guides/rv-roof-inspection#what-to-check"&gt;What to check&lt;/a&gt;
&lt;a href="/guides/rv-roof-inspection#clean-the-roof"&gt;Cleaning a rubber roof&lt;/a&gt;
&lt;a href="/guides/rv-roof-inspection#reseal-a-seam"&gt;Resealing a seam&lt;/a&gt;
&lt;a href="/guides/rv-roof-inspection#when-to-call-a-technician"&gt;When to call a technician&lt;/a&gt;
&lt;/nav&gt;

&lt;h2 id="before-you-go-up"&gt;Before you go up&lt;/h2&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Start inside.&lt;/b&gt; Look at every ceiling, around each vent, skylight and the air conditioner, and in the corners of cabinets. A stain, a soft panel or a musty smell tells you where to look on the roof.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Find your roof type.&lt;/b&gt; The owner's manual names it: rubber (EPDM), TPO, fiberglass or aluminum. The cleaner, the sealant and whether you can walk on it all depend on it.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Find out if it can be walked on.&lt;/b&gt; Keystone says some of its units have walkable roofs, some have walkable roofs but no ladder, and others have neither. Check your own maker's roof specifications before you step onto it.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Look from a ladder first.&lt;/b&gt; Most of the check can be done from a ladder set at the side or the rear. Go up on a dry, calm day, with a helper holding the ladder. That is OriginRV's view.&lt;/li&gt;
&lt;/ol&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;Never step on a skylight, a vent cover or the air conditioner shroud, and stay well back from the edges.&lt;/b&gt; Dicor's roof care sheet warns: "Use caution when working on top of your vehicle. The wet membrane may be extremely slippery." Skylights and vent covers are not built to carry a person. That last point is OriginRV's view.&lt;/div&gt;

&lt;h2 id="what-to-check"&gt;What to check&lt;/h2&gt;
&lt;p&gt;Keystone's owner's manual says roof sealants deteriorate and can lead to leaks, and that heavy sun and cold climates speed that up. It asks for close attention to every seam, joint and attachment where sealant is used, and says cracks, shrinkage and gaps or voids must be carefully cleaned and resealed. In practice that means each of these.&lt;/p&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Seams and the front and rear caps.&lt;/b&gt; The joints where the roof meets the front and rear caps and the sidewalls, and the edge trim along each side.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Roof vents and plumbing vent caps.&lt;/b&gt; The sealant around each base, and the plastic covers. Sun and hail crack them, and a cracked cover lets rain straight in.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Skylights.&lt;/b&gt; The sealant around the frame and the dome itself.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Air conditioner.&lt;/b&gt; The shroud for cracks, and look from inside for water at the ceiling grille.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Everything screwed down.&lt;/b&gt; Antenna, satellite dish, solar panel mounts, ladder and rack mounts, and clearance lights. Each screw goes through the roof.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;The membrane.&lt;/b&gt; Cuts, punctures, bubbles and soft spots underfoot or under your hand. A soft spot can mean water has reached the deck below.&lt;/li&gt;
&lt;/ul&gt;
&lt;p&gt;Keystone's service table lists the roof seams and joints for inspection and resealing every three months, and the roof vents for inspection every six months. Your own maker's schedule may differ, so check its table too.&lt;/p&gt;

&lt;h2 id="clean-the-roof"&gt;Clean a rubber roof&lt;/h2&gt;
&lt;p&gt;These steps are from Dicor's roof care sheet, for a Dicor rubber roof. Dicor says to clean it at least four times a year, with Dicor Rubber Roof Cleaner. For a TPO or fiberglass roof, follow the maker's own care instructions. Keystone, for example, says its Alpha TPO roof needs only periodic washing and no maintenance or coatings.&lt;/p&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Rinse the roof&lt;/b&gt; with clean water to remove any loose dirt or debris.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Scrub the entire roof&lt;/b&gt; with a medium bristle brush and the cleaner mixed with two or three gallons of water.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Rinse thoroughly&lt;/b&gt; with clean water to avoid residue.&lt;/li&gt;
&lt;/ol&gt;
&lt;div class="callout flag flag-damage"&gt;&lt;span class="flag-h"&gt;May cause damage&lt;/span&gt;
&lt;b&gt;Do not use cleaners or conditioners with petroleum solvents, harsh abrasives or citric based cleaners.&lt;/b&gt; Dicor says they can cause irreparable damage to the roof and may void the warranty.&lt;/div&gt;
&lt;p&gt;For stubborn stains, Dicor says to use a cloth dampened with mineral spirits, but not over a large area, and not to let them soak into the membrane. If you want more UV protection, Dicor says you can apply its RP-RG-320S Rubber Roof Gard Protectant immediately after cleaning.&lt;/p&gt;

&lt;h2 id="reseal-a-seam"&gt;Reseal a seam&lt;/h2&gt;
&lt;p&gt;Keystone says to use the same sealant as the one originally installed, because there is no way to know whether two brands will bond, and not to use any type of silicone product on the roof material. If the original sealant is Dicor's, these are Dicor's repair steps.&lt;/p&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Clean the seal.&lt;/b&gt; Use a cloth dampened with mineral spirits to remove all foreign material from the surface of the seal.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Wait at least 15 minutes&lt;/b&gt; before you apply new sealant.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Apply Dicor lap sealant&lt;/b&gt; (501LSW, 502LSW or 551LSW) directly over the existing seal, so the new sealant touches the membrane and the fixture.&lt;/li&gt;
&lt;/ol&gt;
&lt;p&gt;Read the tube before you buy: self-leveling lap sealant is made for flat, level joints and will run on a sloped or vertical one, where a non-sag sealant is used. That is OriginRV's view; the label on the tube says which it is. If the membrane is cut or punctured, Dicor says it can be repaired with its 401-PR or 402-PR roof repair kits.&lt;/p&gt;

&lt;h2 id="when-to-call-a-technician"&gt;When to call a technician&lt;/h2&gt;
&lt;p&gt;Keystone's manual says that if you have any doubt before you start, your local dealer should do the work. OriginRV's view is to call one for any of these.&lt;/p&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;A soft spot in the roof deck, or a ceiling that sags.&lt;/li&gt;
&lt;li&gt;A tear or puncture bigger than a patch kit covers.&lt;/li&gt;
&lt;li&gt;Water inside that keeps coming back after you have resealed.&lt;/li&gt;
&lt;li&gt;A roof you are not sure you can stand on.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="related-guides"&gt;Related guides&lt;/h2&gt;
&lt;div class="card"&gt;
&lt;p&gt;Once the inspection finds water, &lt;a href="guides/rv-roof-leak-repair"&gt;RV roof leak repair&lt;/a&gt; covers finding the leak and sealing it. After hail or a storm, start with &lt;a href="guides/rv-hail-and-storm-safety"&gt;RV hail damage and storm safety&lt;/a&gt;. The &lt;a href="guides/roof-snow-load"&gt;roof snow load&lt;/a&gt; guide covers the same roof under winter snow, and the &lt;a href="guides/spring-rv-checklist"&gt;RV spring checklist&lt;/a&gt; puts the roof in order with everything else.&lt;/p&gt;
&lt;/div&gt;

 &lt;div class="flex between gap spread"&gt;
 &lt;a class="btn btn-gb" href="guides/rv-roof-leak-repair"&gt;RV roof leak repair&lt;/a&gt;
 &lt;a class="btn btn-secondary" href="manuals/exterior-and-body"&gt;Exterior and body manuals →&lt;/a&gt;
 &lt;/div&gt;

&lt;h2 id="sources"&gt;Sources&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;a href="https://dicorproducts.com/wp-content/uploads/2019/05/Roof-Care-and-maintenance.pdf" target="_blank" rel="noopener"&gt;Dicor Products, Roof Care and Maintenance&lt;/a&gt;. The wet roof warning, the cleaning frequency, the cleaner and its cautions, mineral spirits, the lap sealant repair, the UV protectant and the 401-PR and 402-PR kits.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://keystonerv-prod.zaneray.com/cms/media/f3a743e0-aad5-47d3-af2c-1cdc14be2b7f_Keystone_Owners_Manual_2023_web.pdf" target="_blank" rel="noopener"&gt;Keystone owner's manual, 2023&lt;/a&gt;. The 90-day roof inspection, the sealant guidance, the silicone warning, the walkable-roof note, the Alpha TPO statement, and the seam and roof vent rows of the service table.&lt;/li&gt;
&lt;/ul&gt;
&lt;/div&gt;
&lt;/div&gt;
 &lt;p class="page-foot"&gt;Something wrong here, or something missing? &lt;a href="/contact"&gt;Tell us&lt;/a&gt;.&lt;/p&gt;
&lt;/main&gt;
```

## Notes for the reviewer

- Anchors changed: `#seams-joints-and-sealant`, `#attachments-where-sealant-is-used` and `#roof-vents` are gone, replaced by `#before-you-go-up` and `#what-to-check`. Search the site for links to the old anchors before you publish (nothing in this pack links to them).
- The "what to check" list items are OriginRV's reading of Keystone's "every attachment where sealant is used". If the reviewer wants each item sourced, label the list as OriginRV's view.
- The sealant label point is unsourced and labelled. A Dicor product sheet that names 501LSW as self-leveling and 551LSW as non-sag would let it be sourced; I did not verify one.


===== FILE: rv-hail-and-storm-safety.md =====

# Review: guides/rv-hail-and-storm-safety.html

Source reviewed: pack item P05. Not live.

## Issues found (13)

| # | Kind | Where | Issue | Fix |
|---|---|---|---|---|
| 1 | Safety | Lede | Opens on the warranty exclusion. The life-safety rule (do not shelter in an RV in a tornado) is the fourth sentence. Five sentences, hard to read. | Lede now leads with leaving on a watch and never sheltering in the RV in a warning. |
| 2 | Safety | Before a storm | Only the awning. Nothing on alerts, knowing the nearest shelter, or slides and loose gear in high wind. | New before-the-storm list. |
| 3 | Safety | Lightning | Not covered at all, and lightning is the most common spring storm hazard at a campsite. | New lightning section from the NWS tips. |
| 4 | Safety | Flood | No "turn around, don't drown", no advice on where not to camp. | Added from Ready.gov, plus OriginRV's view on dry washes and riverbanks. |

----- END PART 3 (part 4 follows) -----

SPRING PACK, part 4 of 4 (last)

| 5 | Gap | After hail | The check list is three items. Missing: vent covers, skylights, AC shroud, solar panels, awning fabric, caps and sidewalls, and covering a hole before the next rain. | Full after-hail list. |
| 6 | Gap | After hail | Says the warranty excludes hail but never says hail is usually an insurance matter, or to photograph before repairs. | Added as OriginRV's view, with "check your policy". |
| 7 | Safety | After hail | Sends the reader to the roof with a Keystone-only walkability note. | Ladder-first line, linked to the roof page's safety block. |
| 8 | Clarity | Tornado section | One long paragraph repeating NWS and OriginRV's view twice. | Shortened; same sourced claims. |
| 9 | Clarity | Tornado step 2 | Ready.gov safe room and ICC 500 detail is about homes and reads oddly for an RV. | Kept, reworded to "at a campground, ask where the shelter is". |
| 10 | Accuracy | Picker | "A tornado watch or warning" label fine; "Flood water near the site" fine. Adds lightning. | |
| 11 | Wording | Callout | "Its best course of action is to drive to the closest shelter" quotes the brochure awkwardly. | Reworded, same meaning. |
| 12 | Duplication | Walkable roof callout | Same callout as the roof page. | Replaced by a short line and a link. |
| 13 | Sources | Lightning and flood | New claims need sources. | NWS lightning tips added; Ready.gov floods already cited. |

## Improved page body, ready to paste

```html
&lt;main id="main"&gt;
&lt;div class="wrap page-intro w-820"&gt;
&lt;a href="/guides/" class="btn btn-ghost back"&gt;&amp;#8592; All guides&lt;/a&gt;
&lt;h1&gt;RV Hail Damage and Storm Safety: What to Check&lt;/h1&gt;
&lt;p class="lede"&gt;Do not shelter in an RV during a tornado warning. The National Weather Service says no manufactured home is a safe place to take shelter in severe weather and to leave early when a tornado watch is issued and storms are headed your way. It does not name RVs; OriginRV's view is to treat an RV the same way. After hail, check the roof, vents and skylights, and photograph the damage before anything is repaired.&lt;/p&gt;
&lt;p class="reviewed"&gt;By &lt;a class="link" href="/about"&gt;OriginRV&lt;/a&gt;. Last reviewed on Dec 15, 2026.&lt;/p&gt;
&lt;/div&gt;

&lt;div class="sec prose"&gt;
&lt;div class="wrap narrow"&gt;
&lt;nav class="fix-pick" aria-label="What happened?"&gt;&lt;p&gt;&lt;b&gt;What happened?&lt;/b&gt;&lt;/p&gt;
&lt;a href="/guides/rv-hail-and-storm-safety#before-the-storm"&gt;A storm is coming&lt;/a&gt;
&lt;a href="/guides/rv-hail-and-storm-safety#tornado-warning"&gt;A tornado watch or warning&lt;/a&gt;
&lt;a href="/guides/rv-hail-and-storm-safety#lightning"&gt;Thunder and lightning&lt;/a&gt;
&lt;a href="/guides/rv-hail-and-storm-safety#flood-water"&gt;Flood water near the site&lt;/a&gt;
&lt;a href="/guides/rv-hail-and-storm-safety#after-hail"&gt;Hail hit the RV&lt;/a&gt;
&lt;/nav&gt;

&lt;h2 id="before-the-storm"&gt;Before a storm&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Know where you will go.&lt;/b&gt; When you check in, ask where the campground's storm shelter is, or find the nearest sturdy building. Turn on emergency alerts on your phone. Both are OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Bring in the awning.&lt;/b&gt; The Jayco Alante owner's manual says to retract the awning if wind or extended periods of rain are expected, or if you leave the RV unattended for a length of time, and warns that wind and rain can cause severe damage to the awning or the RV. &lt;a href="guides/rv-awning-not-working"&gt;RV awning not working&lt;/a&gt; covers how to close a stuck awning by hand.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Secure the site.&lt;/b&gt; Put away chairs, mats and anything that can blow into the coach. Consider bringing in the slides in high wind, as your manual advises. That is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Keep a way out.&lt;/b&gt; If you have a tow vehicle, keep it hitched or ready, with fuel, so you can leave early. That is OriginRV's view.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="tornado-warning"&gt;Tornado watch and warning&lt;/h2&gt;
&lt;p&gt;The NWS one-pager for manufactured homes says that when a tornado watch is issued and storms are headed toward your area, it is time to go to a sturdier shelter, because no manufactured home is a safe place to take shelter during severe weather. The NWS does not name RVs. OriginRV's view is to apply the same rule to an RV: leave early on a watch, and never ride out a warning inside it.&lt;/p&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Get to the closest substantial shelter.&lt;/b&gt; The NWS brochure says that in a mobile home, a vehicle or outdoors, you should move to the closest substantial shelter and cover your head to avoid flying debris. Ready.gov says to go to a public shelter if you can't stay at home.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Know the shelter before the storm.&lt;/b&gt; Ready.gov ranks a FEMA safe room or an ICC 500 storm shelter first, then a small, interior, windowless room or basement on the lowest level of a sturdy building. At a campground, that means the shelter or building you found when you checked in.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;A warning that comes before you leave.&lt;/b&gt; The NWS one-pager says that if a tornado warning is issued before you evacuate, it may already be too dangerous to leave. Its last-resort options include driving away with your seatbelt on to a sturdy structure, or moving to a protected area outside, shielded from debris and flooding. OriginRV's view is that the same applies to an RV.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Avoid bridges.&lt;/b&gt; Ready.gov says not to shelter under bridges, which can create deadly traffic hazards while offering little protection against flying debris.&lt;/li&gt;
&lt;/ol&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;The NWS brochure says a vehicle is not a safe place in a tornado.&lt;/b&gt; It says to drive to the closest shelter. If you cannot reach one, get down in the car and cover your head, or leave the car for a low-lying area such as a ditch or ravine.&lt;/div&gt;

&lt;h2 id="lightning"&gt;Thunder and lightning&lt;/h2&gt;
&lt;p&gt;The National Weather Service counts two places as safe shelter from lightning: a substantial building with electricity or plumbing, and an enclosed, metal-topped vehicle with the windows up. It says to stay there at least 30 minutes after the last thunder.&lt;/p&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Know what your RV is made of.&lt;/b&gt; Many RVs have a rubber, TPO or fiberglass roof, not a metal one. OriginRV's view is to treat those as not safe shelter and to use a building, or a hard-topped car or tow vehicle, instead.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Not under a tree.&lt;/b&gt; The NWS says never to shelter under an isolated tree or a rocky overhang.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Protect the electrics.&lt;/b&gt; A surge protector at the pedestal guards the coach's electronics from power spikes. Unplugging from the pedestal before a storm arrives also works. Both are OriginRV's view.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="flood-water"&gt;Flood water near the site&lt;/h2&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;Turn around, don't drown.&lt;/b&gt; Ready.gov says not to walk, swim or drive through flood waters. Just six inches of moving water can knock you down, and one foot of moving water can sweep your vehicle away.&lt;/div&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Where you park.&lt;/b&gt; Ready.gov says flash floods can come with no warning. OriginRV's view is not to camp in a dry wash or on a low riverbank when heavy rain is forecast, and to move to higher ground before the water rises.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Under a flood warning.&lt;/b&gt; Ready.gov says to find safe shelter right away. Depending on the type of flooding, its options are: evacuate if told to do so; move to higher ground or a higher floor; or stay where you are. It says to evacuate immediately if told to, and never to drive around barricades.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="after-hail"&gt;After hail: the roof, the warranty and insurance&lt;/h2&gt;
&lt;p&gt;Check from a ladder before you walk on the roof. &lt;a href="guides/rv-roof-inspection#before-you-go-up"&gt;RV roof inspection&lt;/a&gt; covers how to do that safely and whether your roof can be walked on.&lt;/p&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Vent covers and skylights.&lt;/b&gt; These are usually plastic and crack first. A cracked cover lets rain straight in.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Air conditioner shroud.&lt;/b&gt; Look for cracks and holes.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Membrane.&lt;/b&gt; Look for punctures and tears on a rubber or TPO roof, and cracks on fiberglass.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Sealant.&lt;/b&gt; Keystone's manual says to look for cracks, shrinkage and gaps in the sealant.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Solar panels.&lt;/b&gt; Look for cracked glass.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Front cap, sidewalls and awning.&lt;/b&gt; Look for dents, cracks and holes in the fabric.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Windows and slides.&lt;/b&gt; See &lt;a href="guides/rv-window-leaking"&gt;RV window leaking&lt;/a&gt; and &lt;a href="guides/rv-slide-out-leaking"&gt;RV slide-out leaking&lt;/a&gt;.&lt;/li&gt;
&lt;/ul&gt;
&lt;p&gt;If there is a hole, cover it before the next rain. Photograph every dent and crack, with the date, before you repair anything. Keystone's limited base and structural warranties do not apply to damage caused by extreme weather, and the manual names hail, so a hail claim usually goes to your insurer instead. Whether your policy covers it depends on the policy. The photo and insurance points are OriginRV's view.&lt;/p&gt;

&lt;h2 id="related-guides"&gt;Related guides&lt;/h2&gt;
&lt;div class="card"&gt;
&lt;p&gt;For the roof check itself, see &lt;a href="guides/rv-roof-inspection"&gt;RV roof inspection&lt;/a&gt;. Once water is inside, see &lt;a href="guides/rv-roof-leak-repair"&gt;RV roof leak repair&lt;/a&gt;. The &lt;a href="guides/spring-rv-checklist"&gt;RV spring checklist&lt;/a&gt; puts storms in order with the rest of the season.&lt;/p&gt;
&lt;/div&gt;

 &lt;div class="flex between gap spread"&gt;
 &lt;a class="btn btn-gb" href="guides/rv-roof-inspection"&gt;RV roof inspection&lt;/a&gt;
 &lt;a class="btn btn-secondary" href="manuals/exterior-and-body"&gt;Exterior and body manuals →&lt;/a&gt;
 &lt;/div&gt;

&lt;h2 id="sources"&gt;Sources&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;a href="https://www.weather.gov/media/wrn/Mobile-Home-Safety-One-Pager-Final.pdf" target="_blank" rel="noopener"&gt;National Weather Service, Mobile Home Safety one-pager&lt;/a&gt;. No manufactured home is a safe place to take shelter during severe weather; the watch-time evacuation and the last-resort options.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.weather.gov/media/tbw/brochures/TornadoSafety.pdf" target="_blank" rel="noopener"&gt;National Weather Service, Tornado Safety brochure&lt;/a&gt;. The mobile home, vehicle and outdoor guidance, the closest substantial shelter, and the ditch or ravine.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.weather.gov/safety/lightning-tips" target="_blank" rel="noopener"&gt;National Weather Service, lightning safety tips&lt;/a&gt;. What counts as safe shelter, the 30-minute rule, and no shelter under an isolated tree or overhang.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.ready.gov/tornadoes" target="_blank" rel="noopener"&gt;Ready.gov, Tornadoes&lt;/a&gt;. The public shelter advice, the shelter ranking and the bridge warning.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.ready.gov/floods" target="_blank" rel="noopener"&gt;Ready.gov, Floods&lt;/a&gt;. Turn around, don't drown; the six-inch and one-foot figures; flash floods with no warning; the flood warning responses; never driving around barricades.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://keystonerv-prod.zaneray.com/cms/media/f3a743e0-aad5-47d3-af2c-1cdc14be2b7f_Keystone_Owners_Manual_2023_web.pdf" target="_blank" rel="noopener"&gt;Keystone owner's manual, 2023&lt;/a&gt;. The exclusion of extreme weather, including hail, from the limited base and structural warranties, and the sealant check.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.jayco.com/uploads/rvs/manuals/555-2022-Jayco-Alante-OM.pdf" target="_blank" rel="noopener"&gt;Jayco Alante owner's manual, 2022&lt;/a&gt;. The awning advice for wind and extended rain.&lt;/li&gt;
&lt;/ul&gt;
&lt;/div&gt;
&lt;/div&gt;
 &lt;p class="page-foot"&gt;Something wrong here, or something missing? &lt;a href="/contact"&gt;Tell us&lt;/a&gt;.&lt;/p&gt;
&lt;/main&gt;
```

## Notes for the reviewer

- `rv-roof-inspection#before-you-go-up` only exists if the roof rewrite in `rv-roof-inspection.md` ships too. If it does not, link the page without the anchor.
- The Dicor source is dropped here because the wet-roof quote moved to the roof page. Remove its claim record from this page's manifest entry.
- Ready.gov's tornado page did not load for me on Dec 16; the tornado claims are the ones already recorded in the manifest. The flood page loaded and supports every flood line above.


===== FILE: rv-propane-leak-test.md =====

# Review: guides/rv-propane-leak-test.html

Source reviewed: pack item P06. Not live. Not read: T's laptop has a newer propane review fix (board records B09 to B11, B13). Merge with that before publishing.

## Issues found (11)

| # | Kind | Where | Issue | Fix |
|---|---|---|---|---|
| 1 | Safety | Steps | Never says to open the tank valve first. A soap test on an unpressurized system finds nothing, and a reader can "pass" a dry system. | New step: every appliance off, open the tank valve slowly, then soap. |
| 2 | Safety | Steps | Never says to turn every appliance and pilot off before testing. | Added as step 1. |
| 3 | Safety | "If you smell propane" | Only says "follow the label". A reader who smells gas needs the steps on the page. | Dometic's and Safe-T-Alert's published steps added, in a callout above the test. |
| 4 | Gap | Steps | Never says which fittings: tank valve connection, regulator, pigtails, manifold, appliance connections, quick-connect for an outside grill. | Named list. |
| 5 | Gap | Steps | No time to watch for bubbles, no re-test after a fix. | "Watch each joint for a minute" labelled OriginRV's view; re-test after any fix. |
| 6 | Gap | Hoses and regulator | No check of rubber pigtails for cracks or the regulator vent for blockage. | Added, OriginRV's view. |
| 7 | Gap | Cylinders | No date or condition check. | PHMSA 12-year rule added. |
| 8 | Gap | Detector | Detector only appears in Related guides. | Test and replacement added. |
| 9 | Clarity | Lede | Fine, but does not say "with the gas on". | Rewritten. |
| 10 | Accuracy | Limits | Page does not say a soap test misses leaks inside the coach's walls and under the floor. A pressure test by a technician finds them. | Added as OriginRV's view. |
| 11 | System tag | W06 | Tagged "heating-and-cooling". Propane feeds the stove and fridge too. | Optional: leave, the site has no propane system group. |

## Improved page body, ready to paste

```html
&lt;main id="main"&gt;
&lt;div class="wrap page-intro w-820"&gt;
&lt;a href="/guides/" class="btn btn-ghost back"&gt;&amp;#8592; All guides&lt;/a&gt;
&lt;h1&gt;RV Propane Leak Test: The Soapy Water Check&lt;/h1&gt;
&lt;p class="lede"&gt;With every appliance off and the tank valve open, brush soapy water onto each propane fitting and watch for bubbles. The Jayco Alante owner's manual says a bubble marks a leak, and to shut off the propane system valves and call a qualified propane service representative.&lt;/p&gt;
&lt;p class="reviewed"&gt;By &lt;a class="link" href="/about"&gt;OriginRV&lt;/a&gt;. Last reviewed on Dec 15, 2026.&lt;/p&gt;
&lt;/div&gt;

&lt;div class="sec prose"&gt;
&lt;div class="wrap narrow"&gt;
&lt;nav class="fix-pick" aria-label="What do you need?"&gt;&lt;p&gt;&lt;b&gt;What do you need?&lt;/b&gt;&lt;/p&gt;
&lt;a href="/guides/rv-propane-leak-test#if-you-smell-gas"&gt;I smell gas now&lt;/a&gt;
&lt;a href="/guides/rv-propane-leak-test#the-soapy-water-test"&gt;The soapy water test&lt;/a&gt;
&lt;a href="/guides/rv-propane-leak-test#tanks-hoses-and-detector"&gt;Tanks, hoses and the detector&lt;/a&gt;
&lt;a href="/guides/rv-propane-leak-test#when-to-call-a-technician"&gt;When to call a technician&lt;/a&gt;
&lt;/nav&gt;

&lt;h2 id="if-you-smell-gas"&gt;If you smell gas now&lt;/h2&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;Do not test. Get out first.&lt;/b&gt; Dometic's steps for a gas smell are: open the windows and leave; switch off every gas connection; do not operate electrical equipment or use a naked flame; do not touch any electrical switch or use a phone or radio in the vehicle; do not start the engine or generator; then contact a gas supplier or qualified technician, or the fire department if you cannot reach one. Do not turn the gas back on until the leak is repaired. Your own RV has the maker's procedure on a propane label, which Jayco's manual says is near the range.&lt;/div&gt;
&lt;p&gt;If the propane alarm sounds, Safe-T-Alert's manual says immediate action is required: turn off every gas appliance and put out any flame or smoking material, leave the RV with everyone accounted for and the doors open, turn off the tank valve, and do not go back in until the problem is corrected.&lt;/p&gt;

&lt;h2 id="the-soapy-water-test"&gt;The soapy water test&lt;/h2&gt;
&lt;p&gt;The Jayco Alante owner's manual gives a soapy water check. Leaks may be found easily with a soapy water solution on the outside of the gas piping fittings, and a leak shows as a bubble at the leak point. Do this every spring before you light anything, and after any fitting has been loosened.&lt;/p&gt;
&lt;ol class="fix-steps"&gt;
&lt;li&gt;&lt;b&gt;Turn everything off.&lt;/b&gt; Turn off the stove, oven, furnace, water heater and the refrigerator's gas mode, and put out any flame. That is OriginRV's view of the starting point.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Mix the solution.&lt;/b&gt; Use plain dish soap and water. Jayco says not to use a product with ammonia or chlorine.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Open the tank valve slowly.&lt;/b&gt; The system has to be under pressure for a leak to show. Opening it slowly is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Brush or spray each fitting.&lt;/b&gt; Work from the tank toward the coach: the tank valve connection, the regulator and its fittings, both ends of each hose or pigtail, the changeover valve, and each appliance connection you can reach. Include the quick-connect for an outside grill if you have one.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Watch each joint.&lt;/b&gt; A leak shows as bubbles that grow. Watching each joint for about a minute is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;If you see a bubble, shut off the propane system valve or valves&lt;/b&gt; and contact your dealer or a qualified propane service representative immediately, as Jayco says. Do not light anything.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Rinse and re-test.&lt;/b&gt; Wipe the soap off when you are done. After any fitting is tightened or replaced, test it again. Both are OriginRV's view.&lt;/li&gt;
&lt;/ol&gt;
&lt;div class="callout flag flag-injury"&gt;&lt;span class="flag-h"&gt;Can injure you&lt;/span&gt;
&lt;b&gt;Never use an open flame to test for a propane leak.&lt;/b&gt; The Jayco Alante owner's manual says so.&lt;/div&gt;
&lt;div class="callout flag flag-damage"&gt;&lt;span class="flag-h"&gt;May cause damage&lt;/span&gt;
&lt;b&gt;Do not use ammonia or chlorine products to find a leak.&lt;/b&gt; The Jayco Alante owner's manual says they can cause deterioration of the copper and brass components.&lt;/div&gt;
&lt;p&gt;The soap test only reaches the fittings you can see. Lines inside walls and under the floor need a pressure test by a technician. That is OriginRV's view.&lt;/p&gt;

&lt;h2 id="tanks-hoses-and-detector"&gt;Tanks, hoses and the detector&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;Cylinder date.&lt;/b&gt; Portable cylinders carry a manufacture date stamped on the collar. PHMSA says a cylinder must be requalified within 12 years of manufacture, and should not be filled if it has heavy rust, corrosion or pitting, dents, bulges, cuts or cracks, or a leaking or defective valve or relief device. If a tank will not fill, see &lt;a href="guides/rv-propane-tank-wont-fill"&gt;propane tank won't fill&lt;/a&gt;.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Hoses and regulator.&lt;/b&gt; Look for cracked, stiff or chafed rubber pigtails, and make sure the regulator's vent is clear and points down. Both are OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;Detector.&lt;/b&gt; Press the test button. Safe-T-Alert's manual for its LP and CO alarm says to test it after storage, before each trip and at least once a week in use, and to replace it after five years of service. Check the date on your own alarm. &lt;a href="guides/rv-propane-detector-beeping"&gt;RV propane detector beeping&lt;/a&gt; explains each signal.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="when-to-call-a-technician"&gt;When to call a technician&lt;/h2&gt;
&lt;ul class="checks"&gt;
&lt;li&gt;&lt;b&gt;A bubble at a fitting.&lt;/b&gt; Shut off the propane system valve or valves, and contact your dealer or a qualified propane service representative immediately.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;A smell with no bubble.&lt;/b&gt; If you smell gas and the soap test finds nothing, the leak may be out of reach. Leave the tank valve closed and call a technician. That is OriginRV's view.&lt;/li&gt;
&lt;li&gt;&lt;b&gt;The periodic check.&lt;/b&gt; The Jayco Alante owner's manual recommends a check of the propane system at 5,000 miles of travel, or at least once a year, by a qualified propane service representative. The &lt;a href="guides/rv-maintenance-schedule"&gt;RV maintenance schedule&lt;/a&gt; lists the same leak test as a professional job.&lt;/li&gt;
&lt;/ul&gt;

&lt;h2 id="related-guides"&gt;Related guides&lt;/h2&gt;
&lt;div class="card"&gt;
&lt;p&gt;If the furnace will not light after the test, &lt;a href="guides/rv-propane-furnace-wont-light"&gt;RV furnace will not light&lt;/a&gt; starts with the gas side. For carbon monoxide, see &lt;a href="guides/rv-furnace-carbon-monoxide"&gt;the furnace and carbon monoxide guide&lt;/a&gt;. The leak test is part of the &lt;a href="guides/de-winterize-rv#propane-and-appliances"&gt;spring startup order&lt;/a&gt;.&lt;/p&gt;
&lt;/div&gt;

 &lt;div class="flex between gap spread"&gt;
 &lt;a class="btn btn-gb" href="guides/rv-propane-detector-beeping"&gt;RV propane detector beeping&lt;/a&gt;
 &lt;a class="btn btn-secondary" href="manuals/heating-and-cooling"&gt;Heating and cooling manuals →&lt;/a&gt;
 &lt;/div&gt;

&lt;h2 id="sources"&gt;Sources&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;a href="https://www.jayco.com/uploads/rvs/manuals/555-2022-Jayco-Alante-OM.pdf" target="_blank" rel="noopener"&gt;Jayco Alante owner's manual, 2022&lt;/a&gt;. The soapy water test, the bubble, the valve shut-off, the warnings against open flame and ammonia or chlorine products, the 5,000-mile or yearly check, and the propane system label.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://support.dometic.com/it/waterheaters-gas/Gas-smell-8c9" target="_blank" rel="noopener"&gt;Dometic support, Gas smell&lt;/a&gt;. The steps to take if you smell gas.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://forestriverinc.com/files/Component-Manuals/Safety/Safe%20T%20Alert%20-%20LPCO%20Alarm%20Model%2025-741%20User's%20Manual.pdf" target="_blank" rel="noopener"&gt;Safe-T-Alert LP and CO alarm model 25-741 user's manual (PDF, Forest River copy)&lt;/a&gt;. What to do when the LP alarm sounds, the test schedule, and the five-year replacement.&lt;/li&gt;
&lt;li&gt;&lt;a href="https://www.phmsa.dot.gov/sites/phmsa.dot.gov/files/2023-08/Is-Your-Cylinder-Safe-to-Fill-PHH50-0201-0323.pdf" target="_blank" rel="noopener"&gt;PHMSA, Is Your Cylinder Safe to Fill? (PDF)&lt;/a&gt;. The 12-year requalification and the conditions that stop a fill.&lt;/li&gt;
&lt;/ul&gt;
&lt;/div&gt;
&lt;/div&gt;
 &lt;p class="page-foot"&gt;Something wrong here, or something missing? &lt;a href="/contact"&gt;Tell us&lt;/a&gt;.&lt;/p&gt;
&lt;/main&gt;
```

## Notes for the reviewer

- The Dometic support URL is on an `/it/` path but the page text is English. If the reviewer prefers a US path, search Dometic support for "Gas smell" and swap the link; the steps were read on Dec 16.
- `de-winterize-rv#propane-and-appliances` exists on the current de-winterize page and in the rewrite.
- The live site had a matching safety issue (findings-G line 34): another page gives the gas-smell steps in the wrong order. Use the Dometic order here as the house order for both.

----- END PART 4 (all parts sent) -----

