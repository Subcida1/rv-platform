"""The one row renderer and its shared helpers for the two directory families.

WHY THIS FILE EXISTS. Until now the state builder (`build-listings.py`, `regions_text()`)
and the town builder (`build-town-pages.py`, `rep()`) each hand-wrote the same
`<li class="finder-region-row">` markup, AND each wrote its own phone formatter. A duplicate
renderer has already cost us twice: the town copy skipped the shared `tel_text()` helper and
shipped 5,312 `tel-non-breaking` validation errors across 950 pages, and it left 1,129 rows
rendering a phone as `205-855-0510` on a town page and `(205) 855-0510` on the state page.
A single function removes the class of defect, so this file is imported by both builders and
is the ONLY place the literal class string `finder-region-row` may appear (enforced by a
grep in ci.sh).

CONTRACT. `row_html(...)` is pure: no I/O, no globals mutated. It is called once per listing
per page, so a change here changes every state page and every town page in lockstep.
"""
import hashlib
import html
import re
import site_constants as _consts

# THE TAG DISPLAY MAP (2026-12-05). The listing `g` field holds 654 distinct values across
# the site, many of them the same fact in different words ("RV repair" vs "rv repair",
# "mobile tech" vs "mobile"). Rendering the raw values would print a dozen spellings of one
# idea, so only the values in this map are shown, normalised to one display label each; an
# unmapped value is omitted rather than guessed at. Keys are lower-cased.
TAG_LABELS = {
    "mobile rv repair": "Mobile RV repair", "mobile tech": "Mobile RV repair",
    "mobile": "Mobile RV repair", "mobile service": "Mobile RV repair",
    "mobile only": "Mobile RV repair", "on-site repair": "Mobile RV repair",
    "emergency": "Emergency", "emergency mobile rv repair": "Emergency",
    "roadside": "Roadside", "roadside / chassis": "Roadside",
    "chassis": "Chassis", "engine": "Engine and drivetrain",
    "brakes": "Brakes", "trailer brakes": "Brakes",
    "rv repair": "RV repair", "repair": "RV repair", "rv service": "RV repair",
    "full service": "Full service",
    "appliances": "Appliances", "appliance repair": "Appliances",
    "electrical": "Electrical", "plumbing": "Plumbing", "hvac": "HVAC",
    "propane": "Propane", "lp gas licensed": "Propane",
    "solar": "Solar", "solar installation": "Solar",
    "roof": "Roofs", "roofs": "Roofs", "roof repair": "Roofs",
    "roof sealing": "Roofs", "roof replacement": "Roofs", "roofs only": "Roofs",
    "roof and slide work": "Roofs and slides", "slide-outs": "Slide-outs",
    "slide systems": "Slide-outs", "water damage": "Water damage",
    "inspections": "Inspections", "diagnostics": "Diagnostics",
    "maintenance": "Maintenance", "winterization": "Winterization",
    "collision": "Collision repair", "collision repair": "Collision repair",
    "body shop": "Body work", "body work": "Body work", "body": "Body work",
    "body repair": "Body work", "rv body repair": "Body work",
    "fiberglass": "Fiberglass", "fabrication": "Fabrication",
    "rv dealer": "RV dealer", "dealer": "RV dealer",
    "dealer service": "Dealer service", "dealer service dept": "Dealer service",
    "service center": "Service center", "rv service center": "Service center",
    "shop": "Shop", "rv repair shop": "Shop", "shop and mobile": "Shop and mobile",
    "mobile + in-shop": "Shop and mobile",
    "parts": "Parts", "rv parts": "Parts", "parts store": "Parts",
    "accessories": "Accessories", "upgrades": "Upgrades",
    "generators": "Generators", "tank cleaning": "Tank cleaning",
    "tank hydro jetting": "Tank cleaning", "installations": "Installations",
    "warranty": "Warranty work", "warranty work": "Warranty work",
    "warranty claims": "Warranty work", "warranty repair": "Warranty work",
    "insurance work": "Insurance work", "insurance repair": "Insurance work",
    "renovations": "Renovations", "remodeling": "Renovations",
    "flooring": "Flooring", "aqua-hot": "Aqua-Hot", "aquahot": "Aqua-Hot",
    "motorhomes": "Motorhomes", "trailer repair": "Trailer repair",
    "motorhome performance": "Motorhome performance", "handling": "Handling",
    "sway control": "Sway control", "wood repair": "Wood repair",
    "salvage": "Salvage", "certified technician": "Certified technician",
    "certified techs": "Certified technician", "master certified": "Certified technician",
    "nrtta certified": "Certified technician", "rvda certified": "Certified technician",
    "54-point inspection": "Multi-point inspection",
}


def esc(s):
    return html.escape(str(s), quote=True)


def format_phone(p):
    """(xxx) xxx-xxxx for a 10-digit US number, else the raw value. Shared so both families
    print a number the same way; the town pages previously did not, which is the 1,129-row
    inconsistency this unification fixes."""
    digits = re.sub(r"\D", "", p or "")
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    if len(digits) != 10:
        return p or ""
    return "(%s) %s-%s" % (digits[:3], digits[3:6], digits[6:])


def tel_text(p):
    """A phone number as displayed: the site's one shape, in non-breaking characters.

    With real hyphens the validator fails these rows (tel-non-breaking) and a number can
    break across two lines. The href keeps real hyphens; only the visible text changes.
    """
    return esc(format_phone(p)).replace("-", "&#8209;").replace(" ", "&nbsp;")


def tag_labels_for(row, cap=4):
    """The display chips for a listing's own `g` field, mapped and deduped, capped."""
    out, seen = [], set()
    for tag in (row.get("g") or []):
        label = TAG_LABELS.get((tag or "").strip().lower())
        if not label or label in seen:
            continue
        seen.add(label)
        out.append(label)
        if len(out) >= cap:
            break
    return out


def first_sentence(text):
    """The first sentence of `text`, or "" if there is none. Never cuts mid-sentence, and
    omits a sentence too long to keep the row readable."""
    if not text:
        return ""
    m = re.match(r"(.+?[.!?])(?:\s|$)", text)
    if not m:
        return ""
    s = m.group(1).strip()
    return s if len(s) <= 240 else ""


def _same_opening(a, b, n=4):
    """True when two strings open with the same n words. Four, not three: "Mobile RV repair
    and upgrades" against "Mobile RV repair and upgrade service" matched at three words and
    left a redundant opening on the page, while still not colliding for genuinely different
    openings (a spec that restates its own first sentence shares four words or more)."""
    wa = re.findall(r"[a-z0-9]+", a.lower())[:n]
    wb = re.findall(r"[a-z0-9]+", b.lower())[:n]
    return bool(wa) and wa == wb


def spec_line(row):
    """The description line: the stored `spec` plus the first sentence of the narrative `d`.

    Adventure Technicians shows why the two are not simply concatenated: its `spec` is
    "Mobile RV repair and inspection" and its `d` opens "Mobile RV repair serving Issaquah
    "...", so side by side the row says the same thing twice. When `d`'s first sentence begins
    with the same words as `spec`, the spec is dropped and the first sentence stands alone. A
    row with neither gets no spec element.
    """
    spec = (row.get("spec") or "").strip()
    d = (row.get("d") or "").strip()
    first = first_sentence(d)
    if not first:
        return spec
    if spec and _same_opening(spec, first):
        return first
    if spec:
        return "%s. %s" % (spec.rstrip("."), first)
    return first


def tags_html_for(row, *, local=False, town=None):
    """The chip span: the "Based in <town>" pill on a local row, then up to four service
    tags. A row with nothing true to say gets no element at all."""
    chips = []
    if local and town:
        chips.append('<span class="finder-flag local">Based in %s</span>' % esc(town))
    for label in tag_labels_for(row):
        chips.append('<span class="finder-flag">%s</span>' % esc(label))
    return '<span class="finder-region-tags">%s</span>' % "".join(chips) if chips else ""


STATE_SLUGS = {code.upper(): slug for code, slug in _consts.state_shards().items()}


def name_slug(name):
    """The name half of a listing key, also the profile page's file name. MUST match slug()
    in workers/claim-form.js."""
    s = str(name or "")
    for a, b in (("&amp;", "&"), ("&#39;", "'"), ("&#x27;", "'"), ("&quot;", '"'),
                 ("&lt;", "<"), ("&gt;", ">")):
        s = s.replace(a, b)
    s = s.lower().replace("&", " and ").replace("'", "").replace("\u2019", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def profile_url(row, state):
    return "/business/%s/%s" % (STATE_SLUGS[state.upper()], name_slug(row["n"]))


def contact_buttons(row, state):
    """The profile page's two actions. Lives here so every counter hook has one writer."""
    attrs = 'data-lk="%s" data-lk-st="%s"' % (esc(row["n"]), esc(state))
    tel = re.sub(r"[^0-9+]", "", row["p"])
    out = ['<a class="btn btn-primary btn-lg" href="tel:%s" %s data-lk-kind="tel">Call&nbsp;%s</a>'
           % (esc(tel), attrs, tel_text(row["p"]))]
    if row.get("u"):
        out.append('<a class="btn btn-secondary btn-lg" href="%s" target="_blank" rel="noopener" '
                   '%s data-lk-kind="site">Visit website</a>' % (esc(row["u"]), attrs))
    return '<div class="biz-actions">%s</div>' % "".join(out)


def anchor_for(name, town):
    """The id a search result links to. Hashed, so a business or town name can never put a
    filtered word into our markup; the town keeps two branches of one name apart.
    build-search-index.py imports this so they agree."""
    return "biz-" + hashlib.sha1(("%s|%s" % (name, town)).encode("utf-8")).hexdigest()[:10]


def row_html(row, state, *, type_label, spec_text=None, tags_html="", local=False, anchored=False):
    """One `<li>` for a listing, in the one markup both families share.

    `row` carries the listing record. `state` is the two-letter code used by the click
    counter's hooks. `type_label` is the resolved display label for row["t"]. `spec_text`
    defaults to the computed description. `tags_html` is the pre-built chip span, or "".
    `local` adds the `is-local` modifier; the caller puts the "Based in <town>" pill in
    `tags_html`.
    """
    if spec_text is None:
        spec_text = spec_line(row)
    bits = []
    if row.get("r"):
        bits.append('<span class="finder-flag roadside">Roadside and stuck</span>')
    elif row.get("e"):
        bits.append('<span class="finder-flag">Emergency mobile repair</span>')
    flags = ('<span class="finder-region-flags">%s</span>' % "".join(bits)) if bits else \
        '<span class="finder-region-flags"></span>'
    attrs = 'data-lk="%s" data-lk-st="%s"' % (esc(row["n"]), esc(state))
    name = '<a href="%s">%s</a>' % (profile_url(row, state), esc(row["n"]))
    tel = re.sub(r"[^0-9+]", "", row["p"])
    spec = ('<span class="finder-region-spec">%s</span>' % esc(spec_text)) if spec_text else ""
    cls = "finder-region-row is-local" if local else "finder-region-row"
    anchor = ' id="%s"' % anchor_for(row["n"], row["c"]) if anchored else ""
    return ('<li class="%s"%s>'
            '<span class="finder-region-name">%s</span>'
            '<span class="finder-region-town">%s</span>'
            '<span class="finder-region-type">%s</span>'
            '%s'
            '<a class="finder-region-call" href="tel:%s" %s data-lk-kind="tel">%s</a>'
            '%s'
            '%s'
            '</li>' % (cls, anchor, name, esc(row["c"]), type_label, flags, esc(tel),
                       attrs, tel_text(row["p"]), tags_html, spec))
