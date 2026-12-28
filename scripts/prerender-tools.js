#!/usr/bin/env node
/* ============================================================
  prerender-tools.js: write each tool's first answer into its HTML.

  WHY (T, 2026-12-18, mobile pass follow-up). Four tools drew their
  answer panel, and in two cases their form, from script after the
  page had already painted. On a phone the answer sits under the
  form, so everything below it jumped down once on load (layout
  shift 0.2 to 0.36). The standard fix is to send the first state in
  the HTML itself, so the script's first draw replaces markup with
  identical markup and nothing moves.

  HOW. Each tool's own script runs here in node against a small stub
  document (field values come from the page's own HTML), with no
  reader input, exactly as it does on first load. Whatever it writes
  into the listed hosts is copied into those elements in the page.
  The script stays the only author of that markup, so the copy can
  only drift if someone edits the script and skips this step, and
  --check catches that.

  Run:   node scripts/prerender-tools.js          (rewrite the pages)
         node scripts/prerender-tools.js --check  (fail if any is stale)
 ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const TOOLS = [
  { page: 'tools/rv-anode-rod.html', scripts: ['assets/js/anoderod.js'], hosts: ['ar-form', 'ar-result'] },
  { page: 'tools/solar-sizing.html', scripts: ['assets/js/config.js', 'assets/js/solarsizing.js'],
    hosts: ['sz-answer', 'sz-say', 'sz-chart', 'sz-seas', 'sz-tot', 'sz-apps', 's-result'] },
  { page: 'tools/battery-runtime.html', scripts: ['assets/js/config.js', 'assets/js/batteryruntime.js'],
    hosts: ['bt-answer', 'bt-pic', 'bt-say', 'bt-draw', 'bt-bank', 'bt-tot', 'bt-apps'] },
  { page: 'tools/shore-power-load.html', scripts: ['assets/js/config.js', 'assets/js/powerload.js'],
    hosts: ['e-answer', 'e-gauge', 'e-say', 'e-appliances', 'e-result'] },
  { page: 'tools/tire-date-code.html', scripts: ['assets/js/viz.js', 'assets/js/tiredate.js'], hosts: ['dot-result', 'dot-wall'] },
  { page: 'tools/tire-pressure-by-load.html', scripts: ['assets/js/viz.js', 'assets/js/tirepressure.js'],
    hosts: ['tpl-results', 'tpl-sidewall', 'tpl-size', 'tpl-ranges', 'tpl-axle-fields'] },
  { page: 'tools/fuel-cost.html', scripts: ['assets/js/viz.js', 'assets/js/fuelcost.js'], hosts: ['fuel-result'] },
  { page: 'tools/snow-load.html', scripts: ['assets/js/viz.js', 'assets/js/snowload.js'], hosts: ['snow-result', 'snow-how'] },
  { page: 'tools/watts-to-amps.html', scripts: ['assets/js/viz.js', 'assets/js/wattsamps.js'], hosts: ['e-result', 'e-breakers', 'e-batt'] },
  { page: 'tools/rv-loan.html', scripts: ['assets/js/viz.js', 'assets/js/rvloan.js'], hosts: ['l-result', 'l-terms'] },
];

/* The value a field starts with, read from the page's own markup. */
function initialValue(html, id) {
  const open = new RegExp('<(input|select|textarea)\\b[^>]*\\bid="' + id + '"[^>]*>', 'i').exec(html);
  if (!open) return { value: '', checked: false };
  const tag = open[1].toLowerCase(), attrs = open[0];
  if (tag === 'select') {
    const end = html.indexOf('</select>', open.index);
    const body = html.slice(open.index, end);
    const opts = [...body.matchAll(/<option\b([^>]*)>/gi)].map(m => m[1]);
    const pick = opts.find(a => /\bselected\b/.test(a)) || opts[0] || '';
    const v = /\bvalue="([^"]*)"/.exec(pick);
    return { value: v ? v[1] : '', checked: false };
  }
  const v = /\bvalue="([^"]*)"/.exec(attrs);
  return { value: v ? v[1] : '', checked: /\bchecked\b/.test(attrs) };
}

function makeElement(html, id) {
  const init = id ? initialValue(html, id) : { value: '', checked: false };
  const attrs = {};
  const classes = new Set();
  const el = {
    id, innerHTML: '', textContent: '', value: init.value, checked: init.checked,
    hidden: id ? new RegExp('\\bid="' + id + '"[^>]*\\bhidden\\b|\\bhidden\\b[^>]*\\bid="' + id + '"').test(html) : false,
    style: {}, dataset: {},
    get className() { return [...classes].join(' '); },
    set className(v) { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => classes.add(c)); },
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, on) => { const want = on === undefined ? !classes.has(c) : !!on; want ? classes.add(c) : classes.delete(c); return want; },
      contains: c => classes.has(c),
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    getAttribute: k => (k in attrs ? attrs[k] : null),
    removeAttribute: k => { delete attrs[k]; },
    addEventListener() {}, removeEventListener() {}, focus() {}, blur() {}, scrollIntoView() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }),
    appendChild: c => c, removeChild: c => c, insertBefore: c => c,
  };
  return el;
}

function run(tool) {
  const file = path.join(ROOT, tool.page);
  const html = fs.readFileSync(file, 'utf8');
  const els = {};
  const byId = id => {
    if (!new RegExp('\\bid="' + id + '"').test(html)) return null;
    return els[id] || (els[id] = makeElement(html, id));
  };
  const ready = [];
  const document = {
    getElementById: byId,
    querySelector: () => null, querySelectorAll: () => [],
    createElement: () => makeElement(html, null),
    addEventListener: (type, fn) => { if (type === 'DOMContentLoaded') ready.push(fn); },
    removeEventListener() {},
    documentElement: makeElement(html, null), body: makeElement(html, null),
    readyState: 'loading',
  };
  const window = {
    document, addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    requestAnimationFrame: fn => fn(), setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} }, location: { search: '', hash: '', pathname: '/' + tool.page },
    navigator: { userAgent: 'node' }, RV: {},
  };
  const ctx = vm.createContext(Object.assign(window, { window, self: window, console }));
  for (const s of tool.scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
  ready.forEach(fn => fn());

  let out = html;
  for (const id of tool.hosts) {
    const el = els[id];
    if (!el) throw new Error(tool.page + ': the script never touched #' + id);
    out = replaceInner(out, id, el.innerHTML, tool.page);
  }
  return { file, html, out };
}

/* Swap the contents of the element carrying this id, matching its own closing tag by depth. */
function replaceInner(html, id, inner, page) {
  const open = new RegExp('<([a-z0-9]+)\\b[^>]*\\bid="' + id + '"[^>]*>', 'i').exec(html);
  if (!open) throw new Error(page + ': no element with id ' + id);
  const tag = open[1].toLowerCase();
  const start = open.index + open[0].length;
  const re = new RegExp('<' + tag + '\\b[^>]*>|</' + tag + '\\s*>', 'gi');
  re.lastIndex = start;
  let depth = 1, m;
  while ((m = re.exec(html))) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + inner + html.slice(m.index);
  }
  throw new Error(page + ': #' + id + ' is never closed');
}

const check = process.argv.includes('--check');
let stale = 0;
for (const tool of TOOLS) {
  const { file, html, out } = run(tool);
  if (out === html) { console.log('ok   ' + tool.page); continue; }
  if (check) { stale++; console.log('STALE ' + tool.page + ': run node scripts/prerender-tools.js'); }
  else { fs.writeFileSync(file, out); console.log('wrote ' + tool.page); }
}
process.exit(stale ? 1 : 0);
