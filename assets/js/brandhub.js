/* The Forest River manual finder. The data is in assets/js/brandhub-data.js, written by
 * scripts/build-brand-hub.py. Without this script the full model list and the latest
 * recalls are still in the HTML. */
(function () {
'use strict';
const $=i=>document.getElementById(i);
// Hide a recall list nobody has refreshed: an old list reads as an all-clear. This runs
// before anything that needs the data file, and an unreadable date counts as old.
const list0=$('bh-recalls');
const age=list0?(Date.now()-new Date(list0.getAttribute('data-checked')+'T12:00'))/864e5:NaN;
const stale=!(age<=14);
if(stale&&list0){list0.hidden=true;$('bh-stale').hidden=false;}
const D=window.BRANDHUB;
if (!D || !$('bh-finder')) return;
// Side views. Units are inches for the dimension-built ones; photo pixels for the traced ones. Front faces right.
const K='#20282f',CH='#39434b',GR='#8b979f',SI='#c5ced3',LN='#5b6a73',GL='#233038',RIM='#cdd5da',W='var(--body)',TL='var(--ac,var(--brand))',GD='var(--gold)';
const p=(d,f=W,s=LN,x='')=>`<path d="${d}" fill="${f}" stroke="${s}" ${x}/>`;
const q=(d,f)=>`<path d="${d}" fill="${f}"/>`;
const l=(d,s=LN,w=1,x='')=>`<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" ${x}/>`;
const b=(x,y,w,h,f=W,r=0,s=LN,x2='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" ${x2}/>`;
const c=(x,y,r,f,s='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}"/>`;
const gl=(x,y,w,h,r=2)=>b(x,y,w,h,GL,r,K)+q(`M${x+w*.58} ${y+1}h${w*.14}l${-w*.22} ${h-2}h${-w*.14}z`,'#ffffff1f')+l(`M${x+w/2} ${y}v${h}`,'#11181d');
const wheel=(x,y,r,n=8)=>c(x,y,r,'#10161b')+c(x,y,r*.82,'none','#2f383f')+c(x,y,r*.6,RIM,LN)+[...Array(n)].map((_,i)=>c((x+Math.cos(i*6.283/n)*r*.42).toFixed(1),(y+Math.sin(i*6.283/n)*r*.42).toFixed(1),r*.07,CH)).join('')+c(x,y,r*.2,GR,LN);
const jack=(x,y,g)=>l(`M${x} ${y}V${g-2}`,CH,2.5)+b(x-4,g-3,8,3,CH,0,'none');
const ac=(x,y,w,h=9)=>p(`M${x} ${y}l3 ${-h+2}q1 -2 4 -2h${w-16}q4 0 6 3l3 ${h-1}z`,SI)+l(`M${x+8} ${y-h+4}h${w*.45}M${x+8} ${y-h+6.5}h${w*.45}`,LN);
const rail=(x1,x2,y)=>b(x1,y,x2-x1,3,CH,1,'none')+b(x1-1,y,3,7,CH,0,'none')+b(x2-2,y,3,7,CH,0,'none');
const vent=(x,y,w,h)=>b(x,y,w,h,'none',1,LN)+l([...Array(3)].map((_,i)=>`M${x+2} ${y+h*(i+1)/4}h${w-4}`).join(''),LN);
const hatch=(x,y,w,h,f='none')=>b(x,y,w,h,f,2,LN)+b(x+w-5,y+h/2-1,3,2,CH,0,'none');
const mk=(x,y)=>b(x,y,4,2.5,'#e8a33d',1,'none');
const steps=(x,y,w)=>[0,1,2].map(i=>b(x-i,y+i*7,w+i*2,2,CH,0,'none')).join('')+l(`M${x+2} ${y}l-2 16M${x+w-2} ${y}l2 16`,CH,1.5);
const tongue=(x,len,y,g)=>l(`M${x-14} ${y-2}L${x+len} ${y+8}H${x+len+5}`,CH,4)+b(x+11,y-26,15,29,K,6,GR)+b(x+15,y-30,7,4,CH,1,'none')+jack(x+len-7,y+2,g)+c(x+len+4,y+8,2.5,CH);
const door=(x,y,h,w=27)=>b(x,y,w,h,W,2,CH)+gl(x+6,y+7,w-12,h*.3,3)+b(x+w-7,y+h*.52,3,8,CH,1,'none')+l(`M${x-4} ${y+h*.3}v${h*.4}`,CH,2);

const P={};
// Travel trailer, Flagstaff Micro Lite: 23'9" overall, 10'11" tall.
{const body='M8 38Q8 33 13 33H214C232 34 243 46 247 62C251 80 252 100 248 118L240 132Q238 136 232 136H11Q8 136 8 133Z';
P['travel-trailer']={v:'0 14 300 151',s:ac(62,33,42,12)+ac(150,33,26,6)+b(182,28,12,5,SI)
+tongue(240,46,129,163)+p(body)
+q('M8 121H246L240 132Q238 136 232 136H11Q8 136 8 133Z',K)+q('M214 118H249L240 132Q238 136 232 136H214Z',CH)+l('M218 122l26 0M218 127h22',GR)
+q('M8 88H212V92H8ZM8 96H180V98H8Z',CH)+q('M70 121L112 74H134L92 121Z',TL)+q('M60 121L72 107H86L74 121Z',TL)+l('M96 121L137 74H146L105 121Z',CH)+l('M8 101H62M104 101H212',GD)
+p('M224 45C236 49 243 58 246 72Q248 82 246 88L232 84Q224 68 224 45Z',GL,K)+q('M230 52Q238 60 241 76L236 75Q232 62 230 52Z','#ffffff1f')
+l('M212 33Q204 85 214 136',LN)+rail(22,196,37)+gl(32,58,33,24)+gl(72,62,18,17)+gl(182,52,15,42,4)+door(146,48,82)+steps(147,138,25)
+hatch(192,104,27,19,W)+hatch(16,104,20,14)+vent(116,126,16,8)+l('M8 45H212',LN)
+b(12,136,40,3,CH,0,'none')+jack(22,139,163)+jack(214,136,163)
+p('M76 136q0-18 19-18t19 18Z',K,'none')+p('M108 136q0-18 19-18t19 18Z',K,'none')+wheel(95,148,15,6)+wheel(127,148,15,6)
+mk(9,37)+mk(9,125)+mk(206,37)}}
// Fifth wheel, Cedar Creek 312RK: 34'5" long, 13'3" tall. Rounded tall cap, raised nose over the pin, axles behind the middle.
{const body='M10 21Q10 16 16 15H346C352 9 366 8 378 10C404 14 418 34 421 62C422 79 421 92 414 103Q410 108 402 108H352V139Q352 145 345 147L300 149L292 143H14Q10 143 10 139Z';
P['fifth-wheel']={v:'0 0 430 175',s:ac(58,15,46,11)+ac(284,13,46,11)+b(160,11,14,4,SI)
+p(body,SI)
+q('M10 21Q10 16 16 15H346C352 9 366 8 378 10C404 14 418 34 421 62L372 60C300 50 250 72 200 66C130 58 70 36 10 62Z',K)
+q('M10 70C60 48 112 52 150 70C190 90 230 96 262 80L352 56V62L268 88C232 108 182 104 142 82C104 62 58 62 10 84Z',CH)
+q('M10 90C50 76 92 74 128 92C172 114 178 130 168 143H146C156 128 140 110 108 98C78 88 44 92 10 104Z',K)
+q('M12 98C56 84 100 86 134 108C150 120 152 132 146 143H134C140 128 126 112 100 104C74 96 42 100 12 112Z',W)
+q('M10 112C48 102 86 102 116 118C130 128 134 136 132 143H122C122 130 104 116 80 114C56 110 34 114 10 122Z',TL)
+l('M14 58C80 30 150 56 204 62C256 68 310 44 366 52',TL,2)+l('M14 63C80 36 150 62 204 68C256 74 310 50 366 58',W,1.5)
+p('M370 14C396 14 411 30 415 54C417 70 415 82 410 90Q406 94 398 93C384 90 375 78 372 62C368 42 368 26 370 14Z',GL,SI,'stroke-width="3"')+q('M378 20C392 30 402 52 405 78L399 80C396 56 386 34 374 24Z','#ffffff17')
+p('M372 96h30l-4 9h-24Z',SI)+b(380,108,22,8,CH,1,'none')+b(386,116,12,9,K,2,'none')+l('M384 112h-16',CH,3)
+p('M300 108H352V139Q352 145 345 147L300 149Z',SI)+hatch(308,116,37,24)
+hatch(250,112,28,27)+hatch(281,116,17,23)
+b(20,44,96,92,'none',2,LN,'stroke-dasharray="0"')+b(132,30,58,86,'none',2,LN)
+rail(26,112,37)+rail(196,330,27)+l('M198 30V110M328 30V104',CH,2.5)
+gl(14,62,14,46,6)+gl(44,54,34,36,5)+gl(84,52,32,36,5)+gl(218,44,17,50,7)+gl(306,42,22,44,7)
+door(236,52,88,28)+steps(237,145,26)
+p('M108 143q2-19 21-19t21 19Z',K,'none')+p('M148 143q2-19 21-19t21 19Z',K,'none')+vent(62,128,14,9)
+jack(300,149,174)+jack(346,146,174)+jack(30,143,174)
+wheel(130,157,17,8)+wheel(169,157,17,8)+mk(11,22)+mk(11,132)+mk(345,126)+mk(266,20)}}
// Toy hauler, Work and Play 27KB: 32'11" overall, 12'0" tall. Ramp door down as a patio.
{const body='M96 29Q96 25 101 25H330C358 26 376 44 383 66C390 88 392 112 386 128L374 142Q371 145 366 145H99Q96 145 96 142Z';
P['toy-hauler']={v:'0 4 446 172',s:ac(150,25,48,12)+ac(286,25,48,12)+b(236,20,14,5,SI)
+l('M97 32L22 140',CH,1.5)+p('M97 128V140L14 172H8V166Z',CH,K)+l('M94 138L14 169',GD,1.5)+l('M24 162v-26M58 149v-24M24 136L96 112',SI,2)
+tongue(378,52,136,174)+p(body)
+q('M96 128H385L374 142Q371 145 366 145H99Q96 145 96 142Z',K)
+q('M292 25H318L372 118L356 128H338Z',CH)+q('M322 25H336C340 28 346 32 350 36L384 108L378 120Z',TL)+q('M280 25H288L336 128H328Z',GD)+q('M340 58L366 108H356L334 62Z',K)
+q('M96 100L144 128H122L96 114Z',CH)+q('M134 128L186 82H200L150 128Z',CH)+q('M96 84L146 128H136L96 94Z',TL)+l('M108 128L150 92',CH,2)
+p('M340 36C362 42 376 58 382 80L366 82C356 66 346 50 340 36Z',GL,K)
+l('M330 25Q320 90 336 145',LN)+b(96,25,8,120,CH,0,'none')+rail(112,286,31)+l('M116 34V98M282 34V90',CH,2)
+gl(130,48,44,28)+gl(196,56,18,18)+door(246,44,92)+steps(247,146,25)+hatch(340,112,28,22,W)+hatch(110,108,24,16)+vent(200,134,16,8)
+jack(104,145,174)+jack(344,145,174)
+p('M164 145q1-20 20-20t20 20Z',K,'none')+p('M199 145q1-20 20-20t20 20Z',K,'none')+wheel(184,159,15.5,6)+wheel(219,159,15.5,6)
+mk(98,29)+mk(324,29)+mk(98,134)}}
// Destination trailer, Aurora 43CONDO: 43' long, 13'5" tall. Ribbed siding, loft windows, patio door, rear slide room.
{const ribs=(x1,x2,y1,y2)=>l([...Array(Math.floor((y2-y1)/5.5))].map((_,i)=>`M${x1} ${(y1+5.5*(i+1)).toFixed(1)}H${x2}`).join(''),'#7d8990',.8);
P['destination']={v:'0 0 530 176',s:ac(176,13,48,11)+ac(372,13,48,11)
+tongue(462,54,137,174)
+p('M118 20Q118 13 128 13L290 10L456 13Q466 13 466 20V146H118Z',SI)+ribs(118,466,13,128)
+b(118,128,348,18,K)+p('M12 40Q12 37 16 37H118V138H12Z',SI)+ribs(12,118,37,122)+b(12,122,106,16,K)
+l('M118 13V146',CH,4)+l('M12 37H118M118 13Q290 7 466 13',CH,3)
+gl(166,24,46,22,3)+gl(230,24,52,22,3)+gl(342,24,58,30,3)
+b(150,62,52,76,W,2,CH)+gl(154,66,22,68,1)+gl(176,66,22,68,1)+l('M145 70v52',CH,2)+steps(154,146,44)
+gl(214,66,13,48,3)+gl(276,66,40,42,3)+l('M296 66v42','#11181d')+gl(424,74,28,48,4)
+gl(20,54,34,40,3)+gl(64,54,34,40,3)+gl(124,62,18,36,3)
+b(340,70,116,3,GD,0,'none')+b(340,76,116,2,CH,0,'none')+q('M50 116l34-18h20l-24 18Z',TL)+q('M42 114l10-6h10l-8 6Z',TL)
+rail(146,416,54)+l('M380 57L414 108M414 57V108',CH,2.5)
+c(250,120,4,CH)+c(330,120,4,CH)+vent(430,130,18,9)+hatch(236,124,34,18)
+b(459,15,5,110,CH,0,'none')+jack(132,146,174)+jack(442,146,174)+jack(20,138,174)
+p('M188 146q1-20 20-20t20 20Z','#0b1014','none')+p('M224 146q1-20 20-20t20 20Z','#0b1014','none')+wheel(208,159,15.5,6)+wheel(244,159,15.5,6)
+mk(13,40)+mk(459,128)+mk(120,16)}}
// Tent camper, Flagstaff MAC 164MT open: 8' box, 17'2" with the beds out.
{const canvas='#e6eaec';
P['tent-camper']={v:'0 28 262 116',s:l('M20 85L70 112M222 85L176 112',GR,2.5)
+tongue(176,48,109,141)
+'<g transform="translate(0 14)">'+p('M70 34H66L26 44L14 49V68H70Z',canvas)+p('M176 34H180L226 40L246 48V68H176Z',canvas)
+p('M30 48L62 40V62H21V54Z','#46535b',CH)+p('M184 40L228 45L238 51V62H184Z','#46535b',CH)+l('M45 44V62M206 43V62',canvas,2)
+b(10,66,62,7,K)+b(174,66,76,7,K)+'</g>'
+p('M70 48H176V92H70Z',canvas)+gl(78,55,30,22,1)+gl(112,55,16,22,1)+gl(150,55,20,22,1)+l('M93 55v22M160 55v22',canvas,1.5)
+'<g transform="translate(0 14)">'+p('M66 34V27Q66 22 74 22H172Q180 22 180 27V34Z',W)+b(66,31,114,4,K,0,'none')+ac(104,22,30,8)+'</g>'
+b(70,88,106,34,W)+b(70,112,106,10,K)+q('M70 98H176V105H70Z',TL)+l('M70 108H176',TL,2)+l('M88 88V112M156 88V112',LN)
+b(130,52,20,68,W,1,CH)+gl(134,57,12,22,3)+b(145,84,2,7,CH,0,'none')+b(130,122,20,2,CH,0,'none')
+hatch(76,103,9,7)+jack(76,122,141)+jack(170,122,141)
+p('M84 122q1-15 15-15t15 15Z',K,'none')+wheel(99,129,12,5)+mk(71,116)+mk(170,92)}}
// Truck camper, Palomino Backpack hard side (13'1") on a crew cab pickup.
{const truck='M14 108H112V74Q112 70 116 70H168Q174 70 178 74L203 100L246 104Q256 106 258 113L260 128V140H248Q246 118 224 118Q202 118 200 140H82Q80 118 58 118Q36 118 34 140H16Q12 140 12 136V112Q12 108 14 108Z';
const camper='#9aa6ae';
P['truck-camper']={v:'-4 12 276 154',s:p('M8 44Q8 40 12 40H176C196 40 214 50 222 64Q224 72 216 73L116 73V108H112V128H8Z',camper)
+p('M176 40C196 40 214 50 222 64Q224 72 216 73L190 73C188 58 184 46 176 40Z',K,K)+q('M196 48q12 6 18 17l-10 1q-3-11-8-18Z','#ffffff1f')
+b(8,40,170,5,K,0,'none')+gl(24,56,24,24,3)+gl(130,50,22,14,3)+q('M8 92H116V99H8Z',K)+l('M8 103H112',GD,1.5)+l('M60 45V128M116 73V108',LN)
+b(66,32,26,8,SI,2)+hatch(16,106,22,16)+vent(78,56,16,10)
+p(truck)+l('M14 114H111',LN)+l('M112 74V138M148 72V138M180 76L182 138',LN)
+p('M118 76H145V100H118Z',GL,K)+p('M151 76H167Q172 76 175 79L196 100H151Z',GL,K)+q('M160 76h8l-10 24h-8Z','#ffffff1a')
+b(184,92,8,13,K,2,'none')+l('M188 100l-6 4',K,2)+b(138,105,7,2.5,CH,1,'none')+b(172,105,7,2.5,CH,1,'none')
+p('M247 107L257 111V119H245Z','#e9d9a2',LN)+b(250,121,10,11,CH,1,'none')+l('M250 124h10M250 128h10',GR)+p('M244 133H262V142H246Z',CH,K)+b(12,110,5,16,'#b33a2f',1,'none')+b(8,134,12,8,CH,1,'none')
+b(86,141,110,4,CH,2,'none')+p('M32 140Q34 115 58 115Q82 115 84 140H80Q79 120 58 120Q37 120 36 140Z',CH,'none')+p('M198 140Q200 115 224 115Q248 115 250 140H246Q245 120 224 120Q203 120 202 140Z',CH,'none')
+jack(6,100,163)+jack(108,128,145)+wheel(58,143,19,8)+wheel(224,143,19,8)+mk(9,45)+mk(170,44)}}
// Class A, Georgetown GT5: traced from Forest River's side drawing (photo pixels, mirrored so the front faces right).
{const body='M62 372L66 280L71 236C80 188 96 128 112 102Q118 94 135 93H180V97H1170L1178 140L1192 318L1188 372L1160 374L1140 384H860C860 345 835 328 803 328S746 345 746 384H261C261 344 237 328 204 328S147 345 147 384H98L92 378H66Z';
const s=(d,f)=>q(d,f);
P['class-a']={v:'34 74 1204 356',s:`<g transform="translate(1256 0) scale(-1 1)">`+p(body,SI)
+s('M112 102Q118 96 135 96H1140L1110 130L900 138C700 140 500 160 330 214L124 270H69L72 236C80 188 96 128 112 102Z',K)
+s('M118 300L250 232L420 208L190 340H140Z',GR)+s('M250 384L640 140H850L330 366Z',CH)+s('M300 384L720 176L860 140H1096L700 212L420 344Z',TL)
+s('M330 372L660 236L1176 140V176L700 262L440 370Z',W)+s('M420 372L720 280L1180 210V232L760 300L520 368Z',K)+s('M540 372L760 318L1184 250V300L1060 330L740 344L640 372Z',TL)
+s('M620 248L760 160H840L760 244Z',K)+s('M790 222L952 204L900 252L1010 262L800 270L860 228Z',W)+s('M1060 332L1190 300V370L1140 384H1040Z',CH)
+p('M68 266C76 214 92 148 110 110H134V266Z',GL,K)+s('M84 240L112 122H124L96 244Z','#ffffff1f')
+gl(132,170,118,73,10)+gl(318,166,134,55,10)+gl(480,149,148,74,12)+gl(890,174,104,52,10)
+b(285,125,370,11,CH,4,'none')+b(285,125,8,16,CH,0,'none')+b(836,125,208,11,CH,4,'none')+l('M296 140V376M652 140V376M842 140V310M1042 140V310',LN)
+[[278,322,76,54],[382,325,48,50],[443,322,78,54],[537,320,78,54],[640,320,74,54],[970,305,72,68],[1060,310,76,62]].map(a=>hatch(...a)).join('')+b(920,322,22,22,GR,3,LN)
+b(84,298,26,76,GR,10,LN)+[311,330,347].map(y=>c(97,y,7,'#eef3f5',LN)).join('')+c(94,365,7,'#e8a33d',LN)+b(58,350,12,30,CH,3,'none')
+l('M70 268L124 266M135 93V84H180V93',CH,4)+l('M66 200q-26-4-26 26',CH,8)+b(30,218,24,62,K,8,GR)
+wheel(204,378,45,10)+wheel(803,380,45,10)+mk(1166,104)+mk(150,100)+`</g>`}}
// Class C, Forester: traced from a side photo (photo pixels).
{const body='M363 598Q363 594 367 594H812Q820 594 826 600L845 627Q848 634 843 638L833 647Q830 649 826 649H808L806 647H757V729H557C557 714 547 706 533 706S509 714 509 729H366Q363 729 363 726Z';
const cab='M757 647H806Q812 648 816 654L834 682L862 688Q869 690 871 697L873 714L876 718V730H858C858 712 847 705 833 705S809 713 807 733H757Z';
P['class-c']={v:'354 568 532 190',s:p('M416 594v-14q0-3 3-3h36q3 0 3 3v14Z',CH,K)+p('M594 594v-13q0-3 3-3h33q3 0 3 3v13Z',CH,K)+b(546,582,34,12,SI,2)+l('M420 582h34M598 583h30',GR)
+p(body,SI)+p(cab)
+q('M365 660L420 668L500 690L757 716V729H557C557 714 547 706 533 706S509 714 509 729H366Z',K)
+q('M365 630L476 654L500 644L757 716V722L492 682L365 658Z',CH)+q('M476 596H520L757 686V704Z',CH)+q('M365 636L470 656L560 650L520 668L365 648Z',TL)+q('M540 650L757 710V714L520 662Z',K)+q('M700 594H757V626L845 632L833 647L757 660L640 594Z',CH)
+l('M368 616L495 640L757 700',TL,2.5)+l('M600 598L757 660',W,2)
+b(365,606,108,84,'none',2,LN)+b(755,594,2,135,CH,0,'none')+rail(370,474,599)+rail(495,752,598)+l('M497 601V726M750 601V628',CH,2.5)
+gl(626,637,51,26,4)+gl(767,612,41,20,4)+b(710,628,38,98,W,4,CH)+gl(718,637,21,32,4)+b(741,676,3,9,CH,1,'none')+l('M706 640v50',CH,2)
+p('M761 652H792Q797 652 799 657L805 683H761Z',GL,K)+q('M783 655h7l-10 25h-7Z','#ffffff1a')+l('M812 650L830 683M757 686V731M806 688L812 700',LN)+b(803,664,9,22,K,3,'none')+l('M808 676h-8',K,2)+l('M828 648v30',CH,1)
+p('M858 692L870 698V712H860Z','#e9d9a2',LN)+b(862,714,14,14,CH,2,'none')+l('M862 718h14M862 723h14',GR)+b(757,731,50,5,CH,2,'none')+b(706,729,44,6,CH,1,'none')
+[[370,682,30,22],[405,700,34,24],[443,700,34,24],[570,706,60,19],[655,686,40,20]].map(a=>hatch(...a)).join('')+vent(560,696,12,10)
+wheel(533,734,21,8)+wheel(833,732,21,8)+mk(365,597)+mk(365,712)+mk(826,603)+b(363,700,4,14,'#b33a2f',1,'none')}}
// Camper van (Class B): generic high-roof van, front faces right.
{const body='M14 130V44Q14 26 34 24L196 24Q214 26 226 44L250 72L280 80Q292 84 293 96L294 118Q294 128 284 130Z';
P['class-b']={v:'0 2 308 160',s:ac(70,24,52,11)+b(150,19,40,5,SI,2)+p(body)
+q('M14 118H294Q294 128 284 130H14Z',K)+q('M14 100H120L170 66H196L146 100H292V108H14Z',CH)+q('M36 100H76L124 66H104Z',TL)+q('M84 100H100L148 66H132Z',TL)+l('M14 112H293',GD)
+p('M206 40Q214 42 222 52L244 78H206Z',GL,K)+q('M212 48l8 8 12 20h-8Z','#ffffff1f')+gl(176,42,24,30,4)+gl(96,40,48,22,5)+gl(30,42,30,20,4)
+l('M88 30V122M170 30V122M204 36V122',LN)+b(152,82,10,3,CH,1,'none')+b(210,88,10,3,CH,1,'none')+l('M40 30H190',CH,3)
+p('M276 84Q290 86 291 98L278 96Z','#e9d9a2',LN)+b(286,106,8,12,CH,1,'none')+b(232,72,8,14,K,3,'none')+b(10,108,8,20,CH,1,'none')+b(100,130,100,5,CH,2,'none')
+p('M40 130q2-22 26-22t26 22Z',K,'none')+p('M222 130q2-22 26-22t26 22Z',K,'none')+wheel(66,137,20,8)+wheel(248,137,20,8)+mk(16,40)+mk(16,96)}}
P.none={v:'0 0 156 76',s:'<rect x="22" y="14" width="106" height="48" rx="6" fill="none" stroke="#7f939b" stroke-width="2" stroke-dasharray="6 5"/><path d="M66 32q0-9 9-9t9 8q0 6-9 9v4m0 6v2" fill="none" stroke="var(--brand)" stroke-width="4" stroke-linecap="round"/>'};
const TILE={'travel-trailer':'Travel trailers','fifth-wheel':'Fifth wheels','toy-hauler':'Toy haulers',destination:'Destination trailers','tent-camper':'Tent campers','truck-camper':'Truck campers','class-a':'Class A','class-b':'Camper vans','class-c':'Class C'};
const pic=(t,label)=>`<svg class="bh-rv" viewBox="${P[t].v}" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}>${P[t].s}</svg>`;
const models=D.models.map(([n,t,b,y,u,r,f,fr,s])=>({n,t,b,y,u,r,f,fr,s}));
const T=D.types.filter(([k])=>models.some(x=>x.t===k));
const label=k=>T.find(a=>a[0]===k)[1],norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
let cur=null,hits=[],at=0;
// An address for each model, so Back and a shared link work. Some names repeat across types and brands.
const seen={};
models.forEach(x=>{const k='m-'+[x.n,x.t,x.b].map(norm).join('-');seen[k]=(seen[k]||0)+1;x.k=seen[k]>1?k+'-'+seen[k]:k;});
const inp=$('bh-q'),ul=$('bh-list'),more=$('bh-count');
// What people type around a model name: a year, "class b" for a camper van, 5th, gray, a floorplan.
const plain=s=>s.toLowerCase().replace(/\bgr[ae]y/g,'gray').replace(/\b5th\b/g,'fifth');
const text=x=>norm(x.n)+' '+norm(plain(x.n))+' '+norm(x.b)+' '+norm(label(x.t))+(x.t==='class-b'?' classb':'');
const find=typed=>{const words=plain(typed).replace(/\bclass[\s-]*([abc])(?![a-z0-9])/g,' class$1 ').replace(/\b(?:19|20)\d\d\b/g,' ')
    .split(/\s+/).map(norm).filter(w=>w&&w!=='rv'&&w!=='rvs');
  const look=ws=>{const all=ws.join('');return ws.length?models.filter(x=>{const h=text(x);return ws.every(w=>h.includes(w))})
    .sort((a,b)=>norm(plain(b.n)).startsWith(all)-norm(plain(a.n)).startsWith(all)):[];};
  const all=look(words);
  // Nothing by every word: leave out the ones with a number in them, which are floorplans.
  return all.length?all:look(words.filter(w=>!/\d/.test(w)));};
const mark=()=>{[...ul.children].forEach((li,i)=>li.classList.toggle('on',i===at));const li=$('bh-o'+at);
  if(!li)return inp.removeAttribute('aria-activedescendant');inp.setAttribute('aria-activedescendant','bh-o'+at);
  li.scrollIntoView({block:'nearest'});};
// A row with only family recalls says so, because no badge would read as none.
const badge=x=>{const n=x.r.length||x.fr.length;return n?`<em>${n} ${x.r.length?'':'family '}recall${n>1?'s':''}</em>`:'';};
// Typing shows matches in place of everything under the box.
const close=()=>{ul.hidden=true;more.hidden=true;inp.setAttribute('aria-expanded','false');inp.setAttribute('aria-activedescendant','');$('bh-rest').hidden=!!cur;$('bh-mine').hidden=!cur;};
const show=typed=>{const all=find(typed);hits=all.slice(0,8);at=0;
  ul.innerHTML=hits.map((x,i)=>`<li role="option" id="bh-o${i}" data-i="${i}" aria-selected="${x===cur}"><span><b>${esc(x.n)}</b><small>${esc(x.b)}, ${label(x.t).toLowerCase()}, ${x.y.replace('-',' to ')}</small></span>${stale?'':badge(x)}<i aria-hidden="true">&#8250;</i></li>`).join('')||'<li role="presentation">No match. Try only the model name, like Salem.</li>';
  more.textContent=all.length>8?`${all.length-8} more. Keep typing.`:'';more.hidden=!more.textContent;
  ul.hidden=false;inp.setAttribute('aria-expanded','true');$('bh-rest').hidden=true;$('bh-mine').hidden=true;mark();};
const shut=()=>{close();inp.value=cur?cur.n:'';};
const draw=want=>{
  inp.value=cur?cur.n:'';
  const g=$('bh-mine');
  g.hidden=!cur;
  $('bh-rest').hidden=!!cur;
  if(!cur)return;
  const x=cur,y=x.y.split('-'),last=y[y.length-1],direct=x.u.includes('/guide/');
  let recalls=`<p class="bh-small">Our recall list is out of date, so it is hidden. <a class="link" href="https://www.nhtsa.gov/recalls">Check the federal recall site</a>.</p>`;
  if(!stale){
    const n=x.r.length,m=x.fr.length;
    // Recalls with advice to follow until the repair (bh-warn, set by the builder) come first and never fold.
    const fold=all=>{const urgent=i=>D.recalls[i].includes('bh-warn'),now=all.filter(urgent),ids=[...now,...all.filter(i=>!urgent(i))],n=Math.max(3,now.length),cards=a=>a.map(i=>D.recalls[i]).join('');
      return cards(ids.slice(0,n))+(ids.length>n?`<details class="bh-more"><summary>Show ${ids.length-n} more</summary>${cards(ids.slice(n))}</details>`:'');};
    recalls=`<h3>${n?`${n} recall${n>1?'s':''} since 2023 name${n>1?'':'s'} this line`:'We found no recall since 2023 naming this model'}</h3>
      <p class="bh-small">Reports use different names and cover only some units, so this is not an all-clear. Recalls before 2023, and ones filed by parts or chassis makers, are not listed. Ask Forest River or your dealer to check your VIN. <a class="link" href="/tools/rv-recall-lookup">Look up recalls</a>.</p>${fold(x.r)}
      ${m?`<h3>${m} ${n?'more ':''}name${m>1?'':'s'} the ${esc(x.f)} family</h3><p class="bh-small">These may or may not include your model.</p>${fold(x.fr)}`:''}`;
  }
  // the same recall can also be in the latest-ten list below, so drop the ids here
  recalls=recalls.replace(/ id="r-[^"]*"/g,'');
  const next=[...$('bh-next').content.children].filter(a=>!a.dataset.brand||a.dataset.brand===x.b).map(a=>a.outerHTML).join('');
  g.innerHTML=`<p class="bh-back"><button type="button" class="link">Change model</button></p>
    <div class="bh-card"><div class="bh-scene"><h2>${esc(x.n)}</h2><p>${x.b===x.n?'':esc(x.b)+'. '}Manuals for ${y.length>1?y[0]+' to '+last:y[0]}</p>${pic(x.t,label(x.t))}<p class="bh-from">Drawing shows the type, not your exact model</p></div>
    <div class="bh-acts"><a class="btn btn-primary" href="${esc(x.u)}" target="_blank" rel="noopener">${direct?'Open the '+last:'Find the'} ${esc(x.n)} Manual</a>
    <p class="bh-small">${direct?`Opens the ${last} manual on Forest River's site. No sign-up.${y.length>1?' Is yours older? Pick your year on <a class="link" href="https://forestriverinc.help/">Forest River\'s manual site</a>.':''}`:`Opens Forest River's manual site. Pick ${x.t.startsWith('class')?'Motorized':'Towable'} RVs, then ${y.length>1?'your year':last} and your model.`}</p></div></div>
    <div class="bh-specs"></div>
    <h2 class="man-h2">Recalls</h2><p class="bh-small">Recall repairs are usually free, though very old units can be excluded. Your dealer or Forest River does them.</p><div class="bh-card bh-acts">${recalls}</div>
    <h2 class="man-h2">More for your RV</h2><div class="bh-card">${next}</div>`;
  if(x.s&&window.RVCompare)showSpecs(x,g.querySelector('.bh-specs'),want);
};
// Specs, floor plans and compare. The figures load the first time a model with specs opens.
let specs=null;
const load=()=>specs||(specs=fetch(D.specs).then(r=>{if(!r.ok)throw r.status;return r.json()}).then(j=>window.RVCompare.load(j,P)).catch(e=>{specs=null;throw e}));
const feet=i=>`${Math.floor(i/12)} ft ${i%12} in`,lbs=v=>v.toLocaleString('en-US')+' lb';
const showSpecs=(x,box,want)=>load().then(()=>{
  const C=window.RVCompare,plans=C.line(x.s,x.t);
  plans.forEach(p=>p.type=p.type||x.t);
  if(cur!==x||!plans.length)return;
  box.replaceChildren($('bh-spec').content.cloneNode(true));
  const q=s=>box.querySelector(s),chips=q('.bh-chips'),table=q('.bh-cmp'),floor=q('.bh-floor');
  let i=Math.max(0,plans.findIndex(p=>p.plan===want.get('plan'))),ctl=null;
  const cols=[['Length',p=>p.len,feet],['Loaded max',p=>p.gvwr,lbs]];
  if(!/^(class-|truck-camper)/.test(x.t))cols.push([/^(fifth|toy)/.test(x.t)?'Pin':'Hitch',p=>p.hitch,lbs]);
  q('.js-plans-h').textContent=`All ${x.n} floor plans, ${plans[0].model.match(/\d{4}/)?.[0]||'newest year listed'}`;
  const wide=()=>{table.classList.remove('bh-tall');table.classList.add('bh-size');const c=table.parentElement,s=getComputedStyle(c);table.classList.toggle('bh-tall',table.offsetWidth>c.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)+.5);table.classList.remove('bh-size');};
  const draw2=()=>{const f=plans[i],host=new URL(f.source).hostname.replace('www.','');
    chips.innerHTML=plans.map((p,j)=>`<button type="button" aria-pressed="${i===j}" data-j="${j}">${esc(p.plan)}</button>`).join('');
    table.innerHTML=`<tr><th>Plan</th>${cols.map(c=>`<th>${c[0]}</th>`).join('')}</tr>`+plans.map((p,j)=>`<tr data-j="${j}"${i===j?' class="on"':''}><td><button type="button" aria-pressed="${i===j}">${esc(p.plan)}</button></td>${cols.map(([,get,fmt])=>{const v=get(p),w=get(f),d=v!=null&&w!=null?v-w:0;return`<td>${v==null?'<i>Not sourced</i>':fmt(v)}<small class="${d>0?'bh-up':'bh-down'}">${d>0?'&#9650;':d<0?'&#9660;':''}</small></td>`}).join('')}</tr>`).join('');
    floor.href=f.source;floor.innerHTML=`${host==='recreationalvehicles.info'?'Open the brochure archive listing':`See the ${esc(f.plan)} floor plan`} &#8599;<small>Opens ${esc(host)} in a new tab</small>`;
    wide();ctl?.setA(f.key);};
  const select=j=>{i=j;draw2();};
  chips.onclick=e=>{const t=e.target.closest('[data-j]');if(t){select(+t.dataset.j);chips.children[i].focus({preventScroll:true});}};
  table.onclick=e=>{const t=e.target.closest('[data-j]');if(t){select(+t.dataset.j);table.querySelector(`tr[data-j="${i}"] button`).focus({preventScroll:true});}};
  draw2();new ResizeObserver(()=>requestAnimationFrame(wide)).observe(table.parentElement);
  const share=(a,b)=>new URL(location.pathname+'#'+x.k+'&plan='+encodeURIComponent(C.RV[a].plan)+'&b='+encodeURIComponent(b||''),location.href).href;
  ctl=C.mount(q('.js-mount'),{a:plans[i].key,b:want.get('b'),share});
}).catch(()=>{if(cur===x)box.innerHTML='<p class="bh-small">Specs did not load. Reload the page to try again.</p>';});
// The address says which model is open, and for a shared link the floor plan and second RV.
const route=()=>{const [key,...rest]=location.hash.slice(1).split('&');
  cur=models.find(x=>x.k===key)||null;close();draw(new Map(rest.map(r=>r.split('=').map(v=>decodeURIComponent(v.replace(/\+/g,' '))))));};
const go=x=>{const here=location.pathname+location.search;
  history.scrollRestoration='manual';
  history.replaceState({y:scrollY,q:cur?'':inp.value},'');
  history.pushState(null,'',x?here+'#'+x.k:here);route();
  if(x&&window.gtag)window.gtag('event','tool_result',{tool:'forest-river-manuals'});};
const pick=i=>{const x=hits[i];if(!x)return;inp.blur();go(x);};
inp.onfocus=()=>inp.select();
inp.oninput=()=>inp.value.trim()?show(inp.value):close();
// Leaving the box keeps typed matches on screen, so scrolling a phone keyboard away loses nothing.
inp.onblur=()=>{if(cur&&!inp.value.trim())shut();};
inp.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(ul.hidden){if(inp.value.trim())show(inp.value);return;}at=Math.min(hits.length-1,Math.max(0,at+(e.key==='ArrowDown'?1:-1)));mark();}
  else if(e.key==='Enter'&&!ul.hidden){e.preventDefault();pick(at);}else if(e.key==='Escape')shut();};
ul.onmousedown=e=>e.preventDefault();
ul.onclick=e=>{const li=e.target.closest('[data-i]');if(li)pick(+li.dataset.i);};
$('bh-mine').addEventListener('click',e=>{if(e.target.closest('.bh-back button')){go(null);inp.focus({preventScroll:true});}});
// A plain click in the full list opens the model here; a new-tab click still follows the link.
document.querySelector('.bh-all').addEventListener('click',e=>{const a=e.target.closest('.bh-models a');
  if(!a||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const x=models.find(m=>m.u===a.getAttribute('href')&&m.n===a.textContent&&m.t===a.closest('details').dataset.type);
  if(!x)return;e.preventDefault();go(x);$('bh-finder').scrollIntoView();});
addEventListener('popstate',e=>{route();const s=e.state;if(!s){if(cur)$('bh-finder').scrollIntoView();return;}if(s.q&&!cur){inp.value=s.q;show(s.q);}scrollTo({top:s.y,behavior:'instant'});});
// A tile per RV type opens that part of the full list.
const tiles=$('bh-tiles');
tiles.innerHTML=T.map(([k])=>`<button type="button" data-t="${k}">${pic(k)}<b>${TILE[k]||label(k)}</b><span>${models.filter(x=>x.t===k).length} models</span></button>`).join('');
tiles.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=document.querySelector(`.bh-all [data-type="${t.dataset.t}"]`);
  document.querySelectorAll('.bh-all>details').forEach(o=>o.open=o===d);d.scrollIntoView({behavior:'smooth',block:'start'});d.querySelector('summary').focus({preventScroll:true});};
tiles.hidden=false;
$('bh-finder').hidden=false;
route();
})();
