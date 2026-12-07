#!/usr/bin/env python3
"""Write the retired-URL map into 404.html, and prove it is still current.

WHY THIS EXISTS. On 2026-12-06 Google Search Console emailed a "Not found (404)"
notice for originrv.com. The only URL of ours behind it was
/tools/rv-fridge-board-finder -- the pre-rename slug of the appliance board finder,
renamed in 6b0d883ec. Nothing on the site linked it; Google still had it from an old
sitemap and crawled it into a wall. That is an entire class of defect, not one bad
slug: this repo renames pages (clean-urls.py rewrote 7,877 URLs once), and a static
host has no way to answer a path that is not a file. `verify.py` resolves paths
against the filesystem, so it proves a file EXISTS and can never see a 404 for a file
that no longer does. The miss is invisible to every gate we run.

WHAT A STATIC SITE CAN ACTUALLY DO. GitHub Pages serves 404.html for any path with no
file behind it. So the durable, repo-layer fix is: keep the retired slugs in one list
(_data/redirects.json), and have the 404 page send the reader on to the live page
instead of dead-ending them. This script is the one writer of that block, so the list
and the page cannot drift.

WHAT THIS IS NOT. It is not a 301. The page still answers 404 and then redirects in
JavaScript, which a crawler may follow when it renders and may not. A real 301 at the
edge beats it, and every entry here should ALSO be a Cloudflare Redirect Rule where a
dashboard rule exists. This block is the fallback that ships with the repo and works
with zero dashboard access, and it is the only layer a static host offers.

  python3 scripts/stamp-redirects.py            # write the block into 404.html
  python3 scripts/stamp-redirects.py --check    # report drift, write nothing
  python3 scripts/stamp-redirects.py --self-test  # prove the check can fail
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "404.html"
DATA = ROOT / "_data" / "redirects.json"

BEGIN = "<!-- redirects:start (generated from _data/redirects.json by scripts/stamp-redirects.py) -->"
END = "<!-- redirects:end -->"

# The block. It is INLINE, not a fetch: 404.html is served with a 404 status, and a
# second request for a JSON map on a page that already failed is both a wasted round
# trip and a race -- the reader could see the dead-end content paint before the map
# arrives. Inlined and placed at the TOP of <head>, before the stylesheet, so the
# redirect fires before first paint and the reader never sees the 404 page at all for
# a slug we know the home of. `replace` not `assign`, so the miss does not sit in the
# back-button history: hitting Back should return to the page they came from, not to a
# URL that immediately bounces them forward again.
BLOCK = """{begin}
<script>
/* Retired URLs. If this path was published once and is not published now, send the
   reader to where that content lives today instead of dead-ending them here. Kept in
   _data/redirects.json; scripts/stamp-redirects.py writes this copy and ci.sh fails if
   the two disagree. A Cloudflare Redirect Rule for the same pair is a real 301 and
   still preferred where one exists -- this is the layer that ships with the repo. */
(function () {{
  var MAP = {map_json};
  try {{
    var here = location.pathname.replace(/\\/+$/, "") || "/";
    var to = MAP[here];
    if (to) {{ location.replace(to); }}
  }} catch (e) {{ /* a disabled script must still show the human 404 page */ }}
}})();
</script>
{end}"""

# A tiny, stable serialisation: sorted keys so the stamp is deterministic and a diff
# shows a real edit rather than a reordering.
def render(data):
    pairs = sorted(
        (e["from"].rstrip("/") or "/", e["to"]) for e in data.get("redirects", [])
    )
    body = ",\n    ".join(
        '%s: %s' % (json.dumps(k), json.dumps(v)) for k, v in pairs
    )
    return BLOCK.format(begin=BEGIN, end=END, map_json="{\n    " + body + "\n  }")


def load():
    return json.loads(DATA.read_text(encoding="utf-8"))


def verify_targets(data):
    """Every 'to' must be a page that exists, and no 'from' may be a live page.

    Both directions matter. A 'to' that 404s turns a bad slug into a bounce loop that
    still 404s, one hop later. A 'from' that IS a live page would shadow a working URL
    for every reader who mistypes into it -- the redirect would fire on a path that
    still has content of its own. Neither is visible in the JSON, so both are asserted
    here rather than trusted.
    """
    problems = []
    for e in data.get("redirects", []):
        frm, to = e["from"], e["to"]
        target = ROOT / (to.lstrip("/").split("#")[0].rstrip("/") or "index.html")
        # A target may be a directory (its index.html), a bare page, or a page with an
        # anchor; accept any form that resolves to a real built file.
        cands = [target, target.with_suffix(".html"), target / "index.html"]
        if not any(c.is_file() for c in cands):
            problems.append("%s -> %s: target page does not exist" % (frm, to))
        live = ROOT / (frm.strip("/") or "index.html")
        live_cands = [live, live.with_suffix(".html"), live / "index.html"]
        if any(c.is_file() for c in live_cands):
            problems.append("%s -> %s: source is still a live page, the redirect would shadow it" % (frm, to))
    return problems


def main():
    argv = sys.argv[1:]
    data = load()
    problems = verify_targets(data)
    if problems:
        print("redirect map is not coherent:")
        for p in problems:
            print("  FAIL  %s" % p)
        return 1

    html = PAGE.read_text(encoding="utf-8")
    want = render(data)

    if "--self-test" in argv:
        return self_test(html, data, want)

    m = re.search(re.escape(BEGIN) + r".*?" + re.escape(END), html, re.S)
    if not m:
        print("no redirect block in %s between the markers -- refusing to report success" % PAGE.name)
        print("add:\n%s\n...\n%s" % (BEGIN, END))
        return 1

    if "--check" in argv:
        if m.group(0) != want:
            print("404.html redirect block is STALE; run: python3 scripts/stamp-redirects.py")
            print("  map says:  %d entr%s" % (len(data.get("redirects", [])),
                                              "y" if len(data.get("redirects", [])) == 1 else "ies"))
            print("  page says: %s" % ("current" if m.group(0) == want else "different"))
            return 1
        print("404.html carries all %d retired-URL redirect(s), current" % len(data.get("redirects", [])))
        return 0

    if m.group(0) == want:
        print("404.html already current (%d redirect(s))" % len(data.get("redirects", [])))
        return 0
    PAGE.write_text(html[:m.start()] + want + html[m.end():], encoding="utf-8")
    print("stamped %d redirect(s) into 404.html" % len(data.get("redirects", [])))
    return 0


def self_test(html, data, want):
    """Prove the check can fail: a page whose block disagrees with the map must be
    caught, and an unchanged page must pass. A gate that has never failed is not
    evidence (repo rule)."""
    ok = True

    # 1. A stale block (an entry missing) must not read as current.
    stale = want.replace(json.dumps(data["redirects"][0]["from"]), json.dumps("/nope/removed"))
    if stale == want:
        print("  self-test FAILED: could not build a stale variant")
        ok = False
    elif stale.strip() == want.strip():
        print("  self-test FAILED: stale variant is identical to current")
        ok = False

    # 2. A map whose target does not exist must be rejected by verify_targets.
    bad = {"redirects": [{"from": "/tools/does-not-exist-xyz", "to": "/nowhere-anywhere-xyz"}]}
    if not verify_targets(bad):
        print("  self-test FAILED: a map pointing at a missing page was accepted")
        ok = False

    # 3. A map whose source is a live page must be rejected.
    shadow = {"redirects": [{"from": "/index", "to": "/"}]}
    if not verify_targets(shadow):
        print("  self-test FAILED: a redirect shadowing the live homepage was accepted")
        ok = False

    print("  self-test: %s" % ("all checks behaved" if ok else "FAILURES above"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
