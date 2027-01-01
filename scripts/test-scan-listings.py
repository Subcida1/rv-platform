#!/usr/bin/env python3
"""Closing notices the scan must catch, and the ones that must not fool it. No network."""
import importlib.util
import pathlib
import re

spec = importlib.util.spec_from_file_location(
    "scan", pathlib.Path(__file__).with_name("scan-listings.py"))
scan = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scan)


class Mod:
    PARKED = re.compile("buy this domain", re.I)


CASES = [
    ("closed", "As of December 1, 2026 we are closed."),
    ("closed", "Acme RV has closed its doors after 20 years."),
    ("closed", "We have retired. Thank you."),
    ("closed", "This location is permanently closed."),
    ("closing", "BENCHMARK RV CENTER IS CLOSING!"),
    ("dead", "Website Suspended"),
    ("dead", "Domain registration has expired."),
    ("ok", "We are closed Sundays. Call 555-123-4567."),
    ("ok", "We will be closed December 19, 2026\u2013January 3, 2027. Call 555-123-4567."),
    ("ok", "Closed for the winter, reopening in April. 555-123-4567"),
    ("ok", "Our shop is closing early on Friday. 555-123-4567"),
    ("phone-gone", "Welcome to our shop. Call 999-000-1111."),
]
bad = [(want, text, got) for want, text in CASES
       for got in [scan.read_text(Mod, text, "(555) 123-4567" if want in ("ok", "phone-gone") else None)[0]]
       if got != want]
now, then = "2027-01-20T00:00:00+00:00", "2027-01-01T00:00:00+00:00"
first = scan.record({}, "dead", "x", then)
third = scan.record(scan.record(first, "dead", "x", then), "dead", "x", now)
assert not scan.worth_showing(first) and scan.worth_showing(third)
assert not scan.worth_showing(scan.record(third, "ok", "", now))
for b in bad:
    print("want %s got %s: %s" % (b[0], b[2], b[1]))
assert not bad
print("ok: %d notices" % len(CASES))
