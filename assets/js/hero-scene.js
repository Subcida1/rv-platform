/* OriginRV hero map, the page half. The map itself is drawn by hero-worker.js in a
 * background thread, so it cannot slow the page. This file starts it once the
 * page has finished loading, then only places labels and passes on clicks.
 *
 *  - Point at the map to see where the arrow would go. Click or tap to send it.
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
/* Labels are for sighted pointer users; everyone else reaches the same pages through the directory link below. */
const el = (t, c, par) => { const e = document.createElement(t); e.className = c; par.appendChild(e); return e; };
const tag = el('a', 'hero-tag', hero), tagName = el('b', '', tag), tagLink = el('span', '', tag), goTag = el('div', 'hero-go', hero), hint = el('div', 'hero-hint', hero);
for(const e of [tag, goTag, hint]) e.setAttribute('aria-hidden', 'true');
tag.tabIndex = -1; hint.textContent = matchMedia('(hover:none)').matches ? 'Tap the map to steer' : 'Click the map to steer'; hint.hidden = true;

let W = 1, foot = 0, textEnd = 0, stripEnd = 0, colL = 0, colR = 0, paused = false, visible = true, ready = false, shown = null;
/* where the open strip and the text are */
function layout(){
  const box = e => e.getBoundingClientRect(), r = box(hero), a = box($('h1')), b = box($('.sub')), f = box($('.js-search-form')), door = box($('.hero-door')), stats = $('.hero-stats');
  W = Math.max(1, r.width); const H = Math.max(1, r.height), l = Math.min(a.left, b.left) - r.left, w = Math.max(a.width, b.width), top = Math.min(a.top - r.top, 0) - 40;
  textEnd = b.bottom - r.top; stripEnd = f.top - r.top; foot = (stats ? box(stats).top - r.top : H) + 6;
  colL = Math.min(l, door.left - r.left); colR = Math.max(l + w, door.right - r.left);
  if(btn) btn.style.top = W < 1181 ? (textEnd + 10) + 'px' : '';   /* on small screens it would sit on the headline */
  hint.style.top = W < 1181 ? (textEnd + 14) + 'px' : '';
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
  if(m.went) hint.classList.add('is-done');
  if(m.stop){ place(m.stop); aimed(m.aim); } };
const canvas = cv.transferControlToOffscreen();
map3d.postMessage({cv:canvas, map:map.href, route:[0,2,4].map(i => parseInt(h.slice(i, i+2), 16)/255 || 0), layout:layout(), theme:theme(), run:run(), view:view()}, [canvas]);

/* the name beside the stop: only on open map, never over text or cards */
function open(x, y, w, h){
  if(x < 6 || x+w > W-6 || y-h/2 < 6 || y+h/2 > foot) return false;
  return (y-h/2 > textEnd+2 && y+h/2 < stripEnd-2) || x+w < colL-10 || x > colR+10;
}
function place(o){
  const small = W < 600, key = o.name + o.here + small;
  if(shown !== key){ shown = key; tagName.textContent = o.name || ''; tagLink.textContent = o.state ? (small ? 'Find RV service' : 'Find RV service in ' + o.state) : '';
    o.slug ? tag.setAttribute('href', 'directory/' + o.slug) : tag.removeAttribute('href'); tag.classList.toggle('is-here', o.here); }
  const x = o.x + 1.7*o.scr; let y = o.y - .9*o.scr;
  tag.style.maxWidth = small ? Math.max(120, W-x-8).toFixed(0) + 'px' : '';
  const w = tag.offsetWidth, h = tag.offsetHeight;
  if(btn && !btn.hidden && W < 1181 && x + w > btn.offsetLeft - 4 && y < stripEnd) y = Math.max(y, btn.offsetTop + btn.offsetHeight + 4 + h/2);   // keep clear of the pause button
  tag.style.transform = 'translate(' + x + 'px,' + y + 'px) translateY(-50%)';
  tag.classList.toggle('pin-on', !!o.name && o.show && open(x, y, w, h));
}
function aimed(a){
  hero.classList.toggle('hero-steer', !!a); goTag.classList.toggle('pin-on', !!a); if(!a) return;
  if(goTag.textContent !== a.name) goTag.textContent = a.name;
  const w = goTag.offsetWidth; goTag.style.transform = 'translate(' + Math.min(Math.max(a.x - w/2, 8), W-w-8) + 'px,' + (a.y+16) + 'px)';
}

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
const controls = () => { if(btn) btn.hidden = !ready || calm.matches; hint.hidden = !ready || calm.matches || paused; };   // nothing to steer until there is a map
calm.addEventListener('change', () => { controls(); wake(); });
if(btn) btn.addEventListener('click', () => { paused = !paused; btn.classList.toggle('is-paused', paused); btn.setAttribute('aria-label', paused ? 'Play map animation' : 'Pause map animation'); controls(); wake(); });
}
})();
