#!/usr/bin/env python3
"""Second pass: follow the full redirect chain for the .html, /index.html and query forms."""
import json, http.client, urllib.parse, random, concurrent.futures as cf
from collections import Counter
urls = json.load(open('_data/retired-town-urls.json'))['urls']
random.seed(33)
sample = random.sample(urls, 120)
UA = {'User-Agent': 'originrv-redirect-check/1.0 (GitHub Actions, site owner test)'}
def chain(url):
    hops = []
    for _ in range(6):
        p = urllib.parse.urlsplit(url)
        c = http.client.HTTPSConnection(p.netloc, timeout=20)
        c.request('GET', p.path + ('?' + p.query if p.query else ''), headers=UA)
        r = c.getresponse(); r.read(); c.close()
        loc = r.getheader('Location') or ''
        hops.append(r.status)
        if r.status in (301, 302, 307, 308) and loc:
            url = urllib.parse.urljoin(url, loc); continue
        return hops, url
    return hops + ['LOOP'], url
cases = []
for u in sample:
    st = u.split('/')[2]
    for kind, suffix, q in [('html', '.html', ''), ('index', '/index.html', ''), ('html+query', '.html', '?utm_source=t&a=1'),
                            ('slash+query', '/', '?utm_source=t&a=1'), ('http', '', '')]:
        start = ('http://' if kind == 'http' else 'https://') + 'originrv.com' + u + suffix + q
        cases.append((kind, start, f'https://originrv.com/directory/{st}{q}'))
def run(c):
    kind, start, want = c
    try:
        hops, final = chain(start)
    except Exception as e:
        hops, final = ['ERR', repr(e)], ''
    return kind, start, want, hops, final, (final == want and hops[-1] == 200)
with cf.ThreadPoolExecutor(6) as ex:
    res = list(ex.map(run, cases))
print('CHAIN CASES', len(res), dict(Counter(r[0] for r in res)))
print('CHAIN OK BY KIND', dict(Counter(r[0] for r in res if r[5])))
print('CHAIN SHAPES', dict(Counter((r[0], tuple(r[3])) for r in res)))
for r in res:
    if not r[5]:
        print('CHAINFAIL', r[0], r[1], r[3], r[4], 'want', r[2])
