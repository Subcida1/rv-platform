/* One compare tool, mounted wherever it applies. RVCompare.load(data, drawings) once, then
 * mount(). The data is assets/data/rv-compare.json. */
(()=>{
let P={},DOCS={};
const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const n=x=>Math.round(x).toLocaleString('en-US'),lb=x=>n(x)+' lb',gal=x=>x+' gal';
const ft=i=>`${Math.floor(i/12)} ft ${i%12} in`,host=u=>{try{return new URL(u).hostname.replace('www.','')}catch{return'the source'}};
const RV={},INDEX=[];
function load(data,drawings){P=drawings;DOCS=data.docs;
for(const [brand,models] of Object.entries(data.all))for(const [model,plans] of Object.entries(models))for(const p of plans){
const [plan,source,type,len,dry,gvwr,cargo,hitch,fresh,gray,black,sleeps,extra]=p,key=[brand,model,plan].join('|');
const name=`${brand} ${model.replace(/ \(\d+\)$/,'')} ${plan}`;
RV[key]={key,brand,model,plan:String(plan),name,source,type,len,dry,gvwr,cargo,hitch,fresh,gray,black,sleeps,...data.facts[brand+'|'+model],...extra};
INDEX.push([key,norm(brand+model+plan)])}}
const search=q=>{const w=q.split(/\s+/).map(norm).filter(Boolean);return w.length?INDEX.filter(([,s])=>w.every(x=>s.includes(x))).slice(0,8).map(([k])=>RV[k]):[]};
const store={get(){try{return JSON.parse(localStorage.getItem('rvtruck'))||{}}catch{return{}}},set(v){try{localStorage.setItem('rvtruck',JSON.stringify(v))}catch{}}};
const TOWED={'travel-trailer':.15,'destination':.15,'tent-camper':.15,'fifth-wheel':.25,'toy-hauler':.25};

/* A first check only. It never says "safe": combined and axle ratings are not entered here. */
function towCheck(r,t){
const out=(s,d,c='')=>({s,d,c});
if(/^class-/.test(r.type))return out('Drives itself','Nothing to tow.');
const camper=r.type==='truck-camper',pct=TOWED[r.type];
if(!camper&&!pct)return out("Can't check",'RV type not listed.');
const worstOf=(x,s)=>Math.max(x||0,...(Array.isArray(s)?s:[]));/* sources differ: check against the heavier */
r={...r,gvwr:worstOf(r.gvwr,r.v?.gvwr_lb)||null,hitch:worstOf(r.hitch,r.v?.hitch_weight_lb)||null};
if(!r.gvwr)return out("Can't check",'Loaded weight not listed.');
const checks=[],missing=[],people=+t.people||0;
if(camper){if(+t.pay)checks.push(['payload',(r.gvwr+people)/t.pay,`${lb(r.gvwr+people)} on ${lb(+t.pay)} payload`]);else missing.push('payload')}
else{const pin=Math.max(r.hitch||0,r.gvwr*pct);
if(+t.tow)checks.push(['towing',r.gvwr/t.tow,`${lb(r.gvwr)} loaded on ${lb(+t.tow)} tow rating`]);else missing.push('tow rating');
if(+t.pay)checks.push(['payload',(pin+people)/t.pay,`about ${lb(pin+people)} on ${lb(+t.pay)} payload`]);else missing.push('payload')}
if(!checks.length)return out('Add your numbers','Type them above.');
const worst=Math.max(...checks.map(c=>c[1])),d=checks.map(c=>`${c[0][0].toUpperCase()+c[0].slice(1)} ${Math.round(c[1]*100)}%: ${c[2]}`).join('. ')+(missing.length?`. Not checked: ${missing.join(', ')}`:'')+'.';
if(worst>1)return out('Over your limit',d,'bad');
if(worst>.8)return out('Over the 80% buffer',d,'warn');
return out(missing.length?'Only partly checked':'Within your numbers',d,missing.length?'':'ok')}

const FIELD={len:'length_in',dry:'dry_weight_lb',gvwr:'gvwr_lb',cargo:'cargo_lb',hitch:'hitch_weight_lb',fresh:'fresh_gal',gray:'gray_gal',black:'black_gal'};
const tick=(r,f,fmt)=>{const s=r?.v?.[FIELD[f]||f];return s==='ok'?'<sup class="cx-ok" title="Two sources agree, at least one from the maker">✓</sup>':s==='dealers'?'<sup class="cx-ok cx-weak" title="Two or more dealers agree">✓</sup>':s?.length?`<small class="cx-diff">Also listed: ${s.map(fmt).join(', ')}</small>`:s?'<small class="cx-diff">Sources differ</small>':''};
const inches=i=>i<12?i+' in':i%12?ft(i):i/12+' ft',num=String,text=x=>esc(x);
/* label, field, format, word when the second is bigger, word when smaller */
const GROUPS=[['Size and sleeping',[['Length','len',ft,'longer','shorter'],['Height','height_in',ft,'taller','shorter'],['Width','width_in',ft,'wider','narrower'],['Inside height','interior_height_in',ft,'taller','shorter'],['Slides','slides',num,'more','fewer'],['Awning','awning_ft',x=>x+' ft','longer','shorter'],['Sleeps','sleeps',num,'more','fewer']]],
['Beds, bath and kitchen',[['Beds','beds',text],['Bunks','bunks',num,'more','fewer'],['Bathroom','bathroom',text],['Kitchen','kitchen',text]]],
['Weight',[['Empty weight','dry',lb,'heavier','lighter'],['Loaded max','gvwr',lb,'heavier','lighter'],['Cargo room','cargo',lb,'more','less'],['Hitch or pin','hitch',lb,'heavier','lighter'],['Combined max','gcwr_lb',lb,'more','less'],['Can tow','tow_rating_lb',lb,'more','less']]],
['Water, propane and fuel',[['Fresh water','fresh',gal,'more','less'],['Gray tank','gray',gal,'more','less'],['Black tank','black',gal,'more','less'],['Gray tanks','gray_tanks',num,'more','fewer'],['Black tanks','black_tanks',num,'more','fewer'],['Propane','propane_lb',lb,'more','less'],['Propane tank','propane_gal',gal,'more','less'],['Fuel','fuel_gal',gal,'more','less']]],
['Power and build',[['Solar','solar_w',x=>n(x)+' W'],['Batteries','batteries',text],['Inverter','inverter_w',x=>n(x)+' W'],['Leveling','leveling',text],['Tires','tires',text],['Construction','construction',text]]],
['Equipment',[['Fridge','refrigerator',text],['Air conditioning','air_conditioner',text],['Water heater','water_heater',text],['Furnace','furnace',text],['Toilet','toilet',text],['Windows','windows',text],['Dual pane windows','dual_pane_windows',text]]]];
const pic=(r,max)=>P[r.type]?`<svg class="bh-rv" style="width:${r.len&&max?r.len/max*100:100}%" viewBox="${P[r.type].v}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${P[r.type].s}</svg>`:'';
/* How the second RV differs from the one on the page. */
/* One plain sentence about the second RV. */
function verdictLine(A,B){const pick=(f,up,down)=>A[f]==null||B[f]==null||A[f]===B[f]?null:B[f]>A[f]?up:down,join=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
const is=[pick('len','longer','shorter'),pick('gvwr','heavier loaded','lighter loaded')].filter(Boolean),has=[pick('cargo','more cargo room','less cargo room'),pick('fresh','more fresh water','less fresh water')].filter(Boolean),bed=pick('sleeps','sleeps more','sleeps fewer');
const parts=[is.length?'is '+join(is):'',has.length?'has '+join(has):'',bed||''].filter(Boolean);
return parts.length?`The <b>${esc(B.plan)}</b> ${join(parts)}.`:''}

window.RVCompare={RV,load,search,towCheck,
/* The floor plans of "brand|line (year)": those of this RV type, or all if none is filed so. */
line:(id,type)=>{const all=Object.values(RV).filter(r=>r.brand+'|'+r.model===id),same=all.filter(r=>r.type===type);return same.length?same:all},
/* Inline spec panel for one RV; picking a second turns it into a comparison. */
mount(el,{a,b,onChange,share:shareUrl}){
let A=RV[a],B=RV[b]||null;const truck=store.get();
el.innerHTML=`<div class="cx">
<div class="cx-pick"><input type="search" autocomplete="off" aria-label="Compare with another RV" placeholder="Compare with any RV"><ul hidden></ul></div>
<div class="cx-head"></div><div class="cx-body"></div>
<details class="cx-tow"><summary>Can my truck tow ${'it'}?</summary><div class="cx-fields">
<label>Tow rating<input inputmode="numeric" placeholder="lb" data-k="tow" value="${esc(truck.tow||'')}"></label>
<label>Payload<input inputmode="numeric" placeholder="lb" data-k="pay" value="${esc(truck.pay||'')}"></label>
<label>People, gear<input inputmode="numeric" placeholder="lb" data-k="people" value="${esc(truck.people||'')}"></label></div><div class="cx-verdicts"></div></details>
<div class="cx-foot"></div></div>`;
const q=s=>el.querySelector(s),inp=q('.cx-pick input'),ul=q('.cx-pick ul'),tow=q('.cx-tow');let hits=[];const open=new Set([0,1,2]);let only=false;
const short=r=>`${esc(r.model.replace(/ \(\d+\)$/,''))} ${esc(r.plan)}`;
function render(){
q('.cx-pick').hidden=!!B;inp.value='';
const max=Math.max(A.len||0,B?.len||0);
q('.cx-head').innerHTML=B?[A,B].map((r,i)=>`<div>${i?'<button type="button" class="cx-x" aria-label="Remove this RV">✕</button>':''}<div class="cx-pic">${pic(r,max)}</div><b>${short(r)}</b><small>${esc(r.brand)}</small></div>`).join(''):'';
const line=B?verdictLine(A,B):'';
q('.cx-body').innerHTML=(B?`${line?`<p class="cx-sum">${line}</p>`:''}<div class="cx-key"><span><mark></mark> bigger number</span><label><input type="checkbox"${only?' checked':''}> Only differences</label></div>`:'')+GROUPS.map(([title,rows],g)=>{let count=0;/* empty groups are skipped */
const h=rows.map(([k,f,fmt])=>{const v=A[f],w=B?.[f];if(v==null&&w==null)return'';
if(B&&only&&v===w)return'';count++;
const words=fmt===text?' words':'',show=(z,other)=>z==null?'<i>Not sourced</i>':!words&&other!=null&&z>other?`<mark>${fmt(z)}</mark>`:fmt(z);
return B?`<div class="cx-row two${words}"><b>${show(v,w)}${tick(A,f,fmt)}</b><span>${k}</span><b>${show(w,v)}${tick(B,f,fmt)}</b></div>`:`<div class="cx-row${words}"><span>${k}</span><b>${show(v)}${tick(A,f,fmt)}</b></div>`}).join('');
return h?`<details class="cx-g" data-g="${g}"${open.has(g)?' open':''}><summary>${title}</summary>${h}</details>`:''}).join('');
const box=q('.cx-key input');if(box)box.onchange=()=>{only=box.checked;render()};
el.querySelectorAll('.cx-g').forEach(d=>d.ontoggle=()=>open[d.open?'add':'delete'](+d.dataset.g));
q('.cx-tow summary').textContent=B?'Can my truck tow these?':'Can my truck tow it?';
q('.cx-verdicts').innerHTML=[A,B].filter(Boolean).map(r=>{const c=towCheck(r,truck);return`<div class="cx-v ${c.c}"><b>${B?esc(r.plan)+': ':''}${c.s}</b><span>${c.d}</span></div>`}).join('')+'<p>A first check, not a go-ahead. Hitch load is the higher of the listed weight and an estimate: 25% of loaded max for fifth wheels and toy haulers, 15% for bumper pull. Check combined and axle ratings too, then weigh it loaded.</p>';
q('.cx-foot').innerHTML=(B&&shareUrl?'<button type="button" class="cx-share">Share</button>':'')+[A,B].filter(Boolean).map(r=>{const d=Object.entries(DOCS[r.brand+'|'+r.model]||{});return d.length?`<div class="cx-docs"><span>${esc(r.brand)} ${esc(r.model.replace(/ \(\d+\)$/,''))}</span>${d.map(([l,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${l} ↗<small>${esc(host(u))}</small></a>`).join('')}</div>`:''}).join('')+`<p><span class="cx-ok">✓</span> two sources agree, at least one from the maker. <span class="cx-ok cx-weak">✓</span> dealers agree. No mark means one source, only spot-checked. Line-wide equipment shows only where listings agree. Figures can come from several listings. One for each: ${[A,B].filter(Boolean).map(r=>`<a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(r.plan)} on ${esc(host(r.source))} ↗</a>`).join(', ')}</p><input class="cx-link" readonly hidden aria-label="Link to this comparison">`;
const sh=q('.cx-share');if(sh)sh.onclick=async()=>{const u=shareUrl(A.key,B.key);try{if(navigator.share)return await navigator.share({title:`${A.name} vs ${B.name}`,url:u});await navigator.clipboard.writeText(u);sh.textContent='Link copied'}catch(e){if(e.name==='AbortError')return;const l=q('.cx-link');l.value=u;l.hidden=false;l.select()}}}
const setB=r=>{B=r;ul.hidden=true;render();(B?q('.cx-x'):inp).focus({preventScroll:true});onChange?.(A.key,B?.key)};
inp.onfocus=()=>{if(inp.value)inp.select()};
inp.oninput=()=>{hits=search(inp.value);ul.hidden=!inp.value.trim();ul.innerHTML=hits.length?hits.map((r,j)=>`<li><button type="button" data-j="${j}">${esc(r.name)}<small>${esc(r.model.match(/\d{4}/)?.[0]||'')}</small></button></li>`).join(''):'<li class="none">No match. Try the maker and floor plan.</li>'};
inp.onkeydown=e=>{if(e.key==='Enter'&&hits[0])setB(hits[0])};
q('.cx-pick').addEventListener('keydown',e=>{const step={ArrowDown:1,ArrowUp:-1}[e.key];if(!step)return;e.preventDefault();
const all=[inp,...ul.querySelectorAll('button')];all[(all.indexOf(document.activeElement)+step+all.length)%all.length].focus()});
ul.onclick=e=>{const t=e.target.closest('button');if(t)setB(hits[t.dataset.j])};
q('.cx-pick').addEventListener('focusout',()=>setTimeout(()=>{if(!q('.cx-pick').contains(document.activeElement)){ul.hidden=true;inp.value=''}},200));
q('.cx-head').onclick=e=>{if(e.target.closest('.cx-x'))setB(null)};
el.querySelectorAll('.cx-fields input').forEach(i=>i.oninput=()=>{truck[i.dataset.k]=i.value.replace(/\D/g,'');store.set(truck);render()});
render();
return{setA(k){A=RV[k];render();onChange?.(A.key,B?.key)}}}};
})();
