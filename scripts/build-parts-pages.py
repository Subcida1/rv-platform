#!/usr/bin/env python3
"""Generate the parts hub from the parts index.

WHY A GENERATOR. _data/parts.json holds 210 parts in 9 systems, each with what it does, the other
names a reader might use, which RV types have it, the guide that covers it and the makers we hold
documentation for. None of it was public. This turns it into one page a reader can scan and a
crawler can read, and because the page is generated, the counts on it cannot drift from the index
the way a hand-typed number does.

WHAT IS DELIBERATELY NOT ON THE PAGE. `fails` and `demand` stay in the index. The failure modes are
written in our own words, not the maker's, and the site's rule is that a claim cites the maker or is
cut; they publish when a part has a sourced page. Demand is internal.

THE PAGE WORKS WITHOUT JAVASCRIPT. Every part is rendered as real HTML in its system section, so a
crawler and a reader with no script both get the whole list. assets/js/parts.js only filters what is
already there.

Run: python3 scripts/build-parts-pages.py
     python3 scripts/build-parts-pages.py --check    report, write nothing
"""
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import site_constants as C  # noqa: E402
from stamp_assets import stamp_html  # noqa: E402  (path set above)

# THE PAGE IS STAMPED BY THIS SCRIPT, not left for stamp_assets.py to fix afterwards.
# scripts/stamp_assets.py adds ?v=<hash> to every asset reference, and build-shell.mjs fills the nav
# and footer between their markers. Both run after this generator in the build chain, so a --check
# that compared the raw render against the page on disk would report drift on every run and be
# useless. The manuals generator stamps its own output for exactly this reason and this follows it;
# the nav and footer regions are blanked before comparison, because those belong to build-shell.

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / "_data" / "parts.json"
OUT = ROOT / "parts" / "index.html"
SITE = "https://originrv.com"

# How an RV type reads in prose. The index stores short slugs.
TYPE_LABEL = {
    "trailer": "Travel trailer",
    "fifth-wheel": "Fifth wheel",
    "pop-up": "Pop-up",
    "motorhome": "Motorhome",
    "class-a": "Class A",
    "class-b": "Class B",
    "class-c": "Class C",
    "toy-hauler": "Toy hauler",
    "truck-camper": "Truck camper",
    "van": "Camper van",
    "skoolie": "Bus conversion",
}

# Running gear is on every RV except a truck camper, which rides on the truck's own.
ALL_BUT_TRUCK_CAMPER = {"class-a", "class-b", "class-c", "travel-trailer", "fifth-wheel", "pop-up"}

# AN OPTIONAL-FEATURE GATE READS AS PROSE, so the slug needs a phrase rather than a capitalised slug.
# "Only if your RV has power cord reel" is not English. These are gates, not classes: a part with
# `requires: ["garage"]` is not "a garage class RV", it is a part you only have if your RV has one.
REQ_LABEL = {
    "slide-out": "a slide-out",
    "generator": "a generator",
    "leveling-jacks": "leveling jacks",
    "roof-ac": "roof air conditioning",
    "awning": "an awning",
    "garage": "a rear garage or ramp",
    "lp-system": "an LP (propane) system",
    "solar": "solar panels",
    "washer-dryer": "a washer or dryer",
    "ice-maker": "an ice maker",
    "power-cord-reel": "a power cord reel",
}


_GUIDE_LABELS = {}


def guide_label(slug):
    """The second guide's link label, read from the guide's own h1 so it cannot drift.

    First segment before a colon, minus a leading "RV "; a page whose h1 is a sentence (no
    colon) keeps the sentence. A card may override with guide2_label / guide3_label when the
    derived reading is clumsy."""
    if slug in _GUIDE_LABELS:
        return _GUIDE_LABELS[slug]
    page = ROOT / "guides" / (slug + ".html")
    label = slug
    if page.exists():
        m = re.search(r"<h1[^>]*>(.*?)</h1>", page.read_text(encoding="utf-8"), re.S)
        if m:
            label = re.sub(r"<[^>]+>", "", m.group(1)).strip().split(":")[0].strip()
            if label.startswith("RV "):
                label = label[3:]
            label = label[:1].upper() + label[1:]
    _GUIDE_LABELS[slug] = label
    return label


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;"))


def sentence(fragment):
    """A `does` value is a lowercase fragment. Make it read as its own sentence."""
    t = str(fragment).strip().rstrip(".")
    if not t:
        return ""
    return t[:1].upper() + t[1:] + "."


def type_label(slug):
    return TYPE_LABEL.get(slug, str(slug).replace("-", " ").capitalize())


def anchor(pid):
    """The card's permalink slug. EVERY CARD CARRIES ONE so a specific part can be linked:
    /parts/#part-hitch-coupler. The `part-` prefix is not decoration: html-validate's
    valid-id rule requires an id to begin with a letter, and two part ids begin with a
    digit (12-volt-outlets-and-usb, 120-volt-outlets-and-gfci) -- prefixing all of them
    keeps the scheme one rule instead of a rule with exceptions. Part ids are kebab-case
    except four that kept the commas from their names (cabinets,-drawers-and-latches), so
    the slug is normalised to [a-z0-9-] rather than trusting the id. The id itself is a
    key that demand runs merge against and does not change; only the anchor is normalised.
    build() asserts the set is unique and clear of the system keys, because a duplicate
    id on one page silently sends a link to the wrong card.
    """
    return card_anchor(pid)


def card_anchor(pid):
    """The DOM id a card carries, and the fragment its ItemList entry points at.

    ONE function, because they were two: the card slugified the id and the ItemList
    used it raw, so the four parts whose ids contain a comma pointed at fragments
    that do not exist (2026-10-16, parts 17th rotation)."""
    return "part-" + re.sub(r"[^a-z0-9]+", "-", str(pid).lower()).strip("-")


def head(title, desc, canonical, schemas):
    ld = "\n".join('  <script type="application/ld+json">%s</script>'
                   % json.dumps(s, ensure_ascii=False) for s in schemas)
    return """<!DOCTYPE html>
<html lang="en">
<head>
  <base href="/"> <!-- must stay first: every other URL on the page resolves against it -->
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="canonical" href="{canonical}">
  <title>{title} | OriginRV</title>
  <meta name="description" content="{desc}">
  <link rel="stylesheet" href="assets/css/style.css">
  <link rel="icon" type="image/png" sizes="32x32" href="assets/img/brand/favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="assets/img/brand/favicon-16.png">
  <link rel="apple-touch-icon" sizes="180x180" href="assets/img/brand/apple-touch-icon.png">
  <link rel="manifest" href="site.webmanifest">
  <meta name="theme-color" content="{theme_light}" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="{theme_dark}" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{title} | OriginRV">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:site_name" content="OriginRV">
  <meta property="og:image" content="{site}/assets/img/brand/og-default.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="OriginRV">
  <meta name="twitter:image" content="{site}/assets/img/brand/og-default.png">
  <meta name="twitter:image:alt" content="OriginRV">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{title} | OriginRV">
  <meta name="twitter:description" content="{desc}">
{ld}
{prepaint}
{ga4}</head>
<body class="g-theme-mist">
  <div id="site-nav"><!-- nav:start --><!-- nav:end --></div>
 <main id="main">
""".format(canonical=canonical, title=esc(title), desc=esc(desc), site=SITE, ld=ld,
           theme_light=C.THEME_COLOR, theme_dark=C.THEME_COLOR_DARK,
           prepaint=C.PREPAINT, ga4=C.ga4_block("  "))


def foot(script):
    return """  </main>

 <div id="site-footer" role="contentinfo"><!-- footer:start --><!-- footer:end --></div>
  <script src="assets/js/config.js"></script>
  <script src="assets/js/site.js"></script>
%s%s</body>
</html>
""" % (script and '  <script src="%s"></script>\n' % script or "", C.BEACON)


def page_title(href):
    """The h1 of the guide or tool a card links to, so the label cannot drift from the page."""
    path = ROOT / href.strip("/")
    if path.suffix != ".html":
        path = path.with_name(path.name + ".html")
    if path.exists():
        m = re.search(r"<h1[^>]*>(.*?)</h1>", path.read_text(encoding="utf-8"), re.S)
        if m:
            return " ".join(html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).split())
    return href.rstrip("/").split("/")[-1].replace(".html", "").replace("-", " ").capitalize()


def fit_note(scope, fit):
    """Which RVs, ONLY when the answer is narrower than every RV. scope=unreviewed claims nothing."""
    if scope in ("motorhome", "towable"):
        return "%s only" % ("Motorhome" if scope == "motorhome" else "Towable")
    if scope == "specific" and set(fit) == ALL_BUT_TRUCK_CAMPER:
        return "Not on truck campers"
    if scope == "specific" and fit:
        return "%s only" % ", ".join(type_label(t) for t in fit)
    return ""


def part_html(p):
    """One part: a closed <details> whose summary is the name, one line and its tags.

    Nested lists replaced the table on 2026-12-09 (Ty: collapsing lists, no pictures, more detail on
    the card). The `id` is the permalink and the data-* attributes are what parts.js filters on.
    `fails` and `demand` are never read here.
    """
    scope = p.get("scope") or "unreviewed"
    fit = p.get("fit") or []
    does = sentence(p.get("does"))
    aka = [a.strip() for a in (p.get("aka") or "").split("|")
           if a.strip() and a.strip().lower() != p["n"].lower()]
    requires = ", ".join(str(REQ_LABEL.get(q, q.replace("-", " "))) for q in (p.get("requires") or []))
    note = fit_note(scope, fit)
    guides = []
    for key in ("guide", "guide2", "guide3"):
        if p.get(key):
            slug = p[key] if p[key].endswith(".html") else p[key] + ".html"
            guides.append("/guides/%s" % slug)
    tool = "/tools/%s" % p["tool"] if p.get("tool") else ""
    makers = [(m["brand"], m["url"]) for m in (p.get("makers") or []) if m.get("brand") and m.get("url")]

    tags = []
    if note:
        tags.append('<i class="tg tg-key">%s</i>' % esc(note))
    if requires:
        tags.append('<i class="tg tg-key">Needs %s</i>' % esc(requires))
    if guides:
        tags.append('<i class="tg tg-fix">Repair guide</i>')
    if tool:
        tags.append('<i class="tg">Tool</i>')
    if makers:
        tags.append('<i class="tg">%d maker manual%s</i>' % (len(makers), "s" if len(makers) > 1 else ""))

    search = " ".join([p["n"]] + (p.get("aka") or "").split("|")
                      + [p.get("does") or ""] + [type_label(t) for t in fit]).lower()
    out = ['    <details class="part" id="%s" data-system="%s" data-scope="%s" data-fit="%s" data-search="%s">'
           % (esc(anchor(p["id"])), esc(p.get("_system", "")), esc(scope), esc(" ".join(fit)), esc(search)),
           '      <summary><b class="part-n">%s</b> <span class="part-line">%s</span>%s</summary>'
           % (esc(p["n"]), esc(does),
              ' <span class="part-tags">%s</span>' % " ".join(tags) if tags else ""),
           '      <div class="part-body">']

    facts = []
    fits = note[:-len(" only")] if note.endswith(" only") else (note or ("All RVs" if scope == "all" else ""))
    if fits:
        facts.append("<dt>Fits</dt><dd>%s</dd>" % esc(fits))
    if requires:
        facts.append("<dt>Only if you have</dt><dd>%s</dd>" % esc(requires))
    if aka:
        facts.append('<dt>Also called</dt><dd class="part-akas">%s</dd>'
                     % " ".join("<span>%s</span>" % esc(a) for a in aka))
    if facts:
        out.append("        <dl>%s</dl>" % "".join(facts))

    reads = [("Repair guide", g) for g in guides] + ([("Tool", tool)] if tool else [])
    if reads:
        out.append('        <p class="part-h">Fix or check it</p>')
        out.append('        <ul class="part-go">%s</ul>' % "".join(
            '<li><a href="%s"><small>%s</small> %s</a></li>' % (esc(h), kind, esc(page_title(h)))
            for kind, h in reads))
    if makers:
        # The visible label is the brand; aria-label says what the link opens.
        out.append('        <p class="part-h">Maker manuals</p>')
        out.append('        <p class="part-mans">%s</p>' % " ".join(
            '<a class="doc-link" href="%s" target="_blank" rel="noopener" aria-label="%s manuals">%s</a>'
            % (esc(url), esc(brand), esc(brand)) for brand, url in makers))
    if not reads and not makers:
        out.append('        <p class="none">No guide yet</p>')
    out.append('        <p class="part-find"><a class="btn btn-primary" href="/directory/">Find a repair tech</a></p>')
    out.append("      </div>")
    out.append("    </details>")
    return "\n".join(out)


def build():
    data = json.loads(PARTS.read_text(encoding="utf-8"))
    systems = data["systems"]
    total = sum(len(s["parts"]) for s in systems)
    n_systems = len(systems)
    covered = sum(1 for s in systems for p in s["parts"] if p.get("guide"))
    # PARTS THAT LINK SOMEWHERE, which is NOT covered + makers. Fifteen parts have both, so adding
    # the two counts double-counts them, and the first version of the lede said "the rest link to the
    # maker's own documentation" when only 21 of the 95 guide-less parts carry a maker link: 74 parts
    # have no link at all. An independent review caught it. It was a claim the data did not support,
    # which is the one thing this site is not allowed to publish.
    # TOOLS COUNT TOO (Neo parts 14th rotation, third flag, 2026-10-15). The definition excluded the
    # one card that links a tool and nothing else -- Inline water filter -- so the sentence counted it
    # among the parts that are "here so you can put a name to the thing that broke" while the card
    # links the finder that names its cartridge. A tool link is a link. The copy names all three now.
    linked = sum(1 for s in systems for p in s["parts"]
                 if p.get("guide") or p.get("makers") or p.get("tool"))

    # THE CARD ANCHORS HAVE TO BE UNIQUE, and none may collide with a system key: the jump
    # bar links #<system key>, and a duplicate id would send that link to a part card instead.
    # Duplicate ids are invalid HTML that no gate here checks for, so the builder refuses.
    anchors = [anchor(p["id"]) for s in systems for p in s["parts"]]
    assert len(anchors) == len(set(anchors)), "duplicate part anchor"
    assert not (set(anchors) & {s["key"] for s in systems}), "part anchor collides with a system key"

    # THE TITLE CARRIES THE QUERY; THE H1 NAMES THE SECTION. That is the split every other hub
    # already uses -- tools is "Free RV Tools: ..." over "Free RV tools", manuals is "RV Owner's
    # Manuals and Service Manuals" over "RV manuals" -- and it is what the accepted-deviation notes
    # in _data/targets.json call "the ordinary split rather than a drift". This page declared the
    # target "rv parts list" and its title carried neither word. check-keywords.py passed it only
    # because the stemmer treats "part" and "parts" as one word, which is right for the head-term
    # rule and wrong for the phrase a searcher actually types.
    title = "RV Parts List: Every Part of an RV"
    schema_name = "RV Parts List"
    desc = ("All %d parts an RV is made of, across %d systems, with what each one does, the names "
            "people use for it, and the guide that shows how to fix it." % (total, n_systems))
    # meta description must land in 140-160 characters; adjust and re-check rather than guess
    assert 140 <= len(desc) <= 160, "meta description is %d chars" % len(desc)

    # AN ITEMLIST FOR THE CARD GRID, in the shape the other hubs already use (CollectionPage
    # .mainEntity, as /directory/ and /manuals/ do). /guides/ carries one too but as a top-level
    # ItemList, which verify.py asserts by that exact shape, so it is left alone deliberately.
    # EVERY ITEM POINTS AT ITS OWN CARD. Until 2026-10-16 each item pointed at the system
    # section it lives in, so all 210 items shared nine URLs and the list said nothing a
    # consumer could act on. The cards have carried `id="part-<slug>"` anchors since the
    # per-part permalinks landed, so the item can name the part itself.
    part_items = []
    for s in systems:
        for p in s["parts"]:
            part_items.append({"@type": "ListItem", "position": len(part_items) + 1,
                               "name": p["n"], "url": "%s/parts/#%s" % (SITE, card_anchor(p["id"]))})

    schemas = [
        # ONE WEBSITE ENTITY, NAMED BY @id. This page declared WebSite twice -- once standalone and
        # once inside isPartOf -- and the homepage declares it a third time, all with no @id, so a
        # consumer had no way to tell they were the same site rather than three. The @id is the
        # standard fix and it is what makes the reference below a reference rather than a repeat.
        {"@context": "https://schema.org", "@type": "WebSite",
         "@id": SITE + "/#website", "name": "OriginRV", "url": SITE + "/"},
        {"@context": "https://schema.org", "@type": "CollectionPage",
         "name": schema_name, "url": SITE + "/parts/index.html",
         "description": desc,
         "isPartOf": {"@id": SITE + "/#website"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(part_items),
                        "itemListElement": part_items}},
    ]

    out = [head(title, desc, SITE + "/parts/index.html", schemas)]
    rv_chips = "".join(
        '<button type="button" data-rv="%s" aria-pressed="%s">%s</button>'
        % (v, "false" if v else "true", type_label(v) if v else "Any RV")
        for v in ("", "class-a", "class-b", "class-c", "travel-trailer", "fifth-wheel", "pop-up",
                  "truck-camper"))
    out.append('''<div class="wrap page-intro w-820 parts-intro">
<h1>Every part of an RV</h1>
<p class="lede">An RV is <span data-claim="parts-total">%d</span> parts across <span data-claim="parts-systems">%d</span> systems. Each part: what it does, the names people use for it, which RVs have one, and where to go next. <span data-claim="parts-linked">%d</span> of them link to a repair guide, a tool, or the maker's documentation, <span data-claim="parts-covered">%d</span> of those to a guide on this site, and the remaining <span data-claim="parts-unlinked">%d</span> are here so you can put a name to the thing that broke.</p>
</div>

<div class="sec">
<div class="wrap w-820">
''' % (total, n_systems, linked, covered, total - linked))

    # The filter. Everything below is already on the page; this only narrows it.
    out.append('''  <div class="parts-controls">
    <div class="search-bar">
      <input type="search" id="parts-q" autocomplete="off" aria-label="Search the parts list" placeholder="Search a part">
    </div>
    <div class="parts-rv" id="parts-rv" role="group" aria-label="Show parts for a type of RV">%s</div>
    <p class="parts-empty" id="parts-empty" role="status" hidden>No part by that name. <a class="link" href="/guides/">Browse the repair guides</a></p>
  </div>
''' % rv_chips)

    # Nine closed lists. Real HTML, so it opens and reads without script.
    out.append('  <div class="parts-list">\n')
    for s in systems:
        note = '<span class="sys-note">%s</span>' % esc(s["note"]) if s.get("note") else ""
        out.append('  <details class="parts-sys" id="%s">\n' % esc(s["key"]))
        out.append('    <summary><span class="sys-name"><h2>%s</h2>%s</span> '
                   '<span class="sys-n"><span data-claim="parts-%s">%d</span></span></summary>\n'
                   % (esc(s["label"]), note, esc(s["key"]), len(s["parts"])))
        for p in s["parts"]:
            out.append(part_html(dict(p, _system=s["key"])) + "\n")
        out.append("  </details>\n")
    out.append("  </div>\n</div>\n</div>\n")
    # THE CROSS-LINK STRIP. Ty, 2026-10-14: "Hub cross-link silos (tools/directory/manuals hubs
    # have zero links to each other) -- Okay, lets provide that, Interlink all of these areas.
    # The interlinking of the website is going to be one of the keypoints, as it allows anyone to
    # trouble shoot and problem solve on the go, or explore and learn easily."
    # It reuses .card + h2.sm + p.sm, which the guides hub already uses for its closing block, so
    # it adds no CSS and does not move the spacing ratchet. Every hub carries the same block with
    # its own four sentences, naming the other four areas and what each one is for.
    # WRAPPED IN A SECTION, because a bare card here is a direct child of <main> and has no
    # content column: it renders flush against the left edge of the viewport at full width.
    # Ty found it on 2026-10-15 -- "its aligned left, al the way on the edge of the page, it
    # looks wAY out of place like a CSS error" -- on three hubs at once. The manuals generator
    # has always wrapped its copy; this one and the two hand-written hubs had not.
    out.append('  <div class="sec pb-60">\n'
               '    <div class="wrap">\n'
               '      <div class="page-foot">\n'
               '        <h2 class="sm">Where to go next</h2>\n'
               ' <p class="sm">The <a href="/guides/">guides</a> work through the faults that lead to '
               'a part being replaced, in order from the symptom. The <a href="/manuals/">manuals</a> '
               'are the maker\'s own documents, collected by system. The <a href="/tools/">tools</a> '
               'do the arithmetic: weight, load, tire age, battery runtime. The '
               '<a href="/directory/">directory</a> finds a mobile technician or a shop by state. '
               'And <a href="/about">about OriginRV</a> says who writes this, with '
               '<a href="/contact">the contact page</a> for a correction or a missing topic.</p>\n'
               '      </div>\n'
               '    </div>\n'
               '  </div>\n')
    out.append(foot("assets/js/parts.js"))
    return "".join(out)


def skeleton(text):
    """The page with the nav and footer regions blanked.

    They have a different owner: this script writes everything up to the markers, and
    scripts/build-shell.mjs writes between them. Comparing without blanking them reports every page as
    drifted the moment the shell is injected, which is the same note the manuals generator carries.
    """
    return re.sub(r"(<!-- (?:nav|footer):start -->).*?(<!-- (?:nav|footer):end -->)",
                  r"\1\2", text, flags=re.S)


def main():
    check = "--check" in sys.argv
    # THE ONE PLACE the URL transform runs, and it has to be here rather than at the write:
    # --check compares this string against the file on disk, so prettifying only on the write
    # path made the comparison fail forever against a page that was in fact correct. Applying
    # it before the branch means check and write see the same bytes. Same arrangement as
    # build-manuals-pages.py. Cost of getting it wrong: a red build that reports the parts hub
    # as stale no matter how many times it is regenerated.
    page = C.qualify_fragments_in_html(C.pretty_urls_in_html(stamp_html(build())), OUT)
    # Rule #11 covers everything we ship, generated pages included. verify.py enforces it site-wide,
    # so this is defence in depth: it fails here, next to the string that caused it.
    for ch, name in (("\u2014", "em dash"), ("\u2013", "en dash"), ("\u00b7", "middot")):
        if ch in page:
            print("FAIL  the generated page contains an %s" % name)
            return 1
    if check:
        if not OUT.exists():
            print("  parts: %s does not exist; run the generator" % OUT.relative_to(ROOT))
            return 1
        if skeleton(OUT.read_text(encoding="utf-8")) != skeleton(page):
            print("  parts: parts/index.html is not what the generator produces")
            return 1
        print("  parts: index matches the generator")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(page, encoding="utf-8")
    print("  parts: wrote %s (%d bytes)" % (OUT.relative_to(ROOT), len(page)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
