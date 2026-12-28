import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), {min,max,sin,cos,exp,PI,floor,abs}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)), ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}, mix=(a,b,k)=>a+(b-a)*k;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
// ---------------------------------------------------------------- data written by R
const D=window.RTC, un=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const X=new Int16Array(un(D.pose).buffer), PX=new Int16Array(un(D.percept_pose).buffer), lock=un(D.lock), phi=un(D.phi), osc=un(D.osc), fld=un(D.fld), act=un(D.act);
const nf=D.td.length,A=D.coord.length,PC=D.percepts,NP=PC.length,MX=D.mx,T=D.td[nf-1],TR=[D.tr1,D.tr2],NT=D.tr1.length;
const at=(a,f)=>{const i=min(nf-2,floor(f));return mix(a[i],a[i+1],f-i)};
const poseAt=(f,o)=>{const i=clamp(floor(f),0,nf-2),k=clamp(f-i);for(let j=0;j<33;j++)o[j]=mix(X[i*33+j],X[(i+1)*33+j],k)/1000;return o};
const frameOf=t=>clamp(t/T*(nf-1),0,nf-1.001);
const ang=(a,b,k)=>{let d=(b-a);d-=256*Math.round(d/256);return (a+d*k)/256*2*PI};
// the cone: S in the present, the base in the past. Height follows attention to the present
const HC=16.5,RC=14.5,G0=2.39996,rho=m=>RC*Math.sqrt((m+.6)/NT),level=t=>clamp(1-at(D.att,frameOf(t)))*HC*.86;
const PP=PC.map((p,i)=>Array.from(PX.subarray(i*33,i*33+33),v=>v/1000)),tmid=PC.map(p=>(p.on+p.off)/2);PP.forEach((p,i)=>p[1]+=level(tmid[i]));
// runs: percepts that take each other up without a longer pause
const RN=[];PC.forEach((p,i)=>{const l=RN[RN.length-1];if(l&&PC[i-1].who==p.who&&p.on-PC[i-1].off<.125&&abs(p.on-PC[i-1].off)<.125)l.b=i;else RN.push({a:i,b:i})});
const poseTau=(u,o,r)=>{const i=clamp(floor(u),r.a,max(r.a,r.b-1)),k=clamp(u-i),c_=j=>PP[clamp(j,r.a,r.b)],a=c_(i-1),b=c_(i),c=c_(i+1),d=c_(i+2);
 for(let j=0;j<33;j++)o[j]=.5*(2*b[j]+(c[j]-a[j])*k+(2*a[j]-5*b[j]+4*c[j]-d[j])*k*k+(3*b[j]-a[j]-3*c[j]+d[j])*k*k*k);return o};
const runAt=t=>{let r=RN[0];for(const x of RN)if(t>=PC[x.a].on-.045)r=x;return r};
const tauOf=(t,r)=>{if(t<=tmid[r.a])return r.a;for(let i=r.a+1;i<=r.b;i++)if(t<tmid[i])return i-1+(t-tmid[i-1])/(tmid[i]-tmid[i-1]);return r.b};
const camPath=t=>{t=clamp(t,tmid[0],tmid[NP-1]);let s0=1e-9,s1=0,s2=1e-9;const y=[0,0,0],z=[0,0,0];const r=runAt(t); // local linear smoother within a run, soft between runs
 for(let i=0;i<NP;i++){const d=tmid[i]-t;if(abs(d)>.7)continue;const g=exp(-((d/.12)**2))+1e-7*exp(-((d/.4)**2));s0+=g;s1+=g*d;s2+=g*d*d;for(let j=0;j<3;j++){y[j]+=g*PP[i][j];z[j]+=g*d*PP[i][j]}}
 const D0=s0*s2-s1*s1,edge=ss(.0,.10,min(t-tmid[r.a],tmid[r.b]-t)),m=[0,1,2].map(j=>y[j]/s0);return V(...m.map((v,j)=>mix(v,D0>1e-9?(s2*y[j]-s1*z[j])/D0:v,edge)))};
// ---------------------------------------------------------------- stage
const REC=location.hash.includes('rec');
const R=new THREE.WebGLRenderer({antialias:!REC,preserveDrawingBuffer:REC,powerPreference:'high-performance'});
document.getElementById('stage').appendChild(R.domElement);
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.05,600);
const ctl=new OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.enabled=false;
const XF=-46,XC=0,XM=80,mind=new THREE.Group();mind.position.x=XM;S.add(mind);
const G=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return .5*n3(p)+.25*n3(p*2.1)+.125*n3(p*4.3)+.0625*n3(p*8.7);}`;
// sky: dark void around field and connectome, dawn inside the mindspace
const sky=new THREE.Mesh(new THREE.SphereGeometry(300,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{m:{value:0},t:{value:0},ni:{value:0}},
 vertexShader:`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:G+`varying vec3 d;uniform float m,t,ni;void main(){vec3 n=normalize(d);float y=n.y;
 vec3 v=mix(vec3(.006,.010,.022),vec3(.012,.022,.045),exp(-y*y*9.));
 vec3 w=mix(vec3(.80,.50,.30),vec3(.30,.36,.46),smoothstep(-.02,.30,y));w=mix(w,vec3(.045,.085,.17),smoothstep(.2,.9,y));w=mix(w,vec3(.10,.12,.17),smoothstep(0.,-.35,y));
 vec3 sd=normalize(vec3(.55,.10,-.83));float s=max(dot(n,sd),0.);w+=vec3(1.,.62,.32)*(pow(s,10.)*.38+pow(s,220.)*1.1);
 float c=fb(vec3(n.x*3.,n.y*9.,n.z*3.)+vec3(t*.02,0,0));c=smoothstep(.44,.72,c)*smoothstep(-.12,.12,y);w=mix(w,w*.62+vec3(.22,.17,.15),c*.55);
 vec3 nc=mix(vec3(.095,.07,.095),vec3(.026,.038,.080),smoothstep(-.03,.26,y));nc=mix(nc,vec3(.010,.017,.042),smoothstep(.12,.75,y));nc=mix(nc,vec3(.014,.02,.04),smoothstep(-.02,-.40,y));nc+=vec3(.34,.17,.08)*pow(s,9.)*.38;nc+=vec3(.05,.045,.05)*c*.16;
 vec3 st=floor(n*150.);float sr=h3(st);nc+=vec3(.7,.8,1.)*step(.9965,sr)*smoothstep(.05,.4,y)*smoothstep(.62,.1,length(fract(n*150.)-.5))*.55;
 w=mix(w*.72,nc,ni);gl_FragColor=vec4(mix(v,w,m),1.);}`}));S.add(sky);
const sun=new THREE.DirectionalLight(0xffd2a0,3.4);sun.position.set(55,14,-83);S.add(sun);S.add(sun.target);
const fill=new THREE.DirectionalLight(0x86a8e0,1.5);fill.position.set(-40,60,50);S.add(fill);
S.add(new THREE.HemisphereLight(0x9db6e6,0x55433a,1.0));
{const e=new THREE.Scene();const m=sky.material.clone();m.uniforms.m.value=1;e.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,24),m));const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(e,.02).texture;S.environmentIntensity=.8}
// ---------------------------------------------------------------- 1. vibrational field: the pose enfolded in 33 superposed waves
const NW=33,wv=[];for(let i=0;i<NW;i++){const a=rnd()*2*PI,k=.35+1.5*rnd();wv.push(new THREE.Vector4(cos(a)*k,sin(a)*k,.5+1.6*k,0))}
let fMesh;const fu={w:{value:wv},ph:{value:new Float32Array(NW)},amp:{value:0},t:{value:0},px:{value:1},vis:{value:1}};
{const nx=300,nz=190,g=new THREE.BufferGeometry(),p=new Float32Array(nx*nz*3);let o=0;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){p[o++]=(i/nx-.5)*64;p[o++]=0;p[o++]=(j/nz-.5)*46}
g.setAttribute('position',new THREE.BufferAttribute(p,3));
const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:fu,vertexShader:G+`uniform vec4 w[33];uniform float ph[33],amp,t,px;varying float b,e;
 void main(){vec3 p=position;float h=0.;for(int i=0;i<33;i++)h+=cos(w[i].x*p.x+w[i].y*p.z-w[i].z*t+ph[i]*2.5);
 float bg=(n3(vec3(p.xz*.35,t*.5))-.5)*2.4+(n3(vec3(p.xz*.9,t*.8+9.))-.5)*.9;h=h*.17*(.45+.75*amp)+bg;p.y=h;
 float f=smoothstep(32.,17.,abs(position.x))*smoothstep(23.,11.,abs(position.z));e=f;b=smoothstep(-1.6,2.4,h);
 vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*(1.+1.7*b)*22./max(4.,-q.z);}`,
 fragmentShader:`varying float b,e;uniform float amp,vis;void main(){vec2 c=gl_PointCoord-.5;float a=smoothstep(.5,.05,length(c));
 vec3 col=mix(vec3(.05,.16,.38),vec3(.36,.72,.95),b);col=mix(col,vec3(1.,.72,.36),pow(b,4.)*amp*.8);gl_FragColor=vec4(col,a*e*vis*(.16+.75*b));}`}));m.position.set(XF,-3.5,0);m.frustumCulled=false;S.add(m);fMesh=m}
// ---------------------------------------------------------------- 2. the bimodal connectome: one process, two poles
const con=new THREE.Group();S.add(con);
const hue=(p,l,s=.75)=>new THREE.Color().setHSL(((p/(2*PI))%1+1)%1,s,l);
const nodeE=[],nodeP=[],order=[...Array(A).keys()].sort((a,b)=>((a*37)%A)-((b*37)%A));
order.forEach((g,i)=>{const y=1-2*(i+.5)/A,r=Math.sqrt(1-y*y),a=i*2.39996;const c=Math.abs(cos(a))*r;
 const brain=s=>V(s*(1.3+3.6*c),2.9*y+(.35*c),3.7*sin(a)*r*(1-.12*y));nodeE[g]=brain(-1);nodeP[g]=brain(1)});
{// shell: a cloud of points in the shape of a brain
 const n=5200,p=new Float32Array(n*3);for(let i=0;i<n;i++){const y=2*rnd()-1,a=rnd()*2*PI,r=Math.sqrt(1-y*y),f=1+.06*sin(9*a+5*y)*sin(11*y+3*a);p[3*i]=5.4*cos(a)*r*f;p[3*i+1]=(y>0?3.3:2.75)*y*f+.15;p[3*i+2]=4.2*sin(a)*r*f}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));con.add(new THREE.Points(g,new THREE.PointsMaterial({color:0x6f9cd8,size:.035,transparent:true,opacity:.34,depthWrite:false,blending:THREE.AdditiveBlending})))}
const OS=3,oscG=new THREE.BufferGeometry(),oscP=new Float32Array(A*OS*2*3),oscC=new Float32Array(A*OS*2*3);
oscG.setAttribute('position',new THREE.BufferAttribute(oscP,3));oscG.setAttribute('color',new THREE.BufferAttribute(oscC,3));
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.35,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const oscM=new THREE.Points(oscG,new THREE.PointsMaterial({size:.13,map:dot,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));oscM.frustumCulled=false;con.add(oscM);
const core=new THREE.InstancedMesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshBasicMaterial({}),A);core.frustumCulled=false;con.add(core);
// tracts between the poles, and relations kept at the perceptual pole
const TS=24,trG=new THREE.BufferGeometry(),trP=[],trU=[],trA=[];for(let g=0;g<A;g++){const a=nodeE[g],b=nodeP[g],m=V(0,(a.y+b.y)*.32,(a.z+b.z)*.30);const c=new THREE.QuadraticBezierCurve3(a,m,b).getPoints(TS);for(let i=0;i<TS;i++){for(const k of[i,i+1]){trP.push(c[k].x,c[k].y,c[k].z);trU.push(k/TS);trA.push(g)}}}
trG.setAttribute('position',new THREE.Float32BufferAttribute(trP,3));trG.setAttribute('u',new THREE.Float32BufferAttribute(trU,1));trG.setAttribute('g',new THREE.Float32BufferAttribute(trA,1));
const tu={t:{value:0},ex:{value:0},q:{value:0}};
con.add(new THREE.LineSegments(trG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:tu,vertexShader:`attribute float u,g;varying float U,g1;void main(){U=u;g1=g;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying float U,g1;uniform float t,ex,q;void main(){float p=fract(U-t*.55+fract(g1*.618));float s=exp(-18.*(1.-p))*ex;vec3 c=mix(vec3(.18,.42,.85),vec3(1.,.66,.28),U);gl_FragColor=vec4(c*(.10+.22*q*U+1.2*s),1.);}`})));
const pairs=[];for(let a=0;a<A;a++)for(let b=a+1;b<A;b++)if((a*31+b*17)%7==0)pairs.push([a,b]);
const reG=new THREE.BufferGeometry(),reP=new Float32Array(pairs.length*6),reC=new Float32Array(pairs.length*6);pairs.forEach(([a,b],i)=>{nodeP[a].toArray(reP,6*i);nodeP[b].toArray(reP,6*i+3)});
reG.setAttribute('position',new THREE.BufferAttribute(reP,3));reG.setAttribute('color',new THREE.BufferAttribute(reC,3));con.add(new THREE.LineSegments(reG,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})));
// streams: access resonance into M_E, and the turn from M_P to the mindspace
function stream(n,from,to,c1,c2,size){const g=new THREE.BufferGeometry(),a=new Float32Array(n*3),b=new Float32Array(n*3),r=new Float32Array(n*3);for(let i=0;i<n;i++){from(i).toArray(a,3*i);to(i).toArray(b,3*i);r.set([rnd(),rnd(),rnd()],3*i)}
 g.setAttribute('position',new THREE.BufferAttribute(a,3));g.setAttribute('b',new THREE.BufferAttribute(b,3));g.setAttribute('r',new THREE.BufferAttribute(r,3));
 const u={t:{value:0},k:{value:0},c1:{value:new THREE.Color(c1)},c2:{value:new THREE.Color(c2)},px:{value:size}};
 const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:u,vertexShader:`attribute vec3 b,r;uniform float t,k,px;varying float U,al;void main(){U=fract(r.x+t*(.10+.09*r.y));vec3 p=mix(position,b,U*U*(3.-2.*U));float w=sin(3.14159*U);p.y+=w*(1.6*(r.y-.5)*3.+.5*sin(U*16.+r.z*6.28));p.z+=w*(1.6*(r.z-.5)*3.+.5*cos(U*14.+r.y*6.28));al=w*step(r.z,.12+k);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*(.6+r.y)*(1.+k)*26./max(2.,-q.z);}`,
 fragmentShader:`varying float U,al;uniform vec3 c1,c2;uniform float k;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(mix(c1,c2,U)*(1.+.5*k),a*al*(.22+.32*k));}`}));m.frustumCulled=false;S.add(m);u.m=m;return u}
const sIn=stream(5200,()=>V(XF+18*rnd(),-3.2,(rnd()-.5)*22),i=>nodeE[i%A].clone(),0x2f7fd6,0xffb45e,2.6);
const sOut=stream(3600,i=>nodeP[i%A].clone(),()=>V(XM-16+6*rnd(),(rnd()-.5)*9,(rnd()-.5)*14),0xffb45e,0xffe2b8,2.2);
// ---------------------------------------------------------------- 3. mindspace: a constructed three-dimensional continuum
let LAT;
{const L=[],s=4,n=7;for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){for(let k=-n;k<n;k++){L.push(i*s,j*s,k*s,i*s,j*s,(k+1)*s,k*s,j*s,i*s,(k+1)*s,j*s,i*s,i*s,k*s,j*s,i*s,(k+1)*s,j*s)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(L,3));const m=new THREE.LineSegments(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{lv:{value:1}},vertexShader:`varying float d;varying vec3 w;void main(){vec4 q=modelViewMatrix*vec4(position,1.);d=-q.z;w=position;gl_Position=projectionMatrix*q;}`,fragmentShader:`varying float d;varying vec3 w;uniform float lv;void main(){float e=smoothstep(28.,12.,length(w));gl_FragColor=vec4(.95,.86,.74,.13*lv*e*smoothstep(2.5,8.,d)*smoothstep(42.,12.,d));}`}));mind.add(m);LAT=m}
const motes=(()=>{const n=1500,p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=(rnd()-.5)*(i%3==1?18:34);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=new THREE.Points(g,new THREE.PointsMaterial({color:0xffe6c4,size:.045,map:dot,transparent:true,opacity:.5,depthWrite:false}));mind.add(m);return m})();
// ---- the raven: every feather is hung on the skeleton that the phase relations specify
const barb=(()=>{const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,256,64);for(let i=-20;i<140;i++){x.strokeStyle=i%2?'#9a9a9a':'#666';x.lineWidth=1.3;x.beginPath();x.moveTo(i*2.4,32);x.lineTo(i*2.4+26,0);x.moveTo(i*2.4,32);x.lineTo(i*2.4+26,64);x.stroke()}x.fillStyle='#fff';x.fillRect(0,30,256,4);const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t})();
const du={d:{value:0},t:{value:0},g:{value:0}};
const mat=(o,bump)=>{const m=new THREE.MeshPhysicalMaterial({color:0x0c0e15,roughness:.42,metalness:.12,sheen:1,sheenColor:new THREE.Color(0x2c3f86),sheenRoughness:.35,clearcoat:.35,clearcoatRoughness:.38,side:THREE.DoubleSide,...(bump?{bumpMap:barb,bumpScale:1.6}:{}),...o});
 m.onBeforeCompile=s=>{s.uniforms.uD=du.d;s.uniforms.uT=du.t;s.uniforms.uG=du.g;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>',`#include <project_vertex>
 vec4 wq=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 wq=instanceMatrix*wq;
 #endif
 vW=wq.xyz;`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uD,uT,uG;'+G).replace('#include <clipping_planes_fragment>','float nz=fb(vW*15.)/.94;if(nz<uD)discard;').replace('#include <opaque_fragment>','float ed=smoothstep(.10,.0,nz-uD)*step(.001,uD);outgoingLight+=vec3(1.7,.85,.3)*ed;{float rm=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.5);outgoingLight+=uG*(vec3(1.25,.58,.20)*rm*.26+vec3(.006,.007,.013));}\n#include <opaque_fragment>')};return m};
function featherGeo(){const n=12,p=[],u=[],ix=[];for(let i=0;i<=n;i++){const s=i/n,w=.5*Math.pow(clamp(s/.10+.18),.6)*Math.sqrt(clamp(1-Math.pow(s,5)));for(const k of[-1,-.5,0,.5,1]){p.push(s,.035*sin(PI*s)-.05*s*s-.018*k*k,k*w);u.push(s,(k*w+.5))}}
 for(let i=0;i<n;i++)for(let k=0;k<4;k++){const a=i*5+k;ix.push(a,a+1,a+5,a+1,a+6,a+5)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();return g}
const raven=new THREE.Group();mind.add(raven);
const prof=[[.672,-.038,.003,.003],[.655,-.018,.013,.010],[.615,.004,.026,.017],[.565,.016,.035,.024],[.515,.024,.043,.032],[.49,.030,.057,.050],[.45,.042,.074,.064],[.40,.047,.082,.070],[.34,.040,.083,.072],[.27,.022,.086,.077],[.19,.004,.100,.092],[.09,-.012,.119,.110],[-.02,-.018,.124,.116],[-.13,-.012,.111,.103],[-.24,.0,.085,.080],[-.34,.008,.056,.058],[-.44,.010,.030,.045],[-.50,.010,.004,.02]];
const RS=22,bodyG=new THREE.BufferGeometry();{const p=[],c=[],ix=[];prof.forEach(([x,y,h,w],i)=>{for(let j=0;j<=RS;j++){const a=j/RS*2*PI;p.push(x,y+h*sin(a)*(sin(a)<0&&x>.2&&x<.36?1.13:1),w*cos(a));const k=x>.50?[.020,.022,.027]:[.0045,.005,.008];c.push(...k)}});for(let i=0;i<prof.length-1;i++)for(let j=0;j<RS;j++){const a=i*(RS+1)+j,b=a+RS+1;ix.push(a,a+1,b,a+1,b+1,b)}
 bodyG.setAttribute('position',new THREE.Float32BufferAttribute(p,3));bodyG.setAttribute('color',new THREE.Float32BufferAttribute(c,3));bodyG.setIndex(ix);bodyG.computeVertexNormals()}
const body=new THREE.Mesh(bodyG,mat({color:0xffffff,vertexColors:true}));raven.add(body);
const eyes=[1,-1].map(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.0125,14,10),new THREE.MeshPhysicalMaterial({color:0x050302,roughness:.04,clearcoat:1}));e.position.set(.462,.060,s*.0585);body.add(e);return e});
// feather table: [kind, side, index fraction ...]
const F=[];const add=(k,s,i,n,o)=>F.push({k,s,i,u:n>1?i/(n-1):0,...o});
const Lp=[.50,.585,.62,.615,.57,.51,.46,.42,.385,.36];
for(const s of[-1,1]){for(let i=0;i<10;i++)add('prim',s,i,10,{L:Lp[i],w:.074+.002*i,y:-.004*i});for(let i=0;i<12;i++)add('sec',s,i,12,{L:.34-.02*Math.abs(i/11-.4),w:.085,y:-.045-.002*i});for(let i=0;i<8;i++)add('ter',s,i,8,{L:.33-.05*(i/7),w:.10,y:-.004-.002*i});
 for(const[y,L,w,n]of[[.010,.20,.075,13],[.018,.135,.062,15],[.025,.085,.052,17]]){for(let i=0;i<n;i++)add('cov',s,i,n,{L,w,y:y-.0006*i,top:1})}
 for(let i=0;i<13;i++)add('cov',s,i,13,{L:.17,w:.08,y:-.052-.0006*i,top:0});for(let i=0;i<9;i++)add('pcov',s,i,9,{L:.21-.008*i,w:.05,y:.010-.001*i});for(let i=0;i<9;i++)add('scap',s,i,9,{L:.20,w:.075,y:.03})}
for(let i=0;i<12;i++)add('tail',0,i,12,{w:.075});
for(let i=0;i<560;i++){const x=.42-.86*Math.pow(rnd(),.9),a=rnd()*2*PI;add('bod',0,i,560,{x,a,L:.075+.05*rnd(),w:.045})}
const feath=new THREE.InstancedMesh(featherGeo(),mat({},true),F.length);feath.frustumCulled=false;raven.add(feath);
const armG=new THREE.CylinderGeometry(1,1,1,12,1),arms=new THREE.InstancedMesh(armG,mat({}),8);arms.frustumCulled=false;raven.add(arms);
const Mx=F.map(()=>new THREE.Matrix4()),fr={f:V(),u:V(),r:V(),p:V()};
const profAt=x=>{for(let i=1;i<prof.length;i++)if(x>=prof[i][0]){const a=prof[i-1],b=prof[i],k=(a[0]-x)/(a[0]-b[0]);return[mix(a[1],b[1],k),mix(a[2],b[2],k),mix(a[3],b[3],k)]}return[0,.03,.03]};
// interpolation shortens bones; restore their lengths
const fix=o=>{const c=Array.from(o),d=V();for(const[a,b,L]of[[3,4,.34],[4,5,.40],[5,6,.62],[7,8,.34],[8,9,.40],[9,10,.62]]){d.set(c[3*b]-c[3*a],c[3*b+1]-c[3*a+1],c[3*b+2]-c[3*a+2]).setLength(L);o[3*b]=o[3*a]+d.x;o[3*b+1]=o[3*a+1]+d.y;o[3*b+2]=o[3*a+2]+d.z}};
const M=new THREE.Matrix4(),q3=new THREE.Quaternion();
function setRaven(o){fix(o);const p=i=>V(o[3*i],o[3*i+1],o[3*i+2]);const beak=p(1),tail=p(2);
 fr.p.copy(p(0));fr.f.copy(beak).sub(tail).normalize();fr.r.copy(p(7)).sub(p(3));fr.r.addScaledVector(fr.f,-fr.r.dot(fr.f)).normalize();fr.u.crossVectors(fr.r,fr.f);
 body.matrixAutoUpdate=false;body.matrix.makeBasis(fr.f,fr.u,fr.r).setPosition(fr.p);body.matrixWorldNeedsUpdate=true;
 const loc=(x,y,z)=>V().copy(fr.p).addScaledVector(fr.f,x).addScaledVector(fr.u,y).addScaledVector(fr.r,z),dirL=(x,y,z)=>V().addScaledVector(fr.f,x).addScaledVector(fr.u,y).addScaledVector(fr.r,z).normalize();
 const J={};for(const[s,b]of[[-1,3],[1,7]]){const k=[0,1,2,3].map(i=>p(b+i).add(fr.p));const h=k[3].clone().sub(k[2]).normalize(),nrm=(d,l)=>{const a=fr.f.clone().negate();a.addScaledVector(d,-a.dot(d)).normalize();const n=V().crossVectors(d,a).multiplyScalar(-s);if(n.dot(fr.u)<0&&l)n.negate();return[a,n]};
  const d1=k[1].clone().sub(k[0]).normalize(),d2=k[2].clone().sub(k[1]).normalize();J[s]={k,h,d1,d2,B1:nrm(d1),B2:nrm(d2),B3:nrm(h)};}
 const put=(m,b,d,n,L,w)=>{const z=V().crossVectors(d,n).normalize();const y=V().crossVectors(z,d);m.makeBasis(d.clone().multiplyScalar(L),y.multiplyScalar(L),z.multiplyScalar(w)).setPosition(b)};
 F.forEach((e,i)=>{const m=Mx[i];if(e.s&&e.k!='scap'){const j=J[e.s];let b,d,n,L=e.L;
   if(e.k=='prim'||e.k=='pcov'){const[a,nn]=j.B3;n=nn;b=j.k[2].clone().addScaledVector(j.h,.155*(1-e.u)-.005);const t=(e.k=='prim'?.03:.12)+1.42*Math.pow(e.u,1.15);d=j.h.clone().multiplyScalar(cos(t)).addScaledVector(a,sin(t));if(e.k=='prim')d.addScaledVector(n,.10*(1-e.u))}
   else if(e.k=='sec'){const u=e.u;b=j.k[2].clone().lerp(j.k[1],u);const[a2,n2]=j.B2,[a3,n3]=j.B3;n=n2.clone().lerp(n3,.35*(1-u)).normalize();d=a2.clone().addScaledVector(j.d2,.16*(1-u))}
   else if(e.k=='ter'){b=j.k[1].clone().lerp(j.k[0],e.u);n=j.B1[1].clone().lerp(j.B2[1],.5*(1-e.u)).normalize();d=j.B1[0].clone().addScaledVector(j.d1,-.05)}
   else{const u=e.u*2.15;let s0,s1,B;if(u<1){s0=j.k[0];s1=j.k[1];B=j.B1}else if(u<2){s0=j.k[1];s1=j.k[2];B=j.B2}else{s0=j.k[2];s1=j.k[2].clone().addScaledVector(j.h,1);B=j.B3}const v=u<1?u:u<2?u-1:u-2;b=s0.clone().lerp(s1,v);n=B[1].clone();d=B[0].clone().addScaledVector(u<1?j.d1:j.d2,.12)}
   d.normalize();b=b.clone().addScaledVector(n,e.y+(e.top?.012:0)).addScaledVector(d,-.02);put(m,b,d,n,L,e.w)}
  else if(e.k=='scap'){put(m,loc(.12-.028*e.i,.095-.004*e.i+.002*(e.i%3),e.s*(.045+.012*(e.i%4))),dirL(-1,-.08,e.s*.22),dirL(.05,1,e.s*.35),e.L,e.w)}
  else if(e.k=='tail'){const v=e.u*2-1;put(m,loc(-.33,.006-.010*Math.abs(v)*1+.0015*e.i,.035*v),dirL(-1,-.02,.40*v),dirL(0,1,.10*v),.45-.13*Math.abs(v)**1.3,e.w)}
  else{const[y,h,w]=profAt(e.x),c=cos(e.a),s=sin(e.a);put(m,loc(e.x,y+h*s*1.0,w*c),dirL(-1,.10*s,.10*c),dirL(.0,s/h,c/w),e.L,e.w)}
  feath.setMatrixAt(i,m)});feath.instanceMatrix.needsUpdate=true;
 let ai=0;for(const s of[-1,1]){const j=J[s],t=j.k[2].clone().addScaledVector(j.h,.17);for(const[a,b,r]of[[j.k[0],j.k[1],.034],[j.k[1],j.k[2],.025],[j.k[2],t,.016],[loc(.1,.03,s*.03),j.k[0],.05]]){const d=b.clone().sub(a),l=d.length();q3.setFromUnitVectors(V(0,1,0),d.normalize());M.compose(a.clone().lerp(b,.5),q3,V(r,l*1.06,r));arms.setMatrixAt(ai++,M)}}arms.instanceMatrix.needsUpdate=true}
// condensation: resonance that gathers into the form and scatters at release
const NC=11000,cs=[],cP=new Float32Array(NC*3),cA=new Float32Array(NC*4);{const big=F.map((e,i)=>i).filter(i=>F[i].k!='bod'&&F[i].k!='cov');for(let i=0;i<NC;i++){const b=rnd()<.24;cs.push(b?{b:1,x:.66-1.1*rnd(),a:rnd()*2*PI}:{i:big[floor(rnd()*big.length)],x:.08+.88*rnd(),z:(rnd()-.5)*.8});const y=2*rnd()-1,a=rnd()*2*PI,r=Math.sqrt(1-y*y);cA.set([cos(a)*r,y,sin(a)*r,rnd()],4*i)}}
const cG=new THREE.BufferGeometry();cG.setAttribute('position',new THREE.BufferAttribute(cP,3));cG.setAttribute('r',new THREE.BufferAttribute(cA,4));
const cu={s:{value:0},o:{value:0},t:{value:0},px:{value:1}};
const cloud=new THREE.Points(cG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:cu,vertexShader:G+`attribute vec4 r;uniform float s,t,px;varying float a,w;void main(){w=r.w;vec3 p=position;float k=s*(.25+r.w*r.w*1.5);p+=r.xyz*k*1.15;p+=s*.55*vec3(sin(p.y*2.4+t*.9+r.w*6.),cos(p.z*2.1+t*.8),sin(p.x*2.3-t*.7));a=.55+.45*r.w;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*(.7+r.w)*7./max(.8,-q.z);}`,
 fragmentShader:`varying float a,w;uniform float o;void main(){float k=smoothstep(.5,.15,length(gl_PointCoord-.5));vec3 c=w>.72?vec3(1.5,.80,.34):vec3(.012,.014,.028);gl_FragColor=vec4(c,k*a*o);}`}));cloud.frustumCulled=false;raven.add(cloud);
function setCloud(){const v=V();for(let i=0;i<NC;i++){const c=cs[i];if(c.b){const[y,h,w]=profAt(c.x);v.set(c.x,y+h*sin(c.a),w*cos(c.a)).applyMatrix4(body.matrix)}else v.set(c.x,0,c.z).applyMatrix4(Mx[c.i]);cP[3*i]=v.x;cP[3*i+1]=v.y;cP[3*i+2]=v.z}cG.attributes.position.needsUpdate=true}
// ---------------------------------------------------------------- 4. the cone: every ray is what one percept has left
const coneG=new THREE.Group();mind.add(coneG);
const TW=max(MX,NT),tex=new Float32Array(TW*4),tTex=new THREE.DataTexture(tex,TW,1,THREE.RGBAFormat,THREE.FloatType);tTex.minFilter=tTex.magFilter=THREE.NearestFilter;
const cu2={tr:{value:tTex},t:{value:0},px:{value:1},v:{value:1},ni:{value:0},w:{value:TW}};
const rayAt=(m,h,o)=>o.set(rho(m)*h*cos(m*G0),h*HC,rho(m)*h*sin(m*G0));
const VS=`attribute vec3 k;uniform sampler2D tr;uniform float t,px,v,ni,w;varying float a,g,hh;void main(){vec4 q0=texture2D(tr,vec2((k.x+.5)/w,.5));float h=k.y;hh=h;a=q0.r;g=step(h,q0.g*1.02)*q0.g;float fr=exp(-pow((h-q0.g*1.02)*9.,2.))*step(q0.g,.985)*step(.01,q0.g);a=max(a,fr);`;
{const K=84,p=new Float32Array(NT*K*3),k=new Float32Array(NT*K*3),v=V();for(let m=0;m<NT;m++)for(let i=0;i<K;i++){const sec=i%14==13,h=sec?(i+1)/K:Math.pow((i+rnd())/K,.85);rayAt(m,h,v);if(!sec)v.add(V(rnd()-.5,0,rnd()-.5).multiplyScalar(.10+.10*h));v.toArray(p,3*(m*K+i));k.set([m,h,sec?1+(i==K-1?1:0):rnd()*.6],3*(m*K+i))}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('k',new THREE.BufferAttribute(k,3));
 const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:cu2,vertexShader:VS+`float fl=exp(-14.*fract(h*1.4-t*.5+k.x*.37));vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;float big=step(.95,k.z);gl_PointSize=g*px*(1.5+3.2*k.z*(.55+.45*h)+a*(6.+7.*fl+9.*big))*24./max(6.,-q.z);a=a*(.55+.9*fl);hh=big;g*=smoothstep(1.2,4.5,-q.z);}`,
 fragmentShader:`varying float a,g,hh;uniform float v,ni;void main(){float s=smoothstep(.5,.08,length(gl_PointCoord-.5));vec3 c=mix(mix(vec3(.20,.24,.38),vec3(.98,.95,.90),ni),vec3(.58,.76,1.),ni*.55);c=mix(c,vec3(1.9,1.02,.40),clamp(a*1.3,0.,1.));gl_FragColor=vec4(c,s*g*v*(.30+.42*hh+.8*a));}`}));m.frustumCulled=false;coneG.add(m)}
{const K=20,p=[],k=[],v=V();for(let m=0;m<NT;m++)for(let i=0;i<K;i++)for(const j of[i,i+1]){rayAt(m,j/K,v);p.push(v.x,v.y,v.z);k.push(m,j/K,0)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('k',new THREE.Float32BufferAttribute(k,3));
 const m=new THREE.LineSegments(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:cu2,vertexShader:VS+`gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying float a,g,hh;uniform float v,ni;void main(){vec3 c=mix(vec3(.16,.20,.34),vec3(.62,.76,1.),ni);c=mix(c,vec3(2.4,1.2,.42),clamp(a*1.6,0.,1.));gl_FragColor=vec4(c,g*v*(.060+.9*a));}`}));m.frustumCulled=false;coneG.add(m)}
// the surface of the cone and its sections (unit radius, scaled by what has been lived so far)
const hull=new THREE.Group();coneG.add(hull);const hu={v:{value:0},ni:{value:0}};
{const g=new THREE.CylinderGeometry(1,.002,HC,96,1,true);g.translate(0,HC/2,0);const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:hu,vertexShader:`varying vec3 n,e;varying float h;void main(){h=position.y/${HC.toFixed(1)};n=normalize(normalMatrix*vec3(position.x,-.35,position.z));vec4 q=modelViewMatrix*vec4(position,1.);e=normalize(-q.xyz);gl_Position=projectionMatrix*q;}`,
 fragmentShader:`varying vec3 n,e;varying float h;uniform float v,ni;void main(){float r=pow(1.-abs(dot(normalize(n),normalize(e))),3.);vec3 c=mix(vec3(.25,.30,.46),vec3(.55,.74,1.),ni);gl_FragColor=vec4(c,v*(.010+.26*r)*(.55+.45*h));}`}));m.frustumCulled=false;hull.add(m)}
const ringM=new THREE.LineBasicMaterial({color:0xffdcae,transparent:true,opacity:.4,depthWrite:false}),rings=[];for(let s=1;s<=6;s++){const p=[];for(let i=0;i<=128;i++)p.push(cos(i/64*PI)*s/6,HC*s/6,sin(i/64*PI)*s/6);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));const l=new THREE.Line(g,ringM.clone());l.frustumCulled=false;hull.add(l);rings.push(l)}
// P: the plane of the present, on which the cone stands at S
const pu={v:{value:1},t:{value:0},ni:{value:0},w:{value:0}};const plane=new THREE.Mesh(new THREE.PlaneGeometry(90,90).rotateX(-PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:pu,vertexShader:`varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;uniform float v,t,ni,w;float L(float x){float d=abs(fract(x-.5)-.5)/fwidth(x);return 1.-min(d,1.);}void main(){float r=length(p);float g=max(L(p.x/3.),L(p.y/3.))*.35;float e=smoothstep(30.,8.,r);float wv=0.;for(int i=0;i<3;i++){float a=fract(t*.32+float(i)/3.);wv+=exp(-pow((r-a*17.)*1.7,2.))*(1.-a);}
 vec3 c=mix(vec3(.30,.30,.40),vec3(.60,.76,1.),ni);c=mix(c,vec3(1.6,.95,.42),clamp(wv*w,0.,1.));gl_FragColor=vec4(c,v*e*(g+.05+.85*wv*w));}`}));plane.frustumCulled=false;coneG.add(plane);
const Sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dot,color:0xffc27a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));Sp.scale.setScalar(1.6);coneG.add(Sp);
const lab=(s)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.font='italic 84px "EB Garamond",Garamond,Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.shadowColor='#04070f';x.shadowBlur=10;x.fillText(s,64,64);const m=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,depthTest:false}));m.scale.setScalar(2.6);m.material.color.setScalar(.72);coneG.add(m);return m};
const lS=lab('S'),lP=lab('P'),lA=lab('A'),lB=lab('B');
// what the answering rays bring to the percept that is forming
const TH=6,TQ=80,thP=new Float32Array(TH*TQ*3),thA=new Float32Array(TH*TQ),thR=Array.from({length:TH*TQ},()=>[rnd(),rnd()-.5,rnd()-.5,rnd()-.5]),thG=new THREE.BufferGeometry();thG.setAttribute('position',new THREE.BufferAttribute(thP,3));thG.setAttribute('al',new THREE.BufferAttribute(thA,1));
const thM=new THREE.Points(thG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{px:cu2.px},vertexShader:`attribute float al;uniform float px;varying float a;void main(){a=al;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*3.1*24./max(3.,-q.z);}`,fragmentShader:`varying float a;void main(){gl_FragColor=vec4(1.6,.85,.32,smoothstep(.5,.05,length(gl_PointCoord-.5))*a);}`}));thM.frustumCulled=false;coneG.add(thM);
const lived=(t,who)=>{let n=0;for(const x of TR[who-1])if(x.born<=t)n+=clamp((t-x.born)/.10);return n};

// ---------------------------------------------------------------- post
const comp=new EffectComposer(R);comp.addPass(new RenderPass(S,cam));const bloom=new UnrealBloomPass(new THREE.Vector2(640,360),.5,.55,.86);comp.addPass(bloom);comp.addPass(new OutputPass());
let W=0,H=0;function size(){W=innerWidth;H=innerHeight;const pr=REC?1:min(devicePixelRatio,1.75);R.setPixelRatio(pr);comp.setPixelRatio(pr);R.setSize(W,H);comp.setSize(W,H);cam.aspect=W/H;cam.fov=W<H?56:38;cam.updateProjectionMatrix();const k=H*pr/720;fu.px.value=k*1.15;sIn.px.value=2.6*k;sOut.px.value=2.2*k;cu.px.value=k*1.35;drawBase()}// ---------------------------------------------------------------- text and HUD
const nA=PC.filter(p=>p.who==1&&p.on<D.ev[1].on).length,nA2=PC.filter(p=>p.who==1&&p.on-D.cut[1]+D.cut[0]>D.ev[4].on-.02&&p.on-D.cut[1]+D.cut[0]<D.ev[5].on).length;
const TX={en:{cap:[['The field','Rhythms that nobody experiences. The flight of a raven is enfolded in them, as in the first film.'],
['Percepts form','The rhythms of the connectome are drawn along. The threshold is passed; a pattern forms, is held and is let go.'],
['A word is heard','While the raven circles, somebody says a word. It has no meaning yet. It is only heard together with this flight.'],
['What a percept leaves','No picture is kept, and no experience. Each percept leaves a readiness: what has resonated once resonates more easily again. Here each readiness is drawn as a ray.'],
['The past grows','Other flights follow, each on an occasion of its own. Every percept adds a ray, and the cone widens.'],
['Bergson’s cone','At S the organism touches the present, the plane P. The base AB is the past at its widest. What stands between them is one process and not a store.'],
['Every section is the whole past','The circles are not layers in which something lies. Each holds all the rays, more or less contracted.'],
['The word returns','The field is silent. Only the word is heard, and the first flight forms anew, percept after percept, from inner resonance. It is remembered, and it is a new experience.'],
['The same word, another past','Someone else saw the same flights but heard the word during another one. For her it is this flight that forms. A word does not contain what it evokes.'],
['Dreamless sleep','Inner resonance goes on and stays below the threshold. No percept forms. Nobody is there for whom it could be dark.'],
['The dream','No scene and no word. Percepts form from the past alone, and one flight can pass into another.'],
['The same flight, seen again','The field carries the first flight once more, but now it is met by a past. In this run it is differentiated into '+nA2+' percepts and not into '+nA+'. Nothing returns as it was.'],
['Creative evolution','Life goes on. Each percept arises from the whole past and alters it. In this sense, says Bergson, we go on creating ourselves.'],
['The resonating self','Not a thread through the percepts, and nobody who looks at the cone. It is the pattern that is handed on: from one percept to the next almost the same, over a stretch of life no longer the same.']],
 b:{film:'Film',con:'Connectome',cone:'Cone',mind:'Raven'},v:['Clock view t','Percept view τ'],lab:['coherence r','answer of the past'],who:'person',word:'“raven”',title:'From the flow of percepts to the resonating self: the raven remembered',play:'Play',pause:'Pause',seek:'Position in the film'},
nl:{cap:[['Het veld','Ritmes die niemand ervaart. De vlucht van een raaf zit erin ingevouwen, zoals in de eerste film.'],
['Percepts vormen zich','De ritmes van het connectoom worden meegetrokken. De drempel wordt gepasseerd; een patroon vormt zich, houdt aan en laat los.'],
['Er klinkt een woord','Terwijl de raaf cirkelt, zegt iemand een woord. Het betekent nog niets. Het wordt alleen samen met deze vlucht gehoord.'],
['Wat een percept achterlaat','Er wordt geen beeld bewaard en geen ervaring. Elk percept laat een bereidheid achter: wat eens resoneerde, resoneert gemakkelijker opnieuw. Elke bereidheid is hier getekend als een straal.'],
['Het verleden groeit','Er volgen andere vluchten, elk bij een eigen gelegenheid. Elk percept voegt een straal toe, en de kegel wordt wijder.'],
['Bergsons kegel','In S raakt het organisme het heden, het vlak P. De basis AB is het verleden op zijn wijdst. Wat ertussen staat is één proces en geen opslagplaats.'],
['Elke doorsnede is het hele verleden','De cirkels zijn geen lagen waarin iets ligt. Elk bevat alle stralen, meer of minder samengetrokken.'],
['Het woord keert terug','Het veld zwijgt. Alleen het woord klinkt, en de eerste vlucht vormt zich opnieuw, percept na percept, uit innerlijke resonantie. Het is herinnerd, en het is een nieuwe ervaring.'],
['Hetzelfde woord, een ander verleden','Iemand anders zag dezelfde vluchten, maar hoorde het woord bij een andere. Bij haar vormt zich déze vlucht. Een woord bevat niet wat het oproept.'],
['Droomloze slaap','De innerlijke resonantie gaat door en blijft onder de drempel. Er vormt zich geen percept. Er is niemand voor wie het donker kan zijn.'],
['De droom','Geen tafereel en geen woord. Percepts vormen zich uit het verleden alleen, en de ene vlucht kan in de andere overgaan.'],
['Dezelfde vlucht, opnieuw gezien','Het veld draagt de eerste vlucht nog eens, maar nu komt een verleden haar tegemoet. In deze run wordt zij in '+nA2+' percepts gedifferentieerd en niet in '+nA+'. Niets keert terug zoals het was.'],
['Creatieve evolutie','Het leven gaat door. Elk percept ontstaat uit het hele verleden en verandert het. In die zin, zegt Bergson, blijven wij onszelf scheppen.'],
['Het resonerende zelf','Geen draad door de percepts, en niemand die naar de kegel kijkt. Het is het patroon dat wordt doorgegeven: van percept op percept bijna hetzelfde, over een stuk leven niet meer hetzelfde.']],
 b:{film:'Film',con:'Connectoom',cone:'Kegel',mind:'Raaf'},v:['Klokweergave t','Perceptweergave τ'],lab:['coherentie r','antwoord van het verleden'],who:'persoon',word:'‘raaf’',title:'Van de stroom van percepts naar het resonerende zelf: de herinnerde raaf',play:'Afspelen',pause:'Pauze',seek:'Plaats in de film'}};
let lang=D.lang||'en',mode='film',tauView=true,playing=true,ft=0,speed=1;const $=i=>document.getElementById(i);
const hud=$('trace'),hx=hud.getContext('2d'),base=document.createElement('canvas');
function drawBase(){const dpr=REC?1:min(devicePixelRatio,2),w=hud.clientWidth,h=hud.clientHeight;if(!w)return;hud.width=base.width=w*dpr;hud.height=base.height=h*dpr;const x=base.getContext('2d');x.scale(dpr,dpr);const X0=t=>t/T*w,Y=v=>h-3-v*(h-8);
 PC.forEach(p=>{x.fillStyle='rgba(255,190,110,.17)';x.fillRect(X0(p.on),0,max(1,X0(p.off)-X0(p.on)),h)});
 x.fillStyle='rgba(255,255,255,.35)';for(const c of[D.cut[1],2*D.cut[1]-D.cut[0]])x.fillRect(X0(c),0,1,h);
 const ln=(a,c,k,lw)=>{x.strokeStyle=c;x.lineWidth=lw;x.beginPath();a.forEach((v,i)=>x.lineTo(X0(D.td[i]),Y(clamp(v*k))));x.stroke()};ln(D.q,'#a9d4ff',1,1);ln(D.M,'#ff9d3c',.95,1.5)}
function txt(){const L=TX[lang];document.documentElement.lang=lang;$('title').textContent=L.title;for(const k in L.b)$('b-'+k).textContent=L.b[k];$('v').textContent=L.v[tauView?1:0];$('l1').textContent=L.lab[0];$('l2').textContent=L.lab[1];$('lw').textContent=L.who;$('word').textContent=L.word;$('lang').textContent=lang=='en'?'NL':'EN';$('play').textContent=playing?L.pause:L.play;$('seek').setAttribute('aria-label',L.seek);last=-1;document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==mode))}
// film time -> time of the data. s2: start of person 2; s3: person 1 again
const s2=D.cut[1],s3=2*D.cut[1]-D.cut[0],p2=t=>t-D.cut[0]+s2,p3=t=>t-D.cut[1]+s3;
const KF=[[0,.05],[5.5,.24],[9.5,.385],[11.5,.43],[20,1.29],[29,4.72],[41.5,4.97],[43.4,5.03],[51.3,5.95],[53.8,s2-.01],[54.1,s2+.02],[56.2,p2(5.03)],[64.2,p2(5.95)],[66.5,s3-.01],[67.3,s3+.03],[74.5,p3(7.03)],[76,p3(7.09)],[88.5,p3(9.08)],[90.5,p3(9.30)],[99,p3(10.33)],[107,p3(13.86)],[108.5,p3(13.94)],[122,p3(14.94)],[126,p3(15.15)]],FILM=126;
const clock=f=>{for(let i=1;i<KF.length;i++)if(f<=KF[i][0])return mix(KF[i-1][1],KF[i][1],(f-KF[i-1][0])/(KF[i][0]-KF[i-1][0]));return KF[KF.length-1][1]};
const filmOf=t=>{for(let i=1;i<KF.length;i++)if(t<=KF[i][1])return mix(KF[i-1][0],KF[i][0],(t-KF[i-1][1])/(KF[i][1]-KF[i-1][1]));return FILM};
const CAPT=[[0,0],[.25,1],[.40,2],[.80,3],[1.40,4],[4.72,5],[4.845,6],[4.98,7],[s2,8],[s3,9],[p3(7.05),10],[p3(9.2),11],[p3(10.4),12],[p3(13.88),13]],capOf=t=>{let c=0;for(const[a,b]of CAPT)if(t>=a)c=b;return c};
// camera: keys up to the mindspace, then the raven (follow) and the cone (wide)
const CK=[[0,V(XF-12,5.5,24),V(XF+4,-3,0)],[4.5,V(XF+8,2.2,17),V(XF+19,-2,0)],[7,V(-9,3,14),V(-1,0,0)],[9,V(6,2.2,13),V(2,-.4,0)],[11,V(40,3,9),V(64,1.6,0)],[13,V(XM-10,3,6),V(XM,2,0)]];
const cat=(a,b,c,d,k)=>V().addScaledVector(a,.5*(-k+2*k*k-k*k*k)).addScaledVector(b,.5*(2-5*k*k+3*k*k*k)).addScaledVector(c,.5*(k+4*k*k-3*k*k*k)).addScaledVector(d,.5*(-k*k+k*k*k));
const keyed=(K,f)=>{if(f<=K[0][0])return K[0].slice(1);for(let i=1;i<K.length;i++)if(f<=K[i][0]){const k=ss(K[i-1][0],K[i][0],f);return K[i].slice(1).map((v,j)=>mix(K[i-1][j+1],v,k))}return K[K.length-1].slice(1)};
const FOLLOW=[[0,1],[15,1],[18.3,0],[39.6,0],[43,1],[51.4,1],[53.3,0],[54.2,0],[56.8,1],[64.6,1],[67.4,0],[74.5,0],[77.5,1],[99,1],[102.5,0],[126,0]];
// azimuth, height, distance, height of the target
const WIDE=[[14,2.05,6,17,4],[19.5,2.25,7,24,6],[29,2.7,6,40,9.6],[34,3.0,9,42,9.6],[37.5,3.45,25,41,8.3],[41,3.8,13,40,9.4],[54,4.2,11,41,9.6],[68,4.9,9,43,9.4],[75,5.2,11,40,9.6],[100,6.2,8,43,9.4],[108,6.8,12,43,9.4],[117,7.4,20,41,8.4],[126,8.0,8,46,9.2]];
const up0=V(0,1,0),tmp=V();
function wideCam(f,p,g){const[a,y,d,ty]=keyed(WIDE,f),n=W<H?1.55:1;p.set(XM+cos(a)*d*n,y,sin(a)*d*n);g.set(XM,ty,0);tmp.copy(g).sub(p).cross(up0).normalize();if(W>=H)g.addScaledVector(tmp,-d*.15);g.y-=d*(W<H?.16:.10)}
function filmCam(f,t){const n=CK.length;const p=V(),g=V();if(f<CK[n-1][0]){let i=1;while(f>CK[i][0])i++;const k=(f-CK[i-1][0])/(CK[i][0]-CK[i-1][0]),c=j=>CK[clamp(j,0,n-1)];p.copy(cat(c(i-2)[1],c(i-1)[1],c(i)[1],c(i+1)[1],k));g.copy(cat(c(i-2)[2],c(i-1)[2],c(i)[2],c(i+1)[2],k))}
 const m=ss(10.6,13,f);if(m>0){const r=camPath(t).add(mind.position),a=2.4-.075*(f-12)+.25*sin(f*.2),lv=1-at(D.att,frameOf(t)),d=(W<H?1.5:1)*(5.4+1.6*lv+.4*sin(f*.23)),P0=r.clone().add(V(cos(a)*d,.1+1.1*sin(f*.19+.4),sin(a)*d)),G0_=r.add(V(0,-.35,0));
  const w=1-keyed(FOLLOW,f)[0];if(w>0){const wp=V(),wg=V();wideCam(f,wp,wg);P0.lerp(wp,w);G0_.lerp(wg,w)}p.lerp(P0,m);g.lerp(G0_,m)}cam.position.copy(p);cam.lookAt(g)}
let last=-1;const o=new Float32Array(33),z=new Float32Array(33),sm=V(),rv=V(),v1=V();
function frame(f,wall){let t=clock(f);const fi=frameOf(t),q=at(D.q,fi),mm=at(D.M,fi),am=at(D.field,fi),i=floor(fi),k=fi-i,who=D.who[i],tc=mix(D.t[i],D.who[i+1]==who&&D.t[i+1]>D.t[i]?D.t[i+1]:D.t[i],k),word=at(D.word,fi),lv=clamp(1-at(D.att,fi));
 const cap=capOf(t),tv=tauView,ex=ss(.15,.6,q);
 fu.t.value=f*.9;fu.amp.value=am;for(let g=0;g<33;g++)fu.ph.value[g]=ang(fld[i*33+g],fld[min(nf-1,i+1)*33+g],k);
 const mi=mode=='con'?0:mode!='film'||f>13?1:ss(26,58,cam.position.x);
 con.visible=fMesh.visible=sIn.m.visible=sOut.m.visible=mi<.9;if(con.visible){const c=new THREE.Color();let no=0;for(let g=0;g<A;g++){const l=mix(lock[i*A+g],lock[(i+1)*A+g],k)/255,ph=ang(phi[i*A+g],phi[(i+1)*A+g],k),col=hue(ph*1.25+3.5,.56);
  for(let s=0;s<OS;s++){const a=ang(osc[(i*A+g)*OS+s],osc[((i+1)*A+g)*OS+s],k);for(const pole of[0,1]){const n=pole?nodeP[g]:nodeE[g],R0=.34,j=no*3;oscP[j]=n.x+(pole?.12:-.12);oscP[j+1]=n.y+R0*sin(a);oscP[j+2]=n.z+R0*cos(a);const b=pole?.10+1.0*q*l:.35+.45*am*l;const cc=pole?col:c.setRGB(.35,.62,1);oscC[j]=cc.r*b;oscC[j+1]=cc.g*b;oscC[j+2]=cc.b*b;no++}}
  const z0=.045+.10*l*ss(.3,.8,q);M.makeScale(z0,z0,z0).setPosition(nodeP[g]);core.setMatrixAt(g,M);core.setColorAt(g,c.copy(col).multiplyScalar(.2+.75*q))}
 oscG.attributes.position.needsUpdate=oscG.attributes.color.needsUpdate=true;core.instanceMatrix.needsUpdate=true;core.instanceColor.needsUpdate=true;
 pairs.forEach(([a,b],n)=>{const e=ss(.35,.85,q)*(lock[i*A+a]*lock[i*A+b]/65025)*.42;for(const[v,z]of[[a,0],[b,3]]){hue(ang(phi[i*A+v],phi[(i+1)*A+v],k)*1.25+3.5,.55).multiplyScalar(e).toArray(reC,6*n+z)}});reG.attributes.color.needsUpdate=true}
 tu.t.value=sIn.t.value=sOut.t.value=f*1.3;tu.ex.value=ex;tu.q.value=q;sIn.k.value=am*(.25+.75*ex);sOut.k.value=ss(.35,.8,q)*.8*(1-mi);con.rotation.y=.10*sin(f*.12);
 // the raven: percepts one after the other, or the state on the clock
 const r=runAt(t),a0=PC[r.a].on,b0=PC[r.b].off,uu=tauOf(t,r);let sol;poseTau(uu,o,r);
 const rq=mix(PC[floor(uu)].r,PC[min(r.b,floor(uu)+1)].r,uu%1),own=ss(.25,.60,rq);
 if(tv)sol=ss(a0-.012,a0+.045,t)*(1-ss(b0-.004,b0+.055,t))*mix(.42,1,own);else{if(q>=.5){poseAt(fi,z);z[1]+=level(t);const m=ss(.5,.62,q);for(let j=0;j<33;j++)o[j]=mix(o[j],z[j],m)}sol=t<a0-.05||t>b0+.05?0:ss(.26,.60,q)*mix(.42,1,own)}
 rv.set(o[0],o[1],o[2]);const near=t>a0-.05&&t<b0+.10&&r.a<=r.b;raven.visible=near&&mi>.15;
 const wd=clamp(ss(9,26,cam.position.distanceTo(tmp.copy(rv).add(mind.position)))),ni=clamp(max(wd*.94,min(.88,lv*1.3)));
 if(raven.visible){setRaven(o);du.d.value=sol>.985?0:.80*(1-sol);du.g.value=.12+lv*1.1+.5*wd*(1-lv);body.visible=feath.visible=arms.visible=sol>.03;cloud.visible=sol<.985;eyes.forEach(e=>e.visible=sol>.7);if(cloud.visible){setCloud();cu.s.value=.68*Math.pow(1-sol,1.3);cu.o.value=.9*ss(0,.25,1-sol)*(1-.45*(1-sol))*ss(a0-.05,a0+.01,t)*(1-ss(.02,.10,t-b0));cu.t.value=f}}
 // the cone
 LAT.material.uniforms.lv.value=1-.85*wd;sky.material.uniforms.m.value=mi;sky.material.uniforms.ni.value=ni;sky.material.uniforms.t.value=f;sky.position.copy(cam.position);bloom.strength=mix(.62,mix(.16,.42,ni),mi);bloom.threshold=mix(.55,mix(.92,.62,ni),mi);sun.intensity=mix(3.4,1.5,ni);fill.intensity=mix(1.5,1.1,ni);S.environmentIntensity=mix(.8,.45,ni);sun.position.set(cam.position.x+55,14,cam.position.z-83);sun.target.position.copy(cam.position);
 const nl=max(.001,lived(tc,who)),Rb=RC*Math.sqrt(nl/NT);const tl=TR[who-1];for(let m=0;m<TW;m++){const b=m<tl.length?clamp((tc-tl[m].born)/.10):0;tex[4*m+1]=b;tex[4*m]=m<MX?mix(act[i*MX+m],act[min(nf-1,i+1)*MX+m],k)/255*(t<9?1:1):0}tTex.needsUpdate=true;
 if(con.visible&&mi<.02)coneG.visible=false;else{coneG.visible=true;hull.scale.set(Rb,1,Rb);cu2.t.value=f;cu2.ni.value=hu.ni.value=pu.ni.value=ni;cu2.v.value=mi;hu.v.value=mi*(.35+.65*wd);const sec=cap==6?1:0;rings.forEach((l,s)=>l.material.opacity=mi*(.10+.22*wd+.5*sec*ss(4.845+s*.012,4.86+s*.012,t))*(s==5?1.5:1));
  const ww=who==2||t>4?word*(1-am):0;pu.v.value=mi*(.35+.5*wd);pu.t.value=f;pu.w.value=ww;Sp.material.opacity=mi*(.35+.65*max(am*.8,ww));Sp.scale.setScalar(.8+.9*max(am*q,ww));
  const lo=mi*wd*(cap>=5?1:0);cam.getWorldDirection(v1);v1.cross(up0).normalize();lS.position.copy(v1).multiplyScalar(-1.7).add(V(0,-.9,0));lP.position.copy(v1).multiplyScalar(12.5).add(V(0,.6,0));lA.position.copy(v1).multiplyScalar(-Rb-1.4).add(V(0,HC,0));lB.position.copy(v1).multiplyScalar(Rb+1.4).add(V(0,HC,0));for(const l of[lS,lP,lA,lB])l.material.opacity=lo;
  // threads
  const top=[];for(let m=0;m<min(MX,NT);m++)if(tex[4*m]>.03)top.push(m);top.sort((a,b)=>tex[4*b]-tex[4*a]);const hr=clamp(max(.10,(rv.y)/HC));for(let a=0;a<TH;a++)for(let b=0;b<TQ;b++){const n=a*TQ+b;if(a>=top.length||!raven.visible){thA[n]=0;continue}const m=top[a],R=thR[n],u=(R[0]+f*.55)%1;rayAt(m,hr,v1);const s=u*u*(3-2*u),w=sin(PI*u);thP[3*n]=mix(v1.x,rv.x,s)+w*R[1]*1.2;thP[3*n+1]=mix(v1.y,rv.y,s)+w*R[2]*1.4;thP[3*n+2]=mix(v1.z,rv.z,s)+w*R[3]*1.2;thA[n]=w*min(1,tex[4*m]*1.8)*.9*mi}
  thG.attributes.position.needsUpdate=thG.attributes.al.needsUpdate=true}
 let np=0,lastp=null;for(const p of PC){if(p.off<=t){np=p.who==who?p.n:np;lastp=p}}if(who==2&&(!lastp||lastp.who!=2))np=PC.find(p=>p.who==2).n-1;motes.rotation.y=f*.006;motes.position.y=rv.y*ss(6,12,rv.y);
 if(mode=='film')filmCam(f,t);else if(mode=='mind'){const r=camPath(t).add(mind.position);cam.position.add(r.clone().sub(sm));ctl.target.add(r.clone().sub(sm));sm.copy(r)}
 if(ctl.enabled)ctl.update();
 if(cap!=last){last=cap;const L=TX[lang].cap[cap];$('h').innerHTML=L[0];$('p').innerHTML=L[1]}
 const li=lastp?PC.indexOf(lastp):-1,dd=li>0&&PC[li-1].who==lastp.who&&lastp.off-PC[li-1].off<.16?Math.round((lastp.off-PC[li-1].off)*1000):0;
 $('tau').textContent=np;$('tc').textContent=tc.toFixed(2)+' s';$('d').textContent=dd?dd+' ms':'–';$('who').textContent=who;$('tb').dataset.on=tv?'tau':'t';$('word').style.opacity=clamp(word*1.2)*(mi>.3?1:0);$('word').style.transform='translateY('+(-10*word)+'px)';
 if(hud.width){hx.clearRect(0,0,hud.width,hud.height);hx.drawImage(base,0,0);hx.fillStyle='#fff';hx.fillRect(t/T*hud.width-1,0,2,hud.height)}$('seek').value=t/T*1000;
 cu2.px.value=H*R.getPixelRatio()/720;comp.render()}
function setMode(m){mode=m;ctl.enabled=m!='film';if(m!='film'){let t=clock(ft);if(m=='mind'){if(t<.42)ft=filmOf(t=.6);sm.copy(camPath(t)).add(mind.position);ctl.target.copy(sm);cam.position.copy(sm).add(V(-3.4,1.2,4.8))}else if(m=='cone'){if(t<1.2)ft=filmOf(1.2);cam.position.set(XM-30,13,20);ctl.target.set(XM,9,0)}else{cam.position.set(6,3.2,16.5);ctl.target.set(0,0,0)}ctl.update()}txt()}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{setMode(b.dataset.m)});
$('v').onclick=()=>{tauView=!tauView;txt()};$('lang').onclick=()=>{lang=lang=='en'?'nl':'en';txt()};$('play').onclick=()=>{playing=!playing;if(playing&&ft>=FILM)ft=0;txt()};$('seek').oninput=e=>{ft=filmOf(e.target.value/1000*T)};$('fs').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();$('sp').onchange=e=>speed=+e.target.value;
addEventListener('resize',size);addEventListener('keydown',e=>{if(e.code=='Space'&&e.target.tagName!='BUTTON'&&e.target.tagName!='SELECT'){e.preventDefault();$('play').click()}});
size();txt();
if(REC){document.body.classList.add('rec');size();window.shot=(f,m,tv)=>{ft=f;if(m&&m!=mode)setMode(m);if(tv!==undefined)tauView=tv;if(mode=='film')filmCam(f,clock(f));frame(f,f)};window.grab=(f)=>{shot(f);return R.domElement.toDataURL('image/jpeg',.92)};window.setLang=l=>{lang=l;txt()};window.ready=true;}
else{window.film={get t(){return ft},set t(v){ft=v},length:FILM};let p=performance.now();const loop=n=>{const dt=min(.08,(n-p)/1000);p=n;if(playing){ft+=dt*speed;if(ft>FILM){ft=mode=='film'?0:filmOf(.45)}}frame(ft,n/1000);requestAnimationFrame(loop)};requestAnimationFrame(loop)}
