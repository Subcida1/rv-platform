#!/usr/bin/env python3
"""check-style.py - enforce the four visual dimensions of _todo/STYLE.md.

Ty, 2026-10-09: "consistency is key here for our visual structure we should develop/enforce
these visual rules." The rules are prose in STYLE.md; this holds the part of them a machine can
check:

  centering  text-align:center is deliberate, so it may only be declared on a known selector
  fading     a gradient may only be declared on a known selector, or named through a token
  sizing     the number of distinct literal font-size values below the token block may not rise
  spacing    the number of distinct literal padding/margin values below the token block may not rise

The last two are a RATCHET, not a target. The file states most sizes and spacings literally, and
STYLE.md explains why collapsing them onto the scales is a deliberate pass rather than a mechanical
one. The ratchet stops the count drifting up in the meantime, and it is lowered by hand each time
the collapse removes some.

  python3 scripts/check-style.py             # check
  python3 scripts/check-style.py --discover  # print every selector each dimension touches today
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "assets" / "css" / "style.css"
src = CSS.read_text(encoding="utf-8")

# The token block is where gradients are DEFINED, so it is exempt from the fading rule. Its end is
# found the same way verify.py's palette check finds it - from the legacy-alias marker - and only
# then are comments stripped, because that marker is itself a comment.
t1 = src.index("\n}\n", src.index("/* ---- LEGACY ALIASES.")) + 3
src_nc = re.sub(r"/\*.*?\*/", " ", src, flags=re.S)
below = re.sub(r"/\*.*?\*/", " ", src[t1:], flags=re.S)


def sel_of(text, pos):
    """The selector owning the declaration at `pos`: the text between the brace that opens its
    rule and the brace or close that ended whatever came before. Returning the text back to the
    previous '{' instead would swallow a multi-line rule's earlier declarations."""
    brace = text.rfind("{", 0, pos)
    if brace < 0:
        return ""
    prev = max(text.rfind("}", 0, brace), text.rfind("{", 0, brace))
    return re.sub(r"\s+", " ", text[prev + 1:brace]).strip()


# ---------------------------------------------------------------------------------------------
# THE ALLOWLISTS. Seeded by `--discover`. A selector here is a decision, not a leftover: if a new
# one appears the check fails, and the person decides whether it belongs rather than the choice
# being made silently by whoever edited the stylesheet last.
# ---------------------------------------------------------------------------------------------
CENTER_OK = {
    '.parts-empty',  # the no-match line, under the centred RV chips
    # ADDED 2026-10-10, at Ty's request, in one pass: the parts hub's system headings, the
    # note under them, and the count under that. "The headings for everything I feel should be
    # centered... We should center all of these titles." Centred headings are already this
    # site's default and the directory hub's region headings were centred the same way on
    # 2026-10-06, so .guide-group carries the rule on the class and the guides hub, which has
    # the same heading for the same job, follows it. The count and the note centre with the
    # heading because a centred heading over a left-aligned line of its own label is the
    # ragged look the change was meant to fix.
    '.guide-group', '.guide-group-note', '.parts-sys-count',
    # ADDED 2026-11-27: the claim card's two intent tabs. A segmented control IS two
    # equal-width labels centred in their own pill; left-aligning one makes the pair read
    # as a button next to a paragraph. Scoped to the span, so the tab is the only thing
    # centred and nothing inside the form moves.
    '.claim-tab span',
    # ADDED 2026-10-26: .az-h, the "All fifty states, A to Z" heading over the new flat list
    # on the directory hub. Centred for the reason above -- it is the same class of heading as
    # .hub-page h2.region-h, which sits a few hundred lines below it on the same page.
    '.az-h',
    '.big-card', '.btn', '.btn-gb', '.center', '.chips-tools .chip,.tool-strip .chip',
    '.deck-sim-note', '.dog-inner', '.empty', '.empty-state', '.hero-inner', '.hstat',
    '.hub-page h2.region-h', '.qty .n', '.sec-head', '.sec-head.center',
    '.state-body', '.to-top', '.wc-out .w-idle', '.wc-out .w-refuse', 'body.is-embed .embed-credit',
    # ADDED 2026-10-13, at Ty's request: the closing line that sits under every guide and tool.
    # "This at the bottom should be centered, always. every page on this one here. or every
    # instance of this 'Something wrong here, or something missing? Tell us. About OriginRV.'"
    '.page-foot',
    # ADDED 2026-11-14: the count line under the rebuilt parts filter ("210 of 210 shown"). It is
    # centred because the controls above it are: Ty, 2026-11-14 -- "center the buttons up top and
    # maybe separate the searchbar and all x of 210 shown to the very top and put the rest of the
    # options on new lines, center them all." A left-aligned count under a centred control block
    # reintroduces the ragged edge the 2026-10-10 pass removed from this page's headings.
    '.parts-count',
    # ADDED 2026-10-14, at Ty's request: the cross-reference note that closes a section by
    # pointing at the guide that owns the detail. Same reason as .page-foot above -- he asked
    # for it centred, and a centred line is a decision that belongs in this list.
    '.crossref-note',
    # ADDED 2026-12-18, at T's request, walking the hubs: "Basically, the headers you're putting at
    # the top of the pages should be centered." The page header that carries the H1, and the
    # directory map panel's H1 on the hub and every state page.
    '.page-intro:has(> h1)', '.dm-panel h1',
}

# FROZEN, NOT ENDORSED. The rule (STYLE.md) is that a gradient marks something that leads
# somewhere or identifies the brand. This set is wider than that - it grew one convenient
# `--grad-soft` at a time and nobody was measuring. It is pinned here so it cannot grow further;
# narrowing it to the rule is a visual pass of its own, and the ratchet comes down as it lands.
# REMOVED 2026-11-24: '.btn-shine::after' and '.btn-gb.btn-shine:hover, .btn-gb.btn-shine:focus-visible'.
# The hover sheen was retired, so neither selector paints a gradient any more.
GRADIENT_OK = {
    '.acct-nav a.active', '.badge-grad', '.badge-soft', '.band-tint', '.band-tint-2',
    '.big-card .ic', '.big-card .num', '.btn-gb',
    '.btn-grad-bg', '.btn-primary', '.btn-primary:hover', '.btn-snow::after',
    '.btn-snow::before', '.calc .out', '.callout', '.card-tag.hot', '.cart-badge', '.cat-card .meta',
    '.cat-card::after', '.cat-ic', '.centerline', '.checks li::before', '.chip.on', '.com-card .ic',
    '.com-card .stat', '.cta', '.deck-card .deck-ic', '.deck-card.live .deck-ic', '.deck-go',
    '.dog-grid', '.drop a:hover', '.eyebrow', '.foot-brand .logo-name .rv', '.grad-text',
    '.grand', '.guide-ic', '.guide-tab.active', '.hero h1 .grad', '.hero-bg', '.hero-grid',
    '.howto-num', '.hub-page .card.tint', '.listing-ic', '.logo-mark', '.logo-name .rv',
    '.man-facets .chip.on', '.page-head', '.phone-bar i', '.phone-card .mini', '.phone-screen',
    '.prose .card.note', '.prose .card.tint', '.quote .grad', '.quote-by .avatar',
    '.rate-total .n', '.rating .pill', '.route-card', '.scale-card .rc-ic', '.seller .sav',
    '.srch-ring', '.svc li::before', '.tabs-auth button.on', '.tech-avatar', '.ticks li::before',
    '.tool-strip .tchip b', '.tool-viz .viz-total', '.w-live', '.w-total b',
    # Tools hub grid (2026-11-13). Both paint --grad-soft-2, the same soft wash
    # already allowlisted on .guide-ic and .cat-ic, in the same role: a quiet
    # background that marks the icon slot and the trust line as identity, not as a
    # call to action. The gradient is not the affordance -- the whole tile is.
    '.t-ic', '.t-trust',
    # Mobile shelf tile (2026-11-14). The mobile-only image slot at the top of a
    # shelf tile, which is the SAME slot as the allowlisted .guide-ic above, just
    # written with the descendant path the mobile block needs so it can beat the
    # desktop rule without !important. Same --grad-soft wash, same role: it marks
    # the picture slot as identity, not as an action.
    '.guide-grid .guide-card .guide-ic, .sys-grid.parts-grid .sys-card .sys-head',
    # The photo scrim. A functional gradient, not a decorative one: it is the
    # controlled darkening that keeps a label or an arrow legible over a
    # photograph (T, 2026-11-14 -- "make sure the overlays over any imagery
    # good"). White ink vanishes on a bright photo and dark ink on a dark one, so
    # the scrim is the guarantee, drawn under the ink whatever the image does. It
    # has no colour of its own and is invisible until an image sits under it.
    '.guide-grid .guide-card .guide-ic::after, .sys-grid.parts-grid .sys-card .sys-head::after',
    # The page header's full-bleed fill (2026-12-08, T: "make this whole area white up
    # until the navbar"). Not a visible gradient: conic-gradient(var(--head-bg) 0 0) is
    # ONE flat color, used as a border-image because a border-image outset is the only
    # way to paint the header edge to edge from inside a .wrap without taking space or
    # clipping the header's own dropdown (the directory search). Nothing fades.
    '.page-intro',
}

# Ratchets - the count today, from `--discover`. Lower them by hand as the collapse lands.
SIZE_CEILING = 30
# RAISED 54 -> 55 ON 2026-10-09, deliberately. The guides index and the parts hub gained a
# sticky jump bar, and an in-page anchor has to clear BOTH the sticky header (86px) and the
# bar itself. 88px and 90px were the only nearby values already in the scale and neither
# clears the bar, so the heading would land underneath it.
# RAISED 55 -> 56 THE SAME DAY, same feature. The parts bar carries nine systems and wraps
# to two rows (126px) where the guides bar's six fit on one (81px), so .parts-sys needs
# 210px against .guide-group's 150px. Measured, not guessed: at 150px the parts heading
# landed 43px under the bar. Both values are named here rather than hidden.
# RAISED 56 -> 57 ON 2026-11-02, same third-value-in-a-series reason. The navbar went
# 66px -> 84px because T's supplied lockup is 240x308 and the wordmark inside the chevron
# stops being legible below 72px (measured on white at 1x, 48/60/72/84/96). Every anchor
# offset that clears the bar moved with it: 150 -> 168 for .guide-group, 210 -> 228 for
# .parts-sys, and 90 -> 108 for the generic [id] target (90 is still used elsewhere, so
# it stays in the count). That is 150 and 210 out, 108, 168 and 228 in, so the
# set is one larger. The values are measured against the new bar, not chosen from a menu.
# RAISED 57 -> 58 ON 2026-11-27, same reason, and this scale counts a responsive value
# exactly as the type scale above already does: that ratchet carries 16 clamp() font sizes
# as literals, so treating a clamp() as "not a literal" here would make the two scales
# disagree on the same question. The new value is the tool page's card padding,
# clamp(14px,4.6vw,20px) - a fluid expression, not a fixed step, tracking the same
# app-like card the towing calculator uses. 14px and 20px are its own bounds and land on
# the space scale (--space-4 and --space-5), so this is one fluid value, not drift.
# 58 -> 60, 2026-12-08: 272px clears the 240px parts sidebar plus its 32px gap, and 96px is the
# scroll-margin that lands a jumped-to guide heading under the sticky nav. Both are layout offsets.
SPACE_CEILING = 60


def collect_centers():
    return {sel_of(src_nc, m.start()) for m in re.finditer(r"text-align:\s*center", src_nc)}


def collect_gradients():
    sels = {sel_of(below, m.start()) for m in re.finditer(r"gradient\(", below)}
    sels |= {sel_of(below, m.start())
             for m in re.finditer(r"var\(--[a-z0-9-]*grad[a-z0-9-]*\)", below)}
    sels.discard("")
    return sels


def literal_sizes():
    out = set()
    for m in re.finditer(r"font-size:\s*([^;}]+)", below):
        v = m.group(1).strip()
        if not v.startswith("var("):
            out.add(v)
    return out


def literal_spaces():
    """Distinct LITERAL spacing values below the token block.

    A value built from the token scale is not a literal, and counting it as one is
    what made this ratchet fire on a change that moved TOWARD the scale. Measured
    2026-10-29: a homepage rewrite using only var(--space-N) added eleven "literals"
    to this count (var(--space-1) through var(--space-6) and four shorthand
    combinations), which is the opposite of the drift the ceiling exists to catch.
    literal_sizes() already skips anything starting with var( for exactly this
    reason; this now does the same, and the two ratchets finally agree on what a
    literal is.

    A value that merely CONTAINS a var() is still inspected for its literal parts,
    so `padding:0 var(--space-5)` contributes the var (skipped) and nothing else,
    and a hardcoded `13px 18px` is still counted in full.
    """
    out = set()
    for m in re.finditer(r"(?:padding|margin)(?:-(?:top|right|bottom|left))?:\s*([^;}]+)", below):
        v = m.group(1).strip()
        for part in v.split():
            if part in ("0", "auto"):
                continue
            if part.startswith("var("):
                continue
            out.add(part)
    return out


centers = collect_centers()
grads = collect_gradients()
sizes = literal_sizes()
spaces = literal_spaces()

if "--discover" in sys.argv:
    for name, vals in (("CENTER_OK", centers), ("GRADIENT_OK", grads)):
        print("%s = {" % name)
        for s in sorted(vals):
            print("    %r," % s)
        print("}")
    print("SIZE_CEILING =", len(sizes))
    print("SPACE_CEILING =", len(spaces))
    sys.exit(0)

fails = []

print("\n=== centering is a deliberate decision, not a default ===")
bad = sorted(s for s in centers if s not in CENTER_OK)
if bad:
    for s in bad[:12]:
        print("  %s declares text-align:center and is not in CENTER_OK" % s)
    fails.append("centering allowlist")
else:
    print("  %d selectors center text, all of them known" % len(centers))

print("\n=== a gradient is only where it leads someone, or marks identity ===")
bad = sorted(s for s in grads if s not in GRADIENT_OK)
if bad:
    for s in bad[:12]:
        print("  %s paints a gradient and is not in GRADIENT_OK" % s)
    fails.append("gradient allowlist")
else:
    print("  %d selectors paint a gradient, all of them known" % len(grads))

print("\n=== the type scale is not drifting ===")
if len(sizes) > SIZE_CEILING:
    print("  %d distinct literal font sizes, ceiling %d - collapse some, or raise the ceiling on purpose"
          % (len(sizes), SIZE_CEILING))
    for s in sorted(sizes):
        print("      " + s)
    fails.append("type scale ratchet")
else:
    print("  %d distinct literal font sizes (ceiling %d, %d of headroom)"
          % (len(sizes), SIZE_CEILING, SIZE_CEILING - len(sizes)))

print("\n=== the space scale is not drifting ===")
if len(spaces) > SPACE_CEILING:
    print("  %d distinct literal spacing values, ceiling %d" % (len(spaces), SPACE_CEILING))
    fails.append("space scale ratchet")
else:
    print("  %d distinct literal spacing values (ceiling %d, %d of headroom)"
          % (len(spaces), SPACE_CEILING, SPACE_CEILING - len(spaces)))

if fails:
    print("\ncheck-style: FAILED - " + ", ".join(fails))
    sys.exit(1)
print("\ncheck-style: all four dimensions hold")
