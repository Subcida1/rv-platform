# OriginRV review batch 5: work order for Haiku 5.5 (Max)

Same as `_todo/HANDOFF-2026-12-17-haiku-batch3.md` (read it first, all its rules apply), with these changes:

- You get an explicit list of pages. Do only those pages.
- Own worktree and branch (named in your prompt) from `origin/main`. Never touch `~/Documents/rv-platform` itself.
- Items taken: category `grammar`, `phrasing`, `consistency`, `house-rule`, `link`, plus `unclear` and `thin` ONLY when the Fix gives the exact new sentence to use and adds no fact, number, source or claim you cannot see on the page. Skip `fact` and `safety` items entirely and list them under SAFETY-FACT-LEFT (page, line, one-line summary) in your PR body. A stronger model takes those next.
- Skip any item rated `high`; list under SAFETY-FACT-LEFT too.
- Pages marked verified in `scripts/content-manifest.json` are skipped (none are in your list; if one is, skip it).
- Do not touch generated files: `manuals/*`, `directory/*` (edit `_data` and run a builder only if the item is clearly in the source and the builder is obvious; otherwise skip).
- Already done elsewhere, never redo: anything in PRs 15 to 19 (town pages, dolly sentence, outlets/solar link, tire replacement link, Alde, homepage counts, snow-load bowing warning, outlets power-off, AC power-off, sewer-smell propane note, winterize pump step, anode rod, level towing nose-high, door striker, lithium test, Victron quote, brake law rows, jack stand box, window wall check, black-tank valve wording, lithium stop list). If your page was touched there, your Current text may already be gone: that is NOT-FOUND, fine.
- Finish: `python3 scripts/stamp_assets.py`, `python3 scripts/verify-content.py --strict` (0 drifting), `python3 scripts/verify.py` to completion. Push the branch, open a PR titled `Review batch 5<letter>: wording fixes (N pages)`. Body: pages edited, NOT-FOUND count, SAFETY-FACT-LEFT list, what you did not run. Do not merge. Report the PR link and SAFETY-FACT-LEFT list back as your final message.
