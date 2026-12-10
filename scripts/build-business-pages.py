#!/usr/bin/env python3
"""One profile page per directory listing: business/<state>/<name>.html.

The chrome is the state page's (nav, footer, head); only the identity and the BIZ:BODY block
are this file's, and build-shell.mjs / stamp_assets.py own the rest, as on the town pages.
A page is noindex and out of the sitemap until its owner has claimed the listing (`own`).
Design: _todo/BUSINESS-PROFILE-PAGES.md.

  python3 scripts/build-business-pages.py [--check]
"""
import datetime
import html
import importlib.util
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import listing_row as lr  # noqa: E402
from place_names import canonical  # noqa: E402

_spec = importlib.util.spec_from_file_location("build_listings", ROOT / "scripts" / "build-listings.py")
bl = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bl)

SITE = "https://originrv.com"
OUT = ROOT / "business"
START, END = "<!-- BIZ:BODY-START -->", "<!-- BIZ:BODY-END -->"
LD_START, LD_END = "<!-- BIZ:LD-START -->", "<!-- BIZ:LD-END -->"
NEARBY = 6
esc = lr.esc


def title_for(name, base, st):
    for t in ("%s, %s %s" % (name, base, st) if base else "", "%s, %s" % (name, st), name):
        if t and len(esc(t)) <= 60:
            return t
    short = name
    while len(esc(short)) > 60:
        short = short.rsplit(" ", 1)[0]
    return short.rstrip(" &,-")


def desc_for(name, base, st):
    """140 to 160 characters measured escaped, the site's own rule."""
    where = "%s, %s" % (base, st) if base else st
    heads = ["%s in %s: " % (name, where), "%s, %s: " % (name, st), "%s: " % name, ""]
    cores = ["phone number, services and the towns they cover.", "phone, services and coverage.",
             "RV repair listing."]
    tails = ["", " See who else covers the area.", " Call before you drive to a campsite or storage lot.",
             " Check what they work on before you call.",
             " Check what they work on and where they travel before you call them.",
             " See their phone number, what they work on, and which other RV businesses cover the same area."]
    for h in heads:
        for c in cores:
            for t in tails:
                d = h + (c if h else c[0].upper() + c[1:]) + t
                if 140 <= len(esc(d)) <= 160:
                    return d
    sys.exit("FAIL  no description fits %r" % name)


def checked_date(row):
    m = re.match(r"(\d{4}-\d{2}-\d{2})", (row.get("evidence") or {}).get("audited", ""))
    if not m:
        return ""
    d = datetime.date.fromisoformat(m.group(1))
    return "%s %d, %d" % (d.strftime("%b"), d.day, d.year)


def covers(row):
    return {canonical(a) for a in [row.get("base")] + (row.get("areas") or []) if a}


def body_for(row, data, slug, towns):
    st, base = data["state"], row.get("base")
    kind = bl.TYPE_LABEL[row["t"]]
    out = ['<div class="wrap biz-page">', "<h1>%s</h1>" % esc(row["n"]),
           '<p class="lede wide">%s &middot; %s</p>'
           % (kind, esc("Based in %s" % base if base else row["c"])),
           lr.contact_buttons(row, st)]
    chips = []
    if row.get("r"):
        chips.append('<span class="finder-flag roadside">Roadside and stuck</span>')
    elif row.get("e"):
        chips.append('<span class="finder-flag">Emergency mobile repair</span>')
    chips += ['<span class="finder-flag">%s</span>' % esc(t) for t in lr.tag_labels_for(row, cap=12)]
    if chips:
        out.append('<span class="finder-region-tags">%s</span>' % "".join(chips))
    for ph in (row.get("ph") or []):
        out.append('<figure class="biz-photo"><img src="%s" alt="%s" loading="lazy" decoding="async" '
                   'width="960" height="540"><figcaption class="sm">Photo supplied by %s</figcaption></figure>'
                   % (esc(ph), esc(row["n"]), esc(row["n"])))
    out += ["<h2>About</h2>", "<p>%s</p>" % esc(row["d"])]
    areas = row.get("areas") or []
    if areas:
        items = []
        for a in areas:
            url = towns.get((st, canonical(a)))
            items.append('<li><a href="%s">%s</a></li>' % (url, esc(a)) if url else "<li>%s</li>" % esc(a))
        out += ["<h2>Towns they cover</h2>", '<ul class="biz-areas">%s</ul>' % "".join(items)]
    when = checked_date(row)
    if when:
        out.append('<p class="sm sp-34">Checked against the business\'s own website, %s.</p>' % when)
    out.append('<p class="sm sp-14">Is this your business? <a href="/directory/%s#claim">'
               "Claim or correct this listing</a>.</p>" % slug)
    here = covers({"base": base}) if base else covers(row)
    near = [r for r in data["listings"] if r["n"] != row["n"] and here & covers(r)]
    near.sort(key=lambda r: (canonical(r.get("base") or "") not in here, r["n"].lower()))
    if near:
        out.append("<h2>Other RV service %s</h2>" % ("near %s" % esc(base) if base else "in the same area"))
        out.append('<ul class="finder-region-list">')
        for r in near[:NEARBY]:
            out.append(lr.row_html(r, st, type_label=bl.TYPE_LABEL[r["t"]],
                                   tags_html=lr.tags_html_for(r)))
        out.append("</ul>")
    out.append('<p class="sp-34"><a href="/directory/%s">All RV repair in %s</a></p>' % (slug, esc(data["name"])))
    out.append("</div>")
    return "\n".join(out)


def schema_for(row, st, url):
    ld = {"@context": "https://schema.org", "@type": "AutoRepair", "name": row["n"],
          "telephone": row["p"], "description": row["d"], "mainEntityOfPage": url,
          "address": {"@type": "PostalAddress", "addressRegion": st, "addressCountry": "US"}}
    if row.get("base"):
        ld["address"]["addressLocality"] = row["base"]
    if row.get("u"):
        ld["url"] = row["u"]
    return json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")


def base_template(slug):
    """The state page with its own content and data scripts taken out."""
    s = (ROOT / "directory" / ("%s.html" % slug)).read_text(encoding="utf-8")
    s = re.sub(r"(<main[^>]*>).*?</main>",
               lambda m: "%s\n%s\n%s\n  </main>" % (m.group(1), START, END), s, count=1, flags=re.S)
    s = re.sub(r'\s*<script type="application/ld\+json">(?:(?!</script>).)*</script>', "",
               s[:s.index("</head>")], flags=re.S) + s[s.index("</head>"):]
    s = re.sub(r"<!-- SCHEMA:PROVIDERS-START -->.*?<!-- SCHEMA:PROVIDERS-END -->",
               LD_START + "\n" + LD_END, s, count=1, flags=re.S)
    keep = [t for t in re.findall(r'<script src="assets/js/[^"]+"></script>', s)
            if re.search(r"js/(config|site)\.js", t)]
    s = re.sub(r"<!-- LISTINGS:SCRIPTS-START -->.*?<!-- LISTINGS:SCRIPTS-END -->",
               lambda m: "\n".join("  " + t for t in keep), s, count=1, flags=re.S)
    s = re.sub(r'(class="to-top" href=")[^"]*(")', r"\g<1>#top\g<2>", s, count=1)
    for mark in (START, LD_START):
        if s.count(mark) != 1:
            sys.exit("FAIL  %s: could not build the profile template (%s)" % (slug, mark))
    return s


def fill(page, row, data, slug, towns):
    st = data["state"]
    path = lr.profile_url(row, st)
    url = SITE + path
    title = esc(title_for(row["n"], row.get("base"), st))
    desc = esc(desc_for(row["n"], row.get("base"), st))

    def put(pattern, value):
        nonlocal page
        page = re.sub(pattern, lambda m: m.group(1) + value + m.group(2), page, count=1, flags=re.S)

    put(r"(<title>).*?(</title>)", title)
    put(r'(<link rel="canonical" href=")[^"]*(")', url)
    put(r'(<meta property="og:url" content=")[^"]*(")', url)
    for key in ('property="og:title"', 'name="twitter:title"'):
        put(r'(<meta %s content=")[^"]*(")' % key, title)
    for key in ('name="description"', 'property="og:description"', 'name="twitter:description"'):
        put(r'(<meta %s content=")[^"]*(")' % key, desc)
    page = re.sub(r'\n\s*<meta name="robots"[^>]*>', "", page)
    if not row.get("own"):
        page = page.replace("<title>", '<meta name="robots" content="noindex,follow">\n  <title>', 1)
    for start, end, text in (
            (LD_START, LD_END, '<script type="application/ld+json">%s</script>' % schema_for(row, st, url)),
            (START, END, body_for(row, data, slug, towns))):
        page = re.sub(re.escape(start) + r".*?" + re.escape(end),
                      lambda m: start + "\n" + text + "\n" + end, page, count=1, flags=re.S)
    return page


def main():
    check = "--check" in sys.argv[1:]
    manifest = json.loads((ROOT / "_data" / "towns.json").read_text(encoding="utf-8"))
    towns = {(t["state"], canonical(t["town"])): t["url"] for t in manifest["towns"]}
    changed, planned = [], set()
    for _, slug in sorted((st, s) for s, st in bl.PAGES.items()):
        data = bl.read_state(slug)
        template = None
        for row in data["listings"]:
            path = ROOT / (lr.profile_url(row, data["state"]).lstrip("/") + ".html")
            planned.add(path)
            old = path.read_text(encoding="utf-8") if path.exists() else ""
            if not old and template is None:
                template = base_template(slug)
            # an existing page is its own template: its nav, crumbs and stamps are others' work
            page = fill(old or template, row, data, slug, towns)
            # keep the ?v= stamp stamp_assets.py put on an owner photo
            for ph in (row.get("ph") or []):
                m = re.search(re.escape(ph) + r"\?v=[0-9a-f]+", old)
                if m:
                    page = page.replace('src="%s"' % ph, 'src="%s"' % m.group(0))
            if page != old:
                changed.append(path)
                if not check:
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text(page, encoding="utf-8")
    for orphan in sorted(set(OUT.glob("*/*.html")) - planned):
        changed.append(orphan)
        if not check:
            orphan.unlink()
    print("business pages: %d, changed: %d" % (len(planned), len(changed)))
    if check and changed:
        for p in changed[:20]:
            print("  stale: %s" % p.relative_to(ROOT))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
