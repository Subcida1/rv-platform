#!/usr/bin/env python3
"""A shop's street address: how it is parsed, validated, shipped and shown."""
import importlib.util
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import listing_row as L  # noqa: E402

spec = importlib.util.spec_from_file_location("bl", HERE / "build-listings.py")
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)

bad = 0


def ok(cond, label):
    global bad
    print(("  ok   " if cond else "  FAIL ") + label)
    bad += not cond


ADDR = "302 Commission St, Salinas, CA 93901"
ok(L.split_addr(ADDR) == ("302 Commission St", "Salinas", "CA", "93901"), "splits an address")
ok(L.split_addr("12 Main St, Suite B, Chico, CA 95926")[0] == "12 Main St, Suite B", "keeps a suite")
ok(L.split_addr("PO Box 40, Chico, CA 95926") is None, "a PO box is not a shop")
ok(L.split_addr("P.O. Box 40, Chico, CA 95926") is None, "nor a P.O. box")
ok(L.split_addr("Chico, CA") is None, "a town is not an address")


def row(**kw):
    r = {"n": "Shop", "c": "Salinas", "p": "831-555-0100", "d": "Repairs.", "t": "center", "base": "Salinas"}
    r.update(kw)
    return r


def data(r):
    return {"state": "CA", "name": "California", "regions": [{"key": "x", "label": "X"}],
            "region_of": {"Salinas": "x"}, "listings": [r]}


def refused(r):
    try:
        B.validate(data(r), "california")
    except SystemExit:
        return True
    return False


good = dict(addr=ADDR, addr_src="https://example.com/", addr_on="2026-12-10", ll=[36.67, -121.65])
ok(not refused(row(**good)), "a complete address passes")
ok(refused(row(**dict(good, t="mobile"))), "a mobile business has no shop address")
ok(refused(row(**dict(good, addr="Salinas"))), "an unparseable address is refused")
ok(refused(row(addr=ADDR, addr_on="2026-12-10")), "an address needs its source")
ok(refused(row(addr=ADDR, addr_src="owner")), "an address needs its date")
ok(refused(row(ll=[36.67, -121.65])), "coordinates need an address")

shard = B.shard_text(data(row(**good)))
ok('"addr"' in shard and '"ll"' in shard, "the shard ships address and coordinates")
ok("addr_src" not in shard and "addr_on" not in shard, "but not the provenance")


def schema_address(r):
    text = B.schema_text(data(r), "california")
    blob = text[text.index("{"):text.rindex("}") + 1]
    return json.loads(blob)["mainEntity"]["itemListElement"][0]["item"]["address"]


a = schema_address(row(**good))
ok(a.get("streetAddress") == "302 Commission St" and a.get("postalCode") == "93901"
   and a.get("addressLocality") == "Salinas", "structured data carries the street address")
ok("streetAddress" not in schema_address(row()), "and none without one")

html = L.row_html(row(**good), "CA", type_label="Service center")
ok("302 Commission St" in html, "the static row shows the street address")
ok("Commission" not in L.row_html(row(), "CA", type_label="Service center"), "and none without one")

kept = {"state": "CA", "listings": [row(**good)]}
B.CLAIMS = HERE.parent / "_data" / ".test-claims.json"
B.CLAIMS.write_text(json.dumps({"overrides": {"ca:shop": {"phone": "831-555-0199"}}}))
try:
    out = B.merge_claims(kept)["listings"][0]
    ok(out["p"] == "831-555-0199" and out["addr"] == ADDR, "a phone override keeps the address")
finally:
    B.CLAIMS.unlink()

# a card must not name one street address in its text and send the reader to another
STREET = re.compile(r"\b(\d{3,5}) (?:[NSEW]\.? )?[A-Z]\w+(?: \w+){0,2} (?:Street|St|Road|Rd|Avenue|Ave|"
                    r"Boulevard|Blvd|Drive|Dr|Way|Lane|Highway)\b")
split = []
for f in sorted((HERE.parent / "_data" / "listings").glob("*.json")):
    for l in json.loads(f.read_text(encoding="utf-8"))["listings"]:
        if l.get("addr"):
            split += [l["n"] for m in STREET.finditer(l.get("d", "")) if m.group(1) not in l["addr"]]
ok(not split, "no description names a different street address %s" % split)

if bad:
    print("%d check(s) failed" % bad)
    sys.exit(1)
print("addr: all checks passed")
