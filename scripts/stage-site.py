#!/usr/bin/env python3
"""Copy the files the site publishes into a folder, from an include list.

  stage-site.py --check       every tracked file is either published or named as left out
  stage-site.py FOLDER        do that check, then copy the published files into FOLDER

A file that is neither published nor left out fails the run, so nothing goes public by accident.
"""
import pathlib, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Published. Root files by name; folders by the file types they may hold.
ROOT_FILES = {'404.html', 'about.html', 'contact.html', 'index.html', 'my-rv.html', 'privacy.html', 'terms.html',
              'favicon.ico', 'robots.txt', 'sitemap.xml', 'site.webmanifest',
              '9da3b864f99bd5ff574e8a0ed53a0e4f.txt'}   # IndexNow ownership key
PAGE_FOLDERS = {'checklists', 'claim', 'directory', 'guides', 'manuals', 'parts', 'tools'}
ASSET_TYPES = {'.css', '.js', '.jpg', '.png', '.svg', '.webp'}

# Left out on purpose.
SKIP_FOLDERS = {'.github', '_data', '_edge', '_log', '_review', '_specs', '_todo', 'scripts', 'workers'}   # top level only
SKIP_FILES = {'.gitignore', '.htmlvalidate.json', '.vale.ini', 'CNAME', '_TOOLS.md', 'linkinator.config.json'}


def published(path):
    """True to publish, False to leave out, None if nobody has said."""
    top, _, rest = path.partition('/')
    name = path.rsplit('/', 1)[-1]
    suffix = pathlib.PurePosixPath(name).suffix
    if not rest:
        return True if path in ROOT_FILES else False if path in SKIP_FILES else None
    if top in SKIP_FOLDERS or suffix == '.py':
        return False
    # Below the top, a hidden, underscored or workshop name is never published by accident.
    if path != 'assets/data/rv-compare.json' and any(part.startswith(('.', '_')) or part in ('data', 'scripts', 'workers') for part in path.split('/')):
        return None
    if top in PAGE_FOLDERS:
        return True if suffix == '.html' else None
    if top == 'assets':
        if suffix == '.json':   # only the map outlines and the RV spec figures are meant to publish
            return True if path.startswith('assets/geo/') or path == 'assets/data/rv-compare.json' else None
        return True if suffix in ASSET_TYPES or name == 'CREDITS.md' else None
    return None


def main(arg):
    tracked = subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, check=True,
                             capture_output=True, text=True).stdout.split('\0')
    files = {f: published(f) for f in tracked if f}
    unexpected = sorted(f for f, p in files.items() if p is None)
    missing = sorted((ROOT_FILES - files.keys()) | {f for f, p in files.items() if p and not (ROOT / f).is_file()})
    for f in unexpected:
        print('UNEXPECTED, say in scripts/stage-site.py whether it is public:', f)
    for f in missing:
        print('MISSING, the site needs it:', f)
    if unexpected or missing:
        return 1
    publish = sorted(f for f, p in files.items() if p)
    if arg != '--check':
        out = pathlib.Path(arg).resolve()
        if out.exists() and any(out.iterdir()):
            print('Not empty, not touching it:', out)
            return 1
        for f in publish:
            (out / f).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / f, out / f)
        for f in ('_headers', '_redirects'):
            shutil.copyfile(ROOT / '_edge/site' / f, out / f)
    print(f'{len(publish)} published files, {len(files) - len(publish)} left out')
    return 0


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
