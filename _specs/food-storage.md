# SPEC — `tools/food-storage.html`

**Written:** 2026-12-05 · **Status:** live integration (bundle vendored); data audit OPEN
**Template:** the tool-page variant of `_specs/weight-calculator.md` (the shell-plus-bundle page)

---

## 1. What the page is for

Answer *"where does each thing go in an RV galley, and what am I packing wrong?"* The page is a
**shell plus a bundle**, the same shape as the weight calculator:

- The shell is the site's own nav, breadcrumbs, H1, lede, the static reference content (the two
  numbers, the zone table, the FAQ) and footer. It is the no-JS baseline and carries the SEO.
- The tool itself is a built React bundle (the partner's "GalleyKeep") served from
  `/assets/food-storage/`, minified, no sourcemap. It renders headerless and footerless inside the
  shell, mounting into `#food-storage-app` inside `<div class="tool-fullbleed">`.

## 2. Route decision (the record)

Three routes were weighed (island at `/tools/<slug>/`; full vanilla port; vendored bundle in a
native page). **Route (a): vendored hosted-mode bundle in a native, decision-first page.** T's call,
2026-12-05. Rationale: the site already had the whole pipeline for a vendored bundle (the towsafe
precedent plus `test-weight-calculator.js`, the `check-page-scripts.js` exemption, the real-Chrome
axe check, the `site.js` dark-class mirror), and the app's packing workspace is ~1,300 lines of UI
that is far cheaper to keep in React than to re-implement in vanilla and keep in step.

Full design + slice list: `~/claude-bridge/outbox/REPLY-hermes-20261203-082248.md` (first ruling) and
`REPLY-hermes-20261203-083901.md` (route re-check that settled on (a)).

## 3. Source and ownership

- **Source repo:** `Sim-Mp4/RV-Food-Storage-Interactive-Chart` (private), owned by partner Sim.
  Only the built output crosses into this repo. **This is publication, not a secret**: a minified
  client bundle exposes all of the data and logic in readable form. The site must never claim the
  source stays private.
- **Rebuild + vendor** (run in a scratch clone of the app repo; do NOT commit `dist/` here):
  1. `npm install --legacy-peer-deps` (the AI Studio scaffold has a peer-dep conflict; the flag
     does not change the built output).
  2. Copy `src/main.hosted.tsx` and `src/AppHosted.tsx` (the hosted entry and the headerless shell)
     into the app's `src/`. Point `index.html` at `src/main.hosted.tsx` and drop the Google Fonts
     `@import` from `index.css` (see the hosted-mode rules below).
  3. `npm run build`.
  4. Copy `dist/assets/index-<hash>.js` → `assets/food-storage/hosted-<hash>.js` and the CSS to
     `assets/food-storage/hosted-<hash>.css`. Remove the previous pair.
  5. Update the two references in `tools/food-storage.html`, then `python3 scripts/stamp_assets.py`
     and commit the new `?v=` values.
  6. `node scripts/test-food-storage.js` must print "all checks passed", then `bash scripts/ci.sh`.
- **Hosted-mode rules** (what the vendored build must do, and what the app repo's own build need not):
  - Mount into `#food-storage-app`; render NO sticky header, breadcrumb bar, hero, or footer.
  - A plain `<div>`, never `<main>` (the page already has one landmark).
  - Interactions reachable by tap/click, not drag-only (see section 6, a11y).
  - No Google Fonts fetch; inherit the site font stack.
  - No `@google/genai` import, no `GEMINI_API_KEY` bake, no `AIza` string in the output.
  - No middot and no em/en dash anywhere in the output (the site dash rule applies to published bundles).
  - No "rig" as a word anywhere in identifiers or prose (the site's hard rule is RVs, never rigs).

## 4. What changed in the app for the hosted build (2026-12-05)

Beyond the hosted entry and shell, the vendored build makes these corrections, all enforced by
`scripts/test-food-storage.js` or the gate:

- **Truthful verdict copy.** "Safe" and "All safe" and "packed safely" removed. The engine's clean
  result reads **"No conflicts found"** / **"No packing conflicts found in these N items."** Absence
  of a detected conflict is never rendered as "safe". (cf. the site's recurring
  "absence of evidence rendered as evidence of absence" defect class.)
- **The estimates disclaimer** sits directly under the result heading, always visible: it is
  estimates, not food-safety advice; check your own refrigerator with a thermometer; senses can
  condemn a food but never clear one.
- **The bundle carries no U+2212 minus.** The disclaimer's `-18` (degrees C) was written in the app as the JSX
  entity `&#8722;` (U+2212 MINUS SIGN), which compiles into the bundle and is a site-dash-style
  violation `verify.py` does not catch (it checks only em/en dash and middot). Fixed to a plain
  hyphen in `RvWorkspace.tsx`, and `scripts/test-food-storage.js` now checks all four dash forms so
  it cannot recur. See the vendored-bundle skill reference for the general lesson.
- **Rigs → RVs** throughout the identifiers and copy.
- Dashes and middots removed to meet the site dash rule.

## 5. OPEN — the shelf-life data is not yet sourced

**This is the honest gap and it blocks nothing that has shipped, but it must be closed.**

The app carries per-item shelf-life days (`baseShelfDaysOptimal`, `baseShelfDaysMisplaced`,
`freezerShelfDays`). These are **unsourced** (AI Studio output). The decision record's slice 3
requires every figure to carry a `source` field reconciled to USDA FoodKeeper, or to lose the
figure.

Until that is done, the page's own static copy correctly says the site carries no shelf-life
numbers of its own, and the tool's day figures should be treated as illustrative. See the reply
docs' slice 3. Do not add a "verified" claim to this page until the audit lands.

## 6. Accessibility

- The page is in `scripts/check-a11y.mjs`'s representative list and renders the mounted app in real
  Chrome + axe.
- The app must give every zone a tap/click drop control (it does: "Tap to drop {food} here"),
  because drag-only interaction is invisible to axe but unusable by keyboard and many touch users.
  This is on us, not the gate.
- Fixed 2026-12-05: a color-contrast failure (inactive category count badge) and a
  label-content-name-mismatch on the zone drop buttons; the latter's `aria-label` now contains the
  button's visible text.

## 7. Gate wiring

| File | Role |
|---|---|
| `scripts/test-food-storage.js` | the site-side bundle test: mount, artifact, hash, no source leak, no key, no font fetch, no dash |
| `scripts/ci.sh` | runs the test as its own step |
| `scripts/check-page-scripts.js` | exempts `assets/food-storage/hosted-*.js` from the DOM-sandbox runner (the pattern, not one filename) |
| `scripts/check-a11y.mjs` | registers `tools/food-storage.html` |
| `assets/js/site.js` | mirrors the day/night `dark` class onto `#food-storage-app` |
