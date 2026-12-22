#!/usr/bin/env python3
"""
Add and maintain <lastmod> in sitemap.xml, and check the sitemap against the
published pages.

The sitemap is hand-organised: priorities, changefreq values, grouping and
comments are deliberate. So this script does not regenerate it. It parses the
existing file and injects one date per entry, leaving every other byte alone.

The date comes from git -- the last commit that changed the page's CONTENT,
derived by the same shared function sync-dates.py uses so the sitemap lastmod,
the visible "Last reviewed on" line and the JSON-LD dateModified cannot disagree,
and taken in the site's LOCAL time so a UTC-recorded commit cannot read as a
future date. An untracked page falls back to its file mtime.

  python3 scripts/build-sitemap.py --write     # add missing entries, inject or refresh lastmod
  python3 scripts/build-sitemap.py --check     # verify, exit non-zero on a problem

--check answers the questions that silently went wrong here before:
  - every published page appears in the sitemap, and every entry has a page
  - no duplicate locs (a duplicated entry shipped once)
  - every entry carries a lastmod, and it is a real date not in the future
  - the file still parses as XML with the right root element
"""

import argparse
import os
import re
import sys
import xml.etree.ElementTree as ET
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# The date derivation is shared with sync-dates.py. See scripts/pagedates.py for why it is the
# last SUBSTANTIVE commit and why it is the LOCAL date.
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from pagedates import page_date  # noqa: E402
SITEMAP = os.path.join(ROOT, "sitemap.xml")
BASE = "https://originrv.com/"
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"


# Reachable but deliberately unlisted. A 404 page carries noindex and must never
# be submitted as a URL worth crawling; it only has to exist for the server to
# serve it. Everything else on disk is expected in the sitemap.
UNLISTED = {
    "404.html",
    # The claim confirmation page. It carries noindex by design: it is reached only
    # from a link in an email, its address means nothing to anyone who is not
    # holding a live token, and it is the one page on the site a crawler must never
    # be taught to fetch. Listed here so the sitemap and the page agree instead of
    # the gate discovering the disagreement first.
    "claim/confirm.html",
    # A placeholder for a feature that has not shipped. The nav door is already shut
    # (CFG.showSignin), so nothing links to it, but it was still listed here at priority
    # 0.2 - which asks Google to index a page whose only content is disabled inputs.
    # Submitting it and then serving it noindex would be a contradiction, so it is
    # neither submitted nor reachable. Remove this line the day sign-in works.
    "signin.html",
}

# RETIRED FROM THE SITEMAP, STILL LIVE (2026-11-28). The 952 town pages are the duplication the
# 2026-11-28 SEO report measured: 99% identical to their same-state siblings, 6 of 952 in Google's
# index, 0 clicks in 30 days, and each listing's full row rendered on up to 110 of them. Submitting
# them asks Google to spend crawl on copies, so they stop being asked for here. They stay LIVE: a
# page must never be deleted before its redirect rule is, and the restructure replaces this family
# with state and region pages and 301s these old paths at the cutover.
# THE PATTERN IS THE POINT. It matches directory/<state>/<town>.html and nothing else: a state page
# (directory/<state>.html) and the hub (directory/index.html) have no second segment, so they stay
# submitted. This constant goes when the restructure goes, in the commit that lands it.
RETIRED_TOWN_PAGES = re.compile(r"^directory/[a-z0-9-]+/[a-z0-9-]+\.html$")


def published_pages():
    """Every page on the site, as sitemap-relative paths."""
    pages = []
    # THE CHECKOUT BOUNDARY. Letta keeps agent worktrees under .letta/worktrees/, each a full copy
    # of this repository, so an unpruned walk reports their pages as published but not in the
    # sitemap. os.walk prunes by mutating dirnames, which is what this line is for. Found
    # 2026-10-04 with the same defect in verify.py, build-shell.mjs and stamp_assets.py.
    # ONE SKIP SET, NOT TWO. There were two dirnames[:] assignments here and the second silently
    # overrode the first, so anything only in the first was pruned by accident rather than by
    # intent. _data was in NEITHER, which is why _data/new-owner-sections.html was reported as
    # published but not in the sitemap: it is a fragment of page content, not a page. The same
    # omission was found in twelve other scripts on 2026-09-24 and this one was missed.
    SKIP_DIRS = {".git", ".letta", ".claude", "node_modules", "workers", "_todo", "_log", "_data", "_review",
                 "assets", "scripts"}
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in filenames:
            if name.endswith(".html"):
                rel = os.path.relpath(os.path.join(dirpath, name), ROOT).replace(os.sep, "/")
                if rel not in UNLISTED and not RETIRED_TOWN_PAGES.match(rel):
                    pages.append(rel)
    return sorted(pages)


def page_for_loc(loc):
    """The file on disk a sitemap loc names.

    A loc is a URL, not a path (2026-10-04). GitHub Pages serves /directory/montana from
    directory/montana.html and /directory/ from directory/index.html, so comparing the loc
    text to a file name reported every entry as "in the sitemap but not on disk" the moment
    the site went extensionless. Resolve to the real file when one exists; return the raw
    text when none does, so a genuinely wrong entry is still reported.
    """
    if loc == BASE or loc == BASE.rstrip("/"):
        return "index.html"
    if not loc.startswith(BASE):
        return None
    rel = loc[len(BASE):]
    # isfile, NOT exists. "tools/" is a real directory in the repo, so os.path.exists said
    # yes and page_for_loc returned the DIRECTORY, which is not a page -- the parity check
    # then reported "/tools/" as "in the sitemap but not on disk" and failed the build.
    # Found 2026-10-04 on the first run after the site went extensionless and its directory
    # indexes became "/tools/" and "/parts/" instead of ".../index.html".
    for candidate in (rel, rel + ".html", rel.rstrip("/") + "/index.html"):
        if candidate and os.path.isfile(os.path.join(ROOT, candidate)):
            return candidate
    return rel


def date_for(path):
    if path and os.path.exists(os.path.join(ROOT, path)):
        stamped = page_date(path)
        if stamped:
            return stamped
        return date.fromtimestamp(os.path.getmtime(os.path.join(ROOT, path))).isoformat()
    return date.today().isoformat()


def loc_for(rel):
    """The sitemap loc a published page should carry.

    The inverse of page_for_loc, and it has to produce the same extensionless form the
    rest of the file uses: directory/montana.html is published as /directory/montana, and
    a hub is published with its trailing slash.
    """
    if rel == "index.html":
        return BASE
    if rel.endswith("/index.html"):
        return BASE + rel[: -len("index.html")]
    if rel.endswith(".html"):
        return BASE + rel[: -len(".html")]
    return BASE + rel


def add_missing(text, missing):
    """Insert a <url> entry for every published page the sitemap does not list.

    THE GAP THIS CLOSES (2026-10-15). --write refreshed lastmod and left the missing
    entries to the check, which reported them and exited 1 -- but only after printing a
    success-looking "lastmod added: 0, refreshed: 0" line, so a session that ran it and
    read the first line shipped a page the sitemap did not carry. new-guide.py adds its
    own entry, which is why the gap only showed on pages built by another route.

    The sitemap is hand-organised, so this inserts rather than regenerates: a new page
    goes directly after the last entry that shares its first path segment, so guides land
    with the guides and tools with the tools. A page with no sibling goes before
    </urlset>. The entry shape is the one new-guide.py writes.
    """
    added = []
    for rel in missing:
        entry = ('  <url><loc>%s</loc><lastmod>%s</lastmod>'
                 '<changefreq>monthly</changefreq><priority>0.8</priority></url>\n'
                 % (loc_for(rel), date_for(rel)))
        seg = rel.split("/")[0] + "/" if "/" in rel else ""
        anchor = None
        if seg:
            for m in re.finditer(r"[ \t]*<url>.*?</url>\n", text, re.S):
                found = re.search(r"<loc>([^<]+)</loc>", m.group(0))
                if found and found.group(1).startswith(BASE + seg):
                    anchor = m
        if anchor is not None:
            text = text[: anchor.end()] + entry + text[anchor.end():]
        else:
            text = text.replace("</urlset>", entry + "</urlset>", 1)
        added.append(loc_for(rel))
    return text, added


def entries(text):
    """Every <url> block, with its loc and any existing lastmod."""
    found = []
    for block in re.findall(r"<url>.*?</url>", text, re.S):
        loc = re.search(r"<loc>([^<]+)</loc>", block)
        mod = re.search(r"<lastmod>([^<]+)</lastmod>", block)
        if loc:
            found.append((loc.group(1), mod.group(1) if mod else None))
    return found


def inject(text):
    """Add or refresh one lastmod per entry, touching nothing else."""
    added = refreshed = 0

    def one(match):
        nonlocal added, refreshed
        block = match.group(0)
        loc = re.search(r"<loc>([^<]+)</loc>", block)
        if not loc:
            return block
        want = date_for(page_for_loc(loc.group(1)))
        current = re.search(r"<lastmod>([^<]+)</lastmod>", block)
        # a hub with no dateModified has only this entry to remember its date; never move it back
        if current and not page_date_modified(page_for_loc(loc.group(1))):
            want = max(want, current.group(1))
        if current is None:
            added += 1
            return block.replace("</loc>", "</loc><lastmod>%s</lastmod>" % want, 1)
        if current.group(1) != want:
            refreshed += 1
            return block.replace("<lastmod>%s</lastmod>" % current.group(1),
                                 "<lastmod>%s</lastmod>" % want, 1)
        return block

    text = re.sub(r"<url>.*?</url>", one, text, flags=re.S)
    return text, added, refreshed


def prune_stale(text, pages):
    """Remove an entry whose page is no longer on disk.

    THE GAP THIS CLOSES (2026-10-31). --write added missing entries and refreshed lastmod but
    never removed anything, and check() was not wired into ci.sh, so nothing caught it. Dropping
    1,863 town pages from the build left every one of them in the sitemap: 1,863 URLs submitted
    to Google that answer 404, which is worse than not submitting them at all. --write now
    prunes, and ci.sh runs --check so the same class cannot come back unnoticed.
    """
    gone = []
    for m in list(re.finditer(r"[ \t]*<url>.*?</url>\n", text, re.S)):
        found = re.search(r"<loc>([^<]+)</loc>", m.group(0))
        if not found:
            continue
        page = page_for_loc(found.group(1))
        if page not in pages:
            gone.append(found.group(1))
    for loc in gone:
        text = re.sub(r"[ \t]*<url>(?:(?!</url>).)*?<loc>" + re.escape(loc) + r"</loc>.*?</url>\n",
                      "", text, count=1, flags=re.S)
    return text, gone


def page_date_modified(rel):
    """The JSON-LD dateModified a page states, or None when it states none.

    THE DATE THE CHECK NEVER COMPARED (2026-12-18). --check only asked that a lastmod exist and
    not be in the future, so after the Dec 17 safety merges 45 pages showed lastmod 2026-12-12
    while the pages themselves said otherwise, and the sitemap stopped telling search engines
    which pages had just changed. sync-dates.py and --write derive both from the same git date
    (pagedates.py), so the two can only disagree when one ran without the other, which is the
    case this catches. Comparing the files needs no git history, so it runs on CI's shallow
    checkout too.
    """
    if not rel:
        return None
    path = os.path.join(ROOT, rel)
    if not os.path.isfile(path):
        return None
    with open(path, encoding="utf-8") as fh:
        found = re.search(r'"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})', fh.read())
    return found.group(1) if found else None


def check(text):
    problems = []
    pages = set(published_pages())
    found = entries(text)

    locs = [loc for loc, _ in found]
    for loc in sorted({l for l in locs if locs.count(l) > 1}):
        problems.append("duplicate loc: %s" % loc)

    listed = set()
    for loc in locs:
        page = page_for_loc(loc)
        if page is None:
            problems.append("loc outside the site root: %s" % loc)
        else:
            listed.add(page)

    for page in sorted(pages - listed):
        problems.append("published but not in the sitemap: %s" % page)
    for page in sorted(listed - pages):
        problems.append("in the sitemap but not on disk: %s" % page)

    today = date.today().isoformat()
    for loc, mod in found:
        if mod is None:
            problems.append("no lastmod: %s" % loc)
            continue
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", mod):
            problems.append("lastmod is not a plain date: %s (%s)" % (loc, mod))
        elif mod > today:
            problems.append("lastmod is in the future: %s (%s)" % (loc, mod))
        else:
            modified = page_date_modified(page_for_loc(loc))
            if modified and modified != mod:
                problems.append("lastmod %s does not match the page's dateModified %s: %s"
                                % (mod, modified, loc))

    try:
        root = ET.fromstring(text)
        if not root.tag.endswith("urlset"):
            problems.append("root element is %s, expected urlset" % root.tag)
        if root.tag != "{%s}urlset" % NS:
            problems.append("urlset is not in the sitemaps.org namespace")
    except ET.ParseError as exc:
        problems.append("not well-formed XML: %s" % exc)

    print("pages on disk:  %d" % len(pages))
    print("sitemap entries: %d" % len(found))
    print("with lastmod:   %d" % sum(1 for _, m in found if m))
    if problems:
        print("\nFAIL, %d problem(s):" % len(problems))
        for problem in problems:
            print("  - %s" % problem)
        return 1
    print("\nPASS: parity, no duplicates, every entry dated, XML well-formed")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="inject or refresh lastmod")
    mode.add_argument("--check", action="store_true", help="verify the sitemap")
    args = parser.parse_args()

    with open(SITEMAP) as fh:
        text = fh.read()

    if args.check:
        sys.exit(check(text))

    new_text, added, refreshed = inject(text)
    listed = {page_for_loc(loc) for loc, _ in entries(new_text)}
    missing = sorted(set(published_pages()) - listed - {None})
    new_text, inserted = add_missing(new_text, missing)
    new_text, pruned = prune_stale(new_text, set(published_pages()))
    with open(SITEMAP, "w") as fh:
        fh.write(new_text)
    print("lastmod added: %d, refreshed: %d" % (added, refreshed))
    if pruned:
        print("entries pruned for %d page(s) no longer on disk" % len(pruned))
        for loc in pruned[:10]:
            print("  - %s" % loc)
        if len(pruned) > 10:
            print("  ... and %d more" % (len(pruned) - 10))
    if inserted:
        print("entries added for %d published page(s):" % len(inserted))
        for loc in inserted:
            print("  + %s" % loc)
    sys.exit(check(new_text))


if __name__ == "__main__":
    main()
