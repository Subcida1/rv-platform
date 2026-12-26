const {chromium}=require(process.env.PW);(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const U='http://127.0.0.1:8123/manuals/rv-specs';
for(const [n,w,h,m] of [['phone',390,844,true],['small',360,640,true],['landscape',844,390,true],['desk',1280,900,false]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,isMobile:m,hasTouch:m});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(U,{waitUntil:'load'});
 const ov=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 console.log('==',n,'overflow',await ov());
 await p.click('#jayco > summary');await p.click('#jayco-jay-flight > summary');await p.waitForTimeout(200);
 console.log(JSON.stringify(await p.evaluate(async()=>{const l=document.querySelector('#jayco-jay-flight'),s=l.querySelector('.table-scroll'),R=x=>x.getBoundingClientRect(),sl=ms=>new Promise(r=>setTimeout(r,ms));
  s.scrollIntoView({block:'center'});await sl(300);const o={box:[s.clientWidth,s.clientHeight,s.scrollWidth,s.scrollHeight],innerH:innerHeight};
  s.scrollTop=500;s.scrollLeft=200;await sl(200);const t=R(s),hd=[...l.querySelectorAll('thead th')],nm=[...l.querySelectorAll('tbody th')].find(x=>R(x).top>t.top+R(hd[0]).height+20);
  o.headTopOffset=hd.map(x=>Math.round(R(x).top-t.top)).filter((v,i,a)=>a.indexOf(v)===i);o.headH=Math.round(R(hd[0]).height);o.nameLeft=Math.round(R(nm).left-t.left);
  const at=(x,y)=>{const e=document.elementFromPoint(x,y)?.closest('th,td');return e?e.tagName+(e.closest('thead')?':head ':':body ')+e.textContent.slice(0,16):null};
  o.corner=at(t.left+20,t.top+o.headH/2);o.headMid=at(t.left+t.width*0.6,t.top+o.headH/2);o.nameHit=at(t.left+20,R(nm).top+20);
  o.bg=[getComputedStyle(hd[1]).backgroundColor,getComputedStyle(hd[0]).backgroundColor,getComputedStyle(nm).backgroundColor];
  o.siteHeader=[...document.querySelectorAll('header,nav,.nav,#site-nav *')].filter(e=>['sticky','fixed'].includes(getComputedStyle(e).position)&&R(e).height).map(e=>e.className+':'+Math.round(R(e).height)).slice(0,4);
  o.rowH=Math.min(...[...l.querySelectorAll('tbody tr')].map(x=>R(x).height));o.nameW=Math.round(R(nm).width);return o})));
 // finger/wheel scroll passes on to the page at the end of the box
 if(!m){await p.evaluate(()=>{const s=document.querySelector('#jayco-jay-flight .table-scroll');s.scrollTop=1e5});const y0=await p.evaluate(()=>scrollY);const bx=await p.locator('#jayco-jay-flight .table-scroll').boundingBox();await p.mouse.move(bx.x+200,bx.y+100);await p.mouse.wheel(0,400);await p.waitForTimeout(400);console.log('page scrolls past box end',await p.evaluate(()=>scrollY)-y0)}
 else{const cd=await c.newCDPSession(p);const sw=async()=>{const bx=await p.locator('#jayco-jay-flight .table-scroll').boundingBox();const y=Math.min(h-20,Math.max(150,bx.y+bx.height*0.8));await cd.send('Input.synthesizeScrollGesture',{x:Math.round(w/2),y:Math.round(y),yDistance:-250,speed:1200,gestureSourceType:'touch'});await p.waitForTimeout(150);return p.evaluate(()=>[Math.round(document.querySelector('#jayco-jay-flight .table-scroll').scrollTop),Math.round(scrollY)])};
  await p.evaluate(()=>{document.querySelector('#jayco-jay-flight .table-scroll').scrollTop=0;document.querySelector('#jayco-jay-flight .table-scroll').scrollIntoView({block:'center'})});await p.waitForTimeout(300);const r=[];for(let i=0;i<8;i++)r.push(await sw());console.log('swipes up [box,page]',JSON.stringify(r))}
 for(const q of ['class a','class b','class c','jayflight','jay-flight','forest river','grey wolf','280bhs','2200tbh','jay f','model g','thor','winnebago','c']){await p.fill('#man-q',q);await p.waitForTimeout(220);console.log(' ?',q,'=>',(await p.textContent('#man-status')).slice(0,170),'|',await p.evaluate(()=>[...new Set([...document.querySelectorAll('.rs-line:not([hidden])')].map(l=>l.dataset.t))].join(',')))}
 await p.fill('#man-q','280bhs');await p.waitForTimeout(250);console.log(' overflow in search',await ov());
 await p.fill('#man-q','');await p.waitForTimeout(200);await p.evaluate(()=>document.querySelectorAll('#rs-list details').forEach(d=>d.open=true));
 console.log(' all open overflow',await ov(),'small taps in list',await p.evaluate(()=>[...document.querySelectorAll('#rs-list a,#rs-list summary')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<43.5}).length),'errs',errs);
 await c.close()}
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
