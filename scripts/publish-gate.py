#!/usr/bin/env python3
"""Decide whether main may publish. Used by .github/workflows/pages.yml, in place of a tap on GitHub.

  publish-gate.py gate LIVE SHA    exit 0 only if everything between the two may go live
  publish-gate.py live LIVE SHA    after publishing: do the pages that changed open?
  publish-gate.py --selftest

LIVE is the version visitors have now, SHA the one waiting. Every pull request merged between them
needs two comments, each starting on the comment's first line and posted from the owner's account:

  T yes: "exact words", chat "name", version <commit>
  Checked: PASS, version <commit>, by "chat that checked", built by "chat that wrote it"

The newest of each kind counts. A comment that starts "T no", "T said", "T wait" or the like, or
"Checked" without a well-formed PASS, stops it again; posting the right comment after it clears that.
Merging <commit> into main must give exactly what landed: a later edit needs both comments again, while
merging an untouched main into the pull request does not. After adding a missing comment, re-run the job.

This stops honest mistakes. It is not a lock: every agent posts from the same GitHub account, so one
that lies could write both lines.
"""
import html, json, os, pathlib, re, subprocess, sys, tempfile, time, urllib.request

YES = re.compile(r'T (yes): ".+", chat "[^"]+", version ([0-9a-f]{7,40})\b')
NO = re.compile(r'T\b[\s:,]*(?:no|said|says|stop|wait|hold)\b', re.I)
LEAD = re.compile(r'^(?:\[[\w-]+\]|[\s#_`-])+')   # [name], as posts on the board start, or a heading or list mark
CHECKED = re.compile(r'Checked: (PASS|FAIL), version ([0-9a-f]{7,40}), by "([^"]+)", built by "([^"]+)"')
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


def read(comments, owner):
    """The newest word from T and the newest check: (yes, version), (verdict, version, by, built by)."""
    said = checked = None
    for c in sorted(comments, key=lambda c: c['created_at']):
        if (c.get('user') or {}).get('login') != owner:
            continue
        first = (c['body'] or '').strip().split('\n')[0].replace('*', '')
        first = LEAD.sub('', first).strip()
        if m := YES.match(first):
            said = m.groups()
        elif NO.match(first):
            said = ('no', '')
        elif m := CHECKED.match(first):
            checked = m.groups()
        elif re.match(r'checked\b', first, re.I):
            checked = ('FAIL', '', '', '')
            print(f"  not in the agreed form, so counted as a FAIL: {first[:120]}")
        elif first.lower().startswith('t yes'):
            print(f"  ignored, not in the agreed form: {first[:120]}")
    return said, checked


def problems(said, checked, covers):
    """Why this pull request may not publish. covers(version) says if that version is what landed."""
    out = []
    if not said:
        out.append('no "T yes:" comment')
    elif said[0] == 'no':
        out.append('T said no')
    elif not covers(said[1]):
        out.append(f"T's yes is for {said[1][:9]}, and something else landed")
    if not checked:
        out.append('no "Checked: PASS" comment')
    elif checked[0] == 'FAIL':
        out.append('the newest check is a FAIL')
    elif checked[2].strip().lower() == checked[3].strip().lower():
        out.append('it was checked by the chat that wrote it')
    elif not covers(checked[1]):
        out.append(f"the check is for {checked[1][:9]}, and something else landed")
    return out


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
        comments, page = [], 1
        while True:
            got = api(f'repos/{repo}/issues/{number}/comments?per_page=100&page={page}')
            comments += got
            if len(got) < 100:
                break
            page += 1
        said, checked = read(comments, owner)
        why = problems(said, checked, covers_landing(merge, head))
        print('  ' + ('; '.join(why) if why else f'T yes, and checked by "{checked[2]}"'))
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


def selftest():
    for name in [n for n in os.environ if n.startswith('GIT_')]:
        del os.environ[name]   # a hook sets these, and they would point the tests at the real repository

    def c(body, who='o', at=[0]):
        at[0] += 1
        return {'body': body, 'user': {'login': who}, 'created_at': f'{at[0]:04}'}
    A, B = 'a' * 40, 'b' * 40
    yes = f'T yes: "Push 61, it\'s "good"", chat "Main", version {A}'
    ok = f'Checked: PASS, version {A[:9]}, by "Fresh", built by "Main"\n\nDetails.'
    cases = [   # comments, may publish
        ([c(yes), c(ok)], True),
        ([c(yes)], False),
        ([c(ok)], False),
        ([], False),
        ([c(yes, 'stranger'), c(ok, 'stranger')], False),
        ([c(yes), c(ok), c('T no: "wait"')], False),
        ([c('T no: "wait"'), c(yes), c(ok)], True),
        ([c(yes), c(ok), c(ok.replace('PASS', 'FAIL'))], False),
        ([c(yes), c(ok.replace('PASS', 'FAIL')), c(ok)], True),
        ([c(yes), c(ok.replace('"Fresh"', '"main"'))], False),
        ([c(yes.replace(A, B)), c(ok)], False),
        ([c(yes), c(ok.replace(A[:9], B[:9]))], False),
        ([c('[ares] ' + yes), c('**[duet]** ' + ok)], True),
        ([c(yes), c(ok), c('[ares] T no, wait')], False),
        ([c(yes), c(ok), c('**T NO:** wait')], False),
        ([c(yes), c(ok), c('T said no')], False),
        ([c(yes), c(ok), c('Checked: FAIL. Broken link')], False),
        *[([c(yes), c(ok), c(stop)], False) for stop in (
            '## Checked: FAIL', '- Checked: FAIL', 'Checked FAIL', '`Checked: FAIL`', 'T: no', 'T said "no"',
            'T says stop', '[ares] - T wait', '\n\n### [duet] T hold')],
        ([c(yes), c(ok), c('Checked FAIL'), c('T: no'), c(yes), c(ok)], True),
        ([c(yes), c(ok), c('T noticed a typo on another page')], True),
        ([c('> ' + yes), c('Quoting: ' + ok)], False),
        ([c('T yes, push it'), c(ok)], False),
    ]
    landing_selftest()
    wrong = [i for i, (cs, want) in enumerate(cases) if (not problems(*read(cs, 'o'), lambda v: A.startswith(v))) != want]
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
