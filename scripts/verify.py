#!/usr/bin/env python3
"""Site verification for the static build: tag balance, links, dashes, JSON-LD.

Run: python3 scripts/verify.py            # offline checks
     python3 scripts/verify.py --links    # also checks every listing URL live

Two gotchas this encodes, both learned the hard way:
  * Inline script bodies build markup by string concatenation, so they contain
    href=" fragments and stray tags. Strip them BEFORE scanning.
  * Internal links are site-root relative on purpose, written with no leading
    slash and no ../, so they stay depth-independent. That ONLY works because
    every page carries <base href="/"> as the first element in <head>. It used to
    be injected at runtime by assets/js/base.js, which meant the stylesheet path
    also depended on JavaScript: the preload scanner fetched it before the base
    existed (a 404 on every non-root page), and with JavaScript off all 35
    subpages rendered unstyled. The tag is static now and base.js is deleted.
    Do not move it below anything that carries a URL.
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import site_constants as C  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/140.0 Safari/537.36")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "param", "source", "track", "wbr"}
fails = []

# THE TREE HAS A NESTED CHECKOUT IN IT, AND THE SCANNERS WERE WALKING INTO IT.
# Letta keeps agent worktrees under .letta/worktrees/<name>/, and each one is a full copy of this
# repository. `ROOT.rglob("*.html")` therefore found the worktree's pages as well, and checked them
# as if they were the site: the worktree's own verify.py tripped the banned-words rule on its own
# rule definitions, its in-progress pages tripped the link and photo-credit rules, and the local gate
# went red for hours while CI stayed green -- because CI has no .letta directory at all.
# Found 2026-10-04 after attributing the red to "a parallel session's edits", which was half right:
# another agent's work was in there, but the defect was that nothing told the scanner where to stop.
# _log IS GENERATED OUTPUT AND IS NOT PUBLISHED. Added 2026-10-07, when a new scan started
# writing listing names into _log/listings-scan.json and the banned-word rule failed on it: the
# directory contains a real business called "Rig Rite RV", and that file is not one of the types
# without_provenance() knows how to strip, so a business's own name was read as our prose. The
# rule was right and the file did not belong in its input. Same class as .letta: a directory that
# is output, not source.
#
# ONE CHECK WAS LOST BY THIS, AND IT IS NAMED RATHER THAN LEFT TO BE FOUND LATER. Of the nine
# tracked files in _log/, eight are .md or .jsonl and were never in PUBLISHED at all. The ninth,
# _log/reports/coverage-latest.json, WAS being scanned, and this skip stops that. It is a
# generated report, so it does not belong in the gate's input either -- but the honest record is
# that the gate covers one file less than it did yesterday, and that file is this one.
SKIP_PARTS = {".git", ".letta", ".claude", ".canary.lock", "node_modules", "_log", "_data"};
def walked(pattern):
    """Every path matching the pattern inside THIS checkout, and nothing outside it.

    THE TEST IS ON THE PATH RELATIVE TO ROOT, NOT THE ABSOLUTE PATH (2026-10-04). The
    prune above was written against the absolute path, which works in a normal checkout --
    `set(p.parts)` there holds no ".letta". But Letta's worktrees live at
    <repo>/.letta/worktrees/<name>/, so in an agent worktree ".letta" is in the ABSOLUTE
    path of every single file. The filter matched everything, `pages` came back empty, and
    every gate below passed over nothing at all: the same vacuous PASS as a scan that
    silently found no pages, which is the failure mode the prune was added to fix. Relative
    parts cannot contain ".letta" unless a ".letta" directory sits UNDER the root.
    """
    return sorted(p for p in ROOT.rglob(pattern)
                  if not (SKIP_PARTS & set(p.relative_to(ROOT).parts)))

pages = walked("*.html")


def strip_bodies(txt):
    txt = re.sub(r"<script\b[^>]*>.*?</script>", "", txt, flags=re.S | re.I)
    return re.sub(r"<style\b[^>]*>.*?</style>", "", txt, flags=re.S | re.I)


PUBLISHED = ("*.html", "*.js", "*.css", "*.xml", "*.txt", "*.webmanifest", "*.json")
BANNED = ((r"\brigs?\b", "rig (they are RVs)"),
          (r"rvverse", "retired brand: RVVerse"),
          (r"rv everything", "retired brand: RV Everything"),
          (r"origin\s+rv\b", "brand renders OriginRV, no space in the middle"))


def without_provenance(p, txt):
    """Drop the parts of a listings source that are NOT our words, before the style rules.

    Two things in this directory belong to somebody else:

    **The evidence block.** `_data/listings/*.json` keeps an `evidence` object per record: the
    sentences copied from the business's own site, which is the directory's whole claim to
    being checkable. A quotation is somebody else's words, and rewording it to suit our house
    style would corrupt the record that makes the listing verifiable. Quoted material is
    checked against its source instead, by check-quotes.py.

    **The business's own name.** T ruled on 2026-10-04, when a real Florida business turned out
    to be called "Rig Rite RV": *"Business names should be allowed to use rig, and we should
    categorize them as 'not our content' so to speak, this is a listing not us speaking."* The
    banned-word rule governs copy WE write. A trading name is the business's, we do not rename
    a business to suit our house style, and a reader seeing "Rig Rite RV" on a listing page is
    reading that company's name rather than our vocabulary. So `n` is stripped for the style
    rules exactly as `evidence` is.

    What ships to a page is the shard, which carries no evidence, so the shard's `n` values are
    neutralised the same way here -- otherwise the name would trip the rule on the generated
    file even though the source JSON passed.
    """
    if p.parent.name == "listings" and p.suffix == ".json":
        try:
            data = json.loads(txt)
        except ValueError:
            return txt
        rows = []
        for row in data.get("listings", []):
            if not isinstance(row, dict):
                rows.append(row); continue
            row.pop("evidence", None)
            # The name is not only in `n`. Our own house style opens a description with it
            # ("Rig Rite RV is a mobile RV repair business..."), so the name appears inside
            # copy we wrote. It is still the BUSINESS's name rather than our vocabulary, so
            # every occurrence in the record's own fields goes, not just the `n` key.
            name = row.get("n") or ""
            clean = {}
            for k, v in row.items():
                if isinstance(v, str):
                    v = v.replace(name, "(business name)") if name else v
                elif isinstance(v, list):
                    v = [x.replace(name, "(business name)") if isinstance(x, str) else x for x in v]
                clean[k] = v
            clean["n"] = "(business name)"
            rows.append(clean)
        data["listings"] = rows
        return json.dumps(data, ensure_ascii=False)
    if p.parent.name == "listings" and p.suffix == ".js":
        names = re.findall(r'"n"\s*:\s*"((?:[^"\\]|\\.)*)"', txt)
        out = re.sub(r'("n"\s*:\s*)"(?:[^"\\]|\\.)*"', r'\1"(business name)"', txt)
        for nm in names:
            if nm and nm != "(business name)":
                out = out.replace(nm, "(business name)")
        return out
    # THE NAME TRAVELS. It is also written into the site search index (as the entry title AND
    # as its lowercased search key) and into each directory page's JSON-LD, both as the
    # AutoRepair `name` and inside its `description`. Exempting only the source and the shard
    # left "Rig Rite RV" tripping the rule on three generated carriers.
    if p.name == "search-index.js":
        return re.sub(r'("t":")(?:[^"\\]|\\.)*(",\s*"u":"(?:[^"\\]|\\.)*",\s*"c":"Business",\s*"k":")(?:[^"\\]|\\.)*(")',
                      r'\1(business name)\2(business name)\3', txt)
    if p.parent.name == "directory" and p.suffix == ".html":
        names = re.findall(r'"@type":"AutoRepair","name":"((?:[^"\\]|\\.)*)"', txt)
        out = re.sub(r'("@type":"AutoRepair","name":")(?:[^"\\]|\\.)*(")', r'\1(business name)\2', txt)
        for nm in set(names):
            if nm:
                out = out.replace(nm, "(business name)")
        return out
    # THE TOWN PAGES, one level deeper (2026-10-31). A business name on
    # directory/florida/apopka.html is the same somebody-else's-copy case as on the state page,
    # and the rule above only matched a page whose PARENT is directory/. Town pages carry the
    # name in the row, in the click-counter hooks and in CollectionPage JSON-LD, so the
    # exemptions follow the same shape: drop the LocalBusiness names, then strip whatever the
    # generic sweep still finds. Without this "Rig Rite RV" tripped the banned-word rule on
    # every town page that lists it, which is our checker reading somebody else's words as ours.
    if p.parent.parent.name == "directory" and p.suffix == ".html":
        # COLLECT FROM EVERY PLACE THE NAME APPEARS, then strip it everywhere. The first
        # attempt stopped after the JSON-LD names and the data-lk hook, and the visible
        # anchor text ("Rig Rite RV</a>") still tripped the rule, because a town page renders
        # the name three times and only two of those matched a pattern.
        names = set(re.findall(r'"@type": "LocalBusiness", "name": "([^"]*)"', txt))
        names |= set(re.findall(r'data-lk="([^"]*)"', txt))
        out = re.sub(r'("@type": "LocalBusiness", "name": ")(?:[^"\\]|\\.)*(")',
                     r'\1(business name)\2', txt)
        for nm in sorted((n for n in names if n), key=len, reverse=True):
            # the escaped form too: the anchor text ships HTML-escaped
            out = out.replace(html.escape(nm, quote=True), "(business name)")
            out = out.replace(nm, "(business name)")
        return out
    return txt


def published_files(include_python=False):
    out = []
    for pat in PUBLISHED + (("*.py",) if include_python else ()):
        out += walked(pat)
    return sorted(set(out))


print("=== dash rule (no em dash, en dash, middot in anything we publish) ===")
bad = []
for p in published_files():
    txt = without_provenance(p, p.read_text(encoding="utf-8", errors="replace"))
    for ch, name in (("\u2014", "em dash"), ("\u2013", "en dash"), ("\u00b7", "middot")):
        i = txt.find(ch)
        if i >= 0:
            bad.append("%s:%d %s" % (p.relative_to(ROOT), txt[:i].count("\n") + 1, name))
print("  clean" if not bad else "\n".join("  " + b for b in bad))
if bad:
    fails.append("dash rule")

print("\n=== banned words (hard rules: RVs not rigs, no retired brand names) ===")
bad = []
for p in published_files(include_python=True):
    if p == Path(__file__).resolve():  # this checker names the banned words itself
        continue
    txt = without_provenance(p, p.read_text(encoding="utf-8", errors="replace"))
    for pat, label in BANNED:
        m = re.search(pat, txt, re.I)
        if m:
            bad.append("%s:%d %s -> %r" % (p.relative_to(ROOT), txt[:m.start()].count("\n") + 1,
                                            label, m.group(0)))
print("  clean" if not bad else "\n".join("  " + b for b in bad))
if bad:
    fails.append("banned words")

print("\n=== no page cites a document rehost ===")
# The manuals directory refuses these hosts IN CODE (manuals_rules.BANNED: the
# manual aggregators plus the big retailers). The guides were never checked, and
# twelve citations turned out to point at a Heartland owners' club, a repair shop,
# a UK retailer, an NHTSA aggregator and two dealers. A rehost breaks the promise
# twice: it can vanish, and it is someone else's copy of a copyrighted file.
# This checks the CLASS, not the twelve instances, so it cannot drift back.
REHOST = ("manualslib.com", "manualsonline.com", "manuals.plus", "manualzz.com",
          "scribd.com", "ifixit.com", "myrvworks.com", "rvrefrigeratorrepair.com",
          "heartlandowners.org", "oemdtc.com", "bryantrv.com", "fifthwheelst.com",
          "jacksonsleisure.com", "vtpower.es", "swcompanies.net",
          # apollomanufacturing.ca is an RV MAKER's own site, which is exactly why
          # it slipped through the first sweep: the page cited it for a CUMMINS
          # handbook. A maker's domain hosting another maker's document is still a
          # rehost, so match on the host, not on whether the domain looks legit.
          "apollomanufacturing.ca",
          # Added 2026-09-27 while writing the air conditioning guide, which cited all three from
          # manufacturer documents found only as mirrors: bdub.net for an Atwood AirCommand service
          # manual, pantherrvproducts.com for a Dometic installation manual, and rvupgradestore.com
          # for a Coleman-Mach service manual. The class rule caught the other three mirrors in the
          # same guide and let these through, which is exactly the drift this list exists to stop.
          "bdub.net", "pantherrvproducts.com", "rvupgradestore.com",
          # Added 2026-10-15 while expanding the air conditioning guide, which cited
          # microaireasystart.com for Micro-Air's own soft starter figures. That domain is a
          # Houston dealer ("First Source Energy, Certified Micro Air EasyStart Installer"),
          # not Micro-Air, and it reproduces the maker's FAQ. The claims moved to the maker's
          # own documents on micro-air.com; this entry stops the next session repeating it.
          "microaireasystart.com",
          # Added 2026-10-15 by the propane tank review, which found four RegO claims cited to
          # this gas-equipment distributor. The document is RegO's own, and RegO publishes the
          # same material on its own domains: the warning text in the adhesive-label sheet at
          # pages.regoproducts.com, and the service guidance and the excess-flow bulletin in the
          # L-500 catalog. Both pages moved; this entry stops the next session repeating it.
          "gasequipment.com")
# SCOPE: this is a CITATION rule, and it applies to the pages that cite documents. The
# directory pages are a different thing entirely - they link each business's own website, and a
# business whose website happens to be a manual rehost is still the business. On 2026-09-28 the
# gate failed the build because a Washington listing linked myrvworks.com, which is on the list
# below; excluding it would have been the wrong fix, because the listing is accurate.
CITING = [p for p in pages if p.parent.name in ("guides", "manuals", "tools")
          or p.name in ("index.html", "about.html")]
bad = []
for p in CITING:
    txt = p.read_text(encoding="utf-8")
    for m in re.finditer(r'href="(https?://[^"]+)"', txt):
        low = m.group(1).lower()
        for host in REHOST:
            if host in low:
                bad.append("%s -> %s" % (p.relative_to(ROOT), m.group(1)[:84]))
if bad:
    print("\n".join("  " + b for b in bad[:12]))
    if len(bad) > 12:
        print("  ... and %d more" % (len(bad) - 12))
    print("  cite the maker's own copy, or cite nothing")
    fails.append("rehost citations")
else:
    print("  clean")

print("\n=== tag balance ===")
bad = []
for p in pages:
    # COMMENTS ARE NOT MARKUP. A comment saying "this is a <div> and not an <a>" describes
    # the page; it does not open an element, and no browser parses it as one. Until
    # 2026-10-05 this scan walked comments as though they were markup, so writing a tag
    # name in prose failed the build -- an instrument flagging correct behaviour, which is
    # the failure mode that teaches a reader to ignore it. Stripped HERE and not inside
    # strip_bodies(), because the banned-word scan uses that and a comment IS published:
    # a rule about words must still see what is written in one.
    txt = re.sub(r"<!--.*?-->", " ", strip_bodies(p.read_text(encoding="utf-8")), flags=re.S)
    stack = []
    for m in re.finditer(r"<(/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(/?)>", txt):
        close, name, selfclose = m.group(1), m.group(2).lower(), m.group(3)
        if name in VOID or name == "!doctype" or selfclose:
            continue
        if close:
            if not stack or stack[-1] != name:
                bad.append("%s: </%s> with stack %s" % (p.relative_to(ROOT), name, stack[-3:]))
                break
            stack.pop()
        else:
            stack.append(name)
    else:
        if stack:
            bad.append("%s: unclosed %s" % (p.relative_to(ROOT), stack))
print("  clean" if not bad else "\n".join("  " + b for b in bad))
if bad:
    fails.append("tag balance")

print("\n=== internal links resolve ===")


def resolves(target):
    """Does a site-root-relative URL name something on disk?

    GitHub Pages serves /directory/montana from montana.html and /directory/ from
    directory/index.html, so BOTH the extensionless form and the literal file name are
    live URLs. The gate has to accept both or every link on the site fails the moment the
    published form stops naming .html -- which is what happened on 2026-10-04 when the
    site went extensionless. Accepting both is also what keeps this gate honest during the
    transition, rather than a flag flip that has to land in the same commit as the sweep.
    """
    if not target:
        return True
    base = ROOT / target
    if base.exists():
        return True
    if base.with_suffix(".html").exists():
        return True
    return (base / "index.html").exists()


bad = []
for p in pages:
    txt = strip_bodies(p.read_text(encoding="utf-8"))
    for href in re.findall(r'(?:href|src)="([^"]+)"', txt):
        if href.startswith(("http", "mailto:", "tel:", "#", "data:", "javascript:")):
            continue
        target = href.split("#")[0].split("?")[0].lstrip("/")
        while target.startswith("../"):
            target = target[3:]
        if not resolves(target):
            bad.append("%s -> %s" % (p.relative_to(ROOT), href))
print("  clean" if not bad else "\n".join("  " + b for b in bad))
if bad:
    fails.append("internal links")

print("\n=== JSON-LD parses ===")
bad = []
for p in pages:
    for block in re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>',
                            p.read_text(encoding="utf-8"), re.S):
        try:
            json.loads(block)
        except Exception as e:
            bad.append("%s: %s" % (p.relative_to(ROOT), e))
print("  clean" if not bad else "\n".join("  " + b for b in bad))
if bad:
    fails.append("json-ld")

print("\n=== page script syntax (node --check) ===")
for p in walked("*.js"):
    r = subprocess.run(["node", "--check", str(p)], capture_output=True)
    print(("  ok   " if not r.returncode else "  FAIL ") + str(p.relative_to(ROOT)))
    if r.returncode:
        print("        " + r.stderr.decode()[:200])
        fails.append("js " + p.name)

print("\n=== runtime smoke test ===")
# node --check only catches syntax. This EXECUTES each page's scripts against a
# DOM stub, because a clean-syntax file can still throw at load and silently
# kill everything after it. That is exactly what happened: site.js called an
# undefined function, the throw killed initSearch(), and the home page search
# form had no submit handler while every check still passed.
r = subprocess.run(["node", "scripts/smoke-test.js"], capture_output=True, text=True, cwd=str(ROOT))
for line in r.stdout.splitlines():
    if line.strip():
        print("  " + line.strip())
if r.returncode != 0:
    fails.append("runtime smoke test")

print("\n=== the weight calculator's verdicts ===")
r = subprocess.run(["node", "scripts/test-weight-calculator.js"], capture_output=True, text=True, cwd=str(ROOT))
for line in r.stdout.splitlines():
    if line.strip():
        print("  " + line.strip())
if r.returncode != 0:
    fails.append("weight calculator verdicts")

print("\n=== homepage figures match reality ===")
bad = []
idx = (ROOT / "index.html").read_text(encoding="utf-8")
guide_files = [f for f in (ROOT / "guides").glob("*.html") if f.name != "index.html"]
businesses = 0
for suffix in sorted(C.state_shards()):
    rows = json.loads(re.search(
        r"=\s*(\[.*\])\s*;",
        (ROOT / "assets" / "js" / "listings" / ("listings-%s.js" % suffix)).read_text(encoding="utf-8"),
        re.S).group(1))
    businesses += len(rows)
# THE TOOLS STAT IS CHECKED TOO, added 2026-10-06. It was not in this list because it was not a
# data-count at all -- it was a data-claim span, so the hero counter never picked it up and it was
# stationary. T: "8 rv tools all free the number doesnt roll up like the other 2". A tile that is
# not in this list is a tile nothing keeps honest.
tools_live = len([p for p in (ROOT / "tools").glob("*.html") if p.name != "index.html"])
for label, actual in (("RV troubleshooting guides", len(guide_files)),
                      ("RV service providers listed", businesses),
                      ("RV tools, all free", tools_live)):
    # BOTH NUMBERS, and they must agree. The markup used to carry a hard "0" as the animation's
    # start value, which meant a reader with JavaScript off saw "0 RV tools, all free" -- the
    # count-up was the only thing that ever put the real number on the page. The text now carries
    # the real number and the counter animates from zero to it, so this checks the attribute, the
    # rendered text, and reality, and a page where any two disagree fails.
    m = re.search(r'data-count="(\d+)">(\d+)</div><div class="lbl">%s</div>' % re.escape(label), idx)
    if not m:
        bad.append("no stat on index.html for %r" % label)
    elif int(m.group(1)) != actual:
        bad.append("index.html says %s %s, reality is %d (run scripts/sync-counts.py)"
                   % (m.group(1), label, actual))
    elif int(m.group(2)) != actual:
        bad.append("index.html renders %s for %s but the counter animates to %s -- a reader "
                   "without JavaScript sees the rendered one (run scripts/sync-counts.py)"
                   % (m.group(2), label, m.group(1)))
_g = (ROOT / "guides" / "index.html").read_text(encoding="utf-8")
if C.sync_group_counts(idx, _g) != (idx, _g):
    bad.append("a guide-group count does not match its links (run scripts/sync-counts.py)")
print("  clean" if not bad else "\n".join("  " + b for b in bad))
if bad:
    fails.append("homepage figures")

print("\n=== every stated count matches the data it comes from ===")
# Four failures have lived here now, all the same shape: a number typed by hand
# into copy. "Seven troubleshooting guides" over eleven, six guides linked from
# nowhere on the homepage, and then "8 live" in a deck card next to "17 Free
# guides, live now" on the SAME page. So this checks three things:
#   1. the marker system covers the pages (a marker that stopped matching fails)
#   2. every guide on disk is registered in _data/guides.json, both directions
#   3. any spelled-out count still sitting in prose matches the grid below it
# Reads spelled-out counts BACK out of pages, so it has to cover whatever the writer can produce.
# It stopped at seventeen while the writer stopped at twenty, which meant a claim of "Eighteen
# guides" or "Twenty-one guides" was invisible to the gate rather than wrong -- the exact failure
# this check exists to catch. Built from the same rule so the two cannot drift apart again.
_ONES_R = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
           "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
           "seventeen", "eighteen", "nineteen"]
_TENS_R = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def _word_to_num(w):
    w = w.lower()
    if "-" in w:
        a, b = w.split("-", 1)
        if a in _TENS_R and b in _ONES_R:
            return _TENS_R.index(a) * 10 + _ONES_R.index(b)
    if w in _ONES_R:
        return _ONES_R.index(w)
    if w in _TENS_R:
        return _TENS_R.index(w) * 10
    return None


WORDS = {}
for _i in range(100):
    if _i < 20:
        WORDS[_ONES_R[_i]] = _i
    else:
        _t, _r = divmod(_i, 10)
        WORDS[_TENS_R[_t]] = _t * 10
        WORDS["%s-%s" % (_TENS_R[_t], _ONES_R[_r])] = _i

idx_html = (ROOT / "index.html").read_text(encoding="utf-8")
bad = []

# 1. markers must say what the data says
want = C.claim_values()
markers_ok = 0
for page in pages:
    rel = page.relative_to(ROOT)
    html = page.read_text(encoding="utf-8")
    n_markers = len(re.findall(r'\sdata-claim="', html))
    for m in C.CLAIM_RE.finditer(html):
        key, inner = m.group(3), m.group(4).strip()
        if key not in want:
            bad.append("%s: unknown claim %r" % (rel, key))
        elif inner != want[key]:
            bad.append("%s: claim %r reads %r, data says %r (run scripts/sync-counts.py)"
                       % (rel, key, inner, want[key]))
    matched = len(C.CLAIM_RE.findall(html))
    if matched != n_markers:
        bad.append("%s: %d data-claim markers, only %d match the pattern"
                   % (rel, n_markers, matched))
    markers_ok += matched

# 2. the catalogue and the guides directory describe the same set
catalogue = {slug for slugs in C.guides().values() for slug in slugs}
on_disk = {f.stem for f in (ROOT / "guides").glob("*.html") if f.name != "index.html"}
if catalogue != on_disk:
    if on_disk - catalogue:
        bad.append("_data/guides.json is missing: %s" % ", ".join(sorted(on_disk - catalogue)))
    if catalogue - on_disk:
        bad.append("_data/guides.json lists pages that do not exist: %s"
                   % ", ".join(sorted(catalogue - on_disk)))

# 2b. the guides hub groups every guide once (2026-12-18). The hub became closed <details>
#    groups like the parts hub, each showing a count, and rv-solar-basics had been on no group
#    at all. Every catalogue guide must sit in exactly one group, and each count must be the
#    cards under it.
hub_html = (ROOT / "guides" / "index.html").read_text(encoding="utf-8")
hub_groups = re.findall(r'<details class="parts-sys guide-sys" id="([^"]+)">.*?'
                        r'<span class="parts-n">(\d+)</span>(.*?)</details>', hub_html, re.S)
if not hub_groups:
    bad.append("guides/index.html: no closed guide groups found")
hub_seen = {}
for gid, shown, body in hub_groups:
    slugs = re.findall(r'class="card guide-card" href="(?:/)?guides/([a-z0-9-]+?)(?:\.html)?"', body)
    if int(shown) != len(slugs):
        bad.append("guides/index.html: group %s says %s and holds %d (run scripts/sync-counts.py)"
                   % (gid, shown, len(slugs)))
    for slug in slugs:
        hub_seen.setdefault(slug, []).append(gid)
for slug in sorted(catalogue):
    if slug not in hub_seen:
        bad.append("guides/index.html: %s is in no group on the guides hub" % slug)
    elif len(hub_seen[slug]) > 1:
        bad.append("guides/index.html: %s is in %d groups (%s)"
                   % (slug, len(hub_seen[slug]), ", ".join(hub_seen[slug])))

# 3. every guide reachable from the homepage
linked = set(re.findall(r'href="(?:/)?guides/([a-z0-9-]+?)(?:\.html)?"', idx_html))
missing = sorted(on_disk - linked)
if missing:
    bad.append("index.html links %d of %d guides, missing: %s"
               % (len(linked & on_disk), len(on_disk), ", ".join(missing)))

# 3b. EVERY TOOL PAGE IS REGISTERED IN ALL THREE PLACES, BECAUSE NOTHING ELSE CHECKS IT.
# Guides have new-guide.py owning all five registration places and this file fails on each
# omission in turn. Tools had no equivalent at all until 2026-10-02, so a second tool page
# could have shipped linked from nowhere, absent from the sitemap, and unsearchable, with
# every gate green. Added when the tools lane was about to be built and that gap was found.
tool_slugs = sorted(f.stem for f in (ROOT / "tools").glob("*.html") if f.name != "index.html")
tools_idx = (ROOT / "tools" / "index.html").read_text(encoding="utf-8")
sitemap_xml = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
search_js = (ROOT / "assets" / "js" / "search-index.js").read_text(encoding="utf-8")
for slug in tool_slugs:
    rel = "tools/%s.html" % slug
    # EITHER FORM COUNTS. The nav links a tool absolutely (href="/tools/x.html") and the index
    # card links it relatively (href="tools/x.html"); both resolve, because every page carries
    # <base href="/">. The first version of this check demanded the absolute form only, so it
    # passed on the nav link while being blind to whether the CARD for that same page existed,
    # which is the omission it was written to catch. Found 2026-10-02 when the second tool's
    # card was written the way the first card is written, and the check called a correct link
    # missing.
    # EXTENSION AND NO EXTENSION (2026-10-04). Since the site went extensionless, the disk form
    # is "tools/weight-calculator" and this check called three correct, live tool pages missing
    # -- on three surfaces at once -- because it still looked for ".html". Accepting both is the
    # same tolerance verify.py's link resolver uses, and for the same reason: a URL and a file
    # name are not the same string.
    rel_bare = rel[:-5]
    forms = ("/tools/%s" % slug, "tools/%s" % slug)
    if not any(('href="%s"' % f) in tools_idx for f in forms):
        bad.append("tools/index.html does not link %s" % rel)
    if not any(("https://originrv.com/%s" % f) in sitemap_xml for f in forms):
        bad.append("sitemap.xml is missing %s" % rel)
    if not any(('"%s"' % f) in search_js for f in forms):
        bad.append("the search index is missing %s (run build-search-index.py)" % rel_bare)

# 4. a count stated in the heading above a grid still has to match the cards in it.
#
#    THIS CHECK COULD NEVER FIRE, AND THAT IS WHY TWO WRONG HEADINGS SHIPPED.
#    It scanned the text runs BETWEEN tags. But the claim markers are spans --
#    `<span data-claim="guides-winter-word">Five</span> guides.` -- so the number and
#    its noun sit in two different runs and the string "Five guides" never exists for
#    the regex to match. Every marked claim on the site was therefore unverified, and
#    the homepage carried two lies: the winter heading said five guides over a grid
#    of EIGHT (three of them not winter guides at all), and the troubleshooting
#    heading said thirty-four over a grid of thirty-one. T found it by counting the
#    cards, 2026-10-05: "We need to verify that all of our claims like that are
#    accurate to what content is underneath."
#    The fix is to strip the tags OUT of the region above each grid rather than walk
#    the text between them, so a span boundary is nothing but whitespace.
#    THE PATTERN MATCHES THE CLASS TOKEN, NOT THE WHOLE ATTRIBUTE. It was
#    r'<div class="guide-grid">' exactly, so the day the symptom grid gained a
#    modifier class ("guide-grid guide-grid-compact") it stopped being a grid as far
#    as this check was concerned -- and the region it used to bound then extended past
#    its own section, so the winter heading's "Five guides" was counted against 45
#    cards. A structural check that keys on an exact string is a check that breaks the
#    first time the markup legitimately grows a class. Found 2026-10-10.
grid_positions = [m.start() for m in re.finditer(r'<div class="guide-grid(?:\s|")', idx_html)]
bounds = [0] + grid_positions + [len(idx_html)]
claim_re = re.compile(r"\b(" + "|".join(WORDS) + r")\b(?:\s+[a-z]+){0,2}\s+guides?\b", re.I)
# ONLY HEADINGS AND PARAGRAPHS, never the whole region. Stripping tags across a
# region joins text that was never one sentence: the card reading "Every RV part by
# system, and what each one does." sat directly before a card titled "Guides", and the
# two together read as "one does Guides" -- a false alarm on a page that is correct.
# A count claim lives in the heading or paragraph that introduces the grid, so that is
# where this looks. Caught by running the new check before believing it, 2026-10-05.
CLAIM_BLOCK_RE = re.compile(r"<(h1|h2|h3|p)\b[^>]*>(.*?)</\1>", re.S | re.I)


def claim_blocks(fragment):
    for b in CLAIM_BLOCK_RE.finditer(fragment):
        yield re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", b.group(2)))


for gi, gpos in enumerate(grid_positions):
    cards = len(re.findall(r'class="card guide-card"', idx_html[gpos:bounds[gi + 2]]))
    for text in claim_blocks(idx_html[bounds[gi]:gpos]):
        for m in claim_re.finditer(text):
            if WORDS[m.group(1).lower()] != cards:
                bad.append("index.html says %r above a grid holding %d cards"
                           % (m.group(0).strip(), cards))
# a claim that is not followed by any grid at all cannot be checked, and an
# unchecked claim is the thing this whole marker system exists to prevent
tail = idx_html[grid_positions[-1]:] if grid_positions else idx_html
for text in claim_blocks(tail):
    for m in claim_re.finditer(text):
        bad.append("index.html says %r with no guide grid under it to check against"
                   % m.group(0).strip())

# 5. the nav dropdown states a brand count and a year range in site.js, the one
#    count that cannot take a marker because it is built in JS from the config
#    object. Check that literal against the manifest instead.
nav = (ROOT / "assets" / "js" / "site.js").read_text(encoding="utf-8")
# The label reads "44 RV brands" since 2026-10-15; it said "44 makers" before that, which
# measured the same set but read as though it were the 94 equipment makers on the hub.
nav_m = re.search(r'Owner manuals by brand<span class="sm">(\d+) (?:RV )?brands, (\d+) to (\d+)</span>', nav)
brand_rows = json.loads((ROOT / "_data" / "manuals.json").read_text(encoding="utf-8"))["brands"]
brand_years = [int(y) for r in brand_rows
               for y in re.findall(r"\b(19\d\d|20\d\d)\b", str(r.get("years", "")))]
nav_truth = (len(brand_rows), min(brand_years), max(brand_years))
if not nav_m:
    bad.append("site.js: could not find the brand dropdown line to check")
elif tuple(int(g) for g in nav_m.groups()) != nav_truth:
    bad.append("site.js says '%d makers, %d to %d', the manifest holds '%d makers, %d to %d'"
               % (tuple(int(g) for g in nav_m.groups()) + nav_truth))
if bad:
    for b in bad[:14]:
        print("  " + b)
    fails.append("count claims")
else:
    print("  %d guides in the catalogue, all linked from the homepage" % len(on_disk))
    print("  %d data-claim markers match the data on all %d pages; "
          "%d grid count(s) matched to the cards under them" % (markers_ok, len(pages), len(grid_positions)))

print("\n=== the guides index names every guide in its structured data ===")
# The guides index carries an ItemList in JSON-LD, and it is the one place on the site that
# describes our own inventory outside a data-claim marker. It is hand-kept, so it drifted:
# on 2026-09-24 it claimed 8 items while the catalogue held 19, and nothing noticed because
# the counts check above reads markers and this is not one. Rebuilt from the catalogue, and
# checked here in both directions so it cannot drift back.
gi = (ROOT / "guides" / "index.html").read_text(encoding="utf-8")
ilm = re.search(r'<script type="application/ld\+json">(\{"@context":"https://schema\.org","@type":"(?:ItemList|CollectionPage)"[^<]*\})</script>', gi)
bad = []
if not ilm:
    bad.append("guides/index.html: no ItemList block found to check")
else:
    try:
        data = json.loads(ilm.group(1))
    except Exception as exc:
        data = None
        bad.append("guides/index.html: the ItemList does not parse (%s)" % exc)
    if data:
        # The block became a CollectionPage whose mainEntity is the ItemList (2026-10-15); the
        # check reads the list either way, so it cannot fail on the shape alone.
        data = data.get("mainEntity", data)
        # The url is extensionless since 2026-10-04; slicing a fixed 5 characters off the tail
        # turned every slug into garbage ("battery-winter-st"), which read as 39 omitted guides.
        listed = {re.sub(r"\.html$", "", e["url"].rsplit("/", 1)[-1])
                  for e in data.get("itemListElement", [])}
        if data.get("numberOfItems") != len(listed):
            bad.append("guides/index.html: ItemList claims %s items and lists %d"
                       % (data.get("numberOfItems"), len(listed)))
        if listed != catalogue:
            if catalogue - listed:
                bad.append("guides/index.html: ItemList omits %s" % ", ".join(sorted(catalogue - listed)))
            if listed - catalogue:
                bad.append("guides/index.html: ItemList names pages that do not exist: %s"
                           % ", ".join(sorted(listed - catalogue)))
if bad:
    for b in bad[:8]:
        print("  " + b)
    fails.append("guides index ItemList")
else:
    print("  %d guides, every one named in the index's ItemList, and the count agrees" % len(catalogue))

print("\n=== every photograph is either credited or recorded ===")
# Nothing checked this until 2026-09-24. The site was honest already - nine third-party
# photographs carried a credit and a licence link in their captions, the footer carried the
# modification note, and the state tile photographs are CC0 with provenance written to
# assets/img/states/CREDITS.md - but a photograph added without any of that would have shipped
# unchallenged, and a licence forbidding commercial use would have shipped with it.
#
# Three categories, because the site genuinely has three, and the rule follows the mechanism
# each one already uses:
#   1. the site's own photograph, named explicitly, because "no credit line" is deliberate for it
#   2. a third-party photograph whose licence requires attribution: figure caption carries a
#      credit and a licence link
#   3. a third-party photograph whose licence does not require attribution: its provenance is
#      recorded in a CREDITS.md beside the file, which is how the state tiles do it
# T's own photographs, added 2026-10-21 from /home/user/Pictures/RV stuff: no credit
# line is deliberate, the same rule as the About page's night shot.
OWN_PHOTOS = {"rv-trailer-at-night.jpg", "rv-furnace-open.jpg", "rv-roof-vent-seal.jpg",
              "rv-fridge-frost.jpg", "rv-tank-sensors.jpg", "rv-power-center.jpg",
              "rv-tongue-jack.jpg",
              # tile photographs and icons made for this site, so there is no third
              # party to credit. Added 2026-11-14 with the homepage photo tiles: the
              # six tile photos are either T's own shots or CC BY-SA files recorded in
              # assets/img/CREDITS.md, and the four tile icons are site-generated art.
              "rv-water-heater-truma.jpg", "rv-water-pressure-gauge.jpg",
              "rv-dump-station.jpg", "rv-fridge-frost-tile.jpg",
              "rv-towing-tile.jpg", "rv-power-center-tile.jpg",
              "tile-weight-towing.jpg", "tile-fuel-cost.jpg",
              "tile-solar-sizing.jpg", "tile-battery-runtime.jpg",
              # Tile crops of T's own photographs, added 2026-11-15 with the card
              # imagery pass. The squares are cut from the same shots already named
              # above, so the "no credit line" rule is unchanged.
              "rv-furnace-open-tile.jpg", "rv-fuse-panel.jpg", "rv-breaker-panel.jpg"}
CREDIT_MARKER = re.compile(r"\bcredit\b", re.I)
LICENCE_LINK = re.compile(r"creativecommons\.org|publicdomain|/licen[cs]es?/|unsplash|pexels", re.I)
UNUSABLE = re.compile(r"by-nc|by-nd|noncommercial|noderiv", re.I)

recorded = {}          # image stem -> the CREDITS.md that records it
for credits in sorted(ROOT.glob("assets/img/**/CREDITS.md")):
    body = credits.read_text(encoding="utf-8")
    for m in UNUSABLE.finditer(body):
        (recorded.setdefault("__bad__", [])).append("%s names '%s'"
                                                    % (credits.relative_to(ROOT), m.group(0)))
    for stem in re.findall(r"^##\s+(.+)$", body, re.M):
        recorded[stem.strip().lower()] = credits.relative_to(ROOT)

bad = list(recorded.pop("__bad__", []))
for p in pages:
    txt = strip_bodies(p.read_text(encoding="utf-8"))
    for m in re.finditer(r'<img\b[^>]*src="(assets/img/[^"]+)"', txt):
        name = m.group(1).split("/")[-1].split("?")[0]
        if name in OWN_PHOTOS:
            continue
        fig = txt.rfind("<figure", 0, m.start())
        end_fig = txt.find("</figure>", fig) if fig != -1 else -1
        in_figure = fig != -1 and end_fig > m.start()
        cap = ""
        if in_figure:
            blk = txt[fig:end_fig]
            c = re.search(r"<figcaption\b[^>]*>(.*?)</figcaption>", blk, re.S)
            cap = c.group(1) if c else ""
        if cap and CREDIT_MARKER.search(cap) and LICENCE_LINK.search(cap):
            continue                                    # category 2
        stem = re.sub(r"-\d+$", "", name.rsplit(".", 1)[0]).lower()
        if stem in recorded:
            continue                                    # category 3
        where = "in a figure with no credit in its caption" if in_figure else "outside any figure"
        bad.append("%s: %s is uncredited, %s, and no CREDITS.md records it"
                   % (p.relative_to(ROOT), name, where))
    # A licence that forbids commercial use is not fixed by crediting it properly. The first
    # version of this check missed that, and the negative test caught the miss: a caption whose
    # link was rewritten to by-nc passed, because the unusable-licence scan only looked at
    # CREDITS.md files. So the page's own text is scanned too.
    for m in UNUSABLE.finditer(txt):
        bad.append("%s: names the licence '%s', which is not usable on a commercial site"
                   % (p.relative_to(ROOT), m.group(0)))
if bad:
    for b in bad[:12]:
        print("  " + b)
    fails.append("photo credits")
else:
    print("  every third-party photograph is credited in its caption or recorded in a CREDITS.md")

print("\n=== a state tile's alt text still describes the picture it sits over ===")
# Added 2026-10-11. Six state photographs were replaced and the images shipped while their alt
# text still described the OLD picture: a screen reader announced "Santa Elena Canyon on the Rio
# Grande" over an image of red rock cliffs, and "The Kilauea summit eruption" over a Waikiki beach.
# Nothing could see it. The photo-credit check above matches an image by FILENAME STEM, and the
# stem does not change when the picture behind the filename does, so an image can be swapped
# wholesale with the gate green. This compares the alt ON THE PAGE with the alt the photo table
# records in CREDITS.md.
_tile_alt = {}
for _c in sorted(ROOT.glob("assets/img/**/CREDITS.md")):
    _cur = None
    for _line in _c.read_text(encoding="utf-8").split("\n"):
        _h = re.match(r"^##\s+(.+?)\s*$", _line)
        if _h:
            _cur = _h.group(1).strip().lower()
        elif _cur:
            _a = re.match(r"^- Tile alt text:\s*(.+?)\s*$", _line)
            if _a:
                _tile_alt[_cur] = _a.group(1)
_alt_bad = []
for _p in pages:
    _ptxt = strip_bodies(_p.read_text(encoding="utf-8"))
    # -\d+ covers both sizes: the 800 tile on the hub and the 1600 band on the state
    # pages (added 2026-10-21). One record in CREDITS.md gates both.
    for _m in re.finditer(r'<img\b[^>]*src="assets/img/states/([a-z0-9-]+)-\d+\.jpg[^"]*"[^>]*alt="([^"]*)"', _ptxt):
        _slug, _alt = _m.group(1), _m.group(2)
        _want = _tile_alt.get(_slug)
        if _want and _alt.strip() != _want:
            _alt_bad.append("%s: %s alt reads %r but the photo record says %r"
                            % (_p.relative_to(ROOT), _slug, _alt[:46], _want[:46]))
if _alt_bad:
    for _b in _alt_bad[:12]:
        print("  " + _b)
    print("  an alt text describing a different picture is worse than none: it is what a screen")
    print("  reader announces, and the filename stays the same when the image is replaced")
    fails.append("tile alt drift")
else:
    print("  every state tile's alt text matches the alt recorded for its photograph")

print("\n=== listing data integrity ===")

# A directory whose whole job is putting a phone number in front of a stranded
# RVer does not ship without one. T caught a listing rendering "Phone on their
# site" instead. Never again: missing phone is a build failure.
listing_files = sorted((ROOT / "assets" / "js" / "listings").glob("listings-*.js"))

# The listings SOURCE (_data/listings/*.json) carries an `evidence` block per record: the
# sentences copied from the business's own site, which is the directory's provenance. The
# dash rule and the banned-word rule apply to copy WE write, and a quotation from somebody
# else is not ours to restyle. Quoted material is checked against its source instead, by
# check-quotes.py. So the two rules skip the evidence block and still read everything we
# publish, which is the shard and the pages built from it.
bad = []
for lf in listing_files:
    rows = json.loads(re.search(r"=\s*(\[.*\])\s*;", lf.read_text(encoding="utf-8"), re.S).group(1))
    for row in rows:
        name = row.get("n", "(unnamed)")
        if not (row.get("p") or "").strip():
            bad.append("%s: no phone number" % name)
        if not (row.get("n") or "").strip():
            bad.append("a listing has no name")
        if not (row.get("c") or "").strip():
            bad.append("%s: no city/area" % name)
        if not (row.get("d") or "").strip():
            bad.append("%s: no description" % name)
        if row.get("t") not in ("mobile", "center", "both"):
            bad.append("%s: type must be mobile, center or both" % name)
        # e and r are independent and a business may hold both. The rule forbidding it was
        # lifted on 2026-09-28, and this was the THIRD copy of it - the builder and the
        # candidate gate were changed first and this one kept failing builds for a legitimate
        # record (Byron's RV Repair in Texas claims a 24/7 emergency line and roadside service).
    print("  %-40s %d listings" % (str(lf.relative_to(ROOT)), len(rows)))
for b in bad:
    print("  FAIL " + b)
if bad:
    fails.append("listing integrity")
else:
    print("  every listing carries a name, area, phone, description and a valid type")

print("\n=== directory pages name their own state, and their files agree ===")
# THE DEFECT THIS EXISTS FOR (2026-09-27, found by a bridge lane's design review and
# confirmed live): one coordinate file served all three state pages, so the California
# page ranked its listings against Oregon's table, and all three pages said "anywhere
# in Oregon" because the finder was three byte-identical copies and only one had ever
# been corrected. A file per state makes that quieter, not louder: the wrong pair now
# looks plausible in both files. So the page declares its identity, and this asserts
# that the declaration, the script tags, and the data files all agree.
bad, checked = [], []
for page in sorted((ROOT / "directory").glob("*.html")):
    html = page.read_text(encoding="utf-8")
    body = re.search(r"<body([^>]*)>", html)
    st = (re.search(r'data-state="([A-Z]{2})"', body.group(1)) if body else None)
    nm = (re.search(r'data-state-name="([^"]+)"', body.group(1)) if body else None)
    if page.name == "index.html":
        if st:
            bad.append("index.html declares a state; the hub has none")
        continue
    if not st or not nm:
        bad.append("%s: <body> has no data-state / data-state-name" % page.name)
        continue
    st, nm = st.group(1), nm.group(1)
    slugs = re.findall(r'<script src="assets/js/(coords-[a-z]{2}|listings/listings-[a-z]{2})\.js',
                       html)
    if len(slugs) != 2:
        bad.append("%s: expected one coords and one listings shard, found %s"
                   % (page.name, slugs or "none"))
        continue
    for src in slugs:
        if src.rsplit("-", 1)[1] != st.lower():
            bad.append("%s declares %s but loads %s" % (page.name, st, src))
    if "assets/js/finder.js" not in html:
        bad.append("%s does not load the shared finder" % page.name)
    if re.search(r"RV_LISTINGS", html):
        bad.append("%s still carries an inline copy of the finder" % page.name)
    coords = ROOT / "assets/js" / ("coords-%s.js" % st.lower())
    if not coords.exists():
        bad.append("%s: no %s" % (page.name, coords.name))
        continue
    text = coords.read_text(encoding="utf-8")
    if '"state":"%s"' % st not in text:
        bad.append("%s: coords-%s.js does not say state %s" % (page.name, st.lower(), st))
    if "window.RV_COORDS_%s " % st not in text:
        bad.append("%s: coords-%s.js does not define RV_COORDS_%s"
                   % (page.name, st.lower(), st))
    checked.append("%s (%s, %s)" % (page.name, st, nm))
for b in bad:
    print("  FAIL " + b)
if bad:
    fails.append("directory page state pairing")
else:
    print("  %s all name, load and declare the same state" % ", ".join(checked))

print("\n=== meta description length (140-160 chars, or Google rewrites it) ===")
bad = []
for p in walked("*.html"):
    if ".git" in p.parts:
        continue
    m = re.search(r'<meta name="description" content="(.*?)">', p.read_text(encoding="utf-8"), re.S)
    if not m:
        bad.append("%s: no meta description" % p.relative_to(ROOT))
        continue
    n = len(m.group(1))
    if not (140 <= n <= 160):
        bad.append("%s: %d chars (want 140-160)" % (p.relative_to(ROOT), n))
for b in bad:
    print("  FAIL " + b)
if bad:
    fails.append("meta description length")
else:
    print("  all %d pages have a description between 140 and 160 chars"
          % len(pages))

print("\n=== a state count in a description must match the directory ===")
# A description is an ATTRIBUTE, and the data-claim machinery reads text runs, so a count
# written inside one is invisible to every other gate here. That is how directory/index.html
# shipped saying "live in six states today" with twelve live: the length check above saw the
# string and could not read it, and no other check looks at an attribute at all.
#
# This was written to also fail a description that ENUMERATES states, on the theory that a
# list of names is the same drift in a longer form. Run over the site it flagged 36
# descriptions and every one of them was correct - a state page is supposed to name its own
# state. An instrument that flags correct copy teaches the reader to ignore it, so the
# enumeration half is gone and only the count is checked.
NUMWORD = {C.number_word(n).lower() for n in range(1, 41)}
REAL = C.number_word(len(C.state_shards())).lower()
desc_re = re.compile(r'<meta (?:name="(?:description|twitter:description)"'
                     r'|property="og:description") content="(.*?)">', re.S)
count_re = re.compile(r'\b([A-Za-z]+(?:-[A-Za-z]+)?|\d+)\s+states?\b', re.I)
bad, seen = [], 0
for p in pages:
    if ".git" in p.parts:
        continue
    for m in desc_re.finditer(p.read_text(encoding="utf-8")):
        seen += 1
        for tok in count_re.findall(m.group(1)):
            if not (tok.isdigit() or tok.lower() in NUMWORD):
                continue  # "United States" is not a count
            if tok.lower() != REAL and tok != str(len(C.state_shards())):
                bad.append("%s: says %r states, the directory has %d"
                           % (p.relative_to(ROOT), tok, len(C.state_shards())))
for b in bad:
    print("  FAIL " + b)
if bad:
    fails.append("state count in a description")
else:
    print("  %d descriptions, none stating a number of states other than %s" % (seen, REAL))

print("\n=== the nav counts in site.js match the data ===")
_v = C.claim_values()
_line = "var COUNTS = {tools: %s, guides: %s, states: %s};" % (
    _v["tools-live"], _v["guides-total"], _v["states-total"])
if _line not in (ROOT / "assets" / "js" / "site.js").read_text(encoding="utf-8"):
    print("  FAIL site.js should say: " + _line + "  (run scripts/sync-counts.py)")
    fails.append("nav counts")
else:
    print("  " + _line)

print("\n=== a page with a claim form must load the script that wires it ===")
# 2026-10-01: the claim card was hand-copied into twelve state pages and its submit handler
# lived in finder.js, which only those pages load. The card was then put on the hub, where the
# form rendered, submitted, and quietly reloaded - no handler, no error, nothing in any log.
# The wiring is in site.js now, which is on every page, and this keeps the two facts together:
# the hub or any future page can carry the card, and only a page that loads site.js can.
claim_pages, bad = [], []
site_js = (ROOT / "assets" / "js" / "site.js").read_text(encoding="utf-8")
wires = "querySelector('#claim-form')" in site_js and "form.addEventListener('submit'" in site_js
for p in pages:
    if ".git" in p.parts:
        continue
    text = p.read_text(encoding="utf-8")
    if 'id="claim-form"' not in text:
        continue
    claim_pages.append(p)
    if "assets/js/site.js" not in text:
        bad.append("%s: carries the claim form but does not load site.js"
                   % p.relative_to(ROOT))
if not wires:
    bad.append("assets/js/site.js no longer wires #claim-form's submit event")
for b in bad:
    print("  FAIL " + b)
if bad:
    fails.append("claim form wiring")
else:
    print("  %d page(s) carry the card, all load the script that handles it" % len(claim_pages))

print("\n=== every in-site #anchor lands on an id that exists ===")
# Found by hand on 2026-10-01 while chasing one dead anchor and finding two: the footer sent
# 68 pages to /directory/index.html#claim and /directory/index.html#seed, and neither id
# existed on the hub. A link to a missing fragment is not a 404 - it silently lands at the top
# of the page, so no link checker, no status code and no log records it. 70 broken links, 0
# symptoms.
#
# Two traps for whoever extends this:
#   - every page carries <base href="/">, so a RELATIVE href resolves from the SITE ROOT, not
#     from the page's own directory. Resolving it against the directory reports false positives
#     on every tools/ and guides/ link (it did, on the first run).
#   - only ids present in the served HTML are counted. An id a script injects at runtime would
#     be reported here and is not a defect; if that ever happens, teach this check about it
#     rather than deleting the check.
anchors = {}
for p in pages:
    if ".git" in p.relative_to(ROOT).parts:
        continue
    anchors[str(p.relative_to(ROOT))] = set(
        re.findall(r'\sid="([^"]+)"', p.read_text(encoding="utf-8")))


def anchor_key(dest):
    """The page key a fragment target names, or None.

    The link is an address, the key is a file name (2026-10-04). /directory/ is
    directory/index.html and /guides/tires-winter is guides/tires-winter.html, so
    comparing the two textually reported every in-site anchor on the site as "no such
    page" the moment URLs went extensionless -- which is how this was found.
    """
    if dest in anchors:
        return dest
    if dest == "":
        # "/" IS THE SITE ROOT, and the site root is index.html. Found 2026-10-10: the footer's
        # back-to-top link is written as "/#top", and lstrip("/") reduces that target to "", which
        # fell through to the ".html" branch and reported the homepage as a page that does not
        # exist. A fragment link to the root is not a broken link.
        return "index.html" if "index.html" in anchors else None
    cand = (dest + "index.html") if dest.endswith("/") else (dest + ".html")
    return cand if cand in anchors else None


anchor_link = re.compile(r'href="([^"#]*)#([^"]+)"')
# An SVG sprite is not a page: `<use href="sprite.svg#ic-fire">` points a fragment at a
# non-HTML document, which is how an icon system is meant to be referenced. Reported as
# "no such page" the moment the sprite landed (2026-10-29), the same way extensionless
# URLs were before. Only page-shaped targets belong in this check.
NON_PAGE_FRAGMENT_TARGETS = (".svg", ".xml", ".json", ".txt", ".pdf")
bad = []
for rel in anchors:
    for target, frag in anchor_link.findall((ROOT / rel).read_text(encoding="utf-8")):
        if target.startswith(("http", "//", "mailto:")):
            continue
        if target.split("?")[0].lower().endswith(NON_PAGE_FRAGMENT_TARGETS):  # ?v= asset stamp
            continue
        dest = rel if target == "" else target.lstrip("/")
        key = anchor_key(dest)
        if key is None:
            bad.append("%s -> %s#%s (no such page)" % (rel, target, frag))
        elif frag not in anchors[key]:
            bad.append("%s -> %s#%s (no such id)" % (rel, target, frag))
for b in sorted(set(bad)):
    print("  FAIL " + b)
if bad:
    fails.append("anchor targets")
else:
    print("  %d page(s), every #fragment resolves" % len(anchors))

# A FRAGMENT THAT DOES NOT NAME ITS OWN PAGE IS NOT A FRAGMENT AT ALL.
# Every page carries <base href="/">, so href="#x" on a page in a subdirectory resolves
# against that base and becomes /#x: the HOME PAGE. The browser navigates instead of
# scrolling, and nothing reports it, because /#x answers 200. Found 2026-10-09 by T
# clicking "Part 4" in the new-owner guide's jump nav and arriving at the site root;
# 122 links on that page were dead this way and the check above passed every one of them,
# because it reads a bare fragment as "this page" and the id really does exist there.
# The fix is site_constants.qualify_fragments_in_html(), applied at the write; this is
# what keeps it applied. The root index.html is exempt because #x really is its own page.
bare = []
for rel in anchors:
    if not C.served_prefix(ROOT / rel):
        continue
    # An SVG textPath names the curve its letters sit on, inside the same drawing. It is not a link.
    for m in re.finditer(r'(?<!<textPath)\shref="#[^"]+', (ROOT / rel).read_text(encoding="utf-8")):
        bare.append("%s ->%s" % (rel, m.group(0)))
for b in sorted(set(bare))[:8]:
    print("  FAIL " + b + "   (bare fragment: the base href sends it to the site root)")
if bare:
    fails.append("fragments that leave their page")
else:
    print("  every in-page fragment names the page it is on")

print("\n=== manuals manifest (schema, banned hosts, storable-URL rule) ===")
r = subprocess.run([sys.executable, str(ROOT / "scripts/build-manuals.py"), "--check"],
                   capture_output=True, text=True)
if r.returncode != 0:
    for line in (r.stdout or r.stderr).rstrip().split("\n")[:12]:
        print("  " + line)
    fails.append("manuals manifest")
else:
    m = re.search(r"(\d+) component rows, (\d+) brand rows, (\d+) unique component brands",
                  r.stdout)
    if m:
        print("  %s rows valid, %s unique brands, no banned host in any row"
              % (m.group(1), m.group(3)))
    else:
        print("  manifest valid")

print("\n=== manuals pages and shards match the manifest ===")
r = subprocess.run([sys.executable, str(ROOT / "scripts/build-manuals-pages.py"),
                    "--check"], capture_output=True, text=True)
if r.returncode != 0:
    for line in (r.stdout or r.stderr).rstrip().split("\n")[:12]:
        print("  " + line)
    fails.append("manuals pages")
else:
    print("  " + (r.stdout.strip().split("\n")[0] if r.stdout.strip() else "in sync"))

print("\n=== the content gate: a verified page must still be the page that was verified ===")
# T's rule is that no page publishes without a pass by a model strictly stronger
# than the one that drafted it, and that any content change resets that. A promise
# cannot enforce that; a hash can. This runs the gate in strict mode, so a verified
# page whose visible text has changed fails the whole suite rather than filing a
# note nobody reads.
r = subprocess.run([sys.executable, str(ROOT / "scripts/verify-content.py"), "--strict"],
                   capture_output=True, text=True)
if r.returncode != 0:
    for line in (r.stdout or r.stderr).rstrip().split("\n")[-10:]:
        print("  " + line)
    fails.append("content gate")
else:
    summary = [l.strip() for l in (r.stdout or "").split("\n")
               if l.strip().endswith("unmanifested")]
    print("  " + (summary[0] if summary else "no drift"))

print("\n=== brand head tags: one theme-color and one analytics beacon, everywhere ===")
# These two are generated by scripts, so the failure mode is drift: theme-color
# was #f43f5e in sync-head-brand.py and #3d7fc2 in build-manuals-pages.py at the
# same time, and the beacon was written by one script and not the other. So this
# checks the RENDERED pages, not either script.
bad_theme, bad_beacon = [], []
for p in pages:
    html = p.read_text(encoding="utf-8")
    m = re.search(r'<meta name="theme-color" content="([^"]*)"', html)
    got = m.group(1) if m else None
    if got != C.THEME_COLOR:
        bad_theme.append("%s: %s" % (p.relative_to(ROOT), got or "missing"))
    if C.BEACON not in html:
        bad_beacon.append(str(p.relative_to(ROOT)))

print("\n=== the footer's opening tag is the same on every page ===")
# WHY THIS IS SEPARATE FROM THE SHELL CHECK. build-shell.mjs fills the content BETWEEN the
# `<!-- footer:start -->` and `<!-- footer:end -->` markers, and the footer's own opening tag sits
# OUTSIDE them. So the generator can never correct that tag, and it drifts silently: on 2026-10-12
# seven pages carried `<div id="site-footer">` while the other 126 carried
# `<div id="site-footer" role="contentinfo">`. Without the role the footer is not a landmark, and
# axe reports every element inside it as "content not contained by landmarks" -- moderate, so it
# never failed a run, and the representative a11y set did not include those seven pages.
# The tag is compared as a WHOLE, so a missing role, a changed id and a stray attribute all fail.
FOOTER_TAG = re.compile(r'<div id="site-footer"[^>]*>')
bad_footer = []
for p in pages:
    html = p.read_text(encoding="utf-8")
    m = FOOTER_TAG.search(html)
    if not m:
        bad_footer.append("%s: no site-footer tag" % p.relative_to(ROOT))
    elif m.group(0) != '<div id="site-footer" role="contentinfo">':
        bad_footer.append("%s: %s" % (p.relative_to(ROOT), m.group(0)))

print("\n=== GA4: the measurement ID and the pages agree, in both directions ===")
# GA4 rides the same two generators as the beacon, so it has the same drift risk,
# plus one more: a tag that is injected but never removed leaves a property
# collecting data after someone believes it is off. Checked both ways on purpose.
# The ID itself is not a secret (it ships in every page by design and can only
# submit events), so printing it here is fine. See site_constants.GA4_ID.
ga4_bad = []
for p in pages:
    html = p.read_text(encoding="utf-8")
    rel = str(p.relative_to(ROOT))
    found = C.GA4_BLOCK_RE.search(html)
    if C.GA4_ID:
        if not found:
            ga4_bad.append("%s: no GA4 tag (expected %s)" % (rel, C.GA4_ID))
        elif C.GA4_ID not in html:
            ga4_bad.append("%s: carries a different GA4 tag than %s" % (rel, C.GA4_ID))
        elif html.count("googletagmanager.com/gtag/js") != 1:
            ga4_bad.append("%s: %d gtag loaders, expected 1"
                           % (rel, html.count("googletagmanager.com/gtag/js")))
    elif found:
        ga4_bad.append("%s: still carries a GA4 tag while GA4_ID is empty" % rel)
if ga4_bad:
    for b in ga4_bad[:12]:
        print("  " + b)
    print("  fix: python3 scripts/sync-head-brand.py && python3 scripts/build-manuals-pages.py")
    fails.append("GA4 tag")
elif C.GA4_ID:
    print("  %s present exactly once on all %d pages" % (C.GA4_ID, len(pages)))
else:
    print("  GA4_ID is empty and no page carries a tag (the switch is off, cleanly)")

print("\n=== search bars are the pill, and nothing else ===")
# THIS CHECK USED TO POLICE THE ROAD MARK. Every .search-bar had to carry the same
# road-receding SVG, one per bar, because that mark lived in five copies (one in
# site_constants.py for the generated pages, one in site.js for the shell, and three
# inline in hand-written pages) and duplicated markup is how the Cloudflare beacon
# drifted between its two generators.
#
# The mark is gone, sitewide, as of 2026-10-10 (T: "I also kind of don't like the
# little road emblem we've put on all of the search bars on the left side. Maybe we
# should get rid of that."). The rule is retired with it rather than deleted, because
# the thing it was actually protecting is still true: the pill is one shared shape,
# and a page must not grow its own copy of any decoration inside it. So the check
# now asserts the pill holds an input and no inline SVG at all.
search_bad, search_pages = [], 0
for _p in pages:
    _html = _p.read_text(encoding="utf-8")
    _bars = re.findall(r'<div class="search-bar">(.*?)</div>', _html, re.S)
    if not _bars:
        continue
    search_pages += 1
    for _b in _bars:
        if "<input" not in _b:
            search_bad.append("%s: a .search-bar with no input in it" % _p.relative_to(ROOT))
        elif "<svg" in _b:
            search_bad.append("%s: a .search-bar carrying its own inline SVG" % _p.relative_to(ROOT))
if search_bad:
    for _b in search_bad[:12]:
        print("  " + _b)
    print("  fix: node scripts/build-shell.mjs && python3 scripts/build-manuals-pages.py")
    fails.append("search bar")
else:
    print("  %d page(s) with a search bar, every one an input and nothing else" % search_pages)

manifest = json.loads((ROOT / "site.webmanifest").read_text(encoding="utf-8"))
if manifest.get("theme_color") != C.THEME_COLOR:
    bad_theme.append("site.webmanifest: %s" % manifest.get("theme_color"))

# The generated brand assets are no longer generated: they are T's supplied exports,
# copied into place by build-brand-assets.py (2026-11-02). The old check read
# favicon.svg for the retired sunset hex, and there is no SVG favicon any more, so
# the thing to assert is the manifest and the page tags below, not a file we draw.

# The retired sunset palette is allowed in exactly one place: the :root block at
# the top of style.css, where it is a set of dead defaults that every page
# overrides by putting class="g-theme-mist" on its body. Anywhere else it is a
# leak, and tonight's sweep found the last of them in plain sight: every form
# focus ring, the hero chips' hover and on state, the directory filter
# checkboxes, and a violet focus ring in the identity block. Removing :root
# blocks before scanning is what makes this rule checkable rather than a list of
# exceptions.
css = (ROOT / "assets" / "css" / "style.css").read_text(encoding="utf-8")
css_outside_root = re.sub(r":root\{[^}]*\}", "", css, flags=re.S)
RETIRED = C.SUNSET + ("e11d48", "c2405a", "f0a3b5", "a3292b", "c7bdf5")
leaks = []
for h in RETIRED:
    for m in re.finditer("#" + h, css_outside_root, re.I):
        leaks.append("style.css:%d #%s" % (css_outside_root[:m.start()].count("\n") + 1, h))
if leaks:
    bad_theme.extend(leaks[:8])

# A page without the mist class renders the whole site in the retired sunset
# gradient, because that is what :root still holds. Cheaper to check than to
# notice.
# MATCH THE CLASS TOKEN, NOT THE WHOLE ATTRIBUTE (2026-11-27). This tested for the
# exact string class="g-theme-mist", so the moment a page's body carried a SECOND
# class (the tool pages' class="g-theme-mist tool-page" from the mobile pass) it
# reported "no g-theme-mist body class on" for 15 pages that all carry the class.
# The property is "the body tag names g-theme-mist", and a substring of one exact
# spelling is not that property - the same presence-vs-property trap as this file's
# own notes warn about. Read the body's OPENING TAG and require the token as a
# whole word inside its class list.
def _mist_on_body(html):
    m = re.search(r"<body\b[^>]*>", html, re.I)
    if not m:
        return False
    tag = m.group(0)
    cm = re.search(r'class\s*=\s*"([^"]*)"', tag, re.I)
    if not cm:
        return False
    return "g-theme-mist" in cm.group(1).split()

no_mist = [str(p.relative_to(ROOT)) for p in pages
           if not _mist_on_body(p.read_text(encoding="utf-8"))]
if no_mist:
    bad_theme.append("no g-theme-mist body class on: %s" % ", ".join(no_mist[:8]))

if bad_theme:
    for b in bad_theme[:12]:
        print("  " + b)
    print("  %d problem(s) found" % len(bad_theme))
    fails.append("brand theme-color")
else:
    print("  all %d pages and site.webmanifest carry %s" % (len(pages), C.THEME_COLOR))

if bad_beacon:
    for b in bad_beacon[:12]:
        print("  no beacon: " + b)
    fails.append("analytics beacon")
else:
    print("  analytics beacon on all %d pages" % len(pages))

if bad_footer:
    for b in bad_footer[:12]:
        print("  " + b)
    print("  %d problem(s) found" % len(bad_footer))
    fails.append("footer landmark")
else:
    print("  all %d pages carry the same footer tag, with role=contentinfo" % len(pages))

print("\n=== the nav and footer are in the HTML, not built by JavaScript ===")
# They were injected by site.js at runtime, so a visitor without JavaScript got a
# page with no navigation, and so did any crawler that does not execute scripts.
# scripts/build-shell.mjs now renders them at build time, running the real
# site.js in a small fake DOM so the two cannot drift. This runs its --check.
r = subprocess.run(["node", str(ROOT / "scripts/build-shell.mjs"), "--check"],
                   capture_output=True, text=True, cwd=str(ROOT))
if r.returncode != 0:
    for line in (r.stdout or r.stderr).rstrip().split("\n")[:10]:
        print("  " + line)
    fails.append("static shell")
else:
    print("  " + (r.stdout.strip() or "shell matches the generator"))


print("\n=== every class used in a page has a rule, or a js- prefix ===")
# A class with no rule is either a typo, a leftover, or a script hook. The js- prefix
# marks the third case, so this check needs no exception list. It has already caught
# one real bug: a utility used in markup that was never defined in the stylesheet.
css = "".join((ROOT / "assets" / "css" / n).read_text(encoding="utf-8") for n in ("style.css", "solar.css", "battery.css", "shore.css", "viz.css", "recall.css", "brandhub.css", "rvspecs.css", "rvgear.css", "converter.css", "pump.css", "boardfinder.css", "toiletvalve.css", "anoderod.css", "waterfilter.css"))
defined = set(re.findall(r"\.([a-zA-Z][\w-]*)", css))
orphans = {}
for page in pages:
    for m in re.finditer(r'class="([^"]*)"', page.read_text(encoding="utf-8")):
        for c in m.group(1).split():
            if c not in defined and not c.startswith("js-"):
                orphans.setdefault(c, str(page.relative_to(ROOT)))
if orphans:
    for c, page in sorted(orphans.items()):
        print("  .%s used in %s but has no rule (add one, delete it, or prefix it js-)" % (c, page))
    fails.append("orphan classes")
else:
    print("  every class has a rule, or is a js- hook (%d defined)" % len(defined))




print("\n=== the palette is defined in exactly one place ===")
# The point of the token layer is that a colour lives in one file location, so a
# rebrand is one edit. That is only true if nothing else re-states a palette value,
# and this file had 102 colour literals before the layer existed. Anything that
# needs a colour names a token.
css_src = (ROOT / "assets" / "css" / "style.css").read_text(encoding="utf-8")
token_start = css_src.index(":root{")
token_end = css_src.index("\n}\n", css_src.index("/* ---- LEGACY ALIASES.")) + 3
token_block, rest = css_src[:token_end], css_src[token_end:]
# THE DARK BLOCK IS THE TOKEN LAYER'S SECOND HALF, so it is not "below the layer".
# It sits after token_end because the light :root is much taller than its name
# suggests (it swallows the legacy alias cluster), and it is generated from the
# same JSON as the light block -- the 'dark' column. Scanning it here reported
# every dark token as a leaked literal, which is the opposite of the defect this
# check exists to catch. Blanked, not removed: the slice keeps its line numbering.
_dark_a = css_src.find("/* --- GENERATED BRAND TOKENS, DARK")
# <=, NOT <. The dark block begins at EXACTLY token_end: the light block's closing
# brace is the last character before it, so a strict < was false and the exemption
# never ran, leaving every dark token reported as a leaked literal.
if _dark_a != -1 and _dark_a <= token_end:
    _dark_b = css_src.find("/* --- END GENERATED BRAND TOKENS, DARK --- */", _dark_a)
    if _dark_b != -1:
        _dark_end = _dark_b + len("/* --- END GENERATED BRAND TOKENS, DARK --- */")
        rest = rest[:_dark_a - token_end] + re.sub(r"[^\n]", " ", rest[_dark_a - token_end:_dark_end - token_end]) \
               + rest[_dark_end - token_end:]
# COMMENTS ARE STRIPPED BEFORE SCANNING, because a hex in a comment cannot paint anything. Found
# 2026-10-04: a comment explaining the breadcrumb contrast fix named the two colours it replaced,
# and the check failed the build for a sentence rather than a colour. An instrument that flags
# correct behaviour is worse than none -- it teaches the reader to ignore the output.
# COMMENTS ARE STRIPPED BEFORE SCANNING (this is the line that creates
# rest_for_colour; the print exemption below consumes it).
rest_for_colour = re.sub(r"/\*.*?\*/", " ", rest, flags=re.S)
# THE PRINT SHEET IS EXEMPT TOO, and for a reason that cannot rot: it re-pins the
# light palette by name so a page printed from night mode does not carry the dark
# surface onto paper, and a token cannot do that job because print has no
# data-mode. check-brand-tokens.py exempts the same block. Brace-matched, so only
# the print block is blanked -- a `.*` with re.S would swallow the whole tail of
# the file, including anything planted there by a self-test.
def _blank_print_spans(s):
    out = s
    i = 0
    while True:
        m = re.search(r"@media\s+print\s*\{", out[i:])
        if not m:
            break
        a = i + m.start()
        j = i + m.end() - 1
        depth = 0
        while j < len(out):
            if out[j] == "{":
                depth += 1
            elif out[j] == "}":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        if j >= len(out):
            break
        out = out[:a] + re.sub(r"[^\n]", " ", out[a:j + 1]) + out[j + 1:]
        i = j + 1
    return out


rest_for_colour = _blank_print_spans(rest_for_colour)
# Line numbers must point at the FILE, not at the slice. Both loops below used to count
# newlines in `rest`, so every line they printed was short by the token block's own height --
# the check reported #fff at line 350 and line 350 was an empty rule. Found 2026-10-03.
slice_line_offset = css_src[:token_end].count("\n")
# A NON-RAW "\b" IS A BACKSPACE, NOT A WORD BOUNDARY. The last entry here was "#fff\b", which in a
# plain Python string is #fff followed by a backspace character, so that entry never matched
# anything and the check silently had one fewer value than it looked like it had. Found 2026-10-03
# by the widened check reporting a #fff the old list was supposed to cover.
# READ FROM scripts/brand-tokens.json, never restated. These were literals, so the list
# still held the previous palette after a rebrand and guarded colours the site no longer
# used while letting the current ones through. A list of values that must not appear is
# exactly the kind that goes stale silently.
def _palette_values():
    import json
    from pathlib import Path
    src = Path(__file__).resolve().parent / "brand-tokens.json"
    t = json.loads(src.read_text(encoding="utf-8"))
    vals = []
    for group in ("brand", "accent", "tint", "surface"):
        for d in t.get(group, {}).values():
            if d.get("hex"):
                vals.append(d["hex"].lower())
    return vals


PALETTE = _palette_values() + [
           "#0f172a", "#55627a", "#67748e",
           "#f43f5e", "#b42338", "#fdeeee", "#f2b8be", "#0ea5e9", "#6366f1",
           "#1e293b", "#d0d5dd", "#ffffff", "#fff"]
leaked = []
# A HEX-AWARE BOUNDARY, NOT \b AND NOT NOTHING. \b is wrong here twice over: in a non-raw string
# it is a backspace character, and even as a real word boundary it is the wrong test, because "#fff"
# and "#fff7ed" are both hex and both word characters, so the boundary falls BETWEEN them and
# "#fff" matches inside "#fff7ed". That produced two false positives in the first run of this check
# (2026-10-03). The lookahead says what is actually meant: this value must not continue as hex.
for lit in PALETTE:
    for m in re.finditer(re.escape(lit) + r'(?![0-9a-fA-F])', rest_for_colour, re.I):
        line = slice_line_offset + rest_for_colour[:m.start()].count("\n") + 1
        head = rest_for_colour[rest_for_colour.rfind("{", 0, m.start()):m.start()]
        leaked.append("style.css:%d uses %s outside the token layer, in %s"
                      % (line, lit, head.split("}")[-1].strip()[:44]))
# AND A COLOUR THAT IS NOT IN THE PALETTE IS THE SAME DEFECT. The list above catches a
# restatement of a KNOWN token; it cannot see a brand new hex literal, which is how a rogue
# colour gets in and how the layer erodes. Found 2026-10-03 by planting both: #3d7fc2 outside the
# token block failed the check, #ff00ff outside it did not. So any hex used INSIDE a rule below
# the token layer is now reported too, which is what the docstring always claimed to be testing.
rogue = []
for m in re.finditer(r"#[0-9a-fA-F]{3,8}\b", rest_for_colour):
    before = rest_for_colour[:m.start()]
    if before.rfind("{") < before.rfind("}"):
        continue
    line = slice_line_offset + before.count("\n") + 1
    head = rest_for_colour[rest_for_colour.rfind("{", 0, m.start()):m.start()]
    rogue.append("style.css:%d uses %s inside a rule outside the token layer, in %s"
                 % (line, m.group(0), head.split("}")[-1].strip()[:44]))
if leaked:
    for l in leaked[:10]:
        print("  " + l)
    fails.append("palette in one place")
if rogue:
    # NOW A HARD FAIL, because the 35 literals this reported are gone (2026-10-04). They were named
    # as tokens with the exact values they already had, so nothing moved on screen; the layer just
    # owns every colour now. The check reported rather than failed while they existed, because a
    # red main is a notice people learn to ignore -- which is the same reason it is worth making
    # it fail now that it can.
    for l in rogue[:14]:
        print("  " + l)
    fails.append("hex colour in a rule below the token layer")
if not leaked and not rogue:
    print("  %d palette values, none restated outside the token layer, and no hex used in any rule below it"
          % len(PALETTE))

print("\n=== the tinted surfaces are measurably cool, visibly ===")
# #f7f8fa is cool by three points, which reads as cream against a pure white card. A
# tint has to be measurable to be a tint, so every neutral surface token must read as
# a colour rather than as off-white. Under the teal brand (2026-11-05) that means both
# the green and the blue channel sit clearly above red; the old "ten points bluer than
# red" rule is unachievable for a teal, whose blue and green are close by definition.
css_txt = (ROOT / "assets" / "css" / "style.css").read_text(encoding="utf-8")
root_block = re.search(r":root\{(.*?)\n\}", css_txt, re.S)
token_bad = []
if not root_block:
    token_bad.append("could not find the :root block")
else:
    for name in ("--bg-2", "--bg-3", "--surface-2", "--border", "--border-2"):
        m = re.search(r"%s:\s*(#[0-9a-fA-F]{6})" % re.escape(name), root_block.group(1))
        if not m:
            token_bad.append("%s missing" % name); continue
        hexv = m.group(1)
        r, g, b = int(hexv[1:3], 16), int(hexv[3:5], 16), int(hexv[5:7], 16)
        # TEAL BRAND (2026-11-05): the old rule said "at least ten points bluer than red",
        # which is right for a blue palette and impossible for a teal one -- a teal tint has
        # its blue and green close, so b - r can never reach ten without turning blue again.
        # What the rule is FOR is that a tint reads as a colour rather than as cream, so the
        # measurable is now "both green and blue sit clearly above red". A neutral grey fails
        # it in every channel; a cream fails the blue test; a teal passes both.
        if min(g - r, b - r) < 8:
            token_bad.append("%s %s is not measurably cool (g-r %d, b-r %d; needs 8 each)"
                             % (name, hexv, g - r, b - r))
if token_bad:
    for t in token_bad:
        print("  " + t)
    fails.append("tint tokens")
else:
    print("  all five neutral tokens are measurably cool: green and blue both clear of red")


print("\n=== every asset reference carries a current content hash ===")
# GitHub Pages serves assets with max-age=600, so without this a fix is live on the
# server but invisible in the browser for ten minutes. That cost four rounds in one
# night of thinking a change had not landed.
_stamp = subprocess.run([sys.executable, str(ROOT / "scripts" / "stamp_assets.py"), "--check"],
                        capture_output=True, text=True)
if _stamp.returncode:
    print("  " + _stamp.stdout.strip())
    print("  fix: python3 scripts/stamp_assets.py")
    fails.append("asset stamps")
else:
    print("  " + _stamp.stdout.strip())

print("\n=== every inline script parses as JavaScript ===")
# A regex that edits a page can quietly mangle a string inside an inline script, which
# no other check here would see: the tag balance is fine and the page still loads, it
# just throws. That happened on contact.html while converting its inline styles.
import tempfile
bad_js, checked = [], 0
for page in pages:
    html = page.read_text(encoding="utf-8")
    for m in re.finditer(r"<script([^>]*)>(.*?)</script>", html, re.S):
        attrs, body = m.group(1), m.group(2)
        if "src=" in attrs or "ld+json" in attrs or not body.strip():
            continue
        checked += 1
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
            fh.write(body)
            tmp = fh.name
        r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
        Path(tmp).unlink()
        if r.returncode:
            bad_js.append("%s: %s" % (page.relative_to(ROOT),
                                      r.stderr.strip().split("\n")[0][:80]))
if bad_js:
    for b in bad_js:
        print("  " + b)
    fails.append("inline scripts")
else:
    print("  %d inline block(s), all parse" % checked)

print("\n=== <base href=\"/\"> is present, first in head, and not injected by script ===")
# Two failures this prevents, both real and both silent. A relative stylesheet
# URL is resolved by Chrome's preload scanner BEFORE any script runs, so while
# base.js injected the tag, every non-root page fetched its CSS and scripts from
# its own directory first: 404s on 35 pages, on every load, with the correct
# request following. And because the base came from JavaScript, disabling
# JavaScript left all 35 subpages completely unstyled. A static base tag fixes
# both, so it has to stay first and stay static.
bad_base = []
for p in pages:
    rel = p.relative_to(ROOT)
    html = p.read_text(encoding="utf-8")
    m = re.search(r"<head>(.*?)</head>", html, re.S | re.I)
    if not m:
        bad_base.append("%s: no <head>" % rel)
        continue
    inner = m.group(1).strip()
    if not inner.startswith('<base href="/"'):
        first = inner.split("\n")[0][:60]
        bad_base.append("%s: head starts with %r" % (rel, first))
    if "base.js" in html:
        bad_base.append("%s: still loads assets/js/base.js" % rel)
if bad_base:
    for b in bad_base[:10]:
        print("  " + b)
    fails.append("static base tag")
else:
    print("  all %d pages, first in head, no base.js anywhere" % len(pages))

print("\n=== no class zeroes the gutter of a .wrap it is used on ===")
# `.wrap` owns the page gutter (padding:0 24px). A class that sets padding as a
# SHORTHAND with both horizontal sides at 0 silently deletes that gutter when it
# lands on a .wrap element, and the content goes flush against the screen edge.
# Three of them did exactly that, and between them they put text against the
# edge of the viewport in 231 of 741 measured mobile renders across 39 pages:
#
#   .page-intro  padding:54px 0 20px    on 38 pages, so every page's eyebrow,
#                                        H1 and lede sat at x=0
#   .foot-bottom padding:24px 0         on 39 pages, the copyright row
#   .hero-inner  padding:92px 0 30px    the hero, which a 520px media query then
#                                        patched back to 18px while every other
#                                        section kept 24px
#
# The fix in each case was to name the sides (padding-top / padding-bottom).
# This checks the CLASS rather than the three instances, so the next vertical
# rhythm helper written as `padding:64px 0` fails here instead of on a phone.
_wrap_pages = {}
for _p in pages:
    for _m in re.finditer(r'class="([^"]*)"', _p.read_text(encoding="utf-8")):
        _cls = _m.group(1).split()
        if "wrap" in _cls:
            for _c in _cls:
                if _c != "wrap":
                    _wrap_pages.setdefault(_c, 0)
                    _wrap_pages[_c] += 1

_css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)   # a commented rule is not a rule
_gutter_bad = []
for _m in re.finditer(r"([^{}]+)\{([^{}]*)\}", _css):
    _sel, _body = _m.group(1).strip(), _m.group(2)
    _pm = re.search(r"(?<![\w-])padding\s*:\s*([^;]+)", _body)
    if not _pm:
        continue
    _v = [x for x in _pm.group(1).split() if x]
    if len(_v) == 1:
        _t = _v * 4
    elif len(_v) == 2:
        _t = [_v[0], _v[1], _v[0], _v[1]]
    elif len(_v) == 3:
        _t = [_v[0], _v[1], _v[2], _v[1]]
    elif len(_v) >= 4:
        _t = _v[:4]
    else:
        continue
    _zero = ("0", "0px", "0.0")
    if not (_t[1].strip() in _zero and _t[3].strip() in _zero):
        continue
    for _s in _sel.split(","):
        _cm = re.fullmatch(r"\.([A-Za-z0-9_-]+)", _s.strip())
        if _cm and _cm.group(1) in _wrap_pages:
            _gutter_bad.append("style.css: .%s{padding:%s} also rides on .wrap in %d page(s)"
                               % (_cm.group(1), _pm.group(1).strip(), _wrap_pages[_cm.group(1)]))
if _gutter_bad:
    for _g in sorted(set(_gutter_bad)):
        print("  " + _g)
    print("  name the sides: padding-top / padding-bottom, not `padding: N 0`")
    fails.append("gutter clobbered")
else:
    print("  no class on a .wrap zeroes its horizontal padding")

print("\n=== no tag is left unterminated, and no spare angle bracket renders as text ===")
_bracket_bad = []
for _p in pages:
    _raw = re.sub(r"<(script|style)\b.*?</\1>", "", _p.read_text(encoding="utf-8"), flags=re.S | re.I)
    for _m in re.finditer(r">[ \t\r\n]*>", _raw):
        _line = _raw.count("\n", 0, _m.start()) + 1
        _bracket_bad.append("%s line %d: two closing brackets in a row (%r)"
                            % (_p.relative_to(ROOT), _line, _raw[_m.start():_m.start() + 12].replace("\n", " ")))
    for _m in re.finditer(r"<[a-zA-Z][^<>]*<", _raw):
        _line = _raw.count("\n", 0, _m.start()) + 1
        _bracket_bad.append("%s line %d: a tag opened and never closed (%r)"
                            % (_p.relative_to(ROOT), _line, _raw[_m.start():_m.start() + 40].replace("\n", " ")))
if _bracket_bad:
    for _b in _bracket_bad:
        print("  " + _b)
    print("  a tag that never closes swallows the next one, and the spare bracket prints as text")
    fails.append("unterminated tag")
else:
    print("  every tag closes, and no spare bracket prints")

print("\n=== no British spellings in copy we publish (scripts/check-spelling.py) ===")
# Added 2026-10-11. The American-voice pass was done by reading pages by hand and did not finish:
# a scan the day it closed found 360 occurrences across 60 files, including "licence" in the
# footer of every page and "aluminium" on a brand-new tool. Nothing checked for any of it, so the
# residue was invisible until a person read the page. The check has its own scope, word list and
# allowlist; see its header. Both were negative-tested (a spelling injected into a page body and
# into site.js) before this line was added.
_spell = subprocess.run([sys.executable, str(ROOT / "scripts" / "check-spelling.py")],
                        capture_output=True, text=True)
for _line in (_spell.stdout or "").rstrip().split("\n"):
    print("  " + _line)
if _spell.returncode != 0:
    print("  fix the spelling, or add an entry to _data/spelling-allow.json naming the reason")
    fails.append("british spelling")

if "--links" in sys.argv:
    print("\n=== external listing links (live HTTP) ===")
    src = ROOT / "assets/js/listings/listings-or.js"
    urls = sorted(set(re.findall(r'"u":\s*"([^"]+)"', src.read_text(encoding="utf-8"))))
    print("  %d unique URLs" % len(urls))
    r = subprocess.run(
        ["xargs", "-P", "10", "-I", "{}", "sh", "-c",
         'code=$(curl -sL -o /dev/null -w "%{http_code}" --max-time 25 -A "' + UA + '" "{}"); '
         '[ "$code" = "200" ] || echo "{} $code"'],
        input="\n".join(urls), capture_output=True, text=True)
    bad = [l for l in r.stdout.strip().split("\n") if l.strip()]
    print("  all 200" if not bad else "\n".join("  " + b for b in bad))
    if bad:
        fails.append("external links")

print("\n" + ("ALL CHECKS PASSED" if not fails else "FAILURES: " + ", ".join(fails)))
raise SystemExit(1 if fails else 0)
