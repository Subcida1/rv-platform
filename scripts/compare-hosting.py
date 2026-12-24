"""Take a picture of the site's behavior, then compare two pictures. Reads only (GET).

  compare-hosting.py snap https://originrv.com SITE_FOLDER before.json [--connect IP]
  compare-hosting.py diff before.json after.json

snap saves the first answer (no redirects followed) for every file, every sitemap address and
the awkward forms. --connect IP talks to that server directly while asking for the same host
(to read GitHub behind Cloudflare; Cloudflare's own redirect rules are skipped then).
Exit code 1 on any request error, any sitemap address that is not a 200, or any difference.
"""
import collections, concurrent.futures as cf, hashlib, http.client, json, pathlib, re, socket, ssl, subprocess, sys, threading
from urllib.parse import quote, urlsplit

HEADERS = ('location', 'content-type', 'cache-control', 'x-robots-tag', 'access-control-allow-origin')
local = threading.local()

def connect(scheme, host, ip):
    if not ip:
        return (http.client.HTTPSConnection if scheme == 'https' else http.client.HTTPConnection)(host, timeout=25)
    if scheme == 'http':
        c = http.client.HTTPConnection(host, 80, timeout=25); c.sock = socket.create_connection((ip, 80), 25); return c
    c = http.client.HTTPSConnection(host, 443, timeout=25)
    c.sock = ssl.create_default_context().wrap_socket(socket.create_connection((ip, 443), 25), server_hostname=host)
    return c

def get(url, ip):
    u = urlsplit(url); path = (u.path or '/') + ('?' + u.query if u.query else ''); err = ''
    for _ in range(3):
        pool = local.__dict__.setdefault('c', {}); key = (u.scheme, u.netloc)
        try:
            c = pool.get(key) or pool.setdefault(key, connect(u.scheme, u.netloc, ip))
            c.request('GET', path, headers={'User-Agent': 'originrv-compare', 'Accept-Encoding': 'identity'})
            r = c.getresponse(); b = r.read()
            out = {'status': r.status, **{h: r.getheader(h) or '' for h in HEADERS}}
            out['content-type'] = out['content-type'].lower().replace('application/javascript', 'text/javascript')
            out['seo'] = [x.decode('utf8', 'replace') for x in re.findall(
                rb'<title>.*?</title>|<link rel="canonical"[^>]*>|<meta name="(?:robots|description)"[^>]*>', b, re.S)]
            # A redirect's body is never shown to anyone.
            out['body'] = hashlib.sha256(b).hexdigest() if r.status < 300 or r.status >= 400 else ''
            return out
        except Exception as e:
            pool.pop(key, None); err = f'{type(e).__name__}: {e}'[:90]
    return {'status': 'ERR', 'error': err}

def snap(base, root, out, ip):
    root = pathlib.Path(root); host = urlsplit(base).netloc
    files = sorted('/' + str(p.relative_to(root)) for p in root.rglob('*') if p.is_file() and p.name not in ('_redirects', '_headers'))
    pages = [f for f in files if f.endswith('.html')]
    clean = [f[:-10] if f.endswith('/index.html') else f[:-5] for f in pages]
    sitemap = [urlsplit(u).path or '/' for u in re.findall(r'<loc>(.*?)</loc>', (root / 'sitemap.xml').read_text())]
    paths = set(files) | set(clean) | set(sitemap) | {c.rstrip('/') for c in clean if c != '/'} | {c + '/' for c in clean if not c.endswith('/')}
    paths |= {'/nope-xyz', '/guides/nope', '/Guides/', '/ABOUT', '/directory/nope', '/assets/nope.js',
              '/tools/food-storage', '/directory/oregon/bend', '/directory/oregon/bend.html', '/directory/california/redding',
              '/about?x=1', '/about.html?x=1', '/guides?x=1', '/api/where'}
    # Every file the repo tracks, not just the staged ones: a wrongly dropped or wrongly published
    # file has to show up, and the staged folder alone cannot show either.
    repo = pathlib.Path(__file__).resolve().parent.parent
    paths |= {'/' + f for f in subprocess.run(['git', 'ls-files', '-z'], cwd=repo, check=True, capture_output=True,
                                             text=True).stdout.split('\0') if f}
    paths |= {'/_headers', '/_redirects', '/.git/config'}
    urls = [base + quote(p, safe='/?=&') for p in sorted(paths)]
    if base.startswith('https'):
        urls += [f'{s}{p}' for s in (f'https://www.{host}', f'http://{host}', f'http://www.{host}')
                 for p in ('/', '/about', '/about?x=1', '/about.html', '/guides', '/guides/', '/directory/oregon/bend')]
    with cf.ThreadPoolExecutor(12) as ex:
        got = dict(zip(urls, ex.map(lambda u: get(u, ip), urls)))
    if base + '/api/where' in got: got[base + '/api/where'].pop('body', None)   # answers by visitor location
    bad = [u for u, r in got.items() if r['status'] == 'ERR'] + [base + p for p in sitemap if got[base + quote(p, safe='/?=&')]['status'] != 200]
    json.dump({'base': base, 'urls': got}, open(out, 'w'))
    print(len(got), 'addresses saved,', dict(collections.Counter(str(r['status']) for r in got.values())))
    for u in bad: print('  BAD', got[u]['status'], u, got[u].get('error', ''))
    return bool(bad)

def diff(a, b):
    a, b = json.load(open(a)), json.load(open(b)); kinds = collections.defaultdict(list); errors = 0
    norm = lambda s, base: {k: v.replace(base, '') if k == 'location' else v for k, v in s.items()}
    A = {u.replace(a['base'], '', 1): norm(r, a['base']) for u, r in a['urls'].items()}
    B = {u.replace(b['base'], '', 1): norm(r, b['base']) for u, r in b['urls'].items()}
    for p in sorted(set(A) | set(B)):
        x, y = A.get(p), B.get(p)
        if not x or not y: kinds['only in one picture'].append(p); continue
        if 'ERR' in (x['status'], y['status']): kinds['request failed'].append(p); continue
        # A changed status explains the rest: report only it and the target, so real page changes stand out.
        for k in (('status', 'location') if x['status'] != y['status'] else sorted(x.keys() | y.keys())):
            if x.get(k) != y.get(k): kinds[f'{k}: {x.get(k)} -> {y.get(k)}' if k in ('status', 'content-type', 'cache-control') else f'{k} differs'].append(p)
    print(len(set(A) | set(B)), 'addresses compared')
    for k, v in sorted(kinds.items(), key=lambda i: -len(i[1])): 
        full = k in ('body differs', 'seo differs', 'request failed', 'only in one picture')   # name every one
        print(f'  {len(v):4} {k[:150]}   ' + ('' if full else 'e.g. ') + ', '.join(v if full else v[:3]))
    if not kinds: print('  no differences')
    return bool(kinds)

a = sys.argv[1:]; ip = None
if '--connect' in a: i = a.index('--connect'); ip = a[i + 1]; del a[i:i + 2]
sys.exit(snap(a[1].rstrip('/'), a[2], a[3], ip) if a[0] == 'snap' else diff(a[1], a[2]))
