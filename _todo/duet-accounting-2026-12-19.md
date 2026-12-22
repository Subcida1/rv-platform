# Claude Duet findings: what is in place and what is open

Checked against origin/main at 82940d14e (includes PR 50), on Dec 19, 2026. Corrected Dec 20, 2026: PR 51 was opened from a separate branch with the five safety fixes. Nothing was merged, and main was not changed.

Files in this folder:
- duet-live-status-2026-12-19.csv: all 761 live findings, one row each. Safety rows carry a hand verdict.
- duet-spring-status-2026-12-19.csv: all 81 spring-pack items.

## Short version
- **Safety (66 live items, read by hand against the live text):** 55 fixed on main, 9 partly, 2 open. PR 51 (open, not merged) adds the missing part of L118, L539, L572, L636 and L686.
- **Other live findings (695):** not read one by one, so UNVERIFIED. A text check finds the fix text on the page for 83 of them, but the quoted problem text is still on the page for 277. 43 of the 695 are high severity. Treat the text check as a lead, not a result.
- **PR 50 is merged**, not open as the heads-up said. It is on main at 82940d14e (merged 11:19 PM Pacific on Dec 19, which is 07:19 UTC on Dec 20; checks passed). My first live check still showed the old pages (dateModified 2026-12-18). A later check showed the new text live. I did not merge it.
- **Spring pack (81 items):** nothing on main. Two local drafts hold the work. fix/spring-pack-review (5a43d27bf) has 17 of its 18 safety rows present and 1 not checked. content/spring-bypass-and-ac-cover-drafts (e0080a04d) has 7 present, 2 partly, 8 missing and 1 not checked. Both are 215 commits behind main, with 18 and 11 commits of their own.
- **PRs 28, 29 and 30 were closed without merge** at 11:30 UTC on Dec 19 (03:30 Pacific), within one second of each other. Their branches still exist, and their fixes are not on main. I did not close them, and the record does not say why.
- **Mississippi brake row:** main has no Mississippi row. The brake-law page says the state code could not be read. I found no LexisNexis link on main or any branch I checked, so the open item as Duet described it does not match the current page.

## Safety: not fully fixed (11)
| ID | Page | Verdict | What is missing |
|---|---|---|---|
| L067 | parts | PARTLY | Propane points added: listed fittings, cylinder upright outside, soap test. Alias "fire pit BBQ hookup" is still on the page; "never connect indoor or unvented" not found. |
| L204 | solar-sizing | PARTLY | PR 50 adds a "Before you mount the panels" note that points to the fuse in the basics guide. Wire size and the MPPT note are not on the page. |
| L321 | rv-heating-off-grid | PARTLY | CO alarm present (see L319). Exhaust-outlet and listed-heater bullets not found. |
| L350 | rv-engine-overheating | PARTLY | Pull-off and hazard-lights step added. "Stop and switch the ignition off" is still unconditional; gauge-in-red and cool-down advice not found. |
| L532 | rv-lights-not-working | PARTLY | Fused jumper and meter check added. "The light limits the current, so nothing shorts" is still on the page. |
| L672 | freeze-damage-triage | PARTLY | Unattended use, 3 ft clearance and CO alarm present. Unvented propane heater line not found. |
| L118 | category pages | PARTLY | The eight category pages already link the recall lookup in their lower card. Missing on main: the /manuals/recalls link and the exact line Duet asked for. PR 51 adds the recalls-list link on each system page; the wording differs. |
| L539 | rv-outlets-not-working | PARTLY | The pedestal-breaker-first step is in the hot-skin box. Missing on main: the keep-away sentence and the non-contact tester sentence. The tingle line still says unplug immediately. PR 51 adds these. |
| L572 | rv-roof-leak-repair | OPEN | Step 1 still says "Kill the 12-volt supply"; no shore, generator, inverter order on main. The fix is on fix/sweep-w2-verified, not merged. PR 51 adds the cut-power order. |
| L636 | rv-refrigerator-not-cooling | PARTLY | The fuel-pump warning is on the fridge page. Missing on main: the tunnel and ferry propane-off rule. PR 51 adds it. |
| L686 | rv-solar-basics | OPEN | No "Can injure you" box on the basics page. The panel-cover point is on fix/sweep-w3b-substance, not merged. PR 51 adds a box with generic wording; it needs a stronger-model check. |

## Safety: fixed on main (55)
L066 parts, L068 parts, L069 parts, L070 parts, L082 start-here, L083 start-here, L145 kitchen-and-appliances, L177 snow-load, L178 snow-load, L194 watts-to-amps, L196 watts-to-amps, L212 tire-date-code, L213 tire-date-code, L218 state-trailer-brake-laws, L243 rv-converter-finder, L251 rv-appliance-board-finder, L259 rv-anode-rod, L274 shore-power-load, L289 rv-lithium-battery-not-charging, L301 rv-level-towing-setup, L308 rv-black-tank-clogged, L312 rv-chassis-battery-and-charging, L319 rv-heating-off-grid, L320 rv-heating-off-grid, L327 rv-propane-detector-beeping, L337 rv-entry-door-wont-latch, L344 rv-window-leaking, L346 rv-entry-steps-not-working, L353 rv-frame-cracks, L371 rv-water-heater-anode-rod, L402 rv-driving-motorhome, L419 rv-generator-sizing, L433 rv-macerator-toilet, L459 rv-pin-weight-and-payload, L464 rv-two-appliances-stopped, L469 rv-slide-out-leaking, L475 rv-delamination, L481 rv-condensation-inside, L516 rv-converter-not-charging, L538 rv-outlets-not-working, L548 rv-solar-not-charging, L558 rv-toilet-not-flushing, L562 rv-battery-not-charging, L594 rv-air-conditioner-not-cooling, L595 rv-air-conditioner-not-cooling, L600 rv-sewer-smell, L604 rv-sewer-smell, L609 rv-towing-capacity, L620 rv-tire-replacement, L629 rv-water-heater-not-heating, L653 battery-winter-storage, L654 battery-winter-storage, L664 tires-winter, L678 roof-snow-load, L684 rv-solar-basics

Fixed means the warning or step is on the page. It does not always mean the wording matches Duet's suggested fix. Several of these were still open in Duet's Dec 18 recheck. I did not trace which PR added each fix.

## Other live findings (695, text check only)
| Text check result on main | Count |
|---|---|
| Quoted text still on page; fix text not found | 277 |
| Changed or reworded: quoted text not on page; fix text not found | 177 |
| Likely fixed: fix text on page, quoted text gone | 78 |
| Not checkable: no exact quote (paraphrase) | 55 |
| Open or reworded: fix text not found on main | 35 |
| Check: quoted text only on another page | 32 |
| Mixed: quoted text and fix text both on page | 27 |
| Check: fix text found only on another page | 9 |
| Likely fixed: fix text on page (no quote to check) | 5 |

45 live findings (all severities) have their fix text only on a branch, not on main:
- fix/sweep-w2-verified: 16
- fix/sweep-w3a-substance: 12
- fix/sweep-w3b-substance: 10
- WT:rv-platform-w2: 5
- content/spring-startup-guide: 4
- content/spring-bypass-and-ac-cover-drafts: 4
- fix/spring-pack-review: 4
- spring-review-fixes: 4
- fix/sweep-w3c-substance: 4
- fix/sweep-w1-wording: 3
- fix/duet-recheck-pass: 1

## Spring pack (81 items)
- None of the five spring pages exists on origin/main. Their drafts are on local branches only. The hold stays until you approve.
- Safety rows, on fix/spring-pack-review (5a43d27bf): 17 present, 1 not checked (hub row 1, a page-structure item).
- Safety rows, on content/spring-bypass-and-ac-cover-drafts (e0080a04d): 7 present, 2 partly, 8 missing, 1 not checked.
- The other 48 page rows were not checked line by line on either draft.
- W02 (homepage wording) is fixed on main. The other W items and the anchor check apply to spring pages that are not on main.
- P01 items are plan decisions for T, not site changes.

## Branches and PRs
- PR 50 merged to main at 82940d14e, under the Subcida1 account, at 11:19 PM Pacific on Dec 19. I did not merge it. Duet's heads-up said it was waiting on your yes, so confirm whether you clicked merge.
- PRs 28, 29, 30 closed without merge at 2026-12-19 11:30 UTC. Their branches still exist: fix/sourced-safety-lines, fix/duet-recheck-pass, fix/sweep-w1-wording.
- PR 51 (open, not merged): https://github.com/Subcida1/rv-platform/pull/51, from fix/live-safety-open-20261220, five commits on origin/main 82940d14e. The local ci.sh run fails the content gate on two verified guides, rv-roof-leak-repair and rv-refrigerator-not-cooling, until a stronger model re-verifies them. GitHub checks were not read again for this note.
- Spring branches on GitHub: none. The local spring branches are not on GitHub.
- The w2 worktree (rv-platform-w2) has uncommitted changes in 5 text files. They have not been reviewed.
- HTML pages changed on main in commits since Dec 18: 152.

## Decisions for T
1. PR 50: confirm the merge was your call. The heads-up said it was waiting on your yes. The new text is live now (checked after the merge).
2. Safety fix PR: PR 51 is open with the fixes for all five items (L118, L539, L572, L636, L686). Its local CI failure is the content gate on two verified guides, which a stronger model has to re-verify first. Merging is your call. Nothing has been merged.
3. Spring: choose which draft to use. fix/spring-pack-review has most of the fixes; e0080a04d does not. Both need a rebase onto main. Nothing goes to main without your approval.
4. The other 695 findings. Hand-checking all of them is the costly option. My recommendation: hand-check the 43 high-severity ones first, and leave the other 652 marked UNVERIFIED.
5. Mississippi: official code only, per your rule. The state portal serves no text to scripts, so this needs a manual copy from a browser or another official source.

## Method and limits
- Safety: each item read against the page text on origin/main 82940d14e. Verdicts are my reading, not a second reviewer.
- Other findings: the quoted problem text and fix text were searched in the page text, with quotes and dashes normalized. Paraphrased findings cannot be checked this way. A fix can match on another page.
- Spring: keyword checks on the two drafts. Not a line-by-line read.
- Correction, Dec 20: L118, L539 and L636 were first marked OPEN. Part of each fix was already on main, so they are PARTLY. A search for "fuel station" missed "fuel pump" on the fridge page.
- The only files that changed between the earlier check (242f1ebad) and 82940d14e were PR 50's six files: four tool pages, the sitemap and the content manifest. The earlier verdicts still hold.
