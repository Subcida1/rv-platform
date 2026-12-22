#!/usr/bin/env python3
"""A cache-stamp, date-only or header/footer commit must not move "Last reviewed"; a wording change must."""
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

print("  stamp and date only counts as a change: %s (want False)" % stamp)
print("  wording change counts as a change: %s (want True)" % words)
print("  header or footer rebuild counts as a change: %s (want False)" % chrome)
sys.exit(0 if (not stamp and words and not chrome) else 1)
