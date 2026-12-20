# OriginRV review batch 3: work order for Haiku 5.5 (Max)

Written 2026-12-17 by Claude Sonnet 5.5. This continues `_todo/HANDOFF-2026-12-17-haiku-bugfix.md` (batch 1, PR 15) and batch 2 (PR 16, by Claude). Read the batch 1 file's **Rules** section first. They all apply here. Key ones: never push to main, never merge, never run `verify-content.py --verify`, no em or en dashes, one commit per page, add files by explicit path, no side fixes.

## Source and scope

Source list: `~/Documents/rv-platform/_todo/duet-live-review-2026-12-16.md` (761 items, format `[severity] [category] Current: ... | Problem: ... | Fix: ...`, grouped under `## https://originrv.com/...` page headings). It was written by a model that read many pages through a paraphrasing reader, so many "Current" quotes are wrong.

**Only do items whose category is** `grammar`, `phrasing`, `consistency`, `house-rule`, or `link` **and whose Fix is fully spelled out in the review** (exact new wording or an exact target). Skip everything else: `fact`, `safety`, `thin`, `ux`, `unclear`, anything marked `high`, and any fix that would need you to look something up or add a claim.

## Per item procedure

1. Map the page heading to a file (`https://originrv.com/guides/x` is `guides/x.html`).
2. If that page is `verified` in `scripts/content-manifest.json`, skip the whole page and list it under VERIFIED-SKIPPED. Editing it fails the content gate and only a stronger model can clear that.
3. Search the file for the quoted Current text, after converting HTML entities to plain text. If it is not there exactly once, mark the item NOT-FOUND and move on. Do not guess or reword.
4. Apply the Fix. Keep it to the sentence quoted. If the file is generated (it says so in a comment, or its text comes from `_data/*.json` or a `scripts/build-*.py`), edit the source and run the builder, never the output.
5. One commit per page: `Review batch 3: <page>: <what>`, with the trailer line `Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`.

## Known false positives. Never "fix" these

- Jump link ids and `#fragment` links. All 50,517 resolve.
- "EDPM" typo, `/tools/food-storage` duplicate page, missing directory ZIP box, missing Shore Power menu item. All already fine.
- Middots in `manuals/brands.html`: generated, leave.
- Anything already done in PR 15 or PR 16: town pages, dolly sentence, outlets "nothing is charging" link, tire replacement link and Michelin text, Alde, homepage counts, snow load, outlets power-off, AC power-off, sewer smell propane, winterize pump step, anode rod, level towing nose-high, door striker, lithium test, Victron quote.

## Setup, size, and finishing

```bash
cd ~/Documents/rv-platform && git fetch origin && git worktree add ~/Documents/rv-platform-batch3 -b fix/review-batch-3 origin/main
```
```bash
cd ~/Documents/rv-platform-batch3 && export PATH="$HOME/.local/originrv-toolchain/node-v26.15.0-linux-x64/bin:$PATH"
```

Work through the review top to bottom. Stop after **25 pages edited** or when you run out of context, whichever is first.

Keep a progress file `_todo/batch3-progress.md` **in the main checkout** (`~/Documents/rv-platform/_todo/`, untracked): the last review line number you finished, pages DONE, VERIFIED-SKIPPED, and counts of NOT-FOUND and skipped items. A later session resumes from it. Update it after every 5 pages.

Finish: `python3 scripts/stamp_assets.py`, then `python3 scripts/verify-content.py --strict` (must say 0 drifting; if not, you edited a verified page: revert that page), then `python3 scripts/verify.py` (about 4 minutes, run it to completion, expect ALL CHECKS PASSED). Push `fix/review-batch-3`, open a PR titled `Review batch 3: wording and consistency fixes (N pages)`. Body: pages edited, counts, the progress-file summary, what you did not run. Post one board record (see the `desktop-ssh` skill: `mesh.py post`, from "Haiku on Ares"). Do not merge.
