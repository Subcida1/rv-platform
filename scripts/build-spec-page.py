#!/usr/bin/env python3
"""Write manuals/rv-specs.html, every maker's floorplan specs on one page, from _data/rv/specs/.

Run: python3 scripts/build-spec-page.py            rebuild the page
     python3 scripts/build-spec-page.py --check    report drift, write nothing

One page for all makers on purpose (T, 2026-12-25: no identical or near-identical pages).
The tables themselves are drawn by scripts/rv_specs.py.
"""
import importlib.util
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "manuals/rv-specs.html"
sys.path.insert(0, str(ROOT / "scripts"))
import rv_specs as S  # noqa: E402

spec = importlib.util.spec_from_file_location("manpages", ROOT / "scripts/build-manuals-pages.py")
M = importlib.util.module_from_spec(spec)
spec.loader.exec_module(M)
esc = M.esc

TITLE = "RV Specs by Model: Weight, Length, Tanks"


def page(makers):
    plans, lines = S.floorplans(makers), sum(len(m["models"]) for m in makers)
    url = M.SITE + "/manuals/rv-specs.html"
    desc = ("RV specs by model and floorplan from %d makers: length, dry weight, GVWR, hitch weight, "
            "tank sizes and sleeping space, each from the maker's own page" % len(makers))
    schemas = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": TITLE, "url": url,
                "description": desc, "dateModified": M.REVIEWED_SEED_ISO, "isPartOf": M.site_schema()}]
    used = {line["type"] for m in makers for line in m["models"]}
    chips = "".join('\n        <button type="button" class="chip" data-type="%s">%s</button>' % (t, many)
                    for t, _, many in S.TYPES if t in used)
    groups = []
    for m in makers:
        n = S.floorplans([m])
        kinds = [t[2] for t in S.TYPES if any(x["type"] == t[0] for x in m["models"])]
        kinds = kinds[:1] + [k if k.startswith("Class") else k.lower() for k in kinds[1:]]
        owner = S.owner_of(m, makers)
        about = ", ".join(kinds) + (". A %s brand" % owner if owner else "")
        groups.append('<details class="parts-sys js-maker" id="%s">\n<summary><h2>%s</h2> '
                      '<span class="sys-note">%s</span> <span class="parts-n">%d</span></summary>\n%s\n</details>'
                      % (S.slug(m["brand"]), esc(m["brand"]), esc(about), n, S.lines_html(m, owner)))
    body = """
  <div class="wrap page-intro">
    <div class="man-crumb"><a href="manuals/index.html">RV Manuals</a></div>
    <h1 class="dir-title man-title">RV specs by model</h1>
    <p class="man-lede">Length, weight, tank sizes and sleeping space for {plans} floorplans from
    {makers} RV makers. The figures come from the makers' own pages, and every floorplan links to its page.</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on Jan 1, 2026.</p>
  </div>

  <div class="sec pad-10-60">
    <div class="wrap">
      <div class="man-search">
        <input id="man-q" type="search" autocomplete="off" aria-label="Search makers, models and floorplans"
               placeholder="Type a model or floorplan">
      </div>
      <div class="man-facets rs-types" role="group" aria-label="RV type">
        <button type="button" class="chip on" data-type="">All types</button>{chips}
      </div>
      <div id="man-status" class="man-status" aria-live="polite">{lines} model lines. Search, or open a maker to see its floorplans.</div>
      <div class="parts-list" id="rs-list">
{groups}
      </div>

      <h2 class="man-h2">What the columns mean</h2>
      {key}
      <h2 class="man-h2">Buying or towing one of these</h2>
      <p class="man-status">These are the makers' figures for recent models, and makers change them during the year. Before you buy or tow, read the weight labels on that exact RV. Then use the <a class="link" href="/tools/weight-calculator">weight calculator</a> to see what you can load, and the <a class="link" href="/guides/rv-towing-capacity">towing capacity guide</a> to see what your truck can pull.</p>
      <h2 class="man-h2">Where to go next</h2>
      <p class="man-status">Already own it? <a class="link" href="/my-rv">Save it in My RV</a> with its recalls and upkeep, find <a class="link" href="/manuals/brands">owner's manuals by brand</a> or <a class="link" href="/tools/rv-recall-lookup">look up a recall</a>. Missing a maker or found a wrong figure? <a class="link" href="/contact">Tell us</a>.</p>
    </div>
  </div>
""".format(plans=plans, makers=len(makers), lines=lines, chips=chips, groups="\n".join(groups),
           key=S.reading_notes(makers))
    head = M.head(TITLE, desc, url, schemas).replace(
        'href="assets/css/style.css">', 'href="assets/css/style.css">\n  <link rel="stylesheet" href="assets/css/rvspecs.css">')
    text = M.pill_search(M.stamp_html(head + body + M.foot("assets/js/manuals/rv-specs.js")))
    text = M.C.qualify_fragments_in_html(M.C.pretty_urls_in_html(text), PAGE)
    for ch in ("\u2014", "\u2013", "\u00b7"):
        if ch in text:
            raise SystemExit("FAIL  %s contains a banned mark %r" % (PAGE.name, ch))
    return text


def skeleton(text):
    """The nav, footer and review date have other owners (build-shell, sync-dates)."""
    text = re.sub(r"(<!-- (?:nav|footer):start -->).*?(<!-- (?:nav|footer):end -->)",
                  r"\1\2", text, flags=re.S)
    text = re.sub(r"Last reviewed on [A-Z][a-z]+ \d{1,2}, \d{4}", "Last reviewed on <synced>", text)
    return re.sub(r'"dateModified":\s*"[0-9-]+"', '"dateModified": "<synced>"', text)


def main():
    text = page(S.load())
    old = PAGE.read_text(encoding="utf-8") if PAGE.exists() else ""
    if "--check" in sys.argv:
        same = skeleton(old) == skeleton(text)
        print("spec page: %s" % ("in sync" if same else "differs from _data/rv/specs, run scripts/build-all.sh"))
        raise SystemExit(0 if same else 1)
    for date in (r"Last reviewed on [A-Z][a-z]+ \d{1,2}, \d{4}", r'"dateModified":\s*"[0-9-]+"'):
        had = re.search(date, old)
        if had:
            text = re.sub(date, had.group(0), text)
    PAGE.write_text(text, encoding="utf-8")
    print("wrote %s (%d KB)" % (PAGE.relative_to(ROOT), len(text) // 1024))


if __name__ == "__main__":
    main()
