import{A as e,E as t,F as n,L as r,O as i,V as a,W as o,X as s,Z as c,_ as l,a as u,b as d,d as f,dt as p,f as m,ft as h,g,k as _,lt as v,n as y,o as b,s as x,ut as S,y as C,z as w}from"./three.module.a4Yo-kh0.js";import{r as T,t as E}from"./filings.B2p60JcC.js";import{t as D}from"./FontLoader.BFa_Xa-r.js";import{t as O}from"./BufferGeometryUtils.DsqY2x1T.js";import{t as k}from"./dm-sans-bold.typeface.kd1Le2VX.js";import{n as A,t as j}from"./footerSign.frag.B-m19nQn.js";var M=[{segs:[[[-.35,.15],[-.05,.45],[.3,1.1],[.5,1.7],[.48,2.02],[.32,2],[.22,1.6],[.2,1],[.2,.4],[.26,.06],[.45,-.01],[.68,.15],[.95,.42],[1.12,.72],[1.02,.92],[.84,.8],[.76,.46],[.82,.12],[1,-.01],[1.25,.08],[1.45,.35],[1.62,.9],[1.72,1.55]],[[1.72,1.55],[1.66,1],[1.62,.45],[1.64,.1],[1.78,-.01],[1.94,.08],[2.02,.2]]]},{segs:[[[1.4,1],[1.62,1.03],[1.86,1.06],[2.08,1.1]]],mark:!0},{segs:[[[2.36,1.98],[2.33,1.82],[2.28,1.64],[2.22,1.52]]],mark:!0},{segs:[[[2.52,.05],[2.7,.45],[2.9,.95]],[[2.9,.95],[3,.72],[3.08,.45],[3.04,.15],[2.88,0],[2.68,.04],[2.58,.2]]]}],N=[{segs:[[[4.22,.8],[4.04,.97],[3.82,.92],[3.66,.62],[3.66,.25],[3.8,.02],[4.02,.04],[4.18,.25],[4.28,.6],[4.36,1.3],[4.42,2.02]],[[4.42,2.02],[4.36,1.4],[4.3,.8],[4.28,.3],[4.34,.04],[4.5,0],[4.66,.22],[4.8,.6],[4.88,.95]],[[4.88,.95],[4.84,.5],[4.86,.15],[5,0],[5.18,.08],[5.34,.42],[5.44,.95]],[[5.44,.95],[5.4,.5],[5.42,.12],[5.55,0],[5.72,.1],[5.85,.32]]].map(e=>e.map(([e,t])=>[e+.3,t]))}],P=[{segs:[[[6.35,.1],[6.6,.6],[6.82,1.55]],[[6.82,1.55],[6.76,.95],[6.72,.4],[6.75,.08],[6.88,-.01],[7,.06]]]},{segs:[[[6.5,.99],[6.76,1.02],[7.02,1.06],[7.26,1.16],[7.5,1.42],[7.68,1.8],[7.66,2.06],[7.52,2.06],[7.43,1.82],[7.39,1.3],[7.36,.6],[7.34,0]],[[7.34,0],[7.42,.45],[7.58,.82],[7.78,.95],[7.92,.8],[7.95,.45],[7.94,.12],[8.04,-.01],[8.22,.12],[8.34,.45],[8.42,.95]],[[8.42,.95],[8.38,.5],[8.39,.12],[8.52,0],[8.7,.1],[8.8,.3]]]},{segs:[[[8.47,1.47],[8.48,1.43],[8.485,1.39]]],mark:!0},{segs:[[[8.84,.12],[9.02,.5],[9.2,.95]],[[9.2,.95],[9.3,.72],[9.38,.45],[9.34,.15],[9.18,0],[8.98,.04],[8.88,.2]]]}].map(e=>({...e,segs:e.segs.map(e=>e.map(([e,t])=>[e+.55,t]))})),F=.24,I=.01,L=240,R=2.85;function z(e,t){let n=[e[0],...e,e[e.length-1]].map(([e,t])=>[e,t]);n[0]=[2*e[0][0]-e[1][0],2*e[0][1]-e[1][1]];let r=e.length;n[r+1]=[2*e[r-1][0]-e[r-2][0],2*e[r-1][1]-e[r-2][1]];let i=[];for(let e=1;e<n.length-2;e++){let r=n[e-1],a=n[e],o=n[e+1],s=n[e+2],c=(e,t)=>Math.max(1e-4,Math.sqrt(Math.hypot(t[0]-e[0],t[1]-e[1]))),l=0+c(r,a),u=l+c(a,o),d=u+c(o,s),f=Math.max(4,Math.ceil(Math.hypot(o[0]-a[0],o[1]-a[1])/t)*3);for(let t=e===1?0:1;t<=f;t++){let e=l+(u-l)*t/f,n=(t,n,r,i)=>[((i-e)*t[0]+(e-r)*n[0])/(i-r),((i-e)*t[1]+(e-r)*n[1])/(i-r)],c=n(r,a,0,l),p=n(a,o,l,u),m=n(o,s,u,d),h=n(c,p,0,u),g=n(p,m,l,d);i.push(n(h,g,l,u))}}return B(i,t)}function B(e,t){let n=[e[0]],r=0;for(let i=1;i<e.length;i++){let a=e[i-1],o=e[i],s=Math.hypot(o[0]-a[0],o[1]-a[1]),c=t-r;for(;c<=s;)n.push([a[0]+(o[0]-a[0])*c/s,a[1]+(o[1]-a[1])*c/s]),c+=t;r=s-(c-t)}let i=e[e.length-1],a=n[n.length-1];return Math.hypot(a[0]-i[0],a[1]-i[1])>t*.3?n.push(i):n[n.length-1]=i,n}var V=e=>e*e*e*(10-15*e+6*e*e),H=e=>{let t=Math.sign(e),n=Math.abs(e),r=1/(1+.3275911*n);return t*(1-((((1.061405429*r-1.453152027)*r+1.421413741)*r-.284496736)*r+.254829592)*r*Math.exp(-n*n))},U=(e,t=.32)=>{if(e<=0)return 0;if(e>=1)return 1;let n=-2.75*t-.06,r=e*1.06,i=e=>.5*(1+H((Math.log(e)-n)/(t*Math.SQRT2)));return Math.min(1,i(r)/i(1.06))};function ee(e,t=1){let n=ne(t),r=[M,N,P],i=e?[[0,1],[2]]:[[0,1,2]],a=[],o=[],s=n()*6;i.forEach((e,t)=>{let i=e.flatMap(e=>r[e].flatMap(e=>e.segs.flat())),c=(Math.min(...i.map(e=>e[0]+e[1]*F))+Math.max(...i.map(e=>e[0]+e[1]*F)))/2,l=t*2.9;for(let t of e){let e=r[t].flatMap(e=>e.segs.flat().map(e=>e[0]+e[1]*F));o[t]=[(Math.min(...e)+Math.max(...e))/2-c,l-.5];for(let e of r[t]){let r=e.segs.flat(),i=r.reduce((e,t)=>e+t[0],0)/r.length,o=e.mark?1:1+(n()-.5)*.07;a.push({word:t,g:e,segs:e.segs.map(e=>z(e.map(([e,t])=>{let n=i+(e-i)*o,r=t*o;return[n-c+r*F,-(r+.05*Math.sin(n*.5+s)+.018*Math.sin(n*1.6+s*2))+l]}),I))})}}});let c=2,l=40,u=te(a,o,10,t);for(let e=0;e<14;e++){let e=(c+l)/2,n=te(a,o,e,t);n.end-n.start>R?c=e:l=e,u=n}return u}function te(e,t,n,r){let i=ne(r*31+5),a=[],o=[],s=[],c=[],l=1/L,u=e=>e*l,d=(e,t)=>{for(;u(o.length)<=e;){let[e,n,r]=t(u(o.length));o.push(e),s.push(n),c.push(r)}},f=[i()*6.28,i()*6.28,i()*6.28,i()*6.28],p=e=>[.0026*Math.sin(e*2*Math.PI*8.3+f[0])+.0016*Math.sin(e*2*Math.PI*11.7+f[1]),.0024*Math.sin(e*2*Math.PI*9.1+f[2])+.0014*Math.sin(e*2*Math.PI*12.9+f[3])],m=0,h=e[0].segs[0][0],g=h;{let e=[h[0]+.35,h[1]-.25],t=.2;d(t,n=>{let r=V(n/t);return[e[0]+(h[0]-e[0])*r,e[1]+(h[1]-e[1])*r,1-r]}),m=t}let _=m,v=(e,t)=>{let n=g,r=Math.hypot(e[0]-n[0],e[1]-n[1]),i=t?.13+.06*Math.sqrt(r):.065+.05*Math.sqrt(r),a=m,o=t?1:.6,s=(e[0]-n[0])/(r||1),c=(e[1]-n[1])/(r||1),l=Math.min(.04,r*.012);d(a+i,t=>{let r=Math.min(1,(t-a)/i),u=U(r),d=l*Math.sin(Math.PI*Math.min(1,Math.max(0,(r-.55)/.45))),f=o*Math.sin(Math.PI*Math.min(1,r*1.1))**.6;return[n[0]+(e[0]-n[0])*u+s*d,n[1]+(e[1]-n[1])*u+c*d,Math.max(0,f)]}),m=a+i,g=e},y=[];e.forEach(({g:t,segs:r,word:o},s)=>{if(s>0){let t=o!==e[s-1].word,n=m;v(r[0][0],t),t&&y.push({t0:n,t1:m,word:o})}m+=t.mark?.008:.016,d(m,()=>[g[0],g[1],0]);let c=.55+.45*i();r.forEach((e,i)=>{let o=e.length,s=i===r.length-1,l=new Float64Array(o),u=new Float64Array(o);for(let t=0;t<o;t++){let n=e[Math.max(0,t-3)],r=e[t],i=e[Math.min(o-1,t+3)],a=Math.hypot(r[0]-n[0],r[1]-n[1]),s=Math.hypot(i[0]-r[0],i[1]-r[1]),c=Math.hypot(i[0]-n[0],i[1]-n[1]),d=Math.abs((r[0]-n[0])*(i[1]-n[1])-(r[1]-n[1])*(i[0]-n[0]));l[t]=a*s*c>1e-9?2*d/(a*s*c):0;let f=c||1;u[t]=((i[0]-n[0])*-.24+(i[1]-n[1]))/f/Math.hypot(F,1)}for(let e=0;e<4;e++){let e=Float64Array.from(l);for(let t=1;t<o-1;t++)l[t]=(e[t-1]+2*e[t]+e[t+1])/4}let f=new Float64Array(o),h=n*1.35;for(let e=0;e<o;e++){let r=1/Math.max(l[e],.08),i=n*Math.min(r,6)**(1/3)*(1+.28*Math.max(0,u[e])-.08*Math.max(0,-u[e]));i=h*(1-Math.exp(-i/h)),f[e]=i*(t.mark?.9:1)}let _=n*.03;f[0]=_,f[o-1]=s?n*.12:_;let v=n*n*9,y=n*n*5.5;for(let e=1;e<o;e++)f[e]=Math.min(f[e],Math.sqrt(f[e-1]**2+2*v*I));for(let e=o-2;e>=0;e--)f[e]=Math.min(f[e],Math.sqrt(f[e+1]**2+2*y*I));for(let e=0;e<6;e++){let e=Float64Array.from(f);for(let t=2;t<o-2;t++)f[t]=(e[t-2]+2*e[t-1]+3*e[t]+2*e[t+1]+e[t+2])/9;f[1]=(e[0]+e[1]+e[2])/3,f[o-2]=(e[o-3]+e[o-2]+e[o-1])/3}let b=[m];for(let e=1;e<o;e++)b.push(b[e-1]+I/Math.max(n*.02,(f[e]+f[e-1])/2));let x=e.map(([e,t],n)=>{let r=p(b[n]);return[e+r[0],t+r[1]]}),S=new Float64Array(o);for(let e=0;e<o;e++){let r=x[Math.max(0,e-2)],a=x[Math.min(o-1,e+2)],c=Math.hypot(a[0]-r[0],a[1]-r[1])||1,l=((a[0]-r[0])*-.24+(a[1]-r[1]))/c/Math.hypot(F,1),u=Math.min(1,Math.max(0,(l+.05)/.85))**1.3,d=Math.atan2(-(a[1]-r[1]),a[0]-r[0]),p=Math.abs(Math.sin(d-.7)),m=b[e]-b[0],h=b[o-1]-b[e],g=i===0?.5+.5*Math.min(1,m/.05):1,_=s?.35+.65*Math.min(1,h/.06):1,v=Math.exp(-f[e]/(n*.5));S[e]=(.16+.12*p+.72*u*g*_)*(.95+.12*v)*(t.mark?.9:1)}for(let e=0;e<3;e++){let e=Float64Array.from(S);for(let t=1;t<o-1;t++)S[t]=(e[t-1]+2*e[t]+e[t+1])/4}a.push({pts:x.map(([e,t],n)=>({x:e,y:t,t:b[n],w:S[n]})),startPool:i===0?c:.4,endPool:s?.45:.4});let C=0;d(b[o-1],e=>{for(;C<o-2&&b[C+1]<e;)C++;let t=Math.max(0,Math.min(1,(e-b[C])/Math.max(1e-6,b[C+1]-b[C])));return[x[C][0]+(x[C+1][0]-x[C][0])*t,x[C][1]+(x[C+1][1]-x[C][1])*t,0]}),m=b[o-1],g=x[o-1],c=0,s||(m+=.022,d(m,()=>[g[0],g[1],0]))}),m+=.006,d(m,()=>[g[0],g[1],0])});let b=m,x=[],S=[],C=t[e[0].word];for(let e=0;e<o.length;e++){let n=e*l,r=C[0],i=C[1],a=C;for(let e of y){let o=t[e.word],s=e.t0-.08,c=e.t1+.16;if(n>=c)r=o[0],i=o[1],a=o;else{if(n>s){let e=V((n-s)/(c-s));r=a[0]+(o[0]-a[0])*e,i=a[1]+(o[1]-a[1])*e}break}}x.push(r),S.push(i)}let w=o[0],T=s[0];for(let e=0;e<o.length;e++)w+=(o[e]-w)*(1-Math.exp(-.004166666666666667/.3)),T+=(s[e]-T)*(1-Math.exp(-.004166666666666667/.3)),x[e]+=(w-x[e])*.2,S[e]+=(T-S[e])*.1;let E=a.flatMap(e=>e.pts.map(e=>e.x)),D=a.flatMap(e=>e.pts.map(e=>e.y));return{runs:a,pen:{x:Float32Array.from(o),y:Float32Array.from(s),z:Float32Array.from(c),n:o.length,dt:l},hand:{x:Float32Array.from(x),y:Float32Array.from(S)},start:_,end:b,box:{x0:Math.min(...E),y0:Math.min(...D),x1:Math.max(...E),y1:Math.max(...D)}}}function ne(e){return()=>{e|=0,e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}var re=[[.095,.2],[.115,.26],[.14,.33],[.175,.4],[.215,.47],[.25,.53],[.268,.562],[.288,.565],[.288,.54],[.262,.5],[.228,.45],[.195,.39],[.165,.33],[.137,.27],[.11,.2],[.082,.12],[.058,.04],[.042,-.04],[.045,-.11],[.08,-.168],[.14,-.193],[.2,-.183],[.25,-.148],[.285,-.105],[.3,-.085]],ie=[[-.042,.345],[.05,.349],[.15,.353],[.25,.357],[.33,.36],[.372,.36]],ae=[[0,.065],[.035,.12],[.072,.19],[.103,.25],[.127,.3],[.133,.35],[.137,.384],[.162,.396],[.188,.386],[.199,.35],[.192,.31],[.172,.29],[.152,.29],[.143,.25],[.144,.17],[.144,.1],[.137,.03],[.117,-.01],[.087,-.025],[.052,-.015],[.042,.015],[.047,.035]],oe=(e,t)=>e.map(([e,n])=>[e+t,n]),se=.472,ce={"let’s":[{kind:`write`,parts:[{letter:`l`,pts:[[.118,.235],[.16,.3],[.197,.355],[.228,.405],[.255,.455],[.275,.5],[.284,.535],[.27,.556],[.245,.552],[.222,.52],[.198,.465],[.172,.4],[.14,.32],[.108,.23],[.075,.13],[.045,.03],[.033,-.06],[.045,-.13],[.085,-.18],[.145,-.196],[.205,-.175],[.25,-.135],[.285,-.095]]}]},{kind:`write`,parts:[{letter:`e`,pts:[[.305,.175],[.345,.22],[.39,.275],[.422,.325],[.428,.368],[.408,.392],[.38,.385],[.352,.36],[.325,.31],[.3,.24],[.28,.165],[.268,.09],[.272,.025],[.295,-.007],[.33,-.014],[.38,0],[.44,.05],[.5,.11],[.548,.17]]},{letter:`t`,pts:oe(re,se)}]},{kind:`cross`,parts:[{letter:`t-cross`,pts:oe(ie,se)}]},{kind:`tick`,parts:[{letter:`’`,pts:[[.862,.497],[.85,.45],[.828,.405],[.8,.37],[.788,.36]]}]},{kind:`write`,parts:[{letter:`s`,pts:oe(ae,.94)}]}],du:[{kind:`write`,parts:[{letter:`d`,pts:[[.268,.365],[.225,.352],[.172,.305],[.12,.238],[.07,.162],[.03,.092],[.004,.035],[.008,.002],[.038,-.004],[.082,.026],[.13,.075],[.18,.13],[.225,.19],[.262,.24],[.292,.285],[.315,.352],[.35,.43],[.39,.52],[.435,.608],[.478,.678],[.505,.728],[.527,.744],[.542,.725],[.528,.69],[.48,.64],[.44,.59],[.402,.52],[.365,.45],[.335,.39],[.305,.32],[.283,.25],[.262,.19],[.247,.135],[.232,.08],[.22,.025],[.214,-.04],[.222,-.088],[.237,-.104],[.253,-.09]]},{letter:`d→u`,join:!0,pts:[[.253,-.09],[.285,-.055],[.318,-.01],[.338,.03]]},{letter:`u`,pts:[[.338,.03],[.358,.1],[.382,.2],[.408,.3],[.435,.375],[.452,.4],[.448,.37],[.425,.3],[.398,.2],[.372,.1],[.353,.035],[.35,.002],[.37,-.003],[.395,.03],[.432,.1],[.47,.18],[.508,.26],[.542,.33],[.568,.378],[.585,.394],[.58,.36],[.562,.3],[.538,.22],[.517,.14],[.506,.07],[.506,.022],[.522,0],[.552,.006],[.592,.042],[.632,.1],[.664,.158],[.684,.205]]}]}],this:[{kind:`write`,parts:[{letter:`t`,pts:re}]},{kind:`cross`,parts:[{letter:`t-cross`,pts:ie}]},{kind:`write`,parts:[{letter:`h`,pts:[[.51,.612],[.475,.55],[.44,.47],[.405,.38],[.37,.29],[.335,.19],[.3,.09],[.272,.02],[.262,0],[.29,.04],[.32,.1],[.36,.185],[.408,.26],[.448,.325],[.474,.352],[.493,.352],[.487,.31],[.47,.25],[.448,.18],[.432,.1],[.427,.04],[.437,0],[.462,-.01],[.5,.01],[.548,.062],[.588,.138],[.62,.21]]},{letter:`i`,pts:[[.62,.21],[.642,.275],[.664,.333],[.68,.37],[.687,.378],[.676,.35],[.655,.28],[.63,.2],[.61,.12],[.6,.05],[.604,.002],[.625,-.018],[.66,-.014],[.7,.012],[.75,.06],[.786,.11],[.802,.135]]}]},{kind:`dot`,parts:[{letter:`i-dot`,pts:[[.7,.468],[.733,.52],[.764,.568]]}]},{kind:`write`,parts:[{letter:`s`,pts:oe(ae.slice(1),.763)}]}]},le=.07;ce[`let’s`].slice(1).forEach(e=>e.parts.forEach(e=>{e.pts=oe(e.pts,le)}));var W=e=>{let t=Math.sign(e),n=Math.abs(e),r=1/(1+.3275911*n);return t*(1-((((1.061405429*r-1.453152027)*r+1.421413741)*r-.284496736)*r+.254829592)*r*Math.exp(-n*n))},G=.25,ue=-2.5*G,de=Math.exp(ue-2.5*G),fe=e=>.5*(1+W((Math.log(de+e*(1-de))-ue)/(G*Math.SQRT2))),pe=fe(0),me=fe(1),K=e=>e<=0?0:e>=1?1:(fe(e)-pe)/(me-pe);function q(e,t,n,r,i,a=!1){let o=e.length,s=new Float64Array(o),c=new Float64Array(o),l=Math.max(2,Math.round(.035*n/t));for(let t=0;t<o;t++){let n=e[Math.max(0,t-l)],r=e[t],i=e[Math.min(o-1,t+l)],a=r[0]-n[0],u=r[1]-n[1],d=i[0]-r[0],f=i[1]-r[1],p=Math.hypot(a,u),m=Math.hypot(d,f);if(p<1e-9||m<1e-9)continue;let h=(a*d+u*f)/(p*m);s[t]=Math.acos(Math.max(-1,Math.min(1,h))),c[t]=h}let u=Math.round(.1*n/t),d=[];for(let e=l;e<o-l;e++){if(s[e]<.6)continue;let t=!0;for(let n=-l;n<=l;n++)if(s[e+n]>s[e]||s[e+n]===s[e]&&n<0){t=!1;break}t&&d.push(e)}for(let t=l;t<o-l;t++)(e[t][1]-e[t-l][1])*(e[t+l][1]-e[t][1])<0&&s[t]>.35&&d.push(t);d.sort((e,t)=>e-t);let f=[0];for(let e of d)e-f[f.length-1]>=u&&o-1-e>=u&&f.push(e);f.push(o-1);let p=[];for(let o=0;o<f.length-1;o++){let s=f[o],l=f[o+1],u=(l-s)*t/n,d=(e[l][1]-e[s][1])/Math.max(1e-6,(l-s)*t),m=d>.3?.8:d<-.3?1.22:1.1,h=(.035+.085*u**.8)*m*i(s)*(.86+.28*r());a&&(h*=.7);let g=o<f.length-2?c[l]:1,_=g<-.3?.1:g<.3?.2:.36,v=g<-.3&&!a&&r()<.5?.025+.04*r():0;p.push({s0:s,s1:l,dur:h,overlap:_*(.8+.4*r()),pause:v})}let m=[],h=0;p.forEach((e,t)=>{m.push(h),h+=t<p.length-1?e.dur*(1-e.overlap)+e.pause:e.dur});let g=Math.max(...p.map((e,t)=>m[t]+e.dur)),_=e=>{let t=0;return p.forEach((n,r)=>{t+=(n.s1-n.s0)*K((e-m[r])/n.dur)}),t},v=Array(o).fill(g),y=Math.max(400,Math.ceil(g*4e3)),b=1,x=0,S=0;for(let e=1;e<=y&&b<o;e++){let t=e/y*g,n=_(t);for(;b<o&&b<=n;)v[b]=x+(t-x)*(b-S)/Math.max(1e-9,n-S),b++;x=t,S=n}v[0]=0;for(let e=1;e<o;e++)v[e]<=v[e-1]&&(v[e]=v[e-1]+1e-4);return{T:v,subs:p}}var J=240,he=.75,ge=3.8,Y=.012;function _e(e,t){if(e.length<2)return e.slice();let n=[e[0]],r=[[2*e[0][0]-e[1][0],2*e[0][1]-e[1][1]],...e,[2*e[e.length-1][0]-e[e.length-2][0],2*e[e.length-1][1]-e[e.length-2][1]]],i=(e,t)=>Math.max(1e-4,Math.sqrt(Math.hypot(t[0]-e[0],t[1]-e[1])));for(let e=1;e<r.length-2;e++){let a=r[e-1],o=r[e],s=r[e+1],c=r[e+2],l=i(a,o),u=l+i(o,s),d=u+i(s,c),f=Math.max(2,Math.ceil(Math.hypot(s[0]-o[0],s[1]-o[1])/t));for(let e=1;e<=f;e++){let t=l+(u-l)*e/f,r=(e,n,r,i)=>[((i-t)*e[0]+(t-r)*n[0])/(i-r),((i-t)*e[1]+(t-r)*n[1])/(i-r)],i=r(a,o,0,l),p=r(o,s,l,u),m=r(s,c,u,d),h=r(i,p,0,u),g=r(p,m,l,d);n.push(r(h,g,l,u))}}return n}function ve(e,t,n){let{A:r,M:i,dt:a,W:o,H:s}=n,c=(e,t)=>{let n=Math.floor(e-.5),r=Math.floor(t-.5),i=e-.5-n,c=t-.5-r;if(n<0||r<0||n>=o-1||r>=s-1)return 0;let l=r*o+n;return(a[l]*(1-i)+a[l+1]*i)*(1-c)+(a[l+o]*(1-i)+a[l+o+1]*i)*c},l=[],u=0;for(let n=0;n<e.length;n++){let d=e[n],f=ce[d.text];if(!f)return null;for(let e of f){let f=[],p=[],m=[];for(let n of e.parts){let e=u++;n.pts.forEach(([r,i],a)=>{a===0&&f.length?p[p.length-1]||=!!n.join:(f.push([d.x+r*t,d.base-i*t]),p.push(!!n.join),m.push(e))})}let h=B(_e(f,.5),1),g=e=>{let t=0,n=1/0;for(let r=0;r<f.length;r++){let i=Math.hypot(f[r][0]-e[0],f[r][1]-e[1]);i<n&&(n=i,t=r)}return t},_=h.length,v=h.map(g),y=v.map(e=>p[e]&&(e+1>=f.length||p[e+1]||p[Math.max(0,e-1)])),b=t*.035,x=new Float64Array(_),S=h.map(()=>[0,0]);for(let e=0;e<_;e++){let t=h[Math.max(0,e-2)],n=h[Math.min(_-1,e+2)],r=-(n[1]-t[1]),i=n[0]-t[0],a=Math.hypot(r,i)||1;r/=a,i/=a,S[e]=[r,i];let o=Math.ceil(b/.5),s=[];for(let t=-o;t<=o;t++)s.push(c(h[e][0]+r*t*.5,h[e][1]+i*t*.5));let l=-1;for(let e=0;e<=o&&l<0;e++)s[o+e]>0?l=o+e:s[o-e]>0&&(l=o-e);if(l<0)continue;let u=l,d=l;for(;u>0&&s[u-1]>0;)u--;for(;d<s.length-1&&s[d+1]>0;)d++;let f=l,p=-1/0;for(let e=u;e<=d;e++){let t=s[e]-.3*Math.abs(e-o)*.5;t>p&&(p=t,f=e)}x[e]=(f-o)*.5}let C=Math.max(3,Math.round(t*.02)),w=h.map((e,t)=>{let n=0,r=0;for(let e=-C;e<=C;e++){let i=t+e;if(i<0||i>=_)continue;let a=Math.exp(-(e*e)/(C*C*.5));n+=x[i]*a,r+=a}let i=S[t],a=n/r;return[e[0]+i[0]*a,e[1]+i[1]*a]}),T=t*.013;for(let e=0;e<_;e++){if(!y[e])continue;let[t,n]=w[e],c=Math.ceil(T+1.5);for(let e=-c;e<=c;e++)for(let l=-c;l<=c;l++){let c=Math.floor(t)+l,u=Math.floor(n)+e;if(c<1||u<1||c>=o-1||u>=s-1)continue;let d=Math.hypot(c+.5-t,u+.5-n),f=Math.max(0,Math.min(1,T+.5-d));if(f<=0)continue;let p=u*o+c,m=Math.round(f*255);m>r[p]&&(r[p]=m),r[p]>=64&&(i[p]=1,a[p]=Math.max(a[p],Math.max(.5,T-d+.5)))}}l.push({pts:w,kind:e.kind,word:n,letter:h.map((e,t)=>m[v[t]])})}}return l}function ye(e,t,n){let r=ne(n*53+11),i=new Map,a=e=>{let t=i.get(e);return t===void 0&&(t=.86+.28*r(),i.set(e,t)),t},o=new Map,s=e.map(e=>{let t=B(e.pts,Y);for(let e=0;e<3;e++){let e=t.map(e=>[e[0],e[1]]);for(let n=2;n<t.length-2;n++)for(let r of[0,1])e[n][r]=(t[n-2][r]+2*t[n-1][r]+3*t[n][r]+2*t[n+1][r]+t[n+2][r])/9;t=e}let n=t.map((n,r)=>e.letter[Math.min(e.letter.length-1,Math.round(r/Math.max(1,t.length-1)*(e.letter.length-1)))]),r=(t.length-1)*Y,i=o.get(e.word)??0;return e.kind===`write`&&o.set(e.word,i+r),{...e,pts:t,letter:n,len:r,from:e.kind===`write`?i:-1}}),c=new Map,l=new Map;s.forEach(e=>{c.has(e.word)||c.set(e.word,.9+.2*r()),!l.has(e.word)&&e.kind===`write`&&l.set(e.word,e.letter[0])});let u=s.map(e=>{let t=o.get(e.word)||1,n=c.get(e.word);return q(e.pts,Y,1,r,r=>{if(e.from<0)return .9*n;let i=Math.min(1,(e.from+r*Y)/t),o=1.08-.16*i,s=1+.3*Math.max(0,(i-.85)/.15)**2,c=e.letter[r]===l.get(e.word)?1.18:1;return o*s*c*n*a(e.letter[r])},e.kind!==`write`)}),d=s.map((e,t)=>{let n=e.kind===`dot`?.025+.015*r():.045+.025*r();if(!t)return{pre:0,air:0,hover:0,dwell:n};let i=s[t-1],a=i.pts[i.pts.length-1],o=e.pts[0],c=Math.hypot(o[0]-a[0],o[1]-a[1]),l=e.word!==i.word,u=l?.03+.03*r():r()<.4?.025+.03*r():0,d=l?.14+.03*Math.sqrt(c)+.03*r():.05+.03*Math.sqrt(c)+.02*r(),f=l?.08+.1*r():e.kind===`cross`||e.kind===`tick`?.03+.04*r():0;return{pre:u*he,air:d*he,hover:f*he,dwell:n}}),f=u.reduce((e,t)=>e+t.T[t.T.length-1],0),p=d.reduce((e,t)=>e+t.pre+t.air+t.hover+t.dwell,0),m=Math.min(1.6,Math.max(.3,(ge-p)/f)),h=[],g=[],_=[],v=1/J,y=(e,t)=>{for(;h.length*v<=e;){let[e,n,r]=t(h.length*v);h.push(e),g.push(n),_.push(r)}},b=[r()*6.28,r()*6.28,r()*6.28,r()*6.28],x=e=>[.0022*Math.sin(e*2*Math.PI*8.3+b[0])+.0013*Math.sin(e*2*Math.PI*11.7+b[1]),.002*Math.sin(e*2*Math.PI*9.1+b[2])+.0012*Math.sin(e*2*Math.PI*12.9+b[3])],S=s[0].pts[0],C=.08;{let e=[S[0]+.03,S[1]-.02];y(C,t=>{let n=V(t/C);return[e[0]+(S[0]-e[0])*n,e[1]+(S[1]-e[1])*n,.25*(1-n)]})}let w=C,T=S,E=[],D=[];s.forEach((e,t)=>{let n=d[t];if(t){let r=T,i=e.pts[0],a=e.word!==s[t-1].word,o=a?1:.55,c=a?.35:.2;y(w+n.pre,()=>[r[0],r[1],0]);let l=w+n.pre,u=n.air;y(l+u,e=>{let t=Math.min(1,(e-l)/u),n=K(t),a=Math.max(c*t,o*Math.sin(Math.PI*Math.min(1,t*1.15))**.7);return[r[0]+(i[0]-r[0])*n,r[1]+(i[1]-r[1])*n,a]});let d=l+u;y(d+n.hover,e=>{let t=Math.min(1,(e-d)/Math.max(1e-6,n.hover));return[i[0],i[1],c*(1-V(t))]}),a&&D.push({t0:l,t1:d+n.hover,word:e.word}),w=d+n.hover,T=i}let r=w;w+=n.dwell,y(w,()=>[T[0],T[1],0]);let i=u[t].T.map(e=>w+e*m);i[0]=r;let a=e.pts.map(([e,t],n)=>{let r=x(i[n]);return[e+r[0],t+r[1]]}),o=a.length,c=0;y(i[o-1],e=>{for(;c<o-2&&i[c+1]<e;)c++;let t=Math.max(0,Math.min(1,(e-i[c])/Math.max(1e-6,i[c+1]-i[c])));return[a[c][0]+(a[c+1][0]-a[c][0])*t,a[c][1]+(a[c+1][1]-a[c][1])*t,0]}),E.push({pts:e.pts,T:i,retrace:e.pts.map(()=>!1),word:e.word,mark:e.kind!==`write`}),w=i[o-1],T=a[o-1]});let O=w;y(O+1/J,()=>[T[0],T[1],0]);let k=[],A=[],j=t[s[0].word];for(let e=0;e<h.length;e++){let n=e*v,r=j[0],i=j[1],a=j;for(let e of D){let o=t[e.word],s=e.t0-.1,c=e.t1+.22;if(n>=c)r=o[0],i=o[1],a=o;else{if(n>s){let e=V((n-s)/(c-s));r=a[0]+(o[0]-a[0])*e,i=a[1]+(o[1]-a[1])*e}break}}k.push(r+.06*Math.sin(n*1.1+b[0])+.03*Math.sin(n*2.3+b[1])),A.push(i+.035*Math.sin(n*.8+b[2])+.02*Math.sin(n*1.9+b[3]))}let M=h[0],N=g[0],P=0,F=0,I=2*Math.PI*1.6;for(let e=0;e<h.length;e++)P+=(I*I*(h[e]-M)-2*I*P)*v,F+=(I*I*(g[e]-N)-2*I*F)*v,M+=P*v,N+=F*v,k[e]+=(M-k[e])*.22,A[e]+=(N-A[e])*.12;return{timed:E,pen:{x:Float32Array.from(h),y:Float32Array.from(g),z:Float32Array.from(_),n:h.length,dt:v},hand:{x:Float32Array.from(k),y:Float32Array.from(A)},start:C,end:O}}var be={kristi:{family:`Kristi`,url:`./fonts/kristi.woff2`},"nothing-you-could-do":{family:`Nothing You Could Do`,url:`./fonts/nothing-you-could-do.woff2`},"la-belle-aurore":{family:`La Belle Aurore`,url:`./fonts/la-belle-aurore.woff2`}},xe=e=>`${be[e].family} Pen`,Se=new Map;function Ce(e){let t=Se.get(e);if(!t){let n=be[e];t=new FontFace(xe(e),`url(${n.url}) format('woff2')`).load().then(e=>{document.fonts.add(e)}),Se.set(e,t)}return t}var we=.012,Te=240,Ee=3,X=.2,Z=e=>e?[`let’s du`,`this`]:[`let’s du this`];function De(e,t,n){let r=document.createElement(`canvas`).getContext(`2d`),i=`"${xe(e)}"`;r.font=`100px ${i}`;let a=n/Math.max(.2,r.measureText(`x`).actualBoundingBoxAscent/100);r.font=`${a}px ${i}`;let o=r.measureText(` `).width*1.15,s=r.measureText(Z(!1)[0]),c=s.actualBoundingBoxAscent,l=s.actualBoundingBoxDescent,u=Math.max((c+l)*.9,n*2.7),d=Z(t).map((e,t)=>{let n=0,i=e.split(` `).map(e=>{let t=r.measureText(e),i={text:e,x:n,ix0:n-t.actualBoundingBoxLeft,ix1:n+t.actualBoundingBoxRight};return n+=t.width+o,i}),a=Math.min(...i.map(e=>e.ix0)),s=Math.max(...i.map(e=>e.ix1));return{words:i,shift:-(a+s)/2,base:t*u,width:s-a}}),f=Math.ceil(n*.4),p=Math.max(...d.map(e=>e.width)),m=Math.ceil(p+f*2),h=Math.ceil(c+l+u*(d.length-1)+f*2),g=m/2,_=f+c;return{size:a,fam:i,W:m,H:h,lines:d.map(e=>({...e,words:e.words.map(t=>({...t,x:t.x+e.shift+g,ix0:t.ix0+e.shift+g,ix1:t.ix1+e.shift+g})),base:e.base+_}))}}var Oe=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];function ke(e,t,n){let r=Oe.map(([e,n])=>e+n*t),i=!0;for(;i;){i=!1;for(let t of[0,1]){let a=[];for(let i of n){if(!e[i])continue;let n=r.map(t=>e[i+t]),o=n[0]+n[1]+n[2]+n[3]+n[4]+n[5]+n[6]+n[7];if(o<2||o>6)continue;let s=0;for(let e=0;e<8;e++)!n[e]&&n[(e+1)%8]&&s++;s===1&&((t===0?n[0]*n[2]*n[4]||n[2]*n[4]*n[6]:n[0]*n[2]*n[6]||n[0]*n[4]*n[6])||a.push(i))}for(let t of a)e[t]=0;a.length&&(i=!0)}n=n.filter(t=>e[t])}return n}function Ae(e,t,n){let r=Oe.map(([e,n])=>e+n*t);for(let t=0;t<4;t++){let t=0;for(let i of n){if(!e[i])continue;let n=[];for(let t=0;t<8;t++)e[i+r[t]]&&n.push(t);if(n.length<2)continue;let a=new Set([n[0]]),o=[n[0]];for(;o.length;){let e=o.pop();for(let t of n)a.has(t)||Math.abs(Oe[e][0]-Oe[t][0])<=1&&Math.abs(Oe[e][1]-Oe[t][1])<=1&&(a.add(t),o.push(t))}a.size===n.length&&(e[i]=0,t++)}if(n=n.filter(t=>e[t]),!t)break}return n}function je(e,t,n){let r=Oe.map(([e,n])=>e+n*t),i=t=>r.map(e=>t+e).filter(t=>e[t]),a=new Map;for(let e of n)a.set(e,i(e).length);let o=new Map,s=[],c=e=>{let n=s.length,r=0,i=0;for(let a of e)o.set(a,n),r+=a%t,i+=Math.floor(a/t);return s.push({x:r/e.length+.5,y:i/e.length+.5,px:e,edges:[],comp:-1}),n};for(let e of n){if(a.get(e)===2||o.has(e))continue;let t=[e],n=new Set([e]);for(let e=0;e<t.length;e++)for(let r of i(t[e]))!n.has(r)&&a.get(r)!==2&&(n.add(r),t.push(r));c(t)}let l=[],u=new Set,d=new Set,f=(e,t,n)=>{if(e===t&&n.length<3)return;let r=l.length;l.push({a:e,b:t,px:n,pts:[],len:0,visited:!1}),s[e].edges.push(r),s[t].edges.push(r)},p=(e,t,n)=>{let r=[t];u.add(t);let a=e,s=t;for(;;){let e=i(s).find(e=>e!==a&&(r.length!==1||o.get(e)!==n||o.get(a)!==n));if(e===void 0)return{px:r,end:n};if(o.has(e))return{px:r,end:o.get(e)};if(u.has(e))return{px:r,end:-1};u.add(e),r.push(e),a=s,s=e}};s.forEach((e,t)=>{for(let n of e.px)for(let e of i(n))if(o.has(e)){let n=o.get(e);if(n!==t){let e=t<n?`${t},${n}`:`${n},${t}`;d.has(e)||(d.add(e),f(t,n,[]))}}else if(!u.has(e)){let{px:r,end:i}=p(n,e,t);i>=0&&f(t,i,r)}});for(let e of n){if(u.has(e)||o.has(e))continue;let t=c([e]),n=i(e)[0];if(n===void 0)continue;let{px:r}=p(e,n,t);f(t,t,r)}return{nodes:s,edges:l}}function Me(e,t,n=2){let r=e;for(let e=0;e<t;e++){let e=r.map(e=>[e[0],e[1]]);for(let t=1;t<r.length-1;t++){let i=0,a=0,o=0;for(let e=-n;e<=n;e++){let n=Math.min(r.length-1,Math.max(0,t+e));i+=r[n][0],a+=r[n][1],o++}e[t]=[i/o,a/o]}r=e}return r}var Ne=(e,t,n)=>{let r=t?e.length-1:0,i=0,a=t?-1:1,o=e[r];for(;r+a>=0&&r+a<e.length&&i<n;)i+=Math.hypot(e[r+a][0]-e[r][0],e[r+a][1]-e[r][1]),r+=a;let s=e[r],c=t?o[0]-s[0]:s[0]-o[0],l=t?o[1]-s[1]:s[1]-o[1],u=Math.hypot(c,l)||1;return[c/u,l/u]};function Pe(e,t,n,r){let i=[];e.forEach((r,a)=>{if(r.comp>=0)return;let o=i.length,s=[a],c=[];for(r.comp=o;s.length;){let n=s.pop();c.push(n);for(let r of e[n].edges)for(let n of[t[r].a,t[r].b])e[n].comp<0&&(e[n].comp=o,s.push(n))}let l=new Set(c.flatMap(t=>e[t].edges)),u=[...l].flatMap(e=>t[e].pts).concat(c.map(t=>[e[t].x,e[t].y])),d=Math.min(...u.map(e=>e[0])),f=Math.max(...u.map(e=>e[0])),p=Math.min(...u.map(e=>e[1])),m=Math.max(...u.map(e=>e[1])),h=(d+f)/2,g=(p+m)/2,_=0,v=1/0;n.forEach((e,t)=>{let n=Math.max(0,e.x0-h,h-e.x1)+Math.max(0,e.y0-g,g-e.y1);n<v&&(v=n,_=t)}),i.push({nodes:c,x0:d,cx:h,len:[...l].reduce((e,n)=>e+t[n].len,0),word:_})});let a=[],o=null,s=t=>[e[t].x,e[t].y],c=()=>{let e=o.pieces[o.pieces.length-1];return e.pts[e.pts.length-1]},l=(e,t,n)=>{o&&o.pieces.some(e=>e.pts.length>=2)&&a.push(o),o={pieces:[{pts:[s(e)],retrace:!0}],word:t,mark:n}},u=(e,t)=>{if(e.a===e.b){let t=0;for(let n=0;n<e.pts.length-1;n++)t+=e.pts[n][0]*e.pts[n+1][1]-e.pts[n+1][0]*e.pts[n][1];return t<0?e.pts:[...e.pts].reverse()}return t===e.a?e.pts:[...e.pts].reverse()},d=(e,t,n)=>{let i=u(e,t);return o.pieces.push({pts:i,retrace:n}),{to:e.a===t?e.b:e.a,dir:Ne(i,!0,r*.15)}},f=(n,r)=>{let i=new Map(r.map(e=>[e,1/0])),a=new Map,o=new Set;for(i.set(n,0);;){let n=-1,r=1/0;for(let[e,t]of i)!o.has(e)&&t<r&&(r=t,n=e);if(n<0)break;o.add(n);for(let o of e[n].edges){let e=t[o],s=e.a===n?e.b:e.a;r+e.len<(i.get(s)??1/0)&&(i.set(s,r+e.len),a.set(s,o))}}return{dist:i,via:a}},p=t=>{let n=i[t],r=n.nodes.filter(t=>e[t].edges.length===1);return(r.length?r:n.nodes).reduce((t,n)=>e[n].x<e[t].x?n:t)},m=t.map(e=>Math.max(...e.pts.map(e=>e[0]))),h=(n,a,g,_,v)=>{let y=i[n];l(_,y.word,g);let b=_,x=null;if(!e[b].edges.length)o.pieces.push({pts:[s(b),[e[b].x+r*.03,e[b].y+r*.04]],retrace:!1});else for(;;){if(!g&&a){let e=c()[0];for(let t of[...a])i[t].len<r*1.1&&i[t].cx<e-r*.15&&(a.delete(t),h(t,a,!0,p(t),0),l(b,y.word,!1),x=null)}let n=e[b].edges.filter(e=>!t[e].visited);if(n.length){let i=x??[.55,.35],a=n[0],o=-1/0;for(let s of n){let n=Ne(u(t[s],b),!1,r*.15),c=n[0]*i[0]+n[1]*i[1]-v*Math.max(0,(m[s]-e[b].x)/r-.25);c>o&&(o=c,a=s)}t[a].visited=!0,{to:b,dir:x}=d(t[a],b,!1);continue}let{dist:o,via:s}=f(b,y.nodes),_=-1,S=1/0;for(let n of y.nodes)e[n].edges.some(e=>!t[e].visited)&&o.get(n)<S&&(S=o.get(n),_=n);if(_<0)break;let C=Math.hypot(e[_].x-e[b].x,e[_].y-e[b].y);if(S<C*1.5+r*.35&&S<r*2.5){let e=[];for(let n=_;n!==b;){let r=s.get(n);e.unshift(r);let i=t[r];n=i.a===n?i.b:i.a}let n=b;for(let r of e)({to:n,dir:x}=d(t[r],n,!0))}else l(_,y.word,g),x=null;b=_}},g=e=>{let t=0,n=0,i=null;for(let a of e){i&&(t+=Math.max(0,i[0]-a.pieces[0].pts[0][0]),n+=r*.4);for(let e of a.pieces)for(let r of e.pts)i&&(t+=Math.max(0,i[0]-r[0]),e.retrace&&(n+=Math.hypot(r[0]-i[0],r[1]-i[1])*.25)),i=r}return t+n},_=(n,r,s)=>{let c=i[n],l=c.nodes.filter(t=>e[t].edges.length===1).sort((t,n)=>e[t].x-e[n].x),u=(l.length?l:[...c.nodes].sort((t,n)=>e[t].x-e[n].x)).slice(0,4),d={start:u[0],wl:0},f=1/0;if(!s&&(u.length>1||c.nodes.length>2)){let r=[...new Set(c.nodes.flatMap(t=>e[t].edges))];for(let i of u)for(let s of[0,1.5,4]){let c=a.length,l=o;o=null,h(n,null,!1,i,s);let p=[...a.slice(c),...o?[o]:[]];a.length=c,o=l;for(let e of r)t[e].visited=!1;let m=g(p)+(e[i].x-e[u[0]].x)*.3;m<f&&(f=m,d={start:i,wl:s})}}h(n,r,s,d.start,d.wl)};n.forEach((e,t)=>{let n=i.map((e,t)=>({c:e,i:t})).filter(({c:e})=>e.word===t).sort((e,t)=>e.c.x0-t.c.x0);if(!n.length)return;let a=new Set(n.map(e=>e.i)),o=n.find(e=>e.c.len>=r*1.1)??n[0];for(a.delete(o.i),_(o.i,a,!1);a.size;){let e=[...a].sort((e,t)=>i[e].x0-i[t].x0)[0];a.delete(e),_(e,a,i[e].len<r*1.1)}});let v=o;return v&&v.pieces.some(e=>e.pts.length>=2)&&a.push(v),a}function Fe(e,t){let n=e.length,r=new Float64Array(n),i=new Float64Array(n);for(let t=0;t<n;t++){let a=e[Math.max(0,t-3)],o=e[t],s=e[Math.min(n-1,t+3)],c=Math.hypot(o[0]-a[0],o[1]-a[1]),l=Math.hypot(s[0]-o[0],s[1]-o[1]),u=Math.hypot(s[0]-a[0],s[1]-a[1]),d=Math.abs((o[0]-a[0])*(s[1]-a[1])-(o[1]-a[1])*(s[0]-a[0]));r[t]=c*l*u>1e-9?2*d/(c*l*u):0,i[t]=((s[0]-a[0])*-.2+(s[1]-a[1]))/(u||1)/Math.hypot(X,1)}for(let e=0;e<4;e++){let e=Float64Array.from(r);for(let t=1;t<n-1;t++)r[t]=(e[t-1]+2*e[t]+e[t+1])/4}let a=new Float64Array(n),o=1.35,s=.03,c=Math.round(.06/we);for(let l=0;l<n;l++){let u=1/Math.max(r[l],.08),d=Math.min(u,6)**(1/3)*(1+.28*Math.max(0,i[l])-.08*Math.max(0,-i[l]));if(d=o*(1-Math.exp(-d/o)),t[l]&&(d*=1.12),a[l]=d,l>=c&&l<n-c){let t=e[l-c],n=e[l],r=e[l+c],i=[n[0]-t[0],n[1]-t[1]],o=[r[0]-n[0],r[1]-n[1]];(i[0]*o[0]+i[1]*o[1])/(Math.hypot(i[0],i[1])*Math.hypot(o[0],o[1])||1)<-.2&&(a[l]=Math.min(a[l],s))}}a[0]=s,a[n-1]=.12;for(let e=1;e<n;e++)a[e]=Math.min(a[e],Math.sqrt(a[e-1]**2+18*we));for(let e=n-2;e>=0;e--)a[e]=Math.min(a[e],Math.sqrt(a[e+1]**2+11*we));for(let e=0;e<6;e++){let e=Float64Array.from(a);for(let t=2;t<n-2;t++)a[t]=(e[t-2]+2*e[t-1]+3*e[t]+2*e[t+1]+e[t+2])/9}let l=[0];for(let e=1;e<n;e++)l.push(l[e-1]+we/Math.max(.02,(a[e]+a[e-1])/2));return l}function Ie(e,t,n){let r=ne(n*31+5),i=e.map(e=>{let t=[],n=[];for(let r of e.pieces)r.pts.length<2||B(r.pts,we).forEach((e,i)=>{i===0&&t.length||(t.push(e),n.push(r.retrace))});if(t.length<2){let r=e.pieces[0].pts[0];t.push(r,[r[0]+.03,r[1]+.04]),n.push(!1,!1)}let r=Me(t,2,2);return{pts:r,rt:n,word:e.word,mark:e.mark,T:Fe(r,n)}}),a=(e,t,n)=>{let r=Math.hypot(t[0]-e[0],t[1]-e[1]);return n?.13+.06*Math.sqrt(r):.065+.05*Math.sqrt(r)},o=0,s=0;i.forEach((e,t)=>{s+=e.T[e.T.length-1],o+=(e.mark?.008:.016)+.006,t&&(o+=a(i[t-1].pts[i[t-1].pts.length-1],e.pts[0],e.word!==i[t-1].word))});let c=s/Math.max(1,Ee-o),l=[],u=[],d=[],f=1/Te,p=e=>e*f,m=(e,t)=>{for(;p(l.length)<=e;){let[e,n,r]=t(p(l.length));l.push(e),u.push(n),d.push(r)}},h=[r()*6.28,r()*6.28,r()*6.28,r()*6.28],g=e=>[.0026*Math.sin(e*2*Math.PI*8.3+h[0])+.0016*Math.sin(e*2*Math.PI*11.7+h[1]),.0024*Math.sin(e*2*Math.PI*9.1+h[2])+.0014*Math.sin(e*2*Math.PI*12.9+h[3])],_=0,v=i[0].pts[0],y=v;{let e=[v[0]+.35,v[1]-.25],t=.2;m(t,n=>{let r=V(n/t);return[e[0]+(v[0]-e[0])*r,e[1]+(v[1]-e[1])*r,1-r]}),_=t}let b=_,x=(e,t)=>{let n=y,r=Math.hypot(e[0]-n[0],e[1]-n[1]),i=a(n,e,t),o=_,s=t?1:.6,c=(e[0]-n[0])/(r||1),l=(e[1]-n[1])/(r||1),u=Math.min(.04,r*.012);m(o+i,t=>{let r=Math.min(1,(t-o)/i),a=U(r),d=u*Math.sin(Math.PI*Math.min(1,Math.max(0,(r-.55)/.45))),f=s*Math.sin(Math.PI*Math.min(1,r*1.1))**.6;return[n[0]+(e[0]-n[0])*a+c*d,n[1]+(e[1]-n[1])*a+l*d,Math.max(0,f)]}),_=o+i,y=e},S=[],C=[];i.forEach((e,t)=>{if(t){let n=e.word!==i[t-1].word,r=_;x(e.pts[0],n),n&&C.push({t0:r,t1:_,word:e.word})}_+=e.mark?.008:.016,m(_,()=>[y[0],y[1],0]);let n=e.T.map(e=>_+e/c),r=e.pts.map(([e,t],r)=>{let i=g(n[r]);return[e+i[0],t+i[1]]}),a=0,o=r.length;m(n[o-1],e=>{for(;a<o-2&&n[a+1]<e;)a++;let t=Math.max(0,Math.min(1,(e-n[a])/Math.max(1e-6,n[a+1]-n[a])));return[r[a][0]+(r[a+1][0]-r[a][0])*t,r[a][1]+(r[a+1][1]-r[a][1])*t,0]}),S.push({pts:e.pts,T:n,retrace:e.rt,word:e.word,mark:e.mark}),_=n[o-1],y=r[o-1],_+=.006,m(_,()=>[y[0],y[1],0])});let w=_,T=[],E=[],D=t[i[0].word];for(let e=0;e<l.length;e++){let n=e*f,r=D[0],i=D[1],a=D;for(let e of C){let o=t[e.word],s=e.t0-.08,c=e.t1+.16;if(n>=c)r=o[0],i=o[1],a=o;else{if(n>s){let e=V((n-s)/(c-s));r=a[0]+(o[0]-a[0])*e,i=a[1]+(o[1]-a[1])*e}break}}T.push(r),E.push(i)}let O=l[0],k=u[0];for(let e=0;e<l.length;e++)O+=(l[e]-O)*(1-Math.exp(-.004166666666666667/.3)),k+=(u[e]-k)*(1-Math.exp(-.004166666666666667/.3)),T[e]+=(O-T[e])*.2,E[e]+=(k-E[e])*.1;return{timed:S,pen:{x:Float32Array.from(l),y:Float32Array.from(u),z:Float32Array.from(d),n:l.length,dt:f},hand:{x:Float32Array.from(T),y:Float32Array.from(E)},start:b,end:w}}var Le=new Map;function Re(e,n,r,i=7){let a=`${e}:${n}:${r}`,s=Le.get(a);if(s)return s;let c=De(e,n,r),{W:l,H:u}=c,p=document.createElement(`canvas`);p.width=l,p.height=u;let h=p.getContext(`2d`,{willReadFrequently:!0});h.font=`${c.size}px ${c.fam}`,h.fillStyle=`#000`;let g=[];for(let t of c.lines)for(let n of t.words)e===`kristi`&&n.text===`let’s`?(h.fillText(`l`,n.x,t.base),h.fillText(n.text.slice(1),n.x+h.measureText(`l`).width+le*c.size,t.base)):h.fillText(n.text,n.x,t.base),g.push({x0:n.ix0,x1:n.ix1,y0:t.base-r*2.2,y1:t.base+r*1.2,anchor:[(n.ix0+n.ix1)/2/r,t.base/r-.5],text:n.text,x:n.x,base:t.base});let _=h.getImageData(0,0,l,u).data,v=l*u,y=new Uint8Array(v);for(let e=0;e<v;e++)y[e]=_[e*4+3];let b=new Uint8Array(v),x=new Float32Array(v),S=[],C=l,w=u,T=0,E=0;for(let e=1;e<u-1;e++)for(let t=1;t<l-1;t++){let n=e*l+t;y[n]>=64&&(b[n]=1,S.push(n)),y[n]>8&&(C=Math.min(C,t),T=Math.max(T,t+1),w=Math.min(w,e),E=Math.max(E,e+1))}for(let e=0;e<v;e++)x[e]=b[e]?1e6:0;let D=Math.SQRT2;for(let e=1;e<u-1;e++)for(let t=1;t<l-1;t++){let n=e*l+t;b[n]&&(x[n]=Math.min(x[n],x[n-1]+1,x[n-l]+1,x[n-l-1]+D,x[n-l+1]+D))}for(let e=u-2;e>0;e--)for(let t=l-2;t>0;t--){let n=e*l+t;b[n]&&(x[n]=Math.min(x[n],x[n+1]+1,x[n+l]+1,x[n+l+1]+D,x[n+l-1]+D))}let O=e===`kristi`?ve(g,c.size,{A:y,M:b,dt:x,W:l,H:u}):null,k=O?ye(O.map(e=>({...e,pts:e.pts.map(([e,t])=>[e/r,t/r])})),g.map(e=>e.anchor),i):(()=>{let e=b.slice();S=ke(e,l,S),S=Ae(e,l,S);let t=je(e,l,S);for(let n=0;n<2;n++){let n=0;for(let r of t.edges){let i=t.nodes[r.a].edges.length,a=t.nodes[r.b].edges.length;if(r.a===r.b||!(i===1&&a>=3||a===1&&i>=3))continue;let o=t.nodes[i===1?r.b:r.a],s=Math.max(...o.px.map(e=>x[e]));if(r.px.length+1<Math.max(3,s*1.3+1)){for(let t of r.px)e[t]=0;for(let n of t.nodes[i===1?r.a:r.b].px)e[n]=0;n++}}if(!n)break;S=Ae(e,l,S.filter(t=>e[t])),t=je(e,l,S)}let{nodes:n,edges:a}=t;for(let e of a){e.pts=Me([[t.nodes[e.a].x,t.nodes[e.a].y],...e.px.map(e=>[e%l+.5,Math.floor(e/l)+.5]),[t.nodes[e.b].x,t.nodes[e.b].y]],2,2);let n=0;for(let t=1;t<e.pts.length;t++)n+=Math.hypot(e.pts[t][0]-e.pts[t-1][0],e.pts[t][1]-e.pts[t-1][1]);e.len=n}return Ie(Pe(n,a,g,r).map(e=>({...e,pieces:e.pieces.map(e=>({...e,pts:e.pts.map(([e,t])=>[e/r,t/r])}))})),g.map(e=>e.anchor),i)})(),A=new Float32Array(v).fill(1/0),j=new Float32Array(v),M=new Float32Array(v),N=new Float32Array(O?v:0).fill(1/0),P=new Int32Array(O?v:0),F=new Int32Array(O?v:0),I=new Uint8Array(O?v:0);for(let e=+!O;e<2;e++)k.timed.forEach((t,n)=>{let i=t.pts.length,a=new Float32Array(i),o=new Float32Array(i),s=O?t.pts.map(([e,t])=>x[Math.floor(t*r)*l+Math.floor(e*r)]||0):[];if(O&&e===1){let e=Math.round(.2/we);for(let t=0;t<i;t++){let n=s.slice(Math.max(0,t-e),t+e+1).sort((e,t)=>e-t);a[t]=n[n.length>>1],o[t]=n[Math.floor(n.length*.15)]}}for(let c=0;c<i;c++){let d=t.pts[c][0]*r,f=t.pts[c][1]*r,p=Math.floor(d),m=Math.floor(f),h=0;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++){let n=(m+e)*l+p+t;n>=0&&n<v&&(h=Math.max(h,x[n]))}let g=h+1.5,_=t.pts[Math.max(0,c-1)],b=t.pts[Math.min(i-1,c+1)],S=Math.hypot(b[0]-_[0],b[1]-_[1])||1,C=(b[0]-_[0])/S,w=(b[1]-_[1])/S,T=t.T[Math.min(i-1,c+1)]-t.T[Math.max(0,c-1)]||.001,E=S*r/T,D=Math.min(1,Math.max(0,(T/2-.004)/.012))*.35,k=t.retrace[c]?0:Math.max(0,1-(t.T[c]-t.T[0])/.05)*(t.mark?.3:.5),L=Math.max(D,k),R=Math.ceil(g);for(let i=-R;i<=R;i++)for(let _=-R;_<=R;_++){let v=p+_,b=m+i;if(v<0||b<0||v>=l||b>=u)continue;let x=b*l+v;if(!y[x])continue;let S=v+.5-d,T=b+.5-f,D=Math.hypot(S,T);if(D>g)continue;if(e===0){D<N[x]&&(N[x]=D,P[x]=n,F[x]=c),t.mark&&D<=s[c]+.8&&(I[x]=1);continue}if(O&&I[x]&&!t.mark&&D>o[c]+.6||O&&D>a[c]+1.2&&D>N[x]+(P[x]===n?1:.25)&&!(P[x]===n&&Math.abs(F[x]-c)*we*r<=g*1.5))continue;let k=S*C+T*w,R=t.T[c]+(k>0?Math.min(.03,k/Math.max(E,1)):0);R<A[x]&&(A[x]=R,j[x]=Math.min(1,D/Math.max(1,h+.5)),M[x]=L)}}});let L=[];for(let e=0;e<v;e++)A[e]===1/0&&L.push(e);for(let e=0;e<24&&L.length;e++){let t=[],n=[];for(let r of L){let i=r%l,a=r/l|0,o=1/0,s=-1;for(let[e,t]of Oe){let n=i+e,r=a+t;if(n<0||r<0||n>=l||r>=u)continue;let c=r*l+n;A[c]<o&&(o=A[c],s=c)}s>=0&&(y[r]||e<3)?t.push([r,o,j[s],M[s]]):n.push(r)}for(let[e,n,r,i]of t)A[e]=n,j[e]=Math.min(1,r+.15),M[e]=i;L=n}let R=new Uint16Array(v*4),z=m.toHalfFloat,B=z(9999),V=z(1);for(let e=0;e<v;e++){let t=e*4;A[e]===1/0?(R[t]=B,R[t+1]=0,R[t+2]=V,R[t+3]=0):(R[t]=z(A[e]),R[t+1]=z(y[e]/255),R[t+2]=z(j[e]),R[t+3]=z(M[e]))}let H=new f(R,l,u,o,d);H.minFilter=H.magFilter=t,H.generateMipmaps=!1,H.needsUpdate=!0;let U={tex:H,w:l/r,h:u/r,pen:k.pen,hand:k.hand,start:k.start,end:k.end,box:{x0:C/r,y0:w/r,x1:T/r,y1:E/r}};return Le.set(a,U),U}function ze(e,t){let n=De(e,t,100);return{w:Math.max(...n.lines.map(e=>e.width))/100,h:(n.H-80)/100}}var Be=-.03,Ve=.12,He=.82,Q=.95,Ue=`
attribute float aT;       // when the nib passes here, s
attribute vec2 aV;        // across the ribbon (1 = its edge) / a disc's local coords
attribute float aW;       // half-width, px
attribute float aP;       // pooling, 0..1
varying float vT;
varying vec2 vV;
varying float vW;
varying float vP;
varying vec2 vPos;
void main() {
  vT = aT; vV = aV; vW = aW; vP = aP; vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,We=`
precision highp float;
uniform float uTime;
uniform float uDisc;
uniform float uPx;        // station px per css px
varying float vT;
varying vec2 vV;
varying float vW;
varying float vP;
varying vec2 vPos;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float age = uTime - vT;
  if (age < 0.0) discard;
  float d = uDisc > 0.5 ? length(vV) : abs(vV.x);
  // the edge wanders a little with the paper's fibre, and a faint halo wicks out into it
  float fib = vnoise(vPos * 0.8) * 0.6 + vnoise(vPos * 2.3 + 7.0) * 0.4;
  float edge = 1.0 - 0.12 * fib;
  float aa = 0.9 / max(vW * uPx, 0.6);
  float a = 1.0 - smoothstep(edge - aa, edge + aa, d);
  float halo = (1.0 - smoothstep(edge, edge + 0.3, d)) * 0.16 * smoothstep(0.35, 0.8, fib) * smoothstep(0.0, 0.5, age);
  a = max(a, halo);
  if (a <= 0.004) discard;
  // the nib's end of the line is soft for a couple of thousandths of a second
  a *= smoothstep(0.0, 0.004, age);
  // wet: deep blue-black, glossy; dry (about a second): royal ink, matte, gathered at the edges
  float wet = exp(-age * 2.0);
  vec3 dry = vec3(0.09, 0.11, 0.38) * (0.95 + 0.07 * hash(floor(vPos * uPx * 0.7)));
  vec3 col = mix(dry, vec3(0.02, 0.025, 0.13), wet);
  col *= 1.0 - 0.13 * smoothstep(0.45, 1.0, d) * (1.0 - wet);
  col *= 1.0 - 0.3 * vP;
  float side = uDisc > 0.5 ? vV.x * 0.7 + vV.y * 0.7 : vV.x;
  col += vec3(0.55, 0.6, 0.85) * wet * smoothstep(0.55, 0.0, abs(side + 0.3)) * 0.3;
  gl_FragColor = vec4(col, a * mix(0.92, 0.97, wet));
}`,Ge=`
varying vec2 vUv;
varying vec2 vPos;
void main() { vUv = uv; vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,Ke=`
precision highp float;
uniform sampler2D tInk;   // r: when the nib gets here (s), g: coverage, b: from the centreline (1 = edge), a: pooling
uniform float uTime;
uniform float uPx;
varying vec2 vUv;
varying vec2 vPos;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec4 s = texture2D(tInk, vUv);
  float age = uTime - s.r;
  if (age < 0.0) discard;
  // the edge wanders a little with the paper's fibre, and a faint halo wicks out into it
  float fib = vnoise(vPos * 0.8) * 0.6 + vnoise(vPos * 2.3 + 7.0) * 0.4;
  float a = smoothstep(0.1, 0.62, s.g - 0.12 * (fib - 0.5));
  float halo = smoothstep(0.0, 0.25, s.g) * 0.16 * smoothstep(0.35, 0.8, fib) * smoothstep(0.0, 0.5, age);
  a = max(a, halo);
  if (a <= 0.004) discard;
  a *= smoothstep(0.0, 0.004, age);
  float d = s.b;
  float wet = exp(-age * 2.0);
  vec3 dry = vec3(0.09, 0.11, 0.38) * (0.95 + 0.07 * hash(floor(vPos * uPx * 0.7)));
  vec3 col = mix(dry, vec3(0.02, 0.025, 0.13), wet);
  col *= 1.0 - 0.13 * smoothstep(0.45, 1.0, d) * (1.0 - wet);
  col *= 1.0 - 0.3 * s.a;
  col += vec3(0.55, 0.6, 0.85) * wet * smoothstep(0.3, 0.0, abs(d - 0.4)) * 0.22;
  gl_FragColor = vec4(col, a * mix(0.92, 0.97, wet));
}`,qe=`
precision highp float;
uniform sampler2D tMap;
uniform float uOpacity;
varying vec2 vUv;
void main() { vec4 c = texture2D(tMap, vUv); gl_FragColor = vec4(c.rgb, c.a * uOpacity); }`,Je=`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;function Ye(e,t,n=0){let r=n>0,i=document.createElement(`canvas`),a=r?n*2.5+2:2;i.width=Math.ceil((e+a*2)*2),i.height=Math.ceil((t+a*2)*2);let o=i.getContext(`2d`);o.scale(2,2),o.translate(a,a);let s=t/2,c=(e,t,n,i,a,c=0)=>{let l=o.createLinearGradient(0,s-Math.max(n,i),0,s+Math.max(n,i));a.forEach(([e,t])=>l.addColorStop(e,t)),o.fillStyle=r?`#000`:l,o.beginPath(),o.moveTo(e,s-n),o.lineTo(t-c,s-i),c?o.quadraticCurveTo(t,s-i,t,s):o.lineTo(t,s-i),c?o.quadraticCurveTo(t,s+i,t-c,s+i):o.lineTo(t,s+i),o.lineTo(e,s+n),o.closePath(),o.fill()},l=[[0,`#040405`],[.18,`#2a2b31`],[.3,`#6b6d76`],[.38,`#1f2026`],[.75,`#0b0b0e`],[.92,`#1d1e23`],[1,`#040405`]],u=[[0,`#0a0a0c`],[.25,`#5d5f68`],[.45,`#24252b`],[.8,`#111114`],[1,`#050506`]],d=[[0,`#050508`],[.25,`#4a4c60`],[.4,`#16171f`],[1,`#050508`]],f=e,p=f*.1,m=o.createLinearGradient(0,s-t*.3,0,s+t*.3);if(m.addColorStop(0,`#16171b`),m.addColorStop(.3,`#6a6c75`),m.addColorStop(.55,`#2a2b31`),m.addColorStop(1,`#0c0c0f`),o.fillStyle=r?`#000`:m,o.beginPath(),o.moveTo(0,s),o.quadraticCurveTo(p*.5,s-t*.12,p,s-t*.3),o.lineTo(p*1.15,s-t*.3),o.lineTo(p*1.15,s+t*.3),o.lineTo(p,s+t*.3),o.quadraticCurveTo(p*.5,s+t*.12,0,s),o.fill(),r||(o.strokeStyle=`#2b2f3c`,o.lineWidth=.7,o.beginPath(),o.moveTo(1,s),o.lineTo(p*.62,s),o.stroke(),o.fillStyle=`#2b2f3c`,o.beginPath(),o.arc(p*.68,s,t*.05,0,Math.PI*2),o.fill(),o.fillStyle=`#3a3b42`,o.fillRect(p*.82,s-t*.22,1,t*.44)),c(p*1.1,f*.24,t*.3,t*.4,d),c(f*.24,f*.255,t*.43,t*.43,u),c(f*.255,f*.86,t*.45,t*.5,l),c(f*.86,f*.88,t*.5,t*.5,u),c(f*.88,f,t*.5,t*.42,l,t*.35),!r){let e=o.createLinearGradient(0,s-t*.62,0,s-t*.38);e.addColorStop(0,`#6a6c75`),e.addColorStop(.5,`#1e1f24`),e.addColorStop(1,`#060607`),o.fillStyle=e,o.beginPath(),o.roundRect(f*.66,s-t*.6,f*.27,t*.17,t*.08),o.fill(),o.beginPath(),o.arc(f*.672,s-t*.51,t*.11,0,Math.PI*2),o.fill()}if(r){let e=document.createElement(`canvas`);e.width=i.width,e.height=i.height;let t=e.getContext(`2d`);return t.filter=`blur(${n*2}px)`,t.drawImage(i,0,0),{canvas:e,pad:a}}return{canvas:i,pad:a}}function Xe(n={}){let o=n.font&&be[n.font]?n.font:void 0,d=o?`loading`:`none`,f=null,p=()=>{I=``;let e=()=>{f&&I===``&&(I=`${f.W}x${f.H}`,U(f))};`requestIdleCallback`in window?window.requestIdleCallback(e,{timeout:2e3}):setTimeout(e,50)};o&&Ce(o).then(()=>{d=`ready`,p()},()=>{d=`failed`,p()});let m=new s,h=new r(0,1,0,-1,-10,10),g={uTime:{value:0},uDisc:{value:0},uPx:{value:1}},_=new c({vertexShader:Ue,fragmentShader:We,uniforms:g,transparent:!0,depthTest:!1,depthWrite:!1,side:2}),v=new c({vertexShader:Ue,fragmentShader:We,uniforms:{...g,uDisc:{value:1}},transparent:!0,depthTest:!1,depthWrite:!1,side:2}),y=t=>{let n=new c({vertexShader:Je,fragmentShader:qe,uniforms:{tMap:{value:null},uOpacity:{value:1}},transparent:!0,depthTest:!1,depthWrite:!1,side:2}),r=new e(new a(1,1),n);return r.renderOrder=t,r.frustumCulled=!1,r},b=y(0),S=new e(new u,_);S.renderOrder=1,S.frustumCulled=!1;let w=new e(new u,v);w.renderOrder=2,w.frustumCulled=!1;let T=y(3),E=y(3),D=y(4),O=new C,k=new C,A=new C;O.add(T),k.add(E),A.add(D);let j={tInk:{value:null},uTime:g.uTime,uPx:g.uPx},M=new e(new u,new c({vertexShader:Ge,fragmentShader:Ke,uniforms:j,transparent:!0,depthTest:!1,depthWrite:!1,side:2}));M.renderOrder=1,M.frustumCulled=!1,M.visible=!1,m.add(b,S,w,M,k,O,A);let N=e=>e.material.uniforms.uOpacity,P=null,F=0,I=``,L=100,R=!1,z=0,B=0,V={k:1,ox:0,oy:0,cos:1,sin:0,cx:0,cy:0},H=(e,t)=>{let n=e*V.k+V.ox,r=t*V.k+V.oy;return{x:V.cx+n*V.cos-r*V.sin,y:V.cy+n*V.sin+r*V.cos}},U=e=>{let n=e.cssW,r=e.cssH,i=e.scale;h.right=n,h.bottom=-r,h.updateProjectionMatrix(),g.uPx.value=i;let a=document.createElement(`canvas`);a.width=Math.round(n*i),a.height=Math.round(r*i);let s=a.getContext(`2d`);s.scale(i,i);let c=s.createRadialGradient(n*.35,r*.2,0,n*.5,r*.5,Math.hypot(n,r)*.7);c.addColorStop(0,`#ebe6f6`),c.addColorStop(1,`#b7aed6`),s.fillStyle=c,s.fillRect(0,0,n,r),$e(s,n,r,.1);let f=n/r<1.1,p=Math.min(n*(f?.9:.72),r*(f?.62:.64)*1.5),m=p/1.5,_=n/2,v=r/2-r*.05;s.save(),s.translate(_,v),s.rotate(Be),s.shadowColor=`rgba(30, 24, 70, 0.28)`,s.shadowBlur=28,s.shadowOffsetY=12,s.shadowOffsetX=4,s.fillStyle=`#fbf8f1`,s.fillRect(-p/2,-m/2,p,m),s.shadowColor=`transparent`,s.beginPath(),s.rect(-p/2,-m/2,p,m),s.clip(),$e(s,p,m,.09,-p/2,-m/2);let y=s.createRadialGradient(0,-m*.1,p*.3,0,0,p*.75);y.addColorStop(0,`rgba(185,169,138,0)`),y.addColorStop(1,`rgba(185,169,138,0.16)`),s.fillStyle=y,s.fillRect(-p/2,-m/2,p,m),s.restore(),b.material.uniforms.tMap.value?.dispose();let C=new x(a);C.minFilter=t,C.generateMipmaps=!1,b.material.uniforms.tMap.value=C,b.scale.set(n,r,1),b.position.set(n/2,-r/2,0),L=Math.min(r*.6,p*.5);let O=L*.085,k=(e,n)=>{let{canvas:r,pad:i}=Ye(L,O,n),a=e.material;a.uniforms.tMap.value?.dispose();let o=new x(r);o.minFilter=t,o.generateMipmaps=!1,a.uniforms.tMap.value=o;let s=L+i*2,c=O+i*2;e.scale.set(s,c,1),e.position.set(s/2-i,0,0)};k(D,0),k(T,O*.12),k(E,O*.55);let A=f?2:1,N=e=>Math.min(p*.8/(e.x1-e.x0),m*(f?.74:.62)/(e.y1-e.y0)),I=o&&d===`ready`;if(o&&!I&&d===`loading`){P=null,S.visible=w.visible=M.visible=!1;return}let z=null;if(I){let e=ze(o,A===2),t=N({x0:0,y0:0,x1:e.w,y1:e.h}),n=Math.min(150,Math.max(48,t*i*1.25));z=Re(o,A===2,Math.round(1.25**Math.round(Math.log(n)/Math.log(1.25)))),P=z,R=!1}else P&&R&&A===F||(F=A,P=ee(A===2,7),R=!0);let B=P.box;if(V.k=N(B),V.ox=-((B.x0+B.x1)/2)*V.k,V.oy=-((B.y0+B.y1)/2)*V.k-m*.02,V.cos=Math.cos(Be),V.sin=Math.sin(Be),V.cx=_,V.cy=v,S.visible=w.visible=!z,M.visible=!!z,z){let e=[H(0,0),H(z.w,0),H(z.w,z.h),H(0,z.h)],t=new u;t.setAttribute(`position`,new l(e.flatMap(e=>[e.x,-e.y,0]),3)),t.setAttribute(`uv`,new l([0,0,1,0,1,1,0,1],2)),t.setIndex([0,1,2,0,2,3]),M.geometry.dispose(),M.geometry=t,j.tInk.value=z.tex}else Qe(P,V.k,H,S,w)};return{name:`postcard`,prepare(e){f=e;let t=`${e.W}x${e.H}`;t!==I&&(I=t,U(e))},draw(e,t){f=e;let n=`${e.W}x${e.H}`;n!==I&&(I=n,U(e)),e.since<B&&(z=0),B=e.since;let r=e.cssW,a=e.cssH,o=e.renderer;if(!P){z=e.since,N(D).value=N(T).value=N(E).value=0,o.setRenderTarget(t),o.setClearColor(14275814,1),o.clear(),o.render(m,h),o.setClearColor(460826,1);return}let s=P,c=e.reduce?1e4:e.since-z-Ve;g.uTime.value=c;let l=e=>{let t=s.pen,n=s.hand,r=Math.max(0,Math.min(t.n-1.001,e/t.dt)),i=Math.floor(r),a=r-i,o=e=>e[i]+(e[i+1]-e[i])*a,c=H(o(t.x),o(t.y)),l=H(o(n.x),o(n.y));return{x:c.x,y:c.y,z:o(t.z),hx:l.x,hy:l.y}},u,d=!1;if(c<0)u=l(0);else if(c<s.end)u=l(c);else{let e=l(s.end),t=l(s.end-.04),n=c-s.end,i=Math.min(1,n/.95),o=(e.x-t.x)/.04,f=(e.y-t.y)/.04,p=Math.hypot(o,f),m=L*.9;p>m&&(o*=m/p,f*=m/p);let h={x:e.x,y:e.y},g={x:r+L*.2,y:a+L*.45},_={x:h.x+o*.22+L*.05,y:h.y+f*.22-L*.12},v={x:g.x-L*.32,y:g.y-L*.42},y=e=>{let t=1-e;return{x:t*t*t*h.x+3*t*t*e*_.x+3*t*e*e*v.x+e*e*e*g.x,y:t*t*t*h.y+3*t*t*e*_.y+3*t*e*e*v.y+e*e*e*g.y}},b=e=>.12*Math.sin(Math.min(1,e/.16)*Math.PI/2)+.88*Math.max(0,(e-.06)/.94)**1.7,x=Math.min(1,b(i)),S=Math.min(1,b(Math.min(1,i*1.12+.02))),C=y(x),w=y(S),T=Ze(Math.min(1,n/.2));u={x:C.x,y:C.y,z:Math.max(e.z,T)+2.2*x*x,hx:e.hx+(w.x-h.x)*1.05,hy:e.hy+(w.y-h.y)*.95},d=i>=1}let p=u.hx+Q*L*Math.cos(He),_=u.hy-Q*L*Math.sin(He),v=Math.hypot(p-u.x,_-u.y),y=e.reduce?0:.0025*Math.sin(e.t*53)+.0015*Math.sin(e.t*71+1.3),b=u.z,x=Math.min(1,b),S=Math.atan2(-(_-u.y),p-u.x)+y+x*.025,C=i.clamp(v/(Q*L),.9,1.08),w=x*3.2+Math.max(0,b-1)*L*.05;A.position.set(u.x+w*.12,-(u.y-w),0),A.rotation.z=S,A.scale.set(C*(1+w*.002),1+w*.002,1);let j=L*.01+w*1.4;for(let e of[O,k])e.position.set(u.x+j*.55,-(u.y+j*.8),0),e.rotation.z=S-.03-Math.min(.06,w*.004),e.scale.set(C,1,1);let M=Math.min(1,w/4);N(T).value=.3*(1-M),N(E).value=.08+.14*M,N(D).value=1,(d||e.reduce)&&(N(D).value=0,N(T).value=0,N(E).value=0),o.setRenderTarget(t),o.setClearColor(14275814,1),o.clear(),o.render(m,h),o.setClearColor(460826,1)}}}var Ze=e=>e*e*e*(10-15*e+6*e*e);function Qe(e,t,n,r,i){let a=[],o=[],s=[],c=[],d=[],f=[],p=[],m=[],h=[],g=[],_=[],v=[],y=e=>t*(.0055+.062*e),b=(e,t,n,r,i)=>{let a=p.length/3,o=1.35+1.5/n;for(let[a,s]of[[-1,-1],[1,-1],[1,1],[-1,1]])p.push(e+a*n*o,-(t+s*n*o),0),h.push(a*o,s*o),m.push(r),g.push(n),_.push(i);v.push(a,a+1,a+2,a,a+2,a+3)};for(let t of e.runs){let e=t.pts.map(e=>({...n(e.x,e.y),t:e.t,w:y(e.w)})),r=e.length,i=a.length/3;for(let t=0;t<r;t++){let n=e[Math.max(0,t-1)],l=e[Math.min(r-1,t+1)],u=-(l.y-n.y),p=l.x-n.x,m=Math.hypot(u,p)||1;u/=m,p/=m;let h=e[t].w,g=1.35+1.5/h;a.push(e[t].x+u*h*g,-(e[t].y+p*h*g),0,e[t].x-u*h*g,-(e[t].y-p*h*g),0),o.push(e[t].t,e[t].t),s.push(g,0,-g,0),c.push(h,h);let _=Math.min(1,Math.max(0,((l.t-n.t)/2-.004)/.012));d.push(_*.35,_*.35),t<r-1&&f.push(i+t*2,i+t*2+1,i+t*2+2,i+t*2+1,i+t*2+3,i+t*2+2)}let l=e[0],u=e[r-1];b(l.x,l.y,l.w*(1.05+.25*t.startPool),l.t+.002,t.startPool*.7),b(u.x,u.y,u.w*(1+.2*t.endPool),u.t,t.endPool*.6)}let x=new u;x.setAttribute(`position`,new l(a,3)),x.setAttribute(`aT`,new l(o,1)),x.setAttribute(`aV`,new l(s,2)),x.setAttribute(`aW`,new l(c,1)),x.setAttribute(`aP`,new l(d,1)),x.setIndex(f),r.geometry.dispose(),r.geometry=x;let S=new u;S.setAttribute(`position`,new l(p,3)),S.setAttribute(`aT`,new l(m,1)),S.setAttribute(`aV`,new l(h,2)),S.setAttribute(`aW`,new l(g,1)),S.setAttribute(`aP`,new l(_,1)),S.setIndex(v),i.geometry.dispose(),i.geometry=S}function $e(e,t,n,r,i=0,a=0){let o=document.createElement(`canvas`);o.width=o.height=192;let s=o.getContext(`2d`),c=s.createImageData(192,192);for(let e=0;e<c.data.length;e+=4){let t=128+(Math.random()-.5)*60;c.data[e]=t,c.data[e+1]=t*.98,c.data[e+2]=t*.93,c.data[e+3]=255}s.putImageData(c,0,0),e.save(),e.globalAlpha=r,e.fillStyle=e.createPattern(o,`repeat`),e.fillRect(i,a,t,n),e.restore()}var et=k,tt=new D(et),nt=`let's du this`,rt=-.025,it=.8,at=1.02,ot=e=>e?[`let's du`,`this`]:[nt];function st(e){let t=1/et.resolution,n=[],r=0,i=0;for(let a=0;a<e.length;a++){let o=e[a],s=et.glyphs[o];s&&(o===` `?(r+=s.ha*t*it,i++):(n.push({ch:o,x:r,word:i,shapes:tt.generateShapes(o,1)}),r+=s.ha*t+(et.kerning[o+(e[a+1]??``)]??0)*t+rt))}return{glyphs:n,width:r-rt}}function ct(e,t){let n=[];e.forEach((e,r)=>{let{glyphs:i,width:a}=st(e);for(let e of i){let i=new g(e.shapes,t);i.translate(e.x-a/2,-r*at,0),n.push(i)}});let r=O(n);return n.forEach(e=>e.dispose()),r.center(),r.computeBoundingBox(),r}function lt(e){let t=[],n=1/0,r=-1/0,i=1/0,a=-1/0,o=0;e.forEach((e,s)=>{let{glyphs:c,width:l}=st(e);for(let e of c){let c=[];for(let t of e.shapes){let o=new Path2D,u=t=>{t.forEach((t,c)=>{let u=t.x+e.x-l/2,d=-t.y+s*at;n=Math.min(n,u),r=Math.max(r,u),i=Math.min(i,d),a=Math.max(a,d),c?o.lineTo(u,d):o.moveTo(u,d)}),o.closePath()};u(t.getPoints(10)),t.holes.forEach(e=>u(e.getPoints(10))),c.push(o)}t.push({ch:e.ch,word:o+e.word,paths:c})}o+=e.split(` `).length});let s=(n+r)/2,c=(i+a)/2,l=new DOMMatrix().translate(-s,-c);for(let e of t)e.paths=e.paths.map(e=>{let t=new Path2D;return t.addPath(e,l),t});return{glyphs:t,width:r-n,height:a-i}}function ut(e,t,n,r,i,a,o=`evenodd`){e.save(),e.translate(n,r),e.scale(i,i);for(let n of t.glyphs)if(!a||a(n))for(let t of n.paths)e.fill(t,o);e.restore()}function dt(e,t,n,r,i,a,o){e.save(),e.translate(n,r),e.scale(i,i),e.lineWidth=a/i,e.lineJoin=`round`;for(let n of t.glyphs)if(!o||o(n))for(let t of n.paths)e.stroke(t);e.restore()}var ft=null;function pt(){if(ft===null){let e=document.createElement(`canvas`).getContext(`2d`);e.filter=`blur(2px)`,ft=e.filter===`blur(2px)`}return ft}function $(e,t,n,r=!0){if(e.save(),r&&(e.globalCompositeOperation=`lighter`),n<.5)e.drawImage(t,0,0),e.restore();else{if(pt())e.filter=`blur(${n}px)`,e.drawImage(t,0,0);else{let r=Math.max(1,n/1.5),i=Math.max(1,Math.round(t.width/r)),a=Math.max(1,Math.round(t.height/r)),o=document.createElement(`canvas`);o.width=i,o.height=a;let s=o.getContext(`2d`);s.imageSmoothingQuality=`high`,s.drawImage(t,0,0,i,a),e.imageSmoothingQuality=`high`,e.drawImage(o,0,0,t.width,t.height)}e.restore()}}function mt(e,t){let n=document.createElement(`canvas`);return n.width=Math.max(1,Math.round(e)),n.height=Math.max(1,Math.round(t)),n}var ht=`// Channel dial: palette and noise shared by every channel's shader.
precision highp float;

const vec3 NAVY     = vec3(0.063, 0.098, 0.369);
const vec3 DEEP     = vec3(0.118, 0.173, 0.463);
const vec3 ROYAL    = vec3(0.188, 0.220, 0.655);
const vec3 BLUE     = vec3(0.353, 0.396, 0.878);
const vec3 VIOLET   = vec3(0.451, 0.369, 0.843);
const vec3 VIOLETHI = vec3(0.537, 0.431, 0.937);
const vec3 LAVENDER = vec3(0.902, 0.871, 0.969);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
`,gt=`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`,_t=`// Channel 4, neon: "let's du this" bent in glass tube around each letter's outline, on a brick
// wall it lights. The tube is the band where a blurred fill of the letters crosses one half, so
// every outline (counters included) becomes one smooth, round-ended tube without seams. "du" is
// on its own transformer: it's violet and it sputters.
uniform sampler2D tA;   // "let's" and "this": R tube blur, G near glow, B far glow
uniform sampler2D tB;   // "du", the same
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uLa;      // brightness of each transformer, 0..1, flicker included
uniform float uLb;
uniform sampler2D tC;   // the pulsing letter alone (the one under the pointer), the same channels
uniform float uCout;    // how much of its light the pulse has taken, 0..1
uniform float uCb;      // 1 if it's in "du" (on transformer B)

float tube(float b) {
  float t = 1.0 - clamp(abs(b - 0.5) / 0.26, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = gl_FragCoord.xy / uDpr;   // css px
  vec3 a = texture2D(tA, uv).rgb;
  vec3 b = texture2D(tB, uv).rgb;
  // the glass is there whether it's lit or not
  float ta0 = tube(a.r), tb0 = tube(b.r);
  // the pulsing letter: take away the share of its light the pulse has taken, tube and glow alike,
  // so the wall round it darkens exactly as much as its light goes
  // (the tube is a band of the blurred fill, so it's dimmed by its own tube, not by subtracting fill)
  float dimA = 0.0, dimB = 0.0;
  if (uCout != 0.0) {
    vec3 c = texture2D(tC, uv).rgb;
    float tcut = tube(c.r) * uCout;
    dimA = tcut * (1.0 - uCb); dimB = tcut * uCb;
    a.gb = max(a.gb - c.gb * uCout * (1.0 - uCb), 0.0);
    b.gb = max(b.gb - c.gb * uCout * uCb, 0.0);
  }

  // The tubes stand 2 cm off the wall: their shadow falls down and to the right.
  vec2 off = vec2(-7.0, 9.0) * uDpr / uRes;
  float sa = tube(texture2D(tA, uv + off).r), sb = tube(texture2D(tB, uv + off).r);

  // Painted brick, dark navy, only visible where the glow reaches.
  float s = uRes.y / uDpr / 560.0;
  float bh = 30.0 * s, bw = 74.0 * s;
  float row = floor(p.y / bh);
  vec2 q = vec2(p.x / bw + 0.5 * mod(row, 2.0), p.y / bh);
  vec2 f = fract(q);
  float m = 0.06;
  float brick = smoothstep(0.0, m, f.y) * smoothstep(1.0, 1.0 - m, f.y) * smoothstep(0.0, m * 0.4, f.x) * smoothstep(1.0, 1.0 - m * 0.4, f.x);
  float tone = 0.8 + 0.35 * hash(floor(q)) + 0.25 * (fbm(p * 0.12) - 0.5);
  vec3 wall = mix(vec3(0.018, 0.02, 0.05), vec3(0.075, 0.08, 0.17) * tone, brick);

  float La = uLa, Lb = uLb;

  vec3 CA = vec3(0.47, 0.55, 1.0);   // blue-white glass
  vec3 CB = vec3(0.88, 0.40, 1.0);   // violet glass
  vec3 light = CA * (a.g * 0.8 + a.b * 2.2) * La + CB * (b.g * 0.8 + b.b * 2.2) * Lb;
  // a faint room light from above so the wall never goes fully black
  float room = 0.25 + 0.2 * smoothstep(0.0, 1.0, uv.y);
  vec3 col = wall * (room + light * 5.0);
  col *= 1.0 - 0.55 * clamp(sa * La + sb * Lb + 0.4 * (sa + sb), 0.0, 1.0);

  // The glass: saturated at its edges, white-hot along the middle; unlit glass shows faintly.
  float ta = max(ta0 - dimA, 0.0), tb = max(tb0 - dimB, 0.0);
  col += vec3(0.20, 0.21, 0.30) * (ta0 + tb0) * 0.18;
  col += (CA * 1.7 * ta + vec3(1.0) * pow(ta, 3.0) * 1.4) * La;
  col += (CB * 1.7 * tb + vec3(1.0, 0.94, 1.0) * pow(tb, 3.0) * 1.4) * Lb;
  // the air glows round the tube
  col += CA * (a.g * 0.55 + a.b * 0.25) * La + CB * (b.g * 0.55 + b.b * 0.25) * Lb;

  col = 1.0 - exp(-col * 1.25);
  gl_FragColor = vec4(col, 1.0);
}
`,vt=`// Channel 4, LED: the shop-front dot-matrix sign from ledSign.ts, filling the screen. The phrase
// is a 1-bit mask, one texel per dot, that steps a column at a time; each dot is a lens with a hot
// core and a halo that spills onto its neighbours.
uniform sampler2D tMask;
uniform vec2 uMask;     // mask size in dots
uniform vec2 uRes;
uniform float uPitch;   // px per dot
uniform vec2 uOrigin;   // px, bottom-left of dot (0, 0)
uniform float uTop;     // first mask row, counted from the top of the grid
uniform float uRows;    // grid rows
uniform float uOffset;  // columns scrolled
uniform float uTime;
uniform float uBand;    // rows per repeat of the line (tall panels carry several)
uniform float uBands;

float lit(vec2 c) {
  float r = (uRows - 1.0 - c.y) - uTop;            // grid rows count from the top
  if (r < 0.0 || c.x < 0.0) return 0.0;
  float band = floor(r / uBand);
  float my = r - band * uBand;
  if (my >= uMask.y || band >= uBands) return 0.0;
  float mx = mod(c.x + uOffset + band * 41.0, uMask.x);
  return texture2D(tMask, vec2((mx + 0.5) / uMask.x, 1.0 - (my + 0.5) / uMask.y)).r;
}

void main() {
  vec2 g = (gl_FragCoord.xy - uOrigin) / uPitch;
  vec2 cell = floor(g);
  vec2 l = g - cell - 0.5;

  float halo = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j));
    float d = length(l - o);
    halo += lit(cell + o) * exp(-d * d * 4.5);
  }
  float on = lit(cell);
  float d = length(l);

  vec3 col = vec3(0.027, 0.031, 0.10);                        // the bed
  float dot0 = smoothstep(0.40, 0.33, d);
  col = mix(col, vec3(0.086, 0.10, 0.27), dot0);              // unlit lens
  col += vec3(0.02, 0.025, 0.06) * smoothstep(0.38, 0.0, length(l - vec2(-0.12, 0.12))) * dot0; // its glint
  vec3 core = mix(vec3(0.357, 0.388, 1.0), vec3(0.62, 0.65, 1.0), smoothstep(0.42, 0.14, d));
  core = mix(core, vec3(0.95, 0.94, 1.0), smoothstep(0.2, 0.0, d));
  col = mix(col, core, on * smoothstep(0.43, 0.36, d));
  col += vec3(0.33, 0.36, 1.0) * halo * 0.22;

  // a slow shimmer across the panel, like a sign's PWM beating with the camera
  col *= 0.97 + 0.03 * sin(gl_FragCoord.y * 0.02 + uTime * 1.3);
  gl_FragColor = vec4(col, 1.0);
}
`,yt=`// Channel 1, indigo: a pale lavender studio behind the footer's extruded sign, with its shadow.
uniform vec2 uRes;
uniform vec4 uShadow;   // centre xy, radii zw, px
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 q = (uv - vec2(0.5, 0.6)) * vec2(uRes.x / uRes.y, 1.0);
  vec3 col = mix(vec3(0.975, 0.965, 1.0), vec3(0.86, 0.835, 0.95), smoothstep(0.1, 1.2, length(q)));
  vec2 s = (gl_FragCoord.xy - uShadow.xy) / uShadow.zw;
  col = mix(col, NAVY, 0.16 * exp(-2.2 * dot(s, s)));
  gl_FragColor = vec4(col, 1.0);
}
`,bt=`// Channel 3, chrome: polished metal letters in a dark studio. Shared by the letters, their
// reflection in the black floor and the backdrop: the studio is one function of direction, so the
// letters mirror exactly the light the backdrop shows.
uniform float uTime;
uniform float uYaw;     // the studio turns slowly so highlights glide across the letters
uniform vec2 uRes;
uniform float uFloor;   // where the floor meets the wall, uv y

float softbox(float x, float c, float w, float soft) { return smoothstep(w + soft, w, abs(x - c)); }

vec3 studio(vec3 d) {
  float y = d.y;
  float az = atan(d.x, -d.z) + uYaw;
  // The classic chrome split: a bright lavender sky that deepens upward over a dark violet
  // ground. Flat faces catch the horizon across their middle; it waves as the studio turns.
  vec3 sky = mix(vec3(1.15, 1.1, 1.25), vec3(0.42, 0.46, 1.05), smoothstep(-0.12, 0.25, y));
  sky = mix(sky, vec3(0.07, 0.08, 0.24), smoothstep(0.25, 0.85, y));
  vec3 ground = mix(vec3(0.02, 0.02, 0.06), vec3(0.20, 0.15, 0.42), smoothstep(-0.7, -0.16, y));
  float hz = -0.1 + 0.035 * sin(az * 3.0) + 0.02 * sin(az * 7.0 + 1.3);
  vec3 c = mix(ground, sky, smoothstep(hz - 0.006, hz + 0.006, y));
  c += vec3(0.9, 0.85, 1.0) * exp(-pow((y - hz) * 60.0, 2.0)) * 0.6;   // a hot line on the horizon
  // tall strips either side for the bevels and walls
  float band = smoothstep(-0.4, -0.1, y) * smoothstep(0.9, 0.5, y);
  c += vec3(0.70, 0.55, 1.4) * softbox(sin(az), -0.8, 0.08, 0.05) * band * 1.4;
  c += vec3(0.45, 0.55, 1.4) * softbox(sin(az), 0.7, 0.06, 0.05) * band * 1.4;
  c += vec3(1.3) * softbox(y, 0.72, 0.1, 0.06) * softbox(sin(az * 0.5), 0.0, 0.5, 0.15);   // overhead key
  return c;
}

vec3 tone(vec3 c) { return 1.0 - exp(-c * 1.4); }

vec3 backdrop(vec2 frag) {
  vec2 uv = frag / uRes;
  vec2 q = (uv - vec2(0.5, 0.62)) * vec2(uRes.x / uRes.y, 1.0);
  vec3 c = mix(vec3(0.13, 0.14, 0.38), vec3(0.01, 0.012, 0.04), smoothstep(0.0, 1.0, length(q) * 1.05));
  // the floor: a faint sheen line where it meets the wall
  c += vec3(0.25, 0.25, 0.5) * exp(-pow((uv.y - uFloor) * 40.0, 2.0)) * 0.06;
  // ...and below it, black ice: the wall's glow mirrored and fading towards the viewer, a cool
  // sheen at grazing angles, and the faintest skate-worn scratches
  float below = uFloor - uv.y;
  if (below > 0.0) {
    vec2 m = (vec2(uv.x, uFloor + below * 0.6) - vec2(0.5, 0.62)) * vec2(uRes.x / uRes.y, 1.0);
    vec3 glow = mix(vec3(0.13, 0.14, 0.38), vec3(0.01, 0.012, 0.04), smoothstep(0.0, 1.0, length(m) * 1.05));
    float fade = exp(-below * 5.0);
    c = mix(c, glow, 0.35 * fade);
    c += vec3(0.16, 0.2, 0.42) * exp(-below * 14.0) * 0.12;
    float scratch = noise(vec2(uv.x * 2.5 + uv.y * 0.8, uv.y * 520.0 / (0.3 + below)));
    c += vec3(0.5, 0.55, 0.9) * smoothstep(0.82, 1.0, scratch) * 0.025 * (1.0 - fade * 0.5);
  }
  return c;
}
`,xt=`// Channel 3, chrome: world-space normal and position for the studio reflection.
varying vec3 vWN;
varying vec3 vWP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vWN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`,St=`// Channel 6, chrome: the letters (and, with uMirror, their reflection in the ice floor; with
// uGhost, a fading copy of that reflection trailing behind it at speed).
uniform float uMirror;
uniform float uFloorH;  // world y of the floor
uniform float uGhost;   // > 0: a smear copy, drawn translucent over the floor
uniform vec2 uVel;      // the slide's velocity on the floor (x, z), phrase widths per second
varying vec3 vWN;
varying vec3 vWP;

void main() {
  vec3 n = normalize(vWN);
  vec3 v = normalize(cameraPosition - vWP);
  vec3 r = reflect(-v, n);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  vec3 F0 = vec3(0.80, 0.79, 0.88);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
  vec3 col = studio(r) * F;
  col *= 0.8 + 0.2 * smoothstep(-1.0, 0.4, n.y);   // walls that face the floor sit in shadow
  if (uMirror < 0.5) { gl_FragColor = vec4(tone(col), 1.0); return; }

  // In the ice: dimmer the further below the surface, and at speed drawn out into fine streaks
  // along the direction of travel.
  float depth = uFloorH - vWP.y;
  float speed = length(uVel);
  vec2 dir = speed > 1e-4 ? uVel / speed : vec2(1.0, 0.0);
  float along = dot(vWP.xz, dir), across = dot(vWP.xz, vec2(-dir.y, dir.x));
  float streak = noise(vec2(along * 0.6, (vWP.y + across) * 46.0));
  float fast = smoothstep(0.3, 2.5, speed);
  col *= 1.0 + fast * (streak * 1.1 - 0.35);
  float a = exp(-depth * 2.2) * 0.28 * (1.0 + 0.25 * fast);
  col = tone(col);
  if (uGhost > 0.0) {
    gl_FragColor = vec4(col, a * uGhost * (0.55 + 0.45 * streak));
    return;
  }
  gl_FragColor = vec4(mix(tone(backdrop(gl_FragCoord.xy)), col, a), 1.0);
}
`,Ct=`// Channel 3, chrome: the studio backdrop behind the letters.
void main() { gl_FragColor = vec4(tone(backdrop(gl_FragCoord.xy)), 1.0); }
`,wt=new u;wt.setAttribute(`position`,new l([-1,-1,0,3,-1,0,-1,3,0],3));var Tt=new b,Et=30,Dt=.85,Ot=.3,kt=.05,At=14,jt=80,Mt=3.5,Nt=5,Pt=4.5,Ft=1/240;function It(e,t,n,r,i,a=0){e.v+=(n*n*(t-e.x)-2*r*n*e.v+a)*i,e.x+=e.v*i}function Lt(e,t,n,r){let i=e=>r*(1-1/(e/r+1));return e>n?n+i(e-n):e<t?t-i(t-e):e}function Rt(){let t={uTime:{value:0},uYaw:{value:.3},uRes:{value:new v},uFloor:{value:.3}},n=new c({vertexShader:gt,fragmentShader:ht+bt+Ct,uniforms:t,depthTest:!1,depthWrite:!1}),r=new s,a=new e(wt,n);a.frustumCulled=!1,r.add(a);let o=new s,l=new w(24,1,.1,100),d={uVel:{value:new v}},f=(e,n=0)=>new c({vertexShader:xt,fragmentShader:ht+bt+St,uniforms:{...t,...d,uMirror:{value:+!!e},uFloorH:{value:0},uGhost:{value:n}},side:+!!e,transparent:n>0,depthWrite:n===0}),p=new e(new u,f(!1)),m=new e(p.geometry,f(!0)),h=new C,g=new C;h.add(p),g.add(h);let y=new C;y.matrixAutoUpdate=!1,y.add(m);let b=Array.from({length:4},(t,n)=>{let r=new C;r.matrixAutoUpdate=!1;let i=new e(p.geometry,f(!0,1-n/4));return i.renderOrder=2,r.add(i),r.visible=!1,r});o.add(g,y,...b);let x=-1,T=0,E=1,D=10,O=1,k=.2,A=!1,j=new S,M=new _,N=new _,P={x:0,v:0},F={x:0,v:0},I={x:0,v:0},L={x:0,v:0},R={x:0,v:0},z={x:0,z:0},B={x:0,z:0},V=!1,H=!1,U=-1e9,ee=-1,te=16,ne=0,re=[],ie=()=>performance.now(),ae=()=>{let e=Math.tan(i.degToRad(l.fov/2)),t=-D*.75,n=D*.22,r=t=>e*l.aspect*(D-t);return{zMin:t,zMax:n,xMax:e=>Math.max(0,r(e+k+.12)*(l.aspect<1.3?.88:.955)-E*.5)}},oe=()=>O/(2*Math.tan(i.degToRad(l.fov/2))*Math.max(D-F.x,1)),se=(()=>{let e=``;return n=>{let r=`${n.W}x${n.H}`;if(r===e)return;e=r;let a=n.cssW/n.cssH<1.3?2:1;if(a!==x){x=a,p.geometry.dispose(),p.geometry=ct(ot(a===2),{depth:.22,curveSegments:16,bevelEnabled:!0,bevelThickness:.06,bevelSize:.035,bevelSegments:10}),m.geometry=p.geometry;for(let e of b)e.children[0].geometry=p.geometry}l.aspect=n.W/n.H,l.updateProjectionMatrix();let o=p.geometry.boundingBox.getSize(new S);E=o.x,k=o.z/2,T=-o.y/2-.02,h.position.y=-T,g.position.y=T;let s=Math.tan(i.degToRad(l.fov/2)),c=x===2?.7:.62;D=Math.max(o.x/2/(c*s*l.aspect),o.y/2/(.5*s))+o.z/2,l.position.set(0,o.y*.35+D*.06,D),l.lookAt(0,-o.y*.12,0),l.updateMatrixWorld(),j.set(0,T,-.5).project(l),t.uFloor.value=j.y*.5+.5,t.uRes.value.set(n.W,n.H);let u=T;m.material.uniforms.uFloorH.value=u;for(let e of b)e.children[0].material.uniforms.uFloorH.value=u;M.makeTranslation(0,2*T,0).multiply(new _().makeScale(1,-1,1))}})();function ce(){let e=ae();F.x=i.clamp(F.x,e.zMin,e.zMax);let t=e.xMax(F.x);P.x=i.clamp(P.x,-t,t)}function le(e,t){let n=ae();if(V)A?(P.x=z.x,F.x=z.z,P.v=F.v=0):(It(P,z.x,Et,1,e),It(F,z.z,Et,1,e));else if(!A){let r=Math.hypot(P.v,F.v)/E,a=i.lerp(Ot,Dt,i.smoothstep(r,kt*.5,kt*2)),o=Math.exp(-e/a);P.v*=o,F.v*=o;let s=n.xMax(F.x),c=(e,t,n)=>e>n?e-n:e<t?e-t:0,l=c(P.x,-s,s),u=c(F.x,n.zMin,n.zMax);l&&(P.v+=(-300*l-At*P.v)*e),u&&(F.v+=(-300*u-At*F.v)*e);let d=i.smoothstep(t-U,Nt,8);if(P.x+=P.v*e,F.x+=F.v*e,d>0){let t=Math.exp(-d*e/Pt);P.x*=t,F.x*=t}}if(A){I.x=L.x=R.x=0,I.v=L.v=R.v=0;return}let r=P.v/E,a=F.v/E;It(I,i.clamp(r*.05,-.1,.1),6,1,e),It(L,0,8,1,e),It(R,i.clamp(a*.02,-.03,.03),6,1,e)}function W(){let e=ie(),t=Math.max(jt,te*2.5),n=re[re.length-1];if(!n||re.length<2||e-n.t>t)return{x:0,z:0};let r=re.find(r=>e-r.t<=t&&r!==n)??re[re.length-2],i=(n.t-r.t)/1e3;if(i<.008)return{x:0,z:0};let a=(n.x-r.x)/i,o=(n.z-r.z)/i,s=Math.hypot(a,o)/E;return s>Mt&&(a*=Mt/s,o*=Mt/s),{x:a,z:o}}return{name:`chrome`,prepare:se,input(e){if(e.kind===`press`)V=!0,H=e.touch,z.x=B.x=P.x,z.z=B.z=F.x,re.length=0,re.push({t:ie(),x:z.x,z:z.z}),U=ee;else if(e.kind===`drag`){if(!V)return;let t=1/oe();B.x+=e.dx*t,H||(B.z+=e.dy*t*2.6);let n=ae();z.z=Lt(B.z,n.zMin,n.zMax,E*.25);let r=n.xMax(z.z);z.x=Lt(B.x,-r,r,E*.03);let i=ie();for(re.push({t:i,x:z.x,z:z.z});re.length>2&&i-re[0].t>250;)re.shift();U=ee}else if(e.kind===`release`){if(!V)return;if(V=!1,A)P.v=F.v=0,ce();else{let e=W();P.v=e.x,F.v=e.z}U=ee}else e.kind===`leave`&&V&&(V=!1,A&&ce())},draw(e,n){se(e),A=e.reduce,O=e.cssH;let a=ee<0||e.t<ee?1/60:Math.min(e.t-ee,.1),s=ie();for(te=i.lerp(te,Math.min(s-ne,250),.3),ne=s,ee<0&&(U=e.t),ee=e.t;a>1e-6;){let t=Math.min(Ft,a);le(t,e.t),a-=t}let c=e.mouse,u=V?0:c.hover,f=e.reduce?0:Math.sin(e.t*.45)*.26;g.position.x=P.x,g.position.z=F.x,g.rotation.set(R.x-c.y*.05*u,f+I.x+c.x*.3*u,L.x,`YXZ`),g.updateMatrixWorld(!0),y.matrix.multiplyMatrices(M,h.matrixWorld),y.matrixWorldNeedsUpdate=!0;let p=Math.hypot(P.v,F.v)/E,m=e.reduce?0:i.smoothstep(p,.25,2.2);d.uVel.value.set(P.v/E,F.v/E),b.forEach((e,t)=>{if(e.visible=m>.01,!e.visible)return;let n=(t+1)*.022;e.matrix.multiplyMatrices(N.makeTranslation(-P.v*n,0,-F.v*n),y.matrix),e.matrixWorldNeedsUpdate=!0;let r=e.children[0].material.uniforms;r.uGhost.value=m*.45*(1-t/4)}),t.uTime.value=e.t;let _=e.renderer;_.setRenderTarget(n),_.render(r,Tt),_.autoClear=!1,_.clearDepth(),_.render(o,l),_.autoClear=!0}}}var zt=new u;zt.setAttribute(`position`,new l([-1,-1,0,3,-1,0,-1,3,0],3));var Bt=new b;function Vt(t,n){let r=new c({vertexShader:gt,fragmentShader:ht+t,uniforms:n,depthTest:!1,depthWrite:!1}),i=new s,a=new e(zt,r);return a.frustumCulled=!1,i.add(a),{scene:i,mat:r,mesh:a,uniforms:n}}function Ht(e){let n=new x(e);return n.minFilter=t,n.generateMipmaps=!1,n}function Ut(e){let t=``;return n=>{let r=`${n.W}x${n.H}`;r!==t&&(t=r,e(n))}}var Wt=e=>e.cssW/e.cssH<1.3;function Gt(e,t,n,r){return{size:Math.min(e.W*n/t.width,e.H*r/t.height),x:e.W/2,y:e.H/2}}function Kt(e,t,n,r){let a=Math.tan(i.degToRad(e.fov/2));return Math.max(t.x/2/(n*a*e.aspect),t.y/2/(r*a))+t.z/2}function qt(){let t={uTime:{value:0},uMouse:{value:new v},uHover:{value:0},uBox:{value:new p(0,0,1,1)}},n=Vt(yt,{uRes:{value:new v},uShadow:{value:new p}}),r=new s,a=new w(26,1,.1,100),o=new e(new u,new c({vertexShader:A,fragmentShader:j,uniforms:t})),l=new C;l.add(o),r.add(l);let d=-1,f=.16,m=.08,h={y:-.55,x:m,vy:f,vx:0},g=!1,_=0,y=0,b=1,x=1,T=new S,E=Ut(e=>{let r=Wt(e)?2:1;r!==d&&(d=r,o.geometry.dispose(),o.geometry=ct(ot(r===2),{depth:.26,curveSegments:14,bevelEnabled:!0,bevelThickness:.035,bevelSize:.022,bevelSegments:6})),a.aspect=e.W/e.H,a.updateProjectionMatrix();let i=o.geometry.boundingBox.getSize(new S),s=Kt(a,i,d===2?.74:.64,.6);a.position.set(0,s*.09,s),a.lookAt(0,0,0),a.updateMatrixWorld();let c=o.geometry.boundingBox,l=1/0,u=-1/0,f=1/0,p=-1/0;for(let e=0;e<8;e++)T.set(e&1?c.max.x:c.min.x,e&2?c.max.y:c.min.y,e&4?c.max.z:c.min.z).project(a),l=Math.min(l,T.x),u=Math.max(u,T.x),f=Math.min(f,T.y),p=Math.max(p,T.y);let m=(p-f)/4*e.H;t.uBox.value.set(((l+u)/4+.5)*e.W,((f+p)/4+.5)*e.H,(u-l)/4*e.W,m*1.25),n.uniforms.uRes.value.set(e.W,e.H),n.uniforms.uShadow.value.set(e.W/2,(f/2+.5)*e.H-m*.6,(u-l)/4*e.W*.9,m*.22)});return{name:`indigo`,prepare:E,input(e){if(e.kind===`press`)g=!0,h.vy=0,_=performance.now();else if(e.kind===`drag`){let t=performance.now(),n=Math.max((t-_)/1e3,.001);_=t;let r=e.dx/b*Math.PI*1.6;h.y+=r,h.vy=i.lerp(h.vy,r/n,.5),e.touch||(h.x=i.clamp(h.x+e.dy/x*1.2,-.5,.6),h.vx=0)}else if(e.kind===`release`){if(!g)return;g=!1,e.dragged&&performance.now()-_>80&&(h.vy=0),h.vy=i.clamp(h.vy,-6,6)}},draw(e,i){E(e);let o=Math.min(Math.max(e.t-y,0),.05);y=e.t,b=e.cssW,x=e.cssH;let s=e.reduce?.04:f;if(!g){h.vy+=(s-h.vy)*(1-Math.exp(-o*.9)),h.y+=h.vy*o;let t=m+(e.reduce?0:.04*Math.sin(e.t*.21));h.vx+=((t-h.x)*14-h.vx*5)*o,h.x+=h.vx*o}l.rotation.set(h.x,h.y,0);let c=h.y,u=n.uniforms.uShadow.value,d=Math.abs(Math.cos(c));u.z=Math.max(t.uBox.value.z*.95*(.25+.75*d),u.w*2),t.uTime.value=e.t,t.uMouse.value.set((e.mouse.x*.5+.5)*e.W,(e.mouse.y*.5+.5)*e.H),t.uHover.value=e.mouse.hover;let p=e.renderer;p.setRenderTarget(i),p.render(n.scene,Bt),p.autoClear=!1,p.clearDepth(),p.render(r,a),p.autoClear=!0}}}function Jt(){let e={tA:{value:null},tB:{value:null},tC:{value:null},uRes:{value:new v},uDpr:{value:1},uTime:{value:0},uLa:{value:1},uLb:{value:1},uCout:{value:0},uCb:{value:0}},t=Vt(_t,e),n=null,r=[],i=e=>{let{f:t,L:r,size:i,x:a,y:o}=n,s=t.scale,c=mt(t.W,t.H),l=c.getContext(`2d`);l.fillStyle=`#000`,l.fillRect(0,0,t.W,t.H);let u=(n,s,c)=>{let u=mt(t.W,t.H),d=u.getContext(`2d`);d.fillStyle=d.strokeStyle=n,c?dt(d,r,a,o,i,c,e):ut(d,r,a,o,i,e,`nonzero`),$(l,u,s)};return u(`#f00`,i*.022,0),u(`#0f0`,7*s,i*.03),u(`#00f`,40*s,i*.05),Ht(c)},a=-1,o=t=>{if(t!==a&&(a=t,e.tC.value?.dispose(),e.tC.value=null,t>=0&&n)){let r=n.L.glyphs[t];e.tC.value=i(e=>e===r),e.uCb.value=+(r.word===1)}},s=Ut(t=>{let s=lt(ot(Wt(t))),{size:c,x:l,y:u}=Gt(t,s,Wt(t)?.8:.72,.56);n={f:t,L:s,size:c,x:l,y:u},e.tA.value?.dispose(),e.tB.value?.dispose(),e.tA.value=i(e=>e.word!==1),e.tB.value=i(e=>e.word===1);let d=a;a=-1,o(d);let f=Math.ceil(t.W/4),p=Math.ceil(t.H/4),m=mt(f,p).getContext(`2d`,{willReadFrequently:!0});r=s.glyphs.map(e=>{m.clearRect(0,0,f,p),m.fillStyle=`#fff`,ut(m,s,l/4,u/4,c/4,t=>t===e);let n=m.getImageData(0,0,f,p).data,r=0,i=0,a=0;for(let e=3;e<n.length;e+=4)if(n[e]>127){let t=(e-3)/4;r+=t%f,i+=Math.floor(t/f),a++}return a?{x:(r/a+.5)*4,y:t.H-(i/a+.5)*4}:{x:-1e6,y:-1e6}}),e.uRes.value.set(t.W,t.H),e.uDpr.value=t.scale}),c=(e,t)=>Math.sin(e*91.7+t)*Math.sin(e*37.3+t*2.1)>.15?1:.12,l=0,u=1,d=0,f=(e,t)=>{if(t){l+=e*1.3*Math.PI*2;let t=.62+.38*Math.cos(l);u+=(t-u)*(1-Math.exp(-e/.06))}else u+=(1-u)*(1-Math.exp(-e/.18));return u};return{name:`neon`,prepare:s,draw(i,p){s(i);let m=i.since,h=Math.min(.05,Math.max(0,i.t-d));d=i.t;let g=1,_=1;if(i.reduce)o(-1),e.uCout.value=0;else{m<.5&&(g=c(m,1)*Math.min(1,m*3+.2)),m<1.1&&(_=m<.25?.05:c(m,4)),g*=.985+.015*Math.sin(i.t*120);let t=(i.mouse.x*.5+.5)*i.W,s=(i.mouse.y*.5+.5)*i.H,d=(n?.size??1)*.42,p=-1,v=1/0;if(i.mouse.hover>.5&&m>1.1&&r.forEach((e,n)=>{let r=Math.hypot(t-e.x,s-e.y)*(n===a?.8:1);r<d&&r<v&&(v=r,p=n)}),p>=0&&p!==a&&(o(p),l=0,u=1),a>=0){let t=f(h,p===a);p!==a&&u>.995&&o(-1),e.uCout.value=a>=0?1-t:0}else e.uCout.value=0}e.uLa.value=g,e.uLb.value=_,e.uTime.value=i.t,i.renderer.setRenderTarget(p),i.renderer.render(t.scene,Bt)}}}function Yt(){let e={tMask:{value:null},uMask:{value:new v(1,16)},uRes:{value:new v},uPitch:{value:10},uOrigin:{value:new v},uTop:{value:0},uRows:{value:1},uOffset:{value:0},uTime:{value:0},uBand:{value:999},uBands:{value:1}},t=Vt(vt,e),r=lt(ot(!1)),i=14/r.height,a=Math.ceil(r.width*i)+2,o=a+22,s=mt(o,16),c=s.getContext(`2d`,{willReadFrequently:!0});c.fillStyle=`#fff`,ut(c,r,a/2+1,8,i);let l=c.getImageData(0,0,o,16).data;for(let e=0;e<l.length;e+=4){let t=l[e+3]>110?255:0;l[e]=l[e+1]=l[e+2]=t,l[e+3]=255}c.putImageData(new ImageData(l,o,16),0,0);let u=new x(s);u.magFilter=u.minFilter=n,u.generateMipmaps=!1,e.tMask.value=u,e.uMask.value.set(o,16);let d=1,f=0,p=0,m=0,h=Ut(t=>{let n=Math.max(5*t.scale,Math.min(t.H*.5/16,t.W/44));d=Math.floor(t.W/n);let r=Math.floor(t.H/n);e.uPitch.value=n,e.uOrigin.value.set((t.W-d*n)/2,(t.H-r*n)/2),e.uRows.value=r;let i=Math.max(1,Math.min(3,Math.floor((r+4)/20/1.25)));e.uBand.value=i>1?20:999,e.uBands.value=i,e.uTop.value=Math.floor((r-(i*20-4))/2),e.uRes.value.set(t.W,t.H)});return{name:`led`,prepare:h,draw(n,r){h(n);let i=Math.min(Math.max(n.t-m,0),.1);for(m=n.t,n.since<.05&&(f=-d+Math.floor(d*.08),p=0),p+=i*(n.reduce?.4:1);p>.05;)p-=.05,f++;e.uOffset.value=(f%o+o)%o,e.uTime.value=n.t,n.renderer.setRenderTarget(r),n.renderer.render(t.scene,Bt)}}}function Xt(){let e=null,t=-1,n=!1,r=t=>{e??=E(t.renderer,t.reduce),e.resize(Math.round(t.cssW),Math.round(t.cssH),t.scale,0)};return{name:`filings`,prepare:r,input(t){e&&(t.kind===`hover`?n||e.move(t.x,t.y):t.kind===`leave`?e.leave():t.kind===`press`?t.touch&&(n=!0,e.touchDown(t.x,t.y)):t.kind===`drag`?e.move(t.x,t.y):t.kind===`release`&&t.touch&&(n=!1,e.leave()))},arrive(t,n){e?.shock(t,n)},draw(n,i){r(n);let a=t<0||n.t-t>.25?1/60:Math.min(1/30,Math.max(1/240,n.t-t));t=n.t,e.frame(n.t,a,i)}}}function Zt(e={}){return[qt(),Xt(),Yt(),Rt(),Xe({font:e.penFont}),Jt()]}var Qt=44,$t=118,en=22,tn=5,nn=-14,rn=`
<svg width="${Qt}" height="${$t}" viewBox="0 0 ${Qt} ${$t}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;overflow:visible">
  <defs>
    <linearGradient id="rm-body" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#232846"/><stop offset=".45" stop-color="#2e3456"/><stop offset="1" stop-color="#14172e"/>
    </linearGradient>
    <linearGradient id="rm-face" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".16"/><stop offset=".25" stop-color="#ffffff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".18"/>
    </linearGradient>
    <radialGradient id="rm-ir" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#6a1a2c"/><stop offset="1" stop-color="#240910"/></radialGradient>
  </defs>
  <rect x="5" y="3" width="34" height="112" rx="13" fill="url(#rm-body)"/>
  <rect x="5" y="3" width="34" height="112" rx="13" fill="url(#rm-face)"/>
  <rect x="5.5" y="3.5" width="33" height="111" rx="12.5" fill="none" stroke="#ffffff" stroke-opacity=".12"/>
  <path d="M12 8.5c3-3.6 17-3.6 20 0v4.2H12z" fill="url(#rm-ir)"/>
  <path d="M14 8.2c2.5-2 13.5-2 16 0" stroke="#ff9aa8" stroke-opacity=".35" stroke-width=".8" fill="none"/>
  <circle class="rm-led" cx="${en}" cy="8" r="2" fill="#5c1422"/>
  <circle cx="30" cy="22" r="3.6" fill="#e5484d"/><circle cx="29.2" cy="21" r="1.2" fill="#ffb3b6" fill-opacity=".6"/>
  <path d="M30 20v2.2" stroke="#fff" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round"/>
  <g fill="#e6def7" fill-opacity=".8">${(()=>{let e=``;for(let t=0;t<9;t++){let n=11+t%3*8,r=31+Math.floor(t/3)*6;e+=`<rect class="rm-k rm-k${t+1}" x="${n}" y="${r}" width="6" height="3.2" rx="1.6" style="transform-box:fill-box;transform-origin:50% 50%"/>`}return e})()}</g>
  <g class="rm-rocker" style="transform-box:fill-box;transform-origin:50% 30%">
    <rect x="15" y="53" width="14" height="34" rx="7" fill="#735ed7"/>
    <rect x="15" y="53" width="14" height="34" rx="7" fill="url(#rm-face)"/>
    <path d="M22 59.5v5M19.5 62h5" stroke="#f3effc" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M19.5 79h5" stroke="#f3effc" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M17 70h10" stroke="#3a2c8a" stroke-opacity=".6" stroke-width=".8"/>
  </g>
  <text x="10.5" y="71.5" fill="#e6def7" fill-opacity=".5" style="font:600 4.6px var(--font-primary, sans-serif);letter-spacing:.3px">CH</text>
  <circle cx="11.5" cy="96" r="2.4" fill="#5a65e0"/><circle cx="22" cy="96" r="2.4" fill="#5a65e0"/><circle cx="32.5" cy="96" r="2.4" fill="#5a65e0"/>
  <text x="22" y="108" text-anchor="middle" fill="#e6def7" fill-opacity=".38" style="font:600 4.8px var(--font-primary, sans-serif);letter-spacing:.6px">du</text>
</svg>`;function an(e){let t=document.createElement(`div`);t.setAttribute(`aria-hidden`,`true`),t.style.cssText=`position:fixed;left:0;top:0;width:${Qt}px;height:${$t}px;z-index:1000;pointer-events:none;opacity:0;transform-origin:${en}px ${tn}px;transition:opacity .2s var(--ease-out, ease-out);will-change:transform,opacity;filter:drop-shadow(0 10px 14px rgba(8,10,40,.35)) drop-shadow(0 2px 3px rgba(8,10,40,.35))`,t.innerHTML=rn;let n=document.createElement(`div`);n.style.cssText=`position:absolute;left:-22px;top:-39px;width:88px;height:88px;border-radius:50%;opacity:0;pointer-events:none;background:radial-gradient(circle,rgba(255,90,120,.0) 28%,rgba(255,90,120,.55) 38%,rgba(190,120,255,.25) 50%,rgba(160,120,255,0) 66%)`;let r=document.createElement(`div`);r.style.cssText=`position:absolute;left:12px;top:-2px;width:20px;height:20px;border-radius:50%;opacity:0;background:radial-gradient(circle,#ff5a6e 0,rgba(255,45,74,.5) 35%,rgba(255,45,74,0) 70%)`,t.append(n,r),document.body.append(t);let i=t.querySelector(`.rm-led`),a=t.querySelector(`.rm-rocker`),o=[...t.querySelectorAll(`.rm-k`)],s={x:-200,y:-200,tx:-200,ty:-200,vx:0,vy:0,tilt:nn,tv:0,dip:1,dipV:0,dipT:1,drop:1,on:!1},c=!1,l=0,u=0,d=()=>{let e=s.drop*26,n=s.tilt+s.drop*10;t.style.transform=`translate(${(s.x-en).toFixed(2)}px, ${(s.y-tn+e).toFixed(2)}px) rotate(${n.toFixed(2)}deg) scale(${(s.dip*(1-s.drop*.06)).toFixed(4)})`},f=e=>{l=performance.now()+e},p=e=>e.animate([{transform:`scale(1)`,filter:`brightness(1)`},{transform:`scale(.82)`,filter:`brightness(1.6)`,offset:.25},{transform:`scale(1)`,filter:`brightness(1)`}],{duration:380,easing:`cubic-bezier(.3,.7,.4,1)`});return{get visible(){return s.on},move(t,n){s.tx=t,s.ty=n,(!s.on||e)&&(s.x=t,s.y=n,s.vx=s.vy=0),d()},show(){s.on||(s.on=!0,s.x=s.tx,s.y=s.ty,e&&(s.drop=0),t.style.opacity=`1`,d())},hide(){s.on&&(s.on=!1,c=!1,s.dipT=1,t.style.opacity=`0`,e&&(s.drop=1))},press(){c=!0,s.dipT=.93,a.style.transition=`transform 70ms cubic-bezier(.3,0,.5,1), filter 70ms`,a.style.transform=`scale(.86)`,a.style.filter=`brightness(.8)`,f(170),n.animate([{opacity:1,transform:`scale(.2)`},{opacity:0,transform:`scale(1.6)`}],{duration:340,easing:`cubic-bezier(.2,.7,.3,1)`})},release(){c=!1,s.dipT=1,a.style.transition=`transform 420ms cubic-bezier(.34,1.8,.5,1), filter 200ms`,a.style.transform=`scale(1)`,a.style.filter=`none`},key(e){let t=o[e-1];t&&(p(t),f(150),s.on&&n.animate([{opacity:.8,transform:`scale(.2)`},{opacity:0,transform:`scale(1.4)`}],{duration:300,easing:`cubic-bezier(.2,.7,.3,1)`}))},tick(t){if(e||(s.drop+=(+!s.on-s.drop)*(1-Math.exp(-t*(s.on?14:7)))),!s.on&&s.drop>.98)return;let n=performance.now();u+=t;let a=n<l||c&&Math.sin(u*38)>.2;i.setAttribute(`fill`,a?`#ff3b52`:`#5c1422`),r.style.opacity=a?`1`:`0`;let o=Math.ceil(t/(1/240)),f=t/o;for(let t=0;t<o;t++){if(!e){s.vx+=((s.tx-s.x)*900-s.vx*54)*f,s.vy+=((s.ty-s.y)*900-s.vy*54)*f,s.x+=s.vx*f,s.y+=s.vy*f;let e=nn+Math.max(-14,Math.min(14,s.vx*.012));s.tv+=((e-s.tilt)*260-s.tv*22)*f,s.tilt+=s.tv*f}s.dipV+=((s.dipT-s.dip)*700-s.dipV*(e?60:24))*f,s.dip+=s.dipV*f}[s.x,s.y,s.vx,s.vy,s.tilt,s.dip].every(Number.isFinite)||(s.x=s.tx,s.y=s.ty,s.vx=s.vy=0,s.tilt=nn,s.tv=0,s.dip=1,s.dipV=0),d()}}}var on=`// Channel dial, the set itself: composites the one or two channels in tune through an analogue
// tube. uDetune (0 locked, 1 halfway between two stations) drives every fault at once: snow, a
// rolling picture with its black blanking bar, lines torn sideways, the colour slipping off the
// luma, and the two stations bleeding into each other in bands. Locked, the picture is clean but
// for scanlines, a faint grain and the glass. The on-screen display (the channel number) is drawn
// by the set, so it rides above the faults. Power-on squeezes the raster to a dot, a line, a frame.
precision highp float;

uniform sampler2D tA;      // the channel below the dial position
uniform sampler2D tB;      // the channel above it
uniform sampler2D tOsd;
uniform vec2 uRes;         // drawing-buffer px
uniform float uDpr;
uniform float uTime;
uniform float uFrameRoll; // 1: the roll follows the dial and frames are stations; 0: the earlier free roll
uniform float uMix;        // 0 shows A, 1 shows B
uniform float uDetune;     // 0..1
uniform float uRoll;       // vertical roll phase, frames
uniform float uPop;        // brightness pop on a detent, decays
uniform float uJolt;       // vertical jolt, fraction of the height
uniform float uPower;      // 0 off .. 1 on
uniform float uMotion;     // 0 under reduced motion
uniform vec4 uOsd;         // osd rect in px: x, y (bottom-left), w, h
uniform float uOsdA;
uniform float uWave;       // how much of the picture is the indigo sign (it keeps the footer's hover wave)
uniform vec2 uMouse;       // eased pointer, px, origin bottom-left
uniform float uHover;
uniform float uVel;
uniform vec4 uHit;         // where the remote's beam landed: px (bottom-left), age s, strength
uniform float uBare;       // 1: no glass of its own (a host draws the glass over it); 0 by default

// Hoskins' hash: no sin, so no diagonal banding at large coordinates
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 0.37)), hash(vec2(i + 1.0, 0.37)), f * f * (3.0 - 2.0 * f)); }

vec3 station(vec2 uv, float mixB) {
  vec3 a = texture2D(tA, uv).rgb;
  if (mixB <= 0.001) return a;
  vec3 b = texture2D(tB, uv).rgb;
  return mix(a, b, mixB);
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv0 = px / uRes;
  float t = uTime;
  float D = uDetune * uMotion;
  float aspect = uRes.x / uRes.y;

  // The glass bulges a little: the picture bends toward its corners and darkens there.
  vec2 c = uv0 * 2.0 - 1.0;
  vec2 cc = c * vec2(aspect, 1.0) / max(aspect, 1.0);
  vec2 uv = 0.5 + 0.5 * c * (1.0 + 0.035 * dot(cc, cc)) / 1.012;

  // Power-on: a dot that draws out to a line, then opens to a frame.
  float pw = clamp(uPower, 0.0, 1.0);
  float sx = mix(0.002, 1.0, 1.0 - pow(1.0 - clamp(pw / 0.32, 0.0, 1.0), 3.0));
  float pv = clamp((pw - 0.28) / 0.72, 0.0, 1.0);
  float sy = mix(0.0025, 1.0, 1.0 - pow(1.0 - pv, 3.0));
  vec2 puv = 0.5 + (uv - 0.5) / vec2(sx, max(sy, 0.0025));
  float raster = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
  float squeeze = 1.0 + 1.6 * (1.0 - smoothstep(0.0, 0.3, sy));  // the squeezed raster is brighter

  // Faults. Lines are 2 css px tall, the way the slip on the footer sign steps.
  vec2 p = puv;
  p.y += uJolt;
  float lineY = floor(px.y / (2.0 * uDpr));
  // vertical roll, with the blanking bar crossing between frames
  float rollY = p.y + uRoll;
  float frameIdx = floor(rollY);
  p.y = fract(rollY);
  float blank = smoothstep(0.0, 0.035, p.y) * smoothstep(1.0, 0.965, p.y);
  blank = mix(1.0, blank, step(0.001, abs(uRoll - floor(uRoll + 0.5))));
  // horizontal hold: the picture skews and slides, more the worse the tuning
  float skew = D * D * (0.22 * (p.y - 0.5) * sin(t * 1.7) + 0.05 * sin(t * 3.1 + p.y * 4.0));
  // tearing: a few bands shoved sideways, re-dealt many times a second
  float band = floor(p.y * 14.0 + floor(t * 11.0) * 3.7);
  float tear = (step(0.78, hash(vec2(band, floor(t * 9.0)))) * (hash(vec2(band, 2.0)) - 0.4)) * 0.12 * D;
  float jitter = (vnoise(lineY * 0.35 + t * 40.0) - 0.5) * 0.012 * D + (hash(vec2(lineY, floor(t * 60.0))) - 0.5) * 0.004 * D;
  p.x += skew + tear + jitter;
  // the footer sign's slip: rows drift on a slow wave that swells near the pointer
  if (uWave > 0.001) {
    float yy = (floor(px.y / (2.0 * uDpr)) + 0.5) * 2.0;
    float near = exp(-pow((px.y - uMouse.y) / (120.0 * uDpr), 2.0)) * uHover;
    float swell = near * (5.0 + 0.35 * clamp(uVel, 0.0, 30.0));
    float wave = swell * sin(yy * 0.11 - t * 2.4) * (0.75 + 0.25 * sin(yy * 0.031 + t * 0.7));
    float drift = 0.6 * sin(yy * 0.045 + t * 0.9);
    p.x += (wave + drift) * uWave * uMotion * uDpr / uRes.x;
  }

  // the remote's beam lands: a ring of ripple runs out from the hit, with a puff of snow
  float hitSnow = 0.0;
  if (uHit.w > 0.0 && uHit.z < 0.6) {
    vec2 dh = px - uHit.xy;
    float r = length(dh);
    float front = uHit.z * 1100.0 * uDpr;
    float fade = exp(-uHit.z * 6.0) * uHit.w;
    float ring = exp(-pow((r - front) / (22.0 * uDpr), 2.0)) * fade;
    p += dh / max(r, 1.0) * ring * 0.006 * vec2(1.0, aspect);
    hitSnow = exp(-r * r / pow(50.0 * uDpr + front * 0.35, 2.0)) * fade * 0.8 + ring * 0.25;
  }

  // the two stations interleave in drifting bands while you're between them
  float bands = vnoise(p.y * 7.0 + t * 2.3 + frameIdx * 3.0) - 0.5;
  float mixB = clamp(uMix + bands * 1.5 * D * (1.0 - abs(uMix * 2.0 - 1.0) * 0.5), 0.0, 1.0);
  // Turning the dial rolls the picture: the blanking bar travels down the screen with the dial, and
  // the frame coming in above it is the next channel (cross-fading in as it enters), so when the bar
  // reaches the bottom the new channel is the whole picture. Turning back rolls it up again.
  if (uMotion > 0.5 && uFrameRoll > 0.5) {
    float fA = smoothstep(0.7, 1.0, uRoll), fB = smoothstep(0.0, 0.3, uRoll);
    mixB = frameIdx >= 1.0 ? fB : fA;
  }

  // colour slips off the luma as sync is lost
  float ch = (0.0012 + 0.014 * D) ;
  vec3 col;
  col.r = station(vec2(p.x + ch, p.y), mixB).r;
  col.g = station(p, mixB).g;
  col.b = station(vec2(p.x - ch * 1.3, p.y), mixB).b;
  // a little of the picture smears to the right, more when detuned
  vec3 smear = station(vec2(p.x - 0.006 - 0.02 * D, p.y), mixB);
  col = mix(col, max(col, smear), 0.06 + 0.25 * D);

  // detuned pictures lose contrast and colour
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(luma), 0.55 * D);
  col = mix(col, vec3(0.5), 0.25 * D * D);

  // snow: grains a little longer than tall, re-dealt every field, with soft interference bars
  vec2 sp = floor(px / vec2(2.0 * uDpr, 1.2 * uDpr));
  float field = mod(floor(t * 50.0), 251.0);
  float sn = hash(sp + field * 17.13);
  sn = mix(sn, hash(sp + vec2(1.0, 0.0) + field * 17.13), 0.35);
  float bars = 0.85 + 0.3 * vnoise(px.y / uDpr * 0.03 - t * 6.0);
  vec3 snow = vec3(0.1 + 0.8 * sn * bars) * vec3(0.93, 0.95, 1.04);
  float amount = 0.64 * pow(smoothstep(0.1, 1.0, D), 1.3);
  col = mix(col, snow, max(amount, hitSnow * uMotion));
  col += (hash(sp + field + 3.1) - 0.5) * 0.03 * uMotion;          // grain, even in tune

  col *= blank;
  col *= 1.0 + 0.35 * uPop;
  col *= raster * squeeze;
  // the hot line while the raster opens
  col += vec3(0.85, 0.82, 1.0) * raster * (1.0 - smoothstep(0.0, 0.25, pv)) * 0.6 * step(0.001, pw);

  // on-screen display, drawn after the tuner: steady, but still behind the glass
  vec2 o = (uv * uRes - uOsd.xy) / uOsd.zw;
  if (o.x > 0.0 && o.x < 1.0 && o.y > 0.0 && o.y < 1.0) {
    vec4 osd = texture2D(tOsd, o);
    col = mix(col, osd.rgb, osd.a * uOsdA * step(0.99, pw));
  }

  // scanlines (1 css px dark in 3, as on the hero) and a faint aperture grille
  float sl = step(mod(px.y, 3.0 * uDpr), uDpr - 0.01);
  col *= 1.0 - 0.16 * sl;
  float gx = mod(px.x / uDpr, 3.0);
  col *= vec3(1.0 + 0.04 * step(gx, 1.0), 1.0 + 0.04 * step(1.0, gx) * step(gx, 2.0), 1.0 + 0.04 * step(2.0, gx)) * 0.97;

  // the tube's edge, and a vignette
  vec2 e = abs(uv - 0.5) * 2.0;
  float edge = smoothstep(1.0, 0.985, e.x) * smoothstep(1.0, 0.975, e.y);
  float vig = 1.0 - 0.28 * pow(dot(c * vec2(0.75, 0.9), c * vec2(0.75, 0.9)), 1.6);
  col *= edge * vig;

  // the dark glass, lit softly from the room: shows most when the set is off
  vec3 glass = vec3(0.03, 0.033, 0.075) + vec3(0.05, 0.05, 0.09) * smoothstep(1.4, 0.0, length((uv0 - vec2(0.3, 0.85)) * vec2(aspect * 0.6, 1.0)));
  col = max(col, glass * (1.0 - 0.6 * raster * pw) * (1.0 - uBare));
  // a broad soft reflection across the top-left of the glass
  col += (1.0 - uBare) * vec3(0.9, 0.9, 1.0) * 0.035 * smoothstep(0.55, 0.0, length((uv0 - vec2(0.18, 0.95)) * vec2(aspect * 0.35, 1.2)));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`,sn=T({mount:()=>vn}),cn=6,ln=[`indigo`,`filings`,`led`,`chrome`,`postcard`,`neon`],un=24e5,dn=.6,fn=180,pn=e=>(e%cn+cn)%cn,mn=e=>String(e+1).padStart(2,`0`),hn=e=>{let t=Math.round(e),n=e-t;return t+n-dn/(2*Math.PI)*Math.sin(2*Math.PI*n)},gn=`
.dial-strip{position:absolute;left:16px;bottom:16px;z-index:2;display:flex;align-items:center;gap:6px;padding:5px;border-radius:99px;
  background:#0b0d2a99;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:inset 0 1px #ffffff1f,0 6px 20px #0003;
  color:#e6def7;font:500 12px/1 var(--font-primary);letter-spacing:.08em;text-transform:uppercase;user-select:none;-webkit-user-select:none;
  opacity:0;translate:0 6px;transition:opacity .6s var(--ease-out),translate .6s var(--ease-out)}
.dial-strip.on{opacity:1;translate:0 0}
.dial-btn{position:relative;display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:50%;padding:0;cursor:pointer;color:#f3effc;
  font:600 13px/1 var(--font-primary);letter-spacing:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  background:linear-gradient(#3a3f6a,#22264a);box-shadow:inset 0 1px #ffffff2e,inset 0 -1px #0006,0 2px 0 #05061a,0 3px 6px #0006;
  transition:transform .42s cubic-bezier(.34,1.7,.5,1),box-shadow .42s cubic-bezier(.34,1.7,.5,1),background .2s}
.dial-btn span{display:flex;align-items:baseline;gap:1px}
.dial-btn small{font-size:8px;letter-spacing:.06em;opacity:.7;margin-right:1px}
.dial-btn i{position:absolute;top:5px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:#3a2f7a;transition:background .25s,box-shadow .25s}
.dial-btn.down{transform:translateY(2px) scale(.93);box-shadow:inset 0 1px #ffffff14,inset 0 2px 4px #0008,0 0 0 #05061a,0 1px 2px #0006;
  background:linear-gradient(#2c3058,#1c1f40);transition:transform 60ms cubic-bezier(.3,0,.5,1),box-shadow 60ms,background 60ms}
.dial-btn.down i,.dial-btn.lit i{background:#b9a6ff;box-shadow:0 0 6px #9d86ff,0 0 2px #fff}
.dial-btn:focus-visible{outline:2px solid #b9a6ff;outline-offset:2px}
.dial-tape{display:block;overflow:visible;margin:-6px 2px;cursor:grab;touch-action:none;padding:6px 0;box-sizing:content-box;}.dial-tape.held{cursor:grabbing}.dial-tape{-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)}
.dial-label{display:inline-flex;gap:8px;align-items:center;min-width:8.4em;padding:0 12px 0 4px;white-space:nowrap}
.dial-label b{font:700 13px/1 ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.08em;color:#e4dbff;text-shadow:0 0 6px #9d86ff,0 0 1px #fff;
  background:#04050f;padding:6px 7px 5px;border-radius:5px;box-shadow:inset 0 1px 3px #000d,inset 0 0 0 1px #ffffff0d,0 1px #ffffff17}
.dial-label b.blink{animation:dial-led .32s steps(2,end)}
@keyframes dial-led{50%{opacity:.25}}
.dial-label span{opacity:.7}
/* remote mode: the drawn remote is the cursor */
.dial-remote-on,.dial-remote-on canvas,.dial-remote-on .dial-btn{cursor:none !important}
/* the "Give it a spin" pill from global.css, for the dial's own hint */
.dial-hint{position:absolute;left:50%;bottom:24px;z-index:2;translate:-50% 0;display:inline-flex;align-items:center;gap:8px;padding:12px 20px;
  border-radius:100px;color:#0009;font:500 15px/1 var(--font-primary);white-space:nowrap;pointer-events:none;
  background:var(--glass-bg);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:var(--glass-shadow);
  opacity:0;transition:opacity .4s var(--ease-out),translate .4s var(--ease-out)}
.dial-hint svg{flex:none}
.dial-nudge{animation:dial-nudge 1.6s ease-in-out infinite}
@keyframes dial-nudge{0%,30%{transform:translateY(-1.5px)}65%{transform:translateY(1.5px)}100%{transform:translateY(-1.5px)}}
@media (prefers-reduced-motion:reduce){.dial-nudge{animation:none}}
.dial-hint.on{opacity:1}
.dial-hint.gone{opacity:0;translate:-50% 6px}
@media (max-width:768px){.dial-hint{bottom:16px;padding:10px 16px;font-size:14px}}
@media (pointer:coarse){.dial-btn{width:44px;height:44px;font-size:15px}.dial-strip{gap:4px}}
@media (max-width:600px){.dial-hint{bottom:76px}}
@media (pointer:coarse) and (max-width:600px){.dial-hint{bottom:84px}}
.dial-hint.solo{bottom:24px}
@media (max-width:380px){.dial-hint{gap:6px;padding:9px 13px;font-size:13px}.dial-hint.solo{bottom:14px}}
@media (max-width:480px){.dial-strip{left:12px;bottom:12px}.dial-tape{width:72px}.dial-label{min-width:0;flex-direction:column;align-items:flex-start;gap:4px;padding-right:12px}}
`,_n=`
precision highp float;
uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform float uDetune;
uniform vec2 uCells;
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec3 s = vec3(0.0);
  for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) {
    vec2 uv = (cell + (vec2(float(i), float(j)) + 0.5) / 6.0) / uCells;
    s += mix(texture2D(tA, uv).rgb, texture2D(tB, uv).rgb, uMix);
  }
  s /= 36.0;
  s = mix(s, vec3(0.42), 0.64 * uDetune);
  gl_FragColor = vec4(s, 1.0);
}`;function vn(n){let r=n.dataset.dialFx===`classic`,a=[`buttons`,`scroll`,`remote`].find(e=>e===n.dataset.dialMode)??`buttons`,o=matchMedia(`(prefers-reduced-motion: reduce)`).matches,d=n.dataset.dialPower===`manual`,f=new y({antialias:!1,alpha:!1,powerPreference:`high-performance`});f.setClearColor(460826,1);let m=f.domElement;if(m.style.touchAction=`pan-y`,m.style.cursor=`grab`,n.append(m),n.style.background=`#07081a`,!document.getElementById(`dial-css`)){let e=document.createElement(`style`);e.id=`dial-css`,e.textContent=gn,document.head.append(e)}let g=[0,1].map(()=>new h(1,1,{samples:4})),_=Zt({penFont:n.dataset.penFont??`kristi`}),S=document.createElement(`canvas`),C=S.getContext(`2d`),w=new x(S);w.minFilter=t,w.generateMipmaps=!1;let T={tA:{value:g[0].texture},tB:{value:g[1].texture},tOsd:{value:w},uRes:{value:new v(1,1)},uDpr:{value:1},uTime:{value:0},uMix:{value:0},uFrameRoll:{value:1},uDetune:{value:0},uRoll:{value:0},uPop:{value:0},uJolt:{value:0},uPower:{value:0},uMotion:{value:+!o},uOsd:{value:new p},uOsdA:{value:0},uWave:{value:0},uMouse:{value:new v},uHover:{value:0},uVel:{value:0},uHit:{value:new p(0,0,9,0)},uBare:{value:+(n.dataset.dialGlass===`bare`)}},E=new s,D=new u;D.setAttribute(`position`,new l([-1,-1,0,3,-1,0,-1,3,0],3));let O=new e(D,new c({vertexShader:gt,fragmentShader:on,uniforms:T,depthTest:!1,depthWrite:!1}));O.frustumCulled=!1,E.add(O);let k=new b,A=document.createElement(`div`);A.className=`dial-strip`,A.setAttribute(`role`,`group`),A.setAttribute(`aria-label`,`Channel`);let j=e=>{let t=document.createElement(`button`);return t.type=`button`,t.className=`dial-btn`,t.setAttribute(`aria-label`,e>0?`Next channel (hold to scan)`:`Previous channel (hold to scan)`),t.innerHTML=`<i></i><span aria-hidden="true"><small>CH</small>${e>0?`+`:`−`}</span>`,t},M=j(-1),N=j(1),P=`http://www.w3.org/2000/svg`,F=document.createElementNS(P,`svg`);F.setAttribute(`class`,`dial-tape`),F.setAttribute(`width`,`120`),F.setAttribute(`height`,`30`),F.setAttribute(`viewBox`,`0 0 120 30`),F.setAttribute(`aria-hidden`,`true`);let I=document.createElementNS(P,`g`),L=``;for(let e=-12;e<18;e++)for(let t=0;t<5;t++){let n=e*26+t*26/5;L+=t===0?`<line x1="${n}" x2="${n}" y1="4" y2="13" stroke="#e6def7" stroke-width="1.2" stroke-linecap="round"/><text x="${n}" y="25" fill="#e6def7" fill-opacity=".75" text-anchor="middle" style="font:500 9px var(--font-primary);letter-spacing:0">${pn(e)+1}</text>`:`<line x1="${n}" x2="${n}" y1="6" y2="10" stroke="#e6def7" stroke-opacity=".38" stroke-width="1"/>`}I.innerHTML=L;let R=document.createElementNS(P,`g`);R.innerHTML=`<line x1="0" x2="0" y1="1" y2="17" stroke="#9d86ff" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="1" r="2.2" fill="#9d86ff"/>`,F.append(I,R);let z=document.createElement(`span`);z.className=`dial-label`,z.setAttribute(`aria-live`,`polite`);let B=document.createElement(`b`),V=document.createElement(`span`);z.append(B,V),A.append(M,F,N,z),a!==`scroll`&&n.append(A);let H=matchMedia(`(hover: none), (pointer: coarse)`).matches,U=document.createElement(`span`);U.className=a===`scroll`?`dial-hint solo`:`dial-hint`,U.setAttribute(`aria-hidden`,`true`);let ee=`stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;U.innerHTML=H?`<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6.25 14.25 4.6 11.4a1.1 1.1 0 0 1 1.9-1.1l.75 1.2V5.5a1.25 1.25 0 0 1 2.5 0v3.25l2.6.55a1.5 1.5 0 0 1 1.17 1.75l-.62 3.2" ${ee}/><path d="M4.5 3.75a3.5 3.5 0 0 1 6 0" ${ee}/></svg>${a===`scroll`?`Tap the screen`:`Tap CH +`} to change the channel`:`<svg class="dial-nudge" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2.25v11M3.75 9 8 13.25 12.25 9" ${ee}/></svg>Scroll or tap to change the channel`,a===`scroll`&&n.dataset.dialHint!==`off`&&n.append(U);let te=a!==`scroll`||n.dataset.dialHint===`off`,ne=()=>{te||(te=!0,U.classList.add(`gone`))};n.setAttribute(`aria-label`,`Let's du this, on six channels`);let re=new Float32Array(36),ie=!1,ae=!1,oe=0,se=null,ce=null,le=new Uint8Array(48),W=1,G=1,ue=1,de=1,fe=1,pe=1,me=0,K=0,q=0,J=0,he=120,ge=.55,Y=null,_e=!1,ve=!1,ye=null,be=0,xe=0,Se=!1,Ce=a===`scroll`&&!r,we=Ce&&n.dataset.dialSnap===`glide`,Te=null,Ee={v:0,t:0},X=0,Z=0,De=!1,Oe=0,ke=-10,Ae=0,je=0,Me=0,Ne=0,Pe=0,Fe=0,Ie=0,Le=!0,Re=-1,ze=0,Be=-10,Ve=null,He=Array(cn).fill(-10);He[0]=0;let Q={x:0,y:0,hover:0,tx:0,ty:0,in:0,px:0,py:0,vel:0},Ue=e=>{let t=ue,r=a===`remote`,i=n.dataset.dialOsd===`phosphor`,o=Math.round((G<380?13:18)*(r?1.45:1)*t),s=`${mn(e)} / ${mn(5)}`,c=Math.round(o*6.8),l=Math.round(o*1.5);(c!==S.width||l!==S.height)&&(S.width=c,S.height=l,w.dispose());let u=C;u.clearRect(0,0,S.width,S.height),u.font=`700 ${o}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`,u.textBaseline=`middle`,u.textAlign=`right`;let d=S.width-o*.2,f=S.height/2;if(i){u.filter=`blur(${(.45*t).toFixed(2)}px)`;{let e=document.createElement(`canvas`),n=3*t;e.width=Math.ceil(S.width/n),e.height=Math.ceil(S.height/n);let r=e.getContext(`2d`);r.font=`700 ${o/n}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`,r.textBaseline=`middle`,r.textAlign=`right`,r.lineJoin=`round`,r.shadowColor=`#000`,r.shadowBlur=1.6,r.strokeStyle=`rgba(0,0,0,0.9)`,r.lineWidth=o/n*.5,r.strokeText(s,d/n,f/n),r.fillStyle=`#000`,r.fillText(s,d/n,f/n),u.save(),u.filter=`none`,u.imageSmoothingEnabled=!1,u.drawImage(e,0,0,e.width*n,e.height*n),u.restore()}u.shadowColor=`rgba(90, 255, 140, 0.75)`,u.shadowBlur=o*.45,u.fillStyle=`#7dff9c`,u.fillText(s,d,f),u.shadowBlur=0,u.fillStyle=`rgba(225, 255, 232, 0.9)`,u.fillText(s,d,f),u.filter=`none`,w.needsUpdate=!0;let e=parseFloat(n.dataset.dialOsdInset??``),r=(e>0?e*W:30)*t;T.uOsd.value.set(W*t-r-S.width,G*t-r-S.height,S.width,S.height);return}u.lineJoin=`round`,u.strokeStyle=`rgba(6, 8, 30, 0.9)`,u.lineWidth=o*.16,u.strokeText(s,d,f),u.fillStyle=r?`#8dffa6`:`#efeaff`,r&&(u.shadowColor=`rgba(120,255,150,.7)`,u.shadowBlur=o*.25),u.fillText(s,d,f),u.shadowBlur=0,w.needsUpdate=!0;let p=parseFloat(n.dataset.dialOsdInset??``),m=(p>0?p*W:W<600?18:30)*t;T.uOsd.value.set(W*t-m-S.width,G*t-m-S.height,S.width,S.height)},We=e=>{B.textContent=mn(e),B.classList.remove(`blink`),B.offsetWidth,B.classList.add(`blink`),V.textContent=ln[e],m.style.cursor=e===0?`grab`:`default`},Ge=()=>{W=Math.max(1,n.clientWidth),G=Math.max(1,n.clientHeight),ue=Math.min(window.devicePixelRatio||1,2),f.setPixelRatio(ue),f.setSize(W,G,!1),T.uRes.value.set(Math.round(W*ue),Math.round(G*ue)),T.uDpr.value=ue,de=Math.min(ue,Math.sqrt(un/(W*G))),fe=Math.round(W*de),pe=Math.round(G*de),g.forEach(e=>e.setSize(fe,pe)),Ue(Ie),Dt||Ye()},Ke=e=>({renderer:f,W:fe,H:pe,cssW:W,cssH:G,scale:de,t:X,since:e,mouse:{x:Q.x,y:Q.y,hover:Q.hover},reduce:o}),qe=e=>{_[Ie].input?.({kind:`leave`}),Ie=e,He[e]=X,We(e),Ue(e),Be=X,Fe+=9},Je=()=>{X-Re<.08||(Re=X,Ae=1,Me+=o?0:.2,Fe-=14,Ve&&(_[Ie].arrive?.(Ve.x,Ve.y),Ve=null,navigator.vibrate?.(8)))},Ye=()=>{let e=hn(K),t=Math.floor(e),n=e-t,a=pn(t),s=pn(t+1),c=Math.min(n,1-n)*2,l=Math.min(Math.abs(q)*.06,.25),u=o?0:Math.min(1,i.smoothstep(c,.02,.9)**.85+l*c*2),p=o?i.smoothstep(n,0,1):r?i.smoothstep(n,.3,.7):i.smoothstep(n,.02,.98),m=d&&Z<=0;!m&&(p<.999||u>.01||n>.001)&&_[a].draw(Ke(X-He[a]),g[0]),!m&&(p>.001||u>.01||n>.001)&&_[s].draw(Ke(X-He[s]),g[1]),T.uMix.value=p,T.uDetune.value=u,T.uTime.value=X,T.uRoll.value=r?Ne:o?0:n,T.uFrameRoll.value=+!r,T.uPop.value=Ae,T.uJolt.value=je,T.uPower.value=o&&Y?Z*.6:Z,T.uOsdA.value=ze,T.uWave.value=(a===0?1-p:0)+(s===0?p:0),T.uMouse.value.set(Q.px*ue,(G-Q.py)*ue),T.uHover.value=Q.hover,T.uVel.value=Q.vel,T.uHit.value.z=X-_t,ie&&!m&&Pt(p,u),f.setRenderTarget(null),f.render(E,k),I.setAttribute(`transform`,`translate(${60-(pn(e)+cn)*26} 0)`),R.setAttribute(`transform`,`translate(60 0) rotate(${Pe.toFixed(2)} 0 17)`)},Xe=performance.now(),Ze=e=>{let t=Math.min((e-Xe)/1e3,1/20);Xe=e,Qe(t),Ye()},Qe=e=>{if(X+=e,yt?.tick(e),d){let t=X-ke;if(Oe)t>(o?0:.32)&&Z<1&&(Z=Math.min(1,Z+e/(o?.35:1.05)));else if(Z>0){let e=o?t/.25:t;Z=o?Math.max(0,1-e):e<.13?Math.min(Z,1-.71*(e/.13)**2):e<.43?Math.min(Z,.29*(1-((e-.13)/.3)**.7)+.0012):e<.5?Math.min(Z,.0012):0}}else De&&Z<1&&(Z=Math.min(1,Z+e/(o?.4:1.2)));let t=K;if(Y){let n=X-Y.t0,r=Y.base+Y.dir*(.36+.42*(1-Math.exp(-n/1.8)));K+=(r-K)*(1-Math.exp(-e*16)),q=i.lerp(q,(K-t)/Math.max(e,.001),.3)}else if(_e&&we&&Te!==null&&!ve){let t=K;if(K+=(Te-K)*(1-Math.exp(-e/.06)),q=(K-t)/Math.max(e,.001),X-ye>(Se?0:.05)){let e=Te+q*.06,t=Math.floor(e),n=e-t;J=n>=.6?t+1:n<=.4||be<0?t:t+1,_e=!1,Te=null,he=70,ge=1,Ve={x:W/2,y:G/2}}}else if(_e){if(!ve){if(K+=q*e,q*=Math.exp(-e*4.5),Math.abs(q)<.08){if(q=0,ye??=X,X-ye>(Ce?Se?.18:.35:.62)){_e=!1;let e=Math.floor(K),t=K-e;if(Ce)J=t>=.6?e+1:t<=.4||be<0?e:e+1;else{let e=K-xe;J=Math.abs(e)<.08?xe:be>0?Math.ceil(K-1e-6):be<0?Math.floor(K+1e-6):Math.round(K)}he=Ce?220:140,ge=1,Ve={x:W/2,y:G/2}}}else ye=null}}else if(J!==null){let t=2*Math.sqrt(he)*ge,n=he>400?Math.ceil(e*480):1,r=e/n;for(let e=0;e<n;e++)q+=((J-K)*he-q*t)*r,K+=q*r;Math.abs(J-K)<(Ce?.012:1e-4)&&Math.abs(q)<(Ce?.6:.001)&&(K=J,q=0)}let n=hn(K),r=Math.round(n);pn(r)!==Ie&&qe(pn(r));let a=Math.abs(n-r);a>.18&&(Le=!1),(!Le&&a<.05&&!Y&&!ve||Ve&&J!==null&&Math.abs(J-K)<.05&&!Y&&!ve)&&(Le=!0,Je()),Ae*=Math.exp(-e*7);for(let t=0,n=Math.ceil(e*240),r=e/Math.max(n,1);t<n;t++)Me+=(-je*900-Me*22)*r,je+=Me*r,Fe+=(-Pe*420-Fe*18)*r,Pe+=Fe*r;let s=Math.min(n-Math.floor(n),1-(n-Math.floor(n)))*2;o||(Ne+=s>.08?e*(.3+2.2*s*s)*Math.sign(q||1):(Math.round(Ne)-Ne)*(1-Math.exp(-e*9)));let c=X-Be<1.8||Y?1:0;ze+=(c-ze)*(1-Math.exp(-e*(c?30:4)));let l=1-Math.exp(-e*5),u=Q.px,f=Q.py;Q.x+=(Q.tx-Q.x)*l,Q.y+=(Q.ty-Q.y)*l,Q.px=(Q.x*.5+.5)*W,Q.py=(.5-Q.y*.5)*G,Q.hover+=(Q.in-Q.hover)*(1-Math.exp(-e*(Q.in?2.5:1.2)));let p=Math.hypot(Q.px-u,Q.py-f)/Math.max(e*60,.001);Q.vel+=(p-Q.vel)*(1-Math.exp(-e*(p>Q.vel?3:1.2)))},$e=(e,t)=>{ne(),Y=null,_e=!1,ve=!1;let n=(J??Math.round(K))+e;n=Math.max(Math.round(K)-3,Math.min(Math.round(K)+3,n)),J=n,he=150,ge=1,Ve=t??{x:W/2,y:G/2}},et=e=>{ne(),Y={dir:e,base:J??Math.round(K),t0:X},J=null,_e=!1,ve=!1},tt=()=>{_e||(xe=J??Math.round(K))},nt=()=>{ne(),tt(),Y=null,J=null,_e=!0,ve=!0,q=0,ye=null,Ee.v=0,Ee.t=performance.now()},rt=e=>{let t=performance.now();K+=e,e&&(be=Math.sign(e));let n=e/Math.max((t-Ee.t)/1e3,1/240);Ee.v+=(n-Ee.v)*.45,Ee.t=t},it=()=>{ve&&(ve=!1,ye=null,q=performance.now()-Ee.t<90?Math.max(-7,Math.min(7,Ee.v)):0)},at=e=>{ne(),Y=null,_e=!1,ve=!1,J=Math.max(Math.round(K)-3,Math.min(Math.round(K)+3,e)),he=150,ge=1,Ve={x:W/2,y:G/2}},ot=e=>{ne(),tt(),e&&(be=Math.sign(e)),we?(Te=(_e&&Te!==null?Te:K)+e,Y=null,J=null,_e=!0,ve=!1,ye=X):(Y=null,J=null,_e=!0,ve=!1,q=0,K+=e,ye=X)},st=()=>{if(!Y)return;let e=Y.base+Y.dir;Y=null,J=e,he=300,ge=1,Ve={x:W/2,y:G/2}},ct=(e,t)=>{let n=null;e.addEventListener(`pointerdown`,r=>{if(r.button!==0)return;r.preventDefault(),e.setPointerCapture(r.pointerId),e.classList.add(`down`),Ae=Math.max(Ae,.22);let i={id:r.pointerId,scanning:!1,timer:0};i.timer=window.setTimeout(()=>{i.scanning=!0,e.classList.add(`lit`),et(t)},fn),n=i});let r=(r,i=!1)=>{n&&r.pointerId===n.id&&(clearTimeout(n.timer),e.classList.remove(`down`,`lit`),n.scanning?st():i||$e(t),n=null)};e.addEventListener(`pointerup`,e=>r(e)),e.addEventListener(`pointercancel`,e=>r(e,!0)),e.addEventListener(`click`,n=>{n.detail===0&&($e(t),e.classList.add(`down`),setTimeout(()=>e.classList.remove(`down`),90))}),e.addEventListener(`contextmenu`,e=>e.preventDefault())};ct(M,-1),ct(N,1);let lt=e=>{N.classList.add(`down`),setTimeout(()=>N.classList.remove(`down`),110),Ae=Math.max(Ae,.22),$e(1,e)},ut=null;F.addEventListener(`pointerdown`,e=>{e.button===0&&(e.preventDefault(),F.setPointerCapture(e.pointerId),ut={id:e.pointerId,x:e.clientX},F.classList.add(`held`),nt())}),F.addEventListener(`pointermove`,e=>{ut&&e.pointerId===ut.id&&(rt(-(e.clientX-ut.x)/26),ut.x=e.clientX)});let dt=e=>{ut&&e.pointerId===ut.id&&(ut=null,F.classList.remove(`held`),it())};F.addEventListener(`pointerup`,dt),F.addEventListener(`pointercancel`,dt),n.addEventListener(`keydown`,e=>{if(e.target.tagName===`BUTTON`&&(e.key===`Enter`||e.key===` `))return;let t=e.key;if(t===`ArrowUp`||t===`ArrowRight`||t===`PageUp`)$e(1);else if(t===`ArrowDown`||t===`ArrowLeft`||t===`PageDown`)$e(-1);else if(/^[1-6]$/.test(t)){yt?.key(Number(t));let e=Number(t)-1-pn(J??Math.round(K));e>cn/2&&(e-=cn),e<-3&&(e+=cn),e&&$e(e)}else return;e.preventDefault()}),n.tabIndex=0,n.style.outlineOffset=`3px`;let ft=(e,t)=>{let n=m.getBoundingClientRect(),r=(e-n.left)/n.width,i=1-(t-n.top)/n.height,a=n.width/n.height,o=r*2-1,s=i*2-1,c=(1+.035*((a/Math.max(a,1)*o)**2+(s/Math.max(a,1))**2))/1.012;return{x:(.5+.5*o*c)*W,y:(1-(.5+.5*s*c))*G}},pt=e=>_[Ie].input?.(e),$=null,mt=e=>{e.state=`drag`,clearTimeout(e.timer);let t=ft(e.x0,e.y0);pt({kind:`press`,x:t.x,y:t.y,touch:e.touch}),Ie===0&&(n.classList.add(`dragging`),m.style.cursor=`grabbing`)};m.addEventListener(`pointerdown`,e=>{if(e.button!==0)return;let t=e.pointerType!==`mouse`,n={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,touch:t,state:`pending`,timer:0};$=n,m.setPointerCapture(e.pointerId),n.timer=window.setTimeout(()=>{$===n&&n.state===`pending`&&(a===`remote`?(n.state=`scan`,n.y0=n.y,vt(n.x0,n.y0,.6),et(1)):n.state=`hold`)},fn)}),m.addEventListener(`pointermove`,e=>{let t=m.getBoundingClientRect();Q.tx=(e.clientX-t.left)/t.width*2-1,Q.ty=1-(e.clientY-t.top)/t.height*2,Q.in=+(e.pointerType===`mouse`);let n=ft(e.clientX,e.clientY);if($&&e.pointerId===$.id){if(($.state===`pending`||$.state===`hold`)&&Math.hypot(e.clientX-$.x0,e.clientY-$.y0)>6&&mt($),$.state===`drag`)pt({kind:`drag`,x:n.x,y:n.y,dx:e.clientX-$.x,dy:e.clientY-$.y,touch:$.touch});else if($.state===`scan`&&Math.abs(e.clientY-$.y0)>8&&Math.abs(e.clientY-$.y0)>Math.abs(e.clientX-$.x0)){let e=K;nt(),K=e,$.state=`scrub`}else $.state===`scrub`?rt(-(e.clientY-$.y)/70):$.state===`scan`&&e.pointerType===`mouse`&&pt({kind:`hover`,x:n.x,y:n.y});$.x=e.clientX,$.y=e.clientY}else e.pointerType===`mouse`&&pt({kind:`hover`,x:n.x,y:n.y})});let ht=e=>{if(!$||e.pointerId!==$.id)return;let t=$;if($=null,clearTimeout(t.timer),n.classList.remove(`dragging`),m.style.cursor=Ie===0?`grab`:`default`,t.state===`drag`)pt({kind:`release`,touch:t.touch,dragged:!0});else if(t.state===`scan`)st();else if(t.state===`scrub`)it();else if(t.state===`pending`&&e.type===`pointerup`){let e=ft(t.x0,t.y0);a===`remote`?(vt(t.x0,t.y0,1),setTimeout(()=>lt(e),o?0:110)):lt(e)}};m.addEventListener(`pointerup`,ht),m.addEventListener(`pointercancel`,ht),m.addEventListener(`pointerleave`,e=>{e.pointerType===`mouse`&&!$&&(Q.in=0,pt({kind:`leave`}))});let _t=-10;function vt(e,t,n){if(o)return;let r=m.getBoundingClientRect();T.uHit.value.set((e-r.left)*ue,(r.bottom-t)*ue,0,n),_t=X}let yt=a===`remote`?an(o):null;if(yt){let e=!1,t={x:-1,y:-1},r=e=>e.pointerType===`mouse`||e.pointerType===`pen`,i=r=>{t={x:r.clientX,y:r.clientY},yt.move(r.clientX,r.clientY),e||(e=!0,n.classList.add(`dial-remote-on`),yt.show())},a=()=>{e&&(e=!1,n.classList.remove(`dial-remote-on`),yt.hide())};n.addEventListener(`pointerenter`,e=>{r(e)&&i(e)}),n.addEventListener(`pointermove`,e=>{r(e)&&i(e)}),n.addEventListener(`pointerleave`,e=>{r(e)&&a()}),n.addEventListener(`pointerdown`,e=>{r(e)&&yt.press()}),window.addEventListener(`pointerup`,e=>{r(e)&&yt.release()}),window.addEventListener(`blur`,a),document.addEventListener(`visibilitychange`,()=>{document.hidden&&a()}),document.documentElement.addEventListener(`pointerleave`,a),window.addEventListener(`scroll`,()=>{if(!e)return;let r=n.getBoundingClientRect();(t.x<r.left||t.x>r.right||t.y<r.top||t.y>r.bottom)&&a()},{passive:!0})}let bt=0,xt=0,St=0,Ct=!1,wt=[],Tt=()=>{Se=!0,ye=X-1,Ct=!0,wt.length=0};a===`scroll`&&window.addEventListener(`wheel`,e=>{(!n.contains(e.target)||me<.6)&&(bt=performance.now()+260)},{passive:!0,capture:!0});let Et=()=>{_e&&!ve&&(Se=!0,ye=X-1)};a===`scroll`&&n.addEventListener(`pointerleave`,Et),a===`scroll`&&n.addEventListener(`pointermove`,e=>{e.pointerType===`mouse`&&Math.hypot(e.movementX,e.movementY)>=2&&Et()}),a===`scroll`&&n.addEventListener(`wheel`,e=>{let t=performance.now();if(me<.6||t<bt){bt=t+260;return}e.preventDefault();let n=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(e.deltaMode===1?n*=16:e.deltaMode===2&&(n*=G),e.deltaMode!==0||e.deltaX===0&&Number.isInteger(e.deltaY)&&Math.abs(e.deltaY)>=100){n&&at((J??Math.round(K))+Math.sign(n));return}let r=t-xt;if(xt=t,r>200&&(Ct=!1,St=0,wt.length=0,Se=!1),!n){!Ct&&_e&&!ve&&Tt();return}if(Ct)return;let i=Math.abs(n)/Math.max(r,8)*1e3;if(St=r>200?Math.abs(n)*60:St+(i-St)*.5,St>2400||Math.abs(n)>70){at(Math.sign(n)>0?Math.floor(K+.02)+1:Math.ceil(K-.02)-1),Ct=!0;return}wt.push({a:Math.abs(n),g:r}),wt.length>5&&wt.shift();let a=wt.length>=5&&wt[0].a>=8&&wt[0].a/wt[wt.length-1].a>=1.6&&wt.every((e,t)=>{if(!t)return!0;let n=e.a/wt[t-1].a;return e.g<40&&n>=.8&&n<.99});ot(Math.max(-.3,Math.min(.3,n/240))),a&&Tt()},{passive:!1});let Dt=!1,Ot=!1,kt=()=>{let e=Ot&&!document.hidden;e!==Dt&&(Dt=e,Xe=performance.now(),f.setAnimationLoop(e?Ze:null))};new IntersectionObserver(([e])=>{Ot=e.isIntersecting,me=e.intersectionRatio,e.intersectionRatio>.35&&!De&&!d&&(De=!0,Be=X+(o?0:.9),setTimeout(()=>{A.classList.add(`on`),te||U.classList.add(`on`)},o?0:900)),kt()},{threshold:[0,.2,.35,.6,1]}).observe(n),document.addEventListener(`visibilitychange`,kt),new ResizeObserver(Ge).observe(n),We(0),Ge(),Ye();let At=e=>`requestIdleCallback`in window?window.requestIdleCallback(e,{timeout:1500}):setTimeout(e,120),jt=1,Mt=new h(4,4),Nt=()=>{if(jt>=cn)return;let e=_[jt++];e.prepare(Ke(0)),At(()=>{if(J===null&&!_e&&!Y){let t=f.getRenderTarget();e.draw(Ke(0),Mt),f.setRenderTarget(t)}At(Nt)})};At(Nt),requestAnimationFrame(()=>n.classList.add(`loaded`));function Pt(t,n){if(!(ae||oe++%4)){if(!se||!ce){se=new h(4,3,{depthBuffer:!1});let t={tA:{value:g[0].texture},tB:{value:g[1].texture},uMix:{value:0},uDetune:{value:0},uCells:{value:new v(4,3)}},n=new s,r=new e(D,new c({vertexShader:gt,fragmentShader:_n,uniforms:t,depthTest:!1,depthWrite:!1}));r.frustumCulled=!1,n.add(r),ce={scene:n,u:t}}ce.u.uMix.value=t,ce.u.uDetune.value=o?0:n,f.setRenderTarget(se),f.render(ce.scene,k),ae=!0,f.readRenderTargetPixelsAsync(se,0,0,4,3,le).then(()=>{for(let e=0;e<3;e++)for(let t=0;t<4;t++)for(let n=0;n<3;n++)re[((2-e)*4+t)*3+n]=le[(e*4+t)*4+n]/255}).catch(()=>{}).finally(()=>{ae=!1})}}return{power(e){d&&+e!==Oe&&(Oe=+!!e,ke=X,e?(Be=X+(o?.35:1.25),Ae=0):(ze=0,Be=-10,Y=null))},step(e){Ae=Math.max(Ae,.22),$e(e)},scan:e=>et(e),endScan:st,state:()=>{let e=hn(K),t=Math.min(e-Math.floor(e),1-(e-Math.floor(e)))*2;return{power:Z,on:d?!!Oe:De,channel:Ie,pos:e,detune:o?0:t}},glow(){return ie=!0,re}}}export{vn as n,sn as t};