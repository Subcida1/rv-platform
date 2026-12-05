#!/usr/bin/env node
/* The site-side check for the food storage packer's published bundle.

   The tool is a React bundle built in a SEPARATE PRIVATE repo (Sim-Mp4/RV-Food-Storage-Interactive-Chart)
   and vendored into assets/food-storage/, so there is no assets/js food storage engine and no markup to
   drive: the packing logic lives inside a minified bundle this repo cannot call into, and the source
   deliberately is not here. The checks below are exactly what THIS repo can and must prove about what it
   publishes: the bundle is present, the page points at files that exist, the content hash matches the
   bytes, the bundle is minified with no source leak, and nothing about the app leaks a key or a font fetch.

   The engine's own behaviour is proved in its repo. Here we prove the artifact and the wiring.

   Run: node scripts/test-food-storage.js
*/
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'tools/food-storage.html');
const page = fs.readFileSync(PAGE, 'utf8');

let failed = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  ok   ' + name); return; }
  failed++;
  console.log('  FAIL ' + name + (detail ? '  <- ' + detail : ''));
}

/* 1. THE PAGE LOADS A BUNDLE, and it is the vendored one, not a stray script. */
const jsRef = /src="(\/assets\/food-storage\/hosted-[A-Za-z0-9_-]+\.js)(\?v=[0-9a-f]+)?"/.exec(page);
const cssRef = /href="(\/assets\/food-storage\/hosted-[A-Za-z0-9_-]+\.css)(\?v=[0-9a-f]+)?"/.exec(page);
check('the page loads the hosted JS bundle', !!jsRef, (page.match(/assets\/food-storage\/[^"]*/) || [])[0]);
check('the page loads the hosted CSS bundle', !!cssRef);

/* 2. THE MOUNT NODE IS PRESENT, exactly once. The bundle mounts into #food-storage-app; without it the
   page ships a bundle that renders into nothing. */
const mountCount = (page.match(/id="food-storage-app"/g) || []).length;
check('the page has exactly one mount node', mountCount === 1, 'found ' + mountCount);

/* 3. THE BUNDLE EXISTS ON DISK, and its reference hash matches its bytes. A page pointing at a file
   that is not there, or at a stale hash, is a 404 or a blank page behind a ten-minute cache. */
for (const [label, m] of [['JS', jsRef], ['CSS', cssRef]]) {
  if (!m) continue;
  const rel = m[1].replace(/^\//, '');
  const fp = path.join(ROOT, rel);
  const exists = fs.existsSync(fp);
  check('the ' + label + ' bundle exists at ' + rel, exists);
  if (!exists) continue;
  const bytes = fs.readFileSync(fp);
  if (m[2]) {
    const want = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 8);
    const have = m[2].slice(3);
    check('the ' + label + ' content-hash is current', want === have, 'page=' + have + ' file=' + want);
  }
  check('the ' + label + ' bundle is not empty', bytes.length > 1000);
}

/* 4. THE COPY-RESISTANCE GUARANTEE. The bundle is published minified and without sourcemaps; a
   readable original or a .map in the tree would hand the logic to anyone who opens devtools. */
const dir = path.join(ROOT, 'assets/food-storage');
if (fs.existsSync(dir)) {
  const files = fs.readdirSync(dir, { recursive: true }).map(String);
  check('no sourcemap shipped with the bundle', !files.some(f => f.endsWith('.map')));
  check('no readable source shipped with the bundle', !files.some(f => /\.(ts|tsx|jsx)$/.test(f)));
}
if (jsRef) {
  const jsPath = path.join(ROOT, jsRef[1].replace(/^\//, ''));
  if (fs.existsSync(jsPath)) {
    const src = fs.readFileSync(jsPath, 'utf8');
    check('the bundle carries no sourceMappingURL', !/sourceMappingURL=/.test(src));
    /* A minified bundle is a handful of very long lines. Many short lines means it shipped
       un-minified, which is the failure this check exists to catch. */
    const lines = src.split('\n');
    const longLines = lines.filter(l => l.length > 2000).length;
    check('the bundle is minified (long lines, not a source listing)',
          longLines >= 1 && lines.length < 200, lines.length + ' line(s), ' + longLines + ' long');
    /* The site dash rule applies to anything published, and the bundle is published. verify.py
       only knows em dash, en dash and middot; a bundle can also carry U+2212 MINUS SIGN (a typographic
       minus in a temperature string) which verify.py does NOT catch. Check all four here. */
    const dashHits = ['\u2014', '\u2013', '\u00b7', '\u2212'].filter(ch => src.includes(ch))
      .map(ch => 'U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
    check('the bundle carries no em/en dash, middot or minus (site dash rule)',
          dashHits.length === 0, dashHits.join(' '));
    /* WHAT MUST NOT CROSS THE BOUNDARY. The AI Studio scaffold can bake a Gemini key into a build,
       and the standalone app loaded Google Fonts. Neither belongs on a published page. */
    check('the bundle carries no Google API key', !/AIza/.test(src));
    check('the bundle carries no GEMINI reference', !/GEMINI/.test(src));
    check('the bundle fetches no Google Fonts', !/fonts\.googleapis|fonts\.gstatic/.test(src));
  }
}

console.log(failed ? '\n' + failed + ' failure(s)' : '\nfood storage: all checks passed');
process.exit(failed ? 1 : 0);
