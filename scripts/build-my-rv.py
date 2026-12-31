#!/usr/bin/env python3
"""Build the data behind /my-rv: assets/js/myrvdata.js from _data/manuals.json, the checklists and
the names in _data/rv/specs, and assets/js/myrvspecs.js, the floorplan figures from _data/rv/specs.

Run: python3 scripts/build-my-rv.py          write
     python3 scripts/build-my-rv.py --check  fail if the file is stale
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "js" / "myrvdata.js"
OUT_SPECS = ROOT / "assets" / "js" / "myrvspecs.js"
OUT_DEFAULTS = OUT_SPECS.with_name("rvdefaults.js")
sys.path.insert(0, str(ROOT / "scripts"))
import rv_specs as S  # noqa: E402

# The manual list spells this one wrong, and a recall search under the wrong name finds nothing.
RENAME = {("Jayco", "Grayhawk"): "Greyhawk"}

# The few jobs shown first, by checklist step id. A missing id stops the build.
CORE = {
    "monthly": ["alarms", "hoses", "tires", "furnace", "gfci"],
    "quarterly": ["seals", "brakes"],
    "yearly": ["propane", "bearings", "tpro", "cyl"],
}


def load(name):
    return json.loads((ROOT / "_data" / name).read_text(encoding="utf-8"))


def years(text):
    """The years a reader can use. The manual list also keeps notes to ourselves in this field."""
    span = re.match(r"\d{4}(?:-\d{4})?", text or "")
    if not span:
        return ""
    return span.group(0) + (", with gaps" if re.search(r"\bgaps?\b", text) else "")


def squash(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def make_of(brand, brands):
    """The manual list's name for a maker in the spec data: "Alliance" is "Alliance RV" there."""
    want = squash(brand)
    return next((b for b in brands if squash(b) in (want, want + "rv")), brand)


def specs(models, urls):
    """One entry per model line on /manuals/rv-specs, same cells. Adds to models any line the
    manual list does not have, so everything on the specs page can be saved."""
    brands = sorted({m[0] for m in models})
    lines = {}
    for maker in S.load():
        mk = make_of(maker["brand"], brands)
        for line in maker["models"]:
            md = next((m[1] for m in models if m[0] == mk and squash(m[1]) == squash(line["model"])), None)
            if not md:
                md = line["model"]
                if None not in urls:
                    urls.append(None)
                # the maker's own library when all its models share one, else no manual link
                shared = {m[4] for m in models if m[0] == mk}
                # "Reflection 150 Series" is filed as Reflection on the federal recall list
                base = max((m[1] for m in models if m[0] == mk and md.startswith(m[1] + " ")), key=len, default="")
                base = next((m[5] for m in models if m[0] == mk and m[1] == base and len(m) > 5), base)
                models.append([mk, md, [line["type"]], "", shared.pop() if len(shared) == 1 else urls.index(None)]
                              + ([base] if base else []))
            row = next(m for m in models if m[0] == mk and m[1] == md)
            if row[2] and line["type"] not in row[2]:
                row[2] = row[2] + [line["type"]]
            plans = sorted(line["floorplans"], key=lambda p: (p.get("length_in") or 9999, p["floorplan"]))
            cols = [c for c, _ in S.cells(line, plans[0])]
            out = []
            for p in plans:
                seen = S.seen_on(p)
                doubt = S.doubt(line, p)
                shown = re.search(r"shows model year (\d{4})", p.get("notes") or "")
                out.append([p["floorplan"], [t for _, t in S.cells(line, p)], p["src"],
                            S.day(seen) if seen else "", int(shown.group(1)) if shown else 0,
                            doubt[0].upper() + doubt[1:] + "." if doubt else ""])
            used = [i for i in range(len(cols)) if any(p[1][i] for p in out)]
            for p in out:
                p[1] = [p[1][i] for i in used]
            lines[line["id"]] = {"mk": mk, "md": md, "ty": line["type"], "yr": line.get("model_year") or 0,
                                 "cols": [cols[i] for i in used], "plans": out}
    return lines


def defaults(lines):
    """Where a model differs from the usual setup. Two sources: a spec sheet whose floorplans all agree
    on the fridge or water heater, for that model year only, and _data/rv/defaults.json, each entry
    read off the maker's own page or brochure."""
    out = []
    words = {"Fridge": {"12 volt": "compressor", "Residential": "resfridge"}, "Water heater": {"Tankless": "tankless"}}
    for line in lines.values():
        has = {}
        for col, ids in words.items():
            if col not in line["cols"] or not line["yr"]:
                continue
            i = line["cols"].index(col)
            said = {p[1][i] for p in line["plans"]}
            if len(said) == 1 and next(iter(said)) in ids:
                has[ids[next(iter(said))]] = 1
        if has:
            out.append({"mk": line["mk"], "md": line["md"], "from": line["yr"], "to": line["yr"], "has": has})
    out += load("rv/defaults.json")
    return sorted(out, key=lambda d: (d["mk"], d["md"], d["from"]))


def script(note, name, data):
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    for bad in ("\u2014", "\u2013", "\u00b7", "\u2012", "\u2015"):
        body = body.replace(bad, "-")
    return ("/* GENERATED by scripts/build-my-rv.py from %s. Do not edit. */\n"
            "(function (d) { if (typeof module !== 'undefined' && module.exports) "
            "module.exports = d; else window.%s = d; })(%s);\n" % (note, name, body))


# The checklists My RV links with a step count, worked out with each day question at its first choice.
PICKS = [("leaving", "Leaving camp"), ("spring", "Spring"), ("monthly", "Monthly"), ("emergency", "Emergency prep")]


def counts(cid, label):
    d = load("checklists/%s.json" % cid)
    today, on, rules = set(), set(), {}
    for q in d["options"]:
        for i, c in enumerate(q["choices"]):
            words = [c[0]] + (c[2].split() if len(c) > 2 else [])
            today.update(words)
            if not i:
                on.update(words)
    today.update(e[0] for e in d["extras"])
    for g in d["groups"]:
        for s in g["steps"]:
            key = " ".join(s.get("when", []))
            rules[key] = rules.get(key, 0) + 1
    return {"id": cid, "label": label, "today": sorted(today), "on": sorted(on), "not": d.get("not_for", []),
            "rules": sorted(rules.items())}


def build():
    man = load("manuals.json")
    urls = []
    models = []
    for m in man["models"]:
        if m["url"] not in urls:
            urls.append(m["url"])
        name = RENAME.get((m["brand"], m["model"]), m["model"])
        models.append([m["brand"], name, list(m["segments"]), years(m.get("years")), urls.index(m["url"])])
    spec_lines = specs(models, urls)
    lists = []
    for cid, label, days, rule in [("monthly", "Monthly", 30, "MONTHLY"),
                                   ("quarterly", "Every three months", 91, "MONTHLY;INTERVAL=3"),
                                   ("yearly", "Yearly", 365, "YEARLY")]:
        d = load("checklists/%s.json" % cid)
        steps = [{k: s[k] for k in ("id", "text", "link", "when") if k in s}
                 for g in d["groups"] for s in g["steps"]]
        gone = set(CORE[cid]) - {s["id"] for s in steps}
        if gone:
            sys.exit("build-my-rv: core job id gone from %s: %s" % (cid, ", ".join(sorted(gone))))
        lists.append({"id": cid, "label": label, "days": days, "rule": rule, "warn": d["warn"],
                      "core": CORE[cid], "steps": steps})
    data = {
        "urls": urls,
        "models": models,
        "warranty": {b["brand"]: b["warranty_url"] for b in man["brands"] if b.get("warranty_url")},
        "lists": lists,
        "counts": [counts(cid, label) for cid, label in PICKS],
    }
    return {OUT: script("_data/manuals.json, _data/checklists and _data/rv/specs", "RVData", data),
            OUT_SPECS: script("_data/rv/specs", "RVSpecs", spec_lines),
            OUT_DEFAULTS: script("_data/rv/specs and _data/rv/defaults.json", "RVDefaults", defaults(spec_lines))}


if __name__ == "__main__":
    files = build()
    if "--check" in sys.argv:
        for path, text in files.items():
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                sys.exit("build-my-rv: %s is stale, run python3 scripts/build-my-rv.py" % path.name)
        print("build-my-rv: current")
    else:
        for path, text in files.items():
            path.write_text(text, encoding="utf-8")
            print("wrote %s (%d bytes)" % (path.name, len(text)))
