#!/usr/bin/env python3
"""The CI cache must rerun a step whenever something it can read has changed."""
from ci_cache import STAMP, key

CMD = ["node", "scripts/test-a.js"]


def rows(**changed):
    base = {"page": "p", "css": "c", "own": "a", "other": "b"}
    base.update(changed)
    names = {"page": "x.html", "css": "assets/css/style.css",
             "own": "scripts/test-a.js", "other": "scripts/check-b.py"}
    return [(names[k], v, v) for k, v in base.items()]


for scope in ("full", "own", "nocss"):
    same = key(rows(), scope, CMD)
    assert same == key(rows(), scope, CMD)
    assert same != key(rows(page="2"), scope, CMD), scope
    assert same != key(rows(own="2"), scope, CMD), scope
    assert (same != key(rows(css="2"), scope, CMD)) == (scope != "nocss"), scope
    assert (same != key(rows(other="2"), scope, CMD)) == (scope == "full"), scope
assert STAMP.sub(b"", b"a.css?v=0123abcd") == STAMP.sub(b"", b"a.css?v=ffffffff")
print("ci cache: ok")
