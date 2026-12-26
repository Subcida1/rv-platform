const {chromium}=require(process.env.PW);(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const [w,h] of [[390,844],[844,390]]){
const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,isMobile:true,hasTouch:true});const p=await c.newPage();const cd=await c.newCDPSession(p);
await p.goto('http://127.0.0.1:8123/manuals/rv-specs',{waitUntil:'load'});
await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto'});
const S='#jayco-jay-flight .table-scroll';
const swipe=async(x,y,dx,dy)=>{const t=(type,pts)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:pts});await t('touchStart',[{x,y}]);for(let i=1;i<=12;i++){await t('touchMove',[{x:x+dx*i/12,y:y+dy*i/12}]);await p.waitForTimeout(16)}await t('touchEnd',[]);await p.waitForTimeout(500)};
const pos=()=>p.evaluate(S=>{const e=document.querySelector(S);return {box:Math.round(e.scrollTop),side:Math.round(e.scrollLeft),page:Math.round(scrollY)}},S);
await swipe(w/2,h*0.8,0,-150);console.log(w,'control, page swipe',JSON.stringify(await pos()));
await p.click('#jayco > summary');await p.click('#jayco-jay-flight > summary');await p.waitForTimeout(300);
await p.evaluate(S=>document.querySelector(S).scrollIntoView({block:'center'}),S);await p.waitForTimeout(400);
const bb=await p.locator(S).boundingBox();console.log(w,'box',JSON.stringify(bb));const cy=Math.max(100,Math.min(h-20,bb.y+bb.height*0.8));
console.log(w,'start',JSON.stringify(await pos()));await swipe(w*0.8,cy,-150,0);console.log(w,'sideways',JSON.stringify(await pos()));
const r=[];for(let i=0;i<8;i++){await swipe(w*0.6,cy,0,-Math.min(200,bb.height*0.5));r.push(await pos())}console.log(w,'up swipes',JSON.stringify(r));
await c.close()}
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
