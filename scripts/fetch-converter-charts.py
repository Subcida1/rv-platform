#!/usr/bin/env python3
"""Build the converter supersession record from the makers' own cross-reference charts.

WHY THIS FILE EXISTS. The value of a supersession index is that the mapping is the MAKER's, not ours, and
that every row can be traced to the chart it came from. So this reads the charts and writes them out with
the source URL on every row, and the tool renders only what is in here.

WHAT IT READS, AND HOW. Two of the three charts are four-column HTML tables where a cell cannot be
mis-read, so they are parsed automatically:
  - Progressive Dynamics: "Your Current Model | Style | For Lead Acid or AGM | For LiFePo4" (69 rows)
  - PowerMax: "Manufacturer | Part Number | Description | PowerMax Replacement" (40 rows)
WFCO's chart is a PDF whose columns are laid out side by side and wrap across the page. Pairing its rows
by whitespace produces plausible-looking but possibly WRONG part numbers, so it is NOT parsed. The whole
crossover page is TRANSCRIBED below, checked column by column against the text extraction and the
rendered page image. Progressive Dynamics' PD4600 page and Parallax's replacement guide are short, so
their rows are transcribed too.

Outputs: _data/converters.json

Run: python3 scripts/fetch-converter-charts.py
"""
import html
import json
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/131.0.0.0 Safari/537.36")

PD_URL = "https://www.progressivedyn.com/converter-cross-reference-guide/"
PM_URL = "https://powermaxconverters.com/comparison/"
WFCO_URL = "https://www.wfcotech.com/wp-content/uploads/2022/04/2022TorqueChart.pdf"
PD4600_URL = "https://www.progressivedyn.com/pd4600-converter/"
PARALLAX_URL = "https://parallaxpower.com/extras/aftermarket-information/"

SOURCES = {
    "pd": {"title": "Progressive Dynamics, converter cross-reference guide", "url": PD_URL,
           "kind": "maker cross-reference chart", "parsed": True},
    "powermax": {"title": "PowerMax Converters, replacement comparison", "url": PM_URL,
                 "kind": "maker cross-reference chart", "parsed": True},
    "wfco": {"title": "WFCO, Torque Chart replacement crossover", "url": WFCO_URL,
             "kind": "maker cross-reference chart", "parsed": False,
             "covers": ["Magnetek", "Parallax", "Progressive Dynamics", "Iota", "Furrion", "PowerMax",
                        "Go Power", "Xantrex", "Magnum", "Precision Circuits", "Intellitec"],
             "transcribed": "the whole crossover page (WFCO_TRANSCRIBED below)",
             "why_not_parsed": ("Its columns sit side by side across the page and wrap, so pairing its "
                                "rows by whitespace risks producing a wrong part number.")},
    "pd4600": {"title": "Progressive Dynamics, PD4600 replacement converters", "url": PD4600_URL,
               "kind": "maker product page", "parsed": False},
    "parallax": {"title": "Parallax, replacement reference guide", "url": PARALLAX_URL,
                 "kind": "maker replacement guide", "parsed": False},
    "parallax3200": {"title": "Parallax, 3200 Series replacement considerations (PDF)",
                     "url": "https://parallaxpower.com/extras/archived-tech-docs/",
                     "kind": "maker technical paper", "parsed": False},
    "parallaxru": {"title": "Parallax, RU Series replacement units",
                   "url": "https://parallaxpower.com/product-category/replacement-units-upgrades/",
                   "kind": "maker product page", "parsed": False},
}

# ---- WFCO's crossover page, transcribed (2022 chart, page 2) -------------------------------------
# (old maker, [old models], WFCO part), in the chart's own columns. Two oddities are handled by hand:
# the chart prints "PD4635V\\" with a stray backslash, and it lists Magnum "DLS-30", which is an Iota
# number and looks like a misprint, so that row is left out.
WFCO_TRANSCRIBED = [(maker, m.strip(), part) for maker, models, part in [
    ("Magnetek", "6712", "WF-8712"), ("Magnetek", "6720", "WF-8725-AD"),
    ("Magnetek", "6335", "WF-8935-AD"), ("Magnetek", "6345|7345", "WF-8945-AD"),
    ("Magnetek", "6355|7355", "WF-8955-AD"), ("Magnetek", "7240X", "WF-9835-AD"),
    ("Magnetek", "7255X", "WF-9855-AD"), ("Magnetek", "6345|7345", "WF-8945-AD-REP"),
    ("Magnetek", "6355|7355", "WF-8955-AD-REP"),
    ("Furrion", "F30-ATS", "T-30"), ("Furrion", "F50-ATS", "T-57R"),
    ("PowerMax", "PPC-35", "WF-8935-AD"), ("PowerMax", "PPC-45", "WF-8945-AD"),
    ("PowerMax", "PPC-55", "WF-8955-AD"), ("PowerMax", "PPC-75", "WF-8975-AD"),
    ("PowerMax", "PM3-35|PM4-35", "WF-9835-AD"), ("PowerMax", "PM3-45|PM4-45", "WF-9845-AD"),
    ("PowerMax", "PM3-55|PM4-55", "WF-9855-AD"), ("PowerMax", "PM3-65|PM4-65", "WF-9865-AD"),
    ("PowerMax", "PM3-75|PM4-75", "WF-9875-AD"), ("PowerMax", "PM3-100 PFC", "WF-68100-AD"),
    ("PowerMax", "PMTS-30", "T-30"), ("PowerMax", "PMTS-50", "T-57R"),
    ("PowerMax", "PM3-35-MBA", "WF-8935-AD-MBA"), ("PowerMax", "PM3-45-MBA", "WF-8945-AD-MBA"),
    ("PowerMax", "PM3-55-MBA", "WF-8955-AD-MBA"), ("PowerMax", "PM3-75-MBA", "WF-8975-AD-MBA"),
    ("Parallax", "6730", "WF-8735-AD"), ("Parallax", "7335", "WF-8935-AD"),
    ("Parallax", "7345|7145|6345|8345", "WF-8945-AD"),
    ("Parallax", "7355|7155|6355|8355|5355", "WF-8955-AD"),
    ("Parallax", "5365|8365", "WF-8965-AD"), ("Parallax", "5375|8375", "WF-8975-AD"),
    ("Parallax", "7340|7440|4435", "WF-9835-AD"), ("Parallax", "7445|4445", "WF-9845-AD"),
    ("Parallax", "7455|4455", "WF-9855-AD"), ("Parallax", "7465|5465", "WF-9865-AD"),
    ("Parallax", "5475", "WF-9875-AD"), ("Parallax", "5490", "WF-68100-AD"),
    ("Parallax", "ATS30|ATS301", "T-30"), ("Parallax", "ATS501|ATS503", "T-57R"),
    ("Parallax", "7145", "WF-8945-MBA"), ("Parallax", "7155", "WF-8955-MBA"),
    ("Go Power", "GPC-35-MAX", "WF-9835-AD"), ("Go Power", "GPC-45-MAX", "WF-9845-AD"),
    ("Go Power", "GPC-55-MAX", "WF-9855-AD"), ("Go Power", "GPC-75-MAX", "WF-9875-AD"),
    ("Go Power", "GPC-100-MAX", "WF-68100-AD"), ("Go Power", "TS-30", "T-30"),
    ("Go Power", "TS-50", "T-57R"), ("Go Power", "GP-ISW1000", "WF-5110RS"),
    ("Go Power", "GP-ISW2000", "WF-5220"),
    ("Progressive Dynamics", "PD4045", "WF-8540-AD"), ("Progressive Dynamics", "PD4060", "WF-8560-AD"),
    ("Progressive Dynamics", "PD4135", "WF-8735-AD"), ("Progressive Dynamics", "PD4045|PD4135", "WF-8740-AD"),
    ("Progressive Dynamics", "PD9260-230", "WF-8855E"), ("Progressive Dynamics", "PD4545", "WF-9540-AD"),
    ("Progressive Dynamics", "PD4560", "WF-9560-AD"), ("Progressive Dynamics", "PD4575", "WF-9580-AD"),
    ("Progressive Dynamics", "PD9130|PD9140A|PD9230|PD9240", "WF-9835-AD"),
    ("Progressive Dynamics", "PD9140/45A|PD9240|PD9245", "WF-9845-AD"),
    ("Progressive Dynamics", "PD9160A|PD9260", "WF-9855-AD"),
    ("Progressive Dynamics", "PD9160A|PD9260|PD9270", "WF-9865-AD"),
    ("Progressive Dynamics", "PD9170A|PD9180A|PD9270|PD9280", "WF-9875-AD"),
    ("Progressive Dynamics", "PD9180A|PD9280", "WF-68100-AD"),
    ("Progressive Dynamics", "PD5110010|PD5110610", "T-30"),
    ("Progressive Dynamics", "PDS5121010|PD52|PD52DCS|PD52S", "T-57R"),
    ("Progressive Dynamics", "PD4635V", "WF-8935-AD-MBA"),
    ("Xantrex", "PROwatt SW-1800|Freedom X 2000", "WF-5220"),
    ("Xantrex", "PROwatt SW-900|Freedom X 1000", "WF-5110RS"),
    ("Iota", "DLS-240-55", "WF-8855E"), ("Iota", "DLS-30|DLS-30-X", "WF-9835-AD"),
    ("Iota", "DLS-45|DLS-45-X", "WF-9845-AD"), ("Iota", "DLS-55|DLS-55-X", "WF-9855-AD"),
    ("Iota", "DLS-75|DLS-75-X", "WF-9875-AD"), ("Iota", "DLS-90|DLS-90-X", "WF-68100-AD"),
    ("Iota", "ITS-30R", "T-30"), ("Iota", "ITS-50R", "T-57R"),
    ("Magnum", "CSW1012", "WF-5110RS"),
    ("Precision Circuits", "00-10031-000", "EM-20"), ("Intellitec", "AESS", "EM-20"),
] for m in models.split("|")]

# WFCO's models, from page 1 of the same PDF: (model, amps, size W x H x D in inches).
WFCO_CURRENT = {
    "box": [("WF-9835-AD", 35, "4 5/8 x 4 x 7 1/2"), ("WF-9845-AD", 45, "4 3/4 x 4 x 8 3/4"),
            ("WF-9855-AD", 55, "4 3/4 x 4 x 8 3/4"), ("WF-9865-AD", 65, "5 1/8 x 4 x 10 1/4"),
            ("WF-9875-AD", 75, "5 1/8 x 4 x 10 1/4"), ("WF-68100-AD", 100, "7 5/8 x 4 x 12 11/16")],
    "panel": [("WF-8712", 12, "10 7/16 x 6 1/8 x 3 3/4"), ("WF-8725-AD", 25, "10 7/16 x 6 1/8 x 3 3/4"),
              ("WF-8735-AD", 35, "10 3/8 x 6 7/8 x 4 5/16"), ("WF-8740-AD", 40, "10 3/8 x 6 7/8 x 4 5/16"),
              ("WF-8935-AD", 35, "12 3/16 x 10 7/8 x 7 1/4"), ("WF-8945-AD", 45, "12 3/16 x 10 7/8 x 7 1/4"),
              ("WF-8955-AD", 55, "12 3/16 x 10 7/8 x 7 1/4"), ("WF-8540-AD", 40, "7 7/8 x 11 1/4 x 7 3/8"),
              ("WF-8560-AD", 60, "7 7/8 x 11 1/4 x 7 3/8"), ("WF-9540-AD", 40, "10 1/8 x 13 1/16 x 8 5/8"),
              ("WF-9560-AD", 60, "10 1/8 x 13 1/16 x 8 5/8"), ("WF-9580-AD", 80, "10 1/8 x 13 1/16 x 8 5/8")],
}

# What WFCO's part numbers are when they are not converters.
WFCO_KINDS = (("T-", "Transfer switch"), ("WF-5", "Inverter"), ("EM-", "Energy management unit"))

# ---- Progressive Dynamics' PD4600 page: (old maker, [old models], PD part) ------------------------
PD4600_TRANSCRIBED = [(maker, m, part) for maker, models, part in [
    ("Parallax", "6336", "PD4635V"), ("Magnetek", "6336", "PD4635V"), ("WFCO", "WF-8935", "PD4635V"),
    ("Parallax", "6345|7345|8345", "PD4645V"), ("Magnetek", "6345", "PD4645V"),
    ("WFCO", "WF-8945", "PD4645V"),
    ("Parallax", "6355|7355|8355|7155", "PD4655V"), ("Magnetek", "6355", "PD4655V"),
    ("WFCO", "WF-8955", "PD4655V"),
] for m in models.split("|")]

# ---- Parallax's own guide: (old model, Parallax part, fit note) -----------------------------------
DEEPER = "its lower section is 2 inches deeper, so check the space first"
MIXED = "35 amps; the guide lists the old one as both 30 and 40 amps, so check your label"
PARALLAX_TRANSCRIBED = [
    ("7330", "4435", ""), ("7430", "4435", ""), ("7340", "4435", MIXED), ("7440", "4435", MIXED),
    ("555", "5355", DEEPER), ("555R", "5355R", DEEPER), ("7345", "8345", DEEPER),
    ("7355", "8355", DEEPER), ("7345R", "8345R", DEEPER), ("7355R", "8355R", DEEPER),
    ("7345RU", "45TCRU", ""), ("7355RU", "55TCRU", ""),
]


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def cell(fragment):
    t = re.sub(r"(?i)<br\s*/?>", " ", fragment)
    t = html.unescape(re.sub(r"<[^>]+>", "", t))
    return re.sub(r"\s+", " ", t).strip()


def rows_of(table_html):
    out = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table_html, re.S):
        cells = [cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
        if cells:
            out.append(cells)
    return out


# A maker's name is usually the first word(s) of the "current model" cell. Splitting it off is what lets
# a reader type "7355" and find "Parallax 7355", so it matters. These are the makers the charts name.
KNOWN_MAKERS = ["Progressive Dynamics", "Powermax", "PowerMax", "Parallax", "Magnetek", "WFCO", "Iota",
                "Furrion", "Go Power", "Xantrex", "Magnum", "Precision Circuits", "Intellitec",
                "Todd Engineering", "Elixir", "Centurion", "B-W", "Litton", "Newmar", "American",
                "Phillips", "Luminex", "Systems Monitor", "Atwood", "PD"]


def split_maker(text):
    """'Parallax 7355' -> ('Parallax', '7355'). 'PD9200 Series' -> ('Progressive Dynamics', 'PD9200')."""
    t = text.strip()
    for m in KNOWN_MAKERS:
        if t.lower().startswith(m.lower()):
            rest = t[len(m):].strip(" -–")
            name = "Progressive Dynamics" if m in ("Progressive Dynamics", "PD") else (
                   "PowerMax" if m.lower() == "powermax" else m)
            return name, rest or t
    if re.match(r"^PD\d", t):
        return "Progressive Dynamics", t
    if re.match(r"^WF-", t):
        return "WFCO", t
    return "", t


def tidy_part(part):
    """Strip a trailing note off a part number, and keep the note. 'PD9380V (*20 AMP PLUG)' ->
    ('PD9380V', '*20 AMP PLUG'). The charts put fitting notes in the same cell as the number."""
    p = part.strip()
    note = ""
    m = re.search(r"\(([^)]+)\)", p)
    if m:
        note = m.group(1).strip()
        p = (p[:m.start()] + " " + p[m.end():]).strip()
    m2 = re.match(r"^([A-Za-z0-9][A-Za-z0-9./-]*)\b\s*(.*)$", p)
    if m2:
        p, extra = m2.group(1), m2.group(2).strip()
        if extra and not note:
            note = extra
    return p, note


def build():
    records = {}

    def add(old_maker, old_model, new_maker, new_part, kind, source, battery="", note=""):
        if old_maker == "Parallax" and old_model == "53753":
            note = "; ".join(x for x in (note, "the chart prints this number as 53753, likely 5375") if x)
        if source == "wfco" and old_maker == "Parallax" and old_model in ("5355", "5365", "5375"):
            note = "yours is 50 amp service, so check this one is rated for 50 amp service"
        part, note2 = tidy_part(new_part) if new_part else ("", "")
        if not part and not (note or note2):
            return
        key = (old_maker + " " + old_model).strip()
        rec = records.setdefault(key, {
            "old_maker": old_maker, "old_model": old_model, "kind": kind, "replacements": []})
        if not rec["kind"] and kind:
            rec["kind"] = kind
        rec["replacements"].append({
            "source": source, "maker": new_maker, "part": part, "battery": battery,
            "note": "; ".join(x for x in (note, note2) if x)})

    # ---- Progressive Dynamics: legacy -> PD, in two columns (lead/AGM and lithium) ----
    pd_html = fetch(PD_URL).decode("utf-8", "replace")
    pd_rows = rows_of(pd_html)
    pd_n = 0
    for r in pd_rows:
        if len(r) < 4 or not r[0] or "Current Model" in r[0]:
            continue
        maker, model = split_maker(r[0])
        style = r[1].strip()
        add(maker, model, "Progressive Dynamics", r[2], style, "pd", "lead acid or AGM")
        # The lithium column is sometimes a bare part number and sometimes the number with the chart's
        # own words after it, so the leading token is taken and the rest kept as a note.
        lith = r[3].strip()
        if lith:
            tok = re.match(r"^([A-Za-z0-9][A-Za-z0-9./-]*)", lith)
            part = tok.group(1) if tok else ""
            note = lith[len(part):].strip(" -")
            if part.startswith("PDPD"):
                # PD's own page prints this one cell doubled. Read as PD9330 and say so rather than
                # passing a string no reader could use.
                part, note = part[2:], "(the chart prints this cell doubled)"
            # The chart repeats its own column heading inside some cells ("Flooded AGM Lithium"), which
            # is not a note about the part. Strip that filler so a note means something.
            note = re.sub(r"(?i)\b(flooded\s+)?(la\s+)?agm\s+lithium\b", " ", note)
            note = re.sub(r"(?i)\blithium\s*ion\b", " ", note)
            note = re.sub(r"\s+", " ", note).strip(" ,;")
            if note and re.fullmatch(r"[\d\s]+", note):
                note = ""   # the tail of a doubled cell, e.g. "9330 Flooded AGM"
            if re.match(r"^PD\d", part):
                add(maker, model, "Progressive Dynamics", part, style, "pd", "lithium", note)
            elif lith:
                # Not a part number at all ("12 Volt LA AGM Lithium"), so it is recorded as the chart's
                # own wording rather than turned into one.
                add(maker, model, "Progressive Dynamics", "", style, "pd", "lithium",
                    "the chart says: " + lith)
        pd_n += 1
    print("Progressive Dynamics rows parsed:", pd_n)

    # ---- PowerMax: named maker + part -> PM3/PM4 ----
    pm_html = fetch(PM_URL).decode("utf-8", "replace")
    pm_n = 0
    for r in rows_of(pm_html):
        if len(r) < 4 or not r[0] or r[0].strip().lower() == "manufacturer":
            continue
        maker = r[0].strip()
        if maker.lower().startswith("progessive"):
            maker = "Progressive Dynamics"
        kind = r[2].strip()
        add(maker, r[1].strip(), "PowerMax", r[3], kind, "powermax")
        pm_n += 1
    print("PowerMax rows parsed:", pm_n)

    # ---- the transcribed rows (see the tables above) ----
    for old_maker, old_model, part in WFCO_TRANSCRIBED:
        kind = next((k for pre, k in WFCO_KINDS if part.startswith(pre)), "")
        add(old_maker, old_model, "WFCO", part, kind, "wfco")
    for old_maker, old_model, part in PD4600_TRANSCRIBED:
        add(old_maker, old_model, "Progressive Dynamics", part, "", "pd4600",
            note="not for the 7155RVP" if old_model == "7155" else "")
    for old_model, part, note in PARALLAX_TRANSCRIBED:
        add("Parallax", old_model, "Parallax", part, "", "parallax", note=note)
    print("rows transcribed by hand:", len(WFCO_TRANSCRIBED), "WFCO,",
          len(PD4600_TRANSCRIBED), "PD4600,", len(PARALLAX_TRANSCRIBED), "Parallax")

    # The same part can appear in both charts. Keep both replacements but one entry per old model.
    out = []
    for rec in records.values():
        seen, reps = set(), []
        for r in rec["replacements"]:
            k = (r["source"], r["maker"], r["part"], r["battery"])
            if k in seen:
                continue
            seen.add(k)
            reps.append(r)
        rec["replacements"] = reps
        out.append(rec)
    out.sort(key=lambda r: (r["old_maker"], r["old_model"]))

    record = {
        "note": ("Converter and power-center supersessions, taken from the makers' own published "
                 "cross-reference charts and traceable to the chart each row came from. Built by "
                 "scripts/fetch-converter-charts.py; do not edit by hand."),
        "fetched": __import__("datetime").date.today().isoformat(),
        "sources": SOURCES,
        "coverage": ("Progressive Dynamics' and PowerMax's charts are read automatically. WFCO's "
                     "chart, Progressive Dynamics' PD4600 page and Parallax's replacement guide are "
                     "copied in by hand. A model none of them name is not listed here."),
        "current": {"source": "wfco", **WFCO_CURRENT},
        "records": out,
    }
    (ROOT / "_data" / "converters.json").write_text(
        json.dumps(record, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    # The browser mirror. The tool reads `window.RV_CONVERTERS`, generated here from the record so the
    # two cannot drift; scripts/test-converter-finder.js holds the tool, this file and the record to the
    # same rows.
    mirror = ("/* Generated by scripts/fetch-converter-charts.py from the makers' own cross-reference\n"
              " * charts. Do not edit by hand. %d old models, %d replacements.\n"
              " * See the record's `coverage` note. */\n"
              "window.RV_CONVERTERS = %s;\n"
              % (len(out), sum(len(r["replacements"]) for r in out),
                 json.dumps(record, ensure_ascii=False, separators=(",", ":"))))
    (ROOT / "assets" / "js" / "converters.js").write_text(mirror, encoding="utf-8")

    print("wrote _data/converters.json:", len(out), "old models,",
          sum(len(r["replacements"]) for r in out), "replacements")
    print("wrote assets/js/converters.js (the browser mirror)")
    return 0


if __name__ == "__main__":
    sys.exit(build())
