#!/usr/bin/env python3
"""Generate the manuals pages from the manifest.

Every document title, model number, year range and document type is rendered
into the HTML at build time rather than assembled in the browser, so a crawler
reads the same thing a visitor does. The shards in assets/js/manuals/ are for
searching the corpus, not for drawing these pages.

Ten pages come out of this one script: the hub, one per system, and the brand page. Regenerating
after a manifest change keeps the counts, the rows and the structured data in
step, the way sync-counts.py keeps the directory's numbers honest.

Run: python3 scripts/build-manuals-pages.py
     python3 scripts/build-manuals-pages.py --check    report, write nothing
"""
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import manuals_rules as R  # noqa: E402
import site_constants as C  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "_data/manuals.json"
OUTDIR = ROOT / "manuals"
SITE = "https://originrv.com"

# What actually lives in each system, in the order a person would list it. These
# are the page's own words and they say what the category contains, nothing more.
BLURB = {
    "power-and-electrical": "Converters, inverters, batteries, solar controllers, "
                            "distribution panels, monitors and generators",
    "water-and-plumbing": "Water heaters, fresh-water pumps, plumbing fittings and "
                          "hydronic heating",
    "heating-and-cooling": "Furnaces, roof air conditioners, heat pumps, vent fans and portable heaters",
    "kitchen-and-appliances": "Refrigerators, ranges, cooktops, grills and laundry",
    "exterior-and-body": "Awnings, slide-outs and roof racks",
    "towing-and-running-gear": "Hitches, weight distribution, brake controllers, axles, "
                               "brakes, tires and leveling",
    "sanitation-and-tanks": "Toilets, waste valves, sewer fittings and holding tank gear",
    "chassis-and-drivetrain": "Chassis body builder guides, engines and transmissions",
}

# A short H1, and one niche keyword per page carried in the title tag.
ACRONYMS = {"RV", "RVS", "AC", "DC", "GFCI", "NHTSA", "SAE", "DOT", "PDF"}

# ONE GLYPH PER SYSTEM, in the vocabulary the guides and the parts pages already use, so the
# same system is recognised by the same mark wherever it appears. T, 2026-10-06: "manuals we
# should display what each system has a bit better visually represented." The tile carried a
# name, a blurb and a count; a reader scanning eight of them had nothing to aim at but text.
# The system -> sprite symbol map. These were emoji; they are the authored set now,
# chosen so the art says the system: a battery for power, a fridge for the kitchen
# group, an awning for the exterior. One family, one stroke weight, currentColor.
SYSTEM_ICON = {
    "power-and-electrical": "battery",
    "water-and-plumbing": "droplet",
    "heating-and-cooling": "fan",
    "kitchen-and-appliances": "fridge",
    # Exterior and body is the RV seen from the side (shell-body), not an awning
    # (T, 2026-11-04: the awning glyph on this card and the body glyph on the
    # front page were two different icons for one system). One system, one
    # silhouette, and it is the one already on the homepage.
    "exterior-and-body": "shell-body",
    # Towing and running gear is the HITCH, the same glyph the homepage's weight
    # calculator carries (T, 2026-11-04). It was chassis here, chosen in
    # 2026-10-31 on the reasoning that running gear is the axle and drivetrain,
    # which left two cards in one grid drawing a frame. Chassis keeps its own
    # glyph for the chassis-and-drivetrain system below.
    "towing-and-running-gear": "hitch",
    # A balance scale rather than the old scale-weight glyph, which read as a
    # birthday cake (T, 2026-10-31). The dead arc that used to sit in
    # scale-balance (a zero-length path that drew nothing) is gone.
    "sanitation-and-tanks": "toilet",
    "chassis-and-drivetrain": "gears",
}
SPRITE = "assets/img/icons/sprite.svg"
def icon(name, cls="ic"):
    return '<svg class="%s" aria-hidden="true"><use href="%s#ic-%s"/></svg>' % (cls, SPRITE, name)


# How many maker names a tile shows before it says "and N more". Three fits two lines at this
# width and is enough to answer "does this system have the thing in my coach".


def sentence(t):
    """Sentence case, the convention T settled on 2026-09-23 (mirror the big sites; Google's own
    developer style guide says sentence case for titles and headings). Acronyms survive, because
    lowercasing RV to rv would be worse than the shout it replaced."""
    out = []
    for i, w in enumerate(t.split()):
        core = "".join(c for c in w if c.isalpha())
        if core.upper() in ACRONYMS:
            out.append(w)
        elif i == 0:
            out.append(w[:1].upper() + w[1:].lower())
        else:
            out.append(w.lower())
    return " ".join(out)


SHORT = {
    "power-and-electrical": "ELECTRICAL",
    "water-and-plumbing": "WATER AND PLUMBING",
    "heating-and-cooling": "HEATING AND COOLING",
    "kitchen-and-appliances": "KITCHEN AND APPLIANCES",
    "exterior-and-body": "AWNING AND EXTERIOR",
    "towing-and-running-gear": "TOWING AND RUNNING GEAR",
    "sanitation-and-tanks": "TOILET AND TANK",
    "chassis-and-drivetrain": "CHASSIS AND ENGINE",
}

TITLE = {
    "power-and-electrical": ("RV Electrical Manuals: Converters and Inverters",
                             "RV electrical manuals from the makers: converters, inverters, "
                             "batteries, solar controllers, distribution panels and "
                             "generators"),
    "water-and-plumbing": ("RV Water Heater and Plumbing Manuals",
                           "RV water heater and plumbing manuals from the makers: Suburban, "
                           "Atwood, Truma, Girard, SHURflo and Aqua-Hot"),
    "heating-and-cooling": ("RV Furnace and Air Conditioner Manuals",
                            "RV furnace and air conditioner manuals from the makers: "
                            "Suburban, Atwood, Truma, Coleman-Mach, Dometic and Furrion"),
    "kitchen-and-appliances": ("RV Refrigerator and Appliance Manuals",
                               "RV refrigerator and appliance manuals from the makers: "
                               "Dometic, Norcold, Suburban, Greystone, RecPro, Splendide "
                               "and Lippert"),
    "exterior-and-body": ("RV Awning and Slide-Out Manuals",
                          "RV awning and slide-out manuals from the makers: Lippert, "
                          "Zip Dee, Dometic, Aleko, Thule, Yakima and Hollywood Racks"),
    "towing-and-running-gear": ("RV Hitch, Axle and Tire Manuals",
                                "RV hitch, axle and tire manuals from the makers: CURT, "
                                "Reese, Blue Ox, Roadmaster, Dexter, Tekonsha and the tire "
                                "load tables"),
    "sanitation-and-tanks": ("RV Toilet and Holding Tank Manuals",
                             "RV toilet and holding tank manuals from the makers: Thetford, "
                             "Dometic, Valterra, Nature's Head and Lippert"),
    "chassis-and-drivetrain": ("RV Chassis and Engine Manuals",
                               "RV chassis and engine manuals from the builders: Ford body "
                               "builder guides, GM upfitter manuals, Freightliner, Spartan "
                               "and Cummins"),
}

HUB_TITLE = "RV Owner's Manuals and Service Manuals"

# EVERY CARD THE HUB RENDERS, in the order it renders them: the start-here card above the
# grid, the eight system tiles, then the brands and recalls cards below it. Kept as one list
# so the page's structured data and the page cannot disagree -- the ItemList is built from
# this, and the three non-system cards are the ones that went missing from it.
HUB_CARDS = ([("start-here", "New to RV ownership? Start with the expensive mistakes")]
             + list(R.SYSTEMS)
             + [("brands", "RV owner's manuals, brand by brand"),
                ("recalls", "Has my unit been recalled")])

# Guides that already answer the question this system raises. Only real pages.
# Which guides cover this system failing. Filled out on 2026-09-28: the map existed and
# rendered, but half the systems had one or two entries and chassis had none, so most guides
# had no route in from the page that catalogs their manuals. A manual tells you the spec;
# the guide tells you what to do when it stops working, and a reader on one wants the other.
RELATED = {
    "power-and-electrical": ["rv-12-volt-problems", "rv-converter-not-charging",
                             "rv-fuse-keeps-blowing", "rv-generator-not-charging",
                             "rv-solar-not-charging", "rv-outlets-not-working",
                             "rv-lights-not-working", "rv-battery-not-charging",
                             "rv-battery-disconnect"],
    "water-and-plumbing": ["rv-water-heater-not-heating", "winterize-plumbing",
                           "rv-water-pump-wont-prime", "freeze-damage-triage"],
    "heating-and-cooling": ["rv-furnace-not-working", "rv-air-conditioner-not-cooling",
                            "rv-furnace-carbon-monoxide", "rv-propane-furnace-wont-light",
                            "rv-condensation-inside"],
    "kitchen-and-appliances": ["rv-refrigerator-not-cooling", "rv-two-appliances-stopped"],
    "exterior-and-body": ["roof-snow-load", "rv-roof-leak-repair", "rv-delamination"],
    "towing-and-running-gear": ["rv-towing-capacity", "rv-tire-replacement", "tires-winter",
                                "rv-pin-weight-and-payload", "trailer-brakes-required"],
    "sanitation-and-tanks": ["rv-tank-sensors-reading-wrong", "rv-sewer-smell",
                             "rv-toilet-not-flushing"],
    "chassis-and-drivetrain": ["rv-driving-motorhome", "rv-pre-trip-walkaround",
                               "rv-tire-replacement", "rv-towing-capacity"],
}

# THE CURATED LIST IS NO LONGER THE WHOLE LIST (2026-10-15). RELATED kept its order but not its
# coverage: guides added after it was written were mapped in _data/guide-systems.json -- the same
# map the guide breadcrumbs use -- and never added here, so rv-heating-off-grid, the three
# black-tank guides, the frame and window guides and a dozen others had no route in from the page
# that catalogs their manuals. The primary set is derived from that map now: curated order first,
# then any mapped guide missing from it. A new guide becomes reachable without anyone remembering
# to edit this file. Cross-system entries (chassis listing towing guides) stay, because this list
# is a superset of the map, not a mirror of it.
GUIDE_SYSTEMS = json.loads(
    (ROOT / "_data" / "guide-systems.json").read_text(encoding="utf-8"))["guides"]

# The two taxonomies differ by one name: the guide breadcrumbs call the exterior system
# "roof-and-body" while the manuals page is exterior-and-body. planning-and-travel has no
# manuals page at all, so its guides are deliberately reachable from nowhere here.
SYSTEM_ALIAS = {"roof-and-body": "exterior-and-body"}
NO_PAGE = {"planning-and-travel"}


def related_for(system):
    curated = RELATED.get(system, [])
    mapped = [g for g, s in GUIDE_SYSTEMS.items() if SYSTEM_ALIAS.get(s, s) == system]
    return curated + [g for g in mapped if g not in curated]


def check_system_coverage():
    """Every system in the guide map must have a page here, an alias to one, or a stated reason.

    The derivation above silently drops a guide whose system matches nothing, which is exactly
    how the drift it fixes would look next time. So a system value that is neither a page key
    nor an alias nor in NO_PAGE fails the build instead."""
    known = set(RELATED) | set(SYSTEM_ALIAS) | NO_PAGE
    orphans = sorted({s for s in GUIDE_SYSTEMS.values() if s not in known})
    if orphans:
        raise SystemExit("FAIL  guide-systems.json carries system(s) with no manuals page and no "
                         "alias: %s -- add the page, an alias, or a NO_PAGE entry" % ", ".join(orphans))

# Tools that answer a question the guides on a system page raise. Only where the match is
# direct: a filter finder on the water page, a board finder on the appliances page.
# heating-and-cooling was left out on the snow-load argument (roof-adjacent at best); the
# 14th rotation flagged it and watts-to-amps is the direct match after all -- the page's own
# AC guide is half about the unit's draw.
# ONE ENTRY PER TOOL, and a system can carry more than one. The 8th rotation queued the
# topic-matched tool links for the five system pages that had none; water-and-plumbing and
# kitchen-and-appliances landed first, and the rest land here. Power takes four because the
# page covers four separate jobs (a converter, a load, a solar array, a battery bank) and one
# link would have named only one of them.
TOOLS = {
    "power-and-electrical": [
        ("rv-converter-finder", "converter finder", "matches a converter to its replacement"),
        ("watts-to-amps", "watts to amps calculator",
         "converts an appliance label into the draw it becomes"),
        ("solar-sizing", "solar sizing calculator",
         "works out the panel watts a day's use needs"),
        ("battery-runtime", "battery runtime calculator",
         "shows how long the bank carries the load"),
    ],
    "towing-and-running-gear": [
        ("weight-calculator", "weight calculator", "works the ratings against a real load"),
    ],
    "sanitation-and-tanks": [
        ("rv-toilet-valve", "toilet valve finder", "matches a valve to the model"),
    ],
    "chassis-and-drivetrain": [
        ("weight-calculator", "weight calculator", "works the ratings against a real load"),
    ],
    "exterior-and-body": [
        ("snow-load", "roof snow load calculator", "turns a snow depth into a load"),
    ],
    "water-and-plumbing": [
        ("rv-water-filter", "water filter finder", "matches a cartridge to the housing"),
    ],
    "kitchen-and-appliances": [
        ("rv-appliance-board-finder", "appliance control board finder",
         "matches a control board to the model"),
    ],
    "heating-and-cooling": [
        ("watts-to-amps", "watts to amps calculator",
         "converts an appliance label into the draw it becomes"),
    ],
}

# THE PARTS LINE, one per system page. The system pages carried guides and maker documents
# and nothing else -- no /tools, no /parts, no /directory inside <main> (Neo 8th rotation,
# 2026-10-13). These are the parts links: CARD links, now that every card carries an anchor
# (2026-10-15), so each name lands on the card for that part rather than the top of a section.
# The tool links are a separate mechanism and are filled in as each is written.
PARTS = {
    "power-and-electrical": [("converter-and-charger", "the converter and charger"),
                             ("inverter", "the inverter"),
                             ("house-battery", "the house battery")],
    "towing-and-running-gear": [("hitch-coupler", "the coupler"),
                                ("trailer-brakes", "the brakes"),
                                ("tires", "the tires")],
    "water-and-plumbing": [("water-pump", "the pump"),
                           ("water-heater-tank", "the water heater"),
                           ("inline-water-filter", "the filter")],
    "sanitation-and-tanks": [("toilet-gravity", "the toilet"),
                             ("gate-valves", "the valves"),
                             ("tank-level-sensors", "the sensors")],
    "heating-and-cooling": [("furnace", "the furnace"),
                            ("rooftop-air-conditioner", "the air conditioner"),
                            ("thermostat", "the thermostat")],
    "exterior-and-body": [("roof-membrane", "the roof membrane"),
                          ("roof-sealant-and-lap-sealant", "the sealant"),
                          ("slide-out-and-mechanism", "the slide-out")],
    "kitchen-and-appliances": [("refrigerator-absorption", "the absorption fridge"),
                               ("cooktop-and-oven", "the range"),
                               ("microwave-and-convection", "the microwave")],
    "chassis-and-drivetrain": [("engine-and-drivetrain", "the engine and drivetrain"),
                               ("chassis-brakes", "the brakes"),
                               ("suspension-and-shocks", "the suspension")],
}


def guide_title(stem):
    """The guide's own title tag, so a cross-link reads the way that page reads."""
    p = ROOT / "guides" / ("%s.html" % stem)
    if not p.exists():
        return None
    m = re.search(r"<title>(.*?)</title>", p.read_text(encoding="utf-8"), re.S)
    if not m:
        return stem.replace("-", " ")
    return re.sub(r"\s*[|\u00b7]\s*OriginRV\s*$", "", m.group(1)).strip()


def meta_desc(text):
    """Land the description inside the 140 to 160 the site's own gate enforces.

    The gate rewrites anything outside that window, so a short description is a
    real defect and not a style preference. Rather than hand-counting eight
    strings, the tails are tried shortest first and the first one that fits wins.
    A base that cannot be made to fit fails loudly with its length.
    """
    text = re.sub(r"\s+", " ", text).strip()
    # THE TAILS WERE ALL SOURCING TELLS and are gone. Each one was a variant of "linked at the
    # source" or "at the maker's own copy": the site telling a reader how careful it had been,
    # in the one string a search result shows. Only the count belongs here. Reviewed 2026-10-06.
    # The tail has to land the description in its 140-160 target WITHOUT being a sourcing tell,
    # because the tells that used to do this job are gone. Several variants, tried shortest
    # first, so a short base still reaches the range honestly. If none fits the generator fails
    # loudly rather than writing a description that is too long or too short.
    for tail in ["", ", with what each one covers", ", described one by one",
                 ", with what each one contains", ", each listed with what it covers",
                 ", each with what it covers and who makes it",
                 ", listed with what each one covers and from whom"]:
        if 140 <= len(text + tail) <= 160:
            return text + tail
    raise SystemExit("FAIL  description is %d chars and no tail fixes it: %s"
                     % (len(text), text))


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;"))


# THE REVIEW DATE. T, 2026-10-14: "/manuals pages carry no dates at all -- add them or record the
# choice: Add the dates." Every other page on the site carries one; these twelve never did, because
# this generator never emitted the elements and sync-dates.py only syncs pages that already carry
# them (its VISIBLE and DATED regexes match, they do not insert).
#
# sync-dates.py OWNS the value. It derives it from git's last substantial commit for each file and
# rewrites both the visible line and the JSON-LD. The date written into the templates below is only
# the SEED a freshly generated page carries before that script next runs, so it never survives a
# build -- which is also why it is written out literally in each template rather than passed in:
# the five page templates place their %s arguments in different orders, and inserting one more
# positional argument into five different tuples is how a generator starts emitting the wrong
# string into the wrong slot.
#
# AND THAT IS WHY skeleton() BLANKS IT. The generator would otherwise emit the seed while disk
# holds the synced value, so every manuals page would report as drifted forever -- the same
# one-owner problem the nav and footer markers already have, solved the same way.
REVIEWED_SEED_ISO = "2026-01-01"       # ISO form, for JSON-LD dateModified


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
{ga4}{robots}
</head>
<body class="g-theme-mist">
  <div id="site-nav"><!-- nav:start --><!-- nav:end --></div>
 <main id="main">
""".format(canonical=canonical, title=esc(title), desc=esc(desc), site=SITE, ld=ld,
           theme_light=C.THEME_COLOR, theme_dark=C.THEME_COLOR_DARK,
           robots=C.ROBOTS, prepaint=C.PREPAINT, ga4=C.ga4_block("  "))


def foot(script):
    """config.js comes first: site.js reads CFG.routes to build the nav and footer,
    so without it the shell throws and every page renders with no navigation.

    The analytics beacon goes last, right before </body>, the same place
    sync-head-brand.py puts it. Generating it here is what keeps a rebuild from
    quietly dropping it: verify.py compares these pages to this script's output.

    GA4 is templated into these pages by head() above, not here, because it belongs
    in <head>. Both generators read the same constant, C.GA4_ID, which is the only
    reason a manuals rebuild cannot drop the tag while the rest of the site keeps
    it. verify.py checks all 39 pages for it in both directions.
    """
    return """ <p class="page-foot">Something wrong here, or something missing? <a href="/contact">Tell us</a>.</p>
  </main>

 <div id="site-footer" role="contentinfo"><!-- footer:start --><!-- footer:end --></div>
  <script src="assets/js/config.js"></script>
  <script src="assets/js/site.js"></script>
%s%s</body>
</html>
""" % (script and "  <script src=\"%s\"></script>\n" % script or "", C.BEACON)


def site_schema():
    # The @id is what makes this the SAME entity the homepage and /parts/ declare, rather
    # than a second, unnamed WebSite. Without it the reference points at nothing, and a
    # consumer sees two WebSite nodes for one site. Matches the shape used on the homepage
    # and in build-parts-pages.py.
    return {"@type": "WebSite", "@id": SITE + "/#website",
            "name": "OriginRV", "url": SITE + "/"}


def breadcrumbs(trail):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": i, "name": name, "item": url}
                for i, (name, url) in enumerate(trail, 1)]}


def row_html(r):
    types = "".join('<span class="badge badge-tint">%s</span>'
                    % esc(t.replace("-", " ")) for t in r["doc_types"])
    # "via X" names the company that carries a brand's documents, so it is worth saying when
    # that is a different company (Furrion via Lippert). It is noise when the host is just the
    # brand's own longer name: the Houghton row rendered "Houghton via Houghton Leisure" and the
    # Unique row "Unique via Unique Appliances", which read as duplication rather than sourcing.
    host_name = r.get("host", r["brand"])
    redundant = (host_name == r["brand"]
                 or host_name.lower().startswith(r["brand"].lower() + " "))
    host = ("" if redundant
            else ' <span class="man-host">via %s</span>' % esc(host_name))
    gate = {"none": "", "free-account": "free account needed",
            "paid": "paid subscription"}.get(r["gate"], "")
    bits = []
    if gate:
        bits.append('<span class="badge badge-note">%s</span>' % esc(gate))
    if r.get("rev"):
        bits.append('<span class="man-note">revision %s</span>' % esc(r["rev"]))
    # The badge is a claim, so it follows the audit's verdict rather than the
    # calendar. A row whose link failed its check cannot reach here at all
    # (`status: fail` is a validation error), and an unchecked or unreachable one
    # says so rather than borrowing a passing row's wording.
    #
    # `note` is deliberately NOT rendered. Those notes are tooling explanations
    # written for whoever maintains this corpus, and one of them, "an 18.3 MB PDF,
    # over the audit's 12 MB download cap, so its text is never read", was shipping
    # as visitor-facing copy.
    # NO HEDGE IN THE READER'S FACE, AND NO "LINK CHECKED <date>" EITHER.
    #
    # T, 2026-10-10: "Anything with a 'this link may not work' needs to be listed for me to verify
    # and what the expected content is, we can not have any 'this link may not works' at all, thats
    # not the idea behind our website, we are the authoritative source not the maybe source."
    #
    # He is right about what a hedge costs: a page that says "this may not work" is telling the
    # reader to distrust the one thing it is for. The verification state is still recorded in
    # _data/manuals.json (status: verified / unverified) and every unconfirmed link is listed with
    # its expected content in _todo/UNVERIFIED-LINKS.md, so the record is kept where it belongs --
    # with us, not on the page. A link that fails a check gets replaced or dropped.
    needle = " ".join([r["brand"], r["host"], r["title"], r["key"], r["covers"],
                       " ".join(r["doc_types"])]).lower()
    return """      <li class="man-row" data-types="%s" data-search="%s">
        <div class="man-row-top">
          <a class="man-doc" href="%s" target="_blank" rel="noopener">%s</a>
          <span class="man-types">%s</span>
        </div>
        <div class="man-row-meta">
          <span class="man-brand">%s%s</span>
          <span>Find it by: %s</span>
          <span>Covers: %s</span>
        </div>
        <div class="man-row-foot">%s</div>
      </li>
""" % (" ".join(r["doc_types"]), esc(needle), esc(r["url"]), esc(r["title"]),
       types, esc(r["brand"]), host, esc(r["key"]), esc(r["covers"]), "".join(bits))


# ONE GLYPH PER DOCUMENT, from the same sprite the guides hub draws its cards with, picked by what
# the document covers. Eight cards in a row carrying one system glyph read as a list of the same
# thing; the first match below wins, and a document that matches none carries its system's glyph.
DOC_ICON = [
    # Most specific first, with word boundaries, so "heat pumps" on an air conditioner, "fifth
    # wheel" on a hitch and "weight distribution" on a hitch do not fall to a generic pattern.
    (r"air condition|\bac\b|heat pump|zero breeze", "ac"),
    (r"demand pump|water pump", "faucet"), (r"toilet|macerat", "toilet"),
    (r"refrigerat|fridge|cooler", "fridge"), (r"water heater|tankless", "water-heater"),
    (r"microwave", "microwave"), (r"generator|genset", "generator"), (r"solar", "panel-solar"),
    (r"camera|satellite|antenna|booster|radio|\btv\b|tracvision", "plug"),
    (r"tire pressure|tireminder|\btires?\b|load and inflation|load limits|load and pressure", "tire"),
    (r"stabi-?lizer|smart-level|level-lite", "jack"),
    (r"fifth wheel hitch|weight distribution|sway|tow bar|baseplate|coupler|\bhitch", "hitch"),
    (r"helper spring|suspension|axle|running gear|\bchassis\b", "chassis"),
    (r"\btow", "hitch"), (r"stabiliz|leveling|\bjacks?\b", "jack"),
    (r"batter|power station", "battery"),
    (r"inverter|converter|charger|power cent|distribution panel|surge|transfer switch", "plug"),
    (r"furnace|hydronic|heater", "thermometer"),
    (r"\brange\b|cooktop|stove|oven|griddle|grill", "stove"), (r"wash|laundry|dryer", "washer"),
    (r"awning", "awning"), (r"slide-out|slideout|slide room|\bslides?\b", "slide-out"),
    (r"\broof|ladder|\bracks?\b|carrier", "roof"), (r"window", "window"),
    (r"\bdoors?\b|\blocks?\b", "door"), (r"\bwheels?\b", "tire"), (r"brake", "stop"),
    (r"sewer|hose|waste valve", "sewer-hose"), (r"\bpumps?\b|faucet|fitting|plumbing", "faucet"),
    (r"filter|fresh-water|fresh water", "droplet"), (r"\btanks?\b", "water-tank"),
    (r"engine|transmission|drivetrain", "gears"), (r"propane|lp gas", "propane"),
]


def doc_icon(r):
    # A shared document center (Lippert's covers six systems) names every category it holds, so
    # its card takes the system's own icon rather than whichever category the text names first.
    if "one document center" in r["covers"]:
        return SYSTEM_ICON.get(r["system"], "wrench")
    text = (r["covers"] + " " + r["title"]).lower()
    for pattern, name in DOC_ICON:
        if re.search(pattern, text):
            return name
    return SYSTEM_ICON.get(r["system"], "wrench")


def check_hub_once(rows, groups):
    """Every document in the corpus is on the hub exactly once: a row missing from its system's group
    is a manual a reader browsing cannot reach, and a row listed twice is a group built wrong. Counted
    per system, because one maker's document center can be a row in several systems (Lippert's is
    six), each a different category of the same library."""
    total = sum(g.count('<a class="card guide-card"') for g in groups.values())
    if total != len(rows):
        raise SystemExit("manuals hub: %d cards for %d documents" % (total, len(rows)))
    for r in rows:
        n = groups[r["system"]].count('href="%s"' % esc(r["url"]))
        if n != 1:
            raise SystemExit("manuals hub: %s appears %d times in %s, expected once"
                             % (r["url"], n, r["system"]))


def hub(rows, oem_count, model_count=0):
    n_brands = len({r["brand"] for r in rows})
    desc = meta_desc("RV owner's manuals, service manuals, parts lists and wiring diagrams "
                     "from the makers themselves. %d sources across %d equipment makers"
                     % (len(rows), n_brands))

    # THE HUB IS LAID OUT LIKE THE GUIDES HUB. T, 2026-12-18, on this page: "take the images off of
    # the manuals cards and make it lay the manuals index layout similar to the tools or directory or
    # guides indexes ... keep it with icons and cards instead of trying to put images on there,
    # because the images just crowd it too much." So the eight photo tiles are gone and each system is
    # a closed group, the same <details> the guides and parts hubs use, holding one icon card per
    # document. Every document appears exactly once (check_hub_once below proves it), each card goes
    # straight to the maker's page, and each group ends on its system page, which keeps the document
    # types, what each one is keyed by and the gate notes the cards leave out.
    by_system = {slug: [r for r in rows if r["system"] == slug] for slug, _ in R.SYSTEMS}
    groups = {}
    for slug, title in R.SYSTEMS:
        docs = by_system[slug]
        makers = Counter(r["brand"] for r in docs)
        cards = []
        for r in docs:
            # A maker with two documents in one system is named by the document, so the two cards
            # cannot read as one listed twice.
            name = r["title"] if makers[r["brand"]] > 1 else r["brand"]
            cards.append("""<a class="card guide-card" href="%s" target="_blank" rel="noopener">
  <div class="guide-ic" aria-hidden="true">%s</div>
  <div class="guide-body">
  <div class="guide-title">%s</div>
  <div class="guide-meta">%s</div>
  </div>
  </a>""" % (esc(r["url"]), icon(doc_icon(r)), esc(name), esc(r["covers"])))
        n, b = len(docs), len(makers)
        groups[slug] = ("""<details class="parts-sys guide-sys" id="%s">
<summary><h2>%s</h2> <span class="sys-note">%s</span> <span class="parts-n">%d</span></summary>
<div class="guide-grid">
%s
</div>
<p class="sys-more"><a class="link" href="manuals/%s.html">All %d %s documents from %d %s, with what each covers</a></p>
</details>""" % (slug, esc(title), esc(BLURB[slug]), n, "\n".join(cards), slug, n,
                 esc(title.lower()), b, "maker" if b == 1 else "makers"))
    check_hub_once(rows, groups)
    groups = [groups[slug] for slug, _ in R.SYSTEMS]

    collection = {
        "@context": "https://schema.org", "@type": "CollectionPage",
        "name": HUB_TITLE, "url": SITE + "/manuals/index.html", "description": desc,
        "dateModified": REVIEWED_SEED_ISO,
        "isPartOf": site_schema(),
        # THE LIST ENUMERATES THE PAGE'S CARDS, all eleven of them, which is the convention
        # /guides (47 cards), /tools (14) and /parts (210) all follow. This held the 8
        # systems only, so it described a page that does not exist: the hub renders a
        # start-here card above the system grid and a brands card and a recalls card below
        # it. The three were added to the page and never to the list.
        "mainEntity": {
            "@type": "ItemList", "numberOfItems": len(HUB_CARDS),
            "itemListElement": [
                {"@type": "ListItem", "position": i, "name": title,
                 "url": "%s/manuals/%s" % (SITE, slug)}
                for i, (slug, title) in enumerate(HUB_CARDS, 1)]}}

    body = """
  <div class="wrap page-intro">
    <h1 class="dir-title man-title">RV manuals</h1>
    <p class="man-lede">Owner's manuals, service manuals, parts lists and wiring diagrams
    for the systems and accessories in your RV. Every row links the maker's page or
    document.</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on Jan 1, 2026.</p>
  </div>

<div class="sec" style="padding:0 0 8px"><div class="wrap"><figure class="photo-lede"><img src="assets/img/unsplash-vintage-trailer.jpg" alt="A restored vintage travel trailer parked in a green field" loading="lazy" style="object-position:center 62%%"><figcaption>Owner manuals, from the newest RVs to the oldest. Photo: Lance Anderson on Unsplash.</figcaption></figure></div></div>

  <div class="sec pad-10-0">
    <div class="wrap">
      <div class="man-search">
        <input id="man-q" type="search" autocomplete="off" aria-label="Search every manual"
               placeholder="Search a maker, a model line or a part: Jayco, Jay Flight, Dometic">
        <div class="man-facets">
          <button type="button" class="chip on" data-type="">Everything</button>
          <button type="button" class="chip" data-type="owner-and-operating">Owner's</button>
          <button type="button" class="chip" data-type="service-and-repair">Service</button>
          <button type="button" class="chip" data-type="parts-and-breakdown">Parts</button>
          <button type="button" class="chip" data-type="installation">Installation</button>
          <button type="button" class="chip" data-type="wiring-diagram">Wiring</button>
          <button type="button" class="chip" data-type="spec-sheet">Spec sheets</button>
          <button type="button" class="chip" data-type="bulletin-and-recall">Bulletins</button>
        </div>
      </div>
      <div id="man-status" class="man-status">%d documents and libraries across %d equipment makers,
        and %d model lines. Start typing, or open a system below.</div>
      <ul id="man-results" class="man-list" hidden></ul>
      <!-- NO-JS FALLBACK. The live finder above builds its rows on the first keystroke from
           assets/js/manuals/all.js (211KB) rather than shipping all 815 rows with the page,
           which is deliberate: a reader who only wants the tiles pays nothing for the corpus.
           The cost is that the box is inert without JavaScript, and an inert search box that
           says "Start typing" is a dead end. This block is the honest alternative: the same
           content, reached by browsing, and it names the box as needing JavaScript rather than
           pretending otherwise. The system pages it links to server-render every row, so they
           read fine with scripting off (see build_system_page). -->
      <noscript>
        <p class="man-status">Searching needs JavaScript. Without it, browse instead: every
        document is listed by system below, and the brand index lists all 44 makers.</p>
        <p class="man-status">Start with <a class="link" href="manuals/brands.html">RV manuals by
        brand</a>, or open a system: <a class="link" href="manuals/power-and-electrical.html">Power
        and electrical</a>, <a class="link" href="manuals/water-and-plumbing.html">Water and
        plumbing</a>, <a class="link" href="manuals/heating-and-cooling.html">Heating and
        cooling</a>, <a class="link" href="manuals/kitchen-and-appliances.html">Kitchen and
        appliances</a>, <a class="link" href="manuals/exterior-and-body.html">Exterior and
        body</a>, <a class="link" href="manuals/towing-and-running-gear.html">Towing and running
        gear</a>, <a class="link" href="manuals/sanitation-and-tanks.html">Sanitation and
        tanks</a>, <a class="link" href="manuals/chassis-and-drivetrain.html">Chassis and
        drivetrain</a>, and <a class="link" href="manuals/recalls.html">Recalls and
        bulletins</a>.</p>
      </noscript>
    </div>
  </div>

  <div class="sec pad-26">
    <div class="wrap">
      <a class="card man-pinned" href="manuals/start-here.html">
        <div class="man-pinned-tag">Start here</div>
        <div class="man-pinned-title">New to RV ownership? Start with the expensive mistakes</div>
        <div class="man-pinned-body">The mistakes that cost money, each one a maker's
        instruction, followed by the systems behind them in the order worth learning.</div>
        <div class="guide-go sp-12">Open the walkthrough &#8594;</div>
      </a>
      <p class="man-status">Own a Forest River? <a class="link" href="manuals/forest-river.html">Find your Forest River owner manual by model</a>.</p>
      <p class="man-status">Shopping, or checking a weight? <a class="link" href="manuals/rv-specs.html">Compare RV specs by model and floorplan</a>.</p>
    </div>
  </div>

  <div class="sec pad-26">
    <div class="wrap">
<div class="parts-list guides-list">
%s
</div>
    </div>
  </div>

  <div class="sec pb-60">
    <div class="wrap">
      <h2 class="man-h2">By brand</h2>
      <a class="card promo"
         href="manuals/brands.html">
        <div class="guide-title">RV owner's manuals, brand by brand</div>
        <div class="guide-meta sp-8">%d manufacturers, from 1973 to 2027.
        Where each one publishes its own manual, how far back it goes, and whether it is one
        document covering every year or one per model year.</div>
        <div class="guide-go sp-12">Open &#8594;</div>
      </a>
    </div>
  </div>

  <div class="sec pb-60">
    <div class="wrap">
      <h2 class="man-h2">Recalls and service bulletins</h2>
      <a class="card promo"
         href="manuals/recalls.html">
        <div class="guide-title">Has my unit been recalled</div>
        <div class="guide-meta sp-8">Where to check a unit by VIN, the
        makers who publish their own recall notices, and the federal file of manufacturer
        communications.</div>
        <div class="guide-go sp-12">Open &#8594;</div>
      </a>
    </div>
  </div>

  <div class="sec pb-60">
    <div class="wrap">
      <div class="card man-about">
        <div class="man-about-h">Manuals that need an account or a fee</div>
        <p>Some libraries ask for a free account, and a few chassis and engine publications
        are a paid subscription. Those are marked on the row. Where a maker publishes one
        manual per model year on their own archive, the row links the archive and states the
        years it covers.</p>
        <p>Every row links the maker's page or document, and says which models or years
        it covers.</p>
      </div>
    </div>
  </div>

  <div class="sec pb-60">
    <div class="wrap">
      <div class="page-foot">
        <h2 class="sm">Where to go next</h2>
        <p class="sm">The <a href="/guides/">guides</a> work through the faults these documents
        describe, citing the same pages. The <a href="/tools/">tools</a> do the arithmetic the
        manuals leave to the reader: weight, load, tire age, battery runtime. The
        <a href="/parts/">parts</a> page names each component the manuals cover. The
        <a href="/directory/">directory</a> finds a technician for the work a manual says needs
        one.</p>
      </div>
    </div>
  </div>
""" % (len(rows), n_brands, model_count, "\n".join(groups), oem_count)

    # NO BREADCRUMBLIST HERE. build-shell.mjs emits the page's crumbs block, and that block
    # carries its own BreadcrumbList matching the trail a reader sees. This generator emitted a
    # SECOND one with a different trail, so every manuals page shipped two contradictory
    # breadcrumbs. Guides and tools carry exactly one, from the shell; these pages now match.
    return (head(HUB_TITLE, desc, SITE + "/manuals/index.html", [collection])
            + body + foot("assets/js/manuals/hub.js"))


START_TITLE = "New RV Owner Starter Guide"

# The page that turns the guides into a curriculum. It is deliberately not a list of links:
# its argument is the order, and the order is the thing nobody publishes. Every safety step
# on it links into a guide that read its source rather than restating it, because a second
# copy of a sourced claim is a second thing to drift.
#
# It lives in the manuals section by T's ruling (2026-09-24): the walkthrough does not
# deserve a nav slot, so the hub carries a pinned block instead, and CTAs point at it from
# the homepage and the guides index.


def render_new_owner_blocks(blocks):
    """One section's blocks as HTML. The block kinds are the vocabulary the content file may use,
    and an unknown kind is a loud failure rather than a silent skip -- a section that renders
    empty because its kind was misspelled is the exact defect this project keeps finding."""
    out = []
    for b in blocks:
        k = b.get("kind")
        if k == "p":
            out.append("<p>%s</p>" % b["html"])
        elif k == "steps":
            out.append("<ol>%s</ol>" % "".join("<li>%s</li>" % i for i in b["items"]))
        elif k == "src":
            out.append('<p class="g-src">Source: <a href="%s" rel="nofollow noopener">%s</a></p>'
                       % (b["url"], b["label"]))
        elif k == "list":
            out.append("<ul>%s</ul>" % "".join("<li>%s</li>" % i for i in b["items"]))
        elif k == "callout":
            # A CALLOUT MAY DECLARE ITSELF A WARNING. T, 2026-10-08: "create some kind of uniform
            # visual identifier that says, like, hey, this is important. This may cause damage, read
            # this section type thing... and use it uniformly throughout the entire website." The
            # block carries flag: injury, damage or money, and the renderer supplies the label so the
            # wording cannot drift page to page. An unknown flag is a loud failure, not a silent
            # plain callout, for the same reason an unknown block kind is.
            flag = b.get("flag")
            if flag:
                label = {"injury": "Can injure you", "damage": "May cause damage",
                         "money": "Costs you money"}.get(flag)
                if not label:
                    raise SystemExit("FAIL  new-owner content: unknown callout flag %r" % flag)
                # A NEWLINE BETWEEN THE LABEL AND THE BODY, and it is not cosmetic. The label is
                # display:block, so the RENDER always broke the line -- but the SOURCE had no
                # whitespace between </span> and the body, so anything reading the HTML as text saw
                # "Can injure youA trailer on stands..." run together. That cost six rounds of a
                # reviewer flagging a concatenation that was never visible on the page.
                out.append('<div class="callout flag flag-%s"><span class="flag-h">%s</span>\n%s</div>'
                           % (flag, label, b["html"]))
            else:
                out.append('<div class="callout">%s</div>' % b["html"])
        elif k == "table":
            head = "".join("<th>%s</th>" % h for h in b["head"])
            # data-h carries the column name to the phone layout, where each row stacks as a card.
            rows = "".join("<tr>%s</tr>" % "".join(
                '<td data-h="%s">%s</td>' % (esc(re.sub(r"<[^>]+>", "", h)), c) for h, c in zip(b["head"], r))
                for r in b["rows"])
            # A TABLE DECLARES ITS OWN COLUMN PROPORTIONS. Left to auto layout the browser sizes each
            # column to its content, which measured 78px for a "System" heading and 92px for "Who",
            # and gave the symptom table's "what to do" column the least room of the three even
            # though it holds a sentence and a link. widths is a list of percentages in the data
            # file, one per column; a table without it lays out exactly as before.
            widths = b.get("widths")
            colgroup = ""
            if widths:
                if len(widths) != len(b["head"]):
                    raise SystemExit("FAIL  new-owner content: %d widths for %d columns: %s"
                                     % (len(widths), len(b["head"]), " | ".join(b["head"])))
                colgroup = "<colgroup>%s</colgroup>" % "".join(
                    '<col style="width:%s%%">' % w for w in widths)
            out.append('<div class="table-scroll"><table class="man-table">%s'
                       '<thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>'
                       % (colgroup, head, rows))
        else:
            raise SystemExit("FAIL  new-owner content: unknown block kind %r" % k)
    return "\n".join(out)


def new_owner_sections():
    """The guide's long hand-written middle, from _data/new-owner-sections.html.

    WHY IT MOVED OUT OF THE JSON, 2026-10-08. It was a 12KB HTML document escaped inside a JSON
    string, so every edit to it was an edit to a string literal: quotes escaped, newlines written as
    \\n, and a diff that showed one enormous line whatever changed. Prose gets revised here often
    enough that the escaping was costing more than the file was worth. It is plain HTML now and the
    builder reads it directly. The JSON key it used to live in is still honoured if the file is
    absent, so this is reversible.
    """
    f = ROOT / "_data" / "new-owner-sections.html"
    if f.exists():
        return f.read_text(encoding="utf-8")
    return json.loads((ROOT / "_data" / "new-owner.json").read_text(
        encoding="utf-8")).get("migrated_sections_html", "")


def new_owner_content():
    """The new-owner guide's content, from _data/new-owner.json.

    WHY A DATA FILE. The old page is 331 lines of hand-authored HTML inside this builder, and the
    100x rewrite T asked for is several times that. Content that size does not belong in a Python
    function: it cannot be reviewed as prose, it cannot be edited without risking the code around
    it, and every check that reads the page has to read it through this file. The JSON is the
    page, and this function is only how it becomes HTML.
    """
    d = json.loads((ROOT / "_data" / "new-owner.json").read_text(encoding="utf-8"))
    # The drafted parts live in their own files so each can be written, reviewed and corrected on
    # its own. They are merged here rather than in one giant JSON because three writers working in
    # one file is how a section gets silently clobbered.
    for extra in sorted((ROOT / "_data").glob("new-owner-part*.json")):
        d.setdefault("parts", []).extend(
            json.loads(extra.read_text(encoding="utf-8")).get("parts", []))
    # RETURNS THE DATA, NOT HTML. It used to return a rendered string, which meant
    # render_new_owner() received a string where it expected the dict and died with
    # "string indices must be integers". Two functions that disagree about what they pass each
    # other is the seam this project keeps finding bugs in; the reader reads, the renderer renders.
    return d


# THE GUIDE IS ONE CONTINUOUS PAGE OF CHAPTERS. An index at the top, a side rail on a wide screen,
# every topic open and every heading a stable anchor. Everything is in the HTML; assets/js/
# start-guide.js adds search, bookmarks and the "where am I" bar on top of it.
GUIDE_URL = "manuals/start-here"

# (anchor, title, photograph). The anchors are the ids the guide has always used for these subjects,
# so links made to the earlier layout still land.
GUIDE_CHAPTERS = [
    ("safety", "Stay safe", None),
    ("troubleshooting", "Fix a problem", None),
    ("mistakes", "%d costly mistakes" % len(json.loads((ROOT / "_data" / "new-owner.json")
                                        .read_text(encoding="utf-8"))["opener"]["items"]), None),
    ("before-delivery", "Before you take delivery", None),
    ("first-days", "Your first days", ("guide-pine-campsite", "A travel trailer camped among tall pines")),
    ("gear", "Gear to carry", None),
    ("systems", "How your RV works", None),
    ("water-and-waste", "Water, waste and tanks", None),
    ("seasons", "Cold, heat and storage", ("guide-snow-fifth-wheel", "A fifth wheel and pickup in falling snow")),
    ("campsites", "Booking a campsite", None),
    ("no-hookups", "Camping without hookups", None),
    ("storms", "Storms and wind", None),
    ("pests", "Mice and insects", None),
    ("maintenance", "Maintenance and wear", ("guide-trailer-tires", "The two axles and tires of a travel trailer")),
    ("driving-and-towing", "Driving and towing", ("guide-highway-towing", "A car towing a silver travel trailer on a highway")),
    ("route-planning", "Route planning: height and weight", None),
    ("fuel-and-dump", "Fuel and dump stations", None),
    ("breakdowns", "Who to call after a breakdown", None),
    ("costs", "Costs and paperwork", None),
    ("questions", "Quick answers", None),
    ("find-your-manual", "Manuals, terms and sources", None),
]

GUIDE_FIRST = [
    ("Check your tire age", "tires-age"),
    ("Test the pedestal before you plug in", "hookup-sequence"),
    ("Know two ways out and test the alarms", "know-two-ways-out"),
    ("Fill the water heater before you switch it on", r"water heater"),
    ("Use a water pressure regulator", r"regulator"),
    ("Know your height", r"height"),
    ("Keep the black tank valve closed", r"black (tank )?valve"),
]

GUIDE_NOW = [
    ("Just bought it", "Safety and checks", "safety"),
    ("First trip soon", "Walk around the RV", "pre-trip-walkaround"),
    ("At the campsite", "Hookup, in order", "hookup-sequence"),
    ("Something is wrong", "Symptoms and causes", "troubleshooting"),
    ("Cold is coming", "Winterize and store", "seasons"),
    ("Buying gear", "What to carry", "gear"),
]

GUIDE_DEEPER = {
    "safety": [("guides/rv-furnace-carbon-monoxide", "Furnace and carbon monoxide"),
               ("guides/rv-propane-detector-beeping", "Propane detector beeping")],
    "first-days": [("guides/rv-pre-trip-walkaround", "Pre-trip walkaround"),
                   ("tools/shore-power-load", "Shore power load tool")],
    "systems": [("guides/rv-12-volt-problems", "12-volt problems"), ("guides/rv-generator-sizing", "Generator sizing"),
                ("guides/rv-solar-basics", "Solar basics"), ("tools/watts-to-amps", "Watts to amps tool"),
                ("tools/battery-runtime", "Battery runtime tool"), ("tools/solar-sizing", "Solar sizing tool")],
    "water-and-waste": [("guides/rv-black-tank", "Black tank care"), ("guides/rv-black-tank-clogged", "Clogged black tank"),
                        ("guides/rv-sewer-smell", "Sewer smell"), ("guides/rv-water-pressure", "Water pressure"),
                        ("tools/rv-water-filter", "Water filter tool")],
    "seasons": [("guides/winterize-plumbing", "Winterize the plumbing"), ("guides/freeze-damage-triage", "Freeze damage"),
                ("guides/battery-winter-storage", "Winter battery storage"), ("tools/snow-load", "Snow load tool")],
    "maintenance": [("guides/rv-maintenance-schedule", "Maintenance schedule"), ("guides/rv-roof-leak-repair", "Roof leaks"),
                    ("guides/rv-tire-replacement", "Tire replacement"), ("tools/tire-date-code", "Tire date code tool"),
                    ("tools/rv-recall-lookup", "Recall lookup")],
    "driving-and-towing": [("guides/rv-towing-capacity", "Towing capacity"), ("guides/rv-towing-trailer", "Towing a trailer"),
                           ("tools/weight-calculator", "Weight calculator"), ("tools/fuel-cost", "Fuel cost tool"),
                           ("tools/state-trailer-brake-laws", "Trailer brake laws")],
    "no-hookups": [("guides/rv-solar-basics", "Solar basics"), ("guides/rv-generator-sizing", "Generator sizing"),
                   ("tools/battery-runtime", "Battery runtime tool")],
    "route-planning": [("tools/weight-calculator", "Weight calculator"), ("guides/rv-towing-capacity", "Towing capacity")],
    "fuel-and-dump": [("tools/fuel-cost", "Fuel cost tool"), ("guides/rv-black-tank", "Black tank care")],
    "breakdowns": [("directory/", "Find a technician")],
    "costs": [("tools/rv-loan", "RV loan tool")],
    "find-your-manual": [("manuals/", "All RV manuals"), ("manuals/recalls", "Recalls"), ("directory/", "Find a technician")],
}

GUIDE_WORDS = [
    ("Black tank", "Holds toilet waste."), ("Gray tank", "Holds sink and shower water."),
    ("Shore power", "Electricity from a campground pedestal."), ("Pedestal", "The campground post with the power outlet."),
    ("Converter", "Turns 120-volt power into 12 volts and charges the battery."),
    ("Inverter", "Turns 12-volt battery power into 120 volts."),
    ("EMS", "A protector that checks campground power before letting it in."),
    ("Boondocking", "Camping with no hookups."), ("Full hookup", "A site with water, power and sewer."),
    ("GVWR", "The most the RV may weigh, loaded."), ("Tongue weight", "How hard a trailer presses down on the hitch."),
    ("Pin weight", "The same for a fifth wheel, on its pin."), ("Slide-out", "A room section that extends when parked."),
    ("Winterize", "Protect the water system from freezing."),
]


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"<[^>]+>", "", text).lower()).strip("-")


def guide_photo(stem, alt, hero=False):
    w, h = (1600, 800) if hero else (1200, 675)
    return ('<img class="g-photo" src="assets/img/guide/%s.jpg" alt="%s" width="%d" height="%d"%s>'
            % (stem, esc(alt), w, h, "" if hero else ' loading="lazy"'))


def guide_topics(data):
    """{chapter anchor: (intro html, [(topic id, title, html)])}, from every content source."""
    out = {cid: ["", []] for cid, _, _ in GUIDE_CHAPTERS}

    def topic(cid, tid, title, html):
        out[cid][1].append((tid, title, html))

    # The hand-written middle: one group per h2.
    bits = re.split(r'<h2 class="man-h2" id="([^"]+)">(.*?)</h2>', new_owner_sections())
    groups = {bits[i]: (bits[i + 1], bits[i + 2].strip()) for i in range(1, len(bits), 3)}
    safety = re.split(r"<h3>(.*?)</h3>", groups["safety"][1])
    out["safety"][0] = safety[0].strip()
    for i in range(1, len(safety), 2):
        topic("safety", slug(safety[i]), safety[i], safety[i + 1].strip())

    parts = {p["id"]: p for p in data["parts"]}

    def part_topics(cid, pid):
        for sec in parts[pid]["sections"]:
            topic(cid, sec["id"], sec["title"], render_new_owner_blocks(sec["blocks"]))

    topic("troubleshooting", "troubleshooting-table", "What to check when something stops working",
          groups["troubleshooting"][1])
    part_topics("troubleshooting", "blowout-part")
    for n, it in enumerate(data["opener"]["items"], 1):
        topic("mistakes", "mistake-%d" % n, "%d. %s" % (n, re.sub(r"^\d+\.\s*", "", it["n"])), it["html"])
    for cid, pid in (("before-delivery", "before-delivery"), ("first-days", "first-days"), ("gear", "gear"),
                     ("water-and-waste", "water-and-waste"), ("seasons", "seasons"),
                     ("maintenance", "maintenance"), ("driving-and-towing", "driving-and-towing"),
                     ("costs", "costs"), ("questions", "questions"), ("campsites", "campsites"),
                     ("no-hookups", "no-hookups"), ("storms", "storms"), ("pests", "pests"),
                     ("route-planning", "route-planning"), ("fuel-and-dump", "fuel-and-dump"),
                     ("breakdowns", "breakdowns")):
        part_topics(cid, pid)
    for gid in ("system-order", "systems-connect"):
        title, html = groups[gid]
        topic("systems", gid, title, re.sub(r"<(/?)h3>", r"<\1h4>", html))
    part_topics("systems", "systems")
    topic("find-your-manual", "manuals-by-brand", groups["find-your-manual"][0], groups["find-your-manual"][1])
    topic("find-your-manual", "glossary", "RV words explained",
          "<dl>%s</dl>" % "".join("<dt>%s</dt><dd>%s</dd>" % w for w in GUIDE_WORDS))
    items = json.loads((ROOT / "_data" / "new-owner-sources.json").read_text(encoding="utf-8"))["sources"]
    topic("find-your-manual", "sources", "Sources",
          "<p>The documents behind the figures and quotations in this guide.</p>"
          '<details class="no-src-wrap"><summary>%d documents</summary><ul class="no-sources">%s</ul></details>'
          % (len(items), "".join('<li><a href="%s" rel="nofollow noopener">%s</a></li>'
                                 % (i["url"], i["label"]) for i in items)))
    for pid in ("first-days", "systems", "water-and-waste", "seasons", "maintenance",
                "driving-and-towing", "questions", "campsites", "no-hookups", "storms", "pests",
                "route-planning", "fuel-and-dump", "breakdowns"):
        if parts[pid].get("summary"):
            out[pid][0] = "<p>%s</p>" % parts[pid]["summary"]
    return out


def render_guide(data):
    """(check-first box, index, chapters) as HTML."""
    topics = guide_topics(data)
    every = [(tid, title) for _, ts in topics.values() for tid, title, _ in ts]
    ids = [t for t, _ in every] + [c for c, _, _ in GUIDE_CHAPTERS]
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        raise SystemExit("FAIL  new-owner guide: two headings share an id: %s" % ", ".join(dupes))

    def find(key):
        if key in ids:
            return key
        hit = [tid for tid, title in every if re.search(key, title, re.I)]
        if not hit:
            raise SystemExit("FAIL  new-owner guide: a shortcut names nothing: %s" % key)
        return hit[0]

    link = lambda tid, label: '<a href="%s#%s">%s</a>' % (GUIDE_URL, tid, label)
    first = "".join("<li>%s</li>" % link(find(k), t) for t, k in GUIDE_FIRST)
    now = "".join('<a href="%s#%s">%s <small>%s</small></a>' % (GUIDE_URL, find(k), t, s)
                  for t, s, k in GUIDE_NOW)
    start = ('<div class="g-now" id="start-here">%s</div>'
             '<div class="g-first"><h2 id="first-steps">Check these first</h2><ol>%s</ol></div>' % (now, first))

    index, chapters = [], []
    total = len(GUIDE_CHAPTERS)
    for n, (cid, title, photo) in enumerate(GUIDE_CHAPTERS, 1):
        intro, ts = topics[cid]
        index.append('<li data-ch="%s">%s<ul>%s</ul></li>'
                     % (cid, link(cid, title), "".join("<li>%s</li>" % link(t, name) for t, name, _ in ts)))
        body = []
        for tid, name, html in ts:
            if cid == "questions":
                body.append('<details class="no-sec g-sec"><summary id="%s">%s</summary>%s</details>'
                            % (tid, name, html))
            else:
                body.append('<div class="g-sec"><h3 id="%s">%s</h3>\n%s</div>' % (tid, name, html))
        deeper = GUIDE_DEEPER.get(cid)
        if deeper:
            body.append('<div class="g-deeper"><p>Go deeper</p>%s</div>'
                        % "".join('<a class="chip" href="%s">%s</a>' % d for d in deeper))
        chapters.append(
            '<section class="g-ch" data-ch="%s"><p class="sec-eyebrow">Part %d of %d</p>'
            '<h2 class="man-h2" id="%s">%s</h2>\n%s%s\n%s</section>'
            % (cid, n, total, cid, title, guide_photo(*photo) if photo else "", intro, "\n".join(body)))
    return (start, '<nav class="g-index" aria-label="Contents"><p>Contents</p><ol>%s</ol></nav>' % "".join(index),
            "\n".join(chapters))


def start_here_page():
    """The new-owner guide: the shell around render_guide(). The content lives in _data/new-owner*."""
    desc = meta_desc("New to RVing? What a first-time RV owner needs to know: the mistakes that "
                     "cost money, how every system works, tanks and water, maintenance and towing")
    crumb_bar = ('<a href="manuals/index.html">RV Manuals</a> &rsaquo; New RV owner')
    content = new_owner_content()
    start, index, chapters = render_guide(content)

    page = """
  <div class="wrap page-intro">
    <div class="man-crumb">%s</div>
    <h1 class="dir-title man-title">New RV Owner Starter Guide</h1>
    <p class="man-lede">%s</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on Jan 1, 2026.</p>
  </div>

  <div class="sec prose g-guide">
    <div class="wrap">
      <div class="g-bar" hidden><p><small></small><b></b></p><button type="button" class="chip">Contents</button><i></i></div>
      <div class="g-layout">
        <aside class="g-rail" aria-label="Contents"></aside>
        <div class="no-body">
          %s
          <div class="g-search" hidden><input type="search" aria-label="Search this guide and OriginRV" placeholder="Ask anything: fridge warm, tire age, sewer smell"><ul></ul></div>
          %s
          %s
          %s
        </div>
      </div>
      <button type="button" class="chip g-top" hidden>Back to contents</button>
      <dialog class="g-sheet" aria-label="Contents"><button type="button" class="chip">Close</button><div></div></dialog>
    </div>
  </div>
""" % (crumb_bar, content["opener"]["lede"],
       guide_photo("guide-night-camp", "A travel trailer lit up at dusk with its awning out", hero=True),
       start, index, chapters)

    article = {
        "@context": "https://schema.org", "@type": "Article",
        "headline": START_TITLE, "description": desc,
        "datePublished": "2026-09-24",
        "dateModified": REVIEWED_SEED_ISO,
        "publisher": {"@type": "Organization", "name": "OriginRV"},
        "url": SITE + "/manuals/start-here.html",
        "author": {"@type": "Organization", "name": "OriginRV"},
    }
    return (head(START_TITLE, desc, SITE + "/manuals/start-here.html", [article])
            + page + foot("assets/js/start-guide.js"))

# Where the model number is, from the maker's own page or manual. Read 2026-12-26: Suburban's model
# number locator; Dometic RM2410 and RM2510 operating instructions; Norcold N2000 user manual.
SUBURBAN_LABEL = ('<a class="link" href="https://suburbanrv.com/service-support/find-model-number/" '
                  'target="_blank" rel="noopener">Suburban shows the spot on each product</a>.')
MODEL_LABEL = {
    "water-and-plumbing": "On a Suburban tank water heater, open the access door on the outside of the RV "
        "and read the top line of the silver plate. " + SUBURBAN_LABEL,
    "heating-and-cooling": "On a ducted Suburban furnace, it is behind the metal front, which two screws "
        "hold on from inside the RV. " + SUBURBAN_LABEL,
    "kitchen-and-appliances": "On many fridges the label is inside the fridge itself: "
        '<a class="link" href="https://media.dometic.com/externalassets/rm2510-compact-refrigerator_9108517051_62706.pdf" target="_blank" rel="noopener">Dometic</a> and '
        '<a class="link" href="https://www.thetford.com/app/uploads/2024/09/N2000_US_UM_04022025.pdf" target="_blank" rel="noopener">Norcold</a> manuals both put it there. '
        "On a Suburban range or slide-in cooktop, lift off the top. On a drop-in or induction "
        "cooktop, the label is on the bottom. " + SUBURBAN_LABEL,
}


def system_page(slug, title, desc, rows):
    n_brands = len({r["brand"] for r in rows})
    collection = {
        "@context": "https://schema.org", "@type": "CollectionPage",
        "name": title, "url": "%s/manuals/%s.html" % (SITE, slug), "description": desc,
        "dateModified": REVIEWED_SEED_ISO,
        "isPartOf": site_schema(),
        "mainEntity": {
            "@type": "ItemList", "numberOfItems": len(rows),
            "itemListElement": [
                {"@type": "ListItem", "position": i, "name": r["title"], "url": r["url"]}
                for i, r in enumerate(rows, 1)]}}

    links = []
    if slug == "kitchen-and-appliances":
        links.append('<li>Check an absorption fridge, including Norcold and Dometic models, for a recall before you rely on it, because a recalled one can be a fire risk. If yours is listed and was never repaired, turn it off and do not run it until the recall repair is done. Search the brand under Equipment on <a href="https://www.nhtsa.gov/recalls" target="_blank" rel="noopener">NHTSA&#39;s recall page</a>, and check the RV itself with the <a href="/tools/rv-recall-lookup">recall lookup</a>.</li>')
    else:
        links.append('<li>Check your RV&#39;s make and model with the <a href="/tools/rv-recall-lookup">recall lookup</a> for open safety recalls.</li>')
    for stem in related_for(slug):
        t = guide_title(stem)
        if t:
            links.append('<li><a href="guides/%s.html">%s</a></li>' % (stem, esc(t)))
    for stem, label, what in TOOLS.get(slug, []):
        links.append('<li><a href="/tools/%s">The %s</a> %s.</li>' % (stem, esc(label), what))
    parts = PARTS.get(slug)
    if parts:
        named = ['<a href="/parts/#part-%s">%s</a>' % (a, esc(l)) for a, l in parts]
        links.append('<li>The parts page lists %s as separate parts, with what fails on each.</li>'
                     % (", ".join(named[:-1]) + " and " + named[-1]))
    # THE DIRECTORY LINE (Neo manuals 14th #4, carryover). The card carried guides, tools and
    # parts and nothing pointing at the directory, so a reader whose job needs a technician had
    # no route to one from the page that catalogs their manuals.
    links.append('<li>Check open recalls and service bulletins for this system in the <a href="/manuals/recalls.html">recalls list</a>.</li>')
    links.append('<li>The <a href="/directory/">directory</a> lists mobile technicians and '
                 'service centers by state, for the jobs that need one.</li>')
    related = ("""
      <div class="card man-about">
        <div class="man-about-h">If something&#39;s already broken</div>
        <ul class="man-links">%s</ul>
      </div>""" % "".join(links)) if links else ""

    crumb = breadcrumbs([("OriginRV", SITE + "/"), ("RV Manuals", SITE + "/manuals/index.html"),
                         (title, "%s/manuals/%s.html" % (SITE, slug))])

    # THE PLACEHOLDER NAMES ONLY WHAT THE SEARCH ACTUALLY TAKES. T, 2026-10-10: "in the RV manuals
    # of electrical manuals, it says search this page and make a model number a part. Do we
    # actually take model numbers? We need to make sure that we're not asking for input that we
    # don't actually take. That would be bad." Measured on manuals/power-and-electrical.html: the
    # filter matches each row's data-search string, which is the brand, host, document title, the
    # row's key and covers text, and its document types. A maker is in all 34 rows; a document
    # word is in all of them; a part word is in the covers text. A MODEL NUMBER is in 6 of 12
    # sampled, and a PART NUMBER in 2 of 34, so promising either one asks the reader for something
    # the page usually cannot answer. If a real model-number lookup is wanted later, that is a
    # data job -- the models rows would need their numbers indexed -- not a placeholder change.
    # Kept out of the page (2026-12-26): as an HTML comment it sat between the wrapper and the
    # input, so pill_search() missed it and eight pages shipped a bare, cut-off search box.
    body = """
  <div class="wrap page-intro">
    <div class="man-crumb"><a href="manuals/index.html">RV Manuals</a></div>
    <h1 class="dir-title man-title">%s manuals</h1>
    <p class="man-lede">%s. %d documents and libraries from %d makers, each linked at the
    source.</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on Jan 1, 2026.</p>
    %s
  </div>

  <div class="sec pad-10-60">
    <div class="wrap">
      <div class="man-search">
        <input id="man-q" type="search" autocomplete="off" aria-label="Search this page"
               placeholder="Search a maker or a part">
      </div>
      <div id="man-status" class="man-status">%d shown</div>
      <ul id="man-results" class="man-list">
%s
      </ul>
%s
    </div>
  </div>
""" % (sentence(SHORT[slug]), esc(BLURB[slug]), len(rows), n_brands,
       '<p class="man-lede"><b>Need the model number?</b> %s</p>' % MODEL_LABEL[slug]
       if slug in MODEL_LABEL else "", len(rows),
       "\n".join(row_html(r) for r in rows), related)

    return (head(title, desc, "%s/manuals/%s.html" % (SITE, slug), [collection])
            + body + foot("assets/js/manuals/filter.js"))


BRANDS_TITLE = "RV Owner's Manuals by Brand"
BRANDS_DESC = ("RV owner's manuals by brand: where 44 manufacturers publish their own "
               "manual, how far back each archive reaches, and whether it is one document "
               "over all years")

# Plain words for how a maker organises its manuals, and the three sections they sort
# into. This is the answer to "how do you avoid listing a document twenty times" made
# visible on the page, rather than a rule buried in a build script.
SHAPE = {
    "per-year-and-model": "a document per model per year",
    "per-year-brand-wide": "one document per year, whole line",
    "revision-dated": "per model line, revised by date",
    "serial-or-build-range": "keyed to your unit's build range",
    "generic-multi-year": "one manual over all years",
    "none": "nothing published online",
}
SECTIONS = [
    ("Dated archives", "The maker keeps a dated archive, so pick your year, revision or "
                       "unit build range first.",
     ["per-year-and-model", "per-year-brand-wide", "revision-dated", "serial-or-build-range"]),
    ("One manual over all years", "One document covers the whole line, whatever year it is.",
     ["generic-multi-year"]),
    ("No manual published online", "We looked and there is nothing to link to.", ["none"]),
]


def model_list(models):
    """The model lines of one maker, each one linked to what it actually has.

    A model line is the thing an owner knows: "I have a Jay Flight". Until
    2026-09-22 the brand page could tell them who publishes Jayco manuals but
    not whether their model was in there at all.

    Every link is conditional on the data, because the honest answer differs by
    maker: some publish a per-model file, some one class-level document for the
    whole division, and a few publish nothing you can reach (Q9).
    """
    items = []
    for m in sorted(models, key=lambda x: x["model"].lower()):
        segs = ", ".join(s.replace("-", " ") for s in m["segments"])
        meta_html = ", ".join(esc(x) for x in (segs, m["years"])
                                      if x and x not in ("none", "not stated"))
        bits = []
        # A BROCHURE IS NOT AN ACCESSORY, AND NOW IT HAS ITS OWN LINK. T, 2026-10-10: "we need
        # to verify what we're linking so that we make sure it's actually applicable to what we
        # say it is", and on the brochure slot: "a brochure slot is a fair thing to publish
        # because we want to provide everything that the dealership would." The accessories
        # slot had been carrying 211 rows of brochure archives (Jayco, Thor, Entegra, Newmar,
        # Dutchmen and seven more) because there was nowhere else to put them.
        #
        # I ALSO ADDED A `url_label` OVERRIDE HERE AND THEN TOOK IT OUT AGAIN. My link-intent
        # tool had reported five component rows as "product pages wearing the manual label",
        # and a relabel was agreed on that basis. Reading the rendered rows showed the page
        # already prints each document's own title ("Maxxis M8008 ST radial load limits") with
        # a "spec sheet" badge, so there was nothing to relabel: the wrong label was in my
        # tool, which had assumed every component link was a manual. A mechanism for a problem
        # that does not exist is what a reviewer has to maintain for nothing.
        if m["url"]:
            bits.append('<a href="%s" target="_blank" rel="noopener">manual</a>'
                        % esc(m["url"]))
        if m["parts_url"]:
            bits.append('<a href="%s" target="_blank" rel="noopener">parts</a>'
                        % esc(m["parts_url"]))
        if m.get("brochure_url"):
            bits.append('<a href="%s" target="_blank" rel="noopener">brochure</a>'
                        % esc(m["brochure_url"]))
        if m["accessories_url"]:
            bits.append('<a href="%s" target="_blank" rel="noopener">accessories</a>'
                        % esc(m["accessories_url"]))
        if not bits:
            bits.append('<span class="man-note">no document published online</span>')
        items.append('            <li class="man-model"><span class="mm-name">%s</span>'
                     '<span class="mm-meta">%s</span>'
                     '<span class="mm-links">%s</span></li>'
                     % (esc(m["model"]), meta_html, " ".join(bits)))
    return ('\n        <details class="man-models"><summary>%d model lines</summary>'
            '\n          <ul class="man-model-list">\n%s\n          </ul>'
            '\n        </details>' % (len(models), "\n".join(items)))


WARRANTY_LABEL = {
    "document": "Warranty guide",
    "page": "Warranty information",
    "in-owner-manual": "Warranty: printed in the owner's manual",
    "not-published": "Warranty: nothing published online",
}


def warranty_html(r):
    """The warranty line on a brand row, in whichever shape the maker uses.

    Four honest cases, and only two of them are links. Where there is no link the
    row says where the warranty actually lives rather than going quiet, because a
    blank space next to 14 filled-in rows reads as "this maker has no warranty".
    """
    kind = r.get("warranty_kind")
    if not kind:
        return ""
    note = r.get("warranty_note", "")
    if kind in ("document", "page"):
        link = ('<a class="man-go" href="%s" target="_blank" rel="noopener">%s '
                '&#8594;</a>' % (esc(r["warranty_url"]), WARRANTY_LABEL[kind]))
        tail = '<span class="man-note">%s</span>' % esc(note) if note else ""
        return '        <div class="man-warranty">%s%s</div>\n' % (link, tail)
    return ('        <div class="man-warranty"><span class="man-note">%s%s</span></div>\n'
            % (esc(WARRANTY_LABEL[kind]),
               (" &#183; " + esc(note)) if note else ""))


def brand_row(r, models=()):
    shape = SHAPE.get(r["structure"], r["structure"])
    years = "" if r["years"] in ("none", "not stated") else r["years"]
    meta = ['<span>%s</span>' % esc(r["note"])]
    if years:
        meta.insert(0, '<span class="man-brand">%s</span>' % esc(years))
    if r["gate"] == "vin-or-login":
        meta.append('<span class="badge badge-note">VIN or account needed</span>')
    elif r["gate"] == "free-account":
        meta.append('<span class="badge badge-note">free account needed</span>')
    if r["url"]:
        foot = ('<a class="man-go" href="%s" target="_blank" rel="noopener">Open the %s '
                'archive &#8594;</a>' % (esc(r["url"]), esc(r["brand"])))
    else:
        foot = '<span class="man-note">no manual published online</span>'
    if r["brand"].startswith("Forest River"):
        foot = ('<a class="man-go" href="manuals/forest-river.html">Forest River manuals and '
                'recalls by model &#8594;</a>' + foot)

    body = model_list(models) if models else ""
    warranty = warranty_html(r)
    # The filter matches on this string, so it has to carry the model names and
    # the segments, not just the maker. Both spellings are included: the data
    # says "class-b" and a person types "class b". The word "warranty" is here so
    # a visitor searching for it finds the brands that publish one.
    needle = " ".join([r["brand"], r["years"], r["note"], shape,
                       "warranty" if r.get("warranty_kind") else "",
                       r.get("warranty_note", "")]
                      + [m["model"] for m in models]
                      + [s for m in models for s in m["segments"]]).lower()
    if "-" in needle:
        needle += " " + needle.replace("-", " ")
    return """      <li class="man-row" data-search="%s">
        <div class="man-row-top">
          <span class="man-doc">%s</span>
          <span class="man-types"><span class="badge badge-tint">%s</span></span>
        </div>
        <div class="man-row-meta">%s</div>
        <div class="man-row-foot">%s</div>
%s%s      </li>
""" % (esc(needle), esc(r["brand"]), esc(shape), "".join(meta), foot, warranty, body)


def brands_page(rows, models_by_brand=None):
    models_by_brand = models_by_brand or {}
    model_total = sum(len(v) for v in models_by_brand.values())
    desc = meta_desc(BRANDS_DESC)
    dated = [r for r in rows if r["structure"] in SECTIONS[0][2]]
    generic = [r for r in rows if r["structure"] in SECTIONS[1][2]]
    none = [r for r in rows if r["structure"] in SECTIONS[2][2]]

    blocks = []
    ids = ["dated", "single", "none"]
    for (heading, blurb, keys), group, sec_id in zip(SECTIONS, [dated, generic, none], ids):
        rows_html = "\n".join(brand_row(r, models_by_brand.get(r["brand"], []))
                              for r in sorted(
            group, key=lambda r: r["brand"].lower()))
        blocks.append("""
      <h2 id="%s" class="man-h2">%s<span class="man-count">%d brands</span></h2>
      <p class="man-status">%s</p>
      <ul class="man-list">
%s
      </ul>""" % (sec_id, esc(heading), len(group), esc(blurb), rows_html))

    collection = {
        "@context": "https://schema.org", "@type": "CollectionPage",
        "name": BRANDS_TITLE, "url": SITE + "/manuals/brands.html", "description": desc,
        "dateModified": REVIEWED_SEED_ISO,
        "isPartOf": site_schema(),
        "mainEntity": {
            "@type": "ItemList",
            # THE LIST ENUMERATES THE PAGE'S ROWS, all 44 of them, which is the convention
            # the schema batch set for /tools and /parts. Four brands publish no manual
            # online and so carry no URL; they are listed WITHOUT a `url` key rather than
            # dropped, because the reader sees them on the page and the structured data
            # should describe the page it is on.
            #
            # The history matters here, because the filter this replaces was itself a fix:
            # the first version enumerated all 44 and then filtered, which left 44 items
            # over 40 elements with gaps at 3, 14, 30 and 33. Filtering first fixed the
            # gaps but made the list disagree with the page. Listing every row and omitting
            # only the missing `url` fixes both -- positions run 1..44 with no gaps.
            "numberOfItems": len(rows),
            "itemListElement": [
                {"@type": "ListItem", "position": i, "name": r["brand"],
                 **({"url": r["url"]} if r["url"] else {})}
                for i, r in enumerate(sorted(rows, key=lambda r: r["brand"].lower()), 1)]}}
    crumb = breadcrumbs([("OriginRV", SITE + "/"), ("RV Manuals", SITE + "/manuals/index.html"),
                         (BRANDS_TITLE, SITE + "/manuals/brands.html")])

    body = """
  <div class="wrap page-intro">
    <div class="man-crumb"><a href="manuals/index.html">RV Manuals</a></div>
    <h1 class="dir-title man-title">RV manuals by brand</h1>
    <p class="man-lede">Where each RV manufacturer publishes its own owner's manual, how
    far back the archive reaches, and how the documents are organized. %d RV brands and %d
    model lines, each linked to the maker's manual, parts list, accessory
    catalog and warranty where it publishes one.</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on Jan 1, 2026.</p>
  </div>

  <div class="sec pad-10-60">
    <div class="wrap">
      <div class="man-search">
        <input id="man-q" type="search" autocomplete="off"
               aria-label="Search brands and model lines"
               placeholder="Search a brand or a model line: Jay Flight, Reflection, Winnebago">
      </div>
      <div class="man-facets" role="navigation" aria-label="Jump to a section">
        <a class="chip" href="manuals/brands#dated">Dated archives (%d)</a>
        <a class="chip" href="manuals/brands#single">One manual all years (%d)</a>
        <a class="chip" href="manuals/brands#none">No manual online (%d)</a>
      </div>
      <div id="man-status" class="man-status">%d brands and %d model lines shown</div>
%s
      <h2 class="man-h2">Where to go next</h2>
      <p class="man-status">Manuals for the equipment inside an RV are sorted <a class="link" href="/manuals/">by system</a>. You can also <a class="link" href="/tools/rv-recall-lookup">look up a recall</a>, <a class="link" href="/tools/rv-converter-finder">cross-reference an old converter</a> or <a class="link" href="/tools/rv-appliance-board-finder">find an appliance control board</a>. If something has stopped working, start with the <a class="link" href="/guides/">repair guides</a>.</p>
    </div>
  </div>
""" % (len(rows), model_total, len(dated), len(generic), len(none),
       len(rows), model_total, "\n".join(blocks))

    return (head(BRANDS_TITLE, desc, "%s/manuals/brands.html" % SITE, [collection])
            + body + foot("assets/js/manuals/filter.js"))


RECALL_TITLE = "RV Recalls and Service Bulletins"
RECALL_DESC = ("RV recalls and service bulletins: how to check whether your unit has a "
               "campaign against it, and where the manufacturer bulletins are kept")

RECALL_SECTIONS = [
    ("check", "Check your own unit",
     "Start with the lookup on this site. It takes a VIN, or a year and a make and a model, "
     "and reads the federal recall and complaint records. The federal lookup itself, and the "
     "makers' lookups, are below it."),
    ("notices", "Recalls you can read in full",
     "The campaign number is the thread that runs through a recall: the federal report, the "
     "maker's notice and any repair instruction all carry it."),
    ("bulletins", "Service bulletins",
     "A recall means the maker or NHTSA found an unreasonable safety risk or a failure to "
     "meet a federal safety standard. A service bulletin is the maker telling its dealers how "
     "to deal with something, and the federal government collects them alongside the "
     "recalls, in the same file."),
    ("appliances", "Appliances and components",
     "Check two places. Equipment built into an RV can be recalled through NHTSA with its own "
     "campaign number, which has an E in it: 06E-076 is a Dometic refrigerator and 15E-087 an "
     "Atwood tankless water heater. A VIN search checks one vehicle, so search the appliance "
     "by its brand as well. Household appliances, such as a residential fridge or a microwave, "
     "and portable generators and heaters can be recalled through the Consumer Product Safety "
     "Commission instead, so search both by brand and model."),
    ("canada", "Canada",
     "Canadian recalls run as their own campaigns, with their own numbers."),
]


# What a reader does once a recall turns up. The lines are from NHTSA's recall page, its owner
# brochure and 49 USC 30120, all linked at the foot of the list. The two-makers line rests on the
# federal VIN records behind the recall lookup, which it links.
RECALL_NEXT = """
      <h2 class="man-h2" id="if-recalled">If your RV or its equipment is recalled</h2>
      <ul class="ticks">
        <li><b>Follow the maker's interim advice first.</b> Look in the notice for whether to stop using the part until it is fixed.</li>
        <li><b>The fix is free.</b> The maker has to remedy the problem at no charge. That means a repair, a replacement or a refund.</li>
        <li><b>Call a dealer for the RV maker, or the equipment maker for its own part,</b> and give the campaign number.</li>
        <li><b>Already paid for the repair?</b> Ask the maker about reimbursement and send your receipts.</li>
        <li><b>Refused, or put off too long?</b> Tell the maker right away. If that does not settle it, call NHTSA at <a href="tel:18883274236">888&#8209;327&#8209;4236</a>.</li>
        <li><b>Motorhomes have two makers.</b> The chassis maker and the company that built the coach each file their own recalls, so search both names. The <a href="/tools/rv-recall-lookup">recall lookup</a> explains why.</li>
        <li><b>Recalled tires have a deadline.</b> Take them to the dealer within 180 days of getting the notice.</li>
        <li><b>Older RVs:</b> the free fix can end 15 years after the first buyer bought the RV or the equipment, and 5 years after for tires. The count stops at the recall notice, not today.</li>
      </ul>
      <p class="man-status">Sources: <a class="link" href="https://www.nhtsa.gov/recalls" target="_blank" rel="noopener">NHTSA, check for recalls</a>, <a class="link" href="https://www.nhtsa.gov/sites/nhtsa.gov/files/2024-11/MVSDefectsandRecalls-Update_112124_v1a_tag.pdf" target="_blank" rel="noopener">NHTSA, what every vehicle owner should know about defects and recalls (PDF)</a> and <a class="link" href="https://www.law.cornell.edu/uscode/text/49/30120" target="_blank" rel="noopener">49 U.S. Code 30120</a>.</p>"""


def recall_row(r):
    # A row whose destination has no lookup key shows no key badge. The Transport Canada
    # entry is a program page rather than a database, and the record carried "n/a" for it,
    # which rendered on the page as the literal badge "keyed by n/a".
    keyed = (r.get("keyed_by") or "").strip()
    badge = ('<span class="man-types"><span class="badge badge-tint">keyed by %s</span></span>'
             % esc(keyed)) if keyed and keyed.lower() not in ("n/a", "na") else ""
    return """        <li class="man-row" data-search="%s">
          <div class="man-row-top">
            <a class="man-doc" href="%s" target="_blank" rel="noopener">%s</a>
            %s
          </div>
          <div class="man-row-meta"><span>%s</span></div>
          <div class="man-row-foot"></div>
        </li>
""" % (esc(" ".join([r["source"], r["what"], keyed]).lower()),
       esc(r["url"]), esc(r["source"]), badge, esc(r["what"]))


def recalls_page(rows, bulletins, source_note):
    desc = meta_desc(RECALL_DESC)
    window = bulletins[0]["window"] if bulletins else ""
    total = sum(b["count"] for b in bulletins)

    blocks = []
    # THE LOOKUP FIRST, AS A CALLOUT. The page's own lede already points at the tool, but a
    # reader who lands here from a search wants the lookup itself, not a paragraph about it.
    blocks.append("""
      <div class="callout"><b>Check your VIN first.</b> The lookup on this site takes a VIN, or
      a year, make and model, and reads the federal recall and complaint records.
      <a href="/tools/rv-recall-lookup">Open the recall lookup</a>.</div>""")
    for key, heading, blurb in RECALL_SECTIONS:
        group = [r for r in rows if r.get("section") == key]
        if not group:
            continue
        if key == "notices":
            blocks.append(RECALL_NEXT)
        blocks.append("""
      <h2 class="man-h2">%s</h2>
      <p class="man-status">%s</p>
      <ul class="man-list">
%s
      </ul>""" % (esc(heading), esc(blurb), "\n".join(recall_row(r) for r in group)))

    table = "\n".join(
        "          <tr><td>%s</td><td>%s</td></tr>" % (esc(b["make"]), format(b["count"], ","))
        for b in bulletins)

    count_note = ("""      <h2 class="man-h2">Manufacturer communications in the federal
      file<span class="man-count">top %d makes</span></h2>
      <p class="man-status">Counted from the file below, for %s. It holds 769,391 records in
      total, most of them cars, and RV manufacturers account for 2,063 of them. These are the
      makes with the most filed, %s between them.</p>
      <table class="man-table">
        <thead><tr><th>Make</th><th>Filed</th></tr></thead>
        <tbody>
%s
        </tbody>
      </table>
      <p class="man-status">%s</p>""" % (len(bulletins), esc(window), format(total, ","),
                                         table, esc(source_note)))

    crumb = breadcrumbs([("OriginRV", SITE + "/"), ("RV Manuals", SITE + "/manuals/index.html"),
                         (RECALL_TITLE, SITE + "/manuals/recalls.html")])
    collection = {
        "@context": "https://schema.org", "@type": "CollectionPage",
        "name": RECALL_TITLE, "url": SITE + "/manuals/recalls.html", "description": desc,
        "dateModified": REVIEWED_SEED_ISO,
        "isPartOf": site_schema(),
        "mainEntity": {"@type": "ItemList", "numberOfItems": len(rows),
                       "itemListElement": [
                           {"@type": "ListItem", "position": i, "name": r["source"],
                            "url": r["url"]}
                           for i, r in enumerate(rows, 1)]}}

    body = """
  <div class="wrap page-intro">
    <div class="man-crumb"><a href="manuals/index.html">RV Manuals</a></div>
    <h1 class="dir-title man-title">RV recalls and service bulletins</h1>
    <p class="man-lede">How to find out whether your RV, or something fitted to it, has been
    recalled, and where the manufacturer service bulletins are kept.</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on Jan 1, 2026.</p>
  </div>

  <div class="sec pad-10-60">
    <div class="wrap">
%s

%s

      <div class="card man-about">
        <div class="man-about-h">What the bulletin file holds</div>
        <p>The federal system that holds recalls also holds every manufacturer
        communication, which is where a maker explains a problem to its dealers before it
        becomes a recall, or when it never does. The RV makers file them in the thousands,
        and the file is keyed by make, model, model year and component.</p>
        <p>Reading one takes two steps: find the document id in the file, then open the
        bulletin itself at a link built from that id. You can't guess the ids, so start
        from the file, not from a pattern.</p>
      </div>
    </div>
  </div>
""" % ("\n".join(blocks), count_note)

    return (head(RECALL_TITLE, desc, SITE + "/manuals/recalls.html", [collection])
            + body + foot("assets/js/manuals/filter.js"))


HUB_JS = r"""/* Manuals hub. Search the whole corpus, and filter it by document type.

   The corpus is fetched on the FIRST keystroke, never with the page, so a visitor
   who only wanted the tiles pays nothing for it. Rows are built here rather than
   rendered server-side because the hub lists systems, not the 119 documents. */
(function () {
  'use strict';
  var rows = null, loading = false, type = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function el(id) { return document.getElementById(id); }

  function load(then) {
    if (rows) { then(); return; }
    if (loading) { return; }
    loading = true;
    var s = document.createElement('script');
    s.src = 'assets/js/manuals/all.js';
    s.onload = function () { rows = window.RV_MANUALS_ALL || []; loading = false; then(); };
    s.onerror = function () {
      loading = false;
      el('man-status').textContent =
        'The full list could not load. Each system page below still works.';
    };
    document.head.appendChild(s);
  }

  /* THE CORPUS HOLDS THREE SHAPES, and this renderer used to know only one.

     A document row (110) has title, doc_types, system, key and covers. A brand
     library (44) has brand, years and note. A model line (654) has brand, model,
     years and segments. The model and brand rows arrived when the model axis was
     built, and nothing here was updated for them, so r.doc_types on a model row
     was undefined, .join() threw inside the filter, and the exception killed the
     whole render before a single row was drawn. The hub search was dead for every
     query from then until 2026-09-22: typing threw, the results list stayed hidden
     and the status line never moved. Nothing in the build could see it, because a
     thrown exception is not a failing assertion.

     NOTE: this string is written to assets/js/manuals/hub.js by main(). Fixing the
     generated file does nothing; the fix belongs here or the next build reverts it.

     Rule for anything added here: read every field defensively. The corpus is
     generated from three different tables and they do not share a shape. */

  function haystack(r) {
    var parts = [r.brand, r.host, r.title, r.key, r.covers, r.model, r.years, r.note, r.gate];
    if (r.doc_types) parts.push(r.doc_types.join(' ').replace(/-/g, ' '));
    if (r.segments) parts.push(r.segments.join(' ').replace(/-/g, ' '));
    return parts.filter(function (x) { return x != null && x !== ''; })
      .join(' ').toLowerCase();
  }

  function metaHTML(r) {
    var bits;
    if (r.type === 'model') {
      bits = [(r.segments || []).join(', ').replace(/-/g, ' '), r.years];
    } else if (r.type === 'brand') {
      bits = ['Model years ' + r.years, r.note];
    } else {
      bits = [r.brand, r.key ? 'Find it by: ' + r.key : '', r.covers ? 'Covers: ' + r.covers : ''];
    }
    return bits.filter(function (x) { return x; })
      .map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
  }

  function rowHTML(r) {
    var brandish = (r.type === 'model' || r.type === 'brand');
    var label = r.type === 'model' ? (r.brand + ' ' + r.model) : (r.title || r.brand);
    var kinds = (r.doc_types || []).map(function (t) {
      return '<span class="badge badge-tint">' + esc(t.replace(/-/g, ' ')) + '</span>';
    }).join('');
    /* A model or brand row points at the maker's library page, not at a document
       for that model, so the label says library rather than implying the manual
       itself is one click away. That is how the brand page words the same link. */
    var foot = brandish
      ? '<a class="man-go" href="' + esc(r.url) + '" target="_blank" rel="noopener">Open ' +
        esc(r.brand) + "'s library &#8594;</a>"
      : '<a class="man-go" href="manuals/' + esc(r.system) + '.html">Open the ' +
        esc(String(r.system).replace(/-/g, ' ')) + ' list &#8594;</a>';
    return '<li class="man-row"><div class="man-row-top">' +
      '<a class="man-doc" href="' + esc(r.url) + '" target="_blank" rel="noopener">' +
      esc(label) + '</a><span class="man-types">' + kinds + '</span></div>' +
      '<div class="man-row-meta">' + metaHTML(r) + '</div>' +
      '<div class="man-row-foot">' + foot + '</div></li>';
  }

  function render() {
    /* THE SAME RULE THE SITE-WIDE SEARCH USES, from assets/js/search-match.js, which site.js
       injects before anything can type into this box. Until 2026-10-10 this line was
       `haystack(r).indexOf(q) >= 0` -- the whole query as one contiguous substring -- so
       "dometic fridge" found nothing here while the dropdown in the navbar found it, and
       "gibs" missed "Gib's" because nothing normalised the punctuation. One corpus, two
       answers. The rule is not re-stated here on purpose: two copies is how they diverged. */
    var M = window.RVSearchMatch;
    var prep = M ? M.prepare(el('man-q').value) : null;
    var shown = el('man-q').value.trim();
    var status = el('man-status'), ul = el('man-results');
    if (!prep && !type) {
      ul.hidden = true;
      status.textContent = 'Start typing, or open a system below.';
      return;
    }
    load(function () {
      var hits = rows.filter(function (r) {
        /* A doc-type facet can only ever match a document row: it is the only
           shape that carries doc_types. Everything else drops out while a facet
           is on, which is what filtering by document type should do. */
        if (type) return (r.doc_types || []).indexOf(type) >= 0;
        if (!prep) return true;
        return M.matches(haystack(r), prep);
      });
      status.textContent = hits.length
        ? hits.length + ' match' + (hits.length === 1 ? '' : 'es') +
          (prep ? ' for "' + shown + '"' : '')
        : 'Nothing matches that. Try a maker like Dometic, a model line like Jay ' +
          'Flight, or open a system below.';
      ul.innerHTML = hits.slice(0, 60).map(rowHTML).join('');
      ul.hidden = false;
    });
  }

  var input = el('man-q');
  if (!input) return;
  var t = null;
  input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(render, 120); });
  Array.prototype.slice.call(document.querySelectorAll('.man-facets .chip'))
    .forEach(function (c) {
      c.addEventListener('click', function () {
        Array.prototype.slice.call(document.querySelectorAll('.man-facets .chip'))
          .forEach(function (x) { x.classList.remove('on'); });
        c.classList.add('on');
        type = c.getAttribute('data-type');
        render();
      });
    });
})();
"""

FILTER_JS = r"""/* Filter one system page's rows. The rows are already in the HTML, so this only
   shows and hides them: nothing is fetched, and the page reads fine with
   JavaScript off. */
(function () {
  'use strict';
  var input = document.getElementById('man-q');
  var rows = Array.prototype.slice.call(document.querySelectorAll('.man-row'));
  var box = document.getElementById('man-status');
  if (!input || !rows.length) return;
  var total = rows.length;
  function run() {
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    rows.forEach(function (r) {
      var hit = !q || r.getAttribute('data-search').indexOf(q) >= 0;
      r.hidden = !hit;
      if (hit) shown++;
    });
    box.textContent = q
      ? (shown ? shown + ' of ' + total + ' shown' : 'Nothing matches that.')
      : total + ' shown';
  }
  var t = null;
  input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 100); });
})();
"""


sys.path.insert(0, str(Path(__file__).resolve().parent))
from stamp_assets import stamp_html  # noqa: E402  (path set above)


# Every manuals search input gets the same .search-bar pill as the homepage, so the
# site's search bars look and behave alike. Applied as ONE pass over the generated
# HTML rather than as three edits inside the templates, because the templates are
# %-formatted and adding a placeholder to each would have to be kept in step with
# its argument list. A new template gets this for free.
#
# The pill used to open with a road mark on the left. Removed 2026-10-10 at T's
# request, sitewide, so the pill is now the field alone.
SEARCH_INPUT_RE = re.compile(r'(<div class="man-search">\n)(\s*)(<input id="man-q"[^>]*>)')


def pill_search(html):
    def wrap(m):
        ind = m.group(2)
        return (m.group(1) + ind + '<div class="search-bar">\n'
                + ind + '  ' + m.group(3) + '</div>')
    return SEARCH_INPUT_RE.sub(wrap, html)


def main():
    check_system_coverage()
    doc, error = R.load(MANIFEST)
    if error:
        print("FAIL  %s: %s" % (MANIFEST.relative_to(ROOT), error))
        raise SystemExit(1)
    components, _ = R.clean_dashes(doc.get("components", []))
    brands, _ = R.clean_dashes(doc.get("brands", []))
    models, _ = R.clean_dashes(doc.get("models", []))

    # One pass so each brand row can carry its own maker's model lines, and a
    # maker with none (Taxa, whose storefront answers 423) simply carries none
    # rather than a fabricated list.
    models_by_brand = {}
    for m in models:
        models_by_brand.setdefault(m["brand"], []).append(m)

    by_system = {}
    for r in components:
        by_system.setdefault(r["system"], []).append(r)
    for slug in by_system:
        by_system[slug].sort(key=lambda r: (r["brand"].lower(), r["title"].lower()))

    pages = {OUTDIR / "index.html": hub(components, len(brands), len(models))}
    for slug, _ in R.SYSTEMS:
        title, desc = TITLE[slug]
        pages[OUTDIR / ("%s.html" % slug)] = system_page(
            slug, title, meta_desc(desc), by_system.get(slug, []))
    pages[OUTDIR / "start-here.html"] = start_here_page()
    pages[OUTDIR / "brands.html"] = brands_page(brands, models_by_brand)
    pages[OUTDIR / "recalls.html"] = recalls_page(doc.get("recalls", []),
                                                  doc.get("bulletins", []),
                                                  doc.get("bulletin_source", ""))

    # Rule #11 covers everything we ship, generated pages included.
    # stamp before anything compares or writes: the asset hash belongs to the page,
    # and verify.py fails the build when a stamp is stale
    # ONE CHOKE POINT for every manuals page: the URL transform runs here rather than at the
    # ~30 href literals above, and here rather than at the write, so the --check comparison at
    # line 1390 sees exactly what the write produces. Two places would have been one too many.
    pages = {path: C.qualify_fragments_in_html(
                 C.pretty_urls_in_html(pill_search(stamp_html(text))), path)
             for path, text in pages.items()}
    for path, text in pages.items():
        for ch, name in (("\u2014", "em dash"), ("\u2013", "en dash"),
                         ("\u00b7", "middot")):
            if ch in text:
                raise SystemExit("FAIL  %s contains an %s" % (path.name, name))

    if "--check" in sys.argv:
        js = ROOT / "assets/js/manuals"
        expect = dict(pages)
        expect[js / "hub.js"] = HUB_JS
        expect[js / "filter.js"] = FILTER_JS
        # The page skeleton and the nav/footer have different owners: this script
        # writes up to the markers, scripts/build-shell.mjs writes between them.
        # Compare the parts this script owns, or every page reports as drifted the
        # moment the shell is injected.
        def skeleton(text):
            text = re.sub(r"(<!-- (?:nav|footer):start -->).*?(<!-- (?:nav|footer):end -->)",
                          r"\1\2", text, flags=re.S)
            # THE REVIEW DATE HAS A DIFFERENT OWNER TOO, and for the same reason. sync-dates.py
            # derives it from git and rewrites it after the build, so the seed this generator
            # emits can only ever match disk on the run immediately before that sync. Blanking
            # both forms keeps the comparison about what this script actually owns.
            text = re.sub(r"Last reviewed on [A-Z][a-z]+ \d{1,2}, \d{4}",
                          "Last reviewed on <synced>", text)
            text = re.sub(r'"dateModified":\s*"[0-9-]+"', '"dateModified": "<synced>"', text)
            return text

        drift = [p.name for p, t in expect.items()
                 if not p.exists()
                 or skeleton(p.read_text(encoding="utf-8")) != skeleton(t)]
        print("manuals pages: %d generated, %d differ from disk" % (len(expect), len(drift)))
        if drift:
            print("  differs: " + ", ".join(drift))
        raise SystemExit(1 if drift else 0)

    OUTDIR.mkdir(parents=True, exist_ok=True)
    for path, text in pages.items():
        # keep the date already on disk: sync-dates.py never moves one backwards, but it can only
        # see it if the seed has not overwritten it first
        if path.exists():
            old = path.read_text(encoding="utf-8")
            for date_re in (r"Last reviewed on [A-Z][a-z]+ \d{1,2}, \d{4}",
                            r'"dateModified":\s*"[0-9-]+"'):
                had = re.search(date_re, old)
                if had:
                    text = re.sub(date_re, had.group(0), text)
        path.write_text(text, encoding="utf-8")
    js = ROOT / "assets/js/manuals"
    js.mkdir(parents=True, exist_ok=True)
    (js / "hub.js").write_text(HUB_JS, encoding="utf-8")
    (js / "filter.js").write_text(FILTER_JS, encoding="utf-8")

    # FINISH THE JOB IN THIS PROCESS. The pages just written are SKELETONS: their nav, footer and
    # crumbs regions are empty markers waiting for build-shell.mjs, and their review dates are the
    # seed waiting for sync-dates.py. Left there, those files are broken -- a page with no
    # navigation at all, carrying a date ten months older than its content -- and the failure is
    # silent, because the markers make it look structurally intact and every gate still passes
    # (verify.py compares this script's output, and --check blanks both regions before comparing,
    # which is exactly why a bare run is not caught).
    #
    # The repo already chains this way elsewhere: finish-guide.py runs clean-urls, then
    # build-shell.mjs, then the counters and stamps, and stops on the first failure. This generator
    # is the one that was missing it. So the same order runs here, and a non-zero exit stops the
    # build rather than publishing a half-assembled page.
    steps = [
        ("shell into the pages", ["node", "scripts/build-shell.mjs"]),
        ("asset stamps", ["python3", "scripts/stamp_assets.py"]),
    ]

    # THE DATE STEP IS CONDITIONAL, AND THAT CONDITION IS THE POINT. sync-dates.py derives each
    # page's date from `git log -1 -- <path>`, so it needs real history; its docstring is explicit
    # that it runs where the repository lives and not in a shallow checkout. Chaining it blindly
    # would hand a CI checkout either a hard failure or, worse, a date invented from one commit.
    # So it runs only when git can answer, and its absence is stated rather than passed over: a
    # generated page still carrying the seed date is exactly the defect this is here to prevent.
    probe = subprocess.run(["git", "log", "--oneline", "-2", "--", "manuals"],
                           cwd=str(ROOT), capture_output=True, text=True)
    if probe.returncode == 0 and len(probe.stdout.strip().splitlines()) >= 2:
        steps.append(("review dates", ["python3", "scripts/sync-dates.py"]))
    else:
        print("\n  !!  no git history here: review dates stay at the seed (%s)."
              % REVIEWED_SEED_ISO)
        print("      Run this script in a full clone, then `python3 scripts/sync-dates.py`.")

    for label, cmd in steps:
        print("\n  ..  %s" % label)
        r = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True)
        if r.returncode != 0:
            print("FAIL  %s" % label)
            print((r.stdout or "") + (r.stderr or ""))
            raise SystemExit(1)

    print("\n" + "=" * 84)
    print("MANUALS PAGES")
    print("=" * 84)
    print("  %-30s %6s %9s %9s" % ("page", "rows", "KB", "desc len"))
    order = ([OUTDIR / "index.html"] + [OUTDIR / ("%s.html" % s) for s, _ in R.SYSTEMS]
             + [OUTDIR / "brands.html", OUTDIR / "recalls.html"])
    counts = {OUTDIR / "index.html": len(components), OUTDIR / "brands.html": len(brands),
              OUTDIR / "recalls.html": len(doc.get("recalls", []))}
    for path in order:
        text = pages[path]
        m = re.search(r'<meta name="description" content="(.*?)">', text)
        n = counts.get(path, len(by_system.get(path.stem, [])))
        print("  %-30s %6d %9.1f %9d"
              % (path.name, n, len(text.encode("utf-8")) / 1024.0, len(m.group(1))))
    print("  %-30s %6d %9.1f" % ("TOTAL", len(components) + len(brands),
                                 sum(len(t.encode("utf-8")) for t in pages.values()) / 1024.0))


if __name__ == "__main__":
    main()
