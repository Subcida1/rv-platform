"""Draw the model spec tables from _data/rv/specs/*.json. Used by build-spec-page.py, which
puts every maker on /manuals/rv-specs, and by build-brand-hub.py, which links to it.

A new maker needs no change here: add its data file, then run scripts/build-all.sh.
A figure we did not find on the maker's page stays an empty cell. Nothing is worked out or filled in.
"""
import datetime
import json
import re
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
SPECS = ROOT / "_data/rv/specs"

# slug, one RV of that kind, the filter button
TYPES = [("travel-trailer", "Travel trailer", "Travel trailers"),
         ("fifth-wheel", "Fifth wheel", "Fifth wheels"),
         ("toy-hauler", "Toy hauler", "Toy haulers"),
         ("destination", "Destination trailer", "Destination trailers"),
         ("tent-camper", "Tent camper", "Tent campers"),
         ("truck-camper", "Truck camper", "Truck campers"),
         ("class-a", "Class A motorhome", "Class A"),
         ("class-b", "Class B camper van", "Class B vans"),
         ("class-c", "Class C motorhome", "Class C")]
LABEL = {slug: one for slug, one, _ in TYPES}
MOTOR = ("class-a", "class-b", "class-c")
FRIDGE = {"12v": "12 volt", "residential": "Residential", "absorption": "Gas or electric"}
HEATER = {"tankless": "Tankless", "tank": "Tank"}


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;"))


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def load():
    """Every maker's file, by brand name."""
    makers = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(SPECS.glob("*.json"))]
    # a line, or a whole maker, with names but no floorplans yet has nothing to show
    for m in makers:
        m["models"] = [line for line in m["models"] if line["floorplans"]]
    makers = [m for m in makers if m["models"]]
    return sorted(makers, key=lambda m: m["brand"].lower())


def floorplans(makers):
    return sum(len(line["floorplans"]) for m in makers for line in m["models"])


def number(v):
    return "" if v is None else "{:,}".format(int(v) if v == int(v) else v)


def feet(inches):
    total = round(inches)
    return "%d' %d\"" % (total // 12, total % 12)


def day(iso):
    d = datetime.date.fromisoformat(iso)
    return "%s %d, %d" % (d.strftime("%b"), d.day, d.year)


def seen_on(plan):
    """The date the maker's page looked like this: the day we read it, or the date of the saved
    copy we were given instead. None when that copy carries no date. A copy that a later sentence
    says was replaced by a live read does not count."""
    dates = [plan["read"]]
    for sentence in re.split(r"(?<=[.;]) ", plan.get("notes") or ""):
        if re.search(r"earlier (?:stored copy|read)|reread on the live", sentence, re.I):
            continue
        if re.search(r"stored copy with no date", sentence, re.I):
            return None
        dates += re.findall(r"(?:dated|stored) (\d{4}-\d{2}-\d{2})", sentence)
    return min(dates)


def is_old(plan):
    """Any figure on this row came from a copy saved three weeks or more before we read it."""
    seen = seen_on(plan)
    return seen is None or (datetime.date.fromisoformat(plan["read"])
                            - datetime.date.fromisoformat(seen)).days >= 21


def type_label(line):
    # the data says when the maker's page never names the motorhome class
    if line["type"] in MOTOR and "UNVERIFIED" in (line.get("notes") or ""):
        return "Motorhome"
    return LABEL[line["type"]]


# Rows whose notes say a printed figure looks wrong, and what a reader should be told about each.
# The figures are the ones the sentence was written about, so corrected data stops the build here
# instead of leaving an old warning on the page.
DOUBTS = {
    ("heartland-sundance-fifth-wheel", "29RLCS"): (
        {"length_in": 408}, "the overall length is only 3 inches more than the pin to bumper length. "
        "On this line's other floorplans the gap is 7 to 14 inches"),
    ("jayco-jay-flight", "130RDW"): (
        {"gray_gal": 40, "black_gal": 19.9}, "the gray and black tank sizes are the other way round "
        "from the 130BH, 130BHW and 130RD"),
    ("keystone-cougar", "364BHL"): (
        {"hitch_weight_lb": 2331, "cargo_lb": 2331}, "the pin weight and the cargo weight are the "
        "same number, 2,331 lb, so one may be a slip"),
    ("keystone-hideout", "234MLS"): (
        {"shipping_weight_lb": 7220}, "the shipping weight is 7,220 lb, but the 234MLSWE is "
        "about the same length and prints 5,640 lb"),
}


def doubt(line, plan):
    """What looks wrong in the maker's own figures for this floorplan, in words, or None."""
    dry, cargo, gvwr = (plan.get(k) for k in ("dry_weight_lb", "cargo_lb", "gvwr_lb"))
    if line["type"] not in MOTOR and None not in (dry, cargo, gvwr) and abs(dry + cargo - gvwr) > 400:
        return "the cargo weight is %s lb, but the GVWR minus the dry weight is %s lb" % (
            number(cargo), number(gvwr - dry))
    key = (line["id"], plan["floorplan"])
    flagged = re.search(r"check before use|worth a recheck", plan.get("notes") or "")
    if key in DOUBTS:
        figures, words = DOUBTS[key]
        if any(plan.get(k) != v for k, v in figures.items()):
            raise SystemExit("FAIL  %s %s changed in the data: update or remove it in DOUBTS, "
                             "scripts/rv_specs.py" % key)
        return words
    if flagged:
        raise SystemExit("FAIL  the notes on %s %s say to check a figure: say which one in DOUBTS, "
                         "scripts/rv_specs.py, or reword the note" % key)
    return None


def cells(line, plan):
    """One floorplan's figures as (column, text)."""
    notes = plan.get("notes") or ""
    tbd = lambda words: "TBD" if re.search(r"(?:%s)[^.;]* TBD" % words, notes, re.I) else ""
    hitch = {"fifth-wheel": "Pin weight (lb)", "toy-hauler": "Hitch or pin weight (lb)"}.get(line["type"], "Hitch weight (lb)")
    gray, black = number(plan.get("gray_gal")), number(plan.get("black_gal"))
    shared = re.search(r"combined tank printed as (\d+) gal", notes)
    if shared and not gray and not black:
        gray = "%s shared" % shared.group(1)
        black = "with gray"
    if black and re.search(r"cassette toilet", notes, re.I):
        black += " cassette"
    return [
        ("Length", feet(plan["length_in"]) if plan.get("length_in") else ""),
        ("Dry weight (lb)", number(plan.get("dry_weight_lb")) or tbd("dry weight|UVW")),
        ("Shipping weight (lb)", number(plan.get("shipping_weight_lb"))),
        ("GVWR (lb)", number(plan.get("gvwr_lb"))),
        (hitch, number(plan.get("hitch_weight_lb")) or tbd("hitch weight|pin weight")),
        ("Cargo (lb)", number(plan.get("cargo_lb"))),
        ("Sleeps", number(plan.get("sleeps"))),
        ("Fresh water (gal)", number(plan.get("fresh_gal"))),
        ("Gray (gal)", gray),
        ("Black (gal)", black),
        ("Fridge", FRIDGE.get(plan.get("fridge_type"), "")),
        ("Water heater", HEATER.get(plan.get("water_heater_type"), "")),
        ("Chassis and engine", plan.get("chassis") or ""),
    ]


def coverage(line, brand):
    """Say so when the maker sells floorplans this table does not have."""
    have, listed = len(line["floorplans"]), line.get("floorplans_listed")
    if line.get("floorplans_complete"):
        return ""
    if listed and listed > have:
        return " We have %d of the %d floorplans %s lists." % (have, listed, esc(brand))
    return " %s may sell floorplans that are not in this table yet." % esc(brand)


def line_html(line, brand, owner=""):
    plans = sorted(line["floorplans"], key=lambda p: (p.get("length_in") or 9999, p["floorplan"]))
    rows = [(p, dict(cells(line, p))) for p in plans]
    names = [name for name, _ in cells(line, plans[0])]
    columns = [n for n in names if any(row[n] for _, row in rows)]
    year = line.get("model_year")
    lengths = [p["length_in"] for p in plans if p.get("length_in")]
    small = [type_label(line)]
    if year:
        small.append(str(year))
    if lengths:
        low, high = feet(min(lengths)), feet(max(lengths))
        small.append(low if low == high else "%s to %s" % (low, high))
    small.append("%d floorplan%s" % (len(plans), "" if len(plans) == 1 else "s"))

    old = [p for p in plans if is_old(p)]
    if len({seen_on(p) for p in plans}) == 1 and seen_on(plans[0]):
        old = []  # one date for the whole table, so the line below already gives it
    body = []
    for p, row in rows:
        other = re.search(r"shows model year (\d{4})", p.get("notes") or "")
        tag = " <small>%s</small>" % other.group(1) if other and int(other.group(1)) != year else ""
        if p.get("type", line["type"]) != line["type"]:  # a toy hauler sold inside a travel trailer line
            tag += ' <small class="rs-kind">%s</small>' % LABEL[p["type"]]
        body.append('<tr><th scope="row"><a class="link" href="%s" target="_blank" rel="noopener">%s</a>%s%s</th>%s</tr>' % (
            esc(p["src"]), esc(p["floorplan"]), ("*" if doubt(line, p) else "") + ("\u2020" if p in old else ""), tag,
            "".join("<td>%s</td>" % esc(row[c]) for c in columns)))

    host = urlparse(plans[0]["src"]).hostname.removeprefix("www.")
    dates = sorted(seen_on(p) for p in plans if p not in old) \
        or sorted(filter(None, map(seen_on, old))) or sorted(p["read"] for p in plans)
    when = "on " + day(dates[0]) if dates[0] == dates[-1] else "between %s and %s" % (day(dates[0]), day(dates[-1]))
    notes = ["From %s as it stood %s. Tap a floorplan to open its page there.%s"
             % (esc(host), when, coverage(line, brand))]
    if old:
        notes.append("\u2020 Some or all of these figures come from an older saved copy of the maker's page: %s."
                     % ", ".join("%s (%s)" % (esc(p["floorplan"]), day(seen_on(p)) if seen_on(p) else "no date")
                                 for p in old))
    if not year:
        notes.append("We could not confirm a model year for this line from the maker's pages.")
    if "Shipping weight (lb)" in columns:
        notes.append("%s prints a shipping weight here, not a dry weight or a GVWR. "
                     "Do not compare it with another maker's dry weight." % esc(brand))
    if line["type"] in MOTOR and type_label(line) == "Motorhome":
        notes.append("The maker's page does not say which class this is. We list it with %s."
                     % LABEL[line["type"]].rsplit(" ", 1)[0])
    if any(re.search(r"\bWEIGHT\b.*without saying", p.get("notes") or "") for p in plans):
        notes.append("%s prints a weight for these but does not say what kind, so we leave it out."
                     % esc(brand))
    for p in plans:
        if doubt(line, p):
            notes.append("<b>* %s:</b> on the maker's page, %s. We show the figures as printed. "
                         "Ask a dealer which is right." % (esc(p["floorplan"]), doubt(line, p)))
    if not any(p.get("length_in") or p.get("gvwr_lb") or p.get("sleeps") for p in plans):
        notes.append("We could not read lengths, weights or tank sizes from %s, so only "
                     "floorplan names and equipment are here." % esc(host))
    return ('<details class="rs-line" id="%s" data-t="%s" data-s="%s"><summary><h3>%s</h3>'
            '<span class="rs-small">%s</span></summary>'
            '<div class="table-scroll" tabindex="0" role="group" aria-label="%s floorplans">'
            '<table class="rs-table"><thead><tr><th scope="col">Floorplan</th>%s</tr></thead>'
            '<tbody>\n%s\n</tbody></table></div>\n%s'
            '<p class="rs-save"><a class="btn btn-secondary btn-sm" href="/my-rv">Save to My RV</a></p></details>') % (
        esc(line["id"]), line["type"],
        esc(" ".join(filter(None, (brand, line["model"], type_label(line), owner))).lower()),
        esc(line["model"]), ", ".join(esc(s) for s in small),
        esc("%s %s %s" % (brand, line["model"], type_label(line))),
        "".join('<th scope="col">%s</th>' % esc(c) for c in columns),
        "\n".join(body), "".join('<p class="rs-small">%s</p>' % n for n in notes))


def owner_of(maker, makers):
    """The company behind a brand, when a reader may search for the company and we have no
    brand of that name: Forest River for Coachmen. Empty for Thor or Winnebago, which we have."""
    owner = re.search(r"\((.+)\)", maker.get("maker") or "")
    if not owner or any(m["brand"].split()[0] == owner.group(1).split()[0] for m in makers):
        return ""
    return owner.group(1)


def lines_html(maker, owner=""):
    order = [t[0] for t in TYPES]
    lines = sorted(maker["models"], key=lambda x: (order.index(x["type"]), x["model"].lower()))
    return "\n".join(line_html(x, maker["brand"], owner) for x in lines)


def reading_notes(makers):
    """What the columns mean."""
    items = [
        ("Dry weight", "the maker's figure for the RV before you load it. Makers do not all count it the same way."),
        ("GVWR", "the most the RV is allowed to weigh, fully loaded. The label on the RV itself has the figure that counts."),
        ("Hitch or pin weight", "the maker's figure for the weight an unloaded trailer puts on the tow vehicle. Loading the trailer changes it."),
        ("Cargo", "the weight you can add, as the maker prints it. Water you carry counts."),
        ("Fridge and water heater", "what the maker lists. Some come as part of an option package."),
        ("Empty box", "we did not find that figure on the maker's page. TBD means the maker has not given it yet."),
    ]
    return '<ul class="rs-key">%s</ul>' % "".join("<li><b>%s:</b> %s</li>" % x for x in items)


def for_company(name):
    """Makers owned by one company, for a page that covers all its brands (Forest River)."""
    return [m for m in load() if name.lower() in ("%s %s" % (m["brand"], m.get("maker", ""))).lower()]


if __name__ == "__main__":  # python3 scripts/rv_specs.py: the page-date rules still hold
    def row(notes):
        return {"read": "2026-12-26", "notes": notes}
    assert seen_on(row("Length is printed.")) == "2026-12-26"
    assert seen_on(row("The fetch tool served a stored copy of the page dated 2026-10-22. More.")) == "2026-10-22"
    assert seen_on(row("Reread on the live maker page 2026-12-26 (earlier stored copy dated 2026-10-26).")) == "2026-12-26"
    assert seen_on(row("Stored copy with no date.")) is None
    assert is_old(row("a stored copy dated 2026-10-22.")) and not is_old(row("a stored copy dated 2026-12-18."))
    print("rv_specs: page dates ok")
