# SEO gameplan, 2026-11-28

Source: the full-site SEO report of 2026-11-28 (`_log/reports/2026-11-28-full-seo-report.md`) was
handed UP to the Claude desktop lane as a self-contained brief (`claude-bridge/outbox/BRIEF-seo-gameplan-20261128.md`)
asking for a fix plan plus a content-enhancement program. Reply:
`claude-bridge/outbox/REPLY-hermes-20261128-093618.md` (29,339 bytes, landed 210s after dispatch;
the client soft-timed-out at 180s first, and the reply is real). Verdict recorded `good`.

Nothing in this file is approved work. It is the plan to rule on. T's decision is section 2's
structure question.

---

## Part A. Hermes' verification of the plan's claim set (measured locally, 2026-11-28)

A lane reply is a claim set, not an answer. Checked before presenting:

1. **"Family counts sum to 64, not 73; find the 9."** Correct, and now resolved from the sweep the
   report was built on (`_log/reports/coverage-latest.json`, generated 2026-11-28T01:03Z, 1,098 URLs,
   exactly 73 "Submitted and indexed"). The 73 are:

   | family | indexed | of |
   |---|---|---|
   | guides | 39 | 61 |
   | manuals | 6 | 11 |
   | tools | 10 (hub + 9 tools) | 15 |
   | parts | 1 (`/parts/` hub) | - |
   | directory | 13 (hub + **6 state pages** + 6 town pages) | 1,002 |
   | root (about, contact, privacy) | 3 | 3 |
   | home | 1 | 1 |

   So the report's family table understated the directory: it counted only the 6 indexed TOWN pages
   and omitted the 6 indexed STATE pages plus the three hubs. **The state-page shape is already the
   shape Google accepts (6 of 46 state pages indexed, against 6 of 952 towns).** That is measured
   support for the plan's ruling C, from the instrument the report itself used.

2. **"One canonical mismatch (`/directory/`, which matches itself) is a contradiction."** The
   contradiction is real and it is stale data, not a live defect: the sweep's `/directory/` row
   carries `lastCrawlTime 2026-09-22T01:45Z` and `userCanonical /directory/index.html` from that
   crawl, while the live page today declares `https://originrv.com/directory/`. Two months between.

3. **Plan item 1 (hub URL identity audit) is already done, and it comes out CLEAN.** Measured live
   for all five hubs: `curl -sIL` returns one 200 with zero redirects, canonical = the clean
   self-URL, and the `<loc>` in the sitemap matches, for `/guides/`, `/manuals/`, `/tools/`,
   `/parts/`, `/directory/`. All four values agree on every hub, so the trailing-slash hypothesis is
   falsified. `/tools/`, `/parts/` and `/directory/` are structurally identical hubs and they ARE
   indexed. `/guides/` and `/manuals/` are thin link lists, which is a content problem, not a form
   problem. Item 1's own acceptance test says this outcome is the cheap win: the audit is closed,
   not queued. Its second half (200 to 300 words of intro prose on both thin hubs) is real work and
   is the report's item 2.

4. **"Bing at a third of Google's impressions" is wrong in the report** (1,152 against 2,189 is
   roughly half), and the plan is right to call the sample thin: 27 clicks total.

5. **The tree is clean.** `git status --porcelain` returns 0 files at `af28be462`; the report's note
   about another session's uncommitted work is stale.

6. Not checked locally, because it is not in the repo: the Cloudflare wildcard-redirect mechanics in
   the plan's migration section. Free-plan wildcard matching and the expression length limit are
   stated as beliefs by the lane and must be confirmed in the dashboard before any cutover step
   depends on them.

---

## Part B. The plan, verbatim from the Claude lane

Hours below are my estimates, not measurements. Where I rely on a Cloudflare or Google behaviour from memory and cannot check it from here, I say so.

---

## 1. Verdict

**The binding constraint is Google's crawl demand for the whole host: a 68-day-old domain with no external links, whose URL population is 87% near-duplicates, gives Google no reason to fetch the other 1,025 URLs. The report's diagnosis is right in direction, wrong in mechanism, and its causal claim is untested.**

Where the report is wrong, thin or over-claimed:

1. **"Crawl budget" is the wrong frame.** About 1,100 URLs, 78 KB pages and a 383 ms TTFB means Google is not capacity limited. "Discovered, currently not indexed" on 751 URLs means Google scheduled them for later because it does not expect them to be worth fetching. That is crawl demand, set by host quality and external links. The distinction changes the fix: a budget problem is solved by making pages cheaper, a demand problem is solved by removing low-value URLs and earning links.
2. **Duplication as THE cause is a hypothesis, and authority is a co-cause.** The 22 unindexed guides, 5 manuals and 6 tools are not duplicates. Even with zero town pages, a 68-day-old domain with no links would not have everything indexed. Collapsing the towns is necessary (it stops the drag and is the cheapest lever) but not sufficient. Section 8 turns this into a test that can fail.
3. **"Nothing to fix on hygiene" is over-claimed.** Zero duplicate titles and a median of 2,416 words measure the template, not the page, and the repeated 143-business list inflates the word count. Those checks are blind to exactly this problem. Also, the report's own evidence has a loose thread: "one canonical mismatch (`/directory/`, which matches itself)" is a contradiction. The three hub pages are the ones in trouble (`/guides/` discovered not indexed, `/manuals/` unknown to Google, `/directory/` mismatched) while their children index. A URL-form disagreement on hubs (trailing slash or not) across canonical, sitemap, nav links and the edge rule fits that pattern. It is a ten-minute test (fix item 1). Also: the family counts sum to 64 indexed, not 73. Nine indexed URLs are unaccounted for. Find out what they are.
4. **The oscillation is real, but most "on" days are impressions at position 60 to 80** (the top guide sits at 66.7, its target query at 77). Impressions that deep are not demand: few people reach them and a tiny ranking flip switches them on or off. Read it as "the host sits at the edge of being served", which agrees with point 1. Do not build work on the "host-level decision" story. It is unproven.
5. **"Guides are accepted" is over-claimed.** Indexed is not ranking. Guides average position 29.5 and the top one is on page seven. They need re-aiming at queries a new domain can win, not only more links.
6. **The mobile versus desktop paragraph is noise.** 23 clicks in total, 0.92% against 1.35% is a difference of one or two clicks. Do nothing about it.
7. **Bing arithmetic:** Bing's 1,152 impressions are about half of Google's 2,189, not a third. And 1,152 of its 1,190 all-time impressions came in the last 30 days, so "converts twice as well" rests on 27 clicks. The direction (Bing is growing) is real, the sample is thin. Its zero inbound links is a weak instrument: Search Console's Links report (UI, free) was not consulted and is the second opinion.
8. **The AI channel claim is asserted, not measured.** 19 ChatGPT sessions is a real result, but the report never says which pages earned them, and "rewards passages not rank" is a belief. ChatGPT search is widely reported to draw on Bing's index among its sources, so Bing's index growth is that channel's supply line. Pull the landing pages (fix item 3).
9. **"Direct 59%"** almost certainly includes T's own visits on a site this small. Do not read it as brand demand, and do not use sessions as a success metric.

---

## 2. The structure ruling: (c), one home per listing, state or region pages as the unit

**The one question T decides:** "Does a business's full listing live on a town page, or on a state or region page?"
**My recommendation:** on the state or region page. A town keeps its own URL only where it has earned one.

### The rules (all mechanical, all generated from `_data`)

- **One home per listing.** A listing's full card renders on exactly one indexable URL. Everywhere else it is at most a one-line link. This kills the "143 copies of California" problem by construction.
- **State page is the default home.** A state with 60 or fewer listings is one page: H2 per region where the data has regions, H3 per town with that town's businesses under it. The median state has 34 listings, so most states are one page.
- **States over 60 listings** (TX 174, CA 143, plus whatever the count shows) get region pages of about 25 to 60 listings each, and the state page becomes a short hub (summary, derived stats, region cards, no full list). California already has 12 region sections in the data: use them, merging small ones. For other big states derive regions mechanically (metro areas with at least 12 listings, plus one "other areas" page). If more than about 10 states are over 60, raise the threshold to 80 rather than hand-building more region maps.
- **A town gets its own URL only if** it has at least 5 listings homed in it AND its page passes the uniqueness gate (at least 60% of its text unique among sibling pages, at least 250 unique words). Expect 20 to 60 towns, but compute it from `_data` before T fixes the number. Cap the kept set at about 40 so the edge rule expression stays short (below).
- **Promote by evidence, not by guess.** When Search Console shows a region page earning impressions for a town name, that town becomes a candidate for its own page. The structure is generated, so promotion is cheap and reversible.
- **The shared boilerplate leaves the directory.** The ~1,152 shared words ("Before you call", "What do you need?", "What a listing carries", "What to look for in an RV technician", FAQ, "Where to go next") become ONE guide, "How to choose an RV repair shop and what to ask before you drop off your RV", linked from every directory page. The content is good. Repeated 952 times it is the problem, written once it is a page that can rank.
- **No pages for individual listings.** Use fragment anchors (`#business-slug`) if the claim flow needs them.

Result: directory URLs go from 1,002 to roughly 120 to 200 (50 states, regions, kept towns, the mobile page, the one guide). The sitemap goes from 1,098 to roughly 250.

### Why (c), not (a) or (b)

- **Against (a), pure 50 state pages:** California's 143 and Texas's 174 on one page is the 120 KB page again, with a weaker answer, and it throws away the region groupings that map to real searches.
- **Against (b), deepen 952 towns:** 2,026 listings over 952 towns is about two per town (Modesto's own block has 3). There is not enough town-specific truth to write 952 genuine pages. Any filler written to pass a gate is the same mistake in new words, and it keeps 952 URLs asking for crawl.
- **Demand evidence:** the only measured demand is for manuals and guides. The whole directory earned 19 impressions in 30 days. Town-level queries ("rv repair modesto") are won by Maps, Yelp and the businesses' own sites, and a domain with no links will not displace them. A curated list is the answer to state and region queries and the long tail inside them. So tell T plainly: **this restructure is mostly about stopping the drag on the rest of the site. Expect close to zero directory clicks in the next 90 days.**
- **Crawl demand:** it removes about 900 URLs that tell Google "this host is mostly copies" and concentrates internal links on about 150 directory pages that carry real, distinct content.

### Migration of the 952 existing URLs

| URL class | count | fate |
|---|---|---|
| The 6 town URLs Google indexed | 6 | Look each up (`gsc.py inspect` plus the page table). If the town is in the keep set it stays, otherwise it joins the 301 group. |
| Towns meeting the keep rule | ~20 to 40 | Same URL, rewritten to hold only that town's own full cards. The parent shows one-line links. |
| Every other town | ~910 to 930 | **301 to the parent state page** (see mechanics). The town's own listings (the 13 to 186 words that differed) move into that town's H3 section on the parent. |
| 50 state pages | 50 | Same URLs, rewritten per the rules above. |
| New | ~60 to 150 | Region pages, the mobile page (section 4.5), the boilerplate guide. |

Since 946 of the 952 were never indexed, there is almost no ranking to protect. That makes this migration low risk and makes a clean cutover better than a slow phase-out.

**Redirect mechanics (Cloudflare, since the repo cannot redirect).** One rule, not 900. A Redirect Rule matching `https://originrv.com/directory/*/*` with a wildcard target of `https://originrv.com/directory/${1}/`, status 301, with an exception clause listing the kept town paths. I believe wildcard matching is available on the free plan and that free plans have a small rule count and a ~4,096 character expression limit, but confirm all three in the dashboard. The generator should emit the exact expression to a file (`edge/town-redirect-rule.txt`) so T pastes rather than types. Place it after the live `.html`-twin rule. Town `.html` forms then take two hops (twin rule, then this one), which is acceptable because they were never indexed.

Trade-off: towns in big states land on the state hub, one click short of their region page. A per-town region redirect needs a lookup the edge cannot do on a free plan. Fallback if wildcard replacement is not available: generate tiny stub files for each removed town (instant `meta refresh` plus `rel=canonical` to the target, nothing else). That is weaker than a 301 but Google follows it. Do not plan on Bulk Redirects, whose free-plan list is far smaller than 952.

### Order of operations and the states that must not break

1. **S0, today.**
2. **S1, day 1 (interim, reversible, 30 minutes):** remove the 952 towns from `sitemap.xml`. Pages stay live and linked. Nothing breaks, the sitemap hint stops advertising copies, and it starts the clock.
3. **S2, build:** generator, gates, new pages, and the new guide are ready on a branch. CI green with the new gates (item 4 fails on today's tree first, which proves the gates work).
4. **S3, deploy new pages** while old towns still exist. For at most 48 hours the region pages and old town pages overlap. That is acceptable only because the towns are out of the sitemap and unindexed.
5. **S4, publish the Cloudflare rule** (targets exist and return 200). Edge rules run before the origin, so files can be deleted after with no 404 gap.
6. **S5, deploy the deletion** of removed town files, final sitemap, and internal links flipped (state pages link to their own H3 sections, never to a removed town).
7. **S6:** IndexNow-submit the old town URLs (Bing re-fetches and sees the 301), resubmit the sitemap in Search Console, "Request indexing" on the hubs and top states (a handful per day).

**Never:** delete before the rule is live; link internally to a redirected URL; leave a redirected URL in the sitemap; point a rule at a page that is not yet a 200; ship the rule with a stale kept-town list (curl every kept town after).

### How to prove it worked

- **Edge:** a script walks every old town path from `git ls-tree` on the pre-cutover commit and runs `curl -sI`. Pass: 952 of 952 return a 301 whose target returns 200 (kept towns return 200 directly). Zero 404s, zero loops.
- **Build:** the new gates (item 4) pass: sitemap URLs all built and 200, no internal href to a removed form, uniqueness at or above 60% on every directory page, URL ceiling holds.
- **Search Console:** Page indexing report shows "Page with redirect" rising toward ~900 (expected and harmless) and "Discovered, currently not indexed" falling. Expect weeks, not days.
- **Bing:** a sample of old URLs in Bing's URL Inspection shows the redirect after IndexNow.

---

## 3. Ordered fix plan

Order is by impact per hour with dependencies respected. Total about 26 hours of build work.

**1. Hub URL identity audit** (`/guides/`, `/manuals/`, `/directory/`).
- Change: for each hub, make four values byte-identical: sitemap `<loc>`, `rel=canonical` href, the nav href, and the final URL after `curl -sIL` (must be a 200 with zero redirects). Fix whichever disagrees at its source (head template or shell builder, sitemap builder, edge rule). Also give the homepage an in-body link, with descriptive anchor text, to each hub.
- Effect: if the forms disagree, the hubs become known to Google and the "one canonical mismatch" disappears. If they all agree, the hypothesis is dead and the cost was ten minutes. Instrument: `gsc.py inspect` on both slash forms, comparing "user-declared canonical" with "Google-selected canonical".
- Effort: 1 to 2 hours.
- Acceptance: a script prints one row per hub with the four values identical, and `gsc.py inspect` after recrawl shows no canonical mismatch. Then "Request indexing" on all three hubs.

**2. Freeze, and take the towns out of the sitemap (interim S1).**
- Change: town generator refuses to add pages beyond the current 952 (a ceiling, CI-enforced); sitemap builder excludes `/directory/<state>/<town>`.
- Effect: stops the hole deepening and stops the sitemap advertising copies. Instrument: Search Console, Sitemaps report, "Discovered URLs" for `sitemap.xml` falls from 1,098 to about 146.
- Effort: 1 hour.
- Acceptance: `grep -c` for town paths in `sitemap.xml` returns 0, the state pages and hubs are still present, CI green.

**3. Three pulls, committed as a baseline doc** (`docs/seo-baseline-20261128.md`).
- (a) Search Console **Links report** (UI): external links total, top linking sites. (b) GA4 landing pages for session source `chatgpt.com` (the 19 sessions): which pages, what shape. (c) Search Console page-to-query for `/manuals/brands` and for every guide: queries at positions 8 to 40. Also identify the 6 indexed town URLs and the 9 unaccounted indexed URLs.
- Effect: gives the content program real targets, and the AI shape becomes observed instead of assumed.
- Effort: 1.5 hours (T can do (a) in five minutes).
- Acceptance: the file exists with those five numbers or lists, dated.

**4. CI gates, written before the restructure.**
- Change, in `scripts/ci.sh` and a checker next to `check-ux.py`: (a) sibling uniqueness at or above 60% and 250 unique words for every directory page (reuse the script that produced the 0.7% figure), (b) every sitemap URL is a built file, returns 200, is not redirected and has no noindex, (c) no internal `href` to a `.html` form or a removed town, (d) directory URL ceiling, (e) no listing's full card on more than one URL.
- Effect: the duplication cannot silently come back. Instrument: CI itself.
- Effort: 3 hours.
- Acceptance: run against today's tree the gates FAIL on (a), (d) and (e) (proof they bite), and PASS after item 5.

**5. Directory restructure in the generator** (the town generator, the state-page generator, `_data`).
- Change: the rules in section 2, including the boilerplate guide and the cutover-ready `edge/town-redirect-rule.txt`.
- Effect: unique text per directory page from 0.7% to 2.3% to 60% or more; directory URLs 1,002 to about 150; build output from 75.7 MB to a fraction (measure with `du`). Instruments: the uniqueness script, `du`, the sitemap URL count.
- Effort: 7 to 9 hours.
- Acceptance: item 4's gates green, every listing appears as a full card exactly once, state and region pages each at most about 60 listings, CI green.

**6. Cutover** (S3 to S6 above).
- Change: deploy, Cloudflare rule, deletion deploy, sitemap, IndexNow, Search Console resubmit.
- Effect: Google and Bing see a host that is no longer mostly copies. Instrument: weekly URL Inspection sweep (the content-pages number in section 8).
- Effort: 2 hours.
- Acceptance: the 952-path curl sweep passes (section 2), and `gsc.py` shows the new sitemap read.

**7. Link from the strongest pages outward.**
- Change: `/manuals/brands` (position 11, 462 impressions) and the homepage get contextual, in-body links to the other manuals, relevant guides, the tow calculator and the state pages. Guides that end in "find a shop" link to the matching state or region page.
- Effect: passes whatever Google has learned about the best-performing page to pages it has not fetched. Instrument: the Links report, internal links column, for each target.
- Effort: 2 hours.
- Acceptance: every hub, state page and region page has at least 3 in-body inbound links from content pages (script-checked).

**8. The 53 in-body guide links**, using the shape ruled on 2026-11-23, driven by `guide-next.json` and `check-ux.py --guides`.
- Effect: internal links are the only crawl lever that is free. Instrument: the same worklist.
- Effort: about 7 hours.
- Acceptance: the worklist reports zero guides with no in-body link to another guide, and every guide has at least 2 inbound in-body links.

**Watch only, no work:** the 14 pages split between `.html` and clean forms (gate (c) already ensures nothing internal feeds the split), and the oscillation.

---

## 4. Content enhancement program

### Shape that wins, for every family

- **Answer position.** The first 40 to 60 words under the H1 answer the query outright, with the specific number, threshold or decision in it. Assistants quote passages that stand alone.
- **Specificity.** Name the part, material, model year, code or threshold. Replace "check the seals" with the actual thing to check and what you will see.
- **Numbers carry a source.** Every figure traces to a maker document, a standard, or something T measured. Unsourced numbers are cut (the rule already in force on the parts work). First-hand photos or measurements only where T really has them. Never invent experience.
- **A decision table.** Symptom, likely cause, fix, time, cost, "stop and call a technician if". Tables are the most lifted structure by assistants.
- **A visible FAQ** of 4 to 6 questions taken from real Search Console queries. Keep it visible text. Do not count on FAQ rich results, which Google withdrew for most sites.
- **"Last verified" date** on every page, and update it only when something was actually re-checked.
- **H1 equals the searcher's task in their words.** Title at most 60 characters, H1 states the same intent, no clever titles.

### 4.1 Guides (61 pages, 39 indexed, position 29.5)

- **Problem:** head terms against entrenched sites. "rv roof leak repair" at position 77 will not move with more words. It needs links or a narrower target.
- **Program:** take the Search Console page-to-query pull (item 3c). For each of the top 10 guides by impressions, find the specific queries sitting at positions 8 to 40, and re-aim the guide: add an H2 using the query's exact phrasing with a 40 to 60 word answer directly beneath, and narrow the H1 by a discriminator (material, component, error code, model year). Example direction: not "RV roof leak repair" but "How to find and seal an RV roof leak (EPDM, TPO and fiberglass)", then confirm against the query data before committing.
- **Merge** guides that compete for the same query (check for two guide URLs sharing a query in Search Console). One strong page beats two.
- **Do not add** new broad head-term guides until the existing ones rank.
- Effort: about 1 hour per guide, 10 guides.

### 4.2 Manuals (11 pages, 6 indexed, the best asset: `/manuals/brands` at position 11)

- **This is the evidence-backed family.** The one page that ranks near page one is a list of where to find brand manuals. Build on that.
- **Program:** (1) read which queries drive `/manuals/brands` (item 3c). (2) Build one page per brand only for brands with measured demand, starting with the top 10 to 15. Each page: brand manuals by model year with a link to the official PDF (link, do not host), how to find the model and VIN plate on that brand's units, the maker's support and warranty contacts with the source cited, and a link to the NHTSA recall lookup. Unique data per brand is what keeps these out of the duplicate trap, and the uniqueness gate (item 4) enforces it on them too.
- **Title and H1 pattern:** "[Brand] RV owner's manuals by model year (official PDF links)".
- **Honest expectation:** the maker's own site beats a brand-name query. The openings are the model-year and model-specific long tail where makers bury PDFs. Expect impressions first, clicks later.
- Effort: 1.5 to 3 hours per brand (data collection dominates).

### 4.3 Tools (15 pages, 9 indexed, position 41.9)

- **Problem:** a calculator that only renders in JavaScript gives Google and assistants nothing to quote.
- **Program per tool page:** a static "the answer" paragraph at the top stating the typical result for a realistic case, the formula in plain words with its source (maker rating, standard), a static table of 8 to 10 worked examples INSIDE the one page, and a short FAQ. Worked examples live in the page, never as one URL per example.
- **Title and H1 pattern:** "RV Towing Capacity Calculator: Can Your Truck Tow It?"
- **Prioritise** the 2 or 3 tools with the most impressions. Leave the rest.
- Effort: 2 hours per tool.

### 4.4 Directory and regions (the 2,026 listings asset)

- **State page, small state (about 34 listings):** H1 "RV Repair in [State]: [N] Shops, Mobile Technicians and Dealers" where N comes from the data. Opening paragraph is a derived-fact answer: "OriginRV lists [N] RV repair businesses in [State] across [R] regions; [M] offer mobile service." Then the region and town sections, each card with name, town, phone, site, tags and its description.
- **Derived statistics are the unique, quotable layer** (counts by region, share offering mobile service, most common service tags). They are cheap, accurate to the data, and the kind of figure an assistant cites. State them as "listed on OriginRV", never as the total number of businesses in the state, because coverage is partial.
- **Big states:** hub page plus region pages, each region page about 25 to 60 listings with the same shape.
- **Service tags** appear as visible labels on each card. Do not build extra sections or pages per service per state (that multiplies listings).
- **The boilerplate guide** (section 2) carries the "how to choose and what to ask" content once.
- **Guides link to directory pages** where relevant ("find a roof repair shop in your state").
- Effort: inside item 5.

### 4.5 Local intent ("... near me"), as its own item

- **Owner:** one page, `/directory/mobile-rv-repair/` (title "Mobile RV Repair Near Me: Technicians Who Come to Your Campsite, by State"), plus a short "mobile service in [State]" section on each state page that links to it.
- **Shape:** answer paragraph (what mobile RV repair covers and what it cannot), a state picker of 50 links at the top (static, no geolocation), then one-line rows per state (name, state, coverage). Full cards stay at each listing's home page.
- **Honest expectation:** "near me" queries are decided by the searcher's location and dominated by Maps, Yelp and networks. A national directory page will collect impressions, rarely clicks, for months. The realistic win is the long tail ("mobile rv repair [state]"). Instrument: Search Console, page filter on this URL, query contains "near me" and "mobile", impressions and position.
- Needs a mobile flag in `tags`. If `_data` does not have one, derive it mechanically from descriptions and mark it as derived.
- Effort: 3 hours.

---

## 5. Authority, ranked by realistic yield (68-day-old domain, 0 links Bing can see)

1. **Listing owners (the highest volume of real, topical links).** Tell each business its listing is live, show it, and give a way to correct it. The link ask belongs on the claim confirmation ("add this badge to your site"), not in the first email. Use only addresses published on the business's own site, one factual and individual message, an opt-out line and a postal address, in batches of at most about 50 a week from the site's own domain. **Expect** 5 to 25 linking domains in 90 days from 2,026 listings, mostly small business sites. Low authority individually, but real, diverse and relevant.
2. **Resource-page outreach for the manuals hub and the tow calculator.** RV blogs, full-time RV living sites, state RV association "resources" pages. 10 targeted, personal emails a week naming the specific page and why it fits theirs. **Expect** a 2 to 5% reply rate and 1 to 3 links in 90 days. Highest quality per link.
3. **Helpful answers in RV owner forums and subreddits**, linking the manuals hub or a tool only where it answers the question, disclosed, no more than 1 or 2 a week. **Expect** nofollow links, 5 to 30 visits a post, and exposure to Bing and assistants that crawl those communities. Zero ranking effect directly. Ban risk if it reads as promotion.
4. **Everything else** (social profiles, "launch" sites): one hour total for brand profiles. It builds no authority and is not worth more.

**Honest bottom line:** 5 to 15 referring domains in 90 days is a good outcome for this site. It will not make head terms winnable. Its value is crawl demand and discovery, which is the thing this site is short of. Measure with the Links report in Search Console, monthly.

---

## 6. Do NOT do

- **Pages per listing, per town beyond the keep rule, or per service per state.** Each is a multiplier, which is what caused this.
- **noindex or robots-blocking the towns as the end state.** Google must still fetch to see noindex, the URLs stay, and a robots block hides the redirect. Fallback only if the cutover slips more than two weeks, and then they leave the sitemap.
- **Rewriting 952 pages with generated "unique" paragraphs.** Same mistake in new words.
- **More schema, more Core Web Vitals work, titles and descriptions sweeps, `llms.txt`, meta keywords.** Speed and markup are not the constraint (no title, description or canonical failures anywhere).
- **Chasing "rv roof leak repair" with more words.** Position 77 on that term needs links, not text.
- **Requesting indexing for hundreds of URLs, or using the Indexing API.** "Discovered, not indexed" is a demand verdict, not a queue, and quotas are small. Use it on hubs and the top states only.
- **Publishing "state rankings" of repair availability from the listings.** Coverage is partial (four states have none), so a ranking would assert false facts.
- **Buying links, exchanges, directory submission blasts, disavow files.** There are no links to disavow.
- **Acting on the mobile versus desktop gap or the oscillation.** Watch them.
- **Reading Cloudflare's bot column as Googlebot, or GA4 Direct as demand.**
- **More tools or manuals pages before the existing ones are re-aimed.**

---

## 7. First week: the 5 things, in order

1. **Hub URL identity audit** (item 1), then "Request indexing" on the three hubs. *Accept:* the four-value table is identical for each hub, and `gsc.py inspect` shows the request accepted. (Day 1, under 2 hours.)
2. **Freeze plus interim sitemap trim** (item 2), and T makes the structure ruling (keep-rule threshold 5, size threshold 60, default state or region home). *Accept:* the sitemap has zero town URLs, Search Console Sitemaps shows about 146, the ruling is recorded in a file in the repo. (Day 1.)
3. **The three pulls** (item 3) committed as the baseline doc. *Accept:* the file lists the Links report totals, the chatgpt.com landing pages, the manuals and guide query tables at positions 8 to 40, the 6 indexed towns and the 9 unaccounted indexed URLs. (Day 2.)
4. **CI gates, then the restructure build on a branch** (items 4 and 5). *Accept:* the gates fail on the old tree, pass on the new one, every listing appears as a full card once, CI is green. (Days 2 to 6.)
5. **Cutover** (item 6), but only when 4 is green; if it is not, take it into week two rather than ship half. *Accept:* 952 of 952 old paths return a single 301 to a 200 (kept towns return 200), sitemap resubmitted, IndexNow sent. (Day 6 or 7.)

---

## 8. The number to watch

**Content pages indexed by Google, out of the 87 that exist today (guides 61, manuals 11, tools 15), read from the weekly `gsc.py` URL Inspection sweep restricted to those 87 URLs. Baseline: 54 of 87 (39 + 6 + 9).**

Read it 30 days after cutover, with the denominator fixed at those 87 URLs so a growing page count cannot flatter it, and so shrinking the directory cannot flatter it either. Commit each sweep as a dated CSV so the series exists.

- **Working: 70 or more.** Cleaning the host freed pages that were already good. Continue to the content program and keep authority work at its slow rate.
- **Ambiguous: 58 to 69.** Extend to 60 days before judging.
- **Falsified: 57 or fewer.** Duplication was not what was holding the content pages back. The binding constraint is authority and demand, so shift hours from content re-aiming toward section 5.

These thresholds are my judgment, not measured. Secondary, read-only companions: the Links report referring-domain count, and impressions per day staying above 10 on the days that are low today.
