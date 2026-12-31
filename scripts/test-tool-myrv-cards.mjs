#!/usr/bin/env node
/* MY RV PROFILE PREFILL ON FINDERS + TOOLS INDEX CARDS, PROVEN IN A REAL BROWSER (T, 2026-12-31).

   T asked:
   - Anode rod finder, and toilet valve and converter "if possible", should use the My RV
     profile to give the right answer automatically, while still letting the reader use the
     tool, and must never provide false information where appliance data is not reliable.
   - On /tools/, the tile cards' bottom two cards are left aligned instead of centered, in
     both the descriptive and non descriptive card versions. "Show what each tool does"
     should expand info on the already existing cards up top, not open a duplicate section.

   Own server and own Chrome, cleaned up on exit. Never touches another session's browser.
     Run: node scripts/test-tool-myrv-cards.mjs
          CHROME_BIN="/path/to/chrome --no-sandbox" node scripts/test-tool-myrv-cards.mjs
          node scripts/test-tool-myrv-cards.mjs --root /path/to/other/checkout
*/
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { removeProfile, warnIfRuntimeFull } from './lib/chrome-profile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argRoot = process.argv.indexOf('--root');
const ROOT = argRoot > -1 ? path.resolve(process.argv[argRoot + 1]) : path.resolve(HERE, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const s = net.createServer();
  s.once('error', rej);
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
});

const HTTP = await freePort();
const CDP = await freePort();
const LEAF = `cdp-myrvcards-${process.pid}`;
const server = spawn('python3', [path.join(ROOT, 'scripts', 'serve-static.py'), String(HTTP)],
  { cwd: ROOT, stdio: 'ignore', detached: true });
server.unref();
warnIfRuntimeFull();

removeProfile(LEAF);
const CHROME_ARGS = ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=/tmp/${LEAF}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--window-size=1280,900', 'about:blank'];
const [cmd, ...pre] = (process.env.CHROME_BIN || 'flatpak').split(/\s+/);
const chromeArgs = process.env.CHROME_BIN ? [...pre, ...CHROME_ARGS] : ['run', 'com.google.Chrome', ...CHROME_ARGS];
const chrome = spawn(cmd, chromeArgs, { stdio: 'ignore', detached: true });
chrome.unref();

let ws = null;
function cleanup() {
  try { if (ws) { ws.onclose = ws.onerror = ws.onmessage = null; ws.close(); } } catch {}
  for (const p of [chrome.pid, server.pid]) {
    try { process.kill(-p, 'SIGKILL'); } catch {}
    try { process.kill(p, 'SIGKILL'); } catch {}
  }
  removeProfile(LEAF);
}
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(130); });
process.on('SIGTERM', () => { cleanup(); process.exit(143); });

let target = null;
for (let i = 0; i < 80 && !target; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    target = list.find(t => t.type === 'page');
  } catch {}
  if (!target) await sleep(250);
}
if (!target) { console.error('FATAL: Chrome never exposed a CDP page target'); cleanup(); process.exit(3); }

ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('ws open timeout')), 10000);
  ws.onopen = () => { clearTimeout(t); res(); };
  ws.onerror = () => { clearTimeout(t); rej(new Error('ws open error')); };
});
let seq = 0;
const pending = new Map();
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    clearTimeout(p.timer);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 20000);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return null;
  return r.result.value;
}
async function waitFor(expr, timeout = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { if (await evaluate(expr)) return true; } catch {}
    await sleep(120);
  }
  return false;
}

const BASE = `http://127.0.0.1:${HTTP}/`;
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail !== undefined ? '  -- ' + JSON.stringify(detail) : '')); }
}

await send('Page.enable');
await send('Network.enable');
await send('Network.setBlockedURLs', { urls: ['*googletagmanager*', '*cloudflareinsights*'] });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

/* Navigate once to seed/clear localStorage, then reload so page scripts see the profile on boot. */
async function openTool(slug, rv, extraStorage) {
  await send('Page.navigate', { url: BASE + 'tools/' + slug });
  await sleep(350);
  await evaluate(`(() => {
    localStorage.clear();
    const rv = ${JSON.stringify(rv)};
    const extra = ${JSON.stringify(extraStorage || null)};
    if (rv) localStorage.setItem('myrv', JSON.stringify(rv));
    if (extra) for (const k of Object.keys(extra)) localStorage.setItem(k, JSON.stringify(extra[k]));
    return true;
  })()`);
  await send('Page.reload');
  await sleep(350);
}

const AR = {
  banner: `document.querySelector('#anode-myrv')`,
  noRodAnswer: `(() => { const b = document.querySelector('#ar-result .w-total b'); return b && b.textContent.trim() === 'No anode rod'; })()`,
  rodPart: `/233514/.test((document.querySelector('#ar-result') || {}).textContent || '')`,
  brandAsk: `(() => { const f = document.querySelector('#ar-form'); return f && /What name is on the water heater/.test(f.textContent); })()`,
  noAutoTotal: `!document.querySelector('#ar-result .w-total')`
};

// --- 1. No saved My RV profile: tools behave exactly as before ----------------
await openTool('rv-anode-rod', null);
await waitFor(`document.querySelector('#ar-form [data-ar]')`);
let st = await evaluate(`({ form: ${AR.brandAsk}, resultText: document.querySelector('#ar-result').textContent, bannerShown: !!(document.querySelector('#anode-myrv') && !document.querySelector('#anode-myrv').hidden) })`);
check('anode without My RV asks brand and shows no profile banner', st && st.form && !st.bannerShown, st);
await evaluate(`document.querySelector('#ar-form [data-ar-value="suburban"]').click()`);
check('anode manual click without My RV still finds Suburban 233514', await evaluate(AR.rodPart));

await openTool('rv-toilet-valve', null);
await waitFor(`document.querySelector('#tv-result button[data-tv]')`);
check('toilet without My RV asks flush first and hides banner', await evaluate(`!/myrv-fill/.test(document.querySelector('#toilet-myrv') && !document.querySelector('#toilet-myrv').hidden ? 'myrv-fill' : '') && /How do you flush it/.test(document.querySelector('#tv-result').textContent)`));
await evaluate(`document.querySelector('#tv-result [data-tv-value="foot"]').click()`);
await evaluate(`document.querySelector('#tv-result [data-tv-value="dometic"]').click()`);
await evaluate(`document.querySelector('#tv-result [data-tv-value="base"]').click()`);
check('toilet manual path without My RV still lands on 385311641', await evaluate(`document.querySelector('#tv-result').textContent.indexOf('385311641') > -1`));

// --- 2. Anode: owner picked tankless in My RV -> auto answer + manual override ---
await openTool('rv-anode-rod', { mk: 'Jayco', md: 'Jay Flight', yr: '2023', ty: 'travel-trailer', has: { tankless: 1 } });
await waitFor(`${AR.noRodAnswer}`);
st = await evaluate(`({
  banner: document.querySelector('#anode-myrv') && !document.querySelector('#anode-myrv').hidden ? document.querySelector('#anode-myrv').textContent : '',
  tankless: ${AR.noRodAnswer},
  noRodNums: !/233514|233516/.test(document.querySelector('#ar-result').textContent)
})`);
check('owner tankless in My RV auto-answers no anode rod with banner naming RV', st && st.tankless && st.noRodNums && st.banner.includes('2023 Jayco Jay Flight'), st);
await evaluate(`document.querySelector('#ar-result button[data-ar-reset="tank"]') && document.querySelector('#ar-result button[data-ar-reset="tank"]').click()`);
st = await evaluate(`({ brandAsk: ${AR.brandAsk}, manualNote: document.querySelector('#anode-myrv').textContent.includes('Answering without My RV') })`);
check('anode My RV tankless pick can be undone in place for manual answering', st && st.brandAsk && st.manualNote, st);
await evaluate(`document.querySelector('#ar-form [data-ar-value="aluminum"]').click()`);
check('anode manual override after My RV still answers Atwood/Dometic drain plug', await evaluate(AR.noRodAnswer));

// --- 3. Anode: tank water heater in My RV narrows to maker, never guesses brand ---
await openTool('rv-anode-rod', { mk: 'Keystone RV', md: 'Bullet', yr: '2022', has: { tankheater: 1 } });
await waitFor(`document.querySelector('#anode-myrv') && !document.querySelector('#anode-myrv').hidden && ${AR.brandAsk}`);
st = await evaluate(`({ asks: ${AR.brandAsk}, idle: ${AR.noAutoTotal}, banner: document.querySelector('#anode-myrv').textContent })`);
check('owner tank water heater asks brand and does not print a guessed part number', st && st.asks && st.idle, st);
await evaluate(`document.querySelector('#ar-form [data-ar-value="suburban"]').click()`);
check('anode after tank prefill one tap gives Suburban rod 233514', await evaluate(AR.rodPart));

// --- 4. Anode: exact brochure floorplan spec Tankless auto-answers (async specs load) ---
await openTool('rv-anode-rod', { mk: 'Airstream', md: 'Bambi', yr: '2027', ty: 'travel-trailer', fp: 'airstream-bambi/16RB', has: {} });
await waitFor(`window.RVSpecs && ${AR.noRodAnswer}`, 8000);
st = await evaluate(`({ tankless: ${AR.noRodAnswer}, src: !!(document.querySelector('#anode-myrv a[href*="http"]')) })`);
check('exact floorplan brochure Tankless auto-answers with brochure link', st && st.tankless && st.src, st);

// --- 5. Anode: model-line default offers suggestion, never auto-applies ---
await openTool('rv-anode-rod', { mk: 'Jayco', md: 'Jay Flight', yr: '2027', ty: 'travel-trailer', fp: '', has: {} });
await waitFor(`window.RVDefaults && document.querySelector('#anode-myrv button[data-myrv-act="yes-tankless"]')`, 8000);
st = await evaluate(`({ suggest: !!document.querySelector('#anode-myrv button[data-myrv-act="yes-tankless"]'), idle: ${AR.noAutoTotal} })`);
check('model-line tankless default shows suggestion buttons but does not auto-answer', st && st.suggest && st.idle, st);
await evaluate(`document.querySelector('#anode-myrv button[data-myrv-act="yes-tankless"]').click()`);
check('clicking the tankless suggestion button applies tankless answer', await waitFor(`${AR.noRodAnswer}`));
await evaluate(`document.querySelector('#anode-myrv button[data-myrv-act="manual"]').click()`);
st = await evaluate(`({ idle: ${AR.noAutoTotal}, brandAsk: ${AR.brandAsk} })`);
check('banner Answer without My RV clears auto answer back to manual questions', st && st.idle && st.brandAsk, st);
await evaluate(`document.querySelector('#anode-myrv button[data-myrv-act="use-myrv"]').click()`);
check('banner Use My RV again restores the suggestion prompt', await waitFor(`!!document.querySelector('#anode-myrv button[data-myrv-act="yes-tankless"]')`));

// --- 6. Anode: Truma Combi is not guessed as a tank rod ---
await openTool('rv-anode-rod', { mk: 'Lance', md: '1172', yr: '2023', has: { truma: 1 } });
await waitFor(`document.querySelector('#anode-myrv') && !document.querySelector('#anode-myrv').hidden`);
st = await evaluate(`({ idle: ${AR.noAutoTotal}, asks: ${AR.brandAsk}, text: document.querySelector('#anode-myrv').textContent })`);
check('Truma Combi in My RV never auto-picks a Suburban/Atwood rod', st && st.idle && st.asks && /Truma Combi/.test(st.text), st);

// --- 7. Toilet: macerator auto-picks electric answer, manual Start over works ---
await openTool('rv-toilet-valve', { mk: 'Winnebago', md: 'Adventurer', yr: '2026', has: { macerator: 1 } });
await waitFor(`document.querySelector('#toilet-myrv') && !document.querySelector('#toilet-myrv').hidden && /electrically operated water valve/.test(document.querySelector('#tv-result').textContent)`);
st = await evaluate(`({ electric: /electrically operated water valve/.test(document.querySelector('#tv-result').textContent), noKit: !/385311641|42049|31705/.test(document.querySelector('#tv-result').textContent) })`);
check('macerator in My RV lands on honest electric-valve answer with no kit number', st && st.electric && st.noKit, st);
await evaluate(`document.querySelector('#tv-result button[data-tv="reset"]').click()`);
st = await evaluate(`({ askFlush: /How do you flush it/.test(document.querySelector('#tv-result').textContent), manual: document.querySelector('#toilet-myrv').textContent.includes('Answering without My RV') })`);
check('macerator Start over returns to manual tree and updates banner', st && st.askFlush && st.manual, st);

await openTool('rv-toilet-valve', { mk: 'Test', md: 'Compost', yr: '2023', has: { composting: 1 } });
await waitFor(`/has no flush water valve/.test(document.querySelector('#tv-result').textContent)`);
check('composting in My RV answers no flush valve and no kit part', await evaluate(`!/385311641|42049|34100|31113/.test(document.querySelector('#tv-result').textContent)`));

await openTool('rv-toilet-valve', { mk: 'Test', md: 'Cassette', yr: '2023', has: { cassette: 1 } });
await waitFor(`/does not cover cassette toilets/.test(document.querySelector('#tv-result').textContent)`);
check('cassette in My RV explains model limit and gives no guessed valve', await evaluate(`!/385311641|42049|34100|31113/.test(document.querySelector('#tv-result').textContent)`));

await openTool('rv-toilet-valve', { mk: 'Jayco', md: 'Jay Flight', yr: '2023', has: { standard: 1 } });
await waitFor(`document.querySelector('#toilet-myrv') && !document.querySelector('#toilet-myrv').hidden`);
st = await evaluate(`({ flushBtns: document.querySelectorAll('#tv-result button[data-tv="flush"]').length, noValve: !document.querySelector('#tv-result .w-total') })`);
check('standard toilet in My RV still asks how it flushes without guessing', st && st.flushBtns === 3 && st.noValve, st);

// --- 8. Converter: profile context without guessing a converter model ---
await openTool('rv-converter-finder', { mk: 'Keystone RV', md: 'Montana', yr: '2022', ty: 'fifth-wheel' });
await waitFor(`document.querySelector('#converter-myrv') && !document.querySelector('#converter-myrv').hidden`);
st = await evaluate(`({ val: document.querySelector('#cf-model').value, banner: document.querySelector('#converter-myrv').textContent, resultText: document.querySelector('#cf-result').textContent })`);
check('converter banner names RV and leaves model input empty (no guessed model)', st && st.val === '' && st.banner.includes('2022 Keystone Montana') && !st.resultText.includes('PM3-100'), st);
await evaluate(`document.querySelector('#converter-myrv button[data-myrv-act="focus"]').click()`);
check('converter banner button focuses the model search box', await evaluate(`document.activeElement && document.activeElement.id === 'cf-model'`));
await evaluate(`(() => { const i = document.querySelector('#cf-model'); i.value = 'WF-68100'; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('button[data-cf="find"]').click(); })()`);
check('converter manual search still works with My RV banner present', await waitFor(`/PM3-100/.test(document.querySelector('#cf-result').textContent)`));

// Phone widths with banners: no horizontal overflow.
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
for (const slug of ['rv-anode-rod', 'rv-toilet-valve', 'rv-converter-finder']) {
  await openTool(slug, { mk: 'Jayco', md: 'Jay Flight', yr: '2024', has: { tankless: 1, macerator: 1 } });
  await waitFor(`document.querySelector('.myrv-fill') && !document.querySelector('.myrv-fill').hidden`);
  check(slug + ' at phone width has no horizontal overflow with banner', await evaluate(`document.documentElement.scrollWidth <= window.innerWidth + 1`));
}

// --- 9. /tools/ cards: bottom two centered on both card versions, expand in place ---
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await openTool('', null); // loads /tools/
await send('Page.navigate', { url: BASE + 'tools/' });
await waitFor(`document.querySelector('.desk-all a') && document.querySelector('html.has-desk')`);

const GEOM = `(function(sel, itemSel){
  var box = document.querySelector(sel);
  if (!box) return null;
  var br = box.getBoundingClientRect();
  var items = Array.prototype.slice.call(box.querySelectorAll(itemSel)).filter(function(a){ return a.getBoundingClientRect().width > 0; });
  if (!items.length) return null;
  var rows = [];
  items.forEach(function(a){
    var r = a.getBoundingClientRect(), row = rows[rows.length-1];
    if (!row || Math.abs(row.top - r.top) > 3) { row = { top: r.top, items: [] }; rows.push(row); }
    row.items.push(r);
  });
  function stat(row){
    var first = row.items[0], last = row.items[row.items.length-1];
    return { n: row.items.length, left: first.left - br.left, rightGap: br.right - last.right, midOffset: ((first.left + last.right)/2) - ((br.left + br.right)/2) };
  }
  return { total: items.length, rows: rows.length, first: stat(rows[0]), last: stat(rows[rows.length-1]) };
})`;

let g = await evaluate(`(${GEOM})('.desk-all', 'a')`);
check('non-descriptive tiles: 18 tiles, full top rows flush to container edges',
  g && g.total === 18 && g.first.n === 4 && Math.abs(g.first.left) <= 2 && Math.abs(g.first.rightGap) <= 2, g);
check('non-descriptive tiles: bottom row (2 tiles) is centered, not left aligned',
  g && g.last.n === 2 && Math.abs(g.last.midOffset) <= 4, g && g.last);

await evaluate(`document.querySelector('.desk-more').click()`);
await sleep(120);
st = await evaluate(`({
  expanded: document.querySelector('.desk-more').getAttribute('aria-expanded'),
  label: document.querySelector('.desk-more').textContent,
  fullDisplay: getComputedStyle(document.querySelector('.t-grid').closest('.sec')).display,
  visibleTCards: Array.prototype.filter.call(document.querySelectorAll('.t-card'), function(c){ return c.getBoundingClientRect().width > 0; }).length,
  copiesShown: Array.prototype.filter.call(document.querySelectorAll('.desk-all a:not(.desk-all-next) .desk-all-copy'), function(c){ return getComputedStyle(c).display !== 'none' && c.textContent.trim().length > 40; }).length,
  weightText: document.querySelector('.desk-all a[href$="weight-calculator"]').textContent
})`);
check('Show what each tool does expands aria state on button', st && st.expanded === 'true' && st.label === 'Hide the descriptions', st);
check('Show what each tool does expands info on all 17 existing cards up top', st && st.copiesShown === 17 && st.weightText.indexOf('80% rule') > -1, st && { copiesShown: st.copiesShown });
check('Show what each tool does does NOT open the duplicate card section below', st && st.fullDisplay === 'none' && st.visibleTCards === 0, st && { fullDisplay: st.fullDisplay, visibleTCards: st.visibleTCards });

g = await evaluate(`(${GEOM})('.desk-all', 'a')`);
check('non-descriptive tiles stay aligned and centered while expanded', g && g.first.n === 4 && Math.abs(g.first.left) <= 2 && g.last.n === 2 && Math.abs(g.last.midOffset) <= 4, g);

await evaluate(`document.querySelector('.desk-more').click()`);
await sleep(120);
st = await evaluate(`({ expanded: document.querySelector('.desk-more').getAttribute('aria-expanded'), shown: Array.prototype.filter.call(document.querySelectorAll('.desk-all-copy'), function(c){ return getComputedStyle(c).display !== 'none'; }).length })`);
check('Hide the descriptions collapses info back on the tiles', st && st.expanded === 'false' && st.shown === 0, st);

// Filter category that leaves a partial row -> last row still centered.
await evaluate(`document.querySelector('.desk-cats button[data-cat="road"]').click()`);
await sleep(100);
g = await evaluate(`(${GEOM})('.desk-all', 'a')`);
check('non-descriptive tiles: filtered partial bottom row is centered', g && g.last.n !== 0 && Math.abs(g.last.midOffset) <= 4, g && g.last);

// Descriptive version (.t-grid) geometry at 3-column and 2-column widths.
await evaluate(`document.querySelector('.desk').style.display='none'; document.querySelector('.t-grid').closest('.sec').classList.remove('desk-folded')`);
g = await evaluate(`(${GEOM})('.t-grid', '.t-card')`);
check('descriptive cards (.t-grid): full rows flush edges and bottom two cards centered at 3 columns',
  g && g.total === 17 && g.first.n === 3 && Math.abs(g.first.left) <= 2 && Math.abs(g.first.rightGap) <= 2 && g.last.n === 2 && Math.abs(g.last.midOffset) <= 4, g);

await send('Emulation.setDeviceMetricsOverride', { width: 950, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(200);
g = await evaluate(`(${GEOM})('.t-grid', '.t-card')`);
check('descriptive cards (.t-grid): bottom card centered in 2-column layout',
  g && g.first.n === 2 && g.last.n === 1 && Math.abs(g.last.midOffset) <= 4, g);

console.log(failed ? `\n${passed} passed, ${failed} FAILED` : `\n${passed} passed, 0 failed`);
cleanup();
process.exit(failed ? 1 : 0);
