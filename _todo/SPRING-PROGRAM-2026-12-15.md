# Spring content program, built 2026-12-15

Branch `content/spring-startup-guide`. Built and committed locally. Nothing is pushed or published.
Between this build and the live site there are three things: a green gate, an independent review of
every page, and T's go.

## 1. What spring-ready means

A reader who arrives from a search in February to May should find the step they need on one screen,
follow it to the sourced page that holds the detail, and know what to check before the first trip.
Each page is held to three tests.

- **Answer first.** The lede names the first action. The picker uses the reader's own words.
- **Sourced.** Every safety claim and every figure cites a document that returns 200, and the page says
  what the document says, no more.
- **Verified.** A model stronger than the drafter has passed the page after its last visible edit. The
  drafter never certifies its own copy.

## 2. Demand, measured

OpenSEO, United States, English, measured 2026-12-15. Volumes are monthly searches. Peak is the
highest-volume month in the monthly history OpenSEO returned. The Feb-Apr ratio is the February to
April average divided by the average across all months returned. Above 1 means the query runs hotter
in spring.

| Query | Volume a month | Peak | Feb-Apr ratio | KD |
|---|---:|---|---:|---:|
| rv storage | 49,500 | May 2023 | 1.01 | 0 |
| rv roof sealant | 12,100 | Jul 2025 | 0.91 | 0 |
| rv winterization | 6,600 | Oct 2023 | 0.28 | 1 |
| rv water heater anode rod | 2,400 | May 2026 | 0.89 | 0 |
| rv black tank flush | 880 | Jul 2025 | 0.70 | 0 |
| **de-winterize rv** | **320** | May 2026 | **1.66** | 1 |
| mice in rv | 260 | Sep 2020 | 0.71 | 0 |
| rv mice | 260 | Sep 2020 | 0.71 | 0 |
| **rv roof inspection** | **210** | May 2026 | **1.17** | 0 |
| **how to de-winterize an rv** | **170** | Mar 2021 | **1.75** | 0 |
| rv generator service | 170 | Sep 2025 | 0.76 | 0 |
| **rv hail damage** | **140** | May 2024 | **1.05** | 0 |
| rv maintenance schedule | 140 | Aug 2025 | 1.07 | 8 |
| rv pre trip checklist | 50 | Jun 2021 | 1.06 | 0 |
| rv awning spring | 40 | May 2024 | 0.81 | 0 |
| rv rodent control | 40 | Oct 2026 | 0.63 | 0 |
| **rv propane leak test** | **20** | Apr 2024 | **1.07** | 0 |
| rv tire date code | 20 | Jul 2021 | 1.01 | 0 |
| rv spring checklist | 10 | Mar 2025 | 1.85 | 17 |
| rv spring maintenance | 10 | Mar 2019 | 1.79 | n/a |
| rv tire age | 10 | Apr 2023 | 0.96 | 26 |
| rv tornado safety | 10 | Apr 2023 | 1.37 | n/a |

No data came back for: rv battery reconnect, rv battery spring, rv wasp nest, rv storm damage, rv ac
spring, rv refrigerator spring, rv mildew smell. Null volume came back for: propane leak test rv, rv
first trip, rv spring startup. Treat all of these as too small to measure.

What the numbers say:

1. **Spring demand is narrow.** The two de-winterize queries carry it, at 320 and 170 a month on
   average, with a clear spring lift. Everything else with a spring shape is under 250 a month.
2. **The large RV maintenance queries are not spring queries.** Roof sealant peaks in July. Winterization
   peaks in October and runs at 0.28 in spring. Black tank flush peaks in July. Mice and generator service
   peak in September.
3. **So the spring build wins on coverage and correctness, not volume.** Success in March to May is reader
   use and rank on the de-winterize and roof queries.
4. **The summer and fall pipeline needs its own dates.** A page should publish about four months before its
   peak, per the build-order rule in `_todo/SITE-TODO.md`. That puts roof sealant by 2027-03-31 and
   winterization and rodents by 2027-06-01.
5. **"rv storage" is 49,500 a month, labelled transactional by OpenSEO.** It reads as a storage-facility
   query, not a maintenance one. Whether the directory should answer it is a question for T (section 9).

## 3. Timeline

| Date | Milestone |
|---|---|
| 2026-12-15 | Plan and wave 1 built on the branch. Not pushed. |
| by 2027-01-15 | Independent review of the hub and the wave 1 pages, with fixes |
| by 2027-02-01 | Publish wave 1 and the spring hub, three to four months before the peak |
| 2027-02-15 | Winter copy becomes season-neutral (recommended, section 9) |
| March to May 2027 | Wave 2 publishes as pages clear review. Track rank and clicks weekly. |
| by 2027-03-31 | Summer pipeline: roof sealant and cleaning |
| by 2027-06-01 | Fall pipeline: winterization refresh, rodents, generator service |

## 4. Every spring topic, system by system

Status: **covered** means an existing sourced page does the job and the hub links it. **built** means
new on this branch. **wave 2** means planned, not started. **pipeline** means it belongs to a later
season.

**Water**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Freshwater de-winterize | How do I bring the water back? | `de-winterize-rv`, `winterize-plumbing` (spring section) | covered | de-winterize rv (320) |
| Water heater | What happens to the heater? | `rv-water-heater-anode-rod`, `tools/rv-anode-rod` | covered | rv water heater anode rod (2,400) |
| Pump priming | Why will the pump not prime? | `rv-water-pump-wont-prime` | covered | n/a |
| Black tank flush | How do I flush the black tank? | `rv-black-tank-routine` | covered | rv black tank flush (880, Jul) |
| Water filter | Which filter, and when? | `tools/rv-water-filter` | covered | rv water filter |

**Power**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| House battery reconnect | How do I bring the battery back? | `battery-winter-storage` (no spring section), `de-winterize-rv` | partly covered | rv battery reconnect (no data) |
| Chassis battery | Why is the chassis battery low? | `rv-chassis-battery-and-charging` | covered | n/a |
| Converter and outlets | Why will the outlets or converter not work? | `rv-outlets-not-working`, `rv-converter-not-charging` | covered | n/a |
| Solar | Is the panel charging? | `rv-solar-basics`, `rv-solar-not-charging`, `tools/solar-sizing` | covered | rv solar panel calculator |

**Propane and combustion**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| LP leak test | How do I check the propane system? | `rv-propane-leak-test` | built | rv propane leak test (20, Apr) |
| Detector life | When do I replace the detector? | `rv-propane-detector-beeping` | covered | n/a |
| Furnace lighting | Why will the furnace not light? | `rv-propane-furnace-wont-light`, `rv-furnace-not-working` | covered | rv propane problems |
| Tank and fill | Why will the tank not fill? | `rv-propane-tank-wont-fill` | covered | n/a |

**Tires and running gear**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Tire age | Are my tires too old? | `tires-winter` (spring check), `tools/tire-date-code`, `rv-tire-replacement` | covered | rv tire date code (20, Jul) |
| Pressure and lug torque | What pressure and torque? | `rv-maintenance-schedule`, `rv-tire-replacement` | covered | n/a |
| Wheel bearings | Do the bearings need repacking? | `rv-trailer-wheel-bearings` | covered | repack trailer bearings |
| Brakes | Do the brakes work? | `trailer-brakes-required`, `tools/state-trailer-brake-laws` | covered | when trailer brakes are required |
| Hitch and weight distribution | Is the hitch set up right? | `rv-level-towing-setup`, `rv-towing-trailer`, `rv-pin-weight-and-payload` | covered | n/a |

**Roof and exterior**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Roof inspection | What do I look for on the roof? | `rv-roof-inspection` | built | rv roof inspection (210, May) |
| Roof sealant and cleaning | How do I clean and reseal? | `rv-roof-inspection` (section), `rv-roof-leak-repair` | built, with a pipeline page | rv roof sealant (12,100, Jul) |
| Hail and storm | What do I do after hail, and in a storm? | `rv-hail-and-storm-safety` | built | rv hail damage (140, May) |
| Awning | Is the awning ready for the season? | `rv-awning-not-working` | covered, spring check in wave 2 | rv awning spring (40, May) |
| Slide-outs | Are the seals and motors sound? | `rv-slide-out-leaking`, `rv-slide-out-not-working` | covered, lubrication in wave 2 | n/a |
| Windows and entry door | Did the winter leave leaks? | `rv-window-leaking`, `rv-entry-door-wont-latch` | covered | n/a |
| Washing and roof care | How often do I wash the roof? | `rv-maintenance-schedule` (Dicor sets four washes a year) | covered, wash guide in wave 2 | n/a |

**Appliances**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Refrigerator | Does it cool after storage? | `rv-refrigerator-not-cooling`, `rv-fridge-leveling` | covered, spring start in wave 2 | rv refrigerator spring (no data) |
| Air conditioner | Is it ready for summer? | `rv-air-conditioner-not-cooling`, `rv-maintenance-schedule` | covered, spring check in wave 2 | rv ac spring (no data) |
| Generator | Does it start and charge? | `rv-generator-not-charging`, `rv-generator-sizing`, `rv-maintenance-schedule` | partly covered, service guide in pipeline | rv generator service (170, Sep) |

**Engine (motorhomes)**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Fluids, belts and hoses after storage | What to check before the first drive | `rv-engine-overheating`, `rv-driving-motorhome`, `rv-maintenance-schedule` | partly covered, wave 2 | n/a |

**Inside and air**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Mildew and musty smell | Why does it smell after storage? | `rv-condensation-inside`, `rv-delamination` | covered | rv mildew smell (no data) |
| Sewer smell in spring | Why does it smell like sewage? | `rv-sewer-smell` | covered | rv smells like sewage |

**Pests and wildlife**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Rodents in storage | Did mice chew the wiring? | Only a mention on `rv-fuse-keeps-blowing` | gap, pipeline (Sep peak) | mice in rv (260, Sep) |
| Wasps and nests | Is there a nest in a vent? | `rv-furnace-not-working`, `rv-propane-furnace-wont-light` (vent notes only) | partly covered, wave 2 with rodents | rv wasp nest (no data) |

**Weather**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Tornado and flood | Where do I go, and where do I not park? | `rv-hail-and-storm-safety` | built | rv tornado safety (10, Apr) |

**Trip readiness**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Spring checklist | What is the order? | `spring-rv-checklist` (hub) | built | rv spring checklist (10, Mar) |
| First trip | What do I check before leaving? | `rv-pre-trip-walkaround`, `rv-trip-planner` | covered | rv pre trip checklist (50, Jun) |
| Insurance and registration | Do the papers still cover me? | None | wave 3, needs state sources | n/a |
| Campgrounds and reservations | When do parks open? | None | wave 3, see section 9 | n/a |

**Tools and manuals**

| Topic | Reader's question | Page or pages | Status | Target (volume) |
|---|---|---|---|---|
| Printable spring checklist | Can I print the order? | None yet. The hub is the checklist. | wave 3, after the content verifies | n/a |
| Owner's manuals | Where is my manual? | `manuals/` | covered | n/a |

## 5. Wave 1, built on the branch

| Page | Slug | Target | Why now | Status |
|---|---|---|---|---|
| De-winterize Your RV | `de-winterize-rv` | de-winterize rv (320) | The spring order. The biggest spring query. | Verified after independent review (17 claims recorded). Committed on the branch; not published |
| RV Roof Inspection | `rv-roof-inspection` | rv roof inspection (210) | May peak. Roof damage is the first spring cost. | Verified after independent review (25 claims recorded). Committed on the branch; not published |
| RV Hail Damage and Storm Safety | `rv-hail-and-storm-safety` | rv hail damage (140) | May peak. The only storm safety on the site. | Verified after independent review (21 claims recorded). Committed on the branch; not published |
| RV Propane Leak Test | `rv-propane-leak-test` | rv propane leak test (20) | A safety check every spring. Sourced from maker manuals. | Verified after independent review (12 claims recorded). Committed on the branch; not published |
| Spring RV Checklist | `spring-rv-checklist` | rv spring checklist (10) | The front door of the section. | Verified after independent review (33 claims recorded). Committed on the branch; not published |

## 6. Wave 2, next, same spring window

- **Battery spring reconnect.** A dedicated page, or a section on `battery-winter-storage`, which edits a
  verified page and so needs review.
- **Awning and slide-out spring checks,** with the maker's lubrication rules.
- **Air conditioner and refrigerator spring starts,** sourced to the owner's manuals.
- **Engine and fluids after storage,** for motorhomes.
- **Wasps and nests,** paired with the rodent page in the pipeline.
- **Washing and roof care,** from the Dicor and maker sources.

## 7. Pipeline, publish on the dates in section 3

- **Roof sealant and cleaning.** 12,100 a month, July peak. Publish by 2027-03-31.
- **Rodents and pests in storage,** with the wiring check. Mice 260 a month, September peak. Publish by
  2027-06-01.
- **Generator service.** 170 a month, September peak. Publish by 2027-06-01.
- **Winterization refresh.** 6,600 a month, October peak. The existing guide needs a fall review, not a new
  page. Publish by 2027-06-01.
- **Heat and sun on tires and batteries.** From SITE-TODO stage 9. Needs a ruling on whether it stands
  alone.

## 8. Gate and review status, 2026-12-15

- **Earlier gate on `c847a89e2` failed on three checks.** The fixes are in `bf1b72005` and in the hub change in this commit.
  - `build-home-schema.py --check`: our miss. Fixed in `bf1b72005`, which regenerates the homepage ItemList at 80 items (16 tools, 64 guides).
  - `verify.py` and `verify-content.py`: `guides/index.html` drifted when the spring card was added. Its earlier verdict was an author re-check, not an independent pass. An independent review passed (Opus, round 1), and the hub's verification note lists every change since the author check.
- **Four spring pages reviewed independently.** Roof, hail, propane and the spring checklist each went through several rounds: Opus for the first two rounds, Sonnet after that, at T's instruction. Each sourced claim has a record with its source, and each page is verified against its current text. Nothing was self-certified.
- **Reviewed: `de-winterize-rv`.** Independent Sonnet review in seven rounds, 2026-12-15; round 7 passed the final text. Each of the 17 sourced statements has a claim record with its source, and the page is verified against its final text. It is the lead spring guide. A new page cannot publish until a stronger model has reviewed it.
- **Pre-existing mismatch, for the homepage pass.** The homepage "Winter storage" block showed five guides against six in the catalogue group. The difference is `winterize-plumbing`, which that block does not list. `roof-snow-load` is on the block; an earlier note saying otherwise was wrong. After the move of `de-winterize-rv`, the block lists four guides and its counter reads four.

## 9. Decisions for T, recommendation first

1. **Add a Spring startup section above Winter storage** on the hub, and move `de-winterize-rv` into it. Built on the branch. T to confirm.
2. **Make the winter copy season-neutral on 2027-02-15.** That means the nav label "Winter guides" on 151 pages, the homepage winter door, the hub title, and the 28 directory state sentences that the generator writes. Recommend yes, on that date.
3. **"rv storage" (49,500 a month).** Recommend that the maintenance site does not target it. Flag it as a directory question.
4. **Publish wave 1 and the hub on 2027-02-01,** after review. Recommend yes.

## 10. Risks

- **Spring volumes are small.** Measure reader use and rank in March to May, not raw clicks.
- **Overlap.** Roof inspection and roof leak repair share a topic. They keep distinct targets and cross-link.
- **Safety sources.** The propane procedure comes from the Jayco owner's manual. The storm guidance comes from the NWS tornado brochure, the NWS mobile home one-pager and Ready.gov. The Marshall Excelsior LP handbook returned 403 to a scripted fetch, so it is not used. A manual's wording is a source, not a verdict, and the guide says so.
- **Hail sourcing is thin.** The only hail-specific source is Keystone's warranty exclusion, which names hail. The rest of the hail page is roof, awning, storm and flood guidance from Keystone, Jayco, the NWS and Ready.gov, and the RV extension of the NWS guidance is labelled as OriginRV's view.
- **Source copies sit outside the repo.** The reviews read the source copies from the session's scratch folder. A re-review after that folder is cleared needs those sources fetched again.
- **Keystone manual year.** The page keeps the year in the manual's title, 2023. Its printed date reads 7.1.2022.
- **Sibling guide with an unsourced sentence.** `battery-winter-storage` says to reconnect the battery before the panels, and that some controllers are damaged by panels connected first. The sentence on that line has no source beside it. The de-winterize page labels its order as OriginRV's view and drops the damage claim. That guide needs a source or a rewrite before its next review.
