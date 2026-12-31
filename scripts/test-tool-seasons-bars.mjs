#!/usr/bin/env node
/* SEASON BUTTONS AND THE BOTTOM ANSWER BAR, PROVEN IN A REAL BROWSER.

   Two defects this guards, both reported by T on 2026-12-31:

   1. On solar sizing, clicking Winter, Spring, Summer or Fall did nothing: a second `pick`
      function inside the town search overwrote the season helper. Battery runtime did not have
      the collision. Unit tests with a stub DOM can miss a collision that only happens once the
      page's later code runs, so this clicks the real buttons on the real pages and reads the
      rendered steppers, watt-hours, season totals and battery runtimes. It also checks that
      seasonal edits stay in their own season, that Edit watts combines with seasonal hours,
      and that adding a chip in a season where its default is 0 never produces an "Off" row.

   2. The fixed answer bar across the bottom of eight calculators disappeared partway down the
      page, because every page hid it once the tool container left the viewport. T wants it to
      stay consistently and stop right above the footer and its Back to top band (and never
      cover the bottom tool switcher). One controller in assets/js/app.js drives all eight.
      This measures getBoundingClientRect() on all eight pages at desktop and phone widths:
      hidden while the inline answer is on screen, visible once it is scrolled past (including
      below the whole tool container), and stopped above the footer near the bottom.

   Own server and own Chrome, cleaned up by process group and profile path on exit. Never touches
   another session's browser.
     Run: node scripts/test-tool-seasons-bars.mjs
          CHROME_BIN="/path/to/chrome --no-sandbox" node scripts/test-tool-seasons-bars.mjs
          node scripts/test-tool-seasons-bars.mjs --root /path/to/other/checkout   (negative test)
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
const LEAF = `cdp-seasonbars-${process.pid}`;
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
if (!target) { console.error('FATAL: Chrome never exposed a CDP page target on port ' + CDP); cleanup(); process.exit(3); }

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
  if (r.exceptionDetails) throw new Error('page eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
  return r.result.value;
}

const BASE = `http://127.0.0.1:${HTTP}/`;
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? '  -- ' + JSON.stringify(detail) : '')); }
}

async function open(page, width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: width < 600 ? 2 : 1, mobile: width < 600 });
  await send('Page.navigate', { url: BASE + 'tools/' + page });
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    const ready = await evaluate(`document.readyState === 'complete' && !!document.querySelector('button.sz-bar')`);
    if (ready) break;
  }
  await sleep(400);
}

const SEASON_NAMES = ['Winter', 'Spring', 'Summer', 'Fall'];
const SOLAR_EXPECT = {
  'LED lights': ['6 hours', '4 hr 30 min', '3 hours', '5 hours'],
  'Water pump': ['15 min', '15 min', '20 min', '15 min'],
  'Furnace fan': ['6 hours', '2 hours', 'Off', '2 hr 30 min'],
  'Roof vent fan': ['1 hour', '3 hours', '8 hours', '3 hours'],
};

try {
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });

  /* ---------------- 1. solar sizing season buttons ---------------- */
  await open('solar-sizing', 1280, 900);
  const gotSolar = { rows: [], totals: [], pressed: [], cur: [] };
  for (let s = 0; s < 4; s++) {
    const st = await evaluate(`(() => {
      document.querySelector('#sz-season button[data-i="${s}"]').click();
      const out = {};
      document.querySelectorAll('#sz-apps .sz-app').forEach(r => {
        const b = r.querySelector('.sz-name b');
        if (b) out[b.textContent] = (r.querySelector('output') || {}).textContent || '';
      });
      return {
        out,
        tot: document.getElementById('sz-tot').textContent.trim(),
        pressed: [...document.querySelectorAll('#sz-season button')].map(b => b.getAttribute('aria-pressed')).join(','),
        cur: [...document.querySelectorAll('#sz-seas li')].map((li, i) => li.getAttribute('aria-current') === 'true' ? i : -1).filter(i => i >= 0),
      };
    })()`);
    gotSolar.pressed.push(st.pressed);
    gotSolar.totals.push(st.tot);
    gotSolar.cur.push(st.cur.join());
    gotSolar.rows.push(Object.fromEntries(Object.keys(SOLAR_EXPECT).map(n => [n, st.out[n]])));
  }
  for (const name of Object.keys(SOLAR_EXPECT)) {
    const ok = gotSolar.rows.every((r, s) => r[name] === SOLAR_EXPECT[name][s]);
    check('solar ' + name + ' hours match all four seasons', ok, gotSolar.rows.map(r => r[name]));
  }
  check('solar all four season totals are distinct and named for their season',
    new Set(gotSolar.totals).size === 4 && gotSolar.totals.every((t, i) => t.startsWith(SEASON_NAMES[i])),
    gotSolar.totals);
  check('solar only the clicked season button is pressed', gotSolar.pressed.every((p, s) =>
    p === [0, 1, 2, 3].map(i => i === s ? 'true' : 'false').join(',')), gotSolar.pressed);
  check('solar highlighted season row follows the clicked season', gotSolar.cur.join() === '0,1,2,3', gotSolar.cur);

  /* Season-specific stepper edit survives leaving and returning. */
  const editCheck = await evaluate(`(() => {
    document.querySelector('#sz-season button[data-i="0"]').click();
    const less = document.querySelector('button[aria-label="Less time for Furnace fan"]');
    less.click();   // winter furnace 6 h -> 5.5 h, then re-query (draw() replaces the rows)
    document.querySelector('button[aria-label="Less time for Furnace fan"]').click();   // 5.5 h -> 5 h
    const winterNow = [...document.querySelectorAll('#sz-apps .sz-app')].find(r => r.textContent.includes('Furnace fan')).querySelector('output').textContent;
    document.querySelector('#sz-season button[data-i="2"]').click();
    const summerNow = [...document.querySelectorAll('#sz-apps .sz-app')].find(r => r.textContent.includes('Furnace fan')).querySelector('output').textContent;
    document.querySelector('#sz-season button[data-i="0"]').click();
    const winterBack = [...document.querySelectorAll('#sz-apps .sz-app')].find(r => r.textContent.includes('Furnace fan')).querySelector('output').textContent;
    return [winterNow, summerNow, winterBack];
  })()`);
  check('solar a winter stepper edit changes winter only and survives switching seasons',
    editCheck.join() === '5 hours,Off,5 hours', editCheck);

  /* Edit watts combines with each season's hours (not overwriting one season with another). */
  const wattsCheck = await evaluate(`(() => {
    const editBtn = document.getElementById('sz-edit');
    if (!editBtn) return ['missing', 'missing'];
    editBtn.click();
    const w = [...document.querySelectorAll('#sz-apps input[data-field="w"]')].find(i => i.getAttribute('aria-label') === 'Watts for LED lights');
    w.value = '40'; w.dispatchEvent(new Event('input', { bubbles: true }));
    const ledWh = () => document.querySelector('#sz-apps .sz-app').parentElement &&
      [...document.querySelectorAll('#sz-apps .sz-app')].find(r => r.textContent.includes('LED lights')).querySelector('small').textContent;
    const win = ledWh();
    document.querySelector('#sz-season button[data-i="1"]').click();
    const spr = ledWh();
    editBtn.click();
    return [win, spr];
  })()`);
  check('solar Edit watts combines with each season\'s hours',
    wattsCheck[0].startsWith('240 Wh') && wattsCheck[1].startsWith('180 Wh'), wattsCheck);

  /* Adding a chip in a season where its default hours are 0 must turn it on, not add an "Off" row. */
  const addCheck = await evaluate(`(() => {
    document.querySelector('#sz-season button[data-i="0"]').click();
    const acBtn = document.querySelector('button[aria-label="Add Air conditioner, 13,500 BTU"]');
    if (!acBtn) return ['missing', 'missing'];
    acBtn.click();
    const rowOut = () => [...document.querySelectorAll('#sz-apps .sz-app')].find(r => r.textContent.includes('Air conditioner')).querySelector('output').textContent;
    const win = rowOut();
    document.querySelector('#sz-season button[data-i="2"]').click();
    const sum = rowOut();
    return [win, sum];
  })()`);
  check('solar adding air conditioner in winter gives a running row and summer keeps its hours',
    addCheck[0] === '30 min' && addCheck[1] === '5 hours', addCheck);

  /* ---------------- 2. battery runtime season buttons in a browser ---------------- */
  await open('battery-runtime', 1280, 900);
  const gotBatt = [];
  for (let s = 0; s < 4; s++) {
    gotBatt.push(await evaluate(`(() => {
      document.querySelector('#bt-season button[data-i="${s}"]').click();
      const rows = {};
      document.querySelectorAll('#bt-apps .sz-app').forEach(r => {
        const b = r.querySelector('.sz-name b');
        if (b) rows[b.textContent] = (r.querySelector('output') || {}).textContent || '';
      });
      return { led: rows['LED lights'], pump: rows['Water pump'], fur: rows['Furnace fan'],
        tot: document.getElementById('bt-tot').textContent.trim(),
        ans: document.getElementById('bt-answer').textContent.replace(/\\s+/g, ' ').trim(),
        pressed: [...document.querySelectorAll('#bt-season button')].map(b => b.getAttribute('aria-pressed')).join(',') };
    })()`));
  }
  check('battery runtime LED, pump and furnace hours follow all four seasons',
    gotBatt.every((b, s) => b.led === SOLAR_EXPECT['LED lights'][s] && b.pump === SOLAR_EXPECT['Water pump'][s] && b.fur === SOLAR_EXPECT['Furnace fan'][s]),
    gotBatt.map(b => [b.led, b.pump, b.fur]));
  check('battery runtime total names each season and battery answer changes between winter and summer',
    gotBatt.every((b, s) => b.tot.startsWith(SEASON_NAMES[s])) && new Set(gotBatt.map(b => b.tot)).size === 4 && gotBatt[0].ans !== gotBatt[2].ans,
    gotBatt.map(b => b.ans));
  check('battery runtime only the clicked season button is pressed', gotBatt.every((b, s) =>
    b.pressed === [0, 1, 2, 3].map(i => i === s ? 'true' : 'false').join(',')), gotBatt.map(b => b.pressed));

  /* ---------------- 3. bottom answer bars on all eight pages, desktop and phone ---------------- */
  const PAGES = [
    ['solar-sizing', 'sz-bar', 'sz-top', '#sz'],
    ['battery-runtime', 'bt-bar', 'bt-top', '#bt'],
    ['shore-power-load', 'e-bar', 'e-top', '#sp'],
    ['fuel-cost', 'vz-bar', 'vz-top', '#vz'],
    ['rv-loan', 'vz-bar', 'vz-top', '#vz'],
    ['snow-load', 'vz-bar', 'vz-top', '#vz'],
    ['tire-date-code', 'vz-bar', 'vz-top', '#vz'],
    ['watts-to-amps', 'vz-bar', 'vz-top', '#vz'],
  ];
  const measure = anchorId => `(function() {
    const bar = document.querySelector('button.sz-bar');
    const footer = document.getElementById('site-footer');
    const dock = [...document.querySelectorAll('.app-dock, .app-tabs')].find(d => {
      const cs = getComputedStyle(d), r = d.getBoundingClientRect();
      return cs.position === 'fixed' && cs.display !== 'none' && r.height > 0 && r.bottom >= window.innerHeight - 2;
    });
    const br = bar.getBoundingClientRect(), fr = footer.getBoundingClientRect();
    const dockR = dock ? dock.getBoundingClientRect() : null;
    const ar = document.getElementById(${JSON.stringify(anchorId)}).getBoundingClientRect();
    return {
      hidden: bar.hidden, display: getComputedStyle(bar).display,
      barBottom: Math.round(br.bottom * 10) / 10, barTop: Math.round(br.top * 10) / 10, barH: Math.round(br.height),
      footTop: Math.round(fr.top * 10) / 10, lineBottom: Math.round(document.querySelector('.page-foot').getBoundingClientRect().bottom * 10) / 10, anchorBottom: Math.round(ar.bottom * 10) / 10, vh: window.innerHeight,
      dockTop: dockR ? Math.round(dockR.top * 10) / 10 : null,
    };
  })()`;

  for (const [vpName, w, h] of [['desktop', 1280, 900], ['phone', 390, 844]]) {
    for (const [slug, barId, anchorId, toolSel] of PAGES) {
      await open(slug, w, h);
      const atTop = await evaluate(`(() => { window.scrollTo(0, 0); return true; })()`);
      await sleep(250);
      void atTop;
      const m0 = await evaluate(measure(anchorId));

      /* Scroll just past the inline answer so the anchor is above the sticky header. */
      await evaluate(`(() => {
        const a = document.getElementById('${anchorId}');
        const y = window.scrollY + a.getBoundingClientRect().bottom - 20;
        window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
      })()`);
      await sleep(250);
      const pastAnswer = await evaluate(measure(anchorId));

      /* The old failure point: whole tool container scrolled off the top, footer still below screen. */
      const beyond = await evaluate(`(() => {
        const tool = document.querySelector('${toolSel}'), f = document.getElementById('site-footer');
        const docBottom = window.scrollY + tool.getBoundingClientRect().bottom;
        const footDocTop = window.scrollY + f.getBoundingClientRect().top;
        const maxY = document.documentElement.scrollHeight - window.innerHeight;
        let y = docBottom + 120;
        // Need footer still below the viewport at this stop; on shorter pages use the halfway mark.
        const fitsBeforeFooter = y + window.innerHeight < footDocTop;
        if (!fitsBeforeFooter) y = Math.min(maxY * 0.55, Math.max(0, footDocTop - window.innerHeight - 100));
        window.scrollTo({ top: y, behavior: 'instant' });
        return { fitsBeforeFooter, y };
      })()`);
      await sleep(250);
      const mid = await evaluate(measure(anchorId));

      /* Stop above the footer and its Back to top band: put 220px of footer on screen. */
      await evaluate(`(() => {
        const f = document.getElementById('site-footer');
        const footDocTop = window.scrollY + f.getBoundingClientRect().top;
        window.scrollTo({ top: footDocTop - window.innerHeight + 220, behavior: 'instant' });
      })()`);
      await sleep(250);
      const footStop = await evaluate(measure(anchorId));

      const tag = `${slug} (${vpName})`;
      check(tag + ': bar hidden while the inline answer is on screen', m0.hidden === true && m0.display === 'none', m0);
      check(tag + ': bar shows once past the inline answer', pastAnswer.hidden === false && pastAnswer.barH >= 44, pastAnswer);
      check(tag + ': bar still shows below the whole tool box, before the footer',
        mid.hidden === false && mid.barBottom <= (mid.dockTop !== null ? mid.dockTop : mid.vh) + 2, { beyond, mid });
      check(tag + ': bar stops right above the footer and Back to top, never covering it',
        footStop.hidden === false &&
          Math.abs(footStop.barBottom - footStop.footTop) <= 2 &&
          (footStop.dockTop === null || footStop.barBottom <= footStop.dockTop + 2),
        footStop);
      check(tag + ': the "Something wrong here" line sits clear above the bar', footStop.lineBottom <= footStop.barTop + 1, footStop);
    }
  }

  /* Tapping the bar still takes the reader back to the inline answer and hides itself again. */
  await open('solar-sizing', 1280, 900);
  await evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight * 0.6, behavior: 'instant' })`);
  await sleep(250);
  await evaluate(`document.getElementById('sz-bar').click()`);
  let returned = false;
  for (let i = 0; i < 30; i++) {
    await sleep(200);
    const st = await evaluate(`(() => {
      const r = document.getElementById('sz-top').getBoundingClientRect();
      return { hidden: document.getElementById('sz-bar').hidden, top: r.top, bottom: r.bottom, vh: window.innerHeight };
    })()`);
    if (st.hidden && st.bottom > 100 && st.top < st.vh) { returned = true; break; }
  }
  check('tapping the bottom bar scrolls back to the inline answer and hides the bar', returned);
} catch (err) {
  failed++;
  console.error('FATAL harness error: ' + (err && err.stack || err));
}

cleanup();
console.log(`tool seasons and bottom bars: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
