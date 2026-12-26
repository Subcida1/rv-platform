const {chromium}=require(process.env.PW);(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const U='http://127.0.0.1:8123/manuals/rv-specs';const D=process.env.OUT+'/';
for(const [n,w,h,m] of [['phone',390,844,true],['small',360,740,true],['desk',1280,900,false]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,isMobile:m,hasTouch:m});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',x=>x.type()==='error'&&errs.push(x.text().slice(0,150)));
 let bytes=0,reqs=0;p.on('response',async r=>{if(r.url().includes('8123')){reqs++;bytes+=+(r.headers()['content-length']||0)}});
 const cdp=await c.newCDPSession(p);if(m){await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6e6/8,uploadThroughput:750e3/8});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})}
 const t=Date.now();await p.goto(U,{waitUntil:'load'});const load=Date.now()-t;
 const perf=await p.evaluate(()=>({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,dcl:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,nodes:document.querySelectorAll('*').length}));
 console.log(n,'load ms',load,JSON.stringify(perf),'req',reqs,'KB',Math.round(bytes/1024),'errs',errs.slice(0,4));
 const ov=()=>p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
 console.log(' overflow',await ov());await p.screenshot({path:D+n+'-top.png'});
 await p.click('#jayco > summary');await p.waitForTimeout(200);await p.screenshot({path:D+n+'-maker.png'});
 await p.click('#jayco-jay-flight > summary');await p.waitForTimeout(200);await p.evaluate(()=>document.querySelector('#jayco-jay-flight').scrollIntoView());await p.waitForTimeout(400);await p.screenshot({path:D+n+'-line.png'});
 console.log(' overflow open',await ov());
 console.log(' table',await p.evaluate(()=>{const l=document.querySelector('#jayco-jay-flight'),s=l.querySelector('.table-scroll'),r=l.querySelector('tbody th'),R=x=>x.getBoundingClientRect();const o={client:s.clientWidth,scroll:s.scrollWidth,nameW:R(r).width,vis:[...l.querySelectorAll('thead th')].filter(t=>R(t).right<=R(s).right+1).map(t=>t.textContent)};s.scrollLeft=300;o.sticky=R(r).left-R(s).left;o.hdrSticky=getComputedStyle(l.querySelector('thead th')).position;return o}));
 await p.waitForTimeout(200);await p.screenshot({path:D+n+'-slid.png'});
 for(const q of ['280bhs','jay flight','grand design 351','bambi','airstream international','keystone cougar','class c','forest river','jayflight','310','coachmen leprechaun','2200 tbh','grey wolf','20 foot','f-150','minnie','AF-295RK','295rk','flagstaff']){
  const t0=Date.now();await p.fill('#man-q',q);await p.waitForTimeout(350);
  console.log('  ?',q,'=>',await p.textContent('#man-status'),'| open lines',await p.evaluate(()=>document.querySelectorAll('.rs-line[open]:not([hidden])').length),'open makers',await p.evaluate(()=>document.querySelectorAll('.js-maker[open]:not([hidden])').length));
  if(['280bhs','keystone cougar','forest river'].includes(q)){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:D+n+'-q-'+q.replace(/ /g,'_')+'.png'})}
 }
 await p.fill('#man-q','');await p.waitForTimeout(300);await p.click('.chip[data-type="class-b"]');await p.waitForTimeout(200);console.log(' chip class-b',await p.textContent('#man-status'));await p.click('.chip[data-type=""]');
 // tap sizes with all open
 console.log(' small targets',await p.evaluate(()=>{document.querySelectorAll('#rs-list details').forEach(d=>d.open=true);const o={};document.querySelectorAll('main a,main button,main summary,main input,.sec a,.sec button,.sec summary,.sec input').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.height<44){const k=e.tagName+'.'+e.className+' h'+Math.round(r.height);(o[k]=o[k]||[]).push(e.textContent.slice(0,25))}});return Object.entries(o).map(([k,v])=>k+' x'+v.length+' '+v.slice(0,3))}));
 console.log(' overflow all open',await ov());
 const p2=await c.newPage();await p2.goto(U+'#coachmen');await p2.waitForTimeout(500);console.log(' hash',await p2.evaluate(()=>[document.querySelector('#coachmen').open,document.querySelector('#coachmen').getBoundingClientRect().top,(document.querySelector('header')||{}).offsetHeight]));await p2.screenshot({path:D+n+'-hash.png'});
 await p2.goto('http://127.0.0.1:8123/manuals/forest-river');await p2.waitForTimeout(400);await p2.evaluate(()=>[...document.querySelectorAll('h2')].find(h=>/Length, weight/.test(h.textContent)).scrollIntoView({block:'center'}));await p2.waitForTimeout(200);await p2.screenshot({path:D+n+'-fr.png'});
 await c.close()}
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
