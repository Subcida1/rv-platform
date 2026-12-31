#!/usr/bin/env node
/* DO THE SAME-COMPONENT ROWS AGREE WITH EACH OTHER?

   WHY THIS EXISTS. T, 2026-10-14, looking at the tools hub: "the buttons for the
   tools aren't centered at the top. This should be caught by our visual balancing
   tool, lets figure out why it wasnt."

   It wasn't, and the reason is a one-way gate. check-style.py holds CENTER_OK, a
   list of selectors allowed to carry text-align:center. Its job is catching
   centring NOBODY APPROVED. It can never notice centring that was approved and
   never written -- and CENTER_OK already listed '.chips-tools .chip,.tool-strip
   .chip', so the intent to centre those pills was recorded. As a PERMISSION.
   Permissions do not fail.

   The homepage's pill row is <div class="chips chips-tools"> and .chips carries
   justify-content:center, so it centred. The tools hub's is a bare .tool-strip,
   which carried no alignment at all, so it sat left. Same row, same job, same
   labels -- the tools page's own comment says the pills "carry the same names as
   the homepage's". One centred, one not, and nothing compared them.

   WHAT THIS DOES. Finds every "pill row" on the pages it visits, reads what each
   one actually resolves to, and reports any row that disagrees with its
   declaration.

   A DECLARATION IS AN ASSERTION, NOT A PERMISSION. That is the whole point. Every
   row is classified centre, left, or any -- and the first two are checked. A row
   found on a visited page that is NOT declared is reported as undeclared, so a
   new row has to be classified rather than quietly inheriting whatever the browser
   does. A declaration that matches nothing is reported as stale, because a
   declaration whose row has been renamed or deleted is how this check would
   silently stop covering the thing it was written for.

   NEGATIVE-TESTED, which is the only reason to trust it. With the .tool-strip fix
   reverted it reports, and exits 1:
     WRONG  tools/index.html  div.tool-strip (x1)  justify=normal, declared center
     WRONG  tools/weight-calculator.html  div.tool-strip (x1)  justify=normal, declared center

   THREE HEURISTIC NOTES, all from the first runs:
     - a pill row is a flex container whose children are ALL pills, where a pill is
       short (<=64px) and FULLY ROUNDED (radius >= half its own height). A radius
       floor alone caught .guide-grid-compact, whose children are cards.
     - rows are AGGREGATED by (page, selector). parts/index.html carries 131
       identical .chips.part-types rows, and one line per element buries the
       finding in its own evidence.
     - CACHE IS DISABLED. The stylesheet URL carries a ?v= hash, so a CSS edit
       without a re-stamp leaves the URL unchanged and Chrome serves the PREVIOUS
       stylesheet. The negative test proved it: reverting the fix changed nothing
       until setCacheDisabled was added.

   The spawn and cleanup skeleton is copied from scripts/check-a11y.mjs, which
   copied it from scripts/check-diagram-fit.mjs: it spawns the flatpak Chrome we
   already trust and cleans up by PID. A `pgrep -x chrome` cleanup killed the
   renderer processes inside six live browser tabs on 2026-09-26, so nothing here
   matches by process name.

   Run:  node scripts/check-alignment.mjs
         node scripts/check-alignment.mjs --discover    # census, judges nothing
*/
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { removeProfile, warnIfRuntimeFull } from './lib/chrome-profile.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DISCOVER = process.argv.includes('--discover');
const WIDTH = Number((process.argv.find((a, i) => process.argv[i - 1] === '--width')) || 1280);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  s.on('error', rej);
});

// Pages that carry a pill row. Kept small on purpose: this is a component-
// consistency check, not a site crawl.
const PAGES = [
  'index.html',
  'tools/index.html',
  'tools/weight-calculator.html',
  'parts/index.html',
  'guides/index.html',
  'directory/index.html',
  'directory/oregon.html',
];

// THE DECLARATION. centre and left are ASSERTED; any is a deliberate "this one
// genuinely varies", recorded so it is not silently undeclared.
//
// Every entry came from a discovery run against the live site, not from reading
// the stylesheet. Two of them surprised the first version:
//   - .guide-grid-compact is NOT a card grid in the shape sense. Its children are
//     <a class="card guide-card"> at 48px tall with border-radius 999px, so they
//     ARE pills and the row is a pill row. Probed, not assumed.
//   - .loc-row and .listing-tags vary with the length of their content, which is
//     why they are declared 'any' rather than asserted.
const DECLARED = [
  // The homepage's four old rows (chips-tools, bare .chips, guide-grid-compact and the
  // closing cta-row) went with the 2026-10-29 restructure: 25 tool and manuals chips and
  // 60 compact cards were replaced by six system cards, a collapsed guide index and a
  // reformatted stats strip. The replacements are card grids, not pill rows, so they are
  // correctly NOT declared here: a pill is <=64px and fully rounded, and a card is
  // neither. A row that no longer exists must leave this list, or the check reports STALE
  // forever and stops meaning anything.
  // RETIRED 2026-11-21. This declared the tools hub's fifteen-tool pill picker, whose rows are
  // now gone from the site: the pills named the same fifteen tools as the card grid directly
  // below them and pushed the first card under the fold, so the hub no longer emits .tool-strip
  // (the weight calculator's badge row it also covered went in the same week). The discovery pass
  // finds no pill row matching this selector on any page, so by this file's own rule it leaves
  // the list rather than reporting STALE forever. .tool-strip survives only in
  // _data/source/tools-hub-cards.html, which is a build input, not a page.
  // CHANGED center -> left, 2026-11-13, with the parts index redesign. The card chips were centred
  // when they were four to eight type pills filling the card width. The redesign put ONE scope tag
  // there on most cards ("Motorhome only", on 20 of 210) and left the other 190 rows with a single
  // short chip, so centring stranded that lone chip mid-card under a left-aligned name and the row
  // stopped reading as a set. Left is now what the base rule says at every width, and this gate
  // caught the mismatch when only the CSS had been changed -- which is the check doing its job: the
  // declaration is the reviewed decision, and it has to move with the design.
  // RETIRED 2026-11-14 with the v2 table rebuild. This declared the scope tag and fit chips that sat
  // inside each CARD row (p.chips.part-types). Those cards are gone: /parts/ is now one table row per
  // part, and the scope and gate notes render as prose inside td.pd, so no page emits
  // p.chips.part-types any more and the discovery pass finds no such pill row. A row that no longer
  // exists must leave this list (this file's own rule, above), or the check reports STALE forever and
  // stops meaning anything -- which is exactly what it did until this line came out.
  // Declared 2026-10-29, when the homepage proof strip went from three stacked tiles to
  // one horizontal row so the figures would fit inside the fold. Children are the three
  // counts, all short and fully rounded, so the discovery pass now finds it as a pill row.
  { selector: 'div.hero-stats.hero-stats-slim',    align: 'center', why: 'homepage proof strip: three counts centred under the fold (added 2026-10-29)' },
  // RETIRED 2026-10-30 with form.door-loc: the homepage directory door no longer holds a
  // field. It is a link row now (.hero-strip), whose parts sit on one baseline and are not
  // pills, so it should not be declared here at all — a declaration would assert an alignment
  // for something the discovery pass does not treat as a row.
  { selector: 'div.band-cta-acts',                 align: 'left',   why: 'the two actions in the homepage parts/directory band; left is correct inside a card-like band (added 2026-10-29)' },
  // RETIRED 2026-11-07 with the weight calculator's embed button. div.tool-btns was declared
  // because that ONE card carried two buttons (Open, and "Embed it on your site") and so read
  // as a row. Every other tool card carries a single button, and the embed offer is gone, so no
  // div.tool-btns has two children now and the discovery pass no longer sees a row. A row that
  // no longer exists must leave this list (the file's own rule, above).
  // RETIRED 2026-12-10 with the nationwide directory map: div.loc-row, div.listing-tags and
  // div.guide-stats were the old per-state listing and finder markup. The map's rows are p.dm-*
  // now, so none of these selectors matches a visited page and they leave the list (STALE rule).
  // Declared 2026-12-10 with the directory map: the search row under the map (state picker and
  // location button), the state-kind filter buttons, the card tag chips and the card action row.
  // All LEFT: each is a working row that reads from the left edge of its card or panel, like
  // div.t-filters and span.finder-region-tags. None is a centred picker row.
  { selector: 'p.dm-near',                         align: 'left',   why: 'directory map search row: location button and state picker (added 2026-12-10)' },
  { selector: 'div.dm-kind',                       align: 'left',   why: 'directory map kind filter buttons, left under the search row (added 2026-12-10)' },
  { selector: 'p.dm-tags',                         align: 'left',   why: 'directory card tag chips, on the same left edge as the name (added 2026-12-10)' },
  { selector: 'p.dm-acts',                         align: 'left',   why: 'directory card action buttons, left under the card text (added 2026-12-10)' },
  // Declared 2026-11-13 with the tools hub card grid. LEFT, not centered: this is a
  // filter rail that a reader scans in a fixed order, not a centred picker row. It
  // is the same shape as div.band-cta-acts above (a working row inside a page body),
  // not the homepage's chip picker, whose centring was a deliberate choice on a
  // different surface. The gate caught it as UNDECLARED, which is what it is for:
  // an undeclared flex row is an alignment nobody decided.
  { selector: 'div.tow-chips',                     align: 'left',   why: 'calculator quick-add buttons, left under the box they fill (added 2026-12-30)' },
  { selector: 'div.t-filters',                     align: 'left',   why: 'tools hub category filter rail; left-aligned by design (added 2026-11-13)' },
  { selector: 'div.desk-cats', align: 'left', why: 'desktop tools hub category filter rail next to All 17 tools heading, left-aligned pill order (added 2026-12-31)' },
  // Declared 2026-11-14 with the parts index control rebuild. CENTER, because T asked for it in
  // those words -- "put the rest of the options on new lines, center them all" -- and because the
  // discovery pass is right that it behaves as a centred picker row: the nine system chips are
  // short, fully rounded, and sit under a search line that is centred to the same page axis, so a
  // left rail here would fight the block above it. This is the opposite call from div.t-filters,
  // and the difference is the surrounding surface, not the widget: t-filters is a rail inside a
  // page body, this sits in a centred control block. The gate caught it as UNDECLARED, which is
  // what it is for: an undeclared flex row is an alignment nobody decided.
  { selector: 'span.part-tags', align: 'left', why: 'tags on a part card, on the same left edge as the name and description above them' },
  { selector: 'div.parts-rv', align: 'center', why: 'the RV type chips under the parts search, centred with it; a one-line scroller on phones' },
  // Declared 2026-12-05 with the directory row tag chips. LEFT, because the chips sit in a
  // full-width grid row directly under the business name and phone, on the same left axis as
  // the name column above them; centring would strand a lone chip mid-row under a left-aligned
  // name. Same reasoning as div.t-filters (a scanned rail inside a page body), not the centred
  // picker rows. The gate caught it UNDECLARED on its own, which is the point: an undeclared
  // flex row is an alignment nobody decided.
  { selector: 'span.finder-region-tags',           align: 'left',   why: 'directory listing business-tag chips, left under the name (added 2026-12-05)' },
];

const HTTP = await freePort();
const CDP = await freePort();
const PROFILE_LEAF = `cdp-align-${process.pid}`;
const PROFILE = `/tmp/${PROFILE_LEAF}`;

const server = spawn('python3', ['-m', 'http.server', String(HTTP), '--bind', '127.0.0.1'],
  { cwd: ROOT, stdio: 'ignore', detached: true });
server.unref();
warnIfRuntimeFull();
removeProfile(PROFILE_LEAF);

const CHROME_ARGS = ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${PROFILE}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--window-size=1400,1000',
  'about:blank'];
const [cmd, ...pre] = (process.env.CHROME_BIN || 'flatpak').split(/\s+/);
const chromeArgs = process.env.CHROME_BIN ? [...pre, ...CHROME_ARGS] : ['run', 'com.google.Chrome', ...CHROME_ARGS];
const chrome = spawn(cmd, chromeArgs, { stdio: 'ignore', detached: true });
chrome.unref();

function cleanup() {
  for (const p of [chrome.pid, server.pid]) {
    try { process.kill(-p, 'SIGKILL'); } catch { try { process.kill(p, 'SIGKILL'); } catch {} }
  }
  removeProfile(PROFILE_LEAF);
}
process.on('exit', cleanup);

let target = null;
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    target = list.find((t) => t.type === 'page');
    if (target) break;
  } catch {}
  await sleep(500);
}
if (!target) {
  console.error('could not reach headless Chrome on port ' + CDP);
  console.error('is flatpak Chrome installed?  flatpak run com.google.Chrome --version');
  process.exit(2);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
let msgId = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++msgId;
  const t = setTimeout(() => {
    if (pending.has(i)) { pending.delete(i); rej(new Error(`CDP ${method} timed out`)); }
  }, 8000);
  pending.set(i, (m) => { clearTimeout(t); res(m); });
  try { ws.send(JSON.stringify({ id: i, method, params })); }
  catch (e) { clearTimeout(t); pending.delete(i); rej(e); }
});

// A socket that dies mid-run (headless Chrome can be killed by a colliding flatpak
// instance) used to hang the top-level await and surface as "Detected unsettled
// top-level await" -- a red gate that names no site defect. Fail loudly instead, and
// let the caller retry the page. See the CHROME_BIN note in ci.sh: the root cause is
// fixed there; this is the backstop for any other death.
let socketDead = false;
ws.addEventListener('close', () => { socketDead = true; });
ws.addEventListener('error', () => { socketDead = true; });
const evaluate = async (expression) => {
  const r = await Promise.race([
    send('Runtime.evaluate', { expression, returnByValue: true }),
    sleep(8000).then(() => 'TIMEOUT'),
  ]);
  if (r === 'TIMEOUT') throw new Error('Runtime.evaluate timed out');
  if (r?.error) throw new Error(r.error.message || 'Runtime.evaluate failed');
  return r;
};
await new Promise((r) => ws.addEventListener('open', r));
await send('Page.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 900, deviceScaleFactor: 1, mobile: false });

// Nothing here reads a class name to DECIDE, so a row restyled into existence is
// still found; the class name is only used to name it in the report.
const FIND = `(() => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display !== 'flex' || cs.flexWrap !== 'wrap') continue;
    const kids = [...el.children].filter(k => k.getBoundingClientRect().width > 0);
    if (kids.length < 2) continue;
    const allPills = kids.every(k => {
      const r = parseFloat(getComputedStyle(k).borderTopLeftRadius) || 0;
      const h = k.getBoundingClientRect().height;
      return h > 0 && h <= 64 && r >= h * 0.5;
    });
    if (!allPills) continue;
    const cls = (el.className && typeof el.className === 'string')
      ? '.' + el.className.trim().split(/\\s+/).join('.') : '';
    out.push({ sel: el.tagName.toLowerCase() + cls, justify: cs.justifyContent, kids: kids.length });
  }
  return out;
})()`;

const found = [];
for (const p of PAGES) {
  // Retry the PAGE, not the whole run: a browser death costs one page, not the gate.
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    try {
      await send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/${p}` });
      await sleep(1400);
      // The tools hub's desktop button now expands descriptions on the existing tiles and keeps the
      // static card section folded (T, 2026-12-31). Unfold that section here too so div.t-filters is judged.
      await evaluate(`document.querySelector('.desk-more[aria-expanded="false"]')?.click(); document.querySelector('.t-grid')?.closest('.sec')?.classList.remove('desk-folded')`);
      await sleep(200);
      const r = await evaluate(FIND);
      for (const row of r.result?.result?.value || []) found.push({ page: p, ...row });
      done = true;
    } catch (e) {
      if (socketDead) {
        console.error(`[align] browser socket died on ${p}; cannot retry with this connection`);
        break;
      }
      console.error(`[align] retry ${attempt + 1}/3 on ${p}: ${e.message}`);
      await sleep(600);
    }
  }
  if (!done && !socketDead) console.error(`[align] gave up on ${p}`);
}
ws.close();

// AGGREGATE. 131 identical rows on one page is one finding, not 131.
const groups = new Map();
for (const r of found) {
  const key = r.page + ' | ' + r.sel;
  if (!groups.has(key)) groups.set(key, { page: r.page, sel: r.sel, justifys: new Set(), n: 0 });
  const g = groups.get(key);
  g.justifys.add(r.justify); g.n++;
}
const rows = [...groups.values()];

if (DISCOVER) {
  console.log(`pill rows found at ${WIDTH}px (discovery, nothing judged):`);
  for (const r of rows.sort((a, b) => a.sel.localeCompare(b.sel))) {
    console.log(`  ${r.sel.padEnd(34)} x${String(r.n).padEnd(5)} justify=${[...r.justifys].join('/')}   on ${r.page}`);
  }
  process.exit(0);
}

const problems = [];
/* THE ACCEPTED VALUES INCLUDE THE LOGICAL KEYWORDS (2026-11-21). Current Chrome reports
   justify-content:flex-start as "flow-start" and :flex-end as "flow-end" -- the logical
   equivalents CSS now defines -- so a row that had not changed in months started failing as
   WRONG with no CSS edit behind it. The values below are the physical and logical spellings
   of the same two alignments; accepting both keeps the check about the design decision rather
   than about the browser's spelling of it. Negative-tested: a row declared left that really
   carries justify-content:center still renders "center" and still fails. */
const LEFT = ['normal', 'flex-start', 'start', 'flow-start'];
const CENTER = ['center'];
for (const r of rows) {
  const d = DECLARED.find((x) => r.sel === x.selector);
  if (!d) { problems.push(`UNDECLARED  ${r.page}  ${r.sel} (x${r.n})  justify=${[...r.justifys].join('/')}`); continue; }
  if (d.align === 'any') continue;
  const allowed = d.align === 'center' ? CENTER : LEFT;
  const ok = r.justifys.size === 1 && allowed.includes([...r.justifys][0]);
  if (!ok) problems.push(`WRONG       ${r.page}  ${r.sel} (x${r.n})  justify=${[...r.justifys].join('/')}, declared ${d.align}`);
}
for (const d of DECLARED) {
  if (!rows.some((r) => r.sel === d.selector)) problems.push(`STALE       no pill row matched ${d.selector} on any visited page`);
}

console.log(`pill rows: ${rows.length} distinct at ${WIDTH}px across ${PAGES.length} page(s), ${found.length} element(s)`);
if (!problems.length) { console.log('every pill row agrees with its declaration'); process.exit(0); }
for (const p of problems) console.log('  ' + p);
console.log(`\n${problems.length} problem(s)`);
process.exit(1);
