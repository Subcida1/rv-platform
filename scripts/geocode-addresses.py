#!/usr/bin/env python3
"""Coordinates for confirmed shop addresses, from the US Census geocoder (public, no key).

  python3 scripts/geocode-addresses.py california   fill `ll` where `addr` has none
  python3 scripts/geocode-addresses.py --self-test  offline

Only the shop's address is sent. A match that is ambiguous or far from the shop's town is
refused, so the marker stays "somewhere in town" instead of pointing at the wrong place.
"""
import json
import math
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from place_names import canonical  # noqa: E402

ROOT = HERE.parent
URL = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress"
MAX_MILES = 30


def miles(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2)
    return 7917.6 * math.asin(min(1, math.sqrt(h)))


def accept(matches, town_ll):
    """[lat, lon] for a single match near the town, else None."""
    if len(matches) != 1:
        return None
    c = matches[0]["coordinates"]
    ll = [round(c["y"], 5), round(c["x"], 5)]
    if town_ll and miles(ll, town_ll) > MAX_MILES:
        return None
    return ll


def lookup(addr):
    q = urllib.parse.urlencode({"address": addr, "benchmark": "Public_AR_Current", "format": "json"})
    with urllib.request.urlopen("%s?%s" % (URL, q), timeout=30) as r:
        return json.load(r)["result"]["addressMatches"]


def town_table(state):
    """The {town: [lat, lon]} table the map itself uses."""
    text = (ROOT / "assets" / "js" / ("coords-%s.js" % state.lower())).read_text(encoding="utf-8")
    return json.loads(re.search(r"=\s*(\{.*\})\s*;", text, re.S).group(1))["city"]


def run(slug):
    path = ROOT / "_data" / "listings" / ("%s.json" % slug)
    text = path.read_text(encoding="utf-8")
    data = json.loads(text)
    towns = town_table(data["state"])
    placed, unplaced = 0, []
    for row in data["listings"]:
        if not row.get("addr") or row.get("ll"):
            continue
        ll = accept(lookup(row["addr"]), towns.get(canonical(row.get("base") or "")))
        if ll:
            row["ll"] = ll
            placed += 1
        else:
            unplaced.append(row["n"])
    indent = len(re.search(r"\n( +)", text).group(1))
    path.write_text(json.dumps(data, indent=indent, ensure_ascii=False) + "\n", encoding="utf-8")
    print("%s: %d placed, %d not placed %s" % (slug, placed, len(unplaced), unplaced))


def self_test():
    town = [36.67, -121.65]
    near = {"coordinates": {"x": -121.66, "y": 36.68}}
    far = {"coordinates": {"x": -118.2, "y": 34.0}}
    assert accept([near], town) == [36.68, -121.66], "one near match is its point"
    assert accept([near, near], town) is None, "two matches are ambiguous"
    assert accept([], town) is None, "no match"
    assert accept([far], town) is None, "a match 200 miles away is the wrong street"
    assert accept([near], None) == [36.68, -121.66], "no town: a single match stands"
    print("geocode self-test: ok")


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    elif len(sys.argv) == 2:
        run(sys.argv[1])
    else:
        sys.exit(__doc__)
