/* OriginRV hero map, the drawing half. Runs in a background thread (a Web Worker),
 * so nothing here can hold up the page. hero-scene.js starts it and handles the
 * labels, clicks and theme.
 *
 * The logo's arrow drives a faint wireframe map of the country, like an 80s
 * vector computer display. WebGL2, no library, no images. Coastlines and
 * highways are public-domain Natural Earth (map-data.js); the mountains are a
 * short list of ranges raised on a coarse grid of triangles.
 */
"use strict";
let on = null;                                               // message handlers, once set up
const early = [];                                            // messages that arrive during setup wait here
const take = m => { for(const k in m) on[k](m[k]); };
onmessage = async e => {
  const m = e.data;
  if(!m.cv){ on ? take(m) : early.push(m); return; }
  try { importScripts(m.map); on = await start(m); early.forEach(take); }
  catch(err){ console.error(err); postMessage({off:1}); close(); }
};
async function start(boot){
const cv = boot.cv, M = self.RV_MAP;
const gl = cv.getContext('webgl2', {antialias:false, alpha:false, powerPreference:'low-power'});
/* antialias stays off: it cost the whole page 13 frames a second on a laptop graphics chip. The lines smooth themselves in the shader. */
if(!gl) throw new Error('no WebGL2');

/* ---------- map space: artboard px, x east, y south ---------- */
const SY = M.h / (M.latN - M.latS);
const pt = (lon, lat) => [800 + (lon + 97.25) * SY * .788, (51.5 - lat) * SY];
const X0 = -240, Y0 = -240, MW = 2080, MH = 1380;          // full extent of the land data
const undelta = a => { for(let i = 2; i < a.length; i += 2){ a[i] += a[i-2]; a[i+1] += a[i-1]; } return a; };
for(const k of ['land','lakes','major']) M[k].forEach(undelta);
const RELIEF = 42;                                          // tallest peak, map px
const clamp = (v,a,b) => v < a ? a : v > b ? b : v;
const mix = (a,b,t) => a + (b - a) * t;
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;

/* ---------- mountain ranges: [height, width, lon,lat, lon,lat, ...] ---------- */
const RANGES = [
  [.78,21, -121.3,49.6,-121.5,47.6,-121.7,45.5,-122.1,43.5,-122.2,41.4,-121.4,40.2],
  [.98,18, -121,40,-120,38.7,-118.9,37.2,-118.2,36,-118.6,35.1],
  [.45,16, -123.6,47.8,-123.6,47.4], [.36,12, -123.8,43,-123.3,41.4,-123,39.6,-121.5,36.4,-119.6,34.7,-117.6,34.2,-116.6,33.3],
  [.92,30, -117.6,51.6,-115.4,50,-113.8,48.4,-113.2,47,-113.9,45.4,-111.2,45.1,-110,43.9,-109.4,42.8],
  [.7,30, -115.6,46.8,-114.9,44.2], [.55,13, -107.7,45,-107.1,44],
  [.66,14, -111.8,42,-111.6,40.2,-112.1,38.3], [.64,11, -111,40.7,-109.4,40.8],
  [1,25, -106.6,41.4,-105.8,40.1,-106.5,38.9,-107.2,37.7], [.85,17, -105.4,38.4,-105.4,36.6,-105.7,35.4],
  [.42,8, -115.3,41.4,-115.4,39.4], [.42,8, -117.3,40.9,-117.3,38.6], [.4,8, -114.2,39.6,-114.3,38.2],
  [.36,8, -118.8,41.2,-118.7,39.6], [.46,16, -113.4,35.7,-111.6,35.2,-109.7,33.9,-108.1,33.1],
  [.45,10, -104,44.5,-103.7,43.7], [.38,10, -105,32.6,-104.1,30.7,-103.3,29.4],
  [.46,21, -84.4,34.6,-82.9,35.8,-81.1,37.2,-79.2,38.8,-77.6,40.4,-75.4,41.7],
  [.44,15, -74.3,44.2,-74.1,43.9], [.42,13, -72.8,43,-71.5,44.2,-69.3,45.6],
  [.24,19, -94.2,35.7,-92.2,36.4], [.7,30, -109,31,-107.4,28,-105.2,24], [.55,18, -102.4,28,-100.5,25,-99.5,22],
  [.4,9, -116,32,-114.6,29.6,-112,26.4], [.85,26, -125,52.6,-122.6,51,-121.6,49.6]
];
const SEG = [];
for(const r of RANGES) for(let i = 2; i + 3 < r.length; i += 2) SEG.push([...pt(r[i], r[i+1]), ...pt(r[i+2], r[i+3]), r[0], r[1]]);

/* ---------- stops ---------- */
const STOPS = [
  ['Moab, Utah',-109.55,38.57],['West Yellowstone, Montana',-111.1,44.66],['Quartzsite, Arizona',-114.23,33.66],
  ['Elkhart, Indiana',-85.98,41.68],['Grand Canyon, Arizona',-112.1,35.7],['Zion, Utah',-113,37.2],
  ['Glacier, Montana',-113.9,48.4],['Badlands, South Dakota',-102.2,43.95],['Santa Fe, New Mexico',-105.94,35.69],
  ['Estes Park, Colorado',-105.4,40.38],['Bend, Oregon',-121.3,44.06],['Astoria, Oregon',-123.7,46.1],
  ['Yosemite, California',-119.8,37.7],['Bozeman, Montana',-111,45.7],['Duluth, Minnesota',-92.1,46.8],
  ['Traverse City, Michigan',-85.6,44.7],['Nashville, Tennessee',-86.8,36.2],['Gatlinburg, Tennessee',-83.6,35.8],
  ['Hot Springs, Arkansas',-93.05,34.5],['Austin, Texas',-97.74,30.27],['Gulf Shores, Alabama',-87.7,30.45],
  ['St. Augustine, Florida',-81.4,29.9],['Savannah, Georgia',-81.2,32.1],['Bar Harbor, Maine',-68.4,44.5],
  ['Burlington, Vermont',-73.2,44.48],['Niagara Falls, New York',-79,43.05],['Branson, Missouri',-93.2,36.7],
  ['Amarillo, Texas',-101.8,35.2],['Lake Tahoe, Nevada',-119.9,39.2],['Shenandoah, Virginia',-78.6,38.4],
  ['Seattle, Washington',-122.3,47.6],['Spokane, Washington',-117.4,47.66],['Portland, Oregon',-122.7,45.5],['Medford, Oregon',-122.87,42.33],
  ['Redding, California',-122.4,40.6],['Sacramento, California',-121.5,38.6],['Los Angeles, California',-118.2,34.05],['San Diego, California',-117.1,32.8],
  ['Las Vegas, Nevada',-115.1,36.2],['Elko, Nevada',-115.76,40.83],['Phoenix, Arizona',-112.05,33.45],['Tucson, Arizona',-110.95,32.2],
  ['Salt Lake City, Utah',-111.9,40.75],['Billings, Montana',-108.5,45.8],['Casper, Wyoming',-106.3,42.85],['Cheyenne, Wyoming',-104.8,41.1],
  ['Denver, Colorado',-105,39.7],['Las Cruces, New Mexico',-106.77,32.3],['Midland, Texas',-102.1,32],['Dallas, Texas',-96.8,32.8],
  ['San Antonio, Texas',-98.5,29.4],['Houston, Texas',-95.4,29.8],['Oklahoma City, Oklahoma',-97.5,35.5],['Wichita, Kansas',-97.3,37.7],
  ['Goodland, Kansas',-101.7,39.35],['North Platte, Nebraska',-100.8,41.1],['Omaha, Nebraska',-96,41.25],['Sioux Falls, South Dakota',-96.7,43.55],
  ['Fargo, North Dakota',-96.8,46.9],['Minneapolis, Minnesota',-93.3,45],['Des Moines, Iowa',-93.6,41.6],['Kansas City, Missouri',-94.6,39.1],
  ['St. Louis, Missouri',-90.2,38.6],['Memphis, Tennessee',-90,35.1],['Jackson, Mississippi',-90.2,32.3],['New Orleans, Louisiana',-90.1,30],
  ['Shreveport, Louisiana',-93.75,32.5],['Birmingham, Alabama',-86.8,33.5],['Atlanta, Georgia',-84.4,33.75],['Tallahassee, Florida',-84.3,30.45],
  ['Orlando, Florida',-81.4,28.5],['Miami, Florida',-80.25,25.8],['Charlotte, North Carolina',-80.85,35.2],['Raleigh, North Carolina',-78.6,35.8],
  ['Charleston, South Carolina',-80,32.8],['Charleston, West Virginia',-81.6,38.35],['Louisville, Kentucky',-85.75,38.25],['Indianapolis, Indiana',-86.15,39.8],
  ['Columbus, Ohio',-83,40],['Cleveland, Ohio',-81.7,41.5],['Chicago, Illinois',-87.7,41.85],['Detroit, Michigan',-83.1,42.35],
  ['Pittsburgh, Pennsylvania',-80,40.45],['Philadelphia, Pennsylvania',-75.2,40],['Richmond, Virginia',-77.45,37.55],['Albany, New York',-73.8,42.65],
  ['Boston, Massachusetts',-71.1,42.35],['Hartford, Connecticut',-72.7,41.75],['Portland, Maine',-70.3,43.65],['Bangor, Maine',-68.8,44.8],
  ['Madison, Wisconsin',-89.4,43.07],['Bismarck, North Dakota',-100.8,46.8],['Boise, Idaho',-116.2,43.6]
];
const ROUTE = boot.route;                                    // the trail's brand color

/* ---------- shaders ---------- */
/* SEE: how solid the map is. 0 is invisible, 1 is solid. The arrow and its trail are not affected. */
const HEAD = `#version 300 es
#define SEE .32
precision highp float;precision highp int;precision highp sampler2D;
`;
const CAM = `
uniform vec3 uCam;uniform vec4 uProj;uniform vec2 uPitch;
vec4 project(vec3 p){vec3 d=p-uCam;float c=uPitch.x,s=uPitch.y;
 float z=dot(d,vec3(0,-s,-c)),y=dot(d,vec3(0,c,-s));
 return vec4(uProj.x*d.x+uProj.z*z,uProj.y*y+uProj.w*z,z*1.002-20.,z);}`;
/* How much of the page color covers each pixel: distance haze, the calm area
   behind the intro text, and the fade at the bottom under the stats. */
const FOG = `
uniform vec2 uRes;uniform vec4 uText;uniform float uDpr,uFoot,uNight,uTextFog,uSoft;uniform vec3 uBg;
float fogAt(float depth){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
 vec2 q=abs(p-uText.xy)/uText.zw;
 float d=pow(pow(q.x,3.2)+pow(q.y,3.2),1./3.2);
 float text=uTextFog*(1.-smoothstep(.80,uSoft,d));
 float foot=smoothstep(uFoot-830.,uFoot+40.,p.y);
 return clamp(max(max(text,foot),depth),0.,1.);}`;
/* The land: flat facets with their edges lit. Lines run teal on the plains to
   magenta on the peaks. uWave is the ring of light an arrival sends out. */
const LAND_VS = HEAD + CAM + `
in vec3 aPos;in vec2 aLit;uniform float uGrow;out vec3 vB;out vec2 vW;out float vH,vZ;flat out vec2 vL;
void main(){int k=gl_VertexID%3;vB=vec3(k==0,k==1,k==2);vW=aPos.xz;vH=aPos.y/${RELIEF}.;vL=aLit;
 gl_Position=project(vec3(aPos.x,aPos.y*uGrow,aPos.z));vZ=gl_Position.w;}`;
const LAND_FS = HEAD + FOG + `
in vec3 vB;in vec2 vW;in float vH,vZ;flat in vec2 vL;                                    // vL: how lit the facet is, and its average height
uniform sampler2D uMask;uniform float uFar;uniform vec4 uWave;out vec4 o;
void main(){
 vec2 uv=(vW-vec2(${X0}.,${Y0}.))/vec2(${MW}.,${MH}.);
 float land=smoothstep(.4,.6,texture(uMask,uv).r);
 vec3 w=fwidth(vB),e=1.-smoothstep(w*.55,w*1.5,vB);
 float line=max(max(e.y,e.z),e.x*smoothstep(.06,.2,vH));                 // e.x is the diagonal: only the mountains show theirs
 float peak=smoothstep(.16,.62,vH);
 float d=length(vW-uWave.xy)-uWave.z,wave=uWave.w*exp(-d*d/(d>0.?60.:900.));
 vec3 lo=mix(vec3(.30,.70,.69),vec3(.05,.42,.46),uNight),hi=mix(vec3(.80,.25,.62),vec3(1.,.28,.74),uNight);
 float rise=smoothstep(.05,.5,vL.y),hill=smoothstep(.015,.10,vL.y);
 vec3 day=mix(vec3(.875,.955,.945),mix(mix(vec3(.62,.82,.83),vec3(.80,.66,.88),rise),mix(vec3(.93,.985,.975),vec3(1.,.90,.97),rise),vL.x),hill);
 vec3 dark=mix(vec3(.02,.12,.18),mix(vec3(.015,.075,.13),mix(vec3(.03,.17,.23),vec3(.25,.07,.33),rise),vL.x),hill);
 vec3 fill=mix(day,dark,uNight);
 vec3 ink=mix(lo,hi,peak);float a=mix(.42,.95,smoothstep(.04,.4,vH));
 vec3 c=mix(fill,ink,line*a);
 c=mix(c,mix(vec3(.95,.62,.05),vec3(1.,.86,.45),uNight),wave*max(line,.14));
 float far=smoothstep(uFar*.55,uFar*1.1,vZ);
 vec2 q=min(uv,1.-uv)*vec2(${MW}.,${MH}.);float rim=1.-smoothstep(0.,160.,min(q.x,q.y));
 c=mix(uBg,c,mix(SEE,.7,wave));                                          // see-through: mostly page color
 o=vec4(mix(uBg,mix(c,uBg,fogAt(max(far,rim))),land),1);}`;
/* Coast and highways: each piece is a strip a fixed number of pixels wide. */
const LINE_VS = HEAD + CAM + `
in vec3 aA,aB;uniform float uGrow,uWide;uniform vec2 uRes;out float vS,vZ;out vec2 vW;
void main(){vec4 a=project(vec3(aA.x,aA.y*uGrow+.6,aA.z)),b=project(vec3(aB.x,aB.y*uGrow+.6,aB.z));
 if(min(a.w,b.w)<40.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 d=(b.xy/b.w-a.xy/a.w)*uRes;d/=max(length(d),1e-4);
 vS=float(gl_VertexID&1)*2.-1.;bool end=gl_VertexID>1;vec4 p=end?b:a;vW=end?aB.xz:aA.xz;
 p.xy+=vec2(-d.y,d.x)*vS*uWide*2./uRes*p.w;p.z-=100./p.w;vZ=p.w;gl_Position=p;}`;
const LINE_FS = HEAD + FOG + `
in float vS,vZ;in vec2 vW;uniform vec3 uInk;uniform float uA,uFar;uniform vec4 uWave;out vec4 o;
void main(){float s=min(abs(vS),1.),core=1.-smoothstep(.22,.42,s),halo=pow(1.-s,2.)*.5*uNight;
 float far=smoothstep(uFar*.55,uFar*1.1,vZ);
 vec2 q=min(vW-vec2(${X0}.,${Y0}.),vec2(${X0+MW}.,${Y0+MH}.)-vW);float rim=1.-smoothstep(0.,160.,min(q.x,q.y));
 float a=max(core,halo)*uA*(1.-fogAt(max(far,rim)));
 float d=length(vW-uWave.xy)-uWave.z,wave=uWave.w*exp(-d*d/(d>0.?60.:900.));      // the arrival wave lights these too
 a*=mix(SEE*1.25,1.,wave);o=vec4(mix(uInk,mix(vec3(.95,.62,.05),vec3(1.,.86,.45),uNight),wave)*a,a);}`;
/* cards sit on top of the map, so mark their area first and skip painting it */
const HOLE_VS = HEAD + `in vec2 aPos;void main(){gl_Position=vec4(aPos,-.999,1);}`;
const HOLE_FS = HEAD + `uniform vec3 uBg;out vec4 o;void main(){o=vec4(uBg,1);}`;

/* flat marks on the ground: 0 trail, 1 road ahead, 2 ring, 3 glow under the arrow at night, 4 shadow */
const RIB_VS = HEAD + CAM + `
in vec3 aPos;in vec2 aUV;out vec2 vUV;out float vZ;void main(){vUV=aUV;gl_Position=project(aPos);vZ=gl_Position.w;}`;
const RIB_FS = HEAD + FOG + `
in vec2 vUV;in float vZ;uniform int uMode;uniform float uP;uniform vec3 uTeal;out vec4 o;
void main(){float a=0.;vec3 c=vec3(1);float s=abs(vUV.x);
 vec3 gold=mix(vec3(.93,.62,.02),vec3(1.,.80,.32),uNight),teal=mix(uTeal,vec3(.10,.78,.74),uNight);
 if(uMode==0){float t=vUV.y,aa=fwidth(s);
  float core=1.-smoothstep(.24-aa,.24+aa,s),halo=pow(max(1.-s,0.),2.4);
  c=mix(teal,gold,smoothstep(.25,.85,t));c=mix(c,vec3(1.,.97,.86),(1.-smoothstep(.0,.16,s))*.8*uNight*t);
  a=max(core,halo*mix(.28,.6,uNight))*smoothstep(0.,.55,t);}
 else if(uMode==1){float d=fract(vUV.y);a=(1.-smoothstep(.55,.95,s))*smoothstep(.0,.1,d)*(1.-smoothstep(.5,.6,d))*.8;
  c=mix(vec3(0.,.36,.36),vec3(.75,.95,.92),uNight);}
 else if(uMode==2){float r=length(vUV);a=(1.-smoothstep(.0,.10,abs(r-uP*.88)))*(1.-uP);c=gold;}
 else if(uMode==3){float r=min(length(vUV),1.);a=(1.-r)*(1.-r)*.75*uNight;c=vec3(.12,.80,.76);}
 else{float r=length(vUV);a=(1.-smoothstep(.35,1.,r))*mix(.40,.6,uNight);c=vec3(.02,.13,.17);a*=uP;}
 float f=fogAt(0.);a*=1.-f;o=vec4(c*a,a*(uMode==0||uMode==3?mix(1.,.55,uNight):1.));}`;

/* the logo's arrow: flat facets, bright edges */
const LOGO_VS = HEAD + CAM + `
in vec3 aPos,aNor;in vec4 aCol;uniform vec3 uAt;uniform mat3 uRot;uniform float uSize;out vec3 vN,vC,vB;flat out float vE;
void main(){vN=uRot*aNor;vC=aCol.rgb;vE=aCol.a;int k=gl_VertexID%3;vB=vec3(k==0,k==1,k==2);gl_Position=project(uAt+uRot*aPos*uSize);}`;
const LOGO_FS = HEAD + `
in vec3 vN,vC,vB;flat in float vE;out vec4 o;
void main(){float l=clamp(dot(normalize(vN),normalize(vec3(-.5,.75,.42))),0.,1.);vec3 c=vC*mix(.7,1.2,l);
 vec3 w=fwidth(vB)*1.4,e=1.-smoothstep(w*.45,w,vB);o=vec4(mix(c,vec3(.62,1.,.97),max(e.x,max(e.y,e.z))*vE),1);}`;

/* lays the finished arrow patch on the map, pixel for pixel */
const PASTE_VS = HEAD + `void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const PASTE_FS = HEAD + `uniform sampler2D uT;uniform ivec2 uO;out vec4 o;void main(){o=texelFetch(uT,ivec2(gl_FragCoord.xy)-uO,0);}`;

/* The page's own drawing shares the graphics chip, so build one program at a time, in the
   driver's own threads where it can, and let a few frames through in between. */
const par = gl.getExtension('KHR_parallel_shader_compile'), rest = ms => new Promise(r => setTimeout(r, ms));
async function prog(vs, fs, attrs){
  await rest(24);
  
  const p = gl.createProgram();
  for(const [t, s] of [[gl.VERTEX_SHADER, vs],[gl.FRAGMENT_SHADER, fs]]){
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh);
  }
  (attrs || []).forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p); gl.flush(); await rest(8);
  if(par) while(!gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await rest(8);
  if(!gl.getProgramParameter(p, gl.LINK_STATUS)){
    const log = gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p);
    throw new Error('hero-scene shader: ' + log);
  }
  const u = {};
  for(let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++){
    const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]','')] = gl.getUniformLocation(p, n);
  }
  return {p, u};
}

/* ---------- land: a coarse grid, raised where the mountains are ---------- */
const GC = 88, GR = 58, CX = MW/GC, CY = MH/GR;
const SW = MW/2, SH = MH/2, landAt = new Uint8Array(SW*SH);    // 255 on land, 0 at sea: cuts the coastline
{
  const c = new OffscreenCanvas(SW, SH);
  const g = c.getContext('2d', {willReadFrequently:true}); g.setTransform(.5, 0, 0, .5, -X0/2, -Y0/2);
  const fill = (list, color) => { g.beginPath(); for(const a of list){ g.moveTo(a[0], a[1]); for(let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i+1]); g.closePath(); } g.fillStyle = color; g.fill('evenodd'); };
  g.fillStyle = '#000'; g.fillRect(X0, Y0, MW, MH); fill(M.land, '#fff'); fill(M.lakes, '#000');
  const px = g.getImageData(0, 0, SW, SH).data; for(let i = 0; i < landAt.length; i++) landAt[i] = px[i*4];
}

const maskTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SW, SH, 0, gl.RED, gl.UNSIGNED_BYTE, landAt);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

const HT = new Float32Array((GC+1)*(GR+1)), dry = new Uint8Array((GC+1)*(GR+1));
{
  const isLand = (x, y) => landAt[clamp(y/2|0, 0, SH-1)*SW + clamp(x/2|0, 0, SW-1)] > 127;
  const rnd = (i, j) => { const v = Math.sin(i*127.1 + j*311.7)*43758.5453; return v - Math.floor(v); };
  for(const g of SEG){                                       // each range only touches the grid points near it
    const ax = g[0], ay = g[1], dx = g[2]-ax, dy = g[3]-ay, len = dx*dx + dy*dy, w = g[5]+7, far = w*2.45;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, g[2])-far-X0)/CX)), i1 = Math.min(GC, Math.floor((Math.max(ax, g[2])+far-X0)/CX));
    const j0 = Math.max(0, Math.ceil((Math.min(ay, g[3])-far-Y0)/CY)), j1 = Math.min(GR, Math.floor((Math.max(ay, g[3])+far-Y0)/CY));
    for(let j = j0; j <= j1; j++) for(let i = i0; i <= i1; i++){
      const x = X0+i*CX-ax, y = Y0+j*CY-ay, t = clamp((x*dx + y*dy)/len, 0, 1), ex = x-dx*t, ey = y-dy*t, n = j*(GC+1)+i;
      HT[n] = Math.max(HT[n], g[4]*Math.exp(-(ex*ex + ey*ey)/(w*w)*.8)); }
  }
  for(let j = 0; j <= GR; j++) for(let i = 0; i <= GC; i++){
    const n = j*(GC+1)+i, x = (X0+i*CX-400)/210, y = (Y0+j*CY-420)/330; dry[n] = isLand(i*CX, j*CY);
    HT[n] = dry[n] ? RELIEF*(HT[n]*(.62 + .6*rnd(i, j)) + Math.exp(-x*x - y*y)*.09*rnd(j, i+9)) : 0;
  }
}
let grow = 0;                                                // the land rises out of a flat grid as the scene opens
const corner = (i, j) => HT[j*(GC+1)+i];
function rawAt(x, y){                                        // height on the same triangles that are drawn
  const gx = clamp((x-X0)/CX, 0, GC-.001), gy = clamp((y-Y0)/CY, 0, GR-.001), i = gx|0, j = gy|0, u = gx-i, v = gy-j;
  const a = corner(i, j), b = corner(i+1, j), c = corner(i, j+1), d = corner(i+1, j+1);
  if((i+j)&1) return u > v ? b + (a-b)*(1-u) + (d-b)*v : c + (d-c)*u + (a-c)*(1-v);
  return u+v < 1 ? a + (b-a)*u + (c-a)*v : d + (c-d)*(1-u) + (b-d)*(1-v);
}
const groundAt = (x, y) => rawAt(x, y)*grow;

/* ---------- geometry ---------- */
function vao(data, sizes, usage){
  const v = gl.createVertexArray(); gl.bindVertexArray(v);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
  const st = sizes.reduce((a, c) => a + c) * 4; let o = 0;
  sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, st, o); o += s*4; });
  return {v, b};
}
const land = (() => {
  const d = [];
  const tri = (...q) => { const [a, b, c] = q.map(([i, j]) => [X0+i*CX, corner(i, j), Y0+j*CY]);
    const n = cross(b.map((v, k) => v-a[k]), c.map((v, k) => v-a[k])), l = Math.hypot(...n)*Math.sign(n[1]), lit = clamp((-.75*n[0] + .5*n[1] - .43*n[2])/l*1.15, 0, 1), high = (a[1]+b[1]+c[1])/3/RELIEF;
    for(const p of [a, b, c]) d.push(...p, lit, high); };
  for(let j = 0; j < GR; j++) for(let i = 0; i < GC; i++){
    let near = false; for(let y = -1; y < 3 && !near; y++) for(let x = -1; x < 3; x++) if(dry[clamp(j+y, 0, GR)*(GC+1) + clamp(i+x, 0, GC)]) near = true;
    if(!near) continue;                                      // open sea is just the page color
    const a = [i, j], b = [i+1, j], c = [i, j+1], e = [i+1, j+1];           // first corner faces the diagonal
    if((i+j)&1){ tri(b, a, e); tri(c, a, e); } else { tri(a, b, c); tri(e, b, c); }
  }
  const o = vao(new Float32Array(d), [3,2]); o.n = d.length/5; return o;
})();
function lines(list, close){
  const d = [];
  for(const a of list) for(let i = 0; i < a.length - (close ? 0 : 2); i += 2){
    const x = a[i], y = a[i+1], k = (i+2) % a.length, X = a[k], Y = a[k+1], n = Math.ceil(Math.hypot(X-x, Y-y)/8) || 1;
    for(let q = 0; q < n; q++){ const x0 = mix(x, X, q/n), y0 = mix(y, Y, q/n), x1 = mix(x, X, (q+1)/n), y1 = mix(y, Y, (q+1)/n);
      d.push(x0, rawAt(x0, y0), y0, x1, rawAt(x1, y1), y1); } }
  const o = vao(new Float32Array(d), [3,3]); gl.vertexAttribDivisor(0, 1); gl.vertexAttribDivisor(1, 1); o.n = d.length/6; return o;
}
const coast = lines(M.land.concat(M.lakes), true); 
const roads = lines(M.major, false); 

/* The logo's arrow: a low pyramid, x toward its tip, y up through its peak, z to its right. */
const arrowMesh = (() => {
  const d = [], T = [1.44,0,0], B = [-.9,0,.625], C = [-.9,0,-.625], P = [-.39,.40,0], low = p => [p[0]*.97, -.15, p[2]*.97];
  const tri = (a, b, c, col, e) => { const u = b.map((v,i) => v-a[i]), v = c.map((q,i) => q-a[i]), n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]], l = Math.hypot(...n);
    for(const p of [a, b, c]) d.push(...p, n[0]/l, n[1]/l, n[2]/l, ...col, e); };
  tri(T, C, P, [.13,.66,.68], 1); tri(T, P, B, [.05,.49,.54], 1); tri(P, C, B, [.02,.37,.42], 1);
  for(const [a, b] of [[T,B],[B,C],[C,T]]){ tri(a, b, low(b), [.01,.25,.29], 0); tri(a, low(b), low(a), [.01,.25,.29], 0); }
  const o = vao(new Float32Array(d), [3,3,4]); o.n = d.length/10; return o;
})();

const MAXV = 4096, ribData = new Float32Array(MAXV*5), rib = vao(ribData, [3,2], gl.DYNAMIC_DRAW);

const holeP = await prog(HOLE_VS, HOLE_FS, ['aPos']), holeV = vao(new Float32Array(12*12), [2], gl.DYNAMIC_DRAW); let holes = 0;

const landP = await prog(LAND_VS, LAND_FS, ['aPos','aLit']), lineP = await prog(LINE_VS, LINE_FS, ['aA','aB']), ribP = await prog(RIB_VS, RIB_FS, ['aPos','aUV']);

const pasteP = await prog(PASTE_VS, PASTE_FS), logoP = await prog(LOGO_VS, LOGO_FS, ['aPos','aNor','aCol']);

/* ---------- roads as a graph, so the arrow really drives them ----------
   The source roads cross without sharing a point, so points of different
   roads that sit within JOIN px are linked. */
const NX = [], NY = [], ADJ = [], JOIN = 6;
{
  const cell = new Map(), key = (cx, cy) => (cx+500)*4096 + cy + 500, road = [];
  M.major.forEach((a, r) => { for(let i = 0; i < a.length; i += 2){
    const n = NX.length, x = a[i], y = a[i+1]; NX.push(x); NY.push(y); ADJ.push([]); road.push(r);
    if(i){ const L = Math.hypot(x-NX[n-1], y-NY[n-1]); ADJ[n].push(n-1, L); ADJ[n-1].push(n, L); }
    const k = key(x/JOIN|0, y/JOIN|0); cell.has(k) ? cell.get(k).push(n) : cell.set(k, [n]);
  }});
  for(let n = 0; n < NX.length; n++) for(let a = -1; a < 2; a++) for(let b = -1; b < 2; b++)
    for(const m of cell.get(key((NX[n]/JOIN|0)+a, (NY[n]/JOIN|0)+b)) || []){
      const L = Math.hypot(NX[n]-NX[m], NY[n]-NY[m]);
      if(road[m] !== road[n] && L <= JOIN) ADJ[n].push(m, L*1.5 + .5);
    }
}

function nearest(x, y){ let b = 0, bd = 1e12; for(let n = 0; n < NX.length; n++){ const d = (NX[n]-x)**2 + (NY[n]-y)**2; if(d < bd && ADJ[n].length){ bd = d; b = n; } } return [b, Math.sqrt(bd)]; }
function route(from, to, back){                              // A*, a few ms on 4,000 points
  const g = new Float64Array(NX.length).fill(1e12), prev = new Int32Array(NX.length).fill(-1), heap = [];
  const push = (f, n) => { let i = heap.push([f, n]) - 1; while(i){ const p = (i-1)>>1; if(heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if(heap.length){ heap[0] = e; let i = 0; for(;;){ let c = 2*i+1; if(c >= heap.length) break; if(c+1 < heap.length && heap[c+1][0] < heap[c][0]) c++; if(heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  const est = n => Math.hypot(NX[n]-NX[to], NY[n]-NY[to]);
  g[from] = 0; push(est(from), from);
  while(heap.length){
    const n = pop()[1];
    if(n === to){ const p = []; for(let c = n; c >= 0; c = prev[c]) p.push(c); return p.reverse(); }
    for(let i = 0; i < ADJ[n].length; i += 2){
      const m = ADJ[n][i], c = g[n] + ADJ[n][i+1] + (n === from && back.has(m) ? 60 : 0);
      if(c < g[m] - 1e-9){ g[m] = c; prev[m] = n; push(c + est(m), m); }
    }
  }
  return null;
}
const STEP = 1.5;                                            // spacing of drive points
function smooth(nodes, start){
  let p = nodes.map(n => [NX[n], NY[n]]); if(start) p[0] = start;
  p = p.filter((a, i) => !i || i === p.length-1 || Math.hypot(a[0]-p[i-1][0], a[1]-p[i-1][1]) > 6);
  for(let k = 0; k < 4; k++){ const q = [p[0]];
    for(let i = 0; i < p.length-1; i++){ const a = p[i], b = p[i+1]; q.push([a[0]*.75+b[0]*.25, a[1]*.75+b[1]*.25], [a[0]*.25+b[0]*.75, a[1]*.25+b[1]*.75]); }
    q.push(p[p.length-1]); p = q; }
  const out = []; let carry = STEP;
  for(let i = 1; i < p.length; i++){ const a = p[i-1], b = p[i], L = Math.hypot(b[0]-a[0], b[1]-a[1]);
    while(carry <= L){ const t = carry/L; out.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]); carry += STEP; } carry -= L; }
  return out;
}

const stops = STOPS.map(s => { const p = pt(s[1], s[2]); return {name:s[0], n:nearest(p[0], p[1])[0], at:-1e9, slug:s[0].split(', ')[1].toLowerCase().replace(/ /g, '')}; });

/* ---------- the trip ---------- */
const TRAIL = 360, SPEED = 21;                               // map px, map px per second
let path = [], pos = 0, speed = 0, node = stops[0].n, wait = 0, dest = null, arrived = false, bank = 0, steered = false, ring = 1, ringAt = [0,0], heading = 0;
let recent = new Set(), pointer = null;
/* the named place at a road point, or the one it is near */
function placeAt(n){
  let b = null, bd = 34; for(const s of stops){ const d = Math.hypot(NX[s.n]-NX[n], NY[s.n]-NY[n]); if(d < bd){ bd = d; b = s; } }
  return b && {name:(bd < 8 ? '' : 'Near ') + b.name, state:b.name.split(', ')[1], slug:b.slug};
}
function setRoute(target, fromHere){
  const cur = path.length ? path[Math.min(pos|0, path.length-1)] : null;
  const r = route(node, target, recent); if(!r || r.length < 2) return false;
  const add = path.length && fromHere !== true ? path.slice((pos|0)+1).concat(smooth(r)) : smooth(r, cur); if(add.length < 12) return false;
  path = path.slice(0, (pos|0) + 1).concat(add);
  const cut = Math.max(0, (pos|0) - Math.ceil(TRAIL/STEP) - 4); path.splice(0, cut); pos -= cut;
  recent = new Set(r.slice(-14)); node = target;
  dest = {...placeAt(target), x:NX[target], y:NY[target]}; arrived = false; steered = !!fromHere; return true;
}
function nextStop(now){
  let best = null, bs = 1e9;
  for(const s of stops){
    const d = Math.hypot(NX[s.n]-NX[node], NY[s.n]-NY[node]); if(d < 100 || d > 430) continue;
    const turnBack = 1 - (Math.cos(heading)*(NX[s.n]-NX[node]) + Math.sin(heading)*(NY[s.n]-NY[node]))/d;   // 0 straight on, 2 a U-turn
    let c = Math.random()*150 + Math.abs(d-190)*.5 + Math.abs(NY[s.n]-NY[node])*.7 + turnBack*110 + (now - s.at < 240 ? 400 : 0);
    if(pointer && now - pointer.t < 12) c += Math.hypot(NX[s.n]-pointer.x, NY[s.n]-pointer.y)*1.2;   // lean toward the cursor
    if(c < bs){ bs = c; best = s; }
  }
  if(best){ best.at = now; if(setRoute(best.n)) return; }
  wait = 1;
}

{ // open mid-drive, with a trail already behind it
  const a = stops.find(s => s.name.startsWith('Zion')), b = stops.find(s => s.name.startsWith('Estes'));
  node = a.n; setRoute(b.n); a.at = b.at = 0; pos = Math.min(path.length*.45, 170);
}

/* ---------- layout: where the open strip and the text are ---------- */
let quality = 1, W = 1, H = 1, full = 1, dpr = 1, textBox = [0,0,1,1], foot = 0, aim = 0, view = [0, 1e5];
function layout(m){
  if(m){ W = m.W; H = m.H; full = m.dpr; textBox = m.textBox; foot = m.foot; aim = m.aim; holes = m.holes.length/2;
    gl.bindBuffer(gl.ARRAY_BUFFER, holeV.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(m.holes)); }
  dpr = full*quality; const w = Math.round(W*dpr), h = Math.round(H*dpr); if(cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
}

/* ---------- camera ---------- */
const cam = {x:0, y:0, z:0, c:1, s:0, fx:1, fy:1, ox:0, oy:0, d:1};
let camX = null, camY = null, intro = 0;
function aimCamera(dt){
  const p = here(), narrow = W < 760;
  const lead = 10, tx = clamp(p[0] + Math.cos(heading)*lead, narrow ? 60 : 330, narrow ? 1540 : 1300), ty = clamp(p[1], 120, 860);
  if(camX === null){ camX = tx; camY = ty; }
  const k = 1 - Math.exp(-dt*1.6); camX += (tx-camX)*k; camY += (ty-camY)*k;
  const span = narrow ? 330 : clamp(W*.56, 480, 900), pitch = .74;
  const F = 1250, d = F * span / W;
  cam.c = Math.cos(pitch); cam.s = Math.sin(pitch); cam.d = d;
  cam.x = camX; cam.y = d*cam.s; cam.z = camY + d*cam.c;
  cam.fx = 2*F/W; cam.fy = 2*F/H; cam.ox = narrow && W < 600 ? -.38 : 0;   // on a phone it sits left, so the place name fits beside it
  cam.oy = 1 - 2*aim/H;
}
function toScreen(x, h, y){
  const dx = x-cam.x, dy = h-cam.y, dz = y-cam.z, z = -dy*cam.s - dz*cam.c, v = dy*cam.c - dz*cam.s;
  return [(cam.fx*dx/z + cam.ox + 1)*W/2, (1 - cam.fy*v/z - cam.oy)*H/2, z];
}
function toMap(sx, sy){
  const a = (sx/W*2 - 1 - cam.ox)/cam.fx, b = (1 - sy/H*2 - cam.oy)/cam.fy;
  const dy = -cam.s + b*cam.c, dz = -cam.c - b*cam.s; if(dy > -.05) return null;
  const t = -cam.y/dy; return [cam.x + a*t, cam.z + dz*t];
}
function here(){ const i = clamp(pos|0, 0, path.length-2), t = clamp(pos-i, 0, 1), a = path[i], b = path[i+1]; return [mix(a[0],b[0],t), mix(a[1],b[1],t)]; }

/* ---------- drawing ---------- */
let bg = [1,1,1], night = 0, nightTo = 0, bgTo = [1,1,1];
function common(p){
  const u = p.u; gl.useProgram(p.p);
  gl.uniform3f(u.uCam, cam.x, cam.y, cam.z); gl.uniform4f(u.uProj, cam.fx, cam.fy, cam.ox, cam.oy); gl.uniform2f(u.uPitch, cam.c, cam.s);
  gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform1f(u.uDpr, dpr); gl.uniform4fv(u.uText, textBox); gl.uniform1f(u.uFoot, foot);
  gl.uniform1f(u.uNight, night); gl.uniform1f(u.uTextFog, mix(.93, .90, night)); gl.uniform1f(u.uSoft, W < 760 ? 1.45 : 1.6); gl.uniform3fv(u.uBg, bg);
}
let nv = 0;
const vert = (x, h, y, u, v) => { if(nv < MAXV){ ribData.set([x, h, y, u, v], nv*5); nv++; } };
function flush(mode, strip, p1){
  if(nv < 3){ nv = 0; return; }
  gl.bindVertexArray(rib.v); gl.bindBuffer(gl.ARRAY_BUFFER, rib.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribData, 0, nv*5);
  gl.uniform1i(ribP.u.uMode, mode); gl.uniform3fv(ribP.u.uTeal, ROUTE); gl.uniform1f(ribP.u.uP, p1 || 0);
  gl.drawArrays(strip ? gl.TRIANGLE_STRIP : gl.TRIANGLES, 0, nv); nv = 0;
}
function ribbon(from, to, every, width, vOf){
  from = Math.max(0, from); to = Math.min(path.length-1, to);
  for(let q = from; ; q = Math.min(to, q + every)){
    const i = clamp(q|0, 0, path.length-2), t = q-i, a = path[Math.max(0, i-5)], b = path[Math.min(path.length-1, i+6)];
    const x = mix(path[i][0], path[i+1][0], t), y = mix(path[i][1], path[i+1][1], t);
    const L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, nx = -(b[1]-a[1])/L*width, ny = (b[0]-a[0])/L*width, h = groundAt(x, y) + .5;
    vert(x-nx, h, y-ny, -1, vOf(q)); vert(x+nx, h, y+ny, 1, vOf(q));
    if(q >= to) break;
  }
}
function patch(x, y, h, r, ang, len, f){                      // a flat quad laid on the ground
  const c = Math.cos(ang), s = Math.sin(ang), P = (a, b, u, v) => vert(x + a*c - b*s, h, y + a*s + b*c, u, v);
  f(P, r, len);
}
let aimAt = null;                                            // the road point under the cursor
let clock = 0, told = '';

/* The arrow alone gets real edge smoothing: drawn into a small patch, then laid on the map. */
const msaa = gl.createFramebuffer(), flat = gl.createFramebuffer(), arrowTex = gl.createTexture(), smoothC = gl.createRenderbuffer(), smoothD = gl.createRenderbuffer();
let patchS = 0, corner0 = [0, 0];
function drawArrow(p, h, size, scr){
  const S = Math.ceil(scr*dpr*3.8), q = toScreen(p[0], h + size*.4, p[1]);
  if(S !== patchS){ patchS = S; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindRenderbuffer(gl.RENDERBUFFER, smoothC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, S, S);
    gl.bindRenderbuffer(gl.RENDERBUFFER, smoothD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT16, S, S);
    gl.bindTexture(gl.TEXTURE_2D, arrowTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, smoothC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, smoothD);
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, arrowTex, 0); }
  corner0 = [Math.round(q[0]*dpr - S/2), Math.round(cv.height - q[1]*dpr - S/2)];
  gl.bindFramebuffer(gl.FRAMEBUFFER, msaa); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  gl.viewport(-corner0[0], -corner0[1], cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  common(logoP); const lu = logoP.u;
  const ahead = groundAt(p[0]+Math.cos(heading)*size*1.5, p[1]+Math.sin(heading)*size*1.5), sl = clamp(Math.atan2(ahead-h, size*1.5)*.5, -.3, .3);
  const ch = Math.cos(heading), sh = Math.sin(heading), cl = Math.cos(sl), cb = Math.cos(bank), sb = Math.sin(bank);
  const rx = [-sh, 0, ch], f = [ch*cl, Math.sin(sl), sh*cl], y = cross(rx, f).map((v, i) => v*cb + rx[i]*sb);
  gl.uniform3f(lu.uAt, p[0], h + .5 + (.38 + Math.sin(clock*3)*.05)*size, p[1]); gl.uniform1f(lu.uSize, size);
  gl.uniformMatrix3fv(lu.uRot, false, [...f, ...y, ...cross(f, y)]);
  gl.bindVertexArray(arrowMesh.v); gl.drawArrays(gl.TRIANGLES, 0, arrowMesh.n);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function draw(){
  const p = here(), h = groundAt(p[0], p[1]), px = cam.d/1250, size = logoSize();   // px: map units per screen px at the arrow
  drawArrow(p, h, size, size/px);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.disable(gl.SCISSOR_TEST); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if(running()){ // only the part on screen, plus room for a fast scroll
    const a = clamp(view[0]-240, 0, H), b = clamp(view[1]+240, a, H);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor((H-b)*dpr), cv.width, Math.ceil((b-a)*dpr));
  }
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.useProgram(holeP.p); gl.uniform3fv(holeP.u.uBg, bg); gl.bindVertexArray(holeV.v); gl.drawArrays(gl.TRIANGLES, 0, holes);
  const far = cam.d*2.1, wave = [ringAt[0], ringAt[1], ring*330, ring < 1 ? 1-ring : 0];
  common(landP); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.uniform1i(landP.u.uMask, 0);
  gl.uniform1f(landP.u.uGrow, grow); gl.uniform1f(landP.u.uFar, far); gl.uniform4fv(landP.u.uWave, wave);
  gl.bindVertexArray(land.v); gl.drawArrays(gl.TRIANGLES, 0, land.n);

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  common(lineP); gl.uniform1f(lineP.u.uGrow, grow); gl.uniform1f(lineP.u.uFar, far); gl.uniform4fv(lineP.u.uWave, wave);
  const stroke = (o, wide, a, day, dark) => { gl.uniform1f(lineP.u.uWide, wide*dpr); gl.uniform1f(lineP.u.uA, a);
    gl.uniform3fv(lineP.u.uInk, day.map((v, i) => mix(v, dark[i], night))); gl.bindVertexArray(o.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.n); };
  stroke(roads, 2.6, mix(.75, .7, night), [.02,.50,.50], [.16,.80,.78]);
  stroke(coast, 4.2, .95, [.02,.46,.47], [.30,.98,.94]);
  gl.depthMask(true);
  gl.disable(gl.DEPTH_TEST);
  common(ribP);
  const tl = TRAIL/STEP;
  ribbon(pos + 2.2*size/STEP, path.length-1, 1, 2.4*px, q => q*STEP/(13*px));  flush(1, true);
  ribbon(pos-tl, pos, 1, 14*px, q => clamp(1-(pos-q)/tl, 0, 1));    flush(0, true);
  const disc = (x, y, k, mode, p1) => { patch(x, y, groundAt(x, y) + .5, size*k, 0, 0, (P, r) => {
    P(-r,-r,-1,-1); P(r,-r,1,-1); P(r,r,1,1); P(-r,-r,-1,-1); P(r,r,1,1); P(-r,r,-1,1); }); flush(mode, false, p1); };
  if(aimAt) disc(aimAt.x, aimAt.y, .9 + .12*Math.sin(clock*5), 2, .12);
  if(dest && !arrived) for(const k of [0, .5]){ const t = (clock*.55 + k) % 1; disc(dest.x, dest.y, 1.7, 2, t); }      // where it is heading
  if(night > .01) disc(p[0], p[1], 3.4, 3, 0);
  disc(p[0]+.18*size, p[1]+.12*size, 1.25, 4, 1);

  gl.viewport(corner0[0], corner0[1], patchS, patchS);          // the smooth arrow, laid on top
  gl.useProgram(pasteP.p); gl.uniform2i(pasteP.u.uO, corner0[0], corner0[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, arrowTex); gl.uniform1i(pasteP.u.uT, 0);
  gl.bindVertexArray(arrowMesh.v); gl.drawArrays(gl.TRIANGLES, 0, 3);

  // tell the page where the labels go, only when something moved
  const q = toScreen(dest.x, groundAt(dest.x, dest.y), dest.y), g = aimAt && toScreen(aimAt.x, groundAt(aimAt.x, aimAt.y), aimAt.y), near = v => Math.round(v*2)/2;
  const say = {stop:{name:dest.name, state:dest.state, slug:dest.slug, here:arrived, x:near(q[0]), y:near(q[1]), scr:near(size/px), show:intro > .8}, aim:g && {name:aimAt.name, x:near(g[0]), y:near(g[1])}};
  const key = JSON.stringify(say); if(key !== told){ told = key; postMessage(say); }
}

/* ---------- time ---------- */
function step(dt){
  clock += dt; intro = Math.min(1, intro + dt/1.6);
  night += clamp(nightTo-night, -dt/1.1, dt/1.1); const k = 1-Math.exp(-dt*5);
  bg = bg.map((v, i) => Math.abs(bgTo[i]-v) < .002 ? bgTo[i] : mix(v, bgTo[i], k));
  if(intro > .55){
    const left = (path.length-1-pos)*STEP;
    if(arrived){ wait -= dt; if(wait <= 0) nextStop(clock); }
    else if(left < .6){ arrived = true; wait = steered ? 7 : 4.2; ring = 0; ringAt = [dest.x, dest.y]; speed = 0; }
    else { speed = Math.min(speed + dt*14, SPEED, 1.5 + left*1.1); pos = Math.min(path.length-1, pos + speed*dt/STEP); }
    }
  ring = Math.min(1, ring + dt/2.4); grow = ease(intro);
  turn(1-Math.exp(-dt*4)); aimCamera(dt);
}
const logoSize = () => (W < 760 ? 24 : 28) * cam.d/1250;       // map units, so it stays one size on screen
function turn(k){
  bank *= 1 - k*.6;
  const a = path[clamp((pos|0)-2, 0, path.length-1)], b = path[Math.min(path.length-1, (pos|0)+5)];
  if(!a || !b || a === b || pos >= path.length-3) return;
  let d = Math.atan2(b[1]-a[1], b[0]-a[0]) - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d*k; bank += (clamp(d*1.3, -.65, .65) - bank)*k;
}
let calm = false, go = false, last = 0, raf = 0;               // go: on screen, not paused, motion allowed
const running = () => go && !calm;
/* Too slow for this device? Draw fewer pixels. If that does not help, something else is the limit
   (a phone in low power mode holds every page to 30 frames a second), so undo that step and leave it. */
let slow = 0, seen = 0, before = 0, settled = false;
function pace(ms){
  if(settled || ms > 200 || ++seen < 45) return;
  slow = slow ? mix(slow, ms, .06) : ms;
  if(seen < 105) return;
  if(slow < 21){ if(seen > 600) seen = 45; return; }
  if(before && slow > before*.88){ quality /= .75; settled = true; } else { before = slow; quality *= .75; settled = quality < .5; }
  slow = 0; seen = 0; layout();
}
function frame(t){
  raf = 0; if(!running()) return;                            // paused or stilled since this frame was asked for
  if(last) pace(t-last);
  const dt = last ? Math.min(.05, (t-last)/1000) : .016; last = t;
  step(dt); draw(); if(running()) raf = requestAnimationFrame(frame);
}
function still(){
  night = nightTo; bg = bgTo.slice();
  if(calm){ intro = grow = 1; ring = 1; if(!arrived){ pos = path.length-1; arrived = true; const a = path[path.length-6], b = path[path.length-1]; heading = Math.atan2(b[1]-a[1], b[0]-a[0]); bank = 0; } camX = null; }
  aimCamera(0); draw(); }
function wake(){ if(!running()) aimAt = null; if(running()){ if(!raf){ last = 0; raf = requestAnimationFrame(frame); } } else still(); }
cv.addEventListener('webglcontextlost', () => { go = false; postMessage({off:1}); });

const roadAt = p => { const m = toMap(p[0], p[1]); if(!m) return -1; const [n, d] = nearest(m[0], m[1]); return d > 60 ? -1 : n; };
/* preview where a click would send it */
function point(n){
  const c = here(); if(n >= 0 && Math.hypot(NX[n]-c[0], NY[n]-c[1]) < 22) n = -1;      // already there
  if(n < 0){ aimAt = null; return; }
  if(!aimAt || aimAt.n !== n){ const w = placeAt(n); aimAt = {n, x:NX[n], y:NY[n], name:w ? w.name : 'Go here'}; }
}
const handlers = {
  layout(m){ layout(m); aimCamera(0); if(!running()) still(); else draw(); },
  theme(m){ bgTo = m.bg; nightTo = m.night; if(!running()) still(); },
  run(m){ go = m.go; calm = m.calm; wake(); },
  view(v){ view = v; },
  // the cursor nudges where it goes next; over is false when it is over text or a card
  move(m){ const w = toMap(m.at[0], m.at[1]); if(w) pointer = {x:w[0], y:w[1], t:clock}; point(m.over && running() && intro > .8 ? roadAt(m.at) : -1); },
  leave(){ point(-1); },
  click(at){                                                 // a click on open map sends it there now
    if(!running() || intro < .8) return;
    const n = roadAt(at); if(n < 0) return;
    const c = here(), was = [node, recent]; node = nearest(c[0], c[1])[0]; recent = new Set();
    if(setRoute(n, true)){ point(-1); postMessage({went:1}); } else [node, recent] = was;
  }
};
bgTo = boot.theme.bg; bg = bgTo.slice(); night = nightTo = boot.theme.night; layout(boot.layout); view = boot.view; go = boot.run.go; calm = boot.run.calm;
turn(1); aimCamera(0); draw(); postMessage({ready:1}); wake();
return handlers;
}
