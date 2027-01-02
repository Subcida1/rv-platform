#!/usr/bin/env python3
"""The stop-use rule in build-brand-hub.py, and that its lines show on the closed recall card.

Run: python3 scripts/test-brand-hub.py   (reads the data file, writes nothing)
"""
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("hub", ROOT / "scripts/build-brand-hub.py")
H = importlib.util.module_from_spec(spec)
spec.loader.exec_module(H)

ADVICE = [
    "Owners are advised to remove the tanks until the repair is performed.",
    "Owners are advised not to use the water heater until the remedy is performed.",
    "Do not drive the vehicle.",
    "Owners should not tow the trailer until it has been inspected.",
    "Forest River has told owners to avoid using the outside griddle.",
    "Until repaired, stop using the furnace.",
    "Owners are advised to park outside and away from structures.",
    "Interim letters advised owners not to operate the slide.",
    "Customers must turn off the propane before travel.",
    "Park the vehicle outside until the recall repair is complete.",
]
NOT_ADVICE = [
    "Dealers will remove one of the seat belts, free of charge.",
    "Dealers will install clips to keep the wires away from the frame, free of charge.",
    "Dealers will inspect and replace the step, free of charge.",
    "Owners may contact Forest River customer service at 1-574-264-6664.",
    "Owners should contact their dealer to schedule the repair.",
    "Owners will be instructed to take the vehicle to a dealer.",
    "Owner notification letters are expected to be mailed January 31, 2025.",
    "The remedy is currently under development.",
]
bad = ["missed: " + s for s in ADVICE if H.stop_advice("Dealers will repair it. " + s) != [s]]
bad += ["wrongly flagged: " + s for s in NOT_ADVICE if H.stop_advice(s)]

data = json.loads(H.DATA.read_text(encoding="utf-8"))
with_advice = [i for i, r in data["recalls"].items() if H.advice(r)]
# the three notices that said so on Jan 1, 2027, unless NHTSA later takes one off the list
for rid in ("24V929000", "25V021000", "25V005000"):
    if rid in data["recalls"] and rid not in with_advice:
        bad.append("%s no longer shows its advice" % rid)
for rid in with_advice:
    closed = H.recall(data, rid).split("</summary>")[0]
    for line in H.advice(data["recalls"][rid]):
        if 'bh-warn">%s</b>' % H.esc(H.plain(line)) not in closed:
            bad.append("%s: advice is not on the closed card" % rid)

# in the page's latest-ten list, a recall with advice comes first and outside the fold
last = list(data["recalls"])[9]
data["recalls"][last]["fix"] = "Do not use the cooktop until it is repaired. Dealers will repair it."
text, _ = H.page(data)
block = text[text.index('id="bh-recalls"'):]
shown = re.findall(r'id="r-(\w+)"', block.split('<details class="bh-more">')[0])
if shown[0] != last or len(shown) != 3:
    bad.append("the latest list does not lead with the recall that has advice: %s" % shown)
if len(set(re.findall(r'id="r-(\w+)"', block))) != 10:
    bad.append("the latest list lost a recall")

print("FAIL  brand hub builder:\n  " + "\n  ".join(bad) if bad else "brand hub builder: all checks passed, %d recalls carry advice" % len(with_advice))
raise SystemExit(1 if bad else 0)
