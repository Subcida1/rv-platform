#!/usr/bin/env python3
"""Build every listing-derived thing on the site from _data/listings/<state>.json.

WHY. Hand-editing 300 KB of JavaScript stopped working at a few hundred records: it
is why Oregon had 46 listings and the other two states had whatever was typed once.
The JSON is the source of truth now, and this file is the only thing that writes
anything derived from it:

    assets/js/listings/listings-<st>.js      the shard the finder reads
    directory/<state>.html                   the stats strip, the JSON-LD ItemList,
                                             the region sections, the <body> state
                                             attributes, the two data script tags
    directory/index.html                     the per-state tiles
    index.html                               "RV service providers listed"

One derivation, one writer. Until 2026-09-27 the directory half of sync-counts.py and
all of sync-directory-schema.py wrote into these same pages, which is how two numbers
on one page came to disagree.

WHAT OWNS WHAT. Everything this file writes sits between markers or in an element with
a fixed id, and `--check` rebuilds every one of them in memory and compares to disk, so
a hand edit to generated content is a build failure rather than a surprise later. The
script tags are inside markers for the reason a bridge lane's review gave: they used to
be owned by nobody, and a page that loads the wrong state's file looks plausible in
both files.

    python3 scripts/build-listings.py --import   one-time: existing shards -> JSON
    python3 scripts/build-listings.py            write everything
    python3 scripts/build-listings.py --check    fail on any drift, write nothing
"""

import html
import json
import math
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import site_constants as C  # noqa: E402
import listing_row as _lr  # noqa: E402  the ONE row renderer shared with build-town-pages.py
from place_names import canonical  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "_data" / "listings"
SHARDS = ROOT / "assets" / "js" / "listings"
SITE = "https://originrv.com"

# Which page presents which state. The hub is not a state page and carries tiles only.
# The slug is the page and the file name; the code is the USPS code and it lives in
# the JSON. Conflating them shipped a shard called window.RV_LISTINGS_or, which the
# finder never looks for and the page-state gate rejects.
PAGES = {slug: code.upper() for code, slug in C.state_shards().items()}

# Fields a listing must carry, and the ones that are optional by state. `r` (roadside)
# is absent from every California record, `radius` exists only in Oregon and `spec`
# only in Oregon and Washington: a validator that demanded them would fail two states
# on data that is correct.
REQUIRED = ("n", "c", "p", "d", "t")
OPTIONAL = ("u", "e", "r", "g", "base", "areas", "radius", "region", "spec", "reg",
            # owner-submitted: `own` marks a listing that came through the claim form and
            # was approved by a person, `ph` is its rehosted photo(s). Both are written by
            # scripts/apply-claims.py, never by hand.
            "own", "ph",
            # a confirmed shop address, where it was read and when, and its coordinates
            "addr", "addr_src", "addr_on", "ll",
            # provenance: what the finder recorded as evidence for this record. Not
            # shipped, see shard_text.
            "evidence")
TYPE_LABEL = {"mobile": "Mobile technician", "center": "Service center",
              "both": "Mobile and shop"}
START, END = "<!-- LISTINGS:REGIONS-START -->", "<!-- LISTINGS:REGIONS-END -->"
HUB_LIST = "SCHEMA:STATES"
TAGS_START, TAGS_END = "<!-- LISTINGS:SCRIPTS-START -->", "<!-- LISTINGS:SCRIPTS-END -->"
SCHEMA_START, SCHEMA_END = "<!-- SCHEMA:PROVIDERS-START -->", "<!-- SCHEMA:PROVIDERS-END -->"
# The lede. Hand-copied onto all 50 pages until 2026-10-15, which is how it kept claiming
# roadside help in states that have none; see lede_text() for the whole story.
LEDE_START, LEDE_END = "<!-- LEDE:START -->", "<!-- LEDE:END -->"

# The claim card. It was the same 38 lines hand-copied into all twelve state pages and
# absent from the hub, which is why the footer link "/directory/index.html#claim" pointed
# at an anchor that did not exist on any page it could reach. Written once, injected inside
# markers the way the nav and the footer are, so the hub can take a claim and there is no
# thirteenth copy to keep in step.
CLAIM_START, CLAIM_END = "<!-- CLAIM:START -->", "<!-- CLAIM:END -->"
# THE TOWN INDEX (2026-11-21). 950 generated town pages were reachable only from the
# sitemap and from each other: 0 of 50 state pages carried a single link to any of their
# own town pages, and Google had indexed 0 of 789 inspected town URLs ("Discovered,
# currently not indexed"). The state pages are the strongest pages in the directory, so the
# fix is a plain list of every town in the state, one link each, emitted here as its own
# block. It sits after the intro/finder and before the regional business groupings: the
# regions are a business taxonomy with no town with a single listing in them, so nesting
# towns under regions orphans exactly the pages this is here to link. Written against
# _data/towns.json, the same file build-town-pages.py reads, so the list and the sitemap
# cannot drift. See references/state-town-links.md for the measurement.
TOWNS_START, TOWNS_END = "<!-- LISTINGS:TOWNS-START -->", "<!-- LISTINGS:TOWNS-END -->"
# NO "Free forever" BADGE IN THIS CARD (2026-10-13). It sat beside "Free, permanent, yours to
# control" and said the same thing twice; a chip that repeats the sentence next to it is
# furniture, and this one had been flagged three times before it came out. The note lives here
# rather than as an HTML comment so it does not ship to readers on every directory page.
CLAIM_CARD = """      <div class="form-card  sp-34" id="claim">
        <div class="flex between gap">
          <div>
            <h3>List your RV business</h3>
            <p class="form-sub"><strong>RV service providers only.</strong> RV repair and service must be your business. If RVs are just one of the vehicles you work on, as at a tire shop, auto shop or truck shop, you are a vehicle service provider and will not be listed. Washing and detailing businesses are not listed. Free, permanent, yours to control. A person checks every listing before it goes up.</p>
          </div>
        </div>
        <div class="claim-tabs" role="group" aria-label="Add a business or claim a listing">
          <label class="claim-tab"><input type="radio" name="cl-kind" value="new" checked><span>Add my business</span></label>
          <label class="claim-tab"><input type="radio" name="cl-kind" value="claim"><span>My business is already listed</span></label>
        </div>
        <form id="claim-form" class="form-stack sp-16 as-new" novalidate>
          <input type="hidden" id="cl-idem" value="">
          <noscript><p class="hint">This form needs JavaScript turned on.</p></noscript>
          <div class="fld only-claim">
            <label for="cl-pick-st">State<span class="req">*</span></label>
            <select id="cl-pick-st"><option value="">Choose your state</option></select>
            <span class="err" id="cl-pick-st-err"></span>
          </div>
          <div class="fld only-claim">
            <label for="cl-pick">Your business<span class="req">*</span></label>
            <select id="cl-pick" disabled><option value="">Choose a state first</option></select>
            <span class="err" id="cl-pick-err"></span>
            <p class="hint" id="cl-pick-msg" role="status" aria-live="polite"></p>
            <button type="button" class="claim-linkbtn" id="cl-pick-add">My business is not in this list. Add it instead.</button>
          </div>
          <div class="fld only-new">
            <label for="cl-name">Business name<span class="req">*</span></label>
            <input id="cl-name" type="text" placeholder="e.g. Michigan RV Repair" autocomplete="organization" required>
            <span class="err" id="cl-name-err"></span>
          </div>
          <div class="form-row-2 only-new">
            <div class="fld">
              <label for="cl-city">City</label>
              <input id="cl-city" type="text" placeholder="e.g. Eugene" autocomplete="address-level2">
              <span class="err" id="cl-city-err"></span>
            </div>
            <div class="fld">
              <label for="cl-st">State<span class="req">*</span></label>
              <input id="cl-st" type="text" placeholder="OR" maxlength="2" class="upper" required>
              <span class="err" id="cl-st-err"></span>
            </div>
          </div>
          <div class="form-row-2">
            <div class="fld">
              <label for="cl-who">Your name<span class="req">*</span></label>
              <input id="cl-who" type="text" placeholder="Owner or manager" autocomplete="name" required>
              <span class="err" id="cl-who-err"></span>
            </div>
            <div class="fld">
              <label for="cl-email">Email<span class="req">*</span></label>
              <input id="cl-email" type="email" placeholder="you@your-business.com" autocomplete="email" required>
              <span class="err" id="cl-email-err"></span>
            </div>
          </div>
          <div class="fld">
            <label for="cl-phone">Phone<span class="req only-new">*</span></label>
            <input id="cl-phone" type="tel" placeholder="(616) 555-0123" autocomplete="tel">
            <span class="hint" id="cl-phone-hint">The number customers should call. It is not published until a person confirms the business.</span>
            <span class="err" id="cl-phone-err"></span>
          </div>
          <div class="fld">
            <label for="cl-site">Website</label>
            <input id="cl-site" type="url" placeholder="https://your-site.com" autocomplete="url">
            <span class="hint">Optional. A working link helps more nearby RVers find you.</span>
          </div>
          <div class="fld only-new">
            <label for="cl-type">What kind of business<span class="req">*</span></label>
            <select id="cl-type">
              <option value="">Choose one</option>
              <option value="mobile">Mobile technician, comes to the RV</option>
              <option value="center">Shop or service center</option>
              <option value="both">Both</option>
            </select>
            <span class="err" id="cl-type-err"></span>
          </div>
          <div class="fld only-new">
            <label class="claim-license"><input type="checkbox" id="cl-rv"> <span>We are an RV service provider. We are not a general vehicle, tire, washing or detailing business that also takes RVs.<span class="req">*</span></span></label>
            <span class="err" id="cl-rv-err"></span>
          </div>
          <div class="fld only-new">
            <label for="cl-services">What you work on</label>
            <input id="cl-services" type="text" placeholder="e.g. appliances, slide-outs, roof reseal">
            <span class="hint">A few words. These appear as tags on your listing.</span>
          </div>
          <div class="fld only-new">
            <label for="cl-areas">Towns you cover</label>
            <input id="cl-areas" type="text" placeholder="e.g. Grand Rapids, Wyoming, Kentwood">
          </div>
          <div class="fld">
            <label for="cl-desc">Your description</label>
            <textarea id="cl-desc" rows="5" maxlength="1000"></textarea>
            <span class="hint">Shown on your listing after a person approves it. Up to 1,000 characters.</span>
          </div>
          <div class="fld">
            <label for="cl-note">Anything we should know</label>
            <textarea id="cl-note" rows="3" maxlength="500" placeholder="Optional. Never shown on the site."></textarea>
          </div>
          <fieldset class="claim-photos">
            <legend>Photos <span class="claim-opt">Optional. A shopfront, a service truck, or a job in progress.</span></legend>
            <div class="form-row-2">
              <div class="fld">
                <label for="cl-photo1">Photo 1</label>
                <input id="cl-photo1" data-photo type="file" accept="image/jpeg,image/png,image/webp">
              </div>
              <div class="fld">
                <label for="cl-photo2">Photo 2</label>
                <input id="cl-photo2" data-photo type="file" accept="image/jpeg,image/png,image/webp">
              </div>
            </div>
            <div class="fld">
              <label for="cl-photos-url">Or a link to your photos</label>
              <input id="cl-photos-url" type="text" placeholder="https://... (up to three, separated by spaces)">
              <span class="hint">A page or post with your photos is fine. We copy the image, so it does not depend on that page staying up.</span>
            </div>
            <label class="claim-license"><input type="checkbox" id="cl-license"> <span>These photos are mine, or I have permission to let OriginRV publish them on this listing.</span></label>
            <span class="err" id="cl-license-err"></span>
          </fieldset>
          <div class="cf-turnstile" id="cl-turnstile" data-sitekey="" data-size="flexible" hidden></div>
          <input type="checkbox" name="botcheck" class="hidden" tabindex="-1" aria-hidden="true">
          <p class="hint">We email you to confirm it is really you, then a person checks the listing before it goes live. Nothing appears on the site until that check is done. We keep your email and what you sent only for that; a claim we do not use is deleted after about 90 days. See <a href="/privacy">privacy</a>.</p>
          <button class="btn btn-gb btn-block sp-4" type="submit" id="cl-submit">Add my business</button>
        </form>
      </div>"""


CLAIMS = ROOT / "_data" / "claims.json"


def claim_slug(name):
    """The name half of a listing key. MUST match slug() in workers/claim-form.js: a
    mismatch does not raise, it quietly files an owner's correction under a key no
    record carries, so the override silently never renders."""
    s = str(name or "")
    for a, b in (("&amp;", "&"), ("&#39;", "'"), ("&#x27;", "'"), ("&quot;", '"'),
                 ("&lt;", "<"), ("&gt;", ">")):
        s = s.replace(a, b)
    s = s.lower().replace("&", " and ").replace("'", "").replace("\u2019", "")
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")


def assert_claim_card_default(card):
    """The card's default intent is one fact written in two places. Prove they agree.

    "Add my business" is the default because most owners who reach this card are not on it
    yet. The template states that twice: a radio carries `checked`, and the form carries
    `as-new` so a visitor with scripting off gets the longer set of fields. 1003 pages ship
    this one string, and a mismatch between the two is invisible to every test that runs with
    JavaScript, because paintKind() rewrites both from the radio at load. So both tokens are
    read here, from the string itself."""
    assert 'value="new" checked' in card, "CLAIM_CARD: the default intent must be 'new'"
    assert re.search(r'<form id="claim-form" class="[^"]*\bas-new\b', card), \
        "CLAIM_CARD: the form must ship as-new, or the no-JS render is the claim field set"
    assert "\u2014" not in card, "CLAIM_CARD: no em dashes"
    assert not re.search(r"\brig\b", card), (
        "CLAIM_CARD: RV vocabulary only; the house rule bans the slang term for an RV")


assert_claim_card_default(CLAIM_CARD)


def assert_claim_keys_unique(state, rows):
    """Every listing in a state has to slug to its own listing key.

    The claim card now offers the state's own records as a pick list, and the value it sends
    back is the record's own name, which the Worker slugs into the key an override is filed
    under. Two names in one state that slug the same would make "the business you picked"
    ambiguous: the owner who chose the second would be correcting the first one's record. A
    collision is refused here rather than discovered by that owner, and it is fixed in the
    data (rename the record), never in the picker."""
    seen = {}
    for row in rows:
        key = claim_slug(row.get("n"))
        if not key:
            continue
        if key in seen:
            sys.exit("FAIL  %s: %r and %r share the listing key %r, so the claim picker "
                     "cannot tell them apart" % (state, seen[key], row.get("n"), key))
        seen[key] = row.get("n")


def merge_claims(data):
    """Apply _data/claims.json to the state's records.

    This is the ONE place owner data enters a build, which is why it lives in
    read_state(): every generated surface (state page, town pages, the JS shard, the
    schema block) reads through here, so an approved phone reaches all of them or none.
    The file is written by scripts/apply-claims.py from the Worker's /claim/export,
    which can only see approved rows. If the file is absent or empty the build is
    byte-identical to one from before the claim form existed.
    """
    if not CLAIMS.exists():
        return data
    try:
        claims = json.loads(CLAIMS.read_text(encoding="utf-8"))
    except ValueError:
        sys.exit("FAIL  _data/claims.json is not valid JSON")
    st = str(data.get("state", "")).upper()
    overrides = claims.get("overrides") or {}
    applied = 0
    for row in data["listings"]:
        key = claim_slug(row.get("n"))
        o = overrides.get(st.lower() + ":" + key) if key else None
        if not o:
            continue
        if o.get("phone"):
            row["p"] = o["phone"]
        if o.get("website"):
            row["u"] = o["website"]
        if o.get("description"):
            # What the owner wrote is the whole text: keeping our `spec` line in front
            # of it would show words they did not write and cannot edit.
            row["d"] = o["description"]
            row.pop("spec", None)
        if o.get("ph"):
            row["ph"] = o["ph"]
        row["own"] = True
        applied += 1
    fresh = (claims.get("new_listings") or {}).get(st, [])
    have = {r.get("n") for r in data["listings"]}
    for payload in fresh:
        rec = {k: v for k, v in payload.items() if not k.startswith("_")}
        if rec.get("n") in have:
            sys.exit("FAIL  _data/claims.json adds %r to %s, but that name is already a "
                     "record. Reject or merge the claim instead." % (rec.get("n"), st))
        data["listings"].append(rec)
        have.add(rec.get("n"))
    if applied or fresh:
        print("claims   %s: %d override(s), %d owner listing(s)" % (st, applied, len(fresh)))
    return data


def read_state(slug):
    src = DATA / ("%s.json" % slug)
    if not src.exists():
        sys.exit("no %s (run: python3 scripts/build-listings.py --import)" % src.relative_to(ROOT))
    return merge_claims(json.loads(src.read_text(encoding="utf-8")))


def regions_of(data, row):
    """Which sections a listing appears under, in order.

    Usually derived from its base town, through one editable table per state, so the
    grouping is not repeated on 90 records and adding a listing forces a decision
    about where it belongs. A record may instead carry `reg` outright when it has no
    base: two Oregon mobile techs name no single town, one covering the whole coast
    and one covering both central and southern Oregon, and a listing that is in two
    areas belongs in two sections rather than being dropped from both.
    """
    explicit = row.get("reg")
    if explicit:
        got = [explicit] if isinstance(explicit, str) else list(explicit)
    else:
        base = row.get("base")
        if not base:
            sys.exit("FAIL  %s: %r has no base and no reg, so it would not appear in any "
                     "section" % (data["state"], row.get("n")))
        table = data.get("region_of", {})
        if base not in table:
            sys.exit("FAIL  %s: base %r has no region in region_of" % (data["state"], base))
        got = [table[base]]
    keys = [r["key"] for r in data.get("regions", [])]
    for k in got:
        if k not in keys:
            sys.exit("FAIL  %s: %r is in undeclared region %r" % (data["state"], row.get("n"), k))
    return got


def validate(data, slug):
    bad = []
    keys = [r["key"] for r in data.get("regions", [])]
    if not keys:
        bad.append("no regions declared")
    if len(set(keys)) != len(keys):
        bad.append("a region key is declared twice")
    used = set()
    seen = set()
    for row in data["listings"]:
        name = row.get("n", "(unnamed)")
        if name in seen:
            bad.append("%s appears twice" % name)
        seen.add(name)
        # a profile shows five photos at most
        if len(row.get("ph") or []) > 5:
            bad.append("%s: more than 5 photos" % name)
        # tags print on the card as written; "t: mobile" and "e: true" reached 42 Texas cards
        for tag in row.get("g") or []:
            if re.match(r"[a-z_]+: ", tag):
                bad.append("%s: tag %r is a field name, not words for a reader" % (name, tag))
        for f in REQUIRED:
            if not str(row.get(f, "")).strip():
                bad.append("%s: no %s" % (name, f))
        if row.get("t") not in TYPE_LABEL:
            bad.append("%s: type %r must be mobile, center or both" % (name, row.get("t")))
        # e and r are independent, and a business may hold both. The rule used to forbid it;
        # the 2026-09-28 New Mexico pass showed why that was wrong (see below).
        if row.get("addr"):
            if row.get("t") == "mobile":
                bad.append("%s: a mobile business has no shop address" % name)
            if not _lr.split_addr(row["addr"]):
                bad.append("%s: addr must read 'street, city, ST 12345' and not be a PO box" % name)
            for f in ("addr_src", "addr_on"):
                if not row.get(f):
                    bad.append("%s: addr without %s" % (name, f))
        elif row.get("ll"):
            bad.append("%s: ll without addr" % name)
        unknown = set(row) - set(REQUIRED) - set(OPTIONAL)
        if unknown:
            bad.append("%s: unknown field(s) %s" % (name, ", ".join(sorted(unknown))))
        for reg in regions_of(data, row):
            used.add(reg)
    for k in keys:
        if k not in used:
            bad.append("region %r has no listings: an unused region is a typo or a "
                       "renamed key, and either way it renders as an empty section" % k)
    if data.get("state") != (PAGES.get(slug) or slug[:2].upper()):
        bad.append("state %r is not the USPS code for %s" % (data.get("state"), slug))
    # The slug is the file name; the display name is what a reader sees. They must be the same
    # place, and the first version compared them literally, which failed the moment a state had
    # two words in it: the page says "RV Repair in New Mexico" and the file is newmexico.json.
    if re.sub(r"[^a-z]", "", data.get("name", "").lower()) != re.sub(r"[^a-z]", "", slug):
        bad.append("name %r does not match the file name %s" % (data.get("name"), slug))
    if bad:
        print("FAIL  %s" % (DATA / ("%s.json" % slug)).relative_to(ROOT))
        for b in bad:
            print("  " + b)
        sys.exit(1)


def counts(rows):
    return {
        "total": len(rows),
        # A "both" business comes to you AND takes drop-offs, so it counts in each.
        "mobile": sum(1 for r in rows if r.get("t") != "center"),
        "center": sum(1 for r in rows if r.get("t") != "mobile"),
        # Brandt, 2026-10-13: keep the counts and label the overlap rather than making the
        # buckets exclusive. A "both" business is in mobile AND center, so mobile + center
        # exceeds the total; showing the overlap is what makes the three numbers add up.
        "both": sum(1 for r in rows if r.get("t") == "both"),
        "road": sum(1 for r in rows if r.get("r")),
        "emerg": sum(1 for r in rows if r.get("e")),
    }


def title_text(name, c):
    """The state page title, from the same rows as the cards on the page.

    "Providers", not "Shops", because many of them are mobile only, and parentheses because the
    mobile ones are inside the total. A state with no mobile provider drops the parentheses.
    """
    title = "RV Repair in %s: %d Providers" % (name, c["total"])
    if c["mobile"]:
        title += " (%d Mobile)" % c["mobile"]
    assert len(title) <= 60, "%s: title is %d characters, over 60" % (name, len(title))
    return title


def put_title(text, title, slug):
    """Write the title into <title>, og:title and twitter:title, or stop: the three must agree."""
    for pattern in (r"(<title>)[^<]*(</title>)",
                    r'(<meta property="og:title" content=")[^"]*(")',
                    r'(<meta name="twitter:title" content=")[^"]*(")'):
        text, n = re.subn(pattern, lambda m: m.group(1) + esc(title) + m.group(2), text)
        assert n == 1, "%s: expected one match for %s, found %d" % (slug, pattern, n)
    return text


def _join(parts, oxford=False):
    """'a', 'a and b', 'a, b and c' -- with an optional Oxford comma.

    The Oxford flag exists to keep the strings that were already on the site byte-identical:
    the schema description never carried one and the `about` line always did.
    """
    if len(parts) == 1:
        return parts[0]
    if len(parts) == 2:
        return "%s and %s" % (parts[0], parts[1])
    return "%s%s and %s" % (", ".join(parts[:-1]), "," if oxford else "", parts[-1])


# A unique opening line for the thinnest state pages (Audit #6). The generic three-sentence
# explanation reads identically on all 50 pages; a thin state gets one sentence grounded in its
# own geography and season so a deep arrival on a phone stops scanning. Every line is a stable,
# defensible fact about the state -- none state a sourced statistic, because none need one. Any
# state without an entry keeps the generic lede. Keyed by the two-letter code `data["state"]`.
STATE_INTRO = {
    "HI": "Hawaii is an island chain, so RVing here is short coastal hauls and camper vans, not long Interstate treks. "
          "Every business listed here is on Oahu; we have found none on the other islands yet. ",
    "DE": "Delaware is small -- under a hundred miles long -- but its beach towns pack a real summer RV season. ",
    "RI": "Rhode Island is the smallest state, and its whole coast is a short drive, so its RV crowd is mostly local and seasonal. ",
    "VT": "Vermont's Green Mountains mean winding roads and a short, cold-shoulder RV season. ",
    "AK": "Alaska is enormous and thinly settled; the service bays sit in the towns, and long distances pull a mobile tech. ",
    "MA": "Massachusetts is dense and its RV season is a summer act, strongest out toward the Cape. ",
    "MT": "Montana is big sky and longer distances between help; summer tourism toward Glacier draws the RV season. ",
    "ND": "North Dakota winters are harsh and the season is short, so much of its RV work rides on the shoulder months. ",
    "NE": "Nebraska's RV traffic runs along I-80, the cross-country artery that cuts the whole state. ",
    "WY": "Wyoming's RV season tracks its parks -- Yellowstone and Grand Teton are the draw -- and help sits far apart. ",
    "UT": "Utah's national parks pull RVs year-round, though summer heat pushes many to the shoulder seasons. ",
    "ME": "Maine's coast and Acadia make it a summer RV destination; the season here runs warm-weather only. ",
    "NV": "Nevada is high desert and drives year-round, but the summer heat keeps its RV crowd moving early and late. ",
    "WV": "West Virginia's hilly backcountry keeps RV work scattered; a mobile tech bridges the mountain gaps. ",
    "MS": "Mississippi's Gulf Coast carries most of its RV season, with campgrounds hugging the beaches. ",
    "NH": "New Hampshire's White Mountains are the draw, and the RV season follows the summer and the foliage. ",
    "NM": "New Mexico is high desert with mild winters, so its RV season runs nearly year-round. ",
}


def lede_text(data):
    """The state page's opening paragraph, with its closing claim built from the counts.

    THE OPENING is the state's own geography and season: the thin-state set keys off STATE_INTRO,
    and every other state keeps the generic two-kinds-of-repair explanation. THE CLOSING SENTENCE
    is a claim about what is in THIS state, and it used to be hand-copied onto all 50 pages, so it
    kept claiming things eleven states do not have: New Mexico, Hawaii and Delaware carried "along
    with emergency roadside help for breakdowns on the highway" with zero roadside-flagged listings,
    and Hawaii -- whose two listings are both mobile technicians -- opened the claim with "Both are
    here" while having no service centers at all.

    So the claim is generated from the same counts the stats strip shows. A state with no roadside
    listings does not get the roadside clause; a state with only one kind of business does not get
    "both". Generated rather than hand-written for the reason the rest of this file exists: the
    claim is a fact about the data, and the data keeps changing (the thin-states pass added listings
    to ten states while this was written).
    """
    c = counts(data["listings"])
    if c["mobile"] and c["center"]:
        close = "Both are here"
    elif c["mobile"]:
        close = "Mobile technicians are here"
    else:
        close = "Service centers are here"
    # ONE ROADSIDE PROVIDER IS NOT A NETWORK (Neo directory 12th #3, Wyoming: 1 of 20 rows
    # roadside-flagged). The clause states the count when there is exactly one, the way the
    # stats strip beside it does; two or more keep the plain claim.
    # THE FLAG IS THE WORK, NOT THE TRAVEL (2026-12-26). `r` means the business works on the
    # chassis, engine or brakes (audit-tags.py). More than half of those rows are repair shops, so
    # this clause must not promise a stranded reader that somebody will come out.
    if c["road"] > 1:
        close += ", and some work on the chassis, engine or brakes"
    elif c["road"] == 1:
        close += ", and one works on the chassis, engine or brakes"
    heading = STATE_INTRO.get(data["state"], "")
    return (heading +
            "There are two kinds of RV repair. The difference is whether you can move your RV. "
            "If you cannot, you need a mobile technician who comes to you. If you can drive it, "
            "a service center has the bays and parts for bigger jobs. " + close + ".")


def stuck_answer(data):
    """The answer to "Who do I call if my RV will not move?", built from this state's own rows.

    Until 2026-12-26 all 50 pages said every Roadside business "comes to you or dispatches". Eight
    states had no roadside row at all and 102 of the 191 rows were repair shops, so a stranded
    reader was sent to an empty list or to a shop that never said it travels.
    """
    kinds = [r["t"] for r in data["listings"] if r.get("r")]
    if not kinds:
        return ("No roadside business is listed in %s yet. Choose Comes to you above for a mobile "
                "technician, or call your roadside assistance plan or a towing company that "
                "handles RVs." % data["name"])
    if len(kinds) == 1:
        who = "The one business there works on the vehicle itself, not only what is inside it. "
        travel = ("It is a repair shop, so ask" if kinds[0] == "center" else "It comes to you, but ask")
        call = " on the call whether it can come out or arrange a tow. "
    else:
        who = "Those businesses work on the vehicle itself, not only what is inside it. "
        travel = ("They are repair shops, so ask" if set(kinds) == {"center"} else
                  "They come to you, but ask" if "center" not in kinds else
                  "Some come to you and some are repair shops, so check the label on each one and ask")
        call = " on the call whether they can come out or arrange a tow. "
    if "center" not in kinds:
        call = " on the call if you need a tow. "
    return ("Choose Roadside above. " + who + travel + call + "For a diesel chassis breakdown, a "
            "dedicated roadside diesel service is often the fastest option.")


# THE MAP LAYOUT (assets/js/dirmap.js) is on every state page and on the hub (2026-12-10).
NEIGHBOURS = {
    "AL": "FL GA MS TN", "AK": "", "AZ": "CA CO NV NM UT", "AR": "LA MO MS OK TN TX",
    "CA": "AZ NV OR", "CO": "AZ KS NE NM OK UT WY", "CT": "MA NY RI", "DE": "MD NJ PA",
    "FL": "AL GA", "GA": "AL FL NC SC TN", "HI": "", "ID": "MT NV OR UT WA WY",
    "IL": "IN IA KY MO WI", "IN": "IL KY MI OH", "IA": "IL MN MO NE SD WI", "KS": "CO MO NE OK",
    "KY": "IL IN MO OH TN VA WV", "LA": "AR MS TX", "ME": "NH", "MD": "DE PA VA WV",
    "MA": "CT NH NY RI VT", "MI": "IN OH WI", "MN": "IA ND SD WI", "MS": "AL AR LA TN",
    "MO": "AR IL IA KS KY NE OK TN", "MT": "ID ND SD WY", "NE": "CO IA KS MO SD WY",
    "NV": "AZ CA ID OR UT", "NH": "MA ME VT", "NJ": "DE NY PA", "NM": "AZ CO OK TX UT",
    "NY": "CT MA NJ PA VT", "NC": "GA SC TN VA", "ND": "MN MT SD", "OH": "IN KY MI PA WV",
    "OK": "AR CO KS MO NM TX", "OR": "CA ID NV WA", "PA": "DE MD NJ NY OH WV", "RI": "CT MA",
    "SC": "GA NC", "SD": "IA MN MT ND NE WY", "TN": "AL AR GA KY MO MS NC VA",
    "TX": "AR LA NM OK", "UT": "AZ CO ID NV NM WY", "VT": "MA NH NY", "VA": "KY MD NC TN WV",
    "WA": "ID OR", "WV": "KY MD OH PA VA", "WI": "IL IA MI MN", "WY": "CO ID MT NE SD UT",
}
DM_START, DM_END = "<!-- DM:START -->", "<!-- DM:END -->"


def state_box(st):
    """[west, south, east, north] from the state's outline file."""
    geo = json.loads((ROOT / "assets" / "geo" / ("%s.json" % st.lower())).read_text(encoding="utf-8"))
    pts = [p for line in geo["coordinates"] for p in line]
    # Alaska's Aleutians cross the date line; they would stretch its box around the world
    pts = [p for p in pts if p[0] < 0] or pts
    return [min(p[0] for p in pts), min(p[1] for p in pts),
            max(p[0] for p in pts), max(p[1] for p in pts)]


def state_point(st):
    """[lon, lat] for the state's count on the country map: the point inside its outline that
    sits farthest from any edge. The middle of the box will not do: it lands in Lake Michigan,
    the Gulf of Mexico, the Pacific west of Hawaii and in Virginia for Maryland, so those counts
    floated off their states."""
    geo = json.loads((ROOT / "assets" / "geo" / ("%s.json" % st.lower())).read_text(encoding="utf-8"))
    rings = [r for r in geo["coordinates"] if len(r) > 2]
    west = [r for r in rings if all(p[0] < 0 for p in r)]
    rings = west or rings  # the Aleutians across the date line, as in state_box
    boxes = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r))
             for r in rings]
    # the edges as segments, thinned to about 800 in all: a straight border (the Canada line,
    # Mason and Dixon's) is two points far apart, so distance is to the segment, not the points
    step = max(1, sum(len(r) for r in rings) // 800)
    segs = []
    for r in rings:
        pts = r[::step] + [r[-1]]
        segs += list(zip(pts, pts[1:]))

    def inside(x, y):
        hit = False
        for r, b in zip(rings, boxes):
            if not (b[0] <= x <= b[2] and b[1] <= y <= b[3]):
                continue
            j = len(r) - 1
            for i in range(len(r)):
                xi, yi = r[i]
                xj, yj = r[j]
                if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                    hit = not hit
                j = i
        return hit

    def room(x, y):
        k = math.cos(math.radians(y))
        best = None
        for (ax, ay), (bx, by) in segs:
            ax, bx, px = ax * k, bx * k, x * k
            dx, dy = bx - ax, by - ay
            t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
            d = (ax + t * dx - px) ** 2 + (ay + t * dy - y) ** 2
            if best is None or d < best:
                best = d
        return best

    w, so, e, n = state_box(st)
    best, cx, cy, sx, sy = None, (w + e) / 2, (so + n) / 2, (e - w) / 2, (n - so) / 2
    for _ in range(4):  # a coarse grid, then three finer ones around the best spot so far
        for i in range(25):
            for j in range(25):
                x, y = cx - sx + 2 * sx * i / 24, cy - sy + 2 * sy * j / 24
                if inside(x, y):
                    d = room(x, y)
                    if best is None or d > best[0]:
                        best = (d, x, y)
        if best is None:
            return [round(cx, 4), round(cy, 4)]
        cx, cy, sx, sy = best[1], best[2], sx / 4, sy / 4
    return [round(best[1], 4), round(best[2], 4)]


def dir_states_text(names, totals):
    rows = [{"c": st, "n": names[slug], "k": totals[st], "b": state_box(st), "p": state_point(st),
             "a": NEIGHBOURS[st].split()} for slug, st in sorted(PAGES.items())]
    return ("/* Generated by scripts/build-listings.py. Do not hand-edit. */\n"
            "window.RV_DIR_STATES = "
            + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ";\n")


def map_text(h1, browse):
    """The map section, one markup for the hub and every state page."""
    chips = "".join(
        '<button type="button" data-k="%s" aria-pressed="%s">%s</button>'
        % (k, "true" if not k else "false", label)
        for k, label in (("", "All"), ("mobile", "Comes to you"), ("center", "Repair shop"),
                         ("e", "Emergency"), ("r", "Roadside")))
    return """  <section class="dm" id="dm">
    <div class="dm-panel">
      %s
      <div class="dm-tools">
        <div class="search-bar">
          <input id="dm-q" type="search" autocomplete="off" aria-label="Your town, ZIP or a business name" placeholder="Town, ZIP or business">
        </div>
        <p class="dm-near"><button class="btn btn-gb btn-sm" type="button" id="dm-use">Use my location</button><select id="dm-state" aria-label="State"><option value="">All states</option></select></p>
        <div class="dm-kind" id="dm-kind" role="group" aria-label="Kind of help">%s</div>
      </div>
    </div>
    <div class="dm-map" id="dm-map" role="region" aria-label="Map of repair businesses"></div>
    <div class="dm-list">
      <p class="dm-note" id="dm-note" role="status"></p>
      <ol class="dm-res" id="dm-res"></ol>
      <button class="btn btn-gb dm-more" type="button" id="dm-more" hidden>Show more</button>
      <p class="dm-foot">Distance is to the shop, or to the business's home town. <a class="link" href="%s">%s</a></p>
    </div>
  </section>""" % (h1, chips, browse[0], browse[1])


MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def checked_month(evidence):
    """"Sep 2026" from the audit note, so a card can say when its record was last read."""
    m = re.match(r"(\d{4})-(\d\d)", str((evidence if isinstance(evidence, dict) else {}).get("audited") or ""))
    return "%s %s" % (MONTHS[int(m.group(2)) - 1], m.group(1)) if m else ""


def shard_text(data):
    rows = []
    for row in data["listings"]:
        r = dict(row)
        regs = regions_of(data, row)
        r["reg"] = regs[0] if len(regs) == 1 else regs
        # `base` and `areas` are looked up as keys at runtime, so they are stored in
        # the same form the coordinate table is keyed by. Neither is ever displayed;
        # the display area is `c`. Without this, a listing written "Mt. Shasta" would
        # resolve in the checker and not in the browser.
        if r.get("base"):
            r["base"] = canonical(r["base"])
        if r.get("areas"):
            r["areas"] = [canonical(a) for a in r["areas"]]
        seen = checked_month(r.pop("evidence", None))   # the quotes stay in the JSON
        if seen:
            r["seen"] = seen
        r.pop("_", None)
        r.pop("addr_src", None)
        r.pop("addr_on", None)
        # the same id a search result links to, so the map list can open that business
        r["id"] = _lr.anchor_for(row["n"], row["c"])
        rows.append(r)
    st = data["state"]
    body = json.dumps(rows, indent=1, ensure_ascii=False)
    # one object per line, the shape the file already had, so a diff stays readable
    body = re.sub(r"\n\s+(\"[a-z]+\":)", lambda m: "  " + m.group(1), body)
    body = re.sub(r"\n\s+(\d)", r" \1", body)
    return ("/* %s listings. Generated by scripts/build-listings.py from "
            "_data/listings/%s.json. Do not hand-edit: edit the JSON and rebuild.\n"
            "   RV-specific businesses only, a phone number verified on the business's own\n"
            "   site, nothing invented. scripts/verify.py checks them all. */\n"
            "window.RV_LISTINGS_%s = " % (data["name"], data["name"].lower(), st)
            + body + ";\n")


def schema_text(data, slug):
    state, rows = data["name"], data["listings"]
    elements = []
    for i, r in enumerate(rows, 1):
        biz = {"@type": "AutoRepair", "name": r["n"]}
        if r.get("p"):
            # The structured-data telephone is the same one shape the page shows. Two records
            # carried a string that is not a telephone at all -- "(973) 729-3938- Call or Text"
            # and the vanity "(844) 440-ROAM" -- and format_phone leaves both as sourced.
            biz["telephone"] = format_phone(r["p"])
        if r.get("u"):
            biz["url"] = r["u"]
        town = re.split(r",| serving ", (r.get("c") or "").strip())[0].strip()
        shop = _lr.split_addr(r.get("addr"))
        if shop:
            biz["address"] = {"@type": "PostalAddress", "streetAddress": shop[0],
                              "addressLocality": shop[1], "addressRegion": shop[2],
                              "postalCode": shop[3]}
        elif town:
            biz["address"] = {"@type": "PostalAddress", "addressLocality": town,
                              "addressRegion": data["state"]}
        if r.get("d"):
            biz["description"] = r["d"][:300]
        elements.append({"@type": "ListItem", "position": i, "item": biz})
    # The two description strings name what is IN this state, so they are built from the
    # counts the same way the lede is: a state with no roadside listings must not tell a
    # search engine it has roadside providers (New Mexico, Hawaii and Delaware did), and
    # Hawaii has no service centers to name either.
    c = counts(data["listings"])
    desc_parts = ["mobile technicians"]
    about_parts = ["mobile technicians who come to you"]
    if c["center"]:
        desc_parts.append("service centers")
        about_parts.append("RV service centers")
    # A repair shop is not roadside help, so at least one of them has to travel (2026-12-26).
    if any(r.get("r") and r["t"] != "center" for r in rows):
        desc_parts.append("roadside help")
        about_parts.append("roadside providers")
    about = ("Directory of RV repair in %s: %s." % (state, _join(about_parts, oxford=True)))
    page = {"@context": "https://schema.org", "@type": "CollectionPage",
            "name": "RV Repair in %s" % state,
            "description": "Find RV repair in %s: %s." % (state, _join(desc_parts)),
            "url": "%s/directory/%s" % (SITE, slug),
            "isPartOf": {"@type": "WebSite", "@id": SITE + "/#website",
                         "name": "OriginRV", "url": SITE + "/"},
            "about": {"@type": "Thing", "name": about},
            "mainEntity": {"@type": "ItemList", "numberOfItems": len(elements),
                           "itemListElement": elements}}
    # NO BREADCRUMBLIST HERE. build-shell.mjs emits the page's crumbs block, and that block
    # carries its own BreadcrumbList matching the trail a reader sees. This generator emitted a
    # SECOND one with a different trail, so all 50 state pages shipped two contradictory
    # breadcrumbs. Guides and tools carry exactly one, from the shell; these pages now match.
    return "\n".join('<script type="application/ld+json">%s</script>' % jld(b)
                     for b in (page,))


def esc(s):
    return html.escape(str(s), quote=True)


def jld(obj):
    """JSON-LD, with `<` escaped.

    json.dumps leaves `<` literal, so a value containing `</script>` closes the
    element it sits in. The values here are business names and descriptions from a
    curated file rather than user input, so this is defence rather than a live hole,
    but an unescaped value reaching markup is the thing to not ship.
    """
    return json.dumps(obj, separators=(",", ":")).replace("<", "\\u003c")


def format_phone(p):
    """One shape for every phone number: (NNN) NNN-NNNN.

    THE SITE ALREADY ASKS FOR THIS SHAPE. The claim form's phone field carries
    placeholder="(541) 555-0123", so this is the site's own convention applied to the data
    rather than a new one invented here. Measured before the change: 29 distinct shapes
    across 1,944 listings, the two largest being "NNN-NNN-NNNN" (965) and
    "(NNN) NNN-NNNN" (831), with the rest spread over dots, spaces, spaced dashes, a
    leading 1, a leading +1, and missing spaces.

    ANYTHING THAT IS NOT A PLAIN US NUMBER IS LEFT EXACTLY AS SOURCED. A vanity number keeps
    its letters ("(844) 440-ROAM") and a number carrying a note keeps the note, because
    rewriting either would drop something the business published. Two records fall in that
    group and both are recorded in _todo/HANDOFF-TOOL-SWEEP.md rather than silently changed.
    """
    if re.search(r"[A-Za-z]", p):
        return p
    digits = re.sub(r"\D", "", p)
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    if len(digits) != 10:
        return p
    return "(%s) %s-%s" % (digits[:3], digits[3:6], digits[6:])


def tel_text(p):
    """A phone number as displayed: the site's one shape, in non-breaking characters.

    With real hyphens the validator fails these rows (tel-non-breaking, from
    html-validate's recommended set) and a number can break across two lines. The
    href keeps real hyphens; only the visible text changes. The spaces matter too: the
    validator's tel-non-breaking rule wants both, and a number split across two lines is
    the reason it exists.
    """
    return esc(format_phone(p)).replace("-", "&#8209;").replace(" ", "&nbsp;")


# THE TOPIC-MATCHED SENTENCE (Ty, 2026-10-15; the second half of the state-page silo item).
# Which guide a state's page leads with is a climate and coastline call, kept to one rule:
# routine freezing winters get the freeze pair, a coastline gets the water pair, everything
# else gets the maintenance pair. The lists are short on purpose; moving a state is editing
# one set.
COLD_STATES = {"AK", "CO", "CT", "IA", "ID", "IL", "IN", "KS", "MA", "ME", "MI", "MN", "MO",
               "MT", "ND", "NE", "NH", "NJ", "NY", "OH", "PA", "RI", "SD", "UT", "VT", "WI",
               "WV", "WY"}
COASTAL_STATES = {"AL", "AK", "CA", "CT", "DE", "FL", "GA", "HI", "LA", "ME", "MD", "MA",
                  "MS", "NH", "NJ", "NY", "NC", "OR", "RI", "SC", "TX", "VA", "WA"}


def topic_sentence(st):
    if st in COLD_STATES:
        return ('Winter is the season that tests a coach here: the '
                '<a href="/guides/winterize-plumbing">winterize guide</a> walks the freeze '
                'sequence, and <a href="/guides/freeze-damage-triage">freeze damage triage</a> '
                'covers the morning after.')
    if st in COASTAL_STATES:
        return ('Rain and salt air work on roofs and awnings here: '
                '<a href="/guides/rv-roof-leak-repair">roof leak repair</a> finds where the '
                'water gets in, and <a href="/guides/rv-awning-not-working">the awning guide</a> '
                'covers the mechanism.')
    return ('The <a href="/guides/rv-maintenance-schedule">maintenance schedule</a> is the '
            'checklist that keeps a coach out of a shop, and '
            '<a href="/guides/rv-pre-trip-walkaround">the pre-trip walkaround</a> is the version '
            'before every trip.')


def towns_for(st):
    """The generated town pages for one state code, from the same manifest
    build-town-pages.py writes. Returns [] when the manifest is absent, so a checkout
    that has not run the town builder degrades instead of failing the whole state build.
    """
    path = ROOT / "_data" / "towns.json"
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    rows = [t for t in data.get("towns", []) if t.get("state") == st]
    return sorted(rows, key=lambda t: t["town"].lower())


def towns_text(data, slug, st):
    """The town index: what is near you first, and the full list one tap away.

    The 950 town pages were reachable only from the sitemap and from one another: no state
    page linked down to a single one of them, and Google had indexed none of the town URLs it
    had inspected. This is the link path down from the strongest pages in the directory.

    The first version printed every town in one flat list, which on California is 109 rows of
    undifferentiated links and reads as a wall rather than a menu. Three changes, and the
    reasoning matters more than the markup:

    - The full list is now inside a collapsed <details>, NOT removed. Content behind a toggle
      still ships in the HTML, so every one of the 950 links stays crawlable and the SEO the
      block exists for is untouched. Collapsing is presentation; deleting would have been the
      fix that quietly undid itself.
    - A short "near you" block sits ABOVE the toggle, filled in by JS from the visitor's state
      (the /where worker returns a region only, no city or coordinates, so the honest unit here
      is the state). It ranks by the city-size markers locate.js already carries rather than
      alphabetically, so a reader in California gets Los Angeles and San Diego, not Acampo and
      Acton.
    - The list stays flat rather than nesting under the regional headings above it, because the
      regions are a business taxonomy with no town that carries a single listing in them, which
      is exactly how a town ends up orphaned again.

    The near-you block is server-rendered EMPTY and filled by JS. Google and a reader with no
    JS still see the complete list, which is the property that matters; a visitor with JS gets
    the shortcut. That ordering means the block can never be the only path to a town.
    """
    rows = towns_for(st)
    if not rows:
        return ""
    name = data["name"]
    # "1 town" reads as a typo on the small states, so the number is spelled for the
    # singular and the plural is used only where it is true.
    #
    # NO LEADING "The" BEFORE THE STATE NAME. The first version read "The California has 109 towns
    # that carry at least one listed repair business", which is wrong on every one of the 46 state
    # pages and was caught in a screenshot of the rendered block rather than by any gate. State
    # names in this manifest are bare ("California", "Texas"), so the sentence is rebuilt around
    # the name instead of prefixed with an article.
    n = len(rows)
    lead = ("%s has %s with at least one listed repair business."
            % (name, "one town" if n == 1 else "%d towns" % n))
    items = "\n".join(
        '            <li><a href="%s">RV repair in %s</a></li>'
        % (esc(t["url"]), esc(t["town"])) for t in rows)
    return (
        '<div class="sec prose sp-34" data-towns-state="%s">\n'
        '    <div class="wrap">\n'
        '      <h2 class="sp-44">Towns in %s with RV repair</h2>\n'
        '      <p class="lede wide">%s</p>\n'
        '      <div class="town-near" id="town-near" hidden></div>\n'
        '      <details class="no-sec town-all">\n'
        '        <summary>All %s in %s</summary>\n'
        '        <ul class="town-index">\n%s\n        </ul>\n'
        '      </details>\n'
        '    </div>\n'
        '  </div>'
        % (esc(st), esc(name), lead,
           "one town" if n == 1 else "%d towns" % n, esc(name), items))


def regions_text(data, slug):
    """The browse view: every business, grouped by region, in plain HTML.

    Short rows, not the finder's cards, and deliberately not the same markup: two
    renderers that must agree is a drift machine. The scope label is not optional here,
    because it is the field that stops somebody driving to a shop that says it does not
    do the job they need.
    """
    by_region = {r["key"]: [] for r in data["regions"]}
    for row in data["listings"]:
        for reg in regions_of(data, row):
            by_region[reg].append(row)
    # A LISTING THAT CLAIMS SEVERAL REGIONS REPEATS IN EACH OF THEM, and Ty ruled 2026-10-15
    # to keep the repeats (a reader browsing one region should see the tech who covers it).
    # The tag that makes the repeat read as coverage rather than padding is the TOWN FIELD,
    # not a second flag: every repeated listing carries a coverage label there ("Statewide",
    # "Southern Louisiana, LA", "Oregon Coast"), and a Statewide pill beside a Statewide town
    # printed the word twice. See the town fixes in `directory: sourced town labels...`.
    out = ['<div class="finder-regions">']
    seen = set()  # a statewide business repeats per region; only its first row takes the id
    for region in data["regions"]:
        rows = by_region[region["key"]]
        if not rows:
            continue
        out.append('<h2 class="finder-region-h sp-44">%s</h2>' % esc(region["label"]))
        out.append('<ul class="finder-region-list">')
        for r in rows:
            # ONE ROW RENDERER (2026-12-05). This loop used to hand-write the row markup and
            # its own boolean-flag assembly; it now calls listing_row.row_html, the same
            # function the town pages use, so the two families cannot drift (they had drifted:
            # 1,129 rows printed the phone two different ways across the two families). The
            # spec line gains the first sentence of the listing's narrative, and the chips
            # line carries the listing's own tags. State pages show no "Based in" pill: every
            # row's town column already says where the business is based.
            out.append(_lr.row_html(
                r, data["state"],
                type_label=TYPE_LABEL[r["t"]],
                tags_html=_lr.tags_html_for(r),
                anchored=_lr.anchor_for(r["n"], r["c"]) not in seen))
            seen.add(_lr.anchor_for(r["n"], r["c"]))
        out.append("</ul>")
    out.append("</div>")
    return "\n".join(out)


def fix_script_tags(block, st, slug):
    """Point the page's data tags at this state, keeping the cache-buster stamp_assets
    owns. The builder owns WHICH state the page loads; stamp_assets owns the ?v= hash.
    Two writers, two separate things, and this is the one that caused a live defect:
    a page loading the wrong state's coordinate table looks plausible in both files.
    """
    block = re.sub(r"coords-[a-zA-Z]{2}\.js", "coords-%s.js" % st.lower(), block)
    block = re.sub(r"listings/listings-[a-zA-Z]{2}\.js",
                   "listings/listings-%s.js" % st.lower(), block)
    if "assets/js/finder.js" not in block:
        sys.exit("FAIL  %s: the script block no longer loads the shared finder" % slug)
    if "assets/js/config.js" not in block or "assets/js/site.js" not in block:
        sys.exit("FAIL  %s: the script block is missing config.js or site.js" % slug)
    # THE FINDER NEEDS THE SAME RESOLVER THE SEARCH BOX USES (2026-10-30). Until this, the
    # state page matched a typed town against its OWN coordinate table, so it could only
    # answer towns this one state already knew, and it disagreed with the search box on the
    # same words. The three tags go before finder.js, because finder calls RV_LOCATE while it
    # initialises: places.js holds the name table, location-data.js the ZIP-to-state map, and
    # locate.js the resolver that reads both.
    if "assets/js/locate.js" not in block:
        lines = block.split("\n")
        at = next((i for i, ln in enumerate(lines) if "assets/js/finder.js" in ln),
                  len(lines))
        add = ['  <script src="assets/js/places.js"></script>',
               '  <script src="assets/js/location-data.js"></script>',
               '  <script src="assets/js/towns.js"></script>',
               '  <script src="assets/js/locate.js"></script>']
        block = "\n".join(lines[:at] + add + lines[at:])
    for need in ("assets/js/places.js", "assets/js/location-data.js", "assets/js/locate.js"):
        if need not in block:
            sys.exit("FAIL  %s: the script block does not load %s" % (slug, need))
    # THE TOWNS MANIFEST GOES BEFORE THE RESOLVER, for the same reason the place table does.
    # locate.js reads window.RV_TOWNS when it builds a town's page URL; loaded after it, the
    # first query of a session silently resolves to the state page instead (found by
    # check-page-scripts.js on every state page, 2026-10-31).
    # Matched loosely on the src because the tag carries a ?v= stamp that stamp_assets.py owns,
    # and an exact-string replace missed every stamped page.
    if "assets/js/towns.js" not in block:
        block, n = re.subn(r'([ \t]*)<script src="assets/js/locate\.js[^"]*"></script>',
                           r'\g<1><script src="assets/js/towns.js"></script>\n'
                           r'\g<1><script src="assets/js/locate.js"></script>',
                           block, count=1)
        if n != 1:
            sys.exit("FAIL  %s: could not place towns.js before locate.js" % slug)
    # TOWNS-NEAR GOES LAST (2026-11-22). It reads RV_TOWNS (the manifest), RV_PLACES (the size
    # markers that decide what a person would recognise) and RV_LOCATE_HOME (the state from the
    # /where worker), so all three must have executed before it runs. Appended after locate.js
    # rather than inserted before it, because it is a consumer of the resolver and nothing
    # depends on it - a failure inside it must not be able to break finder.js.
    if "assets/js/towns-near.js" not in block:
        lines = block.split("\n")
        at = next((i for i, ln in enumerate(lines) if "assets/js/locate.js" in ln),
                  len(lines) - 1)
        block = "\n".join(lines[:at + 1] +
                          ['  <script src="assets/js/towns-near.js"></script>'] +
                          lines[at + 1:])
    if "assets/js/towns-near.js" not in block:
        sys.exit("FAIL  %s: could not place towns-near.js after locate.js" % slug)
    if "assets/js/dir-states.js" not in block:
        block, n = re.subn(r'([ \t]*)(<script src="assets/js/finder\.js)',
                           r'\g<1><script src="assets/js/dir-states.js"></script>\n\g<1>\g<2>', block, count=1)
        if n != 1:
            sys.exit("FAIL  %s: could not place dir-states.js" % slug)
    if "assets/js/dirmap.js" not in block:
        block, n = re.subn(r'([ \t]*<script src="assets/js/finder\.js[^"]*"></script>)',
                           r'\g<1>\n  <script src="assets/js/dirmap.js"></script>', block, count=1)
        if n != 1:
            sys.exit("FAIL  %s: could not place dirmap.js after finder.js" % slug)
    return block.strip("\n")


def _tags_between(text):
    m = re.search(re.escape(TAGS_START) + r"\n(.*?)\n?" + re.escape(TAGS_END), text, re.S)
    if not m:
        sys.exit("FAIL  %s is missing the LISTINGS:SCRIPTS markers" % "page")
    return m.group(1)


def replace_between(text, start, end, body, label):
    assert text.count(start) == 1 and text.count(end) == 1, "%s markers missing" % label
    return re.sub(re.escape(start) + r".*?" + re.escape(end),
                  lambda m: start + "\n" + body + "\n" + end, text, flags=re.S)


# NEIGHBORING STATES ON EVERY STATE PAGE (2026-12-18). The Dec 18 SEO check found each state page
# had exactly one in-body link into it, from the hub. After PR 32 the state page is the home of every
# listing, so it is the page that should rank, and a reader parked near a state line is the reader
# most likely to need the next state's list: a mobile technician across the line can be the closer
# call. The links come from NEIGHBOURS (the same adjacency the map uses), so they are borders that
# exist, not a link list for its own sake. Alaska and Hawaii have none and get no sentence.
NEARBY_LEAD = "Near a state line? A shop or mobile technician across it may be closer: "


def nearby_sentence(st, state_name):
    slug_of = {code: slug for slug, code in PAGES.items()}
    codes = [c for c in NEIGHBOURS[st].split() if c in slug_of]
    if not codes:
        return None
    codes.sort(key=lambda c: state_name[slug_of[c]])
    links = ['<a href="/directory/%s">%s</a>' % (slug_of[c], esc(state_name[slug_of[c]]))
             for c in codes]
    return NEARBY_LEAD + _join(links) + "."


def build(kind):
    """kind: 'check' builds everything in memory, 'write' writes it."""
    out, changed = {}, []
    state_name = {}
    for slug, st in sorted(PAGES.items()):
        data = read_state(slug)
        validate(data, slug)
        state_name[slug] = data["name"]
        out[(slug, "shard")] = shard_text(data)
        out[(slug, "schema")] = schema_text(data, slug)
        out[(slug, "regions")] = regions_text(data, slug)
        out[(slug, "towns")] = towns_text(data, slug, st)
        out[(slug, "counts")] = counts(data["listings"])
        out[(slug, "lede")] = lede_text(data)
        out[(slug, "script-tags")] = fix_script_tags(
            _tags_between((ROOT / "directory" / ("%s.html" % slug)).read_text(encoding="utf-8")),
            st, slug)
    totals = {st: out[(slug, "counts")]["total"] for slug, st in PAGES.items()}

    def read_or_empty(path):
        """A state that has never been built has no shard yet. Reading it to compare is how
        the first new state after California failed."""
        return path.read_text(encoding="utf-8") if path.exists() else ""

    def put(path, new, old, what):
        if new == old:
            return old
        changed.append("%s: %s" % (path.relative_to(ROOT), what))
        if kind == "write":
            path.write_text(new, encoding="utf-8")
        return new

    for slug, st in sorted(PAGES.items()):
        data = read_state(slug)
        # A PICKER VALUE MUST NAME EXACTLY ONE RECORD (2026-11-29). The card offers the
        # state's own listings as a list, and the picked name is slugged into the listing key
        # the Worker files the claim under. Two records in one state behind one key would make
        # the chosen business ambiguous, so it is refused at build time.
        assert_claim_keys_unique(st, data["listings"])
        # 1. the shard
        shard = SHARDS / ("listings-%s.js" % st.lower())
        put(shard, out[(slug, "shard")], read_or_empty(shard), "shard")

        # 2. the page
        page = ROOT / "directory" / ("%s.html" % slug)
        text = old = page.read_text(encoding="utf-8")

        # the page's own identity, so the finder never reads its state from a data file
        text = re.sub(r'(<body[^>]*?data-state=")[A-Za-z]{2}(")',
                      r"\g<1>" + st + r"\g<2>", text, count=1)
        text = re.sub(r'(<body[^>]*?data-state-name=")[^"]*(")',
                      r"\g<1>" + data["name"] + r"\g<2>", text, count=1)
        assert 'data-state="%s"' % st in text, "%s: no data-state on <body>" % slug

        # The counts in the title went stale on 21 pages (2026-12-29) because a separate script
        # wrote them. They come from the rows here, so --check catches a stale one.
        text = put_title(text, title_text(data["name"], out[(slug, "counts")]), slug)

        # the script tags, inside markers, written by nobody else
        text = replace_between(text, TAGS_START, TAGS_END, out[(slug, "script-tags")], "scripts")
        text = replace_between(text, SCHEMA_START, SCHEMA_END, out[(slug, "schema")], "schema")
        # THE TOWN INDEX IS SEEDED ONCE, THEN FILLED EVERY RUN. Pages built before this
        # block existed carry no markers, so the first pass inserts an empty marker pair
        # immediately before the regions block and every later pass substitutes against
        # the CURRENT bytes (idempotent: a correct page comes back byte-identical). The
        # empty case is real for a state with no town pages, and it must not leave a
        # stray empty <div> behind, so the markers are kept and the body is blank.
        if TOWNS_START not in text:
            text, n = re.subn(r"([ \t]*)(<!-- LISTINGS:REGIONS-START -->)",
                              r"\g<1>" + TOWNS_START + "\n" + TOWNS_END + "\n\n" + r"\g<1>\g<2>",
                              text, count=1)
            assert n == 1, "%s: no regions marker to seed the town index before" % slug
        text = replace_between(text, TOWNS_START, TOWNS_END, out[(slug, "towns")], "towns")
        text = replace_between(text, DM_START, DM_END, map_text(
            '<h1 class="dir-title">RV REPAIR DIRECTORY<span class="dir-title-sub">Mobile technicians '
            'and service centers in %s</span></h1>' % data["name"],
            ("/directory/%s#dm-all" % slug, "Browse all by region")), "map")
        text = replace_between(text, START, END, out[(slug, "regions")], "regions")
        text = replace_between(text, CLAIM_START, CLAIM_END, CLAIM_CARD, "claim card")
        text = replace_between(text, LEDE_START, LEDE_END,
                               '    <p class="lede wide">%s</p>' % out[(slug, "lede")], "lede")

        text, n = re.subn(r"(<summary>Who do I call if my RV will not move\?</summary><p>).*?(</p>)",
                          lambda m: m.group(1) + esc(stuck_answer(data)) + m.group(2), text,
                          count=1, flags=re.S)
        assert n == 1, "%s: no FAQ for an RV that will not move" % slug

        # The search description is written by hand, so check it against the rows: five states whose
        # only roadside rows are shops still promised "emergency roadside help" on 2026-12-26.
        if not any(r.get("r") and r["t"] != "center" for r in data["listings"]):
            head = re.search(r'<meta name="description" content="([^"]*)"', text).group(1)
            assert "roadside" not in head, "%s: description promises roadside help" % slug

        # THE MONEY QUERY, ON EVERY STATE PAGE. "mobile rv repair near me" is the site's
        # nearest page-one ranking (position 13.2) and the state pages are where a local
        # search lands. The heading is search-shaped on purpose -- Ty's own rule is that a
        # heading is what people search with -- and the two answers are grounded in what the
        # rows above actually carry, not in a promise the data cannot keep.
        if 'Mobile RV repair near me in' not in text:
            name = data["name"]
            block = (
                '<h2 class="sp-44">Mobile RV repair near me in %s</h2>\n'
                '<div class="sp-14">\n'
                '<details class="faq"><summary>How do I find a mobile RV technician near me in %s?'
                '</summary><p>Search the list above. Every row says whether the business travels '
                'to the RV or works from a shop, and which towns it covers, so you can see who '
                'reaches you before you call.</p></details>\n'
                '<details class="faq"><summary>Will a mobile technician come to a campsite in %s?'
                '</summary><p>That is what mobile means: the work happens where the RV sits, '
                'whether that is a campsite, a storage lot, a driveway or the side of the road. '
                'Check the towns on its listing against where you are parked.</p></details>\n'
                '</div>\n') % (name, name, name)
            marker = '<h2 class=" sp-44">RV repair directory FAQ</h2>'
            if marker in text:
                text = text.replace(marker, block + marker, 1)
            else:
                assert False, "%s: no FAQ heading to put the local section before" % slug

        # The closing line, the same one every guide and tool carries. It is added here
        # rather than in the page files so a new state cannot ship without it; the check
        # is on the class, so a rebuild is a no-op once it is present.
        if 'class="page-foot"' not in text:
            text, n = re.subn(r"\n(\s*</main>)",
                              "\n <p class=\"page-foot\">Something wrong here, or something "
                              "missing? <a href=\"/contact\">Tell us</a>.</p>\n\\1",
                              text, count=1)
            assert n == 1, "%s: no </main> to put the closing line before" % slug
        # THE SAME "WHERE TO GO NEXT" CARD THE HUB CARRIES (Neo directory 12th #5). Scoped to
        # <main>, a state page linked only /contact and the hub, so a reader with a broken
        # furnace on a state page had no route to the guides, tools, manuals or parts. Emitted
        # here so a new state cannot ship without it; anchored on the closing line, which the
        # block above guarantees is present.
        topic = topic_sentence(st)
        if topic not in text:
            if '>Where to go next<' in text:
                # the card landed in an earlier pass; this adds the topic sentence to it
                text, n = re.subn(r'(<h2 class="sm">Where to go next</h2>\n)',
                                  lambda m: m.group(1) + '        <p class="sm">' + topic + '</p>\n',
                                  text, count=1)
                assert n == 1, "%s: no card heading for the topic sentence" % slug
            else:
                card = ('\n  <div class="sec pb-60">\n    <div class="wrap">\n      <div class="page-foot">\n'
                        '        <h2 class="sm">Where to go next</h2>\n'
                        '        <p class="sm">' + topic + '</p>\n'
                        '        <p class="sm">The <a href="/guides/">guides</a> work through common '
                        'faults in order, from the symptom. The <a href="/tools/">tools</a> cover the '
                        'numbers: weight, load, tire age, battery runtime. The '
                        '<a href="/manuals/">manuals</a> are the maker\'s own documents behind those '
                        'guides. The <a href="/parts/">parts</a> page names every component by system, '
                        'with what each one does. And <a href="/about">about OriginRV</a> says who '
                        'writes this, with <a href="/contact">the contact page</a> for a correction or '
                        'a missing topic.</p>\n'
                        '      </div>\n    </div>\n  </div>\n')
                text, n = re.subn(r"\n( <p class=\"page-foot\">)", card + "\\1", text, count=1)
                assert n == 1, "%s: no page-foot for the where-to-go-next card" % slug
        nearby = nearby_sentence(st, state_name)
        if nearby and nearby not in text:
            line = '        <p class="sm">' + nearby + '</p>\n'
            if NEARBY_LEAD in text:
                text, n = re.subn(r'        <p class="sm">' + re.escape(NEARBY_LEAD) + r'.*?</p>\n',
                                  lambda m: line, text, count=1)
            else:
                text, n = re.subn(r'(        <p class="sm">' + re.escape(topic) + r'</p>\n)',
                                  lambda m: m.group(1) + line, text, count=1)
            assert n == 1, "%s: no place for the neighboring states sentence" % slug
        put(page, text, old, "page")

    # THE TOWN PAGES CARRY THE SAME CARD (2026-11-29). A town page is cut from its state page, so
    # a NEW town inherits the card -- but an existing page is its own template and is never re-cut,
    # so the 952 live town pages sat on the pre-redesign card while the 51 state pages and the hub
    # moved on, and the design's own "one card, one hash" check failed with 2 distinct strings.
    # The card is injected here from the same one string, the same way the state pages and the hub
    # take it, so there is no copy to keep in step. A town page with no card region (built before
    # the card had markers) is left alone rather than half-edited.
    for town_page in sorted(ROOT.glob("directory/*/*.html")):
        text = old = town_page.read_text(encoding="utf-8")
        if CLAIM_START not in text:
            continue
        text = replace_between(text, CLAIM_START, CLAIM_END, CLAIM_CARD, "town claim card")
        put(town_page, text, old, "town claim card")

    # 3. the hub tiles and the homepage figure
    hub = ROOT / "directory" / "index.html"
    text = old = hub.read_text(encoding="utf-8")
    for slug, st in sorted(PAGES.items()):
        c = out[(slug, "counts")]
        for key in ("total", "mobile", "center", "both"):
            text, n = re.subn(r'(<b id="idx-%s-%s">)\d+(</b>)' % (st.lower(), key),
                              r"\g<1>%d\g<2>" % c[key], text)
            assert n == 1, "hub: idx-%s-%s marker not found" % (st.lower(), key)
    text = replace_between(text, CLAIM_START, CLAIM_END, CLAIM_CARD, "hub claim")
    # THE HUB CARRIES THE CLOSING LINE TOO (Neo directory 12th #6): the state pages got it and
    # the hub did not, so the page that lists them all was the one page without it.
    if 'class="page-foot"' not in text:
        text, n = re.subn(r"\n(\s*</main>)",
                          "\n <p class=\"page-foot\">Something wrong here, or something "
                          "missing? <a href=\"/contact\">Tell us</a>.</p>\n\\1",
                          text, count=1)
        assert n == 1, "hub: no </main> to put the closing line before"
    put(hub, text, old, "hub tiles")

    # The hub names each state page in structured data, and that block was written by
    # nobody: the old sync-directory-schema.py only knew the per-state PROVIDERS block,
    # and this builder did not know STATES at all, so adding a state would omit it here
    # silently. It is derived from the same list of states that has pages.
    hub_schema = "\n".join([
        '<script type="application/ld+json">%s</script>' % jld({
            "@context": "https://schema.org", "@type": "CollectionPage",
            "name": "RV Repair Directory by State",
            "description": ("RV repair directory organized by state: mobile techs, "
                            "service centers, and emergency roadside help."),
            "url": "%s/directory/" % SITE,
            "isPartOf": {"@type": "WebSite", "@id": SITE + "/#website",
                         "name": "OriginRV", "url": SITE + "/"},
            "about": {"@type": "Thing", "name": "RV repair directory"},
            "mainEntity": {"@type": "ItemList", "numberOfItems": len(PAGES),
                           "itemListElement": [
                               {"@type": "ListItem", "position": i,
                                "name": "RV Repair in %s" % state_name[slug],
                                "url": "%s/directory/%s" % (SITE, slug)}
                               for i, slug in enumerate(sorted(PAGES), 1)]}})])
    hub_text = hub.read_text(encoding="utf-8")
    hub_new = replace_between(hub_text, "<!-- SCHEMA:STATES-START -->",
                              "<!-- SCHEMA:STATES-END -->", hub_schema, "hub schema")
    if hub_new != hub_text:
        changed.append("%s: hub structured data" % hub.relative_to(ROOT))
        if kind == "write":
            hub.write_text(hub_new, encoding="utf-8")

    states_js = ROOT / "assets" / "js" / "dir-states.js"
    put(states_js, dir_states_text(state_name, totals), read_or_empty(states_js), "state list")
    hub_text = hub.read_text(encoding="utf-8")
    put(hub, replace_between(hub_text, DM_START, DM_END, map_text(
        "<h1>RV Repair Directory</h1>", ("/directory/#all-states", 'All <span data-claim="states-total-word-lc">%s</span> states' % C.claim_values()["states-total-word-lc"])), "map"),
        hub_text, "map")

    home = ROOT / "index.html"
    text = old = home.read_text(encoding="utf-8")
    # BOTH NUMBERS. The text used to be a hard "0" that the count-up animated away from, so a
    # reader without JavaScript saw "0 RV repair businesses listed". The text now carries the real
    # number and the counter animates from zero to it; verify.py checks that the two agree.
    text, n = re.subn(
        r'(data-count=")\d+(">)\d+(</div><div class="lbl">RV service providers listed</div>)',
        r"\g<1>%d\g<2>%d\g<3>" % (sum(totals.values()), sum(totals.values())), text)
    assert n == 1, "homepage: the business count marker was not found exactly once"
    put(home, text, old, "homepage count")

    for slug, st in sorted(PAGES.items()):
        c = out[(slug, "counts")]
        print("  %-11s %2d listings | %2d mobile | %2d centers | %d roadside | %d emergency"
              % (slug, c["total"], c["mobile"], c["center"], c["road"], c["emerg"]))
    print("  homepage: %d businesses across %d states" % (sum(totals.values()), len(PAGES)))
    if kind == "check":
        if changed:
            print("\nDRIFT: these are not what the JSON says. Run without --check to fix.")
            for c in changed:
                print("  " + c)
            return 1
        print("  every generated block matches the JSON")
    return 0


def import_shards():
    """One-time: turn the hand-edited shards into the JSON source of truth.

    Regions are left for a human: every base town needs a decision about which section
    it belongs in, and guessing one would put a business under the wrong heading on a
    page a reader uses to find help.
    """
    if DATA.exists() and any(DATA.glob("*.json")):
        missing = [slug for slug in PAGES if not (DATA / ("%s.json" % slug)).exists()]
        if not missing:
            sys.exit("%s already has JSON for every state; nothing to import"
                     % DATA.relative_to(ROOT))
        sys.exit("refusing: %s already has JSON for %s but not for %s. Finishing a "
                 "half-done import by overwriting is worse than stopping; write the "
                 "missing file by hand from the shard."
                 % (DATA.relative_to(ROOT), ", ".join(sorted(PAGES) [:0] or ["some states"]),
                    ", ".join(missing)))
    # every shard must exist before the first file is written, or a missing one leaves
    # a half-migrated directory that the guard above then refuses to repair
    absent = [slug for slug in PAGES if not (SHARDS / ("listings-%s.js" % slug[:2])).exists()]
    if absent:
        sys.exit("no shard for %s; nothing written" % ", ".join(absent))
    DATA.mkdir(parents=True, exist_ok=True)
    for slug, st in sorted(PAGES.items()):
        shard = SHARDS / ("listings-%s.js" % st.lower())
        rows = json.loads(re.search(r"=\s*(\[.*\])\s*;", shard.read_text(encoding="utf-8"),
                                    re.S).group(1))
        bases = sorted({r["base"] for r in rows if r.get("base")})
        payload = {"state": st, "name": slug.title(), "regions": [], "region_of": {},
                   "listings": rows}
        (DATA / ("%s.json" % slug)).write_text(
            json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print("  %-11s %2d listings -> _data/listings/%s.json | %d base towns need a region:"
              % (slug, len(rows), slug, len(bases)))
        print("      %s" % ", ".join(bases))


def main():
    if "--import" in sys.argv:
        return import_shards()
    if "--check" in sys.argv:
        return build("check")
    return build("write")


if __name__ == "__main__":
    sys.exit(main() or 0)
