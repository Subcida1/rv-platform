#!/usr/bin/env python3
"""Which CI steps already passed on exactly these inputs.

  ci_cache.py manifest OUT                    hash every input file once per run
  ci_cache.py key MANIFEST SCOPE CMD...       print the cache key for one step

SCOPE says which files can be left out of a step's key. Leaving out too little only
costs time; leaving out too much lets a stale pass through, so the default is "full".
  full      every file
  own       every file except OTHER check-*/test-* scripts
  nocss     like own, and no stylesheets (only for steps that never read CSS)
"""
import hashlib
import re
import subprocess
import sys
from pathlib import Path

STAMP = re.compile(rb"\?v=[0-9a-f]{8}")
SIBLING = re.compile(r"^scripts/(check|test)[-_]")


def manifest():
    git = ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"]
    names = set(subprocess.check_output(git).decode().split("\0"))
    # Downloaded census sources are ignored by git but read by the town checks.
    names |= {p.as_posix() for p in Path("_data/source").glob("*")}
    for n in sorted(names):
        p = Path(n)
        if n and p.is_file() and not n.startswith(".ci-cache/"):
            data = p.read_bytes()
            yield n, hashlib.sha256(data).hexdigest(), hashlib.sha256(STAMP.sub(b"", data)).hexdigest()


def key(rows, scope, cmd):
    h = hashlib.sha256("\0".join([scope, *cmd]).encode())
    for name, raw, unstamped in rows:
        if scope != "full" and SIBLING.match(name) and name not in cmd:
            continue
        if scope == "nocss" and name.endswith(".css"):
            continue
        # A CSS edit restamps ?v= on every page; a step that ignores CSS ignores that too.
        h.update(f"{name}\0{unstamped if scope == 'nocss' else raw}\n".encode())
    return h.hexdigest()


if __name__ == "__main__":
    if sys.argv[1] == "manifest":
        Path(sys.argv[2]).write_text("".join("\t".join(r) + "\n" for r in manifest()))
    else:
        rows = [ln.split("\t") for ln in Path(sys.argv[2]).read_text().splitlines()]
        print(key(rows, sys.argv[3], sys.argv[4:]))
