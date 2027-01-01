#!/usr/bin/env python3
"""One date per page, from the file's own last substantive commit, in the site's local time.

Shared by sync-dates.py (the visible "Last reviewed on" line and JSON-LD `dateModified`) and
build-sitemap.py (the sitemap `<lastmod>`), so every surface that carries a date carries THE
SAME date.

WHY SHARED, AND WHY LOCAL TIME (2026-10-15). The two scripts derived dates differently and
disagreed, and the disagreement produced two failure modes in one evening:

  * sync-dates.py used the last commit whose diff is substantive (whitespace and the date
    fields themselves discounted); build-sitemap.py used the raw last commit. So the manuals
    date-restore commit (056f8389, which changed only date lines) kept the pages at Oct 15
    while the sitemap moved to Oct 16 -- the same "two dates for one page" drift the
    sync-dates convention exists to kill.

  * Both scripts read the date in the COMMIT'S OWN timezone. Commits made from the Cloud
    sandbox are recorded +0000 while on-grid commits are -0700, so the same evening's work
    produced dates one day apart depending on which machine committed -- and a UTC date
    (2026-10-16) read as "in the future" to the local-time check on the evening of Oct 15,
    failing the build chain.

THE DATE IS THE LOCAL DATE OF THE COMMIT, the day it LANDED (%ct, not %at: a cherry-picked
fix keeps its old author date). A commit at 6:32 PM PDT on Oct 15 is Oct 15 on the
site even though git recorded it as 01:32 UTC on Oct 16. This keeps the visible date,
dateModified and lastmod on the reader's calendar, and a local date can never be "in the
future" relative to the local `date.today()` the sitemap check compares against.
"""
import datetime
import pathlib
import re
import subprocess
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parent.parent


def substantive(rel, parent, sha):
    """Did this commit change anything a reader would see?

    Three things have to be discounted, and the third is the one that took two attempts:

    1. WHITESPACE. `git diff -w` ignores it, which is what makes the callout-separator fix -- a
       newline added between a label and its body on 37 guides -- not a content change.

    2. THE DATE FIELDS THEMSELVES. sync-dates.py writes "Last reviewed on <date>" and
       `"dateModified":"<date>"` into every page it touches, so the commit that last changed a file
       is very often THAT SCRIPT. Counting that as a content change is a feedback loop: the sync
       bumps the date, the bump looks like an edit, the next run bumps it again.

    3. AND THEY SIT INSIDE LINES WITH OTHER CONTENT. A first version of this test asked whether any
       changed line still had text after the dates were stripped -- and every date line does, because
       the date is embedded in a `<p class="reviewed">` and in a single-line JSON-LD block carrying
       the whole Article. So the test is not per-line: it strips the dates from BOTH sides and asks
       whether the removed lines and the added lines are then the same set. If they are, the only
       thing that moved was the date.
    """
    def norm(s):
        # the shared header and footer are written into every page by build-shell.mjs
        s = re.sub(r"<!-- (nav|footer):start -->.*?<!-- \1:end -->", "", s, flags=re.S)
        s = re.sub(r"Last reviewed on [A-Z][a-z]+ \d{1,2}, \d{4}", "", s)
        s = re.sub(r'"dateModified"\s*:\s*"[0-9-]+"', "", s)
        # 4. ASSET CACHE STAMPS (2026-12-21). stamp_assets.py rewrites `?v=<hash>` on every page that
        # loads a changed CSS, JS or image file. Nothing a reader reads changed, so nothing was
        # reviewed, and counting it moved "Last reviewed" on pages nobody had opened.
        # `?v=0` is the placeholder a merge leaves until the stamps are rebuilt (2027-01-01: it had
        # moved "Last reviewed" on 28 pages whose words had not changed).
        s = re.sub(r"\?v=(?:[0-9a-f]{8}|0)\b", "", s)
        # 5. THE ROBOTS TAG (2026-12-23). Nothing a reader can see.
        s = re.sub(r'<meta name="robots"[^>]*>', "", s)
        # 6. WEEKLY RECALL REFRESH. Federal values a robot filled in; nobody reviewed anything.
        s = re.sub(r"<!--feed-->.*?<!--/feed-->", "", s, flags=re.S)
        # REMOVE ALL WHITESPACE, do not collapse it: splitting a line, as the callout fix did on 37
        # guides, is not a change a reader can see.
        return re.sub(r"\s+", "", s)

    def at(commit):
        return subprocess.run(["git", "show", "%s:%s" % (commit, rel)],
                              cwd=ROOT, capture_output=True, text=True).stdout

    # 7. ADDING a plain internal link around words already there checks no claim, so it does not
    # count (2026-12-23). Removing or repointing one does: it may be a corrected safety link.
    link = r'<ahref="/[^"]*">'
    old, new = norm(at(parent)), norm(at(sha))
    removed = Counter(re.findall(link, old)) - Counter(re.findall(link, new))
    return bool(removed) or re.sub(link + "|</a>", "", old) != re.sub(link + "|</a>", "", new)


def local_date(ts):
    """A commit's UNIX timestamp as the site's local calendar date (ISO)."""
    return datetime.datetime.fromtimestamp(int(ts)).date().isoformat()


def commit_date(rel):
    """The local date (ISO) of the last commit that changed the file's CONTENT.

    NOT the last commit that touched the file. Brandt ruled on 2026-10-13 that a whitespace-only
    change must not move the date: the callout-separator fix earlier that day rewrote 37 guides to
    add a newline between a label and its body, and every one of them would have read "Last updated
    today" for a change no reader could see. A date that moves for invisible edits stops meaning
    anything, which is the opposite of why this convention exists.

    So: walk the file's history newest-first and return the first commit whose diff is non-empty
    with whitespace ignored. `git diff -w --quiet` exits 0 when the only differences are whitespace,
    which is exactly the test.

    Falls back to the plain last-commit date when the walk finds nothing -- a file whose every
    commit was whitespace-only still needs a date, and the honest one is when it last changed at all.
    Returns None when the file has no history at all (untracked).
    """
    out = subprocess.run(["git", "log", "--format=%H %ct", "--", rel],
                         cwd=ROOT, capture_output=True, text=True)
    lines = [l for l in out.stdout.splitlines() if l.strip()]
    if not lines:
        return None
    for line in lines:
        sha, _, ts = line.partition(" ")
        # a root commit has no parent to diff against; its content is new by definition
        parent = subprocess.run(["git", "rev-parse", "--verify", "--quiet", sha + "^"],
                                cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if not parent:
            return local_date(ts)
        if substantive(rel, parent, sha):
            return local_date(ts)
    return local_date(lines[-1].partition(" ")[2])


def page_date(rel, text=None):
    """commit_date(), but never earlier than the dateModified the page already carries.

    Published dates include some written under an older rule that counted cache stamps and header
    changes, so git alone now computes an earlier day for those pages, and a rebuild was moving
    "Last reviewed" backwards (2026-12-22). A date a reader has seen stays until the content changes
    after it. Returns None when the file has no history.
    """
    iso = commit_date(rel)
    if not iso:
        return None
    if text is None:
        text = (ROOT / rel).read_text(encoding="utf-8")
    shown = re.search(r'"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})', text)
    return max(iso, shown.group(1)) if shown else iso
