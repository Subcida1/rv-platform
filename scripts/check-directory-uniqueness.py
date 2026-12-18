#!/usr/bin/env python3
"""Three gates that keep the directory from being the same page 950 times over.

WHY THIS EXISTS. The 2026-11-28 SEO report measured 952 town pages that are 99% identical to
their same-state siblings (0.7% unique text in Texas, 0.8% in California), 75.7 MB of near-copy,
and 6 of those 952 URLs in Google's index. Every existing gate passed the whole time, because no
gate asked how many copies of the same page the site was publishing, how many URLs the directory
family had grown to, or whether one business was being shown as a full card on more than one URL.
A gate that tests whether a page EXISTS cannot see a page that exists 950 times.

WHAT IT MEASURES, and why each one is a defect rather than a worklist item:

1. CEILING. The number of built directory URLs. A family that grows one URL per (state, town) pair
   grows faster than the listings behind it: 2,026 listings produced 1,003 URLs. After the
   restructure the directory is about 120 to 200 URLs, so the ceiling below is the restructure
   target plus headroom for promoting a town to its own page on evidence.
2. ONE FULL CARD PER LISTING. A listing's full row must render on exactly one indexable URL. This
   is the rule that kills the copies by construction: everywhere else the business is a one-line
   link. Measured today, each listing's full row is on its state page AND on every town page in
   that state, so the worst case is a listing published as a full card on 100+ URLs.
3. SIBLING UNIQUENESS. Per cohort (a state's town pages; all state pages together), what share of a
   page's text appears on no sibling, and how many words that is. The gate is the 60% and 250-word
   figure the restructure is built to clear. A page that says nothing a sibling does not already
   say is a URL that asks Google for crawl and returns nothing.

WHAT IS COMPARED. The content region only, `<main id="main">`, with scripts and styles stripped.
The nav, the footer and the head are byte-identical on every page by design (that is what a shared
shell is), so counting them would measure the shell, not the page, and would report every page on
the site as a duplicate of every other.

TEXT IS COMPARED AS 8-GRAMS of lowercased alphanumeric tokens, because a copy that has been
reworded by two words is still a copy, and an exact-string comparison sails past it. A shingle that
appears exactly once inside its cohort is unique to that page; a shingle appearing on any sibling
is shared. A word counts as unique when it sits inside at least one cohort-unique shingle, which is
the honest count of "words on this page that no sibling has".

REPORT VERSUS FAIL. The restructure that clears these gates is a build job (7 to 9 hours), so this
file runs in REPORT mode by default: it prints the worklist and exits 0, and it is wired into
`ci.sh` that way so a red gate cannot sit on every push while the work is pending. `--strict`
turns each gate into a FAILURE and exits 1. The gate is switched to `--strict` in `ci.sh` in the
same commit that lands the restructure, and the switch is the acceptance test for that commit:
strict must fail here first, and pass there.

    python3 scripts/check-directory-uniqueness.py             report the worklist, exit 0
    python3 scripts/check-directory-uniqueness.py --strict    fail on any gate, exit 1
    python3 scripts/check-directory-uniqueness.py --strict-structure
                        fail on gates 1 and 2 (ceiling, one full card), report gate 3

THE 2026-12-18 CUTOVER. The town pages are gone and gates 1 and 2 pass (51 URLs, every full card on
exactly one URL), so ci.sh runs --strict-structure: a town page or a second copy of a card is a
failure again. Gate 3 still fails on the state pages themselves (30 of 51 under 60% unique,
measured that day), because every state page carries the same two blocks: the technician
checklist plus the claim form, and the generated FAQ answers in build-listings.py. Moving that
shared copy to one page is the next piece of the restructure; when it lands, ci.sh goes --strict.
    python3 scripts/check-directory-uniqueness.py --state texas --top 20   one cohort, one look
    python3 scripts/check-directory-uniqueness.py --self-test prove the measurement still bites
"""

import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "directory"
STATE_FILES = sorted(p for p in DIR.glob("*.html"))          # the hub and the 46 state pages
TOWN_FILES = sorted(p for p in DIR.glob("*/*.html"))         # directory/<state>/<town>.html

# The restructure target is about 120 to 200 directory URLs (50 state pages, region pages, kept
# towns, the mobile page, one guide). The ceiling is that plus room for promoting a town or two on
# measured evidence without reopening the question.
MAX_DIRECTORY_URLS = 250

# THE FREEZE, and it is a hard defect rather than a worklist item. Measured 2026-11-28 the family
# held 1,003 URLs; the report's whole finding is that the family is the problem, so a build that
# adds URL 1,004 before the restructure has landed is a defect by definition and fails even in
# report mode. It passes today at exactly 1,003 and only bites on growth, which is what makes it
# safe to wire while the restructure is pending. Lower it to MAX_DIRECTORY_URLS in the commit that
# lands the restructure.
FREEZE_DIRECTORY_URLS = 51   # lowered at the 2026-12-18 cutover: hub + 50 states, 0 towns

# The gate the restructure is built to clear, from the plan that ordered it. Stated here rather
# than inline because it is a decision, and the number belongs where the decision is read.
MIN_UNIQUE_SHARE = 0.60
MIN_UNIQUE_WORDS = 250
SHINGLE = 8

MAIN_RE = re.compile(r"<main\b[^>]*>(.*?)</main>", re.S | re.I)
STRIP_RE = re.compile(r"<(script|style|svg|nav|footer)\b.*?</\1\s*>", re.S | re.I)
TAG_RE = re.compile(r"<[^>]+>")
ENT_RE = re.compile(r"&[a-zA-Z#0-9]+;")
WORD_RE = re.compile(r"[a-z0-9]+")
CARD_RE = re.compile(r'data-lk="([^"]+)"\s+data-lk-st="([^"]+)"')

# A gate that measures nothing passes, and reads exactly like a gate that found nothing. If the
# globs stop matching (a rename, a moved output dir) then gates 1 and 3 would pass vacuously, so
# the page list is a precondition, not an assumption. Since the 2026-12-18 cutover there are no
# town pages (the state page is each listing's home), so the precondition is on the state pages.
MIN_STATE_FILES = 47


def content_tokens_from_text(text):
    """The main content region of a page's HTML as lowercased tokens, chrome removed."""
    m = MAIN_RE.search(text)
    body = m.group(1) if m else text
    body = STRIP_RE.sub(" ", body)
    body = TAG_RE.sub(" ", body)
    body = ENT_RE.sub(" ", body)
    return WORD_RE.findall(body.lower())


def content_tokens(path):
    return content_tokens_from_text(path.read_text(encoding="utf-8", errors="replace"))


def shingles(tokens):
    if len(tokens) < SHINGLE:
        return set(), []
    grams = [tuple(tokens[i:i + SHINGLE]) for i in range(len(tokens) - SHINGLE + 1)]
    return set(grams), grams


def uniqueness(pages):
    """-> {path: (unique_share, unique_words)} for one cohort, compared against each other."""
    grams_by_page, shared = {}, Counter()
    for p in pages:
        grams, _ = shingles(content_tokens(p))
        grams_by_page[p] = grams
        shared.update(grams)
    out = {}
    for p, grams in grams_by_page.items():
        if not grams:
            out[p] = (0.0, 0)
            continue
        uniq = {g for g in grams if shared[g] == 1}
        covered = set()
        for g in uniq:
            for i, tok in enumerate(g):
                covered.add((tok, i))          # positions, not words: a repeated word counts twice
        out[p] = (len(uniq) / len(grams), len(covered))
    return out


def card_urls():
    """-> {listing key: [urls carrying a full row]}, over the whole directory family."""
    where = defaultdict(list)
    for p in STATE_FILES + TOWN_FILES:
        text = p.read_text(encoding="utf-8", errors="replace")
        keys = set(CARD_RE.findall(text))
        for key in keys:
            where[key].append(p)
    return where


def rel(p):
    return str(p.relative_to(ROOT))


def self_test():
    """Prove the three measurements can tell a copy from a page, in both directions.

    A uniqueness gate is the easiest kind to get wrong silently: a bad shingle count, an emptied
    cohort or a title-only content region all report a number, and the number reads as a verdict.
    This writes two cohorts where the answer is known -- one page duplicated by a sibling, one page
    that says something no sibling says -- and requires the gate to separate them, then requires the
    card counter to count URLs rather than occurrences.
    """
    import tempfile
    bad = []

    def page(body):
        return "<html><body><nav>shared chrome</nav><main id=\"main\">%s</main>" \
               "<footer>shared chrome</footer></body></html>" % body

    uniq_words = " ".join("uniquea%d" % i for i in range(300))
    other_words = " ".join("uniqueb%d" % i for i in range(300))
    with tempfile.TemporaryDirectory() as td:
        tdp = Path(td)
        a, b, c = tdp / "a.html", tdp / "b.html", tdp / "c.html"
        a.write_text(page(uniq_words))
        b.write_text(page(uniq_words))          # the copy: byte-identical content
        c.write_text(page(other_words))         # the page that stands alone
        stats = uniqueness([a, b, c])
        if stats[c][0] < MIN_UNIQUE_SHARE or stats[c][1] < MIN_UNIQUE_WORDS:
            bad.append("the standalone page was not reported as unique (%.2f%%, %d words)"
                       % (stats[c][0] * 100, stats[c][1]))
        if stats[a][0] >= MIN_UNIQUE_SHARE:
            bad.append("a duplicated page was reported as %.0f%% unique" % (stats[a][0] * 100))
        if stats[a][1] != stats[b][1]:
            bad.append("two identical pages got different unique-word counts (%d against %d)"
                       % (stats[a][1], stats[b][1]))

        # Chrome must not be what makes a page look unique, or the gate measures the shell.
        nav = page(uniq_words).replace("shared chrome", "chrome that every page carries")
        if "chrome" in content_tokens_from_text(nav):
            bad.append("the nav text is reaching the content region")

        # The card counter counts URLs, not occurrences: twice in one file is one URL.
        pair = ' data-lk="A Shop" data-lk-st="CA" '
        one = tdp / "d.html"
        one.write_text("<li%s>%s</li>" % (pair, pair))
        if len(set(CARD_RE.findall(one.read_text()))) != 1:
            bad.append("two occurrences of one listing in one file counted as two listings")

    if bad:
        for line in bad:
            print("FAILED: %s" % line)
        return 1
    print("PASS: a copied page is caught, a standalone page is not, and chrome is excluded")
    return 0


def main():
    argv = sys.argv[1:]
    strict = "--strict" in argv
    strict_structure = "--strict-structure" in argv
    top = 8
    if "--top" in argv:
        top = int(argv[argv.index("--top") + 1])
    only_state = None
    if "--state" in argv:
        only_state = argv[argv.index("--state") + 1]

    if "--self-test" in argv:
        return self_test()

    if len(STATE_FILES) < MIN_STATE_FILES:
        print("FAILED: %d state pages found, expected at least %d. The globs are not looking at the "
              "family this gate measures, so nothing below it is a verdict."
              % (len(STATE_FILES), MIN_STATE_FILES))
        return 1

    failures = []
    say = lambda s: print(s)

    say("DIRECTORY FAMILY  (report mode%s)" % ("" if not strict else ", strict"))

    # ---------------------------------------------------------------- 1. the ceiling
    built = len(STATE_FILES) + len(TOWN_FILES)
    ok = built <= MAX_DIRECTORY_URLS
    if not ok:
        failures.append("ceiling: %d built directory URLs against a ceiling of %d"
                        % (built, MAX_DIRECTORY_URLS))
    say("\n1. ceiling        %d built directory URLs (hub + %d states + %d towns); ceiling %d  %s"
        % (built, len(STATE_FILES) - 1, len(TOWN_FILES), MAX_DIRECTORY_URLS, "ok" if ok else "OVER"))

    # The freeze is a defect, not a worklist item: growth is the fault itself, so it fails in both
    # modes and stops there rather than reporting a family that has already moved the wrong way.
    if built > FREEZE_DIRECTORY_URLS:
        say("\nFAILED: freeze: %d built directory URLs against a freeze of %d. The family may not "
            "grow another URL until the restructure lands: a new town page is a new copy of a page "
            "that already exists, which is the defect this gate was added for."
            % (built, FREEZE_DIRECTORY_URLS))
        return 1

    # ---------------------------------------------------------------- 2. one full card per listing
    where = card_urls()
    multi = {k: v for k, v in where.items() if len(v) > 1}
    worst = max((len(v) for v in multi.values()), default=0)
    ok = not multi
    if not ok:
        failures.append("one-card: %d listings carry a full row on more than one URL (worst %d)"
                        % (len(multi), worst))
    say("\n2. one full card %d listings render a full row; %d of them render it on more than one "
        "URL (worst case %d URLs)  %s"
        % (len(where), len(multi), worst, "ok" if ok else "VIOLATED"))
    for key, pages in sorted(multi.items(), key=lambda kv: -len(kv[1]))[:top]:
        say("     %s %s  -> %d URLs, e.g. %s"
            % (key[0], key[1], len(pages), ", ".join(rel(p) for p in pages[:3])))

    # ---------------------------------------------------------------- 3. sibling uniqueness
    cohorts = []
    by_state = defaultdict(list)
    for p in TOWN_FILES:
        by_state[p.parent.name].append(p)
    for slug in sorted(by_state):
        if only_state and slug != only_state:
            continue
        cohorts.append(("towns of %s" % slug, by_state[slug]))
    if not only_state:
        cohorts.append(("state pages", STATE_FILES))

    bad, shares = 0, []
    rows = []
    for label, pages in cohorts:
        stats = uniqueness(pages)
        for p, (share, words) in stats.items():
            shares.append(share)
            if share < MIN_UNIQUE_SHARE or words < MIN_UNIQUE_WORDS:
                bad += 1
                rows.append((share, words, p))
    rows.sort()
    ok = bad == 0
    if not ok:
        failures.append("uniqueness: %d directory pages below %.0f%% unique or %d unique words"
                        % (bad, MIN_UNIQUE_SHARE * 100, MIN_UNIQUE_WORDS))
    median = sorted(shares)[len(shares) // 2] if shares else 0.0
    say("\n3. uniqueness     %d of %d pages fall below %.0f%% unique text or %d unique words; "
        "median unique share %.2f%%  %s"
        % (bad, len(shares), MIN_UNIQUE_SHARE * 100, MIN_UNIQUE_WORDS, median * 100,
           "ok" if ok else "VIOLATED"))
    for share, words, p in rows[:top]:
        say("     %.2f%% unique, %d unique words  %s" % (share * 100, words, rel(p)))

    # ---------------------------------------------------------------- verdict
    if strict_structure and structure_failed(failures):
        for f in structure_failed(failures):
            say("\nFAILED: %s" % f)
        say("\nFAILED: a town page or a second copy of a listing's card is back")
        return 1
    if failures:
        if strict:
            for f in failures:
                say("\nFAILED: %s" % f)
            say("\nFAILED: the directory is still publishing the same page many times over")
            return 1
        say("\nWORKLIST (the restructure in the gameplan, not a hand edit):")
        for f in failures:
            say("  - %s" % f)
        say("RESULT: %d of 3 gates would fail. Report mode, exit 0. "
            "Gate 3 goes `--strict` in ci.sh when the shared state-page copy moves to one page."
            % len(failures))
        return 0
    say("\nPASS: ceiling, one full card per listing, and sibling uniqueness")
    return 0


def structure_failed(failures):
    return [f for f in failures if f.startswith(("ceiling:", "one-card:"))]


if __name__ == "__main__":
    sys.exit(main())
