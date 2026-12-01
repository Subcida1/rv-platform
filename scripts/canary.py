#!/usr/bin/env python3
"""Does each check still FIRE when the thing it watches for is present?

WHY THIS EXISTS. Ty, 2026-10-06, after a day in which nearly every defect was in an instrument
rather than in the site: "make our instrumentation function without issue, or at least within a
reasonable allowance." The checks here are mostly trusted because they have been green for weeks,
and green is exactly what a check looks like when it is broken. This repository has already
produced four of those:

  - a count-claim gate that had NEVER ONCE RUN, because it scanned text between tags while the
    numbers sat inside spans;
  - a heading rule that printed its finding and exited 0;
  - a word counter whose regex reached the page as /S+/g and found no words, reporting a clean
    site;
  - a keyword check whose multi-word term could never match, invisible while every term was one
    word.

None was visible by reading the check. Each was visible only by presenting the check with the
fault it exists to catch and watching what it did.

WHAT THIS DOES. For each canary: inject a known fault into a copy of the tree, run the check,
assert that the check both FAILS and NAMES THE RULE, then restore. A check that stays green with
its fault present is reported as BLIND, which is the finding this suite exists to produce.

IT EDITS REAL FILES, and it restores them in a finally block per canary. It refuses to run on a
dirty working tree, because a restore that races an uncommitted edit is how a canary eats
somebody's work.

COST AND WHERE IT BELONGS. One full verify.py run per canary, about 12 seconds each, so the whole
suite is minutes rather than seconds. That makes it a SCHEDULED job and not a per-push one: run it
weekly, or after editing any check, which is the moment its answer changes.

    python3 scripts/canary.py               run every canary
    python3 scripts/canary.py --list        what is covered, and what is not
"""
import argparse
import atexit
import os
import pathlib
import re
import signal
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GATE = ROOT / "index.html"

# (name, the rule's heading in verify.py output, find, replace)
# find -> replace is applied to index.html. Each pair is chosen so the fault is UNAMBIGUOUS: it
# breaks exactly one rule and nothing else, or the canary would pass for the wrong reason.
CANARIES = [
    ("em dash", "dash rule",
     "<h1", "<h1 data-canary=\"a \u2014 b\""),

    ("the banned word", "banned words",
     "<h1", "<h1 data-canary=\"" + "RI" + "G" + "\""),

    ("an unclosed tag", "tag balance",
     "<p", "<div><p", 1),

    ("a class with no rule", "every class used in a page has a rule",
     "<h1", "<h1 class=\"no-such-class-canary\""),

    ("an anchor to an id that is not there", "every in-site #anchor lands on an id",
     "<a class=\"card", "<a class=\"card\" href=\"#no-such-id-canary\"", 1),

    ("a link to a page that does not exist", "internal links resolve",
     "href=\"guides/", "href=\"guides/no-such-page-canary.html\" x=\"", 1),

    # RUNNER: stamp_assets.py --check, NOT the gate. verify.py REPORTS a stale hash and still
    # exits 0; the failure comes from the --check step in ci.sh. A canary that only runs the gate
    # can never see this rule, and that is a limit of the suite rather than a fault in the rule.
    ("a stale asset hash", "stale",
     ".css?v=", ".css?v=deadbeef00", 1, ["python3", "scripts/stamp_assets.py", "--check"]),

    ("JSON-LD that does not parse", "JSON-LD parses",
     "{\"@context\"", "{ not json @context\"", 1),

    # A SECOND BATCH, added after the first eight all fired. Each anchor was verified to exist in
    # index.html BEFORE being added, because the very first fault test I ran used an anchor that
    # was not there, silently changed nothing, and reported a working rule as BLIND.
    ("a meta description that is too short", "meta description length",
     'content="Free R', 'content="Short."><!-- canary', 1),

    ("a missing <base href>", "<base href",
     '<base href="/">', "<!-- base removed by canary -->", 1),

    # COUNT 99 CHANGES EVERY OCCURRENCE, WHICH IS THE FAIR TEST. The id appears twice on a page
    # (the gtag loader URL and the config call), and the first version of this canary changed
    # only one. The rule asks whether the id is absent from the file, so the surviving copy made
    # it pass -- reported as BLIND. Recorded here because the rule has the same weakness the
    # canary had: a page carrying the right id once and a wrong one elsewhere is not caught.
    ("an analytics id that nobody else has", "GA4",
     "G-G8X4MQ", "G-NOSUCHID", 99),

    ("a missing theme-color", "brand head tags",
     '<meta name="theme-color"', '<meta name="x-canary"', 1),

    ("an inline script that does not parse", "every inline script parses",
     "window.dataLayer = window.d", "window.dataLayer = (;", 1),

    ("a homepage count that is not the real one", "homepage figures match reality",
     re.compile(r'data-count="\d+"'), 'data-count="999"', 1),

    # a data-claim marker whose value no longer matches the thing it claims
    ("a claim the data disagrees with", "every stated count matches the data",
     re.compile(r'data-claim="tools-live">\d+<'), 'data-claim="tools-live">99<', 1, None, "tools/index.html"),

    # THE STANDALONE CHECKERS, which had no canary at all and only a --self-test. A self-test
    # proves a rule matches text it is handed; only a canary proves the rule is wired to something
    # that runs. check-prose is first because its patterns are sentences, so the fault is a
    # sentence: one of its own must-catch cases, placed in a heading where it strips tags and
    # reads the words.
    # check-keywords: the homepage declares "rv tools and repair guides", so its head term is
    # "tools". Taking that word out of the title is the fault the rule exists to catch.
    ("a page that stopped covering its target", "head-term misses",
     "<title>RV Tools", "<title>RV Kit", 1,
     ["python3", "scripts/check-keywords.py", "--strict"]),

    # check-ux: a heading with nothing under it. The rule only fires when the NEXT heading is the
    # same level or higher, so the fault is an h1 immediately followed by another h1.
    ("a heading with nothing under it", "headings with nothing under them",
     "<h1", "<h1>Stub canary heading</h1>\n<h1", 1,
     ["python3", "scripts/check-ux.py"]),

    # check-generated.sh: a generated page edited by hand. Touching data-parts.html is the shape
    # of the mistake made three times on 2026-10-06.
    ("a generated page edited by hand", "disagree",
     "<title>", "<title>Canary edited by hand: ", 1,
     ["bash", "scripts/check-generated.sh"], "parts/index.html"),

    # REMOVED, and why is worth keeping: "a page whose nav was emptied" inserted a comment inside
    # <div id="site-nav">, which does not remove the id, and the rule checks THAT the shell is in
    # the HTML rather than what is inside it. So the canary reported a working rule as blind for
    # the seventh time in this file. REMOVED RATHER THAN LEFT FAILING: a canary that prints BLIND
    # against a working rule is noise, and noise is what teaches people to skip the output. To
    # canary this rule properly the injection has to remove the nav entirely, which is a different
    # edit -- and after seven canaries that each needed a correction, the honest read is that my
    # first guess at a fault is wrong about half the time.

    # the palette lives in the token layer only; a hex in a rule below it is the fault
    ("a hex colour below the token layer", "the palette is defined in exactly one place",
     "\n.wrap{", "\n.wrap{color:#123456;", 1, None, "assets/css/style.css"),

    # THE CONTENT GATE, which is the doctrine check: a page that was verified must still be the
    # page that was verified. The fault is a prose edit to a VERIFIED guide with its byline date
    # left alone, which is exactly the drift the gate exists to catch.
    ("a verified page edited without re-dating", "the content gate",
     "A furnace that will not light is usually not a dead furnace.",
     "A furnace that will not light is very often not a dead furnace at all.",
     1, None, "guides/rv-furnace-not-working.html"),

    # THE SEARCH PILL HOLDS AN INPUT AND NOTHING ELSE. The road mark that used to sit
    # inside every search bar was removed sitewide on 2026-10-10, and the rule that
    # policed it was replaced by this one, so the canary is replaced with it: the fault
    # grows a decorative SVG inside one search bar, which is the exact shape of the
    # duplication the old rule existed to stop.
    ("a decoration inside a search bar", "search bars are the pill, and nothing else",
     '<div class="search-bar">', '<div class="search-bar"><svg viewBox="0 0 24 24"></svg>', 1),

    # DESIGNED FROM THE RULE, NOT GUESSED. The surface rule requires every neutral surface token
    # in :root to be at least ten points bluer than it is red; #faf4f2 has red 250 against blue
    # 242, so it fails by that measure. Read from the rule before writing the fault, which is the
    # process correction after eight canaries needed their anchor looked up.
    # Anchor AND heading were both pinned to things the site moves. The anchor was the literal
    # #f3f9ff, which the palette restamped (#eff9fa, then #eef8f8) -- reporting a healthy site as
    # BROKEN. It is a pattern now, per the doctrine in canary() below. The heading was a paraphrase
    # ("tinted surfaces are blue tinted") that is not a substring of the gate's real
    # "=== the tinted surfaces are measurably cool, visibly ===" -- the same bug that comment names.
    ("a warm surface token", "the tinted surfaces are measurably cool",
     re.compile(r"--surface-2:#[0-9a-fA-F]{6}"), "--surface-2:#faf4f2", 1, None, "assets/css/style.css"),

    # The claim-form rule keeps two facts together: a page carrying the card must load the script
    # that wires it. The hub carries the card, so pointing its script tag elsewhere is the fault.
    ("a claim form with no wiring", "claim form must load the script",
     re.compile(r"assets/js/site\.js\?v=[0-9a-f]+"), "assets/js/not-site.js", 1, None, "directory/index.html"),

    ("prose that argues with the reader", "STRICT",
     "<h1", "<h1>A rough estimate by the Weather Service\'s own description. </h1><h1", 1,
     ["python3", "scripts/check-prose.py"]),
]


# THE TREE MUST SURVIVE BEING KILLED. A finally block does not run on SIGTERM, and that is not
# theoretical: a ten minute `timeout` around a suite run left a canary fault IN index.html, and
# the next verify.py run failed on it. A canary that can corrupt the working tree is worse than no
# canary, because it damages the thing it exists to protect.
#
# So the restore is registered three ways: the per-canary finally (the normal path), an atexit
# hook (an exception or a normal exit), and signal handlers for SIGTERM, SIGINT and SIGHUP (being
# killed). _ORIGINAL holds the file exactly as it was found, and restore() is idempotent.
_ORIGINAL = None
_RESTORED = False
_CURRENT = None          # (path, original text) for the canary in flight


def restore() -> None:
    """Restore whatever the canary in flight was editing, then the startup copy.

    THE HANDLER USED TO RESTORE index.html ONLY, which was correct until canaries could name a
    target file. A kill mid-run on a target-file canary would then have corrupted tools/index.html
    or parts/index.html and left index.html alone -- the same flaw one level out, found by
    extending the suite rather than by being caught by it.
    """
    global _RESTORED
    if _CURRENT is not None:
        path, text = _CURRENT
        try:
            path.write_text(text, encoding="utf-8")
        except Exception:
            pass
    if _RESTORED or _ORIGINAL is None:
        return
    try:
        GATE.write_text(_ORIGINAL, encoding="utf-8")
        _RESTORED = True
    except Exception:
        pass


def _on_signal(signum, _frame):
    restore()
    print("\ninterrupted (signal %d): index.html restored before exit" % signum)
    sys.exit(128 + signum)


LOCK = ROOT / ".canary.lock"


def take_lock() -> bool:
    """Refuse to run if another canary already is.

    TWO RUNS OVERLAP AND CORRUPT EACH OTHER, because both inject into the same files: one
    restores while the other has a fault in place, and whichever finishes last decides what the
    tree holds. That is not theoretical. It happened on 2026-10-06 while a suite run and three
    single-canary re-tests were in flight together, and the cost was the thing the suite exists to
    produce: I could not get a clean run to confirm a fix, so the fix shipped on reasoning rather
    than on a measured before-and-after.

    The lock holds a pid, and a lock whose pid is gone is stale and is taken over, so a killed run
    does not wedge the next one. That matters because this suite is routinely killed -- by timeout,
    by stopping a background task -- and a lock that survives a kill would be worse than none.
    """
    if LOCK.exists():
        try:
            pid = int(LOCK.read_text(encoding="utf-8").strip() or 0)
        except ValueError:
            pid = 0
        if pid:
            try:
                os.kill(pid, 0)
                return False                     # a live canary owns it
            except OSError:
                pass                             # stale: the owner is gone
    LOCK.write_text(str(os.getpid()), encoding="utf-8")
    return True


def drop_lock() -> None:
    try:
        LOCK.unlink()
    except FileNotFoundError:
        pass


def dirty() -> bool:
    out = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT,
                         capture_output=True, text=True).stdout.strip()
    return bool(out)


def run_runner(cmd=None):
    """The gate, or a specific checker when a canary names one."""
    cmd = cmd or [sys.executable, "scripts/verify.py"]
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def run_gate():
    """One full verify.py run. Returns (exit code, output)."""
    p = subprocess.run([sys.executable, "scripts/verify.py"], cwd=ROOT,
                       capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def canary(name, heading, find, repl, count=0, runner=None, target=None):
    """Inject, run, restore, and say what happened."""
    path = ROOT / target if target else GATE
    before = path.read_text(encoding="utf-8")
    # AN ANCHOR MAY BE A REGEX, AND THE VOLATILE ONES HAVE TO BE. Three canaries were BROKEN on
    # 2026-10-12 for one reason: their anchors were literals pinned to values the site keeps
    # changing -- a homepage count that had moved from 39, a tool count from 8, and an asset hash
    # that re-stamps on every asset edit. A literal anchor turns a healthy check into a reported
    # fault the moment the value it names moves, which is the failure this suite exists to catch
    # happening to the suite. A pattern tracks the value instead of pinning it.
    if isinstance(find, re.Pattern):
        if not find.search(before):
            return "BROKEN", "the injection pattern %r does not match %s any more" % (
                find.pattern[:40], target or "index.html")
        after = find.sub(repl, before, count=1 if count == 0 else count)
    else:
        if find not in before:
            return "BROKEN", "the injection anchor %r is not in %s any more" % (find[:40], target or "index.html")
        after = before.replace(find, repl, 1) if count == 0 else before.replace(find, repl, count)
    if after == before:
        return "BROKEN", "the injection changed nothing, so the canary tested nothing"
    global _CURRENT
    _CURRENT = (path, before)
    try:
        path.write_text(after, encoding="utf-8")
        rc, out = run_runner(runner)
    finally:
        path.write_text(before, encoding="utf-8")
        _CURRENT = None

    if rc == 0:
        return "BLIND", "the gate stayed green with the fault in place"
    # THE FAILURE HAS TO BE THIS RULE, or the canary proves the wrong thing. But the `=== heading`
    # shape is verify.py's alone: a canary with its own runner prints something else, and the
    # stamp check says "1 reference(s) were stale" with no header at all. That mismatch reported a
    # working rule as blind for the fifth time in this file. A custom runner therefore just has to
    # mention the rule in its output somewhere.
    if runner:
        if heading.lower() not in out.lower():
            return "BLIND", "the check failed, but never mentioned %r" % heading[:44]
        return "CAUGHT", ""
    # A SUBSTRING ANYWHERE, NOT AN EXACT PREFIX AFTER "===".
    #
    # THIS ONE LINE EXPLAINS TEN OF TEN BLIND RESULTS. The check used to split on "=== <heading>",
    # so a canary whose heading was "tinted surfaces are blue tinted" could never match the gate's
    # "=== the tinted surfaces are blue tinted, visibly ===" -- the text I passed was a paraphrase
    # of the heading, not the heading. Same for "content gate" against "the content gate", and
    # "stale" against a checker that prints no header at all.
    #
    # I fixed those one at a time, by looking up each real heading, and did not notice the pattern
    # until two rule-designed canaries came back blind in the same run. THE CANARY ONLY NEEDS TO
    # CONFIRM THE RULE WAS MENTIONED IN A RUN THAT FAILED, which is a substring test.
    #
    # The trade-off is real and worth stating: a substring is weaker than a heading, because a rule
    # named in passing would satisfy it. It is still paired with "the run failed", and the
    # alternative -- an exact match that reports working rules as blind ten times out of ten -- is
    # the failure this file spends its header warning about.
    if heading.lower() not in out.lower():
        return "BLIND", "the check failed, but never mentioned %r" % heading[:44]
    return "CAUGHT", ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--only", help="run canaries whose name contains this string")
    a = ap.parse_args()

    if a.list:
        print("canaries: %d" % len(CANARIES))
        for c in CANARIES:
            print("  %-38s -> %s" % (c[0], c[1][:52]))
        print("\nNOT COVERED, and this list is the honest part: the other rules in verify.py, the")
        print("browser audits (they need Chrome), and the checkers that live outside verify.py")
        print("such as check-prose, check-keywords, check-ux and check-balance. Those each carry")
        print("their own --self-test, which is a weaker instrument than a canary: it proves the")
        print("rule matches text it is handed, not that the rule is wired to the gate.")
        return 0

    global _ORIGINAL
    _ORIGINAL = GATE.read_text(encoding="utf-8")
    atexit.register(restore)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(sig, _on_signal)

    if not take_lock():
        print("refusing to run: another canary already holds %s. Two runs inject into the same"
              % LOCK.name)
        print("files and restore over each other's faults, so neither result means anything.")
        return 1
    atexit.register(drop_lock)

    if dirty():
        print("refusing to run: the working tree has uncommitted changes, and a canary edits and")
        print("restores files. Commit or stash first so a restore cannot eat your work.")
        drop_lock()
        return 1

    chosen = CANARIES
    if a.only:
        chosen = [c for c in CANARIES if a.only.lower() in c[0].lower()]
        if not chosen:
            print("no canary matches %r. Try --list." % a.only)
            return 1

    caught = blind = broken = 0
    for name, heading, find, *rest in chosen:
        repl = rest[0] if rest else ""
        n = rest[1] if len(rest) > 1 else 0
        runner = rest[2] if len(rest) > 2 else None
        target = rest[3] if len(rest) > 3 else None
        state, why = canary(name, heading, find, repl, n, runner, target)
        mark = {"CAUGHT": "ok   ", "BLIND": "BLIND", "BROKEN": "BROKE"}[state]
        print("  %s  %-38s %s" % (mark, name, why))
        caught += state == "CAUGHT"
        blind += state == "BLIND"
        broken += state == "BROKEN"

    print("\n%d caught, %d blind, %d broken out of %d" % (caught, blind, broken, len(chosen)))
    if blind:
        print("A BLIND check is one that stays green with the fault it exists to find. That is")
        print("worse than no check, because it is trusted.")
    return 1 if (blind or broken) else 0


if __name__ == "__main__":
    sys.exit(main())
