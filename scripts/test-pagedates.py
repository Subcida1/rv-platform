#!/usr/bin/env python3
"""A cache-stamp, date-only or header/footer commit must not move "Last reviewed"; a wording change must. A date already on a page never moves back."""
import importlib
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pagedates  # noqa: E402

PAGE = '<link href="a.css?v=%s">\n<p>Last reviewed on %s</p>\n<p>%s</p>\n'


def git(d, *a):
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *a],
                          cwd=d, check=True, capture_output=True, text=True).stdout.strip()


with tempfile.TemporaryDirectory() as d:
    git(d, "init", "-q")
    pagedates.ROOT = Path(d)
    shas = []
    for body in (("0000aaaa", "Jan 1, 2026", "Turn the gas off."),
                 ("1111bbbb", "Jan 2, 2026", "Turn the gas off."),
                 ("1111bbbb", "Jan 2, 2026", "Turn the gas and power off.")):
        (Path(d) / "p.html").write_text(PAGE % body)
        git(d, "add", "p.html")
        git(d, "commit", "-qm", "x")
        shas.append(git(d, "rev-parse", "HEAD"))
    stamp = pagedates.substantive("p.html", shas[0], shas[1])
    words = pagedates.substantive("p.html", shas[1], shas[2])
    (Path(d) / "p.html").write_text(PAGE % ("1111bbbb", "Jan 2, 2026", "Turn the gas and power off.")
                                    + "<!-- nav:start -->new menu<!-- nav:end -->\n")
    git(d, "commit", "-qam", "x")
    chrome = pagedates.substantive("p.html", shas[2], git(d, "rev-parse", "HEAD"))
    base = git(d, "rev-parse", "HEAD")
    (Path(d) / "p.html").write_text('<meta name="robots" content="max-image-preview:large">\n'
                                    + PAGE % ("1111bbbb", "Jan 2, 2026", 'Turn the <a href="/guides/x">gas</a> and power off.')
                                    + "<!-- nav:start -->new menu<!-- nav:end -->\n")
    git(d, "commit", "-qam", "x")
    linked = pagedates.substantive("p.html", base, git(d, "rev-parse", "HEAD"))
    base = git(d, "rev-parse", "HEAD")
    (Path(d) / "p.html").write_text((Path(d) / "p.html").read_text().replace("/guides/x", "/guides/y"))
    git(d, "commit", "-qam", "x")
    repointed = pagedates.substantive("p.html", base, git(d, "rev-parse", "HEAD"))
    base = git(d, "rev-parse", "HEAD")
    (Path(d) / "p.html").write_text((Path(d) / "p.html").read_text().replace("?v=1111bbbb", "?v=0"))
    git(d, "commit", "-qam", "x")
    placeholder = pagedates.substantive("p.html", base, git(d, "rev-parse", "HEAD"))
    committed = pagedates.commit_date("p.html")
    kept = pagedates.page_date("p.html", '{"dateModified":"2999-01-01"}')
    moved = pagedates.page_date("p.html", '{"dateModified": "2000-01-01"}')

sitemap = importlib.import_module("build-sitemap")
sitemap.date_for = lambda path: "2000-01-01"
hub = sitemap.inject("<url><loc>https://originrv.com/parts/</loc><lastmod>2999-01-01</lastmod></url>")[0]
hub_kept = "2999-01-01" in hub

print("  sitemap keeps a newer lastmod on a page with no date of its own: %s (want True)" % hub_kept)
print("  stamp and date only counts as a change: %s (want False)" % stamp)
print("  placeholder stamp (?v=0) counts as a change: %s (want False)" % placeholder)
print("  wording change counts as a change: %s (want True)" % words)
print("  header or footer rebuild counts as a change: %s (want False)" % chrome)
print("  robots tag or internal link counts as a change: %s (want False)" % linked)
print("  repointed internal link counts as a change: %s (want True)" % repointed)
print("  a newer date on the page is kept: %s (want 2999-01-01)" % kept)
print("  an older date on the page moves up: %s (want %s)" % (moved, committed))
sys.exit(0 if (not stamp and not placeholder and words and not chrome and not linked and repointed
               and hub_kept and kept == "2999-01-01" and moved == committed) else 1)
