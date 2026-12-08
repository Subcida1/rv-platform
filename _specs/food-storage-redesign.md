# Design: food storage trip packer (`tools/food-storage.html`)

**Date:** 2026-12-08. **Status:** waiting for T's approval. Replaces the vendored bundle described
in `_specs/food-storage.md`.

## Why

An RV absorption fridge and a small pantry are hard to balance for a long stay somewhere remote:
fit enough food, without things freezing or air being blocked, and without bad neighbors ending up
side by side. T wants that problem solved for their own RV, in a tool people come back to.

## Goals

1. Tap the food you are bringing; get a "put this here" plan with conflicts already solved.
2. Show how full the fridge is, and warn before it is too full to cool well.
3. Keep foods that should not be neighbors apart, or say plainly that the space cannot.
4. Remember your RV and your list for next trip.
5. Answer "where does eggs go?" from the same screen.
6. Easy on a phone, and it matches the other OriginRV tools.

**Not now:** accounts or sync, recipes and meal planning, barcode scanning, reminders,
drag and drop, the game mode, the picture chart.

**Would count as failure:** it takes longer than deciding yourself; it calls food "safe"; it shows
a number with no source; it looks like a separate app inside the page.

## What the visitor sees

One column on a phone; list beside plan on a wide screen.

1. **My RV** (set once, then one line): fridge size (small / medium / large, or cubic feet),
   freezer yes/no, cooler yes/no, number of separate pantry spots. Trip length in days.
2. **My food:** a search box and tappable common foods, with a simple quantity (a little / some /
   a lot). Tapping a food also shows its quick answer: where, why, keep away from.
3. **The plan:** fill bar per space, then each spot and what goes in it, with a short note only
   where there is something to do. Problems the tool could not solve are listed first.
4. **Eat first:** the foods that keep the shortest time, in order.
5. **Next trip:** the list is saved on this device. A "packed" tick per item turns the plan into a
   loading checklist. "Start over" clears ticks and, if chosen, the food.

## Rules (T: Sim's rules plus general food storage rules)

- Start from Sim's data and engine (`Sim-Mp4/RV-Food-Storage-Interactive-Chart`, commit
  `7d3ea07`: 10 storage spots, about 39 foods, rules for raw meat position, ethylene, onions and
  potatoes, freezing, door, light, moisture) and port its tests.
- Check each rule and each number against published guidance (FoodSafety.gov cold storage chart,
  USDA FoodKeeper, fridge maker manuals for loading and airflow). Backed: keep, with the source.
  Contradicted: follow the source. Unbacked safety claim or number: drop it.
- Add general rules Sim's version lacks: leave air space around the cooling fins, do not line
  shelves in a way that blocks air, food touching the fins can freeze, load food already cold.
  Each needs its source before it ships.
- Known things to fix: wording assumes a 12V compressor fridge; shelf temperatures and "adds 3 to
  5 days" style claims are unsourced.

## Placing and fill

- Placing is fixed, repeatable logic: safety rules first (raw meat lowest and apart), then
  keep-apart pairs, then best spot, then acceptable spot. Same list, same plan.
- If it does not fit or cannot be separated, say so and suggest the freezer, cooler, or leaving it.
- Fill is a **rough estimate** from typical package sizes against usable space, labeled as such.
  Shown as words (room / filling up / too full), not a percentage. The thresholds and package
  sizes are our estimates and the page says so.
- "Eat first" uses only sourced storage times. A food with none gets no day figure.
- Wording stays "no conflicts found", never "safe", with the short estimates note and a
  thermometer reminder near the plan.

## Approaches

| Approach | Trade-off |
|---|---|
| **Native OriginRV tool (picked by T)** | Matches the site, light, edited here. Sim's app leaves the site. |
| Redesign inside Sim's app | Sim stays owner; rebuild and copy on every change; styling harder. |
| Trim the current screen | Fast; no fill levels or trip list without most of the work above. |

## Constraints and build

- Plain JavaScript in `assets/js/`, shared site styles and tokens, day and night modes. Data,
  rules and screen in separate files so rules are testable in Node.
- Keep the URL, the static reference text below the tool, and keyboard and screen reader use.
- Remove the bundle, its CSS override, its `dark` mirror in `site.js`, and its gate exemption;
  replace `scripts/test-food-storage.js` with rule and placing tests. `bash scripts/ci.sh` passes.
- The saved list stays in the browser; nothing is sent anywhere. The tool works if storage is off.
- Site copy rules apply (no dashes or middots, "RV" never "rig").
- Branch `feat/food-storage-trip-packer`. Nothing goes live until T has tried it and says so.

## Open

- **Sim:** the site stops running Sim's app. T to tell Sim before it goes live.

## Left to the builder

Layout details, food list order, exact package sizes and fill thresholds, and wording, all within
the rules above. T sees a clickable version before it is wired into the page.
