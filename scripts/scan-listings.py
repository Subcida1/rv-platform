#!/usr/bin/env python3
"""Is each listed business still there?

WHY THIS EXISTS. Ty, 2026-10-07: "develop a system ot check / verify each new entry and routinely
scan the listings for spam / bad listings."

WHAT "BAD" MEANS HERE, because it is not what it sounds like. The directory cannot be filled by
public spam: the claim form POSTs to our own Worker, which emails, and nothing a stranger submits
creates a listing. Every listing in here was added by us, from research. So the bad listings are
OUR OWN DECAY -- a business that closed, a domain that lapsed and now shows a GoDaddy for-sale
page, a site that moved. That is what this scans for, and it is a problem no captcha touches.

A BOT WALL IS NOT A DEAD BUSINESS, AND THIS CANNOT TELL THEM APART. Negative-tested on
2026-10-07: a nonexistent domain, a malformed URL and a listing with no site all report correctly,
but a GoDaddy parked page comes back as "unreachable" rather than "parked", because GoDaddy 403s a
bot before the parked text is ever served. The same is true in reverse and matters more: two
businesses in this directory sit behind WAFs that refuse automated fetches, and they are perfectly
alive. The verdict is therefore "could not read the site", NOT "the business is gone" -- which is
the second reason findings are reported rather than acted on. fetch_site's own error text already
says "bot wall or down" and is carried into the report verbatim.

IT REPORTS AND NEVER HIDES. A site being unreachable for an afternoon is not a closed business,
and a scan that removes listings on a bad network day would damage the directory in the name of
protecting it. Findings go in a report; a human decides.

IT IS INCREMENTAL, BECAUSE 1,944 SITES IS HOURS. Each run checks the N listings that have gone
longest without a look, records the result, and stops. Run it on a schedule and the whole set is
covered over days; run it by hand with --limit 5 while changing the code.

    python3 scripts/scan-listings.py --limit 25          check the 25 most overdue
    python3 scripts/scan-listings.py --limit 25 --report print what was found
    python3 scripts/scan-listings.py --status            how much has been covered, and when

The fetcher and the parked-page detector are audit-tags.py's, loaded by path because the module
name has a hyphen in it. Reusing them is deliberate: a second fetcher would be a second thing to
keep in step, and that file already learned the hard way that one attempt can return a fragment
that looks like a successful read.
"""
import argparse
import importlib.util
import json
import pathlib
import re
import sys
import urllib.request
import urllib.robotparser
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
# Kept outside the repo: it is public, and a guess that a shop closed is not something to publish.
HOME = pathlib.Path.home() / ".local" / "state" / "originrv-scan"
STATE = HOME / "listings-scan.json"
REPORT = HOME / "latest.json"

# ONE NOTICE IS ENOUGH: the shop's own page says it is over.
CLOSED = re.compile(
    r"permanently closed|closed permanently|closed (our|its|their) doors|closed for good|"
    r"(we are|we have|is|has) (now |officially )?(gone )?out of business|going out of business|"
    r"no longer (in business|operating|open for business)|"
    r"(we|business) (have|has) (now |officially )?(closed|retired)\b|"
    r"as of [A-Z][a-z]+ \d{1,2},? \d{4},? we (are|will be) closed", re.I)
CLOSING = re.compile(
    r"\bis closing\b(?! (early|at|on [a-z]+days))|closing (our|its|their) doors|closing for good|"
    r"we (will be|are) closing (permanently|the (shop|business|store))", re.I)
# A break, not an end. Checked first, because these use the same words.
SEASON = re.compile(
    r"for the (season|winter|summer|holidays?)|re-?open|will return|see you (in|next)|vacation|"
    r"holiday|(until|through|thru) [A-Z][a-z]+ \d|[A-Z][a-z]+ \d{1,2}(, \d{4})? ?(-|\u2013|to) ?[A-Z]", re.I)
# The site itself is gone. This says nothing about the shop.
GONE = re.compile(r"website (has been )?suspended|account (has been )?suspended|"
                  r"domain (name |registration )?has expired", re.I)


def load_audit_tags():
    """audit-tags.py by path, for fetch_site and PARKED. Its main() is __main__-guarded."""
    spec = importlib.util.spec_from_file_location(
        "audit_tags", ROOT / "scripts" / "audit-tags.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def all_listings():
    """Every listing in the directory, with the state file it came from."""
    out = []
    for f in sorted((ROOT / "_data" / "listings").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for b in d.get("listings", []):
            out.append({"state": d.get("state") or f.stem, "n": b.get("n"),
                        "c": b.get("c"), "u": b.get("u"), "p": b.get("p")})
    return out


def load_state():
    if STATE.exists():
        try:
            return json.loads(STATE.read_text(encoding="utf-8"))
        except ValueError:
            print("note: %s is not readable JSON, starting a fresh one" % STATE.name)
    return {}


def save_state(state):
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def key_of(rec):
    """A stable identity for one listing. The URL is the thing being checked, but a listing can
    have none, so the name and city carry those."""
    return "%s|%s|%s" % (rec.get("state"), rec.get("n"), rec.get("c"))


def sentence(text, m):
    """The words around a match, so a person can judge it."""
    a = max(text.rfind(c, 0, m.start()) for c in ".!?\n") + 1
    ends = [i for i in (text.find(c, m.end()) for c in ".!?\n") if i >= 0]
    return " ".join(text[max(a, m.start() - 120):min(ends + [m.end() + 120])].split())


def read_text(mod, text, phone):
    """What a page that loaded says about the shop."""
    if mod.PARKED.search(text[:4000]) or GONE.search(text[:4000]):
        return "dead", "the site is parked, suspended or expired"
    for verdict, pattern in (("closed", CLOSED), ("closing", CLOSING)):
        for m in pattern.finditer(text):
            words = sentence(text, m)
            if not SEASON.search(words):
                return verdict, words
    digits = re.sub(r"\D", "", phone or "")[-10:]
    if len(digits) == 10 and digits not in re.sub(r"\D", "", text):
        return "phone-gone", "our number %s is not on the page read" % phone
    return "ok", ""


def robots_allow(url, ua, cache={}):
    host = "/".join(url.split("/")[:3])
    if host not in cache:
        # Not rp.read(): it asks as Python, servers refuse that, and a refusal reads as "no robots".
        try:
            req = urllib.request.Request(host + "/robots.txt", headers={"User-Agent": ua})
            with urllib.request.urlopen(req, timeout=20) as r:
                rp = urllib.robotparser.RobotFileParser()
                rp.parse(r.read().decode("utf-8", "replace").splitlines())
        except Exception:
            rp = None
        cache[host] = rp
    return cache[host] is None or cache[host].can_fetch(ua, url)


def record(old, verdict, why, now):
    """The new state, keeping when this same verdict was first seen and how often since."""
    same = old.get("verdict") == verdict
    return {"checked": now, "verdict": verdict, "why": why,
            "since": old.get("since") if same else now,
            "times": old.get("times", 0) + 1 if same else 1}


def worth_showing(v):
    """One odd read is noise. This is what goes in front of a person."""
    if v["verdict"] in ("closed", "closing"):
        return True
    if not v.get("since"):
        return False
    days = (datetime.fromisoformat(v["checked"]) - datetime.fromisoformat(v["since"])).days
    if v["verdict"] == "dead":
        return v["times"] >= 3 and days >= 14
    if v["verdict"] == "phone-gone":
        return v["times"] >= 2 and days >= 7
    return False


def judge(mod, url, phone=None):
    """One verdict for one listing. Never raises: a scan that dies on one bad URL would leave the
    rest unchecked and the state file half-written."""
    if not url or not url.startswith("http"):
        return "no-url", "no website recorded"
    # fetch_site RETURNS (text, error), NOT (html, status). Checked before the first run rather
    # than discovered by a scan that reported every listing as fine because None was truthy
    # somewhere it should not have been.
    if not robots_allow(url, mod.UA):
        return "blocked", "the site asks robots not to read it"
    try:
        text, err = mod.fetch_site(url)
    except Exception as e:
        err, text = "%s: %s" % (type(e).__name__, e), None
    if err or not text:
        why = str(err or "fetched an empty body")[:110]
        # A refusal is a living server, so it never counts against the shop.
        if re.search(r"HTTP Error (401|403|406|429|503)|CERTIFICATE|SSL|page read as", why, re.I):
            return "blocked", why
        return "dead", why
    verdict, why = read_text(mod, text, phone)
    if verdict == "phone-gone":
        # Many sites keep the number only in a call link, which the visible text does not carry.
        if re.sub(r"\D", "", phone)[-10:] in re.sub(r"[-. ()+]", "", source(url, mod.UA)):
            return "ok", ""
        if len(text) < 500:
            return "blocked", "the page is too thin to read without running it"
    return verdict, why


def source(url, ua):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": ua}),
                                    timeout=25) as r:
            return r.read().decode("utf-8", "replace")
    except Exception:
        return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=25, help="how many listings to check (default 25)")
    ap.add_argument("--report", action="store_true", help="print what was found")
    ap.add_argument("--status", action="store_true", help="coverage so far, and check nothing")
    ap.add_argument("--state", help="restrict to one state's listings")
    a = ap.parse_args()

    listings = all_listings()
    if a.state:
        listings = [x for x in listings if (x["state"] or "").lower() == a.state.lower()]
    state = load_state()

    for rec in listings:
        state.setdefault(key_of(rec), {"checked": None, "verdict": None, "why": None})

    if a.status:
        done = [k for k, v in state.items() if v.get("checked")]
        bad = [k for k, v in state.items() if v.get("checked") and worth_showing(v)]
        print("listings        : %d" % len(listings))
        print("checked at least once: %d" % len(done))
        print("never checked   : %d" % (len(listings) - len(done)))
        print("worth a look    : %d" % len(bad))
        for k in bad[:15]:
            print("   %-12s %s" % (state[k].get("verdict"), k))
        return 0

    # oldest first, and anything never checked before anything that has been
    order = sorted(listings, key=lambda r: (state[key_of(r)].get("checked") or "") or "0")
    todo = order[:max(0, a.limit)]

    print("checking %d of %d listings (%d never checked)"
          % (len(todo), len(listings), sum(1 for r in listings if not state[key_of(r)]["checked"])))
    mod = load_audit_tags()
    if todo and not mod.fetch_site("https://example.com/")[0]:
        print("Our own internet looks down. Nothing recorded.")
        return 1
    found, unread = [], 0
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for rec in todo:
        verdict, why = judge(mod, rec.get("u"), rec.get("p"))
        k = key_of(rec)
        state[k] = record(state[k], verdict, why, now)
        unread += verdict in ("blocked", "no-url")
        if verdict not in ("ok", "blocked", "no-url"):
            print("  %-12s %-38s %s" % (verdict, (rec["n"] or "")[:38], (rec["u"] or "")[:52]))
        if worth_showing(state[k]):
            found.append({"state": rec["state"], "n": rec["n"], "c": rec["c"],
                          "u": rec["u"], "verdict": verdict, "why": why})

    save_state(state)
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({"checked_at": now, "checked": len(todo),
                                  "unread": unread, "worth_a_look": found}, indent=1) + "\n", encoding="utf-8")
    print("\n%d checked, %d worth a look, %d could not be read. Report: %s"
          % (len(todo), len(found), unread, REPORT))
    if a.report:
        for f in found:
            print("  %s -- %s (%s): %s" % (f["n"], f["verdict"], f["c"], f["why"]))
    print("NOTHING WAS CHANGED. A listing that reads badly here is a candidate for a human look, "
          "not a deletion: a site being down for an afternoon is not a closed business.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
