#!/usr/bin/env python3
"""Write manuals/forest-river.html from _data/brand-hubs/forest-river.json.

Run: python3 scripts/build-brand-hub.py            rebuild the page from the data file
     python3 scripts/build-brand-hub.py --check    report drift, write nothing
     python3 scripts/build-brand-hub.py --refresh  re-read the federal recall list first

--refresh covers every file in _data/brand-hubs/ and stops, writing nothing, if the federal
answer looks wrong. .github/workflows/recall-refresh.yml runs it weekly. The page builder
below is still Forest River only; a second brand needs its own page.

Values the refresh fills in are wrapped in <!--feed--> marks. The content gate and the review
date skip them: they are federal text and counts, and `--check` in ci.sh proves they match the
data file.

The recall list goes stale. assets/js/brandhub.js hides it once "checked" is over 14 days
old, on the reader's own clock, so no publish is ever blocked by it.
"""
import datetime
import hashlib
import importlib.util
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HUBS = ROOT / "_data/brand-hubs"
DATA = HUBS / "forest-river.json"
SOURCE = "https://data.transportation.gov/%s/6axg-epim.json"
PAGE = ROOT / "manuals/forest-river.html"
BOOT = ROOT / "assets/js/brandhub-data.js"
SPECS = ROOT / "assets/data/rv-compare.json"  # written by scripts/import-rv-compare.py

sys.path.insert(0, str(ROOT / "scripts"))
spec = importlib.util.spec_from_file_location("manpages", ROOT / "scripts/build-manuals-pages.py")
M = importlib.util.module_from_spec(spec)
spec.loader.exec_module(M)
esc = M.esc
import rv_specs as S  # noqa: E402

TYPES = [("travel-trailer", "Travel trailer"), ("fifth-wheel", "Fifth wheel"),
         ("toy-hauler", "Toy hauler"), ("destination", "Destination trailer"),
         ("tent-camper", "Tent camper"), ("truck-camper", "Truck camper"),
         ("class-a", "Class A"), ("class-b", "Camper van"), ("class-c", "Class C")]
# Names a recall report may use instead of the model's own.
NOT_A_FAMILY = {"Blue", "Campsite", "Cedar", "Cross", "Freedom", "No", "River", "Trail", "Work"}
ALIASES = {"No Boundaries": "NOBO", "Evo": "Stealth (?:EVO|Evo)"}
NOT_RV = re.compile(r"Rockport|[Cc]argo [Tt]railers|Cargo Mate|\b[Bb]us(es)?\b(?![\s-]*[Bb]ar)")
# Names that are also everyday words match only when capitalised.
ORDINARY = {"Acclaim", "Alta", "Beyond", "Encore", "Euro", "Force", "Fury", "Impression",
            "Navi", "Nova", "Orion", "Pause", "Pixel", "Prism", "Pursuit", "Remote", "Rev",
            "Rogue", "Spirit", "Surveyor", "Vibe"}
# Palomino's lines. Some reports name only "Palomino", and several of these are filed
# on the manual site under Forest River, so the brand field cannot be used.
PALOMINO = ("Backpack", "PaloMini", "Puma", "Real-Lite", "Revolve", "Rogue", "SolAire")
WARNINGS = (("do_not_drive", "Do not drive it"), ("fire_risk_when_parked", "Fire risk while parked: keep it outside and away from buildings"))
# What an owner must do until the repair, in the recall's own words. A maker can give this
# advice without the federal "do not drive" flag. Broad on purpose: a line shown in error costs
# a second, and one left folded away can hurt someone. Tested by scripts/test-brand-hub.py.
STOP_USE = re.compile(
    r"\b(?:do not|don't|not to|should not|must not|never|stop|avoid|refrain from|discontinue|cease)"
    r"(?:\W+\w+){0,3}?\W+(?:us(?:e|ing)|driv(?:e|ing)|tow(?:ing)?|operat(?:e|ing)|light(?:ing)?|"
    r"connect(?:ing)?|plug(?:ging)?|charg(?:e|ing)|occupy(?:ing)?|sleep(?:ing)?|travel(?:ing)?|"
    r"park(?:ing)?|rid(?:e|ing)|turn(?:ing)?|open(?:ing)?|fill(?:ing)?|run(?:ning)?)\b", re.I)
TOLD = re.compile(
    r"\b(?:owners?|drivers?|customers?|consumers?|occupants?)\b.*?\b(?:advised|urged|instructed|warned|told|asked|should|must)\b"
    r"(?!\W+(?:to\W+)?(?:contact|call|visit|schedule|take|bring|return)\b)", re.I)
PARK = re.compile(r"^(?!(?:dealers?|forest river) will\b).*\b(?:park|keep|store|leave)\b.*\b(?:outside|outdoors|away from|unplugged|disconnected)\b", re.I)
HOTLINES = {"888-327-4236", "800-424-9153"}
DANGERS = {"Fire": "Fire or gas explosion", "Crash": "Crash",
           "Fall or hit": "Falls and other injuries", "Bad air": "Sewer gas or carbon monoxide",
           "Trapped": "Trapped inside in an emergency", "Shock": "Electric shock"}


def danger(consequence):
    c = consequence.lower()
    for name, words in (("Fire", ("fire", "explosion")), ("Crash", ("crash",)),
                        ("Bad air", ("monoxide", "sewer gas")),
                        ("Trapped", ("exit", "evacuat", "emergency")),
                        ("Shock", ("shock", "electrocut", "ground-fault"))):
        if any(w in c for w in words):
            return name
    return "Fall or hit"


def stop_advice(text):
    """The sentences that tell an owner to stop using something, or what to do until the repair."""
    return [s for s in re.split(r"(?<=[.!?])\s+", text.strip())
            if STOP_USE.search(s) or TOLD.search(s) or PARK.search(s)]


def advice(r):
    """Lines that must show on a closed recall card."""
    return r.get("warn", []) + stop_advice(r["fix"])


def advice_first(data, ids):
    return sorted(ids, key=lambda i: not advice(data["recalls"][i]))


def forms(name):
    """A regex for a model name as reports spell it: R-Pod, R-pod, RPOD, R Pod; Dynaquest XL.
    Capitalised forms only, so models called Force or Spirit do not match ordinary words."""
    return r"[\s-]*".join(
        "(?:%s)" % "|".join(sorted({re.escape(f(w)) for f in (str, str.upper, str.capitalize)}))
        for w in re.split(r"[ -]+", name))


def patterns(model):
    """(names that mean this model line, family names that only might)."""
    base = re.sub(r"( (Camping Trailer|Truck Camper|Series|Edition|Toy Hauler|Destination))+$", "", model)
    own = "|".join(forms(part) for part in base.split("/"))
    if base == "Shasta":
        own = r"(?:%s)(?![\s-]*Ph(?:oe|eo)nix)" % own
    if base == "Stealth":
        own = r"(?:%s)(?![\s-]*(?:EVO|Evo))" % own
    if base in ALIASES:
        own += "|" + ALIASES[base]
    # any shorter start of the name is a family: Puma Grand Mesa, then Puma Grand, then Puma
    words = base.split(" ")
    family = [" ".join(words[:n]) for n in range(len(words) - 1, 0, -1)]
    family = [f for f in family if f not in NOT_A_FAMILY]
    if base in ("Alpha Wolf", "Arctic Wolf"):
        family.append("Cherokee")
    if base == "Shasta":
        family.append("Shasta")
    wrap = lambda p, name: re.compile(r"\b(?:%s)\b" % p, 0 if name in ORDINARY else re.IGNORECASE)
    brand = ["Palomino"] if base.startswith(PALOMINO) else []
    return (wrap(own, base), [(f, wrap(forms(f), f)) for f in family],
            [(f, wrap(forms(f), f)) for f in brand])


def get(url):
    for wait in (30, 120, None):  # the federal server throws the odd 503
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except OSError:
            if wait is None:
                raise
            time.sleep(wait)


def fail(why):
    raise SystemExit("FAIL  %s; data file and checked date left alone" % why)


def refresh(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    # "checked today" must not mean "read a copy that stopped updating"
    age = time.time() - get(SOURCE % "api/views")["rowsUpdatedAt"]
    if age > 14 * 86400:
        fail("the federal dataset has not been updated for %d days" % (age // 86400))
    where = ("report_received_date>='2023-01-01T00:00:00' "
             "AND upper(manufacturer) like '%s%%'" % data["maker"])
    url = (SOURCE % "resource") + "?" + urllib.parse.urlencode(
        {"$where": where, "$limit": 5000, "$order": "report_received_date DESC, nhtsa_id DESC"})
    rows = get(url)
    if len(rows) >= 5000:
        fail("the answer hit the 5000 row limit, so it is cut off")
    pats = {m["n"]: patterns(m["n"]) for m in data["models"]}

    def is_rv(x):
        text = x["defect_summary"]
        if "Bus" in x["manufacturer"] or x["recall_type"] != "Vehicle":
            return False
        # a long list of lines can mention a cargo trailer too; keep it if any RV line is in it
        return not NOT_RV.search(text) or any(p[0].search(text) for p in pats.values())

    rv = [x for x in rows if is_rv(x)]
    # The window starts at a fixed date, so the list only grows. A recall that goes missing
    # stops the job until a person adds its number to "withdrawn" in the data file.
    old = data.get("recalls", {})
    missing = set(old) - {x["nhtsa_id"] for x in rv} - set(data.get("withdrawn", []))
    if not rv or missing:
        fail("%d recalls came back and these we already had are missing: %s"
             % (len(rv), " ".join(sorted(missing))))
    since = (datetime.date.today() - datetime.timedelta(days=60)).isoformat()
    for x in rows:
        if x not in rv and x["report_received_date"][:10] >= since:
            print("left out as not an RV: %s %s" % (x["nhtsa_id"], x["defect_summary"][:160]))
    for x in rv:
        for field in ("subject", "consequence_summary", "corrective_action"):
            if not x.get(field, "").strip():
                fail("recall %s has no %s" % (x["nhtsa_id"], field))
    recalls = {}
    for x in rv:
        # A notice with several numbers names several divisions or suppliers. Guessing which
        # one is the owner's sends them to the wrong company, so show a number only when alone.
        phones = set(re.findall(r"\d{3}-\d{3}-\d{4}", x["corrective_action"])) - HOTLINES
        action = x["corrective_action"].strip()
        fix = re.split(r"(?:Interim )?Owner notification|Owners may|Interim", action)[0].strip()
        # the cut drops mailing details; keep everything if it would drop advice too
        if not fix or re.search(r"(?i)\bdo not\b|\bnot to\b|\badvised\b|\bstop\b|\bshould\b", action[len(fix):]) or stop_advice(action[len(fix):]):
            fix = action
        warn = [label for field, label in WARNINGS if str(x.get(field, "")).lower() == "yes"]
        recalls[x["nhtsa_id"]] = {
            "subject": x["subject"],
            "date": x["report_received_date"][:10],
            "count": int(x.get("potentially_affected") or 0),
            "which": x["defect_summary"].split(") is recalling ")[-1],
            "risk": x["consequence_summary"],
            "fix": fix,
            "phone": "1-" + phones.pop() if len(phones) == 1 else None,
            "danger": danger(x["consequence_summary"]),
        }
        if warn:
            recalls[x["nhtsa_id"]]["warn"] = warn
    data["recalls"] = recalls
    for m in data["models"]:
        own, family, brand = pats[m["n"]]
        # the remedy text sometimes names a line the summary leaves out
        hit = lambda pat, x: (pat.search(x["defect_summary"])
                              or re.search(pat.pattern, x["corrective_action"]))
        m["r"] = [x["nhtsa_id"] for x in rv if hit(own, x)]
        m["f"], m["fr"] = None, []
        for name, pat in family:
            more = [x["nhtsa_id"] for x in rv
                    if hit(pat, x) and x["nhtsa_id"] not in m["r"]]
            if more:
                m["f"], m["fr"] = name, more
                break
        for name, pat in brand:
            more = [x["nhtsa_id"] for x in rv
                    if hit(pat, x) and x["nhtsa_id"] not in m["r"] + m["fr"]]
            if more:
                m["f"] = "%s or %s" % (m["f"], name) if m["f"] else name
                m["fr"] = sorted(m["fr"] + more, key=list(recalls).index)
    seen = {i for m in data["models"] for i in m["r"] + m["fr"]}
    print("on no model card (%d): %s" % (len(recalls) - len(seen), " ".join(sorted(set(recalls) - seen))))
    data["checked"] = datetime.date.today().isoformat()
    for i in recalls:
        if i not in old:
            print("new recall %s: %s" % (i, recalls[i]["subject"]))
    head = {k: data[k] for k in ("maker", "checked", "reviewed", "warranty", "titles", "withdrawn") if k in data}
    lines = json.dumps(head, indent=1)[:-2]
    lines += ',\n "models": [\n  ' + ",\n  ".join(json.dumps(m) for m in data["models"])
    lines += '\n ],\n "recalls": {\n  ' + ",\n  ".join(
        "%s: %s" % (json.dumps(k), json.dumps(v)) for k, v in recalls.items()) + "\n }\n}\n"
    json.loads(lines)
    path.write_text(lines, encoding="utf-8")
    print("%s: %d recalls, checked %s" % (path.stem, len(recalls), data["checked"]))


def spec_line(model, catalog, alone):
    """"brand|line (year)" in the specs file for this model, or None. Only a name that matches
    one line and shares its RV type, so no line borrows another's figures. Dealers file toy
    haulers by hitch and leave some older lines untyped: those count only when the name is
    "alone", listed once on this page."""
    norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    short = lambda s: norm(re.sub(r"\b(Camping Trailers?|Truck Camper|Series|Edition)\b|\(\d+\)$", "", s))
    full = lambda s: norm(re.sub(r"\(\d+\)$", "", s))
    lines = catalog.get(model["b"], {})
    names = [model["n"]]
    if model["n"] in ("Alpha Wolf", "Arctic Wolf"):
        names.append("Cherokee " + model["n"])
    for same in (full, short):
        hit = [k for k, plans in lines.items() if same(k) in [same(n) for n in names] and any(
            p[2] == model["t"] or alone and (p[2] is None or model["t"] == "toy-hauler"
                                             and p[2] in ("travel-trailer", "fifth-wheel"))
            for p in plans)]
        if len(hit) == 1:
            return model["b"] + "|" + hit[0]
    return None


def day(iso):
    d = datetime.date.fromisoformat(iso)
    return "%s %d, %d" % (d.strftime("%b"), d.day, d.year)


def years(y):
    return y.replace("-", " to ")


def feed(value):
    return "<!--feed-->%s<!--/feed-->" % value


# The site's copy rule bans these marks; federal report text sometimes carries them.
def plain(s):
    return s.replace("\u2014", ", ").replace("\u2013", "-").replace("\u2012", "-").replace("\u2015", ", ").replace("\u00b7", " ")


def recall(data, rid):
    r = data["recalls"][rid]
    call = "<p><b>Number on this notice:</b> %s</p>" % r["phone"] if r["phone"] else ""
    which = r["which"][:1].upper() + r["which"][1:]
    return ('<details class="bh-recall" id="r-{id}"><summary>{ic}<span><b>{title}</b>'
            '<span class="bh-small">{date}, {count}</span>{warn}</span></summary><div>'
            '<p><b>Which ones:</b> {which}</p><p><b>The danger:</b> {risk}</p>'
            '<p><b>The fix:</b> {fix}</p>{call}<p><a class="link" '
            'href="https://www.nhtsa.gov/recalls?nhtsaId={id}">Federal report {id}</a></p>'
            '</div></details>').format(
                id=rid, ic=hazard(r["danger"]), title=esc(plain(data["titles"].get(rid, r["subject"]))),
                date=day(r["date"]), count="{:,} RVs".format(r["count"]) if r["count"] else "number of RVs not given",
                warn="".join('<b class="bh-small bh-warn">%s</b>' % esc(plain(w)) for w in advice(r)), which=esc(plain(which)),
                risk=esc(plain(r["risk"])), fix=esc(plain(r["fix"])), call=call)


ICONS = {
    "Fire": '<path d="M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 1-10z"/>',
    "Crash": '<path d="M12 3 22 21H2z"/><path d="M12 9v6m0 3v.1"/>',
    "Fall or hit": '<path d="M3 21h18M12 3v12m-5-5 5 5 5-5"/>',
    "Bad air": '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7"/>',
    "Trapped": '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="m9 9 6 6m0-6-6 6"/>',
    "Shock": '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
}


def hazard(name):
    return ('<span class="bh-hz%s" title="%s"><svg viewBox="0 0 24 24" aria-hidden="true">%s</svg></span>'
            % (" bh-fire" if name == "Fire" else "", DANGERS[name], ICONS[name]))


def specs_section(company):
    """Links to this company's brands on the specs page, so the tables live in one place.
    Empty until _data/rv/specs/ holds one of its brands."""
    makers = S.for_company(company)
    if not makers:
        return ""
    links = "".join('<li><a class="link" href="/manuals/rv-specs#%s">%s specs</a> <span>%d floorplans</span></li>'
                    % (S.slug(m["brand"]), esc(m["brand"]), S.floorplans([m])) for m in makers)
    return """
      <h2 class="man-h2">Length, weight and tank sizes</h2>
      <p class="man-status">Specs for recent models, floorplan by floorplan, from the makers' own pages.</p>
      <ul class="bh-models">%s</ul>
""" % links


def page(data):
    recalls = data["recalls"]
    latest = advice_first(data, list(recalls)[:10])
    open_now = max(3, sum(bool(advice(recalls[i])) for i in latest))
    tally = Counter(r["danger"] for r in recalls.values()).most_common()
    total = len(recalls)
    since = min(m["y"][:4] for m in data["models"])
    title = "Forest River Owner Manuals by Model, With Recalls"
    desc = ("Find the owner manual for your Forest River travel trailer, fifth wheel or "
            "motorhome, %s and newer, and see the federal recalls that name your model line" % min(m["y"][:4] for m in data["models"]))
    url = M.SITE + "/manuals/forest-river.html"
    shown = re.search(r'"dateModified":\s*"(\d{4}-\d{2}-\d{2})', PAGE.read_text(encoding="utf-8"))
    reviewed = max(data["reviewed"], shown.group(1)) if shown else data["reviewed"]
    schemas = [
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": url,
         "description": desc, "dateModified": reviewed, "isPartOf": M.site_schema()},
    ]
    groups = []
    for key, label in TYPES:
        items = [m for m in data["models"] if m["t"] == key]
        if not items:
            continue
        links = "".join(
            '<li><a class="link" href="%s" target="_blank" rel="noopener">%s</a> <span>%s</span></li>'
            % (esc(m["u"]), esc(m["n"]), years(m["y"])) for m in items)
        groups.append('<details data-type="%s"><summary>%s <span class="bh-small">%d models</span></summary>'
                      '<ul class="bh-models">%s</ul></details>' % (key, label, len(items), links))
    # three recalls show, the rest fold, so the list does not bury what follows it. Ones with
    # advice to follow until the repair come first and never fold.
    ten = "".join(recall(data, i) for i in latest[:open_now])
    if latest[open_now:]:
        ten += '<details class="bh-more"><summary>Show %d more</summary>%s</details>' % (
            len(latest[open_now:]), "".join(recall(data, i) for i in latest[open_now:]))
    bars = "".join(
        '<div class="bh-bar">%s<div><span>%s<b>%d</b></span><i style="width:%d%%"></i></div></div>'
        % (hazard(k), DANGERS[k], n, round(n * 100 / tally[0][1])) for k, n in tally)
    rows = [("/tools/rv-recall-lookup", "Recall Lookup", "By VIN or model. Your dealer can confirm by VIN", "")]
    rows += [("/manuals/rv-specs#" + S.slug(m["brand"]), "Length, weight and tanks",
              "%s floorplans" % esc(m["brand"]), m["brand"]) for m in S.for_company("Forest River")]
    rows += [("/manuals/", "Appliance manuals", "Fridge, furnace, water heater", ""),
             (data["warranty"], "Warranty", "Find your version on Forest River's site", ""),
             ("/directory/", "Find a tech", "Mobile techs and repair shops", "")]
    nexts = "".join('<a class="bh-row" href="%s"%s><b>%s</b><span>%s</span></a>'
                    % (u, ' data-brand="%s"' % esc(b) if b else "", t, d) for u, t, d, b in rows)
    raw = SPECS.read_text(encoding="utf-8")
    catalog = json.loads(raw)["all"]
    listed = Counter((m["b"], m["n"]) for m in data["models"])
    boot = {"checked": data["checked"], "types": TYPES,
            "specs": "assets/data/rv-compare.json?v=" + hashlib.sha256(raw.encode()).hexdigest()[:8],
            "models": [[m["n"], m["t"], m["b"], m["y"], m["u"], m["r"], m["f"], m["fr"], spec_line(m, catalog, listed[m["b"], m["n"]] == 1)]
                       for m in data["models"]],
            "recalls": {i: recall(data, i)
                        for m in data["models"] for i in m["r"] + m["fr"]}}
    body = """
  <div class="wrap page-intro">
    <div class="man-crumb"><a href="manuals/index.html">RV Manuals</a></div>
    <h1 class="dir-title man-title">Forest River owner manuals</h1>
    <p class="man-lede">Owner manuals for {since} and newer Forest River RVs, with recalls since 2023.</p>
    <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Last reviewed on {reviewed_long}.</p>
  </div>

  <div class="sec pad-10-60 bh">
    <div class="wrap">
      <div id="bh-finder" hidden>
        <div class="bh-pick">
          <label for="bh-q">Your model</label>
          <input id="bh-q" type="text" role="combobox" aria-expanded="false" aria-controls="bh-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type a model name">
          <ul id="bh-list" role="listbox" aria-label="Models" hidden></ul>
          <p id="bh-count" class="bh-small" aria-live="polite" hidden></p>
        </div>
        <p class="bh-small">Not there? <a class="link" href="https://forestriverinc.help/">Search Forest River's manual site</a>.</p>
        <div id="bh-mine" aria-live="polite"></div>
        <template id="bh-next">{nexts}</template>
        <template id="bh-spec">
          <h2 class="man-h2">Specs and floor plans</h2>
          <p class="bh-small">Forest River's websites don't allow automated collection, so the Forest River figures here come from dealers and brochure archives, not from Forest River. Figures are for the model year shown, and other years can differ. Check the label on the RV before you tow or load it.</p>
          <div class="bh-chips" role="group" aria-label="Floor plan"></div>
          <div class="bh-cols">
            <div class="bh-card bh-acts"><div class="js-mount"></div></div>
            <div><div class="bh-card bh-acts"><h3 class="js-plans-h">All floor plans</h3><p class="bh-small">Tap any row to select it. <b class="bh-up">&#9650;</b> means more than the selected one, <b class="bh-down">&#9660;</b> means less. Loaded max is the most it should weigh with everything in it.</p><table class="bh-cmp"></table></div>
            <a class="btn btn-primary bh-floor" href="manuals/forest-river" target="_blank" rel="noopener">See the floor plan</a></div>
          </div>
        </template>
      </div>

      <div id="bh-rest">

      <h2 class="man-h2">Every model, by RV type</h2>
      <p class="man-status">Coachmen, Dynamax, East to West, Palomino, Prime Time and Shasta are Forest River too, so their models are here. Most links open the newest manual on Forest River's site, where older years are picked. A few older lines open the site's model picker instead.</p>
      <div id="bh-tiles" hidden></div>
      <div class="bh-all">{groups}</div>
{specs}
      <h2 class="man-h2">Older than {since}, and warranty</h2>
      <p class="man-status">The model links here start at {since}. For an older RV, search <a class="link" href="https://forestriverinc.help/">Forest River's manual site</a> or call Forest River with your VIN and ask for the manual, and look up each appliance by its own label: <a class="link" href="/manuals/">fridge, furnace and water heater makers keep their own manuals</a>.</p>
      <p class="man-status">Warranty terms depend on the type of RV and the day it was bought. <a class="link" href="{warranty}">Find your warranty version</a> on Forest River's site.</p>

      <h2 class="man-h2">Check your own RV for recalls</h2>
      <p class="man-status">A recall usually covers only some of the RVs built. Forest River or your dealer can confirm by VIN whether yours is one. On a trailer, the label is usually on the outside, front half of the left side. On a motorhome, a VIN search shows the chassis maker's recalls, such as Ford's, so search by model too.</p>
      <p><a class="btn btn-primary" href="/tools/rv-recall-lookup">Open the Recall Lookup</a></p>

      <div id="bh-recalls" data-checked="{checked}">
        <h2 class="man-h2">The 10 latest Forest River RV recalls</h2>
        <p class="man-status">Recall repairs are usually free, though very old units can be excluded. Federal list read on {checked_feed}. We found {total_feed} Forest River RV recalls in the federal list since January 2023. Earlier ones are not shown, and parts and chassis makers file their own. Bus, cargo trailer and commercial truck recalls are left out. A count is not a rating: bigger makers file more.</p>
        <p class="man-status">This list is copied automatically from federal recall data. The recall details are the government's wording, shortened, and we do not check each one. Not seeing your RV here does not mean it is clear. Check by VIN.</p>
        <noscript><p class="man-status">This list was read on {checked_feed}. If that was more than two weeks ago, check the <a class="link" href="https://www.nhtsa.gov/recalls">federal recall site</a>.</p></noscript>
        {latest_feed}
        <details class="bh-more"><summary>What those {total_feed} recalls warn about</summary>
        <p class="man-status">Sorted automatically by the main danger named.</p>
        <div>{bars_feed}</div>
        </details>
      </div>
      <p id="bh-stale" class="man-status" hidden>Our copy of the recall list is out of date, so it is hidden. <a class="link" href="https://www.nhtsa.gov/recalls">Check the federal recall site</a>.</p>

      <h2 class="man-h2">Where to go next</h2>
      <p class="man-status">Your dealer or Forest River does recall and warranty work. For everything else, <a class="link" href="/directory/">find a mobile tech or repair shop</a>. Own a different make? See <a class="link" href="/manuals/brands">manuals for every brand</a>.</p>
      </div>
    </div>
  </div>
""".format(since=since, groups="".join(groups), specs=specs_section("Forest River"), warranty=data["warranty"],
           checked=data["checked"], reviewed_long=day(reviewed),
           checked_feed=feed(day(data["checked"])), total_feed=feed(total),
           latest_feed=feed(ten), bars_feed=feed(bars), nexts=nexts)
    head = M.head(title, desc, url, schemas).replace(
        'href="assets/css/style.css">', 'href="assets/css/style.css">\n  <link rel="stylesheet" href="assets/css/brandhub.css">')
    foot = M.foot("assets/js/brandhub.js").replace(
        '<script src="assets/js/brandhub.js">', '<script src="assets/js/brandhub-data.js"></script>\n  <script src="assets/js/rvcompare.js"></script>\n  <script src="assets/js/brandhub.js">')
    text = head + body + foot
    text = M.C.qualify_fragments_in_html(M.C.pretty_urls_in_html(M.stamp_html(text)), PAGE)
    for ch in ("\u2014", "\u2013", "\u00b7"):
        if ch in text:
            raise SystemExit("FAIL  %s contains a banned mark %r" % (PAGE.name, ch))
    return text, "window.BRANDHUB=%s;\n" % json.dumps(boot, separators=(",", ":"))


def skeleton(text):
    """The nav, footer and review date have other owners (build-shell, sync-dates)."""
    text = re.sub(r"(<!-- (?:nav|footer):start -->).*?(<!-- (?:nav|footer):end -->)",
                  r"\1\2", text, flags=re.S)
    text = re.sub(r"Last reviewed on [A-Z][a-z]+ \d{1,2}, \d{4}", "Last reviewed on <synced>", text)
    return re.sub(r'"dateModified":\s*"[0-9-]+"', '"dateModified": "<synced>"', text)


def main():
    if "--refresh" in sys.argv:
        for path in sorted(HUBS.glob("*.json")):
            refresh(path)
    data = json.loads(DATA.read_text(encoding="utf-8"))
    text, boot = page(data)
    if "--check" not in sys.argv:
        # the page's cache stamp is a hash of the data file, so that goes to disk first
        BOOT.write_text(boot, encoding="utf-8")
        text, boot = page(data)
    if "--check" in sys.argv:
        same = PAGE.exists() and skeleton(PAGE.read_text(encoding="utf-8")) == skeleton(text)
        same = same and BOOT.exists() and BOOT.read_text(encoding="utf-8") == boot
        print("brand page: %s" % ("in sync" if same else "differs from disk"))
        raise SystemExit(0 if same else 1)
    PAGE.write_text(text, encoding="utf-8")
    print("wrote %s (%d KB)" % (PAGE.relative_to(ROOT), len(text) // 1024))


if __name__ == "__main__":
    main()
