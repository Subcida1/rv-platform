#!/usr/bin/env python3
"""Give every page the same brand head tags: icons, web manifest, social card.

Idempotent: pages that already carry the brand icon links are skipped, so this
can be re-run after adding a page. Missing anchors raise instead of silently
patching nothing.

Run: python3 scripts/sync-head-brand.py
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import site_constants as C  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent

SKIP_PARTS = {'.git', '.letta', '.claude', 'node_modules', '_data'};
# .letta IS A CHECKOUT BOUNDARY. Letta keeps agent worktrees under .letta/worktrees/, each a
# full copy of this repository, so an unbounded walk reads -- and for a writer, REWRITES --
# another agent's checkout. Added 2026-10-04 across every instrument that walks the tree.
def walked(pattern):
    """Paths matching the pattern inside THIS checkout, and nothing outside it."""
    # RELATIVE parts, not absolute (2026-10-04). Letta worktrees live at
    # <repo>/.letta/worktrees/<name>/, so inside one ".letta" is in the ABSOLUTE path of every
    # file: this filter matched all of them and the scan covered ZERO pages while reporting
    # success. Measured on sync-counts.py, which silently left the homepage saying "37 states"
    # while the data said 48 -- a whole-page-wide edit that did nothing and said it was fine.
    return sorted(p for p in ROOT.rglob(pattern)
                  if not (SKIP_PARTS & set(p.relative_to(ROOT).parts)))
CANON = "https://originrv.com"

# theme-color and the analytics beacon are shared with build-manuals-pages.py,
# which generates the manuals pages: they live in site_constants.py so the two
# scripts cannot disagree. theme-color is normalised on EVERY run, not only when
# the icon block is missing. The old skip-if-branded guard meant a page that was
# already branded kept whatever colour it was born with, which is how all 28
# hand-written pages stayed on the retired rose while the 11 generated ones were
# already #3d7fc2.
from site_constants import THEME_COLOR, THEME_COLOR_DARK, PREPAINT  # noqa: E402

# Every theme-color tag, with or without a media attribute, so a re-run replaces
# rather than stacks them.
THEME_META_RE = re.compile(r'[ \t]*<meta name="theme-color"[^>]*>\n?')
# The pre-paint block, matched by its own unique marker so it can be replaced on a
# re-run and cannot accumulate.
PREPAINT_RE = re.compile(r'[ \t]*<script>\(function\(\)\{try\{var m=localStorage'
                         r'\.getItem\(\'rv-mode\'\).*?</script>\n?', re.S)


def head_indent(html):
    """The indentation the page's own </head> sits at.

    Pages in this tree are not uniformly indented (the hand-written ones nested the
    head one level deeper than the generated ones), so writing a fixed indent put
    the injected lines at a different depth from their neighbours. Reading it from
    the anchor keeps the output tidy on every page without touching the anchor.
    """
    i = html.find("</head>")
    if i == -1:
        return "  "
    ls = html.rfind("\n", 0, i) + 1
    return html[ls:i]


# The analytics beacon, shared with the manuals generator so a generator re-run
# cannot drop it. See scripts/site_constants.py for why the token is public.
BEACON = C.BEACON

ICON_ANCHOR = '<link rel="stylesheet" href="assets/css/style.css">'
# NO SVG FAVICON (2026-11-02). The old icon was a vector the build could draw; the
# supplied mark is a raster set at fixed sizes, and a vector would have to be
# redrawn by hand, which is exactly what T rejected. A browser given an SVG link
# prefers it over these PNGs, so the line has to be gone from every page, not just
# absent from new ones. The strip below runs on every page every time.
ICON_BLOCK = """{ind}<link rel="icon" type="image/png" sizes="32x32" href="assets/img/brand/favicon-32.png">
{ind}<link rel="icon" type="image/png" sizes="16x16" href="assets/img/brand/favicon-16.png">
{ind}<link rel="apple-touch-icon" sizes="180x180" href="assets/img/brand/apple-touch-icon.png">
{ind}<link rel="manifest" href="site.webmanifest">
{ind}<meta name="theme-color" content="{theme}">"""
SVG_ICON_RE = re.compile(r'\n?[ \t]*<link rel="icon" type="image/svg\+xml"[^>]*>')

OG_ANCHOR = '<meta property="og:site_name" content="OriginRV">'
OG_BLOCK = """<meta property="og:image" content="{c}/assets/img/brand/og-default.png">
{ind}<meta property="og:image:width" content="1200">
{ind}<meta property="og:image:height" content="630">
{ind}<meta property="og:image:alt" content="OriginRV">
{ind}<meta name="twitter:image" content="{c}/assets/img/brand/og-default.png">
{ind}<meta name="twitter:image:alt" content="OriginRV">"""

pages = sorted(p for p in walked("*.html") if ".git" not in p.parts)
patched, skipped = [], []

# The beacon goes last in the body, which is where Cloudflare's own setup
# instructions put it, rather than in the head with everything else.
BODY_ANCHOR = "</body>"
# GA4 goes in the head, unlike the beacon. This is the anchor for it, and the tag
# is inserted immediately before it so it cannot displace <base href="/">, which
# verify.py requires to be the first element in head on every page.
HEAD_ANCHOR = "</head>"
# BEACON is C.BEACON, assigned near the top of this file.
#
# It used to be RE-ASSIGNED here as a second copy carrying a "%s" where the token
# belongs, with no .format() call to fill it, so the string contained the literal
# characters %s. Nothing caught it because the injection is guarded by "does this
# page already carry cloudflareinsights", and all 39 pages do, so the branch never
# ran: the first NEW page would have been the one to receive
# data-cf-beacon='{"token": "%s"}' and silently report nothing.
#
# Found 2026-09-22 while adding GA4 to this same injection point. There is one copy
# of the snippet and it lives in scripts/site_constants.py, which is what stops the
# two generators drifting apart. Do not add a second one here.

for page in pages:
    rel = page.relative_to(ROOT)
    html = page.read_text(encoding="utf-8")
    before = html

    # The supplied icon set is raster, so the SVG link is retired: a browser that
    # still sees it prefers the SVG over these PNGs. Strip it wherever it survives,
    # every run, whether or not the page is otherwise branded.
    html = SVG_ICON_RE.sub("", html)

    if "brand/favicon-32.png" not in html:
        if ICON_ANCHOR not in html:
            raise SystemExit("no stylesheet anchor in %s" % rel)
        idx = html.index(ICON_ANCHOR)
        # match whatever indentation the anchor line already carries
        line_start = html.rfind("\n", 0, idx) + 1
        indent = html[line_start:idx]
        html = html.replace(
            ICON_ANCHOR, ICON_ANCHOR + "\n" + ICON_BLOCK.format(ind=indent, theme=THEME_COLOR), 1)

    # Runs on every page every time, deliberately outside the skip-if-branded
    # guard above: a page that already had its icon links kept whatever
    # theme-color it was born with, which is how 28 pages stayed rose.
    #
    # TWO theme-color TAGS, one per mode, each with a media attribute. This is how
    # the address-bar tint follows the theme: a single tag can only name one colour,
    # so night-mode readers got a light-teal bar above a navy page. The media
    # attribute is the OS preference, which is the right signal here -- the address
    # bar is drawn before any script runs, so it cannot consult the stored choice.
    # Where they disagree (reader chose dark on a light OS) the bar is briefly the
    # wrong tint, which is far better than the wrong page colour.
    html, n_theme = THEME_META_RE.subn("", html)
    if n_theme == 0:
        raise SystemExit("no theme-color meta in %s" % rel)
    theme_meta = ('<meta name="theme-color" content="%s" media="(prefers-color-scheme: light)">\n'
                  '%s<meta name="theme-color" content="%s" media="(prefers-color-scheme: dark)">'
                  % (THEME_COLOR, head_indent(html), THEME_COLOR_DARK))
    html = html.replace("</head>", theme_meta + "\n" + head_indent(html) + "</head>", 1)

    # THE PRE-PAINT THEME SCRIPT, last in head so everything else is already parsed
    # and it still runs before the body paints. Removed and re-added every run so a
    # changed copy replaces rather than stacks.
    html = PREPAINT_RE.sub("", html)
    html = html.replace("</head>", PREPAINT + "\n</head>", 1)

    if 'name="robots"' not in html:
        html = html.replace("</head>", C.ROBOTS + "\n</head>", 1)

    if "og-default.png" not in html:
        if OG_ANCHOR not in html:
            raise SystemExit("no og:site_name anchor in %s" % rel)
        line_start = html.rfind("\n", 0, html.index(OG_ANCHOR))
        indent = html[line_start + 1:html.index(OG_ANCHOR)]
        html = html.replace(
            OG_ANCHOR, OG_ANCHOR + "\n" + OG_BLOCK.format(c=CANON, ind=indent), 1)

    # GA4. Strip any previously injected block before writing the current one, so a
    # changed measurement ID replaces rather than stacks. When GA4_ID is empty the
    # builder returns "" and the page is left alone; verify.py then fails the build
    # if any page still carries a tag, so a half-finished removal cannot pass.
    # A tag that already has the current ID stays as it is: the recall lookup customises its tag so
    # a VIN in the address never reaches analytics, and rewriting it removed that (2026-12-23).
    if not (C.GA4_ID and C.GA4_ID in html):
        html = C.GA4_BLOCK_RE.sub("", html)
    if C.GA4_ID and C.GA4_ID not in html:
        if HEAD_ANCHOR not in html:
            raise SystemExit("no </head> in %s" % rel)
        html = html.replace(HEAD_ANCHOR, C.ga4_block("  ") + HEAD_ANCHOR, 1)

    if BEACON and "cloudflareinsights" not in html:
        if BODY_ANCHOR not in html:
            raise SystemExit("no </body> in %s" % rel)
        html = html.replace(BODY_ANCHOR, BEACON + BODY_ANCHOR, 1)

    if html == before:
        skipped.append(rel)
    else:
        page.write_text(html, encoding="utf-8")
        patched.append(rel)

print("  patched %d pages" % len(patched))
for r in patched:
    print("    %s" % r)
if skipped:
    print("  already branded (%d): %s" % (len(skipped), ", ".join(str(s) for s in skipped)))
