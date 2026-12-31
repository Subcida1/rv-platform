#!/usr/bin/env python3
"""Decide whether main may publish. Used by .github/workflows/pages.yml, in place of a tap on GitHub.

  publish-gate.py gate LIVE SHA    exit 0 only if everything between the two may go live
  publish-gate.py live LIVE SHA    after publishing: do the pages that changed open?
  publish-gate.py --selftest

LIVE is the version visitors have now, SHA the one waiting. On every pull request merged between them,
the two newest comments from the owner's account must be these, in either order (reviews and notes on
single lines count as comments). The first line has to match exactly; details can follow under it. Inside the words, write any quote marks as '.

  T yes: "exact words", chat "name", version <commit>
  Checked: PASS, version <commit>, by "chat that checked", built by "chat that wrote it"

Anything else said after them stops the publish, whatever its wording. If it was harmless, post the two
again. Merging <commit> into main must give exactly what landed: a later edit needs a new yes and a new
check, while merging an untouched main into the pull request does not. Then re-run the job.

This stops honest mistakes. It is not a lock: every agent posts from the same GitHub account, so one
that lies could write both lines.
"""
import html, json, os, pathlib, re, subprocess, sys, tempfile, time, urllib.request

YES = re.compile(r'T yes: "[^"]+", chat "[^"]+", version ([0-9a-f]{7,40})')
PASS = re.compile(r'Checked: PASS, version ([0-9a-f]{7,40}), by "([^"]+)", built by "([^"]+)"')
CHECKS = ('checks (browser)', 'checks (pages)', 'checks (rest)')


def run(*cmd, data=None, ok=(0,)):
    p = subprocess.run(cmd, input=data, capture_output=True)
    if p.returncode not in ok:
        raise SystemExit(f"NOT PUBLISHED: {' '.join(cmd[:4])} failed: {p.stderr.decode(errors='replace').strip()[:300]}")
    return p


def git(*args):
    return run('git', *args).stdout.decode(errors='surrogateescape').strip()


def is_ancestor(a, b):
    return subprocess.run(['git', 'merge-base', '--is-ancestor', a, b], capture_output=True).returncode == 0


def api(path):
    return json.loads(run('gh', 'api', path).stdout)


def problems(comments, owner, covers):
    """Why this pull request may not publish. covers(version) says if that version is what landed."""
    yes = passed = None
    for c in sorted(comments, key=lambda c: (c['created_at'], c['id']), reverse=True):
        if (c.get('user') or {}).get('login') != owner:
            continue
        first = (c['body'] or '').split('\n')[0].strip()
        if m := YES.fullmatch(first):
            yes = yes or m
        elif m := PASS.fullmatch(first):
            passed = passed or m
        else:
            missing = ' and '.join(n for n, m in (('"T yes:"', yes), ('"Checked: PASS"', passed)) if not m)
            return [f'no {missing} comment after this one: "{first[:100]}"']
        if yes and passed:
            break
    out = [f'no {n} comment' for n, m in (('"T yes:"', yes), ('"Checked: PASS"', passed)) if not m]
    if yes and not covers(yes[1]):
        out.append(f"T's yes is for {yes[1][:9]}, and something else landed")
    if passed and not covers(passed[1]):
        out.append(f'the check is for {passed[1][:9]}, and something else landed')
    if passed and passed[2].strip().lower() == passed[3].strip().lower():
        out.append('it was checked by the chat that wrote it')
    return out


def everything_said(repo, number):
    """Comments, reviews and notes on single lines: GitHub keeps the three apart."""
    said = []
    for later, path in enumerate(('issues/{}/comments', 'pulls/{}/reviews', 'pulls/{}/comments')):
        page = 1
        while True:
            got = api(f'repos/{repo}/{path.format(number)}?per_page=100&page={page}')
            # In the same second, a review or a line note counts as the later one.
            said += [{**c, 'created_at': c.get('created_at') or c.get('submitted_at') or '', 'id': (later, c['id'])} for c in got]
            if len(got) < 100:
                break
            page += 1
    return said


def covers_landing(merge, head):
    """Does merging that version into main, as main was, give exactly what landed?"""
    def covers(version):
        p = subprocess.run(['git', 'rev-parse', '--verify', '--quiet', version + '^{commit}'], capture_output=True, text=True)
        if p.returncode or not is_ancestor(p.stdout.strip(), head):
            return False
        merged = run('git', 'merge-tree', '--write-tree', f'{merge}^1', p.stdout.strip(), ok=(0, 1))
        return merged.returncode == 0 and merged.stdout.decode().strip() == git('rev-parse', f'{merge}^{{tree}}')
    return covers


def gate(live, sha):
    if not re.fullmatch('[0-9a-f]{40}', live):
        raise SystemExit(f'NOT PUBLISHED: could not read which version is live (got {live[:60]!r})')
    repo = run('gh', 'api', 'repos/{owner}/{repo}', '-q', '.full_name').stdout.decode().strip()
    owner = repo.split('/')[0]
    if not is_ancestor(sha, 'origin/main'):
        raise SystemExit(f'NOT PUBLISHED: {sha[:9]} is not on main')
    if not is_ancestor(live, sha):
        raise SystemExit(f'NOT PUBLISHED: {live[:9]} is live and {sha[:9]} is older or unrelated. '
                         'To go back, merge a pull request that undoes the change.')
    runs = sorted(api(f'repos/{repo}/commits/{sha}/check-runs?per_page=100')['check_runs'], key=lambda r: r['started_at'] or '')
    newest = {r['name']: r['conclusion'] for r in runs if r['app']['slug'] == 'github-actions'}
    bad = [f'{name} is {newest.get(name) or "not finished"} on {sha[:9]}' for name in CHECKS if newest.get(name) != 'success']

    for merge in git('log', '--first-parent', '--reverse', '--format=%H', f'{live}..{sha}').split():
        files = [f for f in git('diff', '--name-only', '--no-renames', '-z', f'{merge}^1', merge).split('\0') if f]
        pulls = [p for p in api(f'repos/{repo}/commits/{merge}/pulls') if p['merge_commit_sha'] == merge and p['merged_at']]
        name = f"#{pulls[0]['number']} {pulls[0]['title']}" if pulls else f"{merge[:9]} {git('log', '-1', '--format=%s', merge)}"
        print(name)
        # Merged by mistake and undone before it went out: visitors get nothing from it.
        same = run('git', '--literal-pathspecs', 'diff', '--quiet', live, sha, '--', *files, ok=(0, 1)).returncode == 0
        if same:
            print('  nothing from it is in this version')
            continue
        if not pulls:
            bad.append(f'{name}: no pull request of its own. Undo it with a pull request, then merge it the normal way')
            continue
        number, head = pulls[0]['number'], pulls[0]['head']['sha']
        if not is_ancestor(head, merge):   # a squash leaves the checked commits outside main
            git('fetch', '--quiet', 'origin', f'refs/pull/{number}/head')
        comments = everything_said(repo, number)
        why = problems(comments, owner, covers_landing(merge, head))
        print('  ' + ('; '.join(why) or 'T said yes and a fresh check passed'))
        bad += [f'{name}: {w}' for w in why]
    if bad:
        raise SystemExit('\nNOT PUBLISHED. The live site has not changed.\n- ' + '\n- '.join(bad))
    print('\nmay publish')


def title(page):
    m = re.search(r'<title[^>]*>(.*?)</title>', page, re.S | re.I)
    return ' '.join(html.unescape(m[1]).split()) if m else None


def live_check(live, sha, site='https://originrv.com/', most=40):
    pages = [f for f in git('diff', '--name-only', '--diff-filter=d', live, sha, '--', '*.html').split('\n')
             if f and not f.startswith('_') and f != '404.html']
    pages = ['index.html'] + [p for p in pages if p != 'index.html']
    bad = []
    for path in pages[:most]:
        want = title(git('show', f'{sha}:{path}'))
        url = site + ('' if path == 'index.html' else re.sub(r'(index)?\.html$', '', path)) + f'?check={sha[:9]}'
        got = ''
        for wait in (0, 10, 30):
            time.sleep(wait)
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'originrv-publish-check'})
                with urllib.request.urlopen(req, timeout=20) as r:
                    got = title(r.read().decode('utf-8', 'replace'))
            except OSError as e:
                got = str(e)
            if got == want:
                break
        else:
            bad.append(f'{url}: wanted "{want}", got "{got}"')
    print(f'{min(len(pages), most)} of {len(pages)} changed pages opened and read')
    if bad:
        raise SystemExit('LIVE, BUT SOMETHING IS WRONG. Tell T, and offer to undo it.\n- ' + '\n- '.join(bad))


def landing_selftest():
    """In a throwaway repository: does a check of one version cover what a later merge puts on main?"""
    def commit(**files):
        for name, body in files.items():
            pathlib.Path(name).write_bytes(body)
            git('add', name)
        git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x')
        return git('rev-parse', 'HEAD')

    def merge(into, branch, *how):
        git('checkout', '-q', into)
        git('-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '-q', '--no-edit', '--no-ff', *how, branch)
        return git('rev-parse', 'HEAD')
    page = [b'line %d\n' % i for i in range(60)]
    edit = lambda i, body=page: b''.join(body[:i] + [b'edited\n'] + body[i + 1:])
    before = os.getcwd()
    with tempfile.TemporaryDirectory() as tmp:
        os.chdir(tmp)
        try:
            git('init', '-q', '-b', 'main')
            commit(page=b''.join(page), pic=b'\0one')
            git('checkout', '-qb', 'pr')
            checked = commit(page=edit(40), pic=b'\0two')
            git('checkout', '-q', 'main')
            commit(page=edit(2))
            git('branch', 'updated', 'pr')
            git('branch', 'edited', 'pr')
            git('checkout', '-q', 'edited')
            commit(pic=b'\0six')
            head = merge('updated', 'main')
            git('checkout', '-qb', 'm1', 'main')
            assert covers_landing(merge('m1', 'pr'), checked)(checked[:9]), 'merged as checked, main moved'
            git('checkout', '-qb', 'm2', 'main')
            assert covers_landing(merge('m2', 'updated'), head)(checked), 'main merged in after the check'
            git('checkout', '-qb', 'm3', 'main')
            late = covers_landing(merge('m3', 'edited'), git('rev-parse', 'edited'))
            assert not late(checked), 'a picture swapped after the check'
            assert late(git('rev-parse', 'edited')), 'the swapped picture, checked'
            assert not late(git('rev-parse', 'main')), 'a version that is not in the pull request'
            git('checkout', '-qb', 'near', 'pr~1')
            near = commit(page=edit(5))
            git('checkout', '-qb', 'm4', 'main')   # main edited line 2, this one line 5
            assert covers_landing(merge('m4', 'near'), near)(near), 'two edits close together'
            cards = [b'card\n', b'text\n'] * 20
            git('checkout', '-qb', 'base', 'main')
            commit(page=b''.join(cards))
            git('checkout', '-qb', 'cards')
            third = commit(page=edit(15, cards))
            moved = commit(page=edit(25, cards))
            assert not covers_landing(merge('base', 'cards'), moved)(third), 'an edit moved to another card'
            assert not late('1234567'), 'a version that does not exist'
        finally:
            os.chdir(before)


def reviews_selftest():
    """A stop left as a review, or past the first page of comments, is still the newest word."""
    global api
    real, owner = api, {'login': 'o'}
    def fake(path):
        kind, page = path.split('?')[0].rsplit('/', 1)[-1], int(path.rsplit('=', 1)[1])
        if kind == 'reviews':
            return [{'id': 1, 'user': owner, 'body': 'stop', 'submitted_at': '2'}]
        if 'pulls/' in path:
            return []
        return [{'id': page * 1000 + i, 'user': owner, 'body': 'x', 'created_at': '1'} for i in range(100 if page == 1 else 3)]
    api = fake
    try:
        said = everything_said('o/r', 5)
    finally:
        api = real
    assert len(said) == 104 and max(said, key=lambda c: (c['created_at'], c['id']))['body'] == 'stop'


def selftest():
    for name in [n for n in os.environ if n.startswith('GIT_')]:
        del os.environ[name]   # a hook sets these, and they would point the tests at the real repository

    def c(body, who='o', at=[0]):
        at[0] += 1
        return {'body': body, 'user': {'login': who}, 'created_at': 'same second', 'id': at[0]}
    A, B = 'a' * 40, 'b' * 40
    yes = f'T yes: "Push 61, it\'s good", chat "Main", version {A}'
    ok = f'Checked: PASS, version {A[:9]}, by "Fresh", built by "Main"'
    cases = [   # comments, may publish
        ([c(yes), c(ok)], True),
        ([c(ok + '\n\nDetails.'), c(yes + '\n\nA note.')], True),
        ([c('An earlier remark'), c(yes), c(ok), c(ok)], True),
        ([c(yes), c(ok), c('Checked: FAIL'), c(yes), c(ok)], True),
        ([c(yes), c(ok), c('T no', 'stranger')], True),
        ([c(yes, 'stranger'), c(ok, 'stranger')], False),
        ([], False),
        ([c(yes)], False),
        ([c(ok)], False),
        ([c(yes), c('T no'), c(ok)], False),
        ([c(yes), c(ok.replace('"Fresh"', '"main"'))], False),
        ([c(yes.replace(A, B)), c(ok)], False),
        ([c(yes), c(ok.replace(A[:9], B[:9]))], False),
        *[([c(yes), c(ok), c(stop)], False) for stop in (
            'T no: "wait"', 'Checked: FAIL, broken link', 'Re-checked: FAIL', '[duet]\nChecked: FAIL', "T: don't publish",
            'Hold on', '', '> ' + ok, ok.replace('PASS', 'FAIL'))],
        *[([c(yes), c(bad)], False) for bad in (ok + ' WITHDRAWN', '[void] ' + ok, ok.lower())],
        *[([c(ok), c(bad)], False) for bad in (yes + '0' * 9, yes + '. Withdrawn', '[void] ' + yes, 'T yes, push it',
                                               f'T yes: "Push 61?" T said "no", chat "Main", version {A}')],
    ]
    landing_selftest()
    reviews_selftest()
    wrong = [i for i, (cs, want) in enumerate(cases) if (not problems(cs, 'o', A.startswith)) != want]
    if wrong:
        raise SystemExit(f'publish-gate selftest: wrong answer on cases {wrong}')
    print(f'publish-gate selftest: {len(cases)} cases right')


if __name__ == '__main__':
    sys.stdout.reconfigure(line_buffering=True)   # keeps the reasons above the verdict in the log
    args = sys.argv[1:]
    if args == ['--selftest']:
        selftest()
    elif len(args) == 3 and args[0] in ('gate', 'live'):
        {'gate': gate, 'live': live_check}[args[0]](*args[1:])
    else:
        raise SystemExit(__doc__)
