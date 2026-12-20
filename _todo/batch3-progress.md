# Batch 3 progress (Haiku, 2026-12-17)

Branch: fix/review-batch-3 (worktree ~/Documents/rv-platform-batch3). PR: see the PR body.

## Where the review stands
- Read all of `_todo/duet-live-review-2026-12-16.md` (1,371 lines, 761 items). Candidate items (category grammar, phrasing, consistency, house-rule or link, severity not high): 336.
- Last review line examined: 1,371 (end of file). Pages edited were picked across the whole list, not top to bottom, so there is no single "resume from line" point. A later batch should start from the untouched pages listed below.

## Pages DONE (25, one commit each)
index, contact, privacy, tools/snow-load, tools/tire-date-code, tools/shore-power-load,
tools/rv-anode-rod, tools/rv-appliance-board-finder (plus a shell and asset-stamp refresh commit), guides/rv-trip-planner,
guides/rv-level-towing-setup, guides/rv-chassis-battery-and-charging, guides/rv-entry-door-wont-latch,
guides/rv-awning-not-working, tools/rv-converter-finder, guides/rv-macerator-toilet,
guides/rv-battery-disconnect, guides/rv-generator-not-charging, guides/tires-winter,
guides/rv-maintenance-schedule, guides/rv-black-tank, guides/rv-driving-motorhome,
guides/rv-fridge-leveling, guides/rv-condensation-inside, guides/rv-lights-not-working,
guides/rv-pre-trip-walkaround

Replacements applied: 45 text edits. Each old string matched exactly once (or the one allowed "ALL" replace for "ignitor").

## VERIFIED-SKIPPED (pages in the review that are verified; not edited)
about, tools/weight-calculator, tools/fuel-cost, tools/solar-sizing, tools/rv-loan,
tools/rv-recall-lookup, tools/rv-water-filter, guides/rv-black-tank-clogged,
guides/rv-water-pump-wont-prime, guides/rv-propane-furnace-wont-light, guides/rv-12-volt-problems,
guides/rv-roof-leak-repair, guides/rv-slide-out-not-working, guides/rv-furnace-not-working,
guides/rv-air-conditioner-not-cooling, guides/rv-water-heater-not-heating,
guides/rv-refrigerator-not-cooling, guides/rv-converter-not-charging

## NOT-FOUND (quoted text not in the file as written)
- index: "Where food goes, and how long it keeps" (no such text in index.html)
- tools/rv-anode-rod: "this names the maker's part - or tells you" (not in the file)
- guides/rv-fridge-leveling: figure caption "The two directions, and how much tilt each one allows Two views of the same coach." (the caption in the file reads differently)

## Skipped by judgment (Fix not fully spelled out, or it would add a fact, a claim or a source lookup)
Examples: "fact", "safety" and "unclear" items (none taken); "honest" or "consistency" items whose Fix picks between two wordings; any item that changes a claim (e.g. the lithium BMS line, the Pennsylvania/Mississippi brake-law rows, the Newmar and Camco link swaps, the propane-in-fridge advice). Roughly 290 of 336 candidate items were not taken; most are on pages not in the 25 and a few on picked pages were judged not safe to apply as worded.

## Left for a stronger model (not touched)
- Batch 3 Part B/C-style items on the wording-only list: tools/state-trailer-brake-laws (all rows), guides/trailer-brakes-required (1037-1041), guides/rv-lithium-battery-not-charging (519-523), guides/rv-heating-off-grid (567-568), guides/rv-window-leaking (605), guides/tires-winter (1190, 1196-1197), guides/rv-black-tank (696, 701-702)
- Manuals pages (generated from _data/manuals.json): skipped; need builder runs and their own review.

## Checks run
- scripts/build-shell.mjs --check: out of date on tools/rv-appliance-board-finder.html (pre-existing on main). Regenerated; committed inside the board-finder commit.
- scripts/stamp_assets.py: after the shell regeneration, 1 page's asset stamps were stale; refreshed in the same commit.
- scripts/verify-content.py --strict: 23 verified, 127 unverified, 0 drifting, 0 unmanifested. OK.
- scripts/verify.py: ALL CHECKS PASSED (exit 0).
- NOT run: verify-content.py --verify (forbidden for this batch). scripts/ci.sh (not in this work order).
