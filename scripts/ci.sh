#!/usr/bin/env bash
# ci.sh -- every check, in the order that fails fastest and cheapest first.
#
# Local and CI run the same file, deliberately: a pipeline whose steps only exist inside
# .github/workflows/checks.yml is a pipeline nobody can reproduce when it goes red at 1am.
#
# Exit is non-zero on the first failure, so the output names the first thing that broke
# rather than a wall of noise.
set -uo pipefail
cd "$(dirname "$0")/.."

fail=0
# ---------------------------------------------------------------- 0. which browser
# The browser stages (a11y, link visibility, word spacing, heading space, alignment) all
# launch a headless Chrome and talk CDP to it. By default they reach for FLATPAK Chrome,
# which is fragile here: a flatpak Chrome runs inside bubblewrap and is reparented OUTSIDE
# the process group the check tries to kill (see the sweep note below), and when ANY flatpak
# Chrome is already running a new `flatpak run` just hands off to that instance and IGNORES
# --remote-debugging-port, so the check connects to a browser that is not its own and hangs
# on the first Runtime.evaluate with "unsettled top-level await" -- a red gate that looks
# like a site defect but is the harness failing to start a browser. Point every stage at a
# real (non-flatpak) Chrome instead; the scripts already honour CHROME_BIN, and --no-sandbox
# is required for a headless Chrome to run as a normal user on this box. Guarded on the file
# existing so a machine without it (or CI with its own Chrome) still uses the default.
for _cb in /home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome \
           /home/user/.hermes/tools/chromium-1248/chrome-linux64/chrome \
           /home/user/.hermes/tools/chromium-1208/chrome-linux64/chrome; do
  if [ -x "$_cb" ]; then export CHROME_BIN="$_cb --no-sandbox"; break; fi
done
# Laptop (Ares) has a normal system Chrome and no flatpak. Use it when none of the paths above
# exist, never on CI (GitHub's runner has its own Chrome and its own settings) and never over a
# CHROME_BIN the caller already set.
if [ -z "${CHROME_BIN:-}" ] && [ -z "${CI:-}" ] && [ -x /usr/bin/google-chrome ]; then
  export CHROME_BIN="/usr/bin/google-chrome --no-sandbox"
fi
# A step that already passed on identical inputs is skipped, and a passing step prints one
# line; its full output appears only when it fails. CI_FULL=1 reruns everything, CI_VERBOSE=1
# prints everything. scripts/ci_cache.py says what each scope leaves out of the inputs.
CACHE=.ci-cache; mkdir -p "$CACHE"
MANIFEST=$(mktemp); python3 scripts/ci_cache.py manifest "$MANIFEST" || exit 1
run_step() {                    # run_step <scope|always> <label> <command...>
  local scope="$1" label="$2" key="" out rc start=$SECONDS; shift 2
  # CI_SHARD=browser|pages|rest runs one slice, so the online jobs run side by side.
  # Anything not named here lands in "rest", so a new step can never fall between slices.
  local shard=rest
  case "$*" in
    *check-a11y*|*check-link-visibility*|*check-alignment*|*check-heading-space*|*check-word-spacing*|*test-tool-seasons-bars*|*test-tool-myrv-cards*) shard=browser ;;
    *scripts/verify.py*|*vnu-jar*|*html-validate*|*build-coords*|*build-places*|csscheck) shard=pages ;;
  esac
  [ -n "${CI_SHARD:-}" ] && [ "$CI_SHARD" != "$shard" ] && return
  if [ "$scope" != always ]; then
    key=$(python3 scripts/ci_cache.py key "$MANIFEST" "$scope" "$@")
    if [ -z "${CI_FULL:-}" ] && [ -n "$key" ] && [ -e "$CACHE/$key" ]; then
      printf 'skip %s (passed before, inputs unchanged)\n' "$label"; return
    fi
  fi
  out=$("$@" 2>&1); rc=$?
  if [ "$rc" -eq 0 ]; then
    [ -n "${CI_VERBOSE:-}" ] && printf '%s\n' "$out"
    printf 'ok   %s (%ss)\n' "$label" $((SECONDS - start))
    [ -n "$key" ] && : > "$CACHE/$key"
  else
    printf '\n=== %s\n%s\n    FAILED: %s (exit %s)\n' "$label" "$out" "$label" "$rc"
    fail=1
  fi
}
step()       { run_step full   "$@"; }   # reads anything: the safe default
step_own()   { run_step own    "$@"; }   # unaffected by edits to other check scripts
step_nocss() { run_step nocss  "$@"; }   # also never reads CSS
step_always(){ run_step always "$@"; }   # depends on the date or the machine

# --------------------------------------------------------------------------
# SWEEP ORPHANED CHROME PROFILES ON THE WAY OUT, WHATEVER THE WAY OUT IS.
# The browser stages below each delete their own profile in a cleanup() wired to
# process.on('exit'), and that is not enough: it does not fire on SIGTERM/SIGKILL, and the
# flatpak Chrome runs inside bubblewrap, reparented OUTSIDE the process group the check
# tries to kill -- so a stage that dies by signal or a cancelled run leaves a live headless
# Chrome holding a cdp-* profile. Four such orphans once filled a 1.6 GB tmpfs and made
# every later flatpak fail with "fallocate: No space left on device". A trap runs the sweep
# on normal exit AND on INT/TERM, so the class of leak is closed regardless of which stage
# died and how. See scripts/lib/chrome-profile.mjs.
sweep_profiles() {
  command -v node >/dev/null 2>&1 \
    && node scripts/lib/chrome-profile.mjs --sweep >/dev/null 2>&1 || true
}
trap sweep_profiles EXIT INT TERM

# THE SWEEP MUST NEVER KILL A STAGE THAT IS STILL RUNNING. It did on 2026-11-29 (cron swept
# mid-gate, every browser stage became a socket death with no verdict at all) because it killed
# any holder of a cdp-* profile, live or orphan. Pinned on the leaf formats the stages actually
# write, so a stage that renames its profile in a way the sweep cannot parse fails here.
step_always "review dates: machine-only commits do not move them" \
                                               python3 scripts/test-pagedates.py
step_always "ci cache: reruns whatever changed" python3 scripts/test-ci-cache.py
step_always "publish gate: no yes, no fresh check or a later edit stops a publish" \
                                               python3 scripts/publish-gate.py --selftest
step_always "profile sweep: reaps leftovers, spares live runs" \
                                               node scripts/test-chrome-profile.mjs

# ---------------------------------------------------------------- 1. our own gates
step "check-checklists.py: the bus list asks nothing its RV cannot have" python3 scripts/check-checklists.py
step "test-checklists.js: list rules match the shared equipment list" node scripts/test-checklists.js
step "verify.py: the site's own checks"        python3 scripts/verify.py
step_always "stage-site.py --check: every tracked file is published or named as left out" python3 scripts/stage-site.py --check
step_always "verify-content.py: verdicts still match the pages they cover" \
                                               python3 scripts/verify-content.py --strict
step "build-shell.mjs --check: nav and footer are in the HTML" \
                                               node scripts/build-shell.mjs --check
step "stamp_assets.py --check: every asset hash is current" \
                                               python3 scripts/stamp_assets.py --check
step "prerender-tools.js --check: tools ship their first answer in the HTML" \
                                               node scripts/prerender-tools.js --check
# A RETIRED URL IS A 404 NO OTHER GATE CAN SEE. On 2026-12-06 a Search Console email
# reported /tools/rv-fridge-board-finder as "Not found (404)" -- the pre-rename slug of
# the appliance board finder, renamed in 6b0d883ec and never redirected. verify.py
# resolves paths against the filesystem, so it proves a file EXISTS and can never see a
# 404 for one that was deleted; the .html twin 301s at the edge and then 404s one hop
# later, which is exactly how the class stays invisible. _data/redirects.json is the
# standing list of dead slugs and where each one lives now, and 404.html carries a copy
# that sends the reader on instead of dead-ending them. This step fails the moment the
# page and the list disagree, so a rename can never silently create a 404 again. The
# self-test proves the check and the target/source assertions can actually fail.
step "stamp-redirects.py --self-test: the retired-URL gate can still catch drift" \
                                               python3 scripts/stamp-redirects.py --self-test
step "stamp-redirects.py --check: 404.html carries every retired-URL redirect" \
                                               python3 scripts/stamp-redirects.py --check
step "stamp-heading-ids.py --check: every guide heading carries a stable id" \
                                               python3 scripts/stamp-heading-ids.py --check guides/'*.html'
step "stamp-heading-ids.py --check-dupes: no page carries a duplicate id" \
                                               python3 scripts/stamp-heading-ids.py --check-dupes '**/'*.html
# THE COLOUR IS ATTACHED TO CODE, OR IT IS NOT. verify.py already forbids a palette
# value appearing as a literal below the token layer, but on 2026-11-05 eighteen
# brand-tinted rgba() values, three theme-color generators and verify.py's own
# PALETTE list were all still carrying the old blue, so "the only place the look is
# defined" was false. This asserts the property T actually asked for: change
# scripts/brand-tokens.json, regenerate, and every one of these moves. Its self-test
# plants a restated hex, a hand-edited block and a stale theme-color and requires all
# three to be caught.
step "check-brand-tokens.py --self-test: the colour gate can still catch a leak" \
                                               python3 scripts/check-brand-tokens.py --self-test
step "check-brand-tokens.py: every colour is attached to a token" \
                                               python3 scripts/check-brand-tokens.py
# The two derivations that keep the directory honest, and the reason they are separate
# steps rather than one: --check on the listings builder proves every listing-derived
# block matches the JSON, and --check on the coordinate builder proves every name a
# listing uses resolves in ITS OWN state's table. The second one is what the old check
# could not see, when one coordinate file served three pages.
step "build-listings.py --check: generated blocks match _data/listings" \
                                               python3 scripts/build-listings.py --check
# THE BUSINESS ROW HAS ONE WRITER (2026-12-05). The state builder and the town builder each
# used to hand-write the business `<li>` (name, town, type, flags, call link), and the two
# copies drifted: the town copy printed the phone a different way on 1,129 rows and once
# shipped 5,312 tel-non-breaking errors the state pages never had. Both now call
# scripts/listing_row.py. The property to assert is the BUSINESS row specifically, not the
# class string: the nearby-towns list legitimately reuses `class="finder-region-row"` for a
# simpler row (a town link with a distance, no call link, no counter hook). The tell for a
# business row is `data-lk-kind="site"`, the click-counter hook only a business carries, so
# that is what may appear in exactly one .py file. The marker finds it; the count is the check.
step "one row renderer: the business row is emitted from a single .py file" \
    bash -c 'n=$(grep -rl "data-lk-kind=" scripts --include="*.py" | wc -l); \
             if [ "$n" -eq 1 ]; then echo "  one writer: $(grep -rl data-lk-kind= scripts --include=*.py)"; \
             else echo "  data-lk-kind= appears in $n .py files (want 1):"; \
                  grep -rl "data-lk-kind=" scripts --include="*.py"; exit 1; fi'
# The state photograph band (2026-10-21): every state page carries its photograph
# between the intro and the finder, and the alt text is the CREDITS.md record, the
# same one verify.py gates the hub tiles against.
step "sync-state-bands.py --check: every state page carries its photograph band" \
                                               python3 scripts/sync-state-bands.py --check
step "build-brand-hub.py --check: the recall page matches its data" \
                                               python3 scripts/build-brand-hub.py --check
step "check-rv-specs.py: every spec row names a maker page and a date" \
                                               python3 scripts/check-rv-specs.py
step "rv_specs.py: a figure from an old page copy is dated as one" python3 scripts/rv_specs.py
step "build-spec-page.py --check: the RV specs page matches _data/rv/specs" \
                                               python3 scripts/build-spec-page.py --check
step_nocss "build-coords.py --check: every listing name resolves in its own state" \
                                               python3 scripts/build-coords.py --check
step "build-my-rv.py --check: the My RV data matches the manuals and checklists" \
                                               python3 scripts/build-my-rv.py --check
step "test-my-rv.js: recall wording, upkeep by type, calendar link" \
                                               node scripts/test-my-rv.js
step "build-search-index.py --check: the site search index is current" \
                                               python3 scripts/build-search-index.py --check
# The place table, built from the same Census files the coordinate tables come from. Its own
# --self-test pins the cases that were silently missing (Indianapolis is a consolidated city,
# Baton Rouge a city-county, all of Hawaii is CDPs, "Boise" is filed as "Boise City"), and the
# builder refuses to write a file that has grown past its gzip budget without that being a
# decision somebody made on purpose.
step_nocss "build-places.py --selftest: the place table still carries every case it was built for" \
                                               python3 scripts/build-places.py --selftest
step_nocss "build-places.py --check: the place table is current and within budget" \
                                               python3 scripts/build-places.py --check
# Every URL we publish is extensionless (2026-10-04). GitHub Pages serves /directory/montana
# from montana.html, so the .html form was never required and naming it published the uglier
# address as canonical. The sweep rewrote 7,877 of them; this step is what stops them coming
# back, because generators build URLs from file names and there are a lot of generators.
step "clean-urls.py --check: every published URL is extensionless" \
                                               python3 scripts/clean-urls.py --check
# Does every record belong to the state whose file it is in? Nothing asked this before
# 2026-10-04, when a Northeast harvest wrote its whole candidate pool into all 11 state files.
# The gate reads the coverage text; build-coords.py --check covers the geography side.
step_nocss "check-state-assignment.py: every listing belongs to its own state" \
                                               python3 scripts/check-state-assignment.py
# The hub is grouped into the six regions in _data/regions.json (2026-10-04), so a reader who
# knows their state can find it and a reader browsing a corridor can browse a region. The cards
# stay hand-written because each carries a hand-picked state photo, alt text and a geography
# line; this checks the things a hand edit gets wrong -- a card under the wrong heading, a state
# with no card, a region the file does not declare, and order.
step_nocss "check-regions.py: the hub is grouped by region, completely and in order" \
                                               python3 scripts/check-regions.py
# The directory family's three gates, added 2026-11-28 after the full SEO report measured 952 town
# pages that are 99% identical to their same-state siblings (0.7% unique text in Texas), 1,003
# built directory URLs, and 6 of those URLs in Google's index with every gate green. Nothing asked
# how many copies of one page the site published, so `check-directory-uniqueness.py` asks: the URL
# ceiling, one full card per listing, and sibling uniqueness at 60% or more with 250 unique words.
# The self-test runs first (repo rule) and proves the measurement separates a copied page from a
# standalone one, in both directions, with chrome excluded.
step_nocss "check-directory-uniqueness.py --self-test: the duplication gate can still catch a copy" \
                                               python3 scripts/check-directory-uniqueness.py --self-test
# REPORT mode on purpose: the gates fail on today's tree (measured: 1,003 URLs against a ceiling of
# 250, 1,948 of 2,026 listings showing a full row on up to 110 URLs, 999 of 1,003 pages under 60%
# unique) and clearing them is the restructure build, not a hand edit. A red gate cannot sit on
# every push while that work is pending, so this step prints the worklist and exits 0. Flip it to
# --strict in the same commit that lands the restructure: strict must fail here first, and pass
# there, which is what makes the restructure's acceptance test mechanical.
# 2026-12-18, THE TOWN CUTOVER: the 952 town pages are gone, gates 1 and 2 pass, and this step now
# FAILS on them (--strict-structure). Gate 3 still reports: the state pages share the technician
# checklist, the claim form and the FAQ answers, and moving that copy to one page is the next step.
step_nocss "check-directory-uniqueness.py: no town copies, every listing's card on one URL" \
                                               python3 scripts/check-directory-uniqueness.py --strict-structure
# The parts hub is generated from _data/parts.json by scripts/build-parts-pages.py, the same
# contract the manuals pages have: the page on disk has to be what the generator produces, or a
# hand-edit has quietly forked it from its source.
step "build-parts-pages.py --check: the parts hub matches _data/parts.json" \
                                               python3 scripts/build-parts-pages.py --check
# The homepage ItemList is the block only machines read: what this site actually offers, 14 tools
# and 47 guides. Generated from tools/index.html and _data/guides.json rather than hand-kept,
# because a hand-kept list of 61 entries is invisible to every reader and every gate, and goes
# stale the first time a guide is added. This is what makes that impossible.
step "build-home-schema.py --check: the homepage ItemList matches the tools and guides" \
                                               python3 scripts/build-home-schema.py --check
# The UX doctrine gate (_todo/UX.md). Fails on anything unambiguously wrong — a link whose whole
# label is "Read more" and so carries no destination scent, and now any end-of-content link block
# with a DEAD or misplaced next-step link (a real dead end is not a worklist item). REPORTS the
# page-level worklist (guides still missing a block, focus-ring selectors to eyeball).
# A link a scanner cannot read the destination of is the cheapest way to lose a deep arrival.
step "check-ux.py: vague link labels, related-block coverage, focus rings" \
                                               python3 scripts/check-ux.py
# The generator that writes those blocks from _data/guide-next.json, self-test first (repo rule:
# a bug is not closed until the gate that would have caught it exists). The self-test reconstructs
# the insertion as data and negative-tests the two ways it went wrong: a page with no anchor, and a
# Related card whose closing-div depth walk overshot </main> and put the strip after the footer.
step "build-guide-next.py --self-test: link-block generator self-test" \
                                               python3 scripts/build-guide-next.py --self-test
step "build-guide-next.py --check: guide link blocks match _data/guide-next.json" \
                                               python3 scripts/build-guide-next.py --check
# The look's own gate (_todo/STYLE.md, "The four visual rules"). Centering and gradients may only
# appear on selectors we have decided they belong on, and the literal type and space counts are
# ratcheted so neither drifts up while the collapse onto the scales is pending. Seeded and
# re-seeded by `python3 scripts/check-style.py --discover`; negative-tested before it was wired
# here (forcing the ceiling to 40 fails the step and exits non-zero).
step "check-style.py: centering, gradients, and the two scales" \
                                               python3 scripts/check-style.py
# The two STRUCTURAL rules of the guides (NIGHT-WORKLIST.md item 5). Every guide content
# page sits inside `.sec prose` > `.wrap narrow` -- without it the page runs edge to edge
# on a phone -- and `.guide-go` belongs only on the card types that use it by design
# (.man-pinned, .man-tile, .promo), never on an ordinary guide tile. A generator that
# omits the layer passes check-generated.sh on BOTH sides of its own comparison, so this
# is the only thing that catches it. The default run proves its own failure modes first,
# so a structural check whose logic rotted cannot quietly report green.
step_nocss "check-structure.py: guide wrapper and guide-go placement" \
                                               python3 scripts/check-structure.py
# EVERY BLOCK SITS IN THE CONTENT COLUMN. check-structure.py above enforces the wrapper rule on
# GUIDE pages only, so a hub or a tool page could put a block straight into <main> and pass every
# gate. Three hubs did exactly that, and T found it by eye on 2026-10-15: "its aligned left, al
# the way on the edge of the page, it looks wAY out of place like a CSS error or something."
# A full-bleed element is a design decision, so the four that are deliberate are named in the
# script with their reasons rather than the check being loosened.
step_nocss "check-column.py: every block sits in the content column" \
                                               python3 scripts/check-column.py
step_nocss "check-column.py still catches a bare block" \
                                               python3 scripts/check-column.py --self-test
# A REFERENCE TO OUR OWN CONTENT CARRIES A LINK. Added 2026-10-13 at T's request: "We straight
# up refer to another section, but don't link out to it? That's a huge huge no no we should
# ALWAYS provide a link if we feel the need to mention another section we have content for."
# Wired only after the ten findings from its first run were fixed and its two false positives
# were taught to it - a question is not a pointer, and a word buried in a long heading is a
# collision rather than a named section. A gate that fails on correct prose teaches people to
# ignore it, which is the failure this whole pipeline keeps having to guard against.
step_nocss "cross-references still catch, and still do not over-catch" \
                                               python3 scripts/check-crossrefs.py --self-test
step_nocss "a reference to our own content carries a link" \
                                               python3 scripts/check-crossrefs.py
# ---------------------------------------------------------------- 2. behaviour
step "weight calculator"                       node scripts/test-weight-calculator.js
step "weight calculator, 100 real-world setups" node scripts/test-weight-calculator-cases.mjs
# The state brake table is a reference, and the thing that makes it worth having is that every
# threshold is quoted from the state's own code with the section named. A guessed limit is the one
# failure it cannot afford, so the test is mostly about what the page is NOT allowed to print.
step_nocss "state trailer brake laws"                node scripts/test-state-brake-laws.js
step "brake laws data matches the record"      python3 scripts/build-brake-laws-data.py --check
# A range in gives a range out, no default invents an answer, and the ends of a
# published range are named. The fuel tool's own honesty rules, pinned on the
# rendered panel text for a single-point input.
step_nocss "RV loan calculator"                     node scripts/test-rv-loan.js
step_nocss "battery runtime calculator"             node scripts/test-battery-runtime.js
step_nocss "claim store SQL and helpers"            python3 scripts/test-claims.py
step_nocss "claim check without a phone call"        node scripts/test-claim-verify.mjs
step_nocss "fuel cost calculator"                    node scripts/test-fuel-cost.js
step_nocss "tire date decoder"                      node scripts/test-tire-date.js
step_nocss "toilet valve finder"                    node scripts/test-toilet-valve.js
step_nocss "recall lookup"                          node scripts/test-recall-lookup.js
step_nocss "quick calculators on the tools page"     node scripts/test-tools-cards.js
step_nocss "Forest River page search and recalls"   node scripts/test-brandhub.js
step_nocss "Forest River page builder"              python3 scripts/test-brand-hub.py
step_nocss "converter finder"                        node scripts/test-converter-finder.js
step_nocss "water pump finder"                       node scripts/test-pump-finder.js
step_nocss "fridge board finder"                     node scripts/test-board-finder.js
step_nocss "anode rod finder"                       node scripts/test-anode-rod.js
step_nocss "water filter finder"                    node scripts/test-water-filter.js
step_nocss "test-snow-load.js" node scripts/test-snow-load.js
# The air conditioner start figure lives in the engine constant AND in the
# page prose, and the two must agree. This test reads both files and fails
# when they drift. It was written with the tool but never wired in, so it
# had never actually run in the gate.
step_nocss "watts to amps calculator"                node scripts/test-watts-amps.js
step_nocss "shore power load check"                  node scripts/test-power-load.js
# The solar tool's appliance list was rebuilt 2026-12-04 (typical watts from the
# cited tables, a Time-per-day select, a live total that fills the daily
# watt-hours box, and the 15 percent inverter loss on 120 V rows). This test was
# written with the tool but never wired in, so it had never run in the gate: wire
# it with the rebuild. It is negative-tested: moving the inverter loss to 10
# percent, or dropping the list's write into the daily watt-hours box, each fails
# and names the case.
step_nocss "solar sizing calculator"                 node scripts/test-solar-sizing.js
step_nocss "My RV prefill plan rules"                  node scripts/test-tool-myrv.js
step_own "My RV prefill and tools hub cards (browser)" node scripts/test-tool-myrv-cards.mjs
step_own "tool season buttons and bottom answer bars (browser)" node scripts/test-tool-seasons-bars.mjs
step_own "accessibility (axe)"                    node scripts/check-a11y.mjs
# THE LINK-VISIBILITY RULE. T, 2026-10-14, reading the weight calculator: "We have a link in the
# text you would never know as it doesnt look like a link, make a tool to detect this so we can
# fix it." Renders every page and compares each content link against its own parent element: a
# link with no difference in colour, underline, weight, background, border or shadow is invisible
# to the reader. It found 46 on 10 pages when it was written. Negative-tested by reverting the css
# rule and watching it name the 36 card links, then restoring.
# --sample SINCE 2026-10-31. The town pages took the site from 137 pages to 1,097, and this step
# renders each page in a browser at about a second each: unsampled it is 18 minutes on its own and
# the whole gate crosses an hour. The sample is deterministic (top-level pages, every hub, and a
# hashed spread of each family including the thinnest and richest town pages), so a broken link is
# not "not in this run's sample". THE FULL SWEEP IS STILL A REAL GATE and must be run before a
# release or when CSS touching link styling changes:
#     node scripts/check-link-visibility.mjs        # every page, no flag
step_own "link visibility"                        node scripts/check-link-visibility.mjs --sample
# DOES EVERY PAGE NAME ITSELF AS THE ONE TO INDEX? (added 2026-11-01)
# On 2026-11-01 all 950 generated town pages were found carrying the STATE page's canonical, so
# every one was telling Google it was a duplicate of its state page and must not be indexed. The
# site was 950 pages poorer and every step in this gate was green, because the one instrument that
# checks canonicals (check-indexability.py) needs the network and had been kept out of the fast
# gate for that reason. This is the offline half of it: no network, reads the built files, builds
# the URL each path publishes and requires the canonical to be that URL. Negative-tested the same
# day by pointing one town page's canonical back at its state (FAILED, named the page) and by
# adding a stray noindex (FAILED), then restoring (clean again over 1,095 pages).
step_nocss "indexability: every page names itself as canonical" \
                                              python3 scripts/check-indexability.py --local
# THE COMPONENT-CONSISTENCY RULE, and it is the gap the 2026-10-14 tools-hub bug fell through.
# check-style.py's centring rule runs ONE WAY: it catches centring nobody approved, and can never
# see centring that was approved in CENTER_OK and never written. T found the result himself --
# "the buttons for the tools aren't centered at the top. This should be caught by our visual
# balancing tool, lets figure out why it wasnt." This asserts both directions: every pill row on
# the pages it visits is declared centre, left, or any, and the first two are checked. Undeclared
# and stale declarations fail too. It brings its own browser and server, like the steps around it.
# Negative-tested: with the .tool-strip fix reverted it names the page and exits 1.
step_own "row alignment"                          node scripts/check-alignment.mjs
# THE HEADING RULE, gated rather than remembered. T, 2026-10-10: "This should be a site wide
# thing, we should probably make a rule and a tool to verify this." The tool found 669 headings
# sitting flush against the paragraph above them, all of them from one rule with margin-bottom and
# no margin-top, and one rule fixed all 669 -- which is exactly the kind of thing that creeps back
# one page at a time. It brings its own browser and server, like the a11y step above.
step_own "heading space"                          node scripts/check-heading-space.mjs
# THE SPACE IN THE MARKUP IS NOT THE SPACE ON THE SCREEN. T, 2026-11-24: "For the 'all 61 rv
# guides grouped by system' button the all 61 RV appears like theres no spaces -- All61RV guides,
# grouped by system." An inline-flex container STRIPS the whitespace at the edge of each text run,
# so `All <span>61</span> RV guides...` with gap:0 rendered "All61RV guides" -- and the markup was
# right, the DOM text was right, and every check in this file passed. It takes measuring the render
# against the markup. Negative-tested both ways: with gap:0 put back it names both homepage buttons
# at both widths and exits 1, and a --self-test step of its own zeroes the gaps so a later edit to
# the probe cannot quietly turn it into an instrument that agrees with a broken page.
step_own "word spacing can still catch a swallowed space" node scripts/check-word-spacing.mjs --self-test
step_own "word spacing: the space in the markup reaches the screen" node scripts/check-word-spacing.mjs
step_nocss "test-link-opportunities.py" python3 scripts/test-link-opportunities.py
step_nocss "directory rendering"                     node scripts/test-directory.js
step_nocss "every state page wires its own data"    node scripts/test-state-pages.js
step_nocss "manuals"                                 python3 scripts/test-manuals.py
step_nocss "geocoder self-test"                      python3 scripts/geocode-addresses.py --self-test
step_nocss "shop addresses"                          python3 scripts/test-addr.py
step_nocss "directory map page"                      node scripts/test-dirmap.js
step_nocss "parts hub"                               python3 scripts/test-parts.py
step_nocss "RV specs: page figures match the data, search finds them" node scripts/test-rv-specs.js
step_nocss "parts RV filter"                         node scripts/test-parts-filter.js
# Prose that explains itself instead of informing the reader. T, 2026-10-06, on two real
# sentences from the tools index: "the content is trying to sell the reasoning, instead of
# understanding the user is already there and there's nothing left to sell, just provide the
# information." Four rules, all of them constructions about the TELLING rather than the
# subject, and each carries a must-not-catch case in --self-test -- a first pass with broad
# patterns flagged 51 sentences of which nearly all were good prose. See the file header for
# what was deliberately NOT included and the evidence for leaving it out.
step_nocss "prose rules still catch, and still do not over-catch"  python3 scripts/check-prose.py --self-test
step_nocss "prose that argues with the reader"        python3 scripts/check-prose.py
# GATING NOW, because it earned it. RESEARCH 2026-10-05 found no maintained tool does keyword
# coverage, so this is our own, and the rule here is that a new check is proven before it is
# allowed to gate. It was: --self-test passes, a page was deliberately broken to confirm it fails
# and names the slot, and it went from 15 misses to 0 over 2026-10-06 as three of its own bugs
# came out (a stemmer that missed plurals, a unique rule comparing head words, and a fourth slot
# that penalised the site's own symptom-first opening style). Pages that declare no target are
# still reported rather than failed, because deciding a query is a decision, not a fix.
step_nocss "pages cover the query they target"    python3 scripts/check-keywords.py --strict
step "smoke test"                              node scripts/smoke-test.js
# EVERY PAGE'S SCRIPTS, IN THE ORDER THE BROWSER RUNS THEM (2026-10-23). Site search answered
# "Nothing matches" to every query in production while this suite was green, because
# smoke-test.js above runs each page's scripts from a HAND-KEPT list (PAGES) and the
# homepage's own <script src="assets/js/search.js"> tag was not on it. search.js captures
# window.RVSearchMatch at parse time and no real page loaded search-match.js before it, so
# it captured undefined and every score came back 0. A list of what to run cannot catch a
# bug caused by what the HTML actually asks for, so this derives the script order from each
# page and asserts: every src exists, every script executes, and every cross-script contract
# holds. Contracts are declared as data in the script. Negative-tested by deleting the
# matcher tag from the real index.html and watching it name the page and the fix.
step "page scripts still find a missing dependency" node scripts/check-page-scripts.js --self-test
step "every page: scripts exist, execute, and find their dependencies" \
                                               node scripts/check-page-scripts.js

# THE SEARCH QA RUN (2026-10-30). T typed "los angeles" into the homepage location field and the
# site answered nothing, because places were resolved from business records instead of from a
# table of places. The fix is assets/js/places.js and a rewritten assets/js/locate.js; this is
# the proof, and the gate that stops the class coming back. 110 real queries in seven groups
# (symptoms, makers, places, thin places, misspellings, addresses, nasties) plus every listing's
# base town, run against the SHIPPED files in a second.
# --self-test FIRST, and it rebuilds the defect as data: it empties the place table and requires
# the run to FAIL and to name Los Angeles. A gate that cannot fail is not a gate.
step_nocss "search: the gate can still catch the Los Angeles defect" \
                                               node scripts/check-search.js --selftest
step_nocss "search: 110 real queries and every listing town resolve" \
                                               node scripts/check-search.js

# ---------------------------------------------------------------- 3. structure
# The W3C checker is the authority on whether the markup is valid, and the one that found
# the fatal error on the homepage. It does not need installing: npx fetches the jar.
pages=$(git ls-files '*.html' | grep -v '^_' | tr '\n' ' ')
step_nocss "W3C Nu Html Checker, $(echo "$pages" | wc -w) pages" \
     npx --yes vnu-jar --skip-non-html $pages
step_nocss "html-validate (offline, adds the WCAG-technical rules)" \
     npx --yes html-validate $pages

# The same checker validates CSS with --css, so our stylesheet gets a parse check for no new
# dependency at all. That matters: a malformed rule is dropped SILENTLY by every browser, so the
# symptom is missing styling with no error anywhere.
#
# TWO KNOWN LIMITATIONS, filtered by name rather than silenced by a flag, because vnu's CSS mode
# predates what it cannot parse and both of these are ours-and-correct:
#   * `@property` -- registered custom properties. We use one deliberately: a rotating gradient
#     angle needs it or the animation cannot interpolate.
#   * `var()` inside a `conic-gradient(from ...)` angle -- vnu cannot resolve the variable.
# Anything else in the output still fails the step, so a genuine syntax error cannot hide here.
csscheck() {
  local out
  out=$(npx --yes vnu-jar --css assets/css/style.css 2>&1 \
        | grep -v 'Unrecognized at-rule “@property”' \
        | grep -v 'is not a “conic-gradient” value')
  [ -z "$out" ] && return 0
  printf '%s\n' "$out"
  return 1
}
step "W3C Nu Html Checker, CSS mode (two documented limitations filtered)" csscheck

# ---------------------------------------------------------------- 4. across pages
# REPORTING, NOT GATING, and the distinction is deliberate. Every step above reads one
# page; this is the only one that reads two at once, and it exists because two pages
# contradicting each other is what actually shipped (winterize-plumbing told readers to
# leave the dump valves open while start-here told them to close them, and both passed
# every gate). The section printed here is the narrow one: exactly two distinct values
# site-wide for one subject and unit, each on exactly one page, in sentences that share
# three content words. It is validated both ways: reintroducing the 120 F relief-valve
# figure makes it fire, and fixing it makes it silent. It still does not fail the build,
# because it is a prompt rather than a proof and a prompt that fails a build gets
# deleted. Full report, including the subject index: python3 scripts/cross-check.py
printf '\n=== cross-check.py: two pages naming one fact with different numbers ===\n'
# THIS STEP USED TO PRINT AND NOT GATE. The report was piped through sed for the excerpt and
# nothing read the exit status, so the local suite could pass while the GitHub workflow failed the
# same check. Found 2026-10-09, after a push went red on GitHub with the local run reporting green.
# --strict is what exits non-zero, so --strict is what runs here now.
if python3 scripts/cross-check.py --strict --only same-fact > /tmp/cc-ci.txt 2>&1; then
  sed -n '9,60p' /tmp/cc-ci.txt
  printf '    ok\n'
else
  sed -n '9,60p' /tmp/cc-ci.txt
  printf '    FAILED: cross-check.py: two pages naming one fact with different numbers\n'
  fail=1
fi

printf '\n=== linkhealth.py: a 404 is a moved page, not a dead source ===\n'
# OFFLINE, DELIBERATELY. The classifier itself makes network calls, but nothing network-related belongs
# in the fast gate: a flaky host would fail the build for reasons unrelated to the change. What runs here
# is the fixture set, which pins the verdicts that cost real damage when they are wrong -- the moved
# Thetford page that was mistaken for a dead one, the dead hosts that really are dead, the 403 challenge
# that must never read as a pass, and the 200 catch-all that is a live site rather than a dead one.
# Milliseconds, deterministic, and it keeps the checker from regressing. Real checking is on a timer.
if python3 scripts/linkhealth.py --selftest > /tmp/lh-ci.txt 2>&1; then
  tail -2 /tmp/lh-ci.txt
  printf '    ok\n'
else
  cat /tmp/lh-ci.txt
  printf '    FAILED: linkhealth.py: the link classifier no longer separates dead hosts from moved pages\n'
  fail=1
fi

# A SITEMAP THAT SUBMITS A 404 IS WORSE THAN NO SITEMAP (2026-10-31). build-sitemap.py --check
# has always detected an entry whose page is gone, and ci.sh never ran it, so nothing noticed when
# dropping 1,863 town pages left every one of them still listed for Google. build-all.sh runs
# --write, which now prunes; this step is what makes the drift fail a gate instead of shipping.
step_always "build-sitemap.py --check: every published page listed, nothing listed that is gone" \
     python3 scripts/build-sitemap.py --check

printf '\n================================================================\n'
if [ "$fail" -eq 0 ]; then
  printf 'every check passed\n'
else
  printf 'AT LEAST ONE CHECK FAILED -- read the first FAILED line above\n'
fi
exit "$fail"
