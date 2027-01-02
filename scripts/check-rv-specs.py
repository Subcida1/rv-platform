#!/usr/bin/env python3
"""Check _data/rv/specs/*.json: every floorplan has a maker-domain https source and a read date,
types use the site's slugs, numbers are numbers, and text has no en or em dashes or banned words."""
import glob, json, re, sys
from urllib.parse import urlparse

DOMAINS = {"jayco.json": "jayco.com", "keystone.json": "keystonerv.com", "grand-design.json": "granddesignrv.com",
           "airstream.json": "airstream.com", "winnebago.json": "winnebago.com", "thor-motor-coach.json": "thormotorcoach.com",
           "heartland.json": "heartlandrvs.com", "dutchmen.json": "dutchmen.com", "newmar.json": "newmarcorp.com",
           "tiffin.json": "tiffinmotorhomes.com", "entegra.json": "entegracoach.com",
           "coachmen.json": "coachmenrv.com", "alliance.json": "alliancerv.com", "brinkley.json": "brinkleyrv.com",
           "highland-ridge.json": "highlandridgerv.com", "venture.json": "venture-rv.com", "lance.json": "lancecamper.com",
           "northwood.json": "northwoodmfg.com", "east-to-west.json": "easttowestrv.com"}
TYPES = {"travel-trailer", "fifth-wheel", "toy-hauler", "destination", "tent-camper", "truck-camper", "class-a", "class-b", "class-c"}
NUM = ["length_in", "dry_weight_lb", "shipping_weight_lb", "gvwr_lb", "hitch_weight_lb", "cargo_lb", "fresh_gal", "gray_gal", "black_gal", "sleeps"]
# verify.py skips _data, so this file checks the banned word itself. The word is built from two
# pieces so verify.py's own scan of scripts does not flag this line.
BANNED_WORD = re.compile(r"\b" + "r" + "ig" + r"s?\b", re.I)
errs = []
for path in sorted(glob.glob("_data/rv/specs/*.json")):
    name = path.rsplit("/", 1)[1]
    text = open(path, encoding="utf-8").read()
    if re.search("[\u2013\u2014]", text): errs.append(f"{name}: en or em dash")
    if BANNED_WORD.search(text): errs.append(f"{name}: a banned word (say RVs)")
    d = json.loads(text)
    dom = DOMAINS.get(name)
    for m in d["models"]:
        if m.get("type") not in TYPES: errs.append(f"{name} {m.get('model')}: type {m.get('type')}")
        for p in m["floorplans"]:
            tag = f"{name} {m.get('model')} {p.get('floorplan')}"
            if p.get("type", m.get("type")) not in TYPES: errs.append(f"{tag}: type {p.get('type')}")
            host = urlparse(p.get("src", "")).hostname or ""
            if not p.get("src", "").startswith("https://") or (dom and not (host == dom or host.endswith("." + dom))):
                errs.append(f"{tag}: source not on {dom}")
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", p.get("read") or ""): errs.append(f"{tag}: read date")
            for k in NUM:
                v = p.get(k)
                if v is not None and not isinstance(v, (int, float)): errs.append(f"{tag}: {k} not a number")
print("\n".join(errs) or "rv specs: ok")
sys.exit(1 if errs else 0)
