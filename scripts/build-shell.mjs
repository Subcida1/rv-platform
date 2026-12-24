#!/usr/bin/env node
/* ============================================================
   build-shell.mjs: render the nav and footer INTO the HTML.

   Why this exists. The nav and footer were built by site.js at
   runtime, so a visitor with JavaScript off got a page with no
   navigation at all, and so did any crawler that does not execute
   scripts. Amazon and Google ship their chrome in the HTML: the
   server sends the navigation, and JavaScript enhances it. A static
   site's equivalent is to render it at build time, which is this.

   The markup is NOT duplicated here. It runs the real
   assets/js/site.js in a small fake DOM and takes whatever its own
   shell injector writes, so the build-time HTML and the runtime
   HTML cannot drift: there is one implementation in one file.

   BASE is '/' rather than an origin, so the rendered links are
   root-relative (/guides/index.html). They then work on the real
   domain, on 127.0.0.1, and at any future host, which absolute
   URLs would not.

   Run:  node scripts/build-shell.mjs          write the shell into every page
         node scripts/build-shell.mjs --check  report, write nothing
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

/* ---------- the smallest DOM site.js needs, and no more ---------- */
function fakeEl(name) {
  return {
    _name: name,
    _html: '',
    children: [],
    style: {},
    className: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) {
      this._html = v;
      this.children = v ? [{ nodeType: 1 }] : [];
    },
    addEventListener() {},
    setAttribute() {},
    getAttribute() { return null; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild() {},
  };
}
const slots = { '#site-nav': fakeEl('nav'), '#site-footer': fakeEl('footer') };

const documentStub = {
  querySelector: (s) => slots[s] || null,
  querySelectorAll: () => [],
  createElement: () => fakeEl('div'),
  addEventListener: () => {},
  documentElement: fakeEl('html'),
  head: fakeEl('head'),
  body: fakeEl('body'),
  readyState: 'complete',
  styleSheets: [],
};
const windowStub = {
  document: documentStub,
  location: { pathname: '/', href: 'https://originrv.com/' },
  addEventListener: () => {},
  navigator: { userAgent: 'build-shell' },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  setTimeout,
  clearTimeout,
  console,
};

/* The base site.js computes for itself comes from the script src of its own tag,
   so the stub has to answer that query with a src that yields a root base. */
const sandbox = {
  window: windowStub,
  document: {
    ...documentStub,
    querySelectorAll: (sel) =>
      sel === 'script[src]' ? [{ src: 'https://originrv.com/assets/js/site.js' }] : [],
    querySelector: (sel) => slots[sel] || null,
  },
  location: windowStub.location,
  navigator: windowStub.navigator,
  console,
  setTimeout,
  clearTimeout,
  IntersectionObserver: undefined,
};
sandbox.window.document = sandbox.document;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);
// config.js first: site.js reads window.RV_CONFIG for every route and the brand.
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/config.js'), 'utf8'), ctx,
  { filename: 'config.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/site.js'), 'utf8'), ctx,
  { filename: 'site.js' });

/* The shell's own links are root-relative here even if site.js computed an
   origin, so a build render is host-independent. Rewriting is done on the
   output, not by editing site.js, because site.js has to keep working at
   runtime for a page that arrives without a shell. */
function toRootRelative(html) {
  return html
    .replace(/href="https:\/\/originrv\.com\//g, 'href="/')
    .replace(/href="http:\/\/[^/"]+\//g, 'href="/')
    .replace(/src="https:\/\/originrv\.com\//g, 'src="/');
}
const nav = toRootRelative(slots['#site-nav'].innerHTML);
const footer = toRootRelative(slots['#site-footer'].innerHTML);

// A PAGE'S PUBLISHED ADDRESS, and the prefix that makes its own fragments work. Same rule as
// scripts/site_constants.py:pretty_url, in JS because this runs in node. Hoisted out of
// breadcrumbFor() because the footer's back-to-top link needs it too now.
const pretty = (p) => String(p).replace(/\/index\.html$/, '/').replace(/\.html$/, '');

// THE BACK-TO-TOP LINK HAS TO NAME ITS OWN PAGE. site.js authors it once as href="#top", and a
// bare fragment resolves against <base href="/">, which is the site root -- so without this the
// control leaves the page instead of scrolling to the top. The anchor it points at is emitted by
// site.js at the head of the nav, so every page has it. With JavaScript on, RV.toTop() still
// intercepts the click and smooth-scrolls; this is what makes the control work without it.
// The root index.html is served at "/", so its prefix is empty -- "/index#top" would be a
// different address from the one the reader is on, and the browser would reload rather than
// scroll. Same rule as site_constants.served_prefix().
const footerFor = (rel) => footer.replace('href="#top"',
  'href="/' + (rel === 'index.html' ? '' : pretty(rel)) + '#top"');

if (!nav || !footer) {
  console.error('FAIL: site.js produced an empty shell');
  console.error('  nav bytes: ' + nav.length + ', footer bytes: ' + footer.length);
  process.exit(1);
}

function fill(page, startTag, endTag, html) {
  const start = page.indexOf(startTag);
  const end = page.indexOf(endTag);
  if (start < 0 || end < 0 || end < start) return null;
  return page.slice(0, start + startTag.length) + html + page.slice(end);
}

// ---- BREADCRUMBS, generated rather than hand-added to 52 pages ----
// LOCATION breadcrumbs, which is what search engines and readers both expect: the trail says where
// this page sits in the site, not where the reader came from. The system names are the ones the
// manuals directory already uses, so a reader meets the same words in both places.
//
// THEY GO INSIDE THE nav:start/nav:end REGION ON PURPOSE. verify-content.py strips that region
// before digesting a page, precisely so a shell change does not alarm every page at once. A
// breadcrumb is navigation, so it belongs there, and that is why this whole change costs no
// re-reviews.
const systemsPath = path.join(ROOT, '_data', 'guide-systems.json');
let systems = null;
try { systems = JSON.parse(fs.readFileSync(systemsPath, 'utf8')); } catch (e) { systems = null; }

function esc(t) {
  return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function headingOf(html) {
  const m = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  if (!m) return null;
  return m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function breadcrumbFor(rel, html) {
  const crumbs = [{ name: 'Home', href: '/' }];
  if (rel === 'index.html' || rel === '404.html') return '';
  const slug = rel.replace(/^guides\//, '').replace(/\.html$/, '');
  const isGuide = rel.startsWith('guides/') && rel !== 'guides/index.html';

  /* A SECTION INDEX NAMES ITS OWN SECTION, NOT ITS H1 (2026-11-02). /tools/ was
     "Home / Free RV tools" and /directory/ was "Home / RV Repair Directory", while
     every page under them said "Tools" and "Directory" -- so the same section had two
     names in the trail, and the name on the hub was a marketing line the child pages
     never use. The H1 is written for a reader who has already arrived; the crumb is a
     map label, and the map has one name per section. */
  // A hub's trail is [Home, <Section>] and stops there. The H1 branch below used to add the hub's
  // own heading as a third crumb ("Home / Tools / Free RV tools"), two crumbs for one page, which
  // also left the section crumb as a middle item with no URL (2026-12-18).
  const SECTION_INDEX = {
    'guides/index.html': 'Guides', 'tools/index.html': 'Tools', 'parts/index.html': 'Parts',
    'manuals/index.html': 'Manuals', 'directory/index.html': 'Directory', 'checklists/index.html': 'Checklists'
  };

  /* A TOOL PAGE'S CRUMB IS THE TOOL'S OWN SHORT NAME, NOT ITS H1 (2026-11-21). All fifteen tool
     pages pushed their full <h1> into the trail: "RV towing calculator: towing capacity, payload
     and tongue weight" is 64 characters of crumb on a page whose crumb is meant to be a map label,
     and the same fault ran on guides and manuals. Tools are fixed here because that is the scoped
     change; the names are the ones the site already uses for these tools in nav.main and on the
     tools hub, so a reader who arrived through the menu sees the same word twice, not two names for
     one page. This is the same reasoning the state-page branch below already carries. */
  const TOOL_CRUMB = {
    'tools/fuel-cost.html': 'Fuel cost',
    'tools/watts-to-amps.html': 'Watts to amps',
    'tools/shore-power-load.html': 'Shore power load',
    'tools/solar-sizing.html': 'Solar sizing',
    'tools/rv-loan.html': 'RV loan',
    'tools/weight-calculator.html': 'Weight and towing',
    'tools/battery-runtime.html': 'Battery runtime',
    'tools/rv-toilet-valve.html': 'Toilet water valve',
    'tools/rv-recall-lookup.html': 'Recall lookup',
    'tools/rv-anode-rod.html': 'Anode rod',
    'tools/rv-converter-finder.html': 'Converter finder',
    'tools/rv-appliance-board-finder.html': 'Appliance control board',
    'tools/rv-water-filter.html': 'Water filter',
    'tools/rv-water-pump-finder.html': 'Water pump finder',
    'tools/tire-date-code.html': 'Tire date code',
    'tools/tire-pressure-by-load.html': 'Tire pressure by load',
    'tools/snow-load.html': 'Roof snow load',
    'tools/state-trailer-brake-laws.html': 'State brake laws'
  };

  if (isGuide) crumbs.push({ name: 'Guides', href: '/guides/' });
  else if (rel.startsWith('manuals/') && rel !== 'manuals/index.html') crumbs.push({ name: 'Manuals', href: '/manuals/' });
  else if (rel.startsWith('directory/') && rel !== 'directory/index.html') crumbs.push({ name: 'Directory', href: '/directory/' });
  else if (rel.startsWith('tools/') && rel !== 'tools/index.html') crumbs.push({ name: 'Tools', href: '/tools/' });
  else if (rel.startsWith('parts/') && rel !== 'parts/index.html') crumbs.push({ name: 'Parts', href: '/parts/' });
  else if (rel.startsWith('checklists/') && rel !== 'checklists/index.html') crumbs.push({ name: 'Checklists', href: '/checklists/' });
  else if (SECTION_INDEX[rel]) crumbs.push({ name: SECTION_INDEX[rel], href: null });

  const sys = systems && isGuide ? systems.guides[slug] : null;
  if (sys && systems.systems[sys]) {
    // No system hub page exists yet, so the middle crumb is plain text rather than a link to
    // nowhere. A breadcrumb that links to a 404 is worse than one that does not link.
    crumbs.push({ name: systems.systems[sys], href: null });
  }

  const head = headingOf(html);
  // A STATE PAGE'S CRUMB IS ITS STATE, NOT ITS TITLE (2026-10-29). The condition below
  // listed directory/index.html but not directory/<state>, so a state page got
  // [Home, Directory] and stopped -- Texas appeared nowhere in the trail, and the
  // BreadcrumbList JSON-LD described all fifty state pages as the directory index. The
  // H1 is "RV REPAIR DIRECTORY" on every one of them, so it is both too long for a crumb
  // and identical across the set. The state name is the crumb that distinguishes them,
  // derived from the filename, which is where the state already lives.
  const isStatePage = rel.startsWith('directory/') && rel !== 'directory/index.html';
  // A TOWN PAGE IS ONE LEVEL DEEPER: directory/<state>/<town>.html. Its trail is
  // Home / Directory / <State> / <Town>, and the state crumb LINKS to the state page, because
  // that is the page a reader who landed on a small town actually wants next (2026-10-31).
  // Without this branch a town page got the STATE page's trail back, which is what made the
  // town builder and this file undo each other on every run.
  const townMatch = rel.match(/^directory\/([^/]+)\/([^/]+)\.html$/);
  const townName = townMatch
    ? (headingOf(fs.readFileSync(path.join(ROOT, rel), 'utf8')) || '').replace(/^RV repair in /, '')
    : null;
  if (townMatch) {
    const stateFile = townMatch[1];
    let stateName = null;
    try {
      const lj = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'listings', stateFile + '.json'), 'utf8'));
      if (lj && typeof lj.name === 'string') stateName = lj.name;
    } catch (e) { stateName = null; }
    if (!stateName) stateName = stateFile.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs.push({ name: stateName, href: '/directory/' + stateFile });
    if (townName) crumbs.push({ name: townName, href: null });
  } else if (isStatePage) {
    const stateFile = rel.replace(/^directory\//, '').replace(/\.html$/, '');
    // The filename cannot be title-cased into a state name -- newyork.html would read
    // "Newyork" and westvirginia.html "Westvirginia". The listing data already holds the
    // authoritative spelling, the same one the page title and its regions use.
    let stateName = null;
    try {
      const lj = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'listings', stateFile + '.json'), 'utf8'));
      if (lj && typeof lj.name === 'string') stateName = lj.name;
    } catch (e) { stateName = null; }
    if (!stateName) stateName = stateFile.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs.push({ name: stateName, href: null });
  } else if (head && !SECTION_INDEX[rel] && (isGuide || rel.startsWith('guides/') || rel.startsWith('manuals/') ||
               rel.startsWith('tools/') || rel.startsWith('parts/') || rel.startsWith('checklists/') || rel === 'directory/index.html')) {
    crumbs.push({ name: TOOL_CRUMB[rel] || head, href: null });
  }
  // The three top-level pages get their crumb by name, not by H1: about's H1 is a sentence
  // ("Built from inside an RV"), not a page name. Added 2026-10-14 (about/contact/privacy carried
  // no visible crumb and no BreadcrumbList JSON-LD while all five hubs carried both).
  const SIMPLE = { 'about.html': 'About', 'contact.html': 'Contact', 'privacy.html': 'Privacy', 'my-rv.html': 'My RV' };
  if (SIMPLE[rel]) crumbs.push({ name: SIMPLE[rel], href: null });
  if (crumbs.length < 2) return '';

  // THE MARKUP MATCHES THE STYLESHEET THAT WAS ALREADY THERE. `.crumbs` is already `display:flex`
  // with a gap, and it expects its children DIRECTLY inside the nav, with separators carrying
  // `.sep`. The first version of this added a `.wrap` div and used `<i>` for the slash, which broke
  // the flex (one child, so no gap) and rendered as `Home/Guides/...` with no spacing. Found by
  // screenshotting the page rather than trusting that it passed the gates.
  const htmlTrail = crumbs.map((c) => c.href
    ? '<a href="' + esc(c.href) + '">' + esc(c.name) + '</a>'
    : '<span>' + esc(c.name) + '</span>').join('<span class="sep" aria-hidden="true">/</span>');

  const base = 'https://originrv.com/';
  // The page's own published URL, not its file name (2026-10-04). `rel` is the file on disk --
  // guides/battery-winter-storage.html -- and the breadcrumb JSON-LD was emitting it verbatim,
  // so 43 guide pages carried a .html URL in their structured data after the site went
  // extensionless. Same rule as scripts/site_constants.py:pretty_url, in JS because this runs
  // in node; the gate that would have caught it is clean-urls.py --check.
  // A crumb with no page of its own (the system heading, and the current page) carries no `item`.
  // The schema wants the item to be that crumb's own URL, and pointing two crumbs at the same page
  // describes a trail that is not there.
  // A MIDDLE CRUMB WITH NO PAGE IS LEFT OUT OF THE JSON-LD (2026-12-18). Google requires an `item`
  // URL on every ListItem except the last, so the guide system crumb ("Power and electrical", plain
  // text because no system hub exists) made the BreadcrumbList invalid on every guide that has one,
  // and an invalid list loses the breadcrumb display in results. The visible trail keeps the crumb:
  // it still tells a reader where the page sits. The structured trail lists only crumbs that are
  // pages, which is a true trail. Positions are renumbered so they stay 1..n with no gap.
  const ldSource = crumbs.filter((c, i) => c.href || i === crumbs.length - 1);
  const ldCrumbs = ldSource.map((c, i) => {
    const entry = { '@type': 'ListItem', position: i + 1, name: c.name };
    if (c.href) entry.item = base + pretty(c.href).replace(/^\//, '');
    else entry.item = base + pretty(rel);
    return entry;
  });
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: ldCrumbs };

  // The markers let verify-content strip the trail before digesting a page. Navigation is not a
  // claim, and without them the breadcrumb's own text -- which includes the page heading -- reads
  // as claim drift on every page at once.
  // THE WRAP PROVIDES THE GUTTER AND THE FLEX LIVES ON IT. The first attempt had the children
  // directly in the nav, which matched the old stylesheet and lost the page gutter: the trail ran
  // flush to the screen edge. The second had the wrap with no flex rule of its own, so the gap did
  // not apply and the separators closed up. Both, correctly: the wrap carries the gutter, and
  // `.crumbs .wrap` carries the flex.
  return '<!-- crumbs:start --><nav class="crumbs" aria-label="Breadcrumb"><div class="wrap">' + htmlTrail + '</div></nav>'
    + '<script type="application/ld+json">' + JSON.stringify(ld) + '</script><!-- crumbs:end -->';
}

// THE CHECKOUT BOUNDARY. Letta keeps agent worktrees under .letta/worktrees/, each a full copy of
// this repository, so a recursive read of ROOT finds their pages too and stamps a nested checkout
// as if it were the site. Found 2026-10-04: the local gate was red for hours with manuals pages,
// static shell and asset stamps while CI stayed green, because CI has no .letta directory.
const SKIP_PARTS = ['.git', '.letta', '.claude', 'node_modules', '_data'];
const pages = fs.readdirSync(ROOT, { recursive: true })
  .filter((f) => String(f).endsWith('.html'))
  .map((f) => String(f))
  .filter((f) => !SKIP_PARTS.some((s) => f.split(path.sep).includes(s)))
  .sort();

let written = 0, already = 0;
/* ASSET STAMPS ARE NOT DRIFT (2026-11-02). stamp_assets.py appends ?v=<hash> to
   every asset reference in a page, and the shell now carries one (the logo image),
   so the page text and the freshly rendered shell differ by eleven characters on
   every page. Without this the check would demand a rebuild after every stamp, or
   a stamp after every build, forever. The comparison drops the hash from both
   sides: the structure is what this check exists for, and the hash belongs to the
   other script. */
const unstamp = (s) => s.replace(/\?v=[0-9a-f]{6,}/g, '');
const problems = [];
for (const rel of pages) {
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  let after = fill(before, '<!-- nav:start -->', '<!-- nav:end -->', nav + breadcrumbFor(rel, before));
  if (after === null) { problems.push(rel + ': no nav:start/nav:end markers'); continue; }
  after = fill(after, '<!-- footer:start -->', '<!-- footer:end -->', footerFor(rel));
  if (after === null) { problems.push(rel + ': no footer:start/footer:end markers'); continue; }
  if (unstamp(after) === unstamp(before)) { already++; continue; }
  if (!CHECK) fs.writeFileSync(file, after, 'utf8');
  written++;
}

if (problems.length) {
  for (const p of problems.slice(0, 10)) console.error('  ' + p);
  console.error('FAIL: ' + problems.length + ' page(s) missing shell markers');
  process.exit(1);
}
if (CHECK) {
  if (written) {
    console.error('manuals pages: shell out of date on ' + written + ' page(s)');
    console.error('  run: node scripts/build-shell.mjs');
    process.exit(1);
  }
  console.log('shell: ' + already + ' pages match the generator');
} else {
  console.log('  shell: ' + written + ' page(s) written, ' + already + ' already current');
  console.log('  nav ' + nav.length + ' bytes, footer ' + footer.length + ' bytes');
}
