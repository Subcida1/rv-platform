# SPEC: `tools/food-storage.html`

**Rewritten:** 2026-12-08 for the native app that replaces the vendored "GalleyKeep" bundle.

## What the page is for
Help an RV owner pack a small fridge, freezer, pantry and cooler for a trip: where each food goes,
how full each space is, what should be kept apart, what to eat first and what to buy again.

## Shape
- Site nav, breadcrumbs and the H1, then the app panel (`#fs-app`) filling the first screen, then the
  static reference (temperatures, zone table, sources, FAQ) that reads without JavaScript.
- Phone: bottom tabs. 960px and wider: side rail, kitchen, food picker always beside it.
- Day and night follow the site's own toggle.

## Files
- `assets/js/foodstorage-data.js`: sources, fridge presets, foods and package sizes.
- `assets/js/foodstorage-engine.js`: placing and fill rules.
- `assets/js/foodstorage.js`: screen and saved list (this browser only, `originrv.foodstorage.v1`).
- `assets/css/foodstorage.css`
- `scripts/test-food-storage.js`

## Rules
- A day figure only where a named source states it; the app links that source.
- The tool never says food is "safe".
- Food ids and preferred spots started from the partner app GalleyKeep (Sim, commit 7d3ea07).

## What is estimated
- Space each package takes, and the usable share of a compartment.
- Fridge and freezer splits where the preset is marked `estimated`; the residential presets.
- The 3 cu ft under-counter absorption size has no maker source.
