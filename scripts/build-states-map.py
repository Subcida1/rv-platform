#!/usr/bin/env python3
"""The fifty state shapes the directory map shades when it shows the whole country:
assets/geo/states.json.

T, 2026-12-18, on the directory map: "once you zoom out, it like kind of has like one circle for
each state ... it's not very intuitive that this is representative of the entire state." So the map
draws every state's own line, outlines the state under the middle of the map, and a tap anywhere
inside a state (with the whole country showing) opens it. This file holds only the shapes; names
and counts come from dir-states.js, so a new listing never needs this file rebuilt.

Source: US Census Bureau cartographic boundary file (public domain), as redistributed in the
us-atlas package (ISC license), unprojected states-10m.json. The package is not kept in the
repository; run this by hand if a boundary ever needs redrawing:
  npm install us-atlas@3   (in a scratch folder)
  python3 scripts/build-states-map.py path/to/node_modules/us-atlas/states-10m.json
  python3 scripts/build-states-map.py --check path/to/states-10m.json
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "geo" / "states.json"
PLACES = 2   # decimal places, about 1 km: finer than a state edge shows at the zooms this view uses


def states_list():
    """Code and name of every state the directory covers, read from dir-states.js."""
    text = (ROOT / "assets" / "js" / "dir-states.js").read_text(encoding="utf-8")
    pairs = re.findall(r'"c":\s*"([A-Z]{2})",\s*"n":\s*"([^"]+)"', text)
    if len(pairs) != 50:
        raise SystemExit("dir-states.js: expected 50 states, read %d" % len(pairs))
    return {name: code for code, name in pairs}


def decode_arcs(topo):
    """Quantized, delta-encoded TopoJSON arcs to lon/lat lists."""
    (sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    return arcs


def ring(arcs, ids):
    """One ring from its arc indexes; a negative index is that arc reversed (~i)."""
    out = []
    for i in ids:
        pts = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(pts if not out else pts[1:])
    return out


def tidy(points):
    """Round, drop repeats, keep the ring closed. None when too little is left to draw."""
    out = []
    for x, y in points:
        p = [round(x, PLACES), round(y, PLACES)]
        if not out or p != out[-1]:
            out.append(p)
    if out and out[0] != out[-1]:
        out.append(out[0])
    return out if len(out) >= 4 else None


def build(src):
    topo = json.loads(Path(src).read_text(encoding="utf-8"))
    arcs = decode_arcs(topo)
    codes = states_list()
    features = []
    for g in topo["objects"]["states"]["geometries"]:
        code = codes.get(g["properties"]["name"])
        if not code:
            continue   # DC and the territories: the directory lists the fifty states
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        shapes = []
        for poly in polys:
            rings = [tidy(ring(arcs, r)) for r in poly]
            if rings[0] is None:
                continue
            # Alaska's western Aleutians sit past the date line; drawn, they stretch across the map
            if code == "AK" and max(p[0] for p in rings[0]) > 0:
                continue
            shapes.append([r for r in rings if r])
        features.append({"type": "Feature", "properties": {"c": code},
                         "geometry": {"type": "MultiPolygon", "coordinates": shapes}})
    features.sort(key=lambda f: f["properties"]["c"])
    if len(features) != 50:
        raise SystemExit("built %d states, expected 50" % len(features))
    return json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")) + "\n"


def main():
    args = [a for a in sys.argv[1:] if a != "--check"]
    if len(args) != 1:
        raise SystemExit(__doc__)
    text = build(args[0])
    if "--check" in sys.argv:
        same = OUT.exists() and OUT.read_text(encoding="utf-8") == text
        print("states.json %s" % ("matches its source" if same else "differs from its source"))
        sys.exit(0 if same else 1)
    OUT.write_text(text, encoding="utf-8")
    print("wrote %s, %d bytes" % (OUT.relative_to(ROOT), len(text)))


if __name__ == "__main__":
    main()
