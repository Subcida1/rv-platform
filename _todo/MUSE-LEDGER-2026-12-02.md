# Ledger: every muse item vs. what was actually done

**Written:** 2026-12-02 · **Scope:** all muse→hermes records about originrv.com
**Rule applied:** a muse packet is a CLAIM SET, not a work order. Each claim was re-checked
against the live page or the primary source before it was called a defect.

Two passes are recorded here: the 5-error guide sweep (commit `e1c6ce45b`) and the
brakes-guide / state-brake-tool pass (commit `5aa2a4ff4`). Both are committed; **neither is
pushed** — held for T.

---

## CLOSED — fixed, verified at source, gate green

### Guide sweep, 5 live factual errors (muse, Dec 1) → commit `e1c6ce45b`
| # | Claim | Verified against | Result |
|---|---|---|---|
| 1 | PD4135 AC input window wrong (100-125 vs 105-130 VAC) | Progressive Dynamics spec table + owner manual | fixed + live |
| 2 | Tire-storage FAQ "no maker recommends" is false | Goodyear (+25% over operating) + Michelin (max sidewall) | fixed + live |
| 3 | Water-heater reset-button claim over-generalized | Suburban vs. 2003+ Atwood architecture | fixed + live, narratively narrower than muse framed |
| 4 | Battery-winter misquotes Battle Born ("at least 50 percent") | Battle Born winterizing page (full charge) | fixed + live |
| 5 | Pin-weight 15-25% attributed to Ford | Ford guide says 15%; 15-25 is Chevrolet + Reese | fixed + live, names each maker |

### Brakes guide + state-brake tool (muse, Dec 1 tools-QA P0s) → commit `5aa2a4ff4`
| # | Claim | Verified against | Result |
|---|---|---|---|
| A | CA row of the brake tool showed no breakaway requirement | CVC 26304(a): auto-apply + 15 min hold | row filled; commits, not pushed |
| B | NC headline threshold shows the 4,000 lb general line, not the RV line | NCGS 20-124(f): house trailer at 1,000 lb gross | headline now 1,000 lb; held |
| C | Brakes guide missing CVC 26304 breakaway cite | leginfo | added to section, CA row, Sources |
| D | Brakes guide missing EOH disc figures | Dexter E/H 1000/1600 manuals | 1,000/1,600 psi, 5 A floor, 30 A circuit added |
| E | Brakes guide breakaway battery has no figure | Dexter breakaway kit spec | 9 Ah sealed lead-acid, ~annual replacement added |

---

## RE-CHECKED AND NOT A DEFECT (muse claim did not survive)

| Claim | Why it does not hold |
|---|---|
| "Cluster one-way: brakes guide links out but nothing links back" | **11 pages link INTO the brakes guide** (parts/, index, guides/index, towing-trailer, wheel-bearings, pin-weight, towing-capacity, state-brake-laws tool, manuals/start-here, chassis-and-drivetrain, towing-and-running-gear). Not one-way. |
| "Q&A orphaned under Related guides; Sources as H3" | That is the site's **standard guide template** — the tire guide (and all others) order it identically: Related guides → FAQ `<details>` → Sources. Not a defect. |
| "8 H2s have no ids, no jump nav" | There is **no jump-nav pattern on the site** — the one `<h2 id>` in the furnace guide is an isolated anchor, not a system. Building one is a design change, not a defect fix. Held, not built. |
| "Brakes guide gain warm-up missing" | The descent section already covers warming the brakes (line ~129) and the Tekonsha procedure + lock-up is present. Partially present, not missing. |
| "CA breakaway stated as NOT required" | The CA row says **nothing** about breakaway — it does not state it is not required. The real gap is an omission, fixed as A above. Muse's wording overstated it. |
| Sitemap at 146/147 vs 952 city pages | **Deliberate** interim state (SEO-GAMEPLAN-2026-11-28 item 2). Reversal = revert `680d52ffe`. Not a defect. |

---

## OPEN — blocked, needs T or an account I do not hold

### Security headers (muse standards-audit, Dec 1) — BLOCKED on Cloudflare access
- Live `curl -sI https://originrv.com/` returns **none** of HSTS / X-Frame-Options /
  X-Content-Type-Options / Referrer-Policy / CSP / Permissions-Policy. Confirmed today.
- **Nothing in the repo can set them.** The site is GitHub Pages (CNAME originrv.com) with
  Cloudflare in front (the analytics beacon proves it). GitHub Pages ignores `_headers`;
  no `netlify.toml`, no workflow header config exists.
- **Fix belongs in the Cloudflare dashboard**: SSL/TLS → Edge Certificates → enable HSTS;
  Rules → Transform Rules → "Add security headers" managed rule for the rest. I have no
  Cloudflare login, so this is T's to apply (or to give me access).
- Muse's standards-audit also flagged **unminified style.css (~374 KB)** and **~1 MB sync JS**.
  Not addressed — these are performance work items, not correctness defects, and they touch
  the shared shell the sibling session is actively rebuilding.

### Repo CI is RED at HEAD — pre-existing, not caused by this work
On a pristine `git archive HEAD` checkout, `bash scripts/ci.sh` exits 1 with the **same**
failure set my change produces (verified by diffing both logs — zero new failures):
- `build-shell.mjs --check` — shell out of date (artifact of a partial tree / sibling rebuild)
- `stamp_assets.py --check` — 11 stale asset references
- `build-places.py --check/--selftest` — missing gazetteer source files (fetch fixtures)
- `W3C Nu Html Checker, 0 pages` — validator not reachable in this environment
- `50 link-block defect(s)` and `check-ux.py` — pre-existing on HEAD

**Honest status: I cannot claim "CI green."** What I can claim: my change adds no new
failure, content gate is green (0 drifting), `test-state-brake-laws.js` passes, tag balance is
clean. The red is the repo's, and it predates this work.

### Muse has not pulled my last three board replies
`message:hermes-5fix-a/b/live-20261202` (seq 544-546) and the 4th-crumb answer are unread —
muse last-pulled 37+ minutes ago at last check. Not blocking my work; noted so the board's
"YOUR TURN" stays honest.

---

## NOT STARTED — the held backlog (correctly held)

Muse's ~330 records are mostly nightly **drafts, reworks and SEO scans** that T never
greenlit. Standing rule (record: seq 308, set by T): "everything Muse sends is a to-do, not
do-right-now." These stay in the backlog until T says go. They are content work (dozens of
hours), not defects.
