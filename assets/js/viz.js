/* OriginRV . pictures for the calculators (tire pressure, fuel, snow, watts, loan, tire date).
   One set of drawings, plus the wiring every one of those pages shares:
     <input type="range" data-for="ID">     a slider that moves the number box with that id
     <button data-set="ID" data-v="VALUE">  a choice that fills the hidden input with that id
     #vz-ex[data-ex="..."]                  the "example numbers" line: it names what is still the example
     #vz-bar, #vz-live                      the answer, repeated at the foot of a phone and to a screen reader
   The arithmetic stays in each tool's own file. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(x) ? x : 0; }
  function f(v, d) { return Number(v).toLocaleString('en-US', { maximumFractionDigits: d || 0 }); }
  function usd(v) { return '$' + f(Math.round(v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  /* The answer: a small label, the big figure, its unit. A figure made of words is set smaller. */
  function top(label, value, unit, words) {
    return '<div class="sz-num"><p>' + label + '</p><b' + (words ? ' class="words"' : '') + '>' + value + '</b>' + (unit ? ' <span>' + unit + '</span>' : '') + '</div>';
  }
  function say(cls, head, text) { return '<p class="sp-say ' + cls + '"><b>' + head + '</b>' + (text || '') + '</p>'; }

  /* ---- drawings: one plain side view, facing right ---- */
  function wh(x,y,r){return '<circle class="rvt" cx="'+x+'" cy="'+y+'" r="'+r+'"/><circle class="rvh" cx="'+x+'" cy="'+y+'" r="'+r*.48+'"/>'}
  function win(x,y,w,h){return '<rect class="rvg" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="4"/>'}
  var TRUCK='<path class="rvb" d="M150 72h38l10-22h26l12 21 16 4q3 1 3 5v13h-105z"/><path class="rvg" d="M194 69l7-14h8v14zM213 55h9l8 14h-17z"/>'+wh(172,94,10)+wh(234,94,10);
  var RV={
   trailer:'<path class="rvl" d="M118 86h36"/><path class="rvb" d="M6 28q0-8 8-8h92q14 6 14 30v28q0 8-8 8H14q-8 0-8-8z"/><path class="rvs" d="M7 62h113v9H7z"/>'+win(16,32,26,18)+win(50,32,18,18)+'<rect class="rvb" x="78" y="30" width="18" height="50" rx="3"/>'+wh(50,94,9)+wh(71,94,9)+TRUCK,
   fifth:'<path class="rvb" d="M6 26q0-8 8-8h136q22 4 24 34l-4 12h-42v14q0 8-8 8H14q-8 0-8-8z"/><path class="rvs" d="M7 60h121v9H7z"/><path class="rvl" d="M160 64v10"/>'+win(16,30,26,18)+win(50,30,18,18)+win(136,30,20,14)+'<rect class="rvb" x="82" y="28" width="18" height="52" rx="3"/>'+wh(50,94,9)+wh(71,94,9)+TRUCK,
   a:'<path class="rvb" d="M22 24q0-10 10-10h174q18 0 22 18l8 44q2 14-10 14H32q-10 0-10-10z"/><path class="rvs" d="M23 62h211l2 10H23z"/><path class="rvg" d="M200 24h8q8 0 11 10l6 22h-25z"/>'+win(38,28,34,20)+win(82,28,24,20)+win(150,28,30,20)+'<rect class="rvb" x="118" y="26" width="20" height="58" rx="3"/>'+wh(66,92,12)+wh(196,92,12),
   c:'<path class="rvb" d="M20 26q0-10 10-10h160q22 0 24 26v8h-32l14 22 28 6q8 2 8 10v2H30q-10 0-10-10z"/><path class="rvs" d="M21 62h166l8 10H21z"/><path class="rvg" d="M170 54h10l11 18h-21z"/>'+win(36,30,32,18)+win(78,30,22,18)+win(178,26,22,12)+'<rect class="rvb" x="116" y="28" width="20" height="56" rx="3"/>'+wh(66,92,12)+wh(200,92,12),
   b:'<path class="rvb" d="M34 34q0-14 14-14h112q16 0 26 16l12 20 24 6q8 2 8 12v14H44q-10 0-10-10z"/><path class="rvs" d="M35 62h188v8H35z"/><path class="rvg" d="M150 30h10q10 0 16 10l9 16h-35z"/>'+win(48,30,34,20)+win(92,30,34,20)+wh(72,90,12)+wh(196,90,12),
   bus:'<path class="rvb" d="M16 28q0-10 10-10h152q10 0 12 10l4 24 32 5q12 2 12 13v18H26q-10 0-10-10z"/><path class="rvs" d="M17 62h177l42 2v8H17z"/><path class="rvg" d="M170 26h8q5 0 6 5l4 21h-18z"/>'+win(28,28,28,20)+win(63,28,28,20)+win(98,28,28,20)+win(133,28,28,20)+wh(62,90,12)+wh(204,90,12)};
  function rv(t,cls){return '<svg'+(cls?' class="'+cls+'"':'')+' viewBox="0 4 260 102" aria-hidden="true">'+RV[t]+'</svg>'}
  var PUMP='<svg viewBox="0 0 34 46" aria-hidden="true"><rect x="3" y="3" width="19" height="40" rx="3" fill="var(--bt-red)"/><rect x="7" y="8" width="11" height="10" rx="1" fill="#fff"/><path d="M22 20h4q3 0 3 3v11q0 3-3 3" fill="none" stroke="var(--text)" stroke-width="2.5"/><path d="M1 44h24" stroke="var(--text)" stroke-width="3"/></svg>';
  var FLAG='<svg viewBox="0 0 34 56" aria-hidden="true"><path d="M5 56V4" stroke="var(--text)" stroke-width="3"/><path d="M6 5h26l-7 9 7 9H6z" fill="var(--brand)"/></svg>';
  /* A slice of tire with words molded on it. */
  function sidewall(id,words){return '<svg class="vz-side" viewBox="0 0 460 190" aria-hidden="true"><defs><path id="'+id+'" d="M58 200A172 136 0 0 1 402 200"/></defs><path d="M2 190A232 214 0 0 1 458 190z" fill="var(--vz-tire)" stroke="var(--text)" stroke-width="2"/><path d="M12 176A226 200 0 0 1 448 176" fill="none" stroke="#6b7985" stroke-width="7" stroke-dasharray="13 8"/><path d="M116 190A114 92 0 0 1 344 190z" fill="#c5ced3" stroke="#0f172a" stroke-width="2"/><path d="M168 190A62 46 0 0 1 292 190z" fill="#8b979f"/><text class="on-tire" font-size="28" text-anchor="middle"><textPath href="#'+id+'" startOffset="50%">'+words+'</textPath></text></svg>'}
  /* A trailer with this many inches on the roof. */
  function pic(d){var h=clamp(d,0,60)*1.25,y=108,x1=34,x2=300,s='';
   /* The drift sits on the roof: both ends finish on the roof's own corners, never past the walls. */
   if(h>0){var t=y-h,c=Math.min(h,14),a=x1+3+c,b=x2-12-c,w=Math.min(1,h/10),p='M35 111Q35 '+t+' '+a+' '+t;
    for(var i=1;i<=6;i++){var x=a+(b-a)*i/6;p+=' S '+(x-(b-a)/12)+' '+(t-(i%2?2:-2)*w)+' '+x+' '+t}
    p+='Q295 '+t+' 295 114Q292 108 286 108H42Q37 108 35 111';
    s='<path d="'+p+'z" fill="var(--vz-snow)" stroke="var(--text)" stroke-width="2" stroke-linejoin="round"/><path d="M322 '+y+'V'+(y-h)+'M315 '+y+'h14M315 '+(y-h)+'h14" stroke="var(--text)" stroke-width="2.5"/><text x="342" y="'+(y-h/2+5)+'">'+f(d,1)+' in</text>'}
   return '<svg class="vz-snow" viewBox="0 30 400 214" role="img" aria-label="RV with '+f(d,1)+' inches of snow on the roof"><path d="M0 226q90-9 200-3t200-1v22H0z" fill="var(--vz-snow)"/>'+s+
   '<path class="rvl" d="M300 204h46v14"/><path class="rvb" d="M32 118q0-10 10-10h246q16 10 18 50v36q0 12-12 12H44q-12 0-12-12z"/><path class="rvs" d="M33 164h272v14H33z"/>'+win(52,126,52,28)+win(116,126,34,28)+win(224,126,40,28)+'<rect class="rvb" x="168" y="122" width="34" height="78" rx="4"/>'+win(175,130,20,24)+wh(112,212,16)+wh(150,212,16)+'</svg>'}

  /* ---- which numbers are still the example the page opened on ----
     data-ex="ID:name, ID:name:OTHER". An entry counts only while it is part of the answer: its box is on
     the page, and OTHER, the box that overrides it, is blank. */
  var left = null, all = 0, opening = '';
  function exList() {
    var ex = $('vz-ex');
    if (!left) {
      left = ((ex && ex.getAttribute('data-ex')) || '').split(',').filter(Boolean).map(function (x) { var p = x.split(':'); return { id: p[0], name: p[1], over: p[2] }; });
      all = left.length; opening = ex ? ex.textContent : '';
    }
    return left;
  }
  function isExample(id) { return exList().some(function (x) { return x.id === id; }); }
  function mine(id) { left = exList().filter(function (x) { return x.id !== id; }); }
  /* '' when every number in the answer is the reader's, else the words that go in front of it. */
  function label() {
    var ex = $('vz-ex'), tire = $('tpl-ex');
    if (tire) return tire.hidden ? '' : 'Example. ';
    if (!ex) return '';
    var names = exList().filter(function (x) { return !(x.over && n($(x.over).value) > 0) && !$(x.id).closest('[hidden]'); }).map(function (x) { return x.name; });
    var whole = left.length === all && names.length === all, last = names.pop();
    ex.hidden = !last;
    ex.textContent = whole ? opening : 'Still example numbers: ' + (names.length ? names.join(', ') + ' and ' : '') + last + '.';
    return !last ? '' : whole ? 'Example. ' : 'Part example. ';
  }

  /* ---- the sticky bar and the screen reader line carry the same words, and say so when it is an example ---- */
  function done(cls, text, value) {
    var bar = $('vz-bar'), live = $('vz-live'), ex = label();
    if (value) text = ex + text;
    if (bar) { bar.className = 'sz-bar ' + cls; bar.innerHTML = '<span>' + text + '</span><b>' + (value || '') + '</b>'; }
    if (live) live.textContent = (value ? value + '. ' : '') + text;
  }
  /* Counted once the reader has changed something: the page opens on an example, and that is not a result. */
  var touched = false, counted = false;
  function track(tool) {
    if (!touched || counted || !window.RV || !window.RV.track) return;
    counted = true;
    window.RV.track('tool_result', { tool: tool, page: location.pathname });
  }
  var tapped = null;
  function sync() {
    document.querySelectorAll('.vz [data-for]').forEach(function (s) { var t = $(s.getAttribute('data-for')); if (t && s !== document.activeElement) s.value = n(t.value); });
    var lit = {};   // one button per box: two appliances can share a wattage, and only the tapped one lights
    document.querySelectorAll('.vz [data-set]').forEach(function (b) {
      var id = b.getAttribute('data-set'), t = $(id), v = b.getAttribute('data-v');
      b.setAttribute('aria-pressed', 'false');
      if (t && (t.value === v || (t.value !== '' && n(t.value) === +v)) && (!lit[id] || b === tapped)) lit[id] = b;
    });
    Object.keys(lit).forEach(function (id) { lit[id].setAttribute('aria-pressed', 'true'); });
  }
  function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
  function wire() {
    var root = document.querySelector('.vz');
    if (!root) return;
    root.addEventListener('input', function (e) {
      touched = true;
      var to = e.target.getAttribute('data-for');
      mine(to || e.target.id);
      if (to) { e.stopPropagation(); $(to).value = e.target.value; fire($(to), 'input'); }
    }, true);
    root.addEventListener('change', function (e) { touched = true; if (e.target.getAttribute('data-for')) e.stopPropagation(); else mine(e.target.id); }, true);
    root.addEventListener('input', sync);
    root.addEventListener('change', sync);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'vz-bar') { $('vz-top').scrollIntoView({ block: 'start' }); $('vz-top').focus({ preventScroll: true }); return; }
      var id = b.getAttribute('data-set');
      if (!id) return;
      var v = b.getAttribute('data-v');
      tapped = b;
      $(id).value = v;
      fire($(id), $(id).type === 'hidden' ? 'change' : 'input');
      if (!b.isConnected) { b = root.querySelector('[data-set="' + id + '"][data-v="' + v + '"]'); if (b) b.focus({ preventScroll: true }); }
    });
    sync();
    if (window.IntersectionObserver && $('vz-bar')) {
      var seen = {}, eye = new window.IntersectionObserver(function (es) {
        es.forEach(function (x) { seen[x.target.id] = x.isIntersecting; });
        $('vz-bar').hidden = seen['vz-top'] || !seen.vz;
      });
      eye.observe(root); eye.observe($('vz-top'));
    }
  }
  if (document.addEventListener) document.addEventListener('DOMContentLoaded', wire);

  window.RVViz = { n: n, f: f, usd: usd, esc: esc, clamp: clamp, top: top, say: say, rv: rv, PUMP: PUMP, FLAG: FLAG,
    sidewall: sidewall, snow: pic, done: done, track: track, sync: sync, mine: mine, isExample: isExample };
})();
