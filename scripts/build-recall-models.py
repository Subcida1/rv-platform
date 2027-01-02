#!/usr/bin/env python3
"""Write assets/js/rv-models.js, the make and model names the recall lookup suggests.

Read from the site's own records: _data/manuals.json and _data/rv/specs/*.json.
Run: python3 scripts/build-recall-models.py
"""
import glob
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def key(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def main():
    rows = list(json.loads((ROOT / "_data/manuals.json").read_text())["models"])
    for f in sorted(glob.glob(str(ROOT / "_data/rv/specs/*.json"))):
        rows += json.loads(Path(f).read_text()).get("models", [])

    seen = {}
    for r in rows:
        brand = re.sub(r"( (RV|towables|Travel Trailers|Motorhomes|Camper))+$", "", r["brand"]).strip()
        brand = {"Gulf Stream Coach": "Gulf Stream", "Monaco Coach": "Monaco"}.get(brand, brand)
        model = re.sub(r"\s*\([^)]*\)", "", r["model"])
        model = re.sub(r"( (Travel Trailer|Fifth Wheel|Toy Hauler))+$", "", model).strip()
        # a few manual records are whole categories, not a model a reader owns
        if model and not re.search(r"towables|motorhome|class [abc]\b|^(fifth wheel|toy hauler|travel trailer|travel trailers|truck campers)$", model, re.I):
            seen.setdefault((key(brand), key(model)), [brand, model])

    out = sorted(seen.values(), key=lambda p: (p[0].lower(), p[1].lower()))
    (ROOT / "assets/js/rv-models.js").write_text(
        "/* Built by scripts/build-recall-models.py. Do not edit. */\n"
        "window.RV_MODELS=" + json.dumps(out, separators=(",", ":")) + ";\n")
    print(f"rv-models.js: {len(out)} models")


if __name__ == "__main__":
    main()
