#!/usr/bin/env python3
"""Stamp stable ids onto guide H2/H3 headings.

Idempotent: a heading that already carries an id is left untouched, so a
second run changes nothing. Ids come from the heading text, kebab-cased,
ASCII only. Collisions within a page get -2, -3, ...

Scope: guides/*.html by default. --check reports what would change and exits 1
if anything would (so it can gate). --write applies.
"""
import argparse, glob, html, re, sys, unicodedata

def slug(text):
    # strip tags, unescape entities
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode()
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", '-', text).strip('-')
    if not text:
        return 'section'
    # html-validate's valid-id rule needs a leading letter; a heading that starts
    # with a digit (e.g. "12-volt compressor...") would otherwise produce an id
    # that begins with a number and fails the gate.
    if text[0].isdigit():
        text = 's-' + text
    return text

def find_dupe_ids(path):
    """Return ids that appear more than once on the page (any element, not just headings)."""
    src = open(path, encoding='utf-8').read()
    counts = {}
    for m in re.finditer(r'\bid\s*=\s*"([^"]+)"', src):
        counts[m.group(1)] = counts.get(m.group(1), 0) + 1
    return {k: v for k, v in counts.items() if v > 1}

def stamp_file(path, write):
    src = open(path, encoding='utf-8').read()
    # every id already on the page counts, not only heading ids: a <details id="x">
    # holding <h2>X</h2> must not end up with a second id="x"
    seen = {k: True for k in re.findall(r'\bid\s*=\s*"([^"]+)"', src)}
    changed = 0

    def repl(m):
        nonlocal changed
        whole, tag, attrs, inner = m.group(0), m.group(1), m.group(2) or '', m.group(3)
        if src[:m.start()].rstrip().endswith('<summary>'):
            # the label of a <details> toggle: the <details> carries the id
            return whole
        if re.search(r'\bid\s*=', attrs):
            # already has an id: record it for collision tracking, leave as-is
            existing = re.search(r'\bid\s*=\s*"([^"]*)"', attrs)
            if existing:
                seen[existing.group(1)] = True
            return whole
        base = slug(inner)
        cand = base
        n = 2
        while cand in seen:
            cand = f"{base}-{n}"; n += 1
        seen[cand] = True
        changed += 1
        return f'<{tag} id="{cand}"{attrs}>{inner}</{tag}>'

    out = re.sub(r'<(h[23])(\s[^>]*)?>([^<]*(?:<[^>]+>[^<]*)*?)</\1>', repl, src)
    # the regex above only handles headings whose inner content is text + inline tags
    if write and out != src:
        open(path, 'w', encoding='utf-8').write(out)
    return changed

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--check-dupes', action='store_true',
                    help='report pages carrying a duplicate id (any element) and exit 1 if any do')
    ap.add_argument('paths', nargs='*', default=['guides/*.html'])
    a = ap.parse_args()
    files = []
    for p in (a.paths or ['guides/*.html']):
        files += glob.glob(p, recursive=True)

    if a.check_dupes:
        bad = 0
        for f in sorted(files):
            d = find_dupe_ids(f)
            if d:
                bad += 1
                for k, v in sorted(d.items()):
                    print(f"  {f}: id={k!r} appears {v} times")
        if bad:
            print(f"\n{bad} page(s) carry a duplicate id")
            sys.exit(1)
        print(f"no duplicate ids across {len(files)} file(s)")
        return

    total = 0
    for f in sorted(files):
        c = stamp_file(f, a.write)
        if c:
            total += c
            print(f"{'+' if a.write else '~'} {f}: {c} heading(s)")
    print(f"\n{'stamped' if a.write else 'would stamp'} {total} heading(s) across {len(files)} file(s)")
    if a.check and total:
        sys.exit(1)

if __name__ == '__main__':
    main()
