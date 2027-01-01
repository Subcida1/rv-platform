// Mockup math: rough rates taken from Sim's boondock calculator. Not sourced yet.
const S={}, NAMES={fresh:'Fresh Water',gray:'Gray Tank',black:'Black Tank',battery:'Battery',propane:'Propane'};
const FIELDS={
 crew:{t:'Who Is Camping',f:[['people','People','num'],['pets','Pets','num']]},
 fresh:{t:'Fresh Water',f:[['ft','Fresh tank (gallons)','num'],['shower','Showers','pick',[['0','None'],['2','Quick'],['5','Normal']]]]},
 gray:{t:'Gray Tank',f:[['gt','Gray tank (gallons)','num']]},
 black:{t:'Black Tank',f:[['bt','Black tank (gallons)','num']]},
 battery:{t:'Battery And Solar',f:[['ah','Battery bank (Ah at 12 volts)','num'],['chem','Battery type','pick',[['0.5','Lead-Acid'],['0.9','Lithium']]],['use','Power use','pick',[['800','Light'],['1400','Typical'],['2500','Heavy']]],['solar','Solar panels (watts)','num'],['sun','Sky','pick',[['5','Sunny'],['3','Mixed'],['1.5','Cloudy Or Shade']]]]},
 propane:{t:'Propane',f:[['lb','Propane aboard (pounds)','num'],['cold','Nights','pick',[['0','Warm'],['1.5','Chilly'],['4','Freezing']]]]}};
const DEF={shower:'2',chem:'0.5',use:'1400',sun:'3',cold:'0'};
Object.assign(S,DEF);
const EX={people:2,pets:1,ft:50,gt:35,bt:30,ah:200,solar:200,lb:40,cold:'1.5'};
function run(){
 const p=+S.people||0,pets=+S.pets||0; if(!p)return [];
 const sh=p*(+S.shower)*1.8, dish=1.1*p;
 const out=[], add=(k,have,per)=>{if(have>0&&per!==null)out.push({k,days:per>0?have/per:Infinity})};
 add('fresh',+S.ft,0.85*p+0.35*pets+sh+dish+0.45*p);
 add('gray',+S.gt,sh+dish);
 add('black',+S.bt,0.95*p);
 add('battery',(+S.ah||0)*12*+S.chem,+S.use-(+S.solar||0)*+S.sun*0.7);
 add('propane',+S.lb,0.25+0.08*p+(+S.shower?0.12*p:0)+ +S.cold);
 return out.sort((a,b)=>a.days-b.days);
}
const fmt=d=>d>=30?'30+ days':d<1?'Under 1 day':(Math.floor(d)+(Math.floor(d)===1?' day':' days'));
function field([k,label,type,opts]){
 return `<label for="${k}">${label}</label>`+(type==='num'
  ?`<input id="${k}" data-k="${k}" type="number" min="0" inputmode="decimal" value="${S[k]??''}">`
  :`<div class="chips" id="${k}">`+opts.map(([v,n])=>`<button data-k="${k}" data-v="${v}" aria-pressed="${S[k]===v}">${n}</button>`).join('')+'</div>');
}
const group=k=>`<section class="card"><h2>${FIELDS[k].t}</h2>${FIELDS[k].f.map(field).join('')}</section>`;
function wire(render,draw){
 document.addEventListener('input',e=>{if(e.target.dataset.k){S[e.target.dataset.k]=e.target.value;render()}});
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='ex'){Object.assign(S,EX);draw()} else if(b.dataset.v!==undefined){S[b.dataset.k]=b.dataset.v;b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));render()}});
 if(location.hash==='#example')Object.assign(S,EX); draw();
}
