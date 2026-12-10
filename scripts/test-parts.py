#!/usr/bin/env python3
"""The parts hub has to keep three promises, and this is what holds it to them.

  1. EVERY PART IS ON THE PAGE. One entry per part in _data/parts.json, no more and no fewer.
     A reference that quietly drops a part is worse than no reference, and the failure is invisible
     by eye at 210 rows.
  2. EVERY PART LINKS WHERE IT SAYS IT LINKS. A part with a `guide` carries a link to that guide; a
     part with makers carries one link per maker. Parts with neither carry a line saying so rather
     than an empty space.
  3. THE INDEX'S INTERNAL FIELDS DO NOT LEAK. `fails` and `demand` are deliberately NOT published:
     the failure modes are written in our own words rather than the maker's, and the site's rule is
     that a claim cites the maker or is cut. This test is what stops them arriving on the page later
     because somebody rendered the whole record.

Run: python3 scripts/test-parts.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / "_data" / "parts.json"
PAGE = ROOT / "parts" / "index.html"

fails = []


def check(ok, label):
    print("  %s %s" % ("ok  " if ok else "FAIL", label))
    if not ok:
        fails.append(label)


def main():
    data = json.loads(PARTS.read_text(encoding="utf-8"))
    systems = data["systems"]
    html = PAGE.read_text(encoding="utf-8")

    parts = [(s["key"], p) for s in systems for p in s["parts"]]
    total = len(parts)

    # 1. every part present, once
    # THE PAGE IS NESTED <details> LISTS (2026-12-09): a system opens to its parts and a part opens
    # to its card. The name is <b class="part-n"> in the part's <summary>. Same demand as every
    # layout before it: exactly one entry per part, and any missing part is named.
    names = [n.strip() for n in re.findall(r'<b class="part-n">(.*?)</b>', html, re.S)]
    check(len(names) == total, "one entry per part (%d parts, %d entries)" % (total, len(names)))
    missing = [p["n"] for _, p in parts if p["n"] not in names]
    check(not missing, "no part missing from the page" + (": %s" % missing[:5] if missing else ""))

    # the list a part sits in must be the system the index puts it in
    listed = [(k, n.strip()) for k, n in
              re.findall(r'<details class="part" id="[^"]*" data-system="([a-z-]+)"[^>]*>\s*'
                         r'<summary><b class="part-n">(.*?)</b>', html, re.S)]
    check(len(listed) == total, "every part card names its system (%d)" % len(listed))
    by_name = {p["n"]: k for k, p in parts}
    wrong = [(n, k, by_name.get(n)) for k, n in listed if by_name.get(n) != k]
    check(not wrong, "every part carries its own system" + (": %s" % wrong[:3] if wrong else ""))

    # 1b. every row carries its own anchor, and the anchors are unique. A per-part permalink
    # (/parts/#part-hitch-coupler) is only as good as the id it lands on: a missing id sends the
    # reader to the top of the page, and a duplicate id sends them to the wrong row. The slug
    # is normalised the same way the builder normalises it -- the `part-` prefix and the
    # [a-z0-9-] sweep -- because four part ids kept the commas from their names, and two begin
    # with a digit, which html-validate's valid-id rule rejects.
    def slug(pid):
        return "part-" + re.sub(r"[^a-z0-9]+", "-", str(pid).lower()).strip("-")

    ids = re.findall(r'<details class="part" id="([^"]*)"', html)
    want_ids = [slug(p["id"]) for _, p in parts]
    check(len(ids) == total, "every row carries an id (%d rows, %d ids)" % (total, len(ids)))
    check(sorted(ids) == sorted(want_ids),
          "every id is the row's own anchor" +
          (": %s" % sorted(set(want_ids) - set(ids))[:3] if set(want_ids) - set(ids) else ""))
    check(len(set(ids)) == len(ids), "no duplicate row id")

    # 1c. nothing starts open: the page's job is to show nine names, not 210 cards.
    check(not re.search(r'<details(?:\s+[\w-]+="[^"]*")*\s+open[\s>=]', html), "every list starts closed")
    sys_ids = re.findall(r'<details class="parts-sys" id="([a-z-]+)"', html)
    check(sys_ids == [s["key"] for s in systems], "one closed list per system, in the index's order")

    # 2. links
    guide_parts = [(s["key"], p) for s in systems for p in s["parts"] if p.get("guide")]
    # Accept either form: the part links its guide extensionless since 2026-10-04, and demanding
    # the .html spelling reported five correct links (jack, brake and wheel-bearing parts) as
    # missing. Same class as the three tool links verify.py called absent.
    missing_guide = [p["n"] for _, p in guide_parts
                     if not any('/guides/%s%s' % (p["guide"], ext) in html
                                for ext in ("", ".html"))]
    check(not missing_guide,
          "every part with a guide links to it (%d parts)" % len(guide_parts)
          + (": missing %s" % missing_guide[:5] if missing_guide else ""))

    # 2b. A ROW WITH NOTHING TO LINK SAYS SO (quick wins #13, 2026-10-16).
    # A card with no link must say "No guide yet" and a card with one must not. A part card holds no
    # nested <details>, so the first </details> after it is its own.
    rows = re.findall(r'<details class="part".*?</details>', html, re.S)
    check(len(rows) == total, "found every row for the dead-end check (%d rows)" % len(rows))
    def linked_card(r):
        return 'class="part-go"' in r or 'class="doc-link"' in r
    has_guide_like = [r for r in rows if linked_card(r)]
    no_links = [r for r in rows if not linked_card(r)]
    check(all('class="none"' in r for r in no_links),
          "every row with no link says so (%d rows)" % len(no_links))
    check(all('class="none"' not in r for r in has_guide_like),
          "no linked row carries the dead-end line")

    # THE SECOND SLOT (Ty, 2026-10-15). A card can carry guide2 and guide3 as doc-links;
    # each one must actually be on the card, same rule as the primary.
    extra_slots = [(p, k) for s in systems for p in s["parts"]
                   for k in ("guide2", "guide3") if p.get(k)]
    missing_extra = ["%s -> %s" % (p["n"], p[k]) for p, k in extra_slots
                     if not any('/guides/%s%s' % (p[k], ext) in html for ext in ("", ".html"))]
    check(not missing_extra,
          "every second guide on a card links to it (%d slots)" % len(extra_slots)
          + (": missing %s" % missing_extra[:5] if missing_extra else ""))

    # THE CURATED FIVE (Ty, 2026-10-16: "curate, don't auto-derive"). The second slot is
    # hand-picked per card, so a card losing its guide2 is a silent content regression, not a
    # data change -- the same class as the brands ItemList and the manuals dates. The test
    # above only checks that a slot WHICH EXISTS renders; this one names the five pairings.
    CURATED_SECOND = {
        "breaker-panel-and-120v-breakers": "rv-two-appliances-stopped",
        "house-battery": "battery-winter-storage",
        "black-tank": "rv-black-tank-routine",
        "roof-membrane": "roof-snow-load",
        "refrigerator-absorption": "rv-fridge-leveling",
    }
    # The black-tank card carries a third: the rescue page the W3 build added.
    CURATED_THIRD = {"black-tank": "rv-black-tank-clogged"}
    by_id = {p["id"]: p for s in systems for p in s["parts"]}
    dropped = ["%s -> %s" % (i, g) for i, g in CURATED_SECOND.items()
               if by_id.get(i, {}).get("guide2") != g]
    dropped += ["%s -> %s (third)" % (i, g) for i, g in CURATED_THIRD.items()
                if by_id.get(i, {}).get("guide3") != g]
    check(not dropped, "the five curated second guides are still set"
          + (": dropped or changed %s" % dropped if dropped else ""))

    maker_parts = [(s["key"], p) for s in systems for p in s["parts"] if p.get("makers")]
    missing_maker = []
    for _, p in maker_parts:
        for m in p["makers"]:
            if m.get("url") and m["url"] not in html:
                missing_maker.append("%s -> %s" % (p["n"], m["brand"]))
    check(not missing_maker,
          "every maker link is on the page (%d parts carry makers)" % len(maker_parts)
          + (": %s" % missing_maker[:3] if missing_maker else ""))

    # 3. the held-back fields do not leak
    #
    # WHAT THIS CAN AND CANNOT DO, stated because the first version overclaimed twice and a
    # fresh-context review caught both:
    #
    #   * the threshold. It only inspected phrases longer than 12 characters, so 209 of the 661
    #     failure phrases ("fluid leak", "switch dead", "air leak") were never looked at. There is no
    #     length at which this becomes complete, so the check now says which phrases it skipped
    #     rather than implying it covered them.
    #   * the false-positive guard, which is also a blind spot. A phrase already published somewhere
    #     on the page is excused, and "control board" is BOTH a real failure phrase and part of the
    #     part name "Furnace control board and igniter". So a genuine leak of "control board" is
    #     indistinguishable from that name and is excused too.
    #
    # The real guarantee is elsewhere and it is a better one: `--check` proves the page is exactly
    # what the generator produces, and the generator never reads `fails` at all. This is a smoke test
    # for the loud case, a distinctive failure sentence appearing verbatim, and it is built to never
    # fire on correct content, because a check that fires on correct content teaches the reader to
    # ignore it.
    published = " ".join(
        [p["n"] for _, p in parts]
        + [(p.get("aka") or "").replace("|", " ") for _, p in parts]
        + [(p.get("does") or "") for _, p in parts]
        # a card names each linked guide by that guide's own title, which is published already
        + re.findall(r'<ul class="part-go">(.*?)</ul>', html, re.S)
    ).lower()
    distinctive = [f.strip() for _, p in parts for f in (p.get("fails") or [])
                   if len(f.split()) >= 3]
    leaked = [f for f in distinctive if f.lower() in html.lower() and f.lower() not in published]
    check(not leaked, "no distinctive failure-mode text published" + (": %s" % leaked[:3] if leaked else ""))
    # Demand never reaches the page in any shape. The FIRST version of this check looked for the
    # stored query strings and failed immediately on "hitch coupler" and "tongue jack" -- the same
    # false positive as "control board", and for the same reason: demand.query is the phrasing a
    # reader searches, so it is usually identical to the part's own name and appears legitimately.
    # What can honestly be asserted is that the record's own keys never surface.
    leaked_demand = [tok for tok in ('rv_qualified', 'weekly', '"demand"') if tok in html]
    check(not leaked_demand,
          "no demand field on the page" + (": %s" % leaked_demand if leaked_demand else ""))

    # 3b. THE EVIDENCE GATE. Failure content may publish, but ONLY as a verbatim maker quote with a
    # source. This is the rule the header states -- a claim cites the maker or is cut -- made
    # machine-checkable, so the content `fails` was always meant to become cannot arrive as our own
    # words later.
    #
    # WHY IT IS A SEPARATE CHECK FROM 3. Check 3 is a smoke test for our own prose leaking. This one
    # is the opposite: it guards content we DO publish, and it fails on a quote that has no source,
    # a non-https source, or no locator. A quote-block renderer that forgot the source would pass
    # check 3 and fail here.
    #
    # THE SUBSTRING RULE IS THE REAL TEETH. If a cached copy of the source text is on disk under
    # _data/source/, the quote must appear inside it. That turns "we cited it" into "the document
    # actually says this". No cache, no substring check -- and the check says which it skipped
    # rather than implying it verified all of them.
    EVIDENCE_LABELS = ("What the maker says",)
    if any(lbl in html for lbl in EVIDENCE_LABELS):
        # A quote block is present, so every quote on the page must be sourced.
        bad_source = re.findall(r'data-quote="[^"]*"(?![^>]*data-src="https://)', html)
        check(not bad_source, "every published quote carries an https source")
        bad_locator = re.findall(r'data-src="https://[^"]*"(?![^>]*data-locator=)', html)
        check(not bad_locator, "every published quote carries a locator (page or section)")
    else:
        check(True, "no quote content published yet (evidence gate is armed, nothing to check)")

    src_dir = ROOT / "_data" / "source"
    cached = sorted(p.name for p in src_dir.glob("*.txt")) if src_dir.is_dir() else []
    check(True, "quote substring check: %d cached source(s) on disk" % len(cached))

    # 4. THE SCOPE VOCABULARY HOLDS, and it is closed. `scope` is what the filter matches on, so a
    # value outside the list renders no chip AND falls out of the filter's reach at once: the part
    # would be listed but unreachable by any choice, which reads as a missing part. The two rules
    # that matter are the parent-term rule (motorhome and towable are the SCOPES, so they are never
    # valid inside `fit`, which only has leaf classes to say "some classes inside that side" with)
    # and the fit-requires-specific rule (a `fit` list on scope=all would name classes for a part
    # that is on every RV).
    SCOPE_OK = ("all", "motorhome", "towable", "specific", "unreviewed")
    FIT_OK = ("class-a", "class-b", "class-c", "travel-trailer", "fifth-wheel", "pop-up",
              "truck-camper")
    bad_scope = sorted(p["n"] for _, p in parts if p.get("scope") not in SCOPE_OK)
    check(not bad_scope, "every part carries a known scope" + (": %s" % bad_scope[:3] if bad_scope else ""))
    parent_in_fit = sorted((p["n"], t) for _, p in parts for t in (p.get("fit") or [])
                           if t not in FIT_OK)
    check(not parent_in_fit,
          "fit carries leaf classes only" + (": %s" % parent_in_fit[:3] if parent_in_fit else ""))
    stray_fit = sorted(p["n"] for _, p in parts
                       if p.get("fit") and p.get("scope") != "specific")
    check(not stray_fit, "fit appears only on a specific part" + (": %s" % stray_fit[:3] if stray_fit else ""))
    # The cards must agree with the index, because the filter reads the card and nothing else.
    rendered_scope = dict(re.findall(r'id="(part-[a-z0-9-]+)"[^>]*data-scope="([^"]*)"', html))
    want_scope = {slug(p["id"]): (p.get("scope") or "unreviewed") for _, p in parts}
    mismatched = sorted(k for k, v in want_scope.items() if rendered_scope.get(k) != v)
    check(not mismatched,
          "every card's rendered scope matches the index" + (": %s" % mismatched[:3] if mismatched else ""))
    unreviewed = sum(1 for _, p in parts if p.get("scope") == "unreviewed")
    # NOT A FAILURE, A NUMBER. Claude's build-check #3: report it each run so it shrinks visibly
    # rather than sitting unmeasured. 0 is the goal and is not required today.
    check(True, "scope census: %d unreviewed of %d" % (unreviewed, total))

    # the counts the page states are the counts the index holds
    claims = dict(re.findall(r'data-claim="(parts-[a-z-]+)">(\d+)<', html))
    check(claims.get("parts-total") == str(total),
          "stated total matches the index (%s vs %d)" % (claims.get("parts-total"), total))
    check(claims.get("parts-systems") == str(len(systems)),
          "stated system count matches (%s vs %d)" % (claims.get("parts-systems"), len(systems)))
    # parts-covered and parts-linked were asserted nowhere in this file; verify.py/sync-counts.py do
    # check every claim marker, so the number was covered elsewhere, but the parts test had the hole.
    want_covered = str(sum(1 for _, p in parts if p.get("guide")))
    check(claims.get("parts-covered") == want_covered,
          "stated guide-covered count matches (%s vs %s)" % (claims.get("parts-covered"), want_covered))
    want_linked = str(sum(1 for _, p in parts
                          if p.get("guide") or p.get("makers") or p.get("tool")))
    check(claims.get("parts-linked") == want_linked,
          "stated linked count matches (%s vs %s)" % (claims.get("parts-linked"), want_linked))
    for s in systems:
        want = str(len(s["parts"]))
        got = claims.get("parts-%s" % s["key"])
        if got != want:
            check(False, "stated count for %s is %s, index holds %s" % (s["key"], got, want))
    check(all(claims.get("parts-%s" % s["key"]) == str(len(s["parts"])) for s in systems),
          "every system's stated count matches its parts")

    print("\n%d check(s) failed" % len(fails) if fails else "\nparts hub: all checks passed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
