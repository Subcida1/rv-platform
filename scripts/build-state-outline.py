#!/usr/bin/env python3
"""The state line drawn on a map state page: assets/geo/<st>.json.

Source: US Census Bureau cartographic boundary file, public domain.
  https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip
The zip is not kept in the repository; run this by hand when a state gets the map layout:
  python3 scripts/build-state-outline.py path/to/cb_2024_us_state_500k.zip CA
"""
import json
import struct
import sys
import zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "geo"
TOLERANCE = 0.001   # degrees, about 100 m: finer than a 2 px line shows at any zoom used here


def codes(dbf):
    """The STUSPS column of a dBASE table, one per record."""
    count, header, size = struct.unpack("<IHH", dbf[4:12])
    at, pos = 1, 32
    while dbf[pos] != 0x0D:
        name, length = dbf[pos:pos + 11].rstrip(b"\0"), dbf[pos + 16]
        if name == b"STUSPS":
            return [dbf[header + i * size + at:header + i * size + at + length].decode().strip()
                    for i in range(count)]
        at, pos = at + length, pos + 32
    raise SystemExit("no STUSPS column")


def rings(shp, index):
    """The rings of the index-th polygon record of a shapefile."""
    pos = 100
    for _ in range(index):
        pos += 8 + 2 * struct.unpack(">I", shp[pos + 4:pos + 8])[0]
    body = shp[pos + 8:]
    parts, points = struct.unpack("<II", body[36:44])
    starts = list(struct.unpack("<%dI" % parts, body[44:44 + 4 * parts])) + [points]
    xy = struct.unpack("<%dd" % (2 * points), body[44 + 4 * parts:44 + 4 * parts + 16 * points])
    return [[(xy[2 * i], xy[2 * i + 1]) for i in range(a, b)] for a, b in zip(starts, starts[1:])]


def simplify(line):
    """Douglas-Peucker, without recursion."""
    keep, stack = {0, len(line) - 1}, [(0, len(line) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = line[a], line[b]
        dx, dy = bx - ax, by - ay
        span = (dx * dx + dy * dy) ** 0.5
        far, best = None, TOLERANCE
        for i in range(a + 1, b):
            x, y = line[i]
            d = abs(dy * (x - ax) - dx * (y - ay)) / span if span else ((x - ax) ** 2 + (y - ay) ** 2) ** 0.5
            if d > best:
                far, best = i, d
        if far is not None:
            keep.add(far)
            stack += [(a, far), (far, b)]
    return [line[i] for i in sorted(keep)]


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    with zipfile.ZipFile(sys.argv[1]) as z:
        stem = next(n[:-4] for n in z.namelist() if n.endswith(".shp"))
        shp, dbf = z.read(stem + ".shp"), z.read(stem + ".dbf")
    table = codes(dbf)
    OUT.mkdir(parents=True, exist_ok=True)
    for st in sys.argv[2:]:
        lines = []
        for ring in rings(shp, table.index(st.upper())):
            thin = [[round(x, 4), round(y, 4)] for x, y in simplify(ring)]
            if len(thin) >= 4:      # a rock too small to enclose anything at this tolerance
                lines.append(thin)
        path = OUT / ("%s.json" % st.lower())
        path.write_text(json.dumps({"type": "MultiLineString", "coordinates": lines},
                                   separators=(",", ":")) + "\n")
        print("  %s: %d rings, %d bytes" % (path.name, len(lines), path.stat().st_size))


if __name__ == "__main__":
    main()
