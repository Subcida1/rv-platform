#!/usr/bin/env python3
"""Build assets/js/search-index.js for the site-wide search dropdown.

The home search should reach everything on the site: guides, tools, the
directory, and every listed business. Regenerating from source keeps that true
as pages and listings are added, the same way sync-counts and
sync-directory-schema keep the directory honest.

Run: python3 scripts/build-search-index.py
"""
import json
import re
import sys
import html
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "js" / "search-index.js"


def title_desc(p):
    raw = p.read_text(encoding="utf-8")
    t = re.search(r"<title>(.*?)</title>", raw, re.S)
    d = re.search(r'<meta name="description" content="(.*?)">', raw, re.S)
    # drop the trailing brand segment from titles
    title = html.unescape(t.group(1)).strip() if t else p.stem
    title = re.sub(r"\s*[|\u00b7]\s*OriginRV\s*$", "", title)
    return title, (html.unescape(d.group(1)).strip() if d else "")


def guides():
    out = []
    for p in sorted((ROOT / "guides").glob("*.html")):
        if p.stem == "index":
            continue
        t, d = title_desc(p)
        out.append({
            "t": t, "u": "guides/%s" % p.name, "c": "Guide",
            "k": (p.stem.replace("-", " ") + " " + t).lower(),
            "d": d[:150],
        })
    return out


def tools():
    out = []
    for p in sorted((ROOT / "tools").glob("*.html")):
        if p.stem == "index":
            continue
        t, d = title_desc(p)
        out.append({
            "t": t, "u": "tools/%s" % p.name, "c": "Tool",
            "k": (p.stem.replace("-", " ") + " " + t + " calculator free").lower(),
            "d": d[:150],
        })
    return out


def directories():
    out = []
    # The name a state gets in search. This was a dict holding oregon, washington and
    # california, so the other nine states fell through to their page title and the
    # results read "RV Repair in Oregon" next to "RV Repair Directory by State | Arizona".
    # site_constants.state_shards() is the one place that knows which states exist.
    import site_constants as C
    display = {"index": "RV Repair Directory by State"}
    for _code, slug in C.state_shards().items():
        data = json.loads((ROOT / "_data" / "listings" / ("%s.json" % slug)).read_text(encoding="utf-8"))
        display[slug] = "RV Repair in %s" % data["name"]
    for p in sorted((ROOT / "directory").glob("*.html")):
        t, d = title_desc(p)
        out.append({
            "t": display.get(p.stem, t), "u": "directory/%s" % p.name, "c": "Directory",
            "k": ("rv repair directory businesses find a tech near me " + p.stem).lower(),
            "d": (d[:120] if d else ""),
        })
    return out


from listing_row import anchor_for  # noqa: E402


def businesses():
    """Every listing, so a search for a town or a business name finds it."""
    out = []
    import site_constants as C
    files = {code: slug for code, slug in C.state_shards().items()}
    for suffix, state in files.items():
        lf = ROOT / "assets" / "js" / "listings" / ("listings-%s.js" % suffix)
        if not lf.exists():
            continue
        rows = json.loads(re.search(r"=\s*(\[.*\])\s*;", lf.read_text(encoding="utf-8"), re.S).group(1))
        for r in rows:
            key = " ".join([
                r.get("n", ""), r.get("c", ""), (r.get("base") or ""),
                " ".join(r.get("areas") or []), (r.get("region") or ""),
                " ".join(r.get("g") or []), state, "rv repair",
                ("mobile" if r.get("t") in ("mobile", "both") else "shop"),
            ]).lower()
            # THE PLACES THIS BUSINESS CAN ANSWER FOR, AS A FIELD OF ITS OWN.
            # assets/js/locate.js has to decide which state's page a typed town belongs to, and
            # matching that against `k` does not work: every business carries "rv repair" and the
            # state name in there, so a search for "rv repair" produced "RV service near rv
            # repair", which is not a place. Word-boundary matching against this field instead
            # means a town matches only when it really is one this business names, including the
            # towns a mobile tech travels to.
            # COMMAS BECOME SPACES, because a city field reads "Gainesville, GA" and a reader
            # types "Gainesville". Left as a comma the phrase " gainesville " does not occur in
            # "gainesville, ga", so the town would not match its own listing.
            loc = " ".join([(r.get("c") or ""), (r.get("base") or ""),
                            " ".join(r.get("areas") or [])]).lower().replace(",", " ")
            out.append({
                "t": r["n"],
                "u": "directory/%s.html#%s" % (state, anchor_for(r["n"], r.get("c", ""))),
                "c": "Business",
                "k": key,
                "loc": " ".join(loc.split()),
                "d": "%s . %s" % (r.get("c", ""), (r.get("p") or "")),
                "p": r.get("p", ""),
            })
    return out


def pages():
    out = []
    for name, label, keys in [
        ("index.html", "OriginRV home", "home start free rv tools"),
        ("my-rv.html", "My RV", "my rv save model recalls upkeep maintenance manual reminders"),
        ("about.html", "About OriginRV", "about who contact originrv"),
        ("contact.html", "Contact", "contact email question feedback"),
        ("terms.html", "Terms of service", "terms of service conditions liability disclaimer"),
        # signin.html is skipped on purpose: it is a disabled placeholder and
        # CFG.showSignin keeps it out of the nav too. Add it back with the flag.
        ("guides/index.html", "All RV guides", "all guides index list"),
        ("tools/index.html", "All RV tools", "all tools index list"),
        # The parts reference. Added 2026-10-03 with the hub: the index is a hand-kept list,
        # so a new section page is invisible to site search until it is named here.
        ("parts/index.html", "Every RV part", "all parts index reference list every component"),
        ("checklists/index.html", "RV checklists", "checklist list departure setup winterize spring summer monthly yearly maintenance"),
        ("checklists/bus.html", "Skoolie and converted bus checklist", "checklist bus skoolie buses school bus conversion converted bus shuttle coach prevost air brakes title register campground"),
        ("checklists/leaving.html", "RV departure checklist", "checklist leaving"),
        ("checklists/arriving.html", "RV campsite setup checklist", "checklist arriving"),
        ("checklists/winterize.html", "RV winterizing checklist", "checklist winterize"),
        ("checklists/spring.html", "RV spring checklist", "checklist spring"),
        ("checklists/summer.html", "RV summer checklist", "checklist summer"),
        ("checklists/monthly.html", "RV monthly checklist", "checklist monthly"),
        ("checklists/quarterly.html", "RV quarterly checklist", "checklist quarterly"),
        ("checklists/boondocking.html", "Boondocking checklist", "checklist boondocking"),
        ("checklists/cold-living.html", "Living in the cold checklist", "checklist cold-living"),
        ("checklists/storage.html", "Storage checklist", "checklist storage"),
        ("checklists/inspection.html", "Used RV inspection checklist", "checklist inspection"),
        ("checklists/delivery.html", "New RV walkthrough checklist", "checklist delivery"),
        ("checklists/roadside.html", "Roadside checklist", "checklist roadside"),
        ("checklists/emergency.html", "Emergency prep checklist", "checklist emergency"),
        ("checklists/yearly.html", "RV annual checklist", "checklist yearly"),

    ]:
        p = ROOT / name
        if not p.exists():
            continue
        t, d = title_desc(p)
        out.append({"t": label, "u": name, "c": "Page", "k": keys, "d": d[:150]})
    # Brand names, derived from the manifest rather than hand-kept. Without this
    # "airstream" and "winnebago" returned NOTHING, from a page built entirely
    # around 44 manufacturers, because only the page title was indexed.
    try:
        mf = json.loads((ROOT / "_data" / "manuals.json").read_text(encoding="utf-8"))
    except Exception:
        mf = {}
    per_system, every = {}, set()
    for r in mf.get("components", []):
        per_system.setdefault(r["system"], set()).update(
            {r["brand"], r.get("host", "")})
        every.add(r["brand"])
    for b in mf.get("brands", []):
        every.add(b["brand"])
    oem_names = sorted({b["brand"] for b in mf.get("brands", [])})
    # WHAT THE READER TYPES, WHEN THE CORPUS SAYS SOMETHING ELSE.
    # The every-word rule needs every word of a query in ONE entry, so a query whose noun the
    # corpus never uses returns nothing at all -- not a worse answer, no answer. On 2026-10-10
    # "dometic fridge" and "dometic thermostat" both returned zero: "dometic" is in the manual
    # entry's brand keywords, and neither "fridge" nor "thermostat" appeared anywhere in that
    # entry, because the corpus says refrigerator and the appliance entries are titled by
    # system rather than by part. The guides say "fridge" and the manual pages do not, which is
    # the whole gap.
    # Only words a reader would actually type belong here, and only where the corpus uses a
    # different one. This is a synonym list, not a keyword-stuffing list: a word added here
    # that no reader types is a word that makes a bad match possible.
    SYSTEM_ALIASES = {
        "kitchen-and-appliances": "fridge",
        "heating-and-cooling": "thermostat",
    }
    for p in sorted((ROOT / "manuals").glob("*.html")):
        t, d = title_desc(p)
        if p.stem == "index":
            extra = sorted(every)
        elif p.stem == "brands":
            extra = oem_names
        elif p.stem == "rv-specs":
            import rv_specs
            extra = ["specs specifications floorplan weight dry gvwr length tank sizes"] + [
                "%s %s" % (m["brand"], " ".join(x["model"] for x in m["models"])) for m in rv_specs.load()]
        else:
            extra = sorted(per_system.get(p.stem, set()))
        out.append({
            "t": ("RV Manuals" if p.stem == "index" else t),
            "u": "manuals/%s" % p.name, "c": "Manual",
            "k": (" ".join(["rv manual manuals owners owner service repair parts wiring",
                            "diagram pdf", p.stem.replace("-", " "),
                            SYSTEM_ALIASES.get(p.stem, "")]
                           + [x for x in extra if x])).lower(),
            "d": d[:150],
        })
    return out


def main():
    """--check rebuilds in memory and compares, so a stale index is a build failure.

    Added 2026-09-27 after a review pointed out that this script is a second writer of
    listing-derived content with no gate: adding a listing and rebuilding the shard
    left the site search pointing at a business list nobody had regenerated.
    """
    check = "--check" in sys.argv
    items = pages() + tools() + directories() + guides() + businesses()
    # EXACTLY ONE PLACE PRETTIFIES A URL (2026-10-04). Seven emission sites up there build
    # "u" from a file name, which is why the .html form kept creeping back into the search
    # results after the site went extensionless. Normalising here instead of at each one means
    # a new source added tomorrow cannot reintroduce it, and the rule lives in one function.
    import site_constants as C
    for i in items:
        i["u"] = C.pretty_url(i["u"])
    # stable order within a category, businesses after editorial content
    order = {"Tool": 0, "Guide": 1, "Directory": 2, "Manual": 3, "Page": 4, "Business": 5}
    items.sort(key=lambda x: (order.get(x["c"], 9), x["t"].lower()))
    body = json.dumps(items, separators=(",", ":"), ensure_ascii=False)
    text = (
        "/* Generated by scripts/build-search-index.py. Do not hand-edit.\n"
        "   Fields: t title, u url, c category, k keywords, d description, p phone, loc places served.\n"
        "   Every guide, tool, directory page and listed business, so the home search\n"
        "   reaches the whole site. Regenerate after adding pages or listings. */\n"
        "window.RV_SEARCH = %s;\n" % body)
    counts = {}
    for i in items:
        counts[i["c"]] = counts.get(i["c"], 0) + 1
    if check:
        on_disk = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if on_disk != text:
            print("  DRIFT: %s is not what the pages, listings and guides produce. "
                  "Run without --check." % OUT.relative_to(ROOT))
            return 1
        print("  %s matches: %d entries %s" % (OUT.relative_to(ROOT), len(items), counts))
        return 0
    OUT.write_text(text, encoding="utf-8")
    print("  wrote %s: %d entries %s" % (OUT.relative_to(ROOT), len(items), counts))
    return 0


if __name__ == "__main__":
    raise SystemExit(main() or 0)
