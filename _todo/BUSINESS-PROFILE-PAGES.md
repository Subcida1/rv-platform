# Business profile pages (approved by T, 2026-12-09)

Every listing gets a page at `/business/<state>/<slug>`; the list row's name links there, Call stays on the row.

## Approaches
1. All pages, indexed later (picked): noindex and out of the sitemap until the owner claims it (`own`). No thin-content risk, no search traffic yet.
2. Index all 2,027 now: possible name-search traffic, thin-content risk on a young domain.
3. One script-filled page: cheap to maintain, poor for search, unlike the rest of the site.

## Page
Name, type and base, Call and website buttons, tags, owner photo if any, About, towns covered,
"checked on" date, claim link, other businesses in the same town. A section with no data is omitted.
No photos except owner-supplied ones.

## Build
`scripts/build-business-pages.py` (state page chrome, one row renderer from listing_row.py), crumbs in
build-shell.mjs, sitemap and indexability skip noindex profiles, gate step in ci.sh, build-all.sh.
