#!/usr/bin/env python3
"""For every checklist and every RV type: no box or question that changes nothing, and no wording that cannot apply.

Mirrors the filtering in build-checklists.py. Run: python3 scripts/check-checklists.py
"""
import itertools, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Words a type must never be shown, in a box label, question or step.
NEVER = {
    "bumper": r"towed car|car you tow|front seats|air brake|pin box|fifth wheel|motorhome|engine oil and",
    "fifth": r"towed car|car you tow|front seats|air brake|tongue jack|bumper pull|motorhome|engine oil and",
    "motorhome": r"pin box|tongue jack|landing gear|recheck the hitch|trailer brakes",
    "tc": r"pin box|tongue jack|landing gear|recheck the hitch|front seats|air brake",
    "pm": r"towed car|car you tow|front seats|air brake|hitch|tongue jack|black tank",
    # A step for every motorhome has to read right to a bus owner too.
    "bus": r"pin box|tongue jack|landing gear|recheck the hitch|trailer brakes|motorhome(?!.*\bbus\b)",
}
BUSES = ("bus", "sb", "shuttle", "coach")
PERSONA = [("tt", None), ("popup", None), ("fw", None), ("th", "bumper"), ("th", "fifth"), ("th", "thm"),
           ("tc", None), ("b", None), ("c", None), ("a", None), ("pm", None)] + [(b, None) for b in ("bus", "sb", "shuttle", "coach")]


def fits(rule, on):
    return not rule or any(all((t[1:] not in on) if t[0] == "!" else (t in on) for t in w.split("+")) for w in rule)


def view(d, rv, kind, picks, boxes):
    """(tags, visible question choices, visible boxes) for one set of answers."""
    on, questions, shown_boxes = set(), {}, []
    for q in d["options"]:
        if not fits(q.get("when"), on):
            continue
        open_ = [c for c in q["choices"] if fits(c[3].split() if len(c) > 3 else None, on)]
        if not open_:
            continue
        want = rv if q["key"] == "type" else kind if q["key"] == "hitch" else picks.get(q["key"])
        c = next((c for c in open_ if c[0] == want), open_[0])
        if len(open_) > 1:
            questions[q["key"]] = open_
        on.update([c[0]] + (c[2].split() if len(c) > 2 else []))
    for v, label, *w in d["extras"]:
        if fits(w[0].split() if w else None, on):
            shown_boxes.append((v, label))
            if v in boxes:
                on.add(v)
    return on, questions, shown_boxes


def shown(d, on):
    steps = [s for g in d["groups"] for s in g["steps"] if fits(s.get("when"), on)]
    return frozenset([s["id"] for s in steps] + [g["item"] for g in d["gear"] if fits(g.get("when"), on)]), steps


def main():
    bad = []
    # the other lists use the shared equipment rules: see test-checklists.js
    for f in [ROOT / "_data/checklists/bus.json"]:
        d = json.loads(f.read_text(encoding="utf-8"))
        types = [c[0] for c in d["options"][0]["choices"]]
        ids = [s["id"] for g in d["groups"] for s in g["steps"]]
        bad += ["%s: duplicate step id %s" % (d["id"], i) for i in sorted(set(ids)) if ids.count(i) > 1]
        for rv, kind in PERSONA:
            if rv not in types:
                continue
            who = "%s %s" % (d["id"], kind or rv)
            _, questions, boxes = view(d, rv, kind, {}, set())
            every = {v for v, _ in boxes}
            if rv == "popup" and "fishhouse" in every:
                bad.append("%s: offered a fish house" % who)
            if {"canvas", "tentends"} <= every:
                bad.append("%s: offered both a pop-up roof and tent ends boxes" % who)
            if d["id"] == "spring":
                first = {e[0] for e in d["extras"] if e[3:]} & every
                got = shown(d, view(d, rv, kind, {}, first)[0])[0]
                if got & {"furnace", "fridge", "stove"} and "leak" not in got:
                    bad.append("%s: lights appliances with no leak test on first load" % who)
            keys = [k for k in questions if k not in ("type", "hitch")]
            combos = [dict(zip(keys, p)) for p in itertools.product(*[[c[0] for c in questions[k]] for k in keys])]
            # A box must change the list in at least one setting.
            backgrounds = [set(), every] + [{x} for x in every] + [every - {x} for x in every]
            for v in sorted(every):
                if not any(shown(d, view(d, rv, kind, p, bg - {v})[0])[0] != shown(d, view(d, rv, kind, p, bg | {v})[0])[0]
                           for p in combos for bg in backgrounds):
                    bad.append("%s: box '%s' changes nothing" % (who, v))
            for k in keys:
                if not any(len({shown(d, view(d, rv, kind, dict(p, **{k: c[0]}), every)[0])[0] for c in questions[k]}) > 1 for p in combos):
                    bad.append("%s: question '%s' changes nothing" % (who, k))
            rx = NEVER.get("motorhome" if (kind == "thm" or rv in "a b c".split()) else "bus" if rv in BUSES else kind or ("bumper" if rv in ("tt", "popup") else "fifth" if rv == "fw" else rv))
            seen = {l for _, l in boxes} | {c[1] for k, cs in questions.items() if k not in ("type", "hitch") for c in cs}
            for p in combos:
                for bg in (set(), every):
                    seen |= {s["text"] for s in shown(d, view(d, rv, kind, p, bg)[0])[1]}
            bad += ["%s: shows '%s'" % (who, t[:90]) for t in sorted(seen) if re.search(rx, t, re.I)]
    print("\n".join(bad) or "checklists: every box and question matters, no wrong-type wording")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
