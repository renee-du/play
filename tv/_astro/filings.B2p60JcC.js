import{A as e,C as t,E as n,G as r,X as i,_ as a,a as o,b as s,dt as c,ft as l,lt as u,m as d,n as f,o as p,rt as m,ut as h,w as g}from"./three.module.a4Yo-kh0.js";import{t as _}from"./dm-sans-bold.typeface.kd1Le2VX.js";var v=Object.defineProperty,y=(e,t)=>{let n={};for(var r in e)v(n,r,{get:e[r],enumerable:!0});return t||v(n,Symbol.toStringTag,{value:`Module`}),n},b=_,x=-.02,S=.8,ee=1.04,te=.74;function ne(e){let t=1/b.resolution,n=0;for(let r=0;r<e.length;r++){let i=e[r],a=b.glyphs[i];a&&(n+=i===` `?a.ha*t*S:a.ha*t+(b.kerning[i+(e[r+1]??``)]??0)*t+x)}return n-x}function C(e,t,n,r,i){let a=b.glyphs[t]?.o;if(!a)return;let o=a.split(` `),s=e=>n+ +e*i,c=e=>r-+e*i;for(let t=0;t<o.length;){let n=o[t++];if(n===`m`)e.moveTo(s(o[t++]),c(o[t++]));else if(n===`l`)e.lineTo(s(o[t++]),c(o[t++]));else if(n===`q`){let n=s(o[t++]),r=c(o[t++]);e.quadraticCurveTo(s(o[t++]),c(o[t++]),n,r)}else if(n===`b`){let n=s(o[t++]),r=c(o[t++]),i=s(o[t++]),a=c(o[t++]);e.bezierCurveTo(i,a,s(o[t++]),c(o[t++]),n,r)}}}var w=4;function re(e,t,n){let r=t.cols*w,i=t.rows*w,a=document.createElement(`canvas`);a.width=r,a.height=i;let o=a.getContext(`2d`,{willReadFrequently:!0}),s=n/t.pitch*w,c=s/b.resolution,l=(e.length-1)*ee+te,u=i/2-l/2*s+te*s;o.fillStyle=`#fff`,o.beginPath();for(let t of e){let e=r/2-ne(t)/2*s;for(let n=0;n<t.length;n++){let r=t[n],i=b.glyphs[r];i&&(r===` `?e+=i.ha*c*S:(C(o,r,e,u,c),e+=i.ha*c+(b.kerning[r+(t[n+1]??``)]??0)*c+x*s))}u+=ee*s}o.fill(`nonzero`);let d=o.getImageData(0,0,r,i).data,f=new Uint8Array(t.cols*t.rows),p=t.cols,m=-1,h=t.rows,g=-1;for(let e=0;e<t.rows;e++)for(let n=0;n<t.cols;n++){let i=0;for(let t=0;t<w;t++){let a=((e*w+t)*r+n*w)*4+3;for(let e=0;e<w;e++)i+=d[a+e*4]}i/4080>.42&&(f[e*t.cols+n]=1,p=Math.min(p,n),m=Math.max(m,n),h=Math.min(h,e),g=Math.max(g,e))}if(m<0)return f;let _=Math.round((t.cols-1-m-p)/2),v=Math.round((t.rows-1-g-h)/2);if(!_&&!v)return f;let y=new Uint8Array(f.length);for(let e=h;e<=g;e++)for(let n=p;n<=m;n++){if(!f[e*t.cols+n])continue;let r=e+v,i=n+_;r>=0&&r<t.rows&&i>=0&&i<t.cols&&(y[r*t.cols+i]=1)}return y}var T=`abcdefghijklmnopqrstuvwxyz`;function ie(e){return e.map(e=>e.replace(/[a-z’']/g,()=>T[Math.random()*26|0]))}var E=`
precision highp float;
attribute vec2 position;      // quad corner, -1..1
attribute vec2 aHome;         // cell centre, css px
attribute vec2 aRnd;          // two per-dot randoms
attribute vec4 aDyn;          // displacement xy, velocity xy (px, px/s)
attribute vec4 aFx;           // alignment xy, flash, lit
uniform vec2 uRes;            // css px
uniform float uPitch;
uniform float uTime;
uniform float uMotion;
uniform float uDpr;
varying vec2 vLocal;
varying float vSeg;
varying float vR;
varying vec3 vCore;
varying vec3 vEdge;
varying float vHalo;

const vec3 UNLIT  = vec3(0.060, 0.068, 0.185);
const vec3 ROYAL  = vec3(0.188, 0.220, 0.655);
const vec3 BLUE   = vec3(0.353, 0.396, 0.878);
const vec3 VIOLET = vec3(0.451, 0.369, 0.843);
const vec3 VIOLETHI = vec3(0.600, 0.470, 1.000);
const vec3 LAV    = vec3(0.902, 0.871, 0.969);
const vec3 HOT    = vec3(0.950, 0.940, 1.000);
const vec3 MID    = vec3(0.620, 0.650, 1.000);
const vec3 EDGE   = vec3(0.357, 0.388, 1.000);

float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 pos = aHome + aDyn.xy;
  vec2 vel = aDyn.zw;
  vec2 al = aFx.xy;
  float flash = aFx.z;
  float lit = aFx.w;
  float speed = length(vel);
  float alen = length(al);

  // Orientation: the field line it's sitting on, swung toward where it's going.
  vec2 dv = al * 1.0 + vel / 900.0;
  float dl = length(dv);
  vec2 dir = dl > 1e-4 ? dv / dl : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  // Stretch, in pitches: filings lengthen in the field, streaks lengthen with speed.
  float stretch = min(alen * 1.35 + speed / 260.0, 6.0);

  float r0 = uPitch * mix(0.33, 0.41, lit);
  float thin = mix(1.0, 0.62, smoothstep(0.0, 1.6, stretch));
  float r = r0 * thin;
  float seg = stretch * uPitch * 0.5;
  float pad = max(r * 1.6, 1.5 / uDpr) + uPitch * 0.35 * lit;

  vec2 corner = position * vec2(seg + r + pad, r + pad);
  vLocal = corner;
  vSeg = seg;
  vR = r;

  // Idle life: a slow sheen across the sign, and the odd pixel twinkling.
  float heat = clamp(speed / 700.0 + alen * 0.8, 0.0, 1.0);
  float sweep = fract(uTime * 0.085) * 2.6 - 0.8;
  float gx = (aHome.x + aHome.y * 0.35) / uRes.x;
  float sheen = exp(-pow((gx - sweep) / 0.07, 2.0)) * uMotion;
  float breathe = 1.0 + 0.06 * sin(uTime * 1.3 + aRnd.x * 6.283) * uMotion;
  float slot = floor(uTime * 0.45 + aRnd.x * 37.0);
  float h = hash(slot * 12.9898 + aRnd.y * 78.233);
  float ph = fract(uTime * 0.45 + aRnd.x * 37.0);
  float tw = step(mix(0.9975, 0.993, lit), h) * pow(sin(ph * 3.14159), 6.0) * uMotion;

  // Unlit: a dark bead that warms to royal/violet when it moves.
  float glowU = clamp(speed / 700.0, 0.0, 1.0) * 0.32 + alen * 0.42;
  vec3 uCore = UNLIT * (1.0 + 0.6 * tw) + mix(ROYAL, VIOLETHI, heat) * (glowU + tw * 0.35);
  vec3 uEdge = mix(ROYAL, VIOLET, heat) * (glowU * 0.4 + tw * 0.15);
  // Lit: a hot core in a blue halo, shifting violet-lavender with speed.
  float b = breathe * (1.0 + 0.35 * sheen + 0.6 * tw);
  vec3 lCore = mix(HOT, LAV, heat * 0.6) * b;
  vec3 lEdge = mix(mix(MID, EDGE, 0.5), VIOLETHI, heat * 0.8) * b;

  // Long streaks spread the same light over more glass.
  float spread = 1.0 / (1.0 + stretch * 0.3);
  vCore = (mix(uCore, lCore, lit) + mix(VIOLETHI * 0.45, HOT * 0.9, lit) * flash) * spread;
  vEdge = (mix(uEdge, lEdge, lit) + mix(VIOLET * 0.3, LAV * 0.6, lit) * flash) * spread;
  vHalo = mix(0.25 + heat * 0.6, 1.0, lit) + flash;

  vec2 p = pos + dir * corner.x + nrm * corner.y;
  vec2 clip = vec2(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`,D=`
precision highp float;
uniform float uDpr;
varying vec2 vLocal;
varying float vSeg;
varying float vR;
varying vec3 vCore;
varying vec3 vEdge;
varying float vHalo;
void main() {
  vec2 q = vec2(max(abs(vLocal.x) - vSeg, 0.0), vLocal.y);
  float d = length(q);
  float aa = 0.8 / uDpr;
  float disc = 1.0 - smoothstep(vR - aa, vR + aa, d);
  float inner = smoothstep(vR, 0.0, d);
  vec3 col = mix(vEdge * 1.6, vCore, inner * inner) * disc;
  float halo = exp(-d * d / (vR * vR * 2.2));
  col += vEdge * halo * 0.55 * vHalo * (1.0 - disc * 0.5);
  gl_FragColor = vec4(col, 1.0);
}
`,ae=`
precision highp float;
attribute vec3 position;
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,oe=`
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  c = max(c - uThreshold, 0.0);
  gl_FragColor = vec4(c, 1.0);
}
`,se=`
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;
  vec2 o1 = uDir * 1.3846153846, o2 = uDir * 3.2307692308;
  c += (texture2D(tSrc, vUv + o1).rgb + texture2D(tSrc, vUv - o1).rgb) * 0.3162162162;
  c += (texture2D(tSrc, vUv + o2).rgb + texture2D(tSrc, vUv - o2).rgb) * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}
`,O=`
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tBloomA;
uniform sampler2D tBloomB;
uniform vec2 uRes;           // css px
uniform float uTime;
uniform vec3 uPointer;       // x, y (css px), presence
uniform vec4 uShock;         // x, y, radius, strength
uniform vec2 uScan;          // y (css px), strength
uniform float uRadius;
varying vec2 vUv;

const vec3 GROUND = vec3(0.022, 0.027, 0.085);
const vec3 NAVY   = vec3(0.063, 0.098, 0.369);
const vec3 ROYAL  = vec3(0.188, 0.220, 0.655);
const vec3 VIOLET = vec3(0.451, 0.369, 0.843);
const vec3 LAV    = vec3(0.902, 0.871, 0.969);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 c = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // The panel: near-black navy, a touch of lift in the middle.
  vec3 col = GROUND + NAVY * 0.16 * exp(-dot(c, c) * 2.2);
  col *= 1.0 - 0.35 * smoothstep(0.35, 1.1, length(c * vec2(0.8, 1.2)));

  // The magnet's own faint light under the glass.
  float R = min(uRes.x, uRes.y) * 0.32;
  vec2 dp = px - uPointer.xy;
  col += mix(ROYAL, VIOLET, 0.5) * 0.10 * uPointer.z * exp(-dot(dp, dp) / (R * R));

  vec3 scene = texture2D(tScene, vUv).rgb;
  vec3 bloom = texture2D(tBloomA, vUv).rgb * 0.75 + texture2D(tBloomB, vUv).rgb * 0.9;
  col += scene + bloom;

  // Shockwave: a thin lavender ring racing out.
  if (uShock.w > 0.001) {
    float d = length(px - uShock.xy);
    float w = 3.0 + uShock.z * 0.02;
    float ring = exp(-pow((d - uShock.z) / w, 2.0)) + 0.35 * exp(-pow((d - uShock.z + w * 4.0) / (w * 4.0), 2.0));
    col += mix(LAV, VIOLET, 0.4) * ring * uShock.w * 0.28;
  }
  // Refresh: the scanline, with a fading wake above it.
  if (uScan.y > 0.001) {
    float dy = px.y - uScan.x;
    float line = exp(-dy * dy / 6.0);
    float wake = dy < 0.0 ? exp(dy / 40.0) : 0.0;
    col += (LAV * line * 0.22 + ROYAL * wake * 0.07) * uScan.y;
  }
  // Gentle shoulder so stacked streaks glow white instead of clipping flat.
  col = col / (1.0 + max(col - 0.85, 0.0) * 0.6);
  col += (hash(px + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`,k=y({createFilings:()=>j,mount:()=>M}),ce=`let’s du this`,le=240,ue=.58,de=520,fe=.5,A=.42,pe=.8,me=.24,he=.06;function j(f,_){let v={type:s,depthBuffer:!1,stencilBuffer:!1,minFilter:n,magFilter:n},y=new l(1,1,v),b=new l(1,1,v),x=new l(1,1,v),S=new l(1,1,v),C=new l(1,1,v),w=new p,T=new o;T.setAttribute(`position`,new a([-1,-1,0,3,-1,0,-1,3,0],3));let k=(t,n)=>{let a=new r({vertexShader:ae,fragmentShader:t,uniforms:n,depthTest:!1,depthWrite:!1}),o=new e(T,a);o.frustumCulled=!1;let s=new i;return s.add(o),{scene:s,u:n}},j=k(oe,{tSrc:{value:null},uTexel:{value:new u},uThreshold:{value:.24}}),M=k(se,{tSrc:{value:null},uDir:{value:new u}}),N=k(O,{tScene:{value:y.texture},tBloomA:{value:b.texture},tBloomB:{value:S.texture},uRes:{value:new u(1,1)},uTime:{value:0},uPointer:{value:new h(-1e4,-1e4,0)},uShock:{value:new c},uScan:{value:new u},uRadius:{value:24}}),P={uRes:{value:new u(1,1)},uPitch:{value:5},uTime:{value:0},uMotion:{value:+!_},uDpr:{value:1}},ge=new r({vertexShader:E,fragmentShader:D,uniforms:P,blending:2,transparent:!0,depthTest:!1,depthWrite:!1,side:2}),_e=new i,F=null,I=0,L=1,R=1,ve=1,z={cols:0,rows:0,pitch:5,ox:0,oy:0},ye=new Float32Array,B=new Float32Array,V=new Float32Array,H=new Float32Array,U=new Float32Array,be=new Float32Array,W=new Float32Array,xe=new Float32Array,G=new Uint8Array,K=new Uint8Array,q=new Uint8Array,Se=[],J=null,Y=null,Ce=90,we=[],Te=0,Ee=()=>{let n=L/R<1.25,r=n?[`let’s du`,`this`]:[ce],i=Math.max(...r.map(ne)),o=(r.length-1)*ee+te,s=Math.min((n?.84:.8)*L/i,.6*R/o),c=Math.min(7,Math.max(3.6,s/38)),l=Math.floor(L/c),u=Math.floor(R/c);z={cols:l,rows:u,pitch:c,ox:(L-l*c)/2,oy:(R-u*c)/2},Ce=Math.min(130,Math.max(58,Math.min(L,R)*.26)),we=r,Te=s,G=re(r,z,s),Se=[0,1,2].map(()=>re(ie(r),z,s)),I=l*u,ye=new Float32Array(I),B=new Float32Array(I),V=new Float32Array(I*4),H=new Float32Array(I*4),U=new Float32Array(I),be=new Float32Array(I),W=new Float32Array(I),xe=new Float32Array(I).fill(-10),K=new Uint8Array(I),q=new Uint8Array(I);let f=new Float32Array(I*2),p=new Float32Array(I*2);for(let e=0,t=0;e<u;e++)for(let n=0;n<l;n++,t++)ye[t]=z.ox+(n+.5)*c,B[t]=z.oy+(e+.5)*c,f[2*t]=ye[t],f[2*t+1]=B[t],p[2*t]=Math.random(),p[2*t+1]=Math.random(),be[t]=.72+Math.random()*.6,H[4*t+3]=G[t];let _=new g;_.setAttribute(`position`,new a([-1,-1,1,-1,1,1,-1,1],2)),_.setIndex([0,1,2,0,2,3]),_.setAttribute(`aHome`,new t(f,2)),_.setAttribute(`aRnd`,new t(p,2)),J=new t(V,4).setUsage(d),Y=new t(H,4).setUsage(d),_.setAttribute(`aDyn`,J),_.setAttribute(`aFx`,Y),_.instanceCount=I,_.boundingSphere=new m(new h,1e6),F&&(F.geometry.dispose(),_e.remove(F)),F=new e(_,ge),F.frustumCulled=!1,_e.add(F),P.uPitch.value=c},X={x:-1e4,y:-1e4,tx:-1e4,ty:-1e4,vx:0,vy:0,mx:0,my:1,on:0,presence:0},De=(e,t)=>{(X.on===0||X.tx<-1e3)&&(X.x=e,X.y=t),X.tx=e,X.ty=t,X.on=1},Oe=(e,t)=>{X.x=X.tx=e,X.y=X.ty=t,X.vx=X.vy=0,X.on=1},ke=()=>{X.on=0},Z={x:0,y:0,t:-10,r:0,prevR:0,speed:1500,active:!1,scanT:-10},Ae=(e,t)=>{let n=Me;if(Z.x=e,Z.y=t,Z.t=n,Z.prevR=0,Z.r=0,Z.active=!0,Z.speed=Math.max(L,R)*1.5,Z.scanT=n+(_?.05:A),je(),_)for(let e=0;e<I;e++)xe[e]=Z.scanT+B[e]/R*pe,K[e]=1},je=()=>{we.length&&(Se=[0,1,2].map(()=>re(ie(we),z,Te)))},Me=0,Q=0,$=-1,Ne=(e,t)=>{let n=X.x,r=X.y;if(X.on){let e=1-Math.exp(-t*30);X.x+=(X.tx-X.x)*e,X.y+=(X.ty-X.y)*e}let i=(X.x-n)/t,a=(X.y-r)/t,o=1-Math.exp(-t*14);X.vx+=(i-X.vx)*o,X.vy+=(a-X.vy)*o,X.on||(X.vx*=Math.exp(-t*6),X.vy*=Math.exp(-t*6)),X.presence+=(+!!X.on-X.presence)*(1-Math.exp(-t*(X.on?9:5)));let s=Math.hypot(X.vx,X.vy);if(s>30){let e=X.vx/s,n=X.vy/s;e*X.mx+n*X.my<0&&(e=-e,n=-n);let r=1-Math.exp(-t*Math.min(10,s/80));X.mx+=(e-X.mx)*r,X.my+=(n-X.my)*r;let i=Math.hypot(X.mx,X.my)||1;X.mx/=i,X.my/=i}let c=z.pitch,l=c/5,u=X.presence,d=+!_,f=1500*l*d,p=5200*l*d,m=9*d,h=Ce*.34,g=1/(Ce*Ce),v=1/(h*h);if(u>.003){let e=Ce*2.3,t=Math.max(0,Math.floor((X.x-e-z.ox)/c)),n=Math.min(z.cols-1,Math.ceil((X.x+e-z.ox)/c)),r=Math.max(0,Math.floor((X.y-e-z.oy)/c)),i=Math.min(z.rows-1,Math.ceil((X.y+e-z.oy)/c));for(let e=r;e<=i;e++)for(let r=t;r<=n;r++)K[e*z.cols+r]=1}Z.active&&(Z.prevR=Z.r,Z.r=(e-Z.t)*Z.speed,Z.r>Math.hypot(L,R)+50&&(Z.active=!1));let y=620*l*d,b=e-Z.scanT<1.04+.1&&e>=Z.scanT;Q=I,$=-1;let x=X.mx,S=X.my,ee=X.x,te=X.y,ne=X.vx,C=X.vy,w=1-Math.exp(-t*14),re=Math.exp(-t*8),T=Math.exp(-t*2.6),ie=Math.exp(-t*2.5);for(let n=0;n<I;n++){if(Z.active&&d){let t=ye[n]-Z.x,r=B[n]-Z.y,i=Math.sqrt(t*t+r*r);if(i>Z.prevR&&i<=Z.r){let a=4*n,o=1/(i+1),s=Math.max(L,R),c=Z.scanT+B[n]/R*pe;if(G[n]){let l=y*(.35+.65*Math.exp(-i/(.3*s)))*(.4+1*Math.random()),u=(Math.random()-.5)*.9;V[a+2]+=(t*o-r*o*u)*l,V[a+3]+=(r*o+t*o*u)*l,W[n]=Math.max(c,e+.2)}else{let e=y*.32*Math.exp(-i/(.4*s))*(.8+.4*Math.random());V[a+2]+=t*o*e,V[a+3]+=r*o*e}xe[n]=Math.max(c,e+.2),K[n]=1,q[n]=1}}if(!K[n])continue;n<Q&&(Q=n),$=n;let r=4*n,i=V[r],a=V[r+1],o=V[r+2],s=V[r+3],l=H[r],h=H[r+1],E=H[r+2],D=ye[n]+i,ae=B[n]+a,oe=0,se=0,O=0,k=0,ce=0;if(u>.003){let e=D-ee,t=ae-te,n=e*e+t*t;if(O=Math.exp(-n*g)*u,O>.002){let r=Math.sqrt(n)+.001,i=e/r,a=t/r,c=x*i+S*a,l=3*c*i-x,d=3*c*a-S,h=Math.sqrt(l*l+d*d)+1e-6;l/=h,d/=h;let g=Math.min(1,O*1.25);k=l*g,ce=d*g;let _=Math.exp(-n*v)*u;oe+=l*O*f+i*_*p+(ne-o)*O*m,se+=d*O*f+a*_*p+(C-s)*O*m}}let A=e<W[n];if(A)o=o*T+oe*t,s=s*T+se*t;else{let r=e-W[n]<.9&&W[n]>0,c=(r?de:le)*be[n]*(1-.86*O),l=2*(r?fe:ue)*Math.sqrt(c);if(o+=(oe-c*i-l*o)*t,s+=(se-c*a-l*s)*t,O>.002){let e=ie**+O;o*=e,s*=e}}let j=o*o+s*s;if(j>2025e4){let e=4500/Math.sqrt(j);o*=e,s*=e}i+=o*t,a+=s*t,l+=(k-l)*w,h+=(ce-h)*w,E*=re;let M=i*i+a*a;M>c*c*.7&&(q[n]=1),M>U[n]&&(U[n]=M),q[n]&&!A&&O<.05&&M<c*c*.03&&o*o+s*s<900&&(q[n]=0,E=Math.max(E,G[n]?1:.12+Math.min(.25,Math.sqrt(U[n])/(c*6))),U[n]=0,i=0,a=0,o*=.2,s*=.2);let N=G[n],P=e-xe[n];if(A&&d)N=G[n]*.35;else if(P>=0&&P<me){let e=Se[(Math.floor(P/he)+ +(n%7==0))%Se.length];N=e?e[n]:G[n],P<.02&&N&&(E=Math.max(E,.4))}else _&&b&&P<0&&(N=G[n]*.25);V[r]=i,V[r+1]=a,V[r+2]=o,V[r+3]=s,H[r]=l,H[r+1]=h,H[r+2]=E,H[r+3]=N,!A&&O<.002&&M<.0025&&o*o+s*s<4&&l*l+h*h<1e-4&&E<.01&&!(P>=-0&&P<.29)&&!(b&&P<0)&&(V[r]=V[r+1]=V[r+2]=V[r+3]=0,H[r]=H[r+1]=H[r+2]=0,H[r+3]=G[n],K[n]=0,q[n]=0)}$>=Q&&J&&Y&&(J.clearUpdateRanges(),Y.clearUpdateRanges(),J.addUpdateRange(Q*4,($-Q+1)*4),Y.addUpdateRange(Q*4,($-Q+1)*4),J.needsUpdate=!0,Y.needsUpdate=!0),N.u.uPointer.value.set(X.x,X.y,u);let E=e-Z.t;N.u.uShock.value.set(Z.x,Z.y,E*Z.speed,d&&E<1.2?(1-E/1.2)**2:0);let D=(e-Z.scanT)/pe;N.u.uScan.value.set(Z.scanT>=0?D*R:0,D>=0&&D<=1.08?Math.min(1,(1.08-D)*8)*Math.min(1,D*20+.2):0)},Pe=(e,t)=>{P.uTime.value=e,N.u.uTime.value=e,f.setRenderTarget(y),f.render(_e,w);let n=b.width,r=b.height;j.u.tSrc.value=y.texture,j.u.uTexel.value.set(1/y.width,1/y.height),f.setRenderTarget(b),f.render(j.scene,w),M.u.tSrc.value=b.texture,M.u.uDir.value.set(1/n,0),f.setRenderTarget(x),f.render(M.scene,w),M.u.tSrc.value=x.texture,M.u.uDir.value.set(0,1/r),f.setRenderTarget(b),f.render(M.scene,w),j.u.tSrc.value=b.texture,j.u.uTexel.value.set(.5/n,.5/r);let i=j.u.uThreshold.value;j.u.uThreshold.value=0,f.setRenderTarget(S),f.render(j.scene,w),j.u.uThreshold.value=i;let a=S.width,o=S.height;for(let e=0;e<2;e++)M.u.tSrc.value=S.texture,M.u.uDir.value.set((1+e)/a,0),f.setRenderTarget(C),f.render(M.scene,w),M.u.tSrc.value=C.texture,M.u.uDir.value.set(0,(1+e)/o),f.setRenderTarget(S),f.render(M.scene,w);f.setRenderTarget(t),f.render(N.scene,w)};return{resize(e,t,n,r=24){if(e===L&&t===R&&n===ve&&I)return;L=e,R=t,ve=n;let i=Math.round(L*ve),a=Math.round(R*ve);y.setSize(i,a),b.setSize(Math.max(1,i>>2),Math.max(1,a>>2)),x.setSize(Math.max(1,i>>2),Math.max(1,a>>2)),S.setSize(Math.max(1,i>>3),Math.max(1,a>>3)),C.setSize(Math.max(1,i>>3),Math.max(1,a>>3)),P.uRes.value.set(L,R),P.uDpr.value=ve,N.u.uRes.value.set(L,R),N.u.uRadius.value=r,Ee()},move:De,leave:ke,touchDown:Oe,shock:Ae,frame(e,t,n){Me=e,I&&(Ne(e,t),Pe(e,n))},busy:()=>$>=Q||X.presence>.003||Me-Z.scanT<1.24}}function M(e){let t=matchMedia(`(prefers-reduced-motion: reduce)`).matches;e.style.background=`#05061a`,e.style.borderColor=`#0b0e2a`;let n=new f({antialias:!1,alpha:!1,powerPreference:`high-performance`});n.setClearColor(0,1),n.autoClear=!0;let r=n.domElement;r.style.cursor=`default`,r.style.touchAction=`pan-y`,e.append(r);let i=j(n,t),a={down:!1,touch:!1,sx:0,sy:0,st:0},o=e=>{let t=r.getBoundingClientRect();return[e.clientX-t.left,e.clientY-t.top]};r.addEventListener(`pointermove`,e=>{if(a.touch&&!a.down)return;let[t,n]=o(e);i.move(t,n),b()}),r.addEventListener(`pointerenter`,e=>{if(a.touch=e.pointerType!==`mouse`,!a.touch){let[t,n]=o(e);i.move(t,n),b()}}),r.addEventListener(`pointerleave`,()=>{a.touch||i.leave()}),r.addEventListener(`pointerdown`,e=>{a.touch=e.pointerType!==`mouse`;let[t,n]=o(e);a.down=!0,a.sx=t,a.sy=n,a.st=performance.now(),a.touch?i.touchDown(t,n):i.shock(t,n),b()}),r.addEventListener(`pointerup`,e=>{if(a.touch){let[t,n]=o(e);Math.hypot(t-a.sx,n-a.sy)<10&&performance.now()-a.st<350&&i.shock(t,n),i.leave()}a.down=!1,b()}),r.addEventListener(`pointercancel`,()=>{a.down=!1,a.touch&&i.leave()});let s=0,c=0,l=0,u=()=>{let t=e.getBoundingClientRect(),r=Math.max(1,Math.round(t.width)),a=Math.max(1,Math.round(t.height)),o=Math.min(devicePixelRatio||1,2);(r!==s||a!==c||o!==l)&&(s=r,c=a,l=o,n.setPixelRatio(l),n.setSize(s,c,!1),i.resize(s,c,l,parseFloat(getComputedStyle(e).borderTopLeftRadius)||24),b())},d=performance.now(),p=()=>(performance.now()-d)/1e3,m=0,h=0,g=!0,_=!0,v=!1,y=()=>{if(m=0,!g||!_||!s)return;let n=p(),r=Math.min(1/30,Math.max(1/240,n-h||1/60));h=n,i.frame(n,r,null),v||(v=!0,e.classList.add(`loaded`)),(!t||i.busy())&&(m=requestAnimationFrame(y))};function b(){!m&&g&&_&&(h=p(),m=requestAnimationFrame(y))}new ResizeObserver(u).observe(e),new IntersectionObserver(([e])=>{_=e.isIntersecting,_&&b()}).observe(e),document.addEventListener(`visibilitychange`,()=>{g=document.visibilityState===`visible`,g&&b()}),u()}export{k as n,y as r,j as t};