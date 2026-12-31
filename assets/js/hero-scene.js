/* OriginRV hero map, the page half. The map itself is drawn by hero-worker.js in a
 * background thread, so it cannot slow the page. This file starts it once the
 * page has finished loading, then only passes on the pointer and clicks.
 *
 *  - Point at the map and a small dot shows where the arrow would go. Click or tap to send it.
 *  - The map stops when off screen, in a hidden tab, or paused. Reduced motion
 *    gets one still frame.
 *  - A browser that cannot draw in the background gets the plain page color.
 */
(function(){
"use strict";
const hero = document.querySelector('.hero-scene-on'), cv = document.getElementById('heroScene');
if(!hero || !cv) return;
const off = () => hero.classList.add('hero-scene-off');
const file = document.getElementById('heroWorker'), map = document.getElementById('heroMap');
if(!window.Worker || !cv.transferControlToOffscreen || !file || !map){ off(); return; }
const later = window.requestIdleCallback || (f => setTimeout(f, 200));
if(document.readyState === 'complete') later(start); else addEventListener('load', () => later(start), {once:true});

function start(){
const $ = q => hero.querySelector(q), btn = document.getElementById('heroPause'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let W = 1, paused = false, visible = true, ready = false;
/* where the open strip and the text are */
function layout(){
  const box = e => e.getBoundingClientRect(), r = box(hero), a = box($('h1')), b = box($('.sub')), f = box($('.js-search-form')), stats = $('.hero-stats');
  W = Math.max(1, r.width); const H = Math.max(1, r.height), l = Math.min(a.left, b.left) - r.left, w = Math.max(a.width, b.width), top = Math.min(a.top - r.top, 0) - 40;
  const textEnd = b.bottom - r.top, stripEnd = f.top - r.top, foot = (stats ? box(stats).top - r.top : H) + 6;
  if(btn) btn.style.top = W < 1181 ? (textEnd + 10) + 'px' : '';   /* on small screens it would sit on the headline */
  const holes = [];                                          // the cards hide the map, so it skips drawing there
  for(const c of [...hero.querySelectorAll('.hero-door,.hero-strip,.search-bar')].slice(0, 12)){ const q = box(c), n = c.className === 'search-bar' ? q.height/2 : 22;
    const x0 = (q.left-r.left+n)/W*2-1, x1 = (q.right-r.left-n)/W*2-1, y0 = 1-(q.top-r.top+4)/H*2, y1 = 1-(q.bottom-r.top-6)/H*2;
    holes.push(x0,y0,x1,y0,x1,y1,x0,y0,x1,y1,x0,y1); }
  return {W, H, dpr:Math.min(devicePixelRatio || 1, W < 760 ? 2 : 1.5), foot, holes, aim:textEnd + (stripEnd-textEnd)*.84,
    textBox:[l + w/2, (top+textEnd)/2, w/2*(W < 900 ? 1.16 : 1.06), (textEnd-top)/2*1.04]};
}
function theme(){
  const m = (getComputedStyle(hero).backgroundColor.match(/[\d.]+/g) || [255,255,255]).slice(0, 3).map(v => v/255);
  return {bg:m, night:m[0]*.3 + m[1]*.6 + m[2]*.1 < .5 ? 1 : 0};
}
const run = () => ({go:visible && !document.hidden && !paused, calm:calm.matches});
const view = () => { const t = hero.getBoundingClientRect().top; return [-t, innerHeight - t]; };
const h = getComputedStyle(document.documentElement).getPropertyValue('--route-body').trim().slice(1);

const map3d = new Worker(file.href), send = m => map3d.postMessage(m);
const quit = () => { off(); hero.classList.remove('hero-steer'); map3d.terminate(); };
map3d.onerror = quit;
map3d.onmessage = e => { const m = e.data;
  if(m.off) return quit();
  if(m.ready){ cv.classList.add('scene-on'); ready = true; controls(); }
  if('aim' in m) hero.classList.toggle('hero-steer', m.aim); };
const canvas = cv.transferControlToOffscreen();
map3d.postMessage({cv:canvas, map:map.href, route:[0,2,4].map(i => parseInt(h.slice(i, i+2), 16)/255 || 0), layout:layout(), theme:theme(), run:run(), view:view()}, [canvas]);

const wake = () => send({view:view(), run:run()});
new ResizeObserver(() => send({layout:layout(), view:view()})).observe(hero);
addEventListener('resize', () => send({view:view()}));
if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => send({layout:layout()}));
new IntersectionObserver(e => { visible = e[0].isIntersecting; wake(); }).observe(hero);
new MutationObserver(() => { send({theme:theme()}); setTimeout(() => send({theme:theme()}), 350); }).observe(document.documentElement, {attributes:true, attributeFilter:['data-mode']});
document.addEventListener('visibilitychange', wake);
let due = 0; addEventListener('scroll', () => { if(visible && !due) due = requestAnimationFrame(() => { due = 0; send({view:view()}); }); }, {passive:true});

const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX-r.left, e.clientY-r.top]; };
const over = e => !e.target.closest('a,button,input,form,h1,.sub,.hero-stats');
let moved = null;                                            // at most one message a frame
hero.addEventListener('pointermove', e => { if(!moved) requestAnimationFrame(() => { send({move:moved}); moved = null; }); moved = {at:at(e), over:e.pointerType === 'mouse' && over(e)}; }, {passive:true});
hero.addEventListener('pointerleave', () => { if(moved) moved.over = false; send({leave:1}); });
hero.addEventListener('click', e => { if(over(e) && !paused && !String(getSelection())) send({click:at(e)}); });
const controls = () => { if(btn) btn.hidden = !ready || calm.matches; };   // nothing to pause until there is a map
calm.addEventListener('change', () => { controls(); wake(); });
if(btn) btn.addEventListener('click', () => { paused = !paused; btn.classList.toggle('is-paused', paused); btn.setAttribute('aria-label', paused ? 'Play map animation' : 'Pause map animation'); controls(); wake(); });
}
})();
