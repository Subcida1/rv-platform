# OriginRV full SEO report, 2026-11-29

Measured 2026-11-29 (PST) against `originrv.com` live and against the repo at `26d952bcd`.
Nothing in this report was taken from memory: every figure names the instrument that produced it.
Where a number disagrees with the 2026-11-28 report, the newer measurement is the one stated.

The 2026-11-28 report is the baseline this one is measured against:
`_log/reports/2026-11-28-full-seo-report.md`. That report's plan was ruled on by T, and the first
step of it (S1, retire the town pages from `sitemap.xml`) landed as `680d52ffe` on 2026-11-28.

---

## 1. Bottom line

**One day after the sitemap trim, nothing in Google has moved, and that is the expected result,
not a failure.** The thing to read is a single pair of numbers:

- **Content pages indexed by Google: 54 of 87, and it is the same 54.** Guides 39 of 61, tools 9
  of 15, manuals 6 of 11. Comparing the two URL Inspection sweeps URL by URL: 0 content pages
  gained, 0 lost. The set is frozen. This is the number the 2026-11-28 to-do says to watch,
  with the baseline set at 54 of 87 and the 30 day verdict bands written down.
- **The site as a whole: 67 of 146 swept URLs indexed** (was 73 of 1,098), and the fall from 73
  to 67 is not a loss. The six missing ones are the six town pages that are no longer in the
  sitemap, and they are all still in the index, verified one at a time through the URL Inspection
  API today (`Submitted and indexed`, last crawled 2026-11-14 and 2026-11-15).

The second thing to read is that the trim **has not removed the town pages from Google's view**.
952 town pages are gone from `sitemap.xml` and every one of them still returns 200, and the
California state page still links 109 of them, so they remain discoverable. The trim removed the
declaration, not the pages. That was the intent of S1 (reversible, interim), and it is worth being
plain that it therefore cannot reduce the duplicate inventory Google crawls until item 5 lands and
the pages are merged and redirected.

The third thing: **the impression oscillation is still running, on a three to five day cycle**,
and it is now visible over 90 days rather than 30 (section 4). While it runs, any single week
of this site's traffic is a coin flip, so weekly numbers should not be used to judge the plan.

---

## 2. The numbers, and the instrument behind each

### Google Search Console (`sc-domain:originrv.com`, search analytics API)

| window | impressions | clicks | CTR | weighted position |
|---|---|---|---|---|
| 30 days, 2026-10-28 to 2026-11-26 | 1,961 | 21 | 1.07% | 26.4 |
| previous 30 days, 2026-09-28 to 2026-10-27 | 2,234 | 39 | 1.75% | 29.9 |
| 7 days, 2026-11-20 to 2026-11-26 | 403 | 3 | 0.74% | 23.0 |
| 90 days, 2026-08-29 to 2026-11-26 | 4,345 | 62 | 1.43% | 28.5 |

Month over month: impressions down 12%, clicks down 46%. Position improved, pages served fell.
That shape is the oscillation of section 4, not a ranking loss: the site ranks better on average
today than it did a month ago and is shown to fewer people.

The family and device tables below cover 2026-10-27 to 2026-11-26 (31 days, 2,089 impressions,
23 clicks), which is the window the weekly pull writes.

By page family, from the page table (88 pages carried impressions):

| family | rows | impressions | clicks |
|---|---|---|---|
| guides | 51 | 1,222 | 9 |
| manuals | 9 | 572 | 10 |
| tools | 12 | 263 | 4 |
| parts | 1 | 28 | 0 |
| **directory** | **9** | **19** | **0** |
| home | 2 | 11 | 0 |
| root (about, contact, privacy) | 4 | 16 | 0 |

By device:

| device | impressions | clicks | CTR | weighted position |
|---|---|---|---|---|
| mobile | 1,250 | 12 | 0.96% | 17.8 |
| desktop | 774 | 11 | 1.42% | 40.1 |
| tablet | 65 | 0 | 0% | 26.7 |

Mobile holds 60% of impressions at a position more than two bands better than desktop, and still
converts worse. That is unchanged from the 2026-11-28 reading and it is a snippet and intent
problem, not a title length problem: the on-page census below finds zero titles over 60 characters.

Top pages by impressions, 31 days:

| page | impressions | clicks | position |
|---|---|---|---|
| `/manuals/brands` | 460 | 7 | 11.1 |
| `/guides/rv-roof-leak-repair` | 188 | 0 | 66.5 |
| `/tools/weight-calculator` | 85 | 1 | 60.9 |
| `/guides/rv-leveling-jacks-not-working` | 81 | 0 | 8.5 |
| `/guides/rv-lights-not-working.html` | 80 | 0 | 7.9 |
| `/manuals/brands.html` | 78 | 3 | 8.4 |

Two facts in that table are the whole of the "why no clicks" question: the pages at position 8
with 80 impressions earn zero clicks, and the pages with clicks sit at positions 11 to 25. The
`.html` twin of `/guides/rv-lights-not-working` still out-earns the clean URL six days after the
301 landed (80 against 64, section 6).

### Indexing coverage (URL Inspection sweep, 2026-11-29T17:16Z, 146 URLs)

| state | URLs |
|---|---|
| Submitted and indexed | 67 |
| Discovered, currently not indexed | 55 |
| URL is unknown to Google | 24 |

**79 of the 146 have never been fetched by Google. The most recent crawl of any URL in the sweep
is 2026-11-26.** That last line is the one that explains why nothing changed today: Google has not
come back to the pages the trim affected. Section 3.

The two hubs, checked live through the API one call each, today at 17:40Z, both unchanged from
the 2026-11-28 sweep:

- `/guides/` `Discovered, currently not indexed`
- `/manuals/` `Discovered, currently not indexed`

### Content pages, the denominator that does not move (54 of 87)

| family | indexed | of | 2026-11-28 |
|---|---|---|---|
| guides | 39 | 61 | 39 |
| tools | 9 | 15 | 9 |
| manuals | 6 | 11 | 6 |
| **total** | **54** | **87** | **54** |

Set comparison between the 2026-11-28 sweep and today's: 0 gained, 0 lost. Not "the same count",
the same URLs.

### Bing (the index Copilot reads)

| metric | value | instrument |
|---|---|---|
| traffic recorded, 65 days | 1,203 impressions, 27 clicks | `GetRankAndTrafficStats` via `weekly-report.py` |
| pages in index | 108, up from 76 fourteen days ago | `GetCrawlStats` |
| crawling now | 10 to 27 pages per day | `GetCrawlStats` |
| 4xx responses | 0 | `GetCrawlStats` |
| inbound links known to Bing | **0** (`TotalPages: 0`) | `GetLinkCounts` |
| URL submission quota | 100 per day, 100 per month, unused | `GetUrlSubmissionQuota` |
| crawl issues | none | `GetCrawlIssues` |

Bing's index is still the only one growing, and it is now 60% larger than Google's indexed set
(108 against 67). The zero inbound links is the cleanest available statement about this domain's
authority, and it is still zero. Content pages indexed by Bing are not separable from the total
through this API.

### Behaviour (GA4 property 555179873, 2026-10-31 to 2026-11-29)

| metric | value |
|---|---|
| sessions | 278 |
| users | 190 |
| page views | 539 |
| average session | 288 s |

| channel | sessions | share |
|---|---|---|
| Direct | 159 | 57% |
| Organic Search | 102 | 37% |
| **AI Assistant** | **16** | **5.8%** |
| Unassigned | 3 | |
| Referral | 1 | |

Source and medium, top rows: `(direct)` 159, `google / organic` 64, `bing / organic` 19,
`chatgpt.com / ai-assistant` 16, `yahoo / organic` 10, `duckduckgo / organic` 7, `ahrefs.com /
referral` 1.

The AI assistant sessions are all from `chatgpt.com`, and the landing pages they chose are worth
reading because they are the opposite of what the site has been investing in:

| landing page | sessions |
|---|---|
| `/tools/rv-toilet-valve` | 4 |
| `/guides/rv-heating-off-grid` | 3 |
| `/manuals/brands.html` | 2 |
| `/guides/rv-black-tank-clogged` | 1 |
| `/guides/rv-entry-door-wont-latch` | 1 |
| `/manuals/brands` | 1 |
| `/manuals/` | 1 |

Nothing from the directory. There was no measurable arrival from perplexity, copilot,
gemini.google.com, claude.ai or deepseek in the window, checked one source at a time.

`/404` and `/404.html` recorded 0 page views over 30 days, so no dead link has been followed by a
real person.

### Load split and field performance (Cloudflare Web Analytics, zone token, `0e651a73...`)

| metric | last 30 days | last 90 days |
|---|---|---|
| human page loads (bot=0) | 660 | 1,420 |
| bot page loads (bot=1) | 240 | 1,380 |
| visits | 370 | 860 |
| LCP p75 | 700 ms | 580 ms |
| CLS p75 | 0 | 0 |
| INP p75 | 112 ms | 112 ms |
| TTFB p75 | 307 ms | 258 ms |
| samples | 530 | 980 |

Referer host, humans only, 30 days: `(direct)` 340, `originrv.com` 290 (internal navigation),
`www.bing.com` 20, `search.yahoo.com` 10. Over 90 days `www.google.com` adds 40. Read that
alongside GA4's 64 Google organic sessions: Cloudflare sees the page load, GA4 sees the session,
and at this volume they do not reconcile. Treat the Cloudflare table as the load split and the
vitals, not as a channel report.

The vitals are good on every metric at p75, both windows. Speed is not the constraint and never
has been. The bot share rose from 32% of loads over 90 days to 36% over 30 days, which is worth
naming but not worth reading as a crawl series: this is a beacon, and at this traffic level it
records whole days with nothing.

### Domain age and authority

`curl https://rdap.verisign.com/com/v1/domain/ORIGINRV.COM` today:

- registered **2026-09-21T21:19:27Z**, so **69 days old**
- expires 2027-09-21, status `client transfer prohibited`, nameservers at Cloudflare

An 8 week old domain with 0 inbound links that Bing can see and 1 referral visit from
`ahrefs.com` in 30 days. Every indexing result below has to be read against that.

---

## 3. Finding one: the trim landed and Google has not been back

Verified live today, not read from a report:

- `sitemap.xml` serves **146 URLs**, every one `<lastmod>2026-11-28</lastmod>`, and contains **zero
  town paths** (they were 952 of the 1,098). The hub and all 50 state pages are present. This is
  the acceptance check for S1 and it passes.
- **All 952 town pages are still live.** 12 sampled at random and requested with a browser user
  agent: 200 on every one. Still on disk: 952 files under `directory/*/*.html`.
- **The state pages still link their towns**: 109 town links on `/directory/california`, 103 on
  `/directory/texas`, 21 on `/directory/oregon`. So the retired URLs are not orphaned. Google can
  still reach every one of them, which is the point of doing S1 before the restructure rather
  than deleting anything.
- Of the 37 URLs whose index state changed between the two sweeps, **23 went from `Discovered` to
  `URL is unknown to Google` and 14 came back the other way**. Which 50 state pages are indexed
  did not change: still Iowa, Nebraska, Oklahoma, Tennessee, Wisconsin and Wyoming, all still
  `Submitted and indexed`. Two state pages fell out (`/directory/texas`, `/directory/california`),
  two were found again (`/directory/michigan`, `/directory/pennsylvania`). Churn, not direction.
  With 79 of 146 URLs never fetched and the newest crawl on 2026-11-26, there is nothing yet to
  read.
- **Both hubs are where they were.** `/guides/` and `/manuals/` were `Discovered, currently not
  indexed` in the 2026-11-28 sweep and both are `Discovered, currently not indexed` when called
  live today. `/guides/` flickers between `Discovered` and `unknown` between consecutive readings
  (today's 17:16 sweep row says unknown, today's 17:40 live call says discovered), which is what
  the bottom of that state range looks like, not movement.

**What this means for the plan: S1 bought the freeze, not a result.** It is reversible by design
and it costs nothing while the restructure is pending. It will not show up in impressions until
Google re-crawls, and what it does then depends on item 5 (one home per listing, towns merged and
301'd) landing. The measurement to take again in a week is the coverage sweep, not the traffic.

---

## 4. Finding two: the on/off cycle is now measured over 90 days

Daily impressions and the number of distinct pages earning them, from one search analytics pull
with `date` and `page` as dimensions (window 2026-08-29 to 2026-11-26; the domain's first day with
any data is 2026-09-22, so the series is 66 dates long):

| dates | impressions per day | pages per day |
|---|---|---|
| 2026-10-27 to 2026-11-04 | 152, 96, 121, 99, 115, 57, 102, 124, 114 | 22 to 46 |
| 2026-11-05 to 2026-11-09 | **5, 5, 4, 1, 2** | **1 to 4** |
| 2026-11-10 to 2026-11-11 | 109, 104 | 35, 28 |
| 2026-11-12 to 2026-11-15 | **1, 3, 2, 3** | **1 to 3** |
| 2026-11-16 | 24 | 15 |
| 2026-11-17 to 2026-11-21 | 141, 180, 161, 256, 123 | 34 to 47 |
| 2026-11-22 to 2026-11-26 | **2, 4, 4, 13, 4** | **2 to 6** |

Three off periods and three on periods in 22 days, each lasting three to five days, with pages
per day collapsing from about 40 to about 2 at the same moment that impressions do. A whole host
moving together, not 40 pages independently dropping. The most likely reading is still a domain
sitting on the boundary of what Google will serve, and it is still a hypothesis, flagged as one.

Two consequences worth acting on:

1. Any weekly or 30 day comparison of this site is dominated by which phase the window caught.
   The monthly click fall from 39 to 21 is that, not a ranking loss.
2. If the cycle is a response to how much of the host is worth serving, then the thing that
   changes it is the duplicate inventory going away (item 5), not more content going in.

What is not the cause, re-measured today: no `noindex` anywhere in the sweep, no robot block
(`robots.txt` is `Allow: /` plus the sitemap line, both verified live), one canonical mismatch on
the whole site (`/directory/`, whose live page declares the clean form and whose sweep row is a
stale 2026-09-22 reading), and no geography effect (the United States takes 1,869 of 2,089
impressions, so the off days are off days inside the US too).

---

## 5. Finding three: the directory, ruled and measured

T ruled on 2026-11-28: **the state page is the home of a business's full listing**, and a town
keeps its own URL only by rule (5 or more listings homed there, and 60% unique text or 250 unique
words). `scripts/check-directory-uniqueness.py`, run today in report mode:

| gate | measurement | result |
|---|---|---|
| ceiling | 1,003 built directory URLs (hub, 50 states, 952 towns) against a ceiling of 250 | OVER |
| one full card | 2,026 listings render a full row, **1,948 of them render it on more than one URL, worst case 110** | VIOLATED |
| uniqueness | **999 of 1,003 pages** below 60% unique text or 250 unique words, median unique share **2.62%** | VIOLATED |

The worst examples are the two that matter: 0.73% unique in `directory/texas/amarillo.html` and
`directory/texas/texarkana.html`, 0.81% in `directory/california/eureka.html`.

Two further measurements from the same pass:

- **The state-page shape is the shape Google already accepts.** 6 of 50 state pages are indexed
  against 6 of 952 town pages. The six indexed states are Iowa, Nebraska, Oklahoma, Tennessee,
  Wisconsin and Wyoming, last crawled 2026-10-05 to 2026-11-17.
- **The directory premise earns nothing at all, and this is now measured at the query level.** Of
  the 166 queries in the 30 day query table, **zero contain the word "near"** in any form, and the
  9 directory pages that carried impressions earned 19 impressions and 0 clicks.

The directory is 1,002 of the URLs Google was given and it is the only family on the site with no
search demand reaching it at all. That is not a content problem to write around; it is the
structure ruling already in hand.

---

## 6. Query level: what is and is not measurable

From the 30 day query table (166 rows) and the page plus query pull (163 pairs):

- **Every query row reports zero clicks.** The API withholds clicks at this volume, so no
  query-level CTR analysis is possible at all. Anything claimed about "which query converts" on
  this site would be invented. The page table is the only place clicks appear.
- **Only one page and query pair on the whole site sits in the top 15 with 5 or more
  impressions**: `/manuals/brands` for "resort user manual pdf", 6 impressions, position 3.2.
  That is the entire shortlist of "ranking well but not converting".
- Query intent, classified from the 166 rows:

| intent | queries | impressions | clicks |
|---|---|---|---|
| problem and how-to ("how to repair leaking rv roof") | 43 | 295 | 0 |
| other | 67 | 178 | 0 |
| tool and number ("boat trailer weight calculator") | 43 | 95 | 0 |
| manual and model ("2019 outdoor rv 23dbs owners manual") | 13 | 24 | 0 |
| **local intent** | **0** | **0** | **0** |

The demand the site actually attracts is problem solving, and the pages that satisfy it index at
54 of 87. The demand the directory was built for does not appear in the data at all.

Content pages carry a second problem, measured in the page table: **13 paths are still split
across their clean and `.html` forms**. The redirect landed on 2026-11-23 and the impressions have
not consolidated: `/manuals/brands` 460 clean against 78 on the `.html` form, `/tools/
weight-calculator` 85 against 3, and in one case the twin still leads (`/guides/
rv-lights-not-working`, 80 on the `.html` form against 64 clean). Worth watching, not worth
touching: nothing here is broken, it is a 301 that Google has not finished applying.

---

## 7. On-page hygiene and schema: still nothing to fix

Census over all 1,100 HTML files in the tree:

| check | result |
|---|---|
| missing title, missing description, missing canonical | 0, 0, 0 |
| pages without exactly one H1 | 0 |
| duplicate titles, duplicate descriptions | 0, 0 |
| titles over 60 characters, descriptions over 160 | 0, 0 |
| pages under 400 words | 0 |
| median word count | 2,621 |

Schema in the rendered pages: BreadcrumbList 1,097, ItemList 1,018, WebSite 1,018,
CollectionPage 1,017, LocalBusiness 2,714, AutoRepair 2,026, PostalAddress 4,740, Organization
139, Article 62, WebApplication 15, SearchAction 1.

Internal linking between guides, counted from the rendered files: 62 guide files, median 1 distinct
guide target linked, maximum 5, and one guide with none. `scripts/check-ux.py --guides worklist`
reports all 61 guides end with a link block and 0 guides want a related block, so the end-of-content
half of the 2026-11-28 finding is closed. What remains open from the plan is item 8's stronger
form: at least 2 in-body inbound links per guide, not one link block each.

Live checks today, all with a browser user agent:

- `/`, `/guides/`, `/manuals/`, `/tools/`, `/parts/`, `/directory/`, `/directory/texas`,
  `/directory/california/modesto`: **200**
- `.html` twins of guides, hubs, states and towns: **301 to the clean URL**
- `http://originrv.com/` and `https://www.originrv.com/`: **301 to the apex**
- unknown path (`/signin`): **404**. `/404` and `/404.html`: 200
- `robots.txt`: `Allow: /` plus the sitemap line

Serving chain, from the response headers: Cloudflare in front of GitHub Pages
(`server: cloudflare`, `x-github-request-id`, `via: 1.1 varnish`, `cache: HIT`), 0.25 to 0.42 s
per page.

---

## 8. What closed since the 2026-11-28 report

Eight commits landed between `2487dc2a3` and `26d952bcd`. Verified live today where verification
is possible:

| commit | claim | verified how |
|---|---|---|
| `680d52ffe` | Sitemap: retire the 952 town pages | 146 locs, 0 town paths, state pages intact |
| `e635c4ddd` | a gate for the same page published 950 times | the gate runs and reports 3 of 3 failing |
| `523f4eb19` | directory CTA now reads "Add your business" | the string is present on `/`, `/directory/`, a guide |
| `2e9a15a41` | claim card defaults to Add, with a picker | `id="claim"` block present on `/directory/` |
| `4ed377c2f` | guide back button links to `/guides/` | taken from the commit, not re-measured |
| `af28be462` | mobile nav as collapsed disclosures | taken from the commit, not re-measured |
| `ec4664bfc` | Towsafe contrast bundle | taken from the commit, not re-measured |
| `26d952bcd` | converter over-voltage claim, 12-volt routing | taken from the commit, not re-measured |

Also carried over from the 2026-11-28 to-do and still true today: the hub URL identity audit (all
five hubs one 200, one clean canonical, present in the sitemap) and the directory freeze, which
`scripts/check-directory-uniqueness.py` reads as `FREEZE_DIRECTORY_URLS = 1003` and measures today
at exactly 1,003 built directory URLs. Still T's to do: the indexing request for the three hubs in
the Search Console UI, and the switches that put this gate into `--strict` in `ci.sh` with the
restructure commit.

---

## 9. What I could not measure

- **Inbound links beyond Bing's zero.** No Ahrefs, Semrush or Majestic on this machine. The one
  `ahrefs.com` referral session in GA4 is a visit, not a link report. The Search Console Links
  report is a UI read and is still owed (item 3a in the to-do).
- **Query level clicks.** Withheld by the API at this volume, all 166 rows zero. No workaround.
- **AI Overviews and AI Mode impressions.** Not in any API, and they are counted inside Organic
  Search, so the AI Assistant channel is a floor.
- **Whether the six town pages keep their index status.** They are indexed today (checked
  individually). The weekly sweep no longer covers them by design, because they are no longer in
  the sitemap. Re-check by hand or accept the gap.
- **Bing's content-page count.** `GetCrawlStats` gives one index total, not a per-URL state.
- **Cloudflare's bot column as a crawl series.** It is a beacon. 530 samples in a month.

---

## 10. The plan, re-stated against today's measurements

The 2026-11-28 to-do is still the worklist. Ranked by what moves the two numbers that matter
(content pages indexed out of 87, and the host no longer being duplicates), with today's evidence
next to each:

1. **Item 5, the restructure in the generator (7 to 9 hours). This is the load-bearing item.**
   Today's evidence for it: 1,948 of 2,026 listings render a full row on more than one URL, worst
   case 110; 999 of 1,003 directory pages fail the uniqueness bar; 6 of 50 state pages index
   against 6 of 952 towns; zero local-intent queries in 30 days. Acceptance is unchanged: gates
   green in `--strict`, every listing's full card exactly once, sitemap about 250 URLs.
2. **Item 6, cutover, only after 5 is green.** The town pages are live and still linked, so the
   redirect rule must be in place before the delete, and 952 old paths must each return one 301 to
   a 200.
3. **Item 7, link outward from the strongest pages (2 hours).** `/manuals/brands` is the only page
   on the site ranking inside the top 15 with a real impression count and it is a hub with 460
   impressions. Cheap, and it is the one page where position says the work will show.
4. **Item 1, hub content, and the three in-body homepage links.** `/guides/` is still not indexed
   and `/manuals/` is still only discovered. Both are link lists that Google can see and will not
   keep.
5. **Item 8, the guide link graph (about 7 hours).** Now that every guide ends with a link block,
   the remaining half is inbound in-body links, at least 2 per guide.
6. **Item 3, the pulls still owed (about 1 hour)** and the Search Console Links report. Do these
   before quoting any authority number.
7. **Section 5, authority, ongoing.** 0 inbound links at day 69 is the second constraint, and it
   is the one no amount of code fixes.
8. **Watch, do not act:** the 90 day on/off cycle, whether the `.html` twins consolidate, whether
   the coverage sweep shows the first new content page indexed, and whether Bing's index keeps
   growing ahead of Google's. Re-run the sweep and commit it as a dated CSV so the series exists.

---

## 11. The one-line version

One day after the town pages left the sitemap: the same 54 of 87 content pages are indexed, the
town pages are still live and still linked so nothing has been removed, the on/off cycle is still
running on a three to five day beat, and the whole result still waits on the restructure that turns
1,003 duplicate directory URLs into about 250 pages with one home per listing.
