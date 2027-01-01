"""Cross-checks for scripts/import-rv-compare.py: how many separate websites give each figure.
ok    = 2+ agree, one of them the maker         dealers = only dealers agree (weaker)
maker = one maker page or brochure says it
one   = only one dealer or archive says it     diff  = sources disagree
A separate source is another website, or another page or brochure from the maker (catches misreads)."""
import collections, copy, json, re, sys
from pathlib import Path
from urllib.parse import urlparse

CAT = Path(sys.argv[1]).resolve()
sys.path.append(str(CAT))
from common import banned, BLOCKED  # noqa: E402
from merge import ALIAS, clean, key  # noqa: E402

# field: how far two sites may differ and still count as the same figure
TOL = {"length_in": 2, "height_in": 2, "width_in": 1, "interior_height_in": 1, "dry_weight_lb": 10,
       "gvwr_lb": 10, "cargo_lb": 10, "hitch_weight_lb": 10, "tow_rating_lb": 10, "gcwr_lb": 10,
       "fresh_gal": 1, "gray_gal": 1, "black_gal": 1, "fuel_gal": 1, "propane_lb": 1, "sleeps": 0,
       "slides": 0, "bunks": 0, "solar_w": 0, "inverter_w": 0}


def site(url):
    return ".".join((urlparse(str(url)).hostname or "").split(".")[-2:])


def claims():
    """(brand, year, line, plan) -> field -> {source: (value, is_maker)}"""
    out = collections.defaultdict(lambda: collections.defaultdict(dict))
    for f in sorted((CAT / "data").glob("*.json")):
        for r in json.loads(f.read_text()):
            brand = ALIAS.get(key(r["brand"]), r["brand"])
            maker = r.get("source_kind", "maker") == "maker"
            for fp in r["floorplans"]:
                url = fp.get("source") or r["source"]
                if banned(url, BLOCKED) or not site(url):
                    continue
                fp = clean(copy.copy(fp), f.stem, r["type"])
                k = (key(brand), r["year"], key(r["line"]), key(fp["floorplan"]))
                for field in TOL:
                    v = fp.get(field)
                    if isinstance(v, (int, float)):
                        out[k][field].setdefault(str(url) if maker else site(url), (v, maker))
    # disputes the catalog settled against a maker document: one maker figure, no longer "diff".
    # Same skip as merge.py: inferred ones wait for a second look.
    for x in json.loads((CAT / "settled.json").read_text()):
        if re.search(r"other way round|upper deck|box length", x["cause"]):
            continue
        k = (key(ALIAS.get(key(x["brand"]), x["brand"])), x["year"], key(x["line"]), key(x["floorplan"]))
        if k in out and x["field"] in out[k]:
            out[k][x["field"]] = {x["proof_url"]: (x["value"], True)}
    return out


def judge(field, by_site):
    values = [v for v, _ in by_site.values()]
    if max(values) - min(values) > TOL[field]:
        return "diff"
    if len(values) > 1:  # dealers likely copy one maker feed, so dealers alone count for less
        return "ok" if any(m for _, m in by_site.values()) else "dealers"
    return "maker" if next(iter(by_site.values()))[1] else "one"
