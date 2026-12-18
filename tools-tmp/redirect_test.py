#!/usr/bin/env python3
"""One-off live test of the retired town URL redirects (PR 32). Not part of the site."""
import json, sys, http.client, urllib.parse, concurrent.futures as cf, time, random

urls = json.load(open('_data/retired-town-urls.json'))['urls']
assert len(urls) == 952, len(urls)
random.seed(32)
sample = set(random.sample(urls, 120))
UA = {'User-Agent': 'originrv-redirect-check/1.0 (GitHub Actions, site owner test)'}

def get(host, path):
    for attempt in range(3):
        try:
            c = http.client.HTTPSConnection(host, timeout=20)
            c.request('GET', path, headers=UA)
            r = c.getresponse(); r.read(); c.close()
            return r.status, r.getheader('Location') or ''
        except Exception as e:
            err = repr(e); time.sleep(1 + attempt)
    return -1, err

def state_of(p):  # /directory/<state>/<town>
    return p.split('/')[2]

cases = []
for u in urls:
    st = state_of(u)
    cases.append(('plain', 'originrv.com', u, '', st))
    if u in sample:
        cases.append(('slash', 'originrv.com', u + '/', '', st))
        cases.append(('html', 'originrv.com', u + '.html', '', st))
        cases.append(('index', 'originrv.com', u + '/index.html', '', st))
        cases.append(('query', 'originrv.com', u + '?utm_source=test&a=1', '?utm_source=test&a=1', st))
        cases.append(('www', 'www.originrv.com', u, '', st))

def run(case):
    kind, host, path, q, st = case
    s, loc = get(host, path)
    want = f'https://originrv.com/directory/{st}{q}'
    ok = s in (301, 302) and loc == want
    return kind, host, path, s, loc, want, ok

results = []
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(run, cases):
        results.append(r)

# Every target state page (plain and with the query) must answer 200 directly, with no further redirect.
targets = sorted({state_of(u) for u in urls})
tres = []
for st in targets:
    for q in ('', '?utm_source=test&a=1'):
        s, loc = get('originrv.com', f'/directory/{st}{q}')
        tres.append((st, q, s, loc))

from collections import Counter
print('TOTAL CASES', len(results))
print('BY KIND', dict(Counter(r[0] for r in results)))
print('STATUS', dict(Counter(r[3] for r in results)))
print('OK BY KIND', dict(Counter(r[0] for r in results if r[6])))
fails = [r for r in results if not r[6]]
print('FAILS', len(fails))
for r in fails[:200]:
    print('FAIL', r[0], r[1], r[2], r[3], r[4], 'want', r[5])
print('TARGET PAGES', len(tres), 'status', dict(Counter(t[2] for t in tres)))
for t in tres:
    if t[2] != 200:
        print('TARGET-BAD', t)
# Extra edge cases, reported as seen
for host, path in [('originrv.com', '/directory/Texas/amarillo'), ('originrv.com', '/directory/texas/'),
                   ('originrv.com', '/directory/texas'), ('originrv.com', '/directory/'),
                   ('originrv.com', '/directory/texas/amarillo/extra'), ('originrv.com', '/directory/texas/no-such-town')]:
    print('EDGE', host, path, *get(host, path))
