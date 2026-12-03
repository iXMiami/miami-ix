/* Miami iX - 3D storyboard (preview v84): the network becomes the structure, section by section.
   Hero: loose network, opportunities slip away.
   01 Where deals slip away: the camera moves in on one opportunity; a client arrives at 11:14 PM, nobody answers, it detaches.
   02 The structure: the network snaps into the organogram (Office of the CEO + 7 departments); the lit department follows the live org chart.
   03 How we close: everything flows up to the CEO and a signature is drawn above it.
   04 Private evaluation: the structure settles and slows down.
   Three.js in real time. Without WebGL, or with "reduce motion" on, it falls back to the 2D net.js.
   Ambient mode (v7, 30/11/2026): on pages without the home sections (About, Payment, Privacy, Terms, portal)
   it stays in the hero state: the loose network turning slowly. Each page can tune it before this script:
   window.MIX3D = {dim: 0..1 (opacity), speed: 0..1, lowfps: true}. The portal changes it live. */
(async()=>{
if(window.__mixNet)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fallback=()=>{if(window.__mixNet)return;const s=document.createElement('script');s.src='/net.js?v=4';document.body.appendChild(s);};
let gl=null;try{const c=document.createElement('canvas');gl=c.getContext('webgl2')||c.getContext('webgl');}catch(e){}
if(reduce||!gl){fallback();return;}
let THREE;try{THREE=await import('three');}catch(e){fallback();return;}
if(window.__mixNet)return;window.__mixNet=1;
await new Promise(r=>('requestIdleCallback' in window)?requestIdleCallback(r,{timeout:900}):setTimeout(r,150));

const st=document.createElement('style');
st.textContent='html{background:#fff}body{background:transparent!important}#net{position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;opacity:0;transition:opacity .9s ease}@media (min-width:761px){.vcard{box-shadow:0 0 0 12px #fff,0 0 80px 46px #fff}}';
document.head.appendChild(st);
const cv=document.createElement('canvas');cv.id='net';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);

let mobile=innerWidth<760;
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'});}
catch(e){cv.remove();window.__mixNet=0;fallback();return;}
renderer.setClearColor(0xffffff,0);
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(35,1,.05,60);cam.position.z=6;
const VH=2*6*Math.tan(THREE.MathUtils.degToRad(17.5));

/* ---------- nodes ---------- */
const N=mobile?260:600, NO=29, DEP=7;
const unit=new Float32Array(N*3),kind=new Float32Array(N),ph=new Float32Array(N),size=new Float32Array(N),org=new Float32Array(N*3),ids=new Float32Array(N),dept=new Float32Array(N);
for(let i=0;i<N;i++){
 const u=Math.random()*2-1,a=Math.random()*6.2832,r=Math.pow(Math.random(),.45),s=Math.sqrt(1-u*u);
 unit[i*3]=s*Math.cos(a)*r*1.25;unit[i*3+1]=u*r*.8;unit[i*3+2]=s*Math.sin(a)*r*1.25;
 ph[i]=Math.random();ids[i]=i;dept[i]=-1;
 if(i<NO){kind[i]=1;size[i]=i===0?7.5:(i<=DEP?4.8:3.2);dept[i]=i===0?0:(i<=DEP?i:1+Math.floor((i-1-DEP)/3));}
 else if(Math.random()<.05){kind[i]=2;size[i]=3.4;}
 else{kind[i]=0;size[i]=Math.random()<.07?4.2:2.2;}
}
const edges=[];
for(let i=0;i<N;i++){const d=[];
 for(let j=0;j<N;j++)if(i!==j){const dx=unit[i*3]-unit[j*3],dy=unit[i*3+1]-unit[j*3+1],dz=unit[i*3+2]-unit[j*3+2];d.push([j,dx*dx+dy*dy+dz*dz]);}
 d.sort((p,q)=>p[1]-q[1]);const hub=size[i]>4&&kind[i]===0;
 for(let k=0;k<(hub?6:3);k++){const j=d[k][0];if(i<j||hub)edges.push([i,j]);}}

/* ---------- shaders ---------- */
const common=`
uniform float uProg,uTime,uS,uFocusId,uFocusDrift,uDolly;uniform mat3 uRot,uOrgRot;uniform vec3 uLC,uOC;
attribute vec3 aUnit;attribute vec3 aOrg;attribute float aKind;attribute float aPh;attribute float aId;
float isFocus(){return abs(aId-uFocusId)<.5?1.:0.;}
vec3 nodePos(out float dep,out float escF){
 vec3 lp=uRot*(aUnit*uS);
 dep=clamp((lp.z/uS+1.3)/2.6,0.,1.);
 escF=0.;
 float e=smoothstep(0.,1.,uProg);
 vec3 dir=normalize(uRot*aUnit+vec3(1e-4));
 if(aKind>1.5){escF=fract(uTime*.045+aPh);lp+=dir*escF*uS*1.7*(1.-e);}
 lp+=dir*isFocus()*uFocusDrift*uS*1.3;
 if(aKind>.5&&aKind<1.5)return mix(lp+uLC,uOrgRot*aOrg+uOC,e);
 return lp*(1.+.5*e)+uLC+vec3(0.,0.,-2.2*e);
}`;
const U={uProg:{value:0},uTime:{value:0},uS:{value:1},uRot:{value:new THREE.Matrix3()},uOrgRot:{value:new THREE.Matrix3()},
 uLC:{value:new THREE.Vector3()},uOC:{value:new THREE.Vector3()},uPx:{value:1},uCeo:{value:0},uLA:{value:1},
 uFocusId:{value:-9},uDolly:{value:0},uR:{value:1},uFocusRing:{value:0},uFocusDrift:{value:0},uDeptLit:{value:-9},uDeptAmt:{value:0},uSigA:{value:0}};

const ptsMat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,
 vertexShader:common+`
 attribute float aSize;attribute float aDept;uniform float uPx,uCeo,uFocusRing,uDeptLit,uDeptAmt,uR;varying float vA,vG;
 void main(){float dep,escF;vec3 p=nodePos(dep,escF);
  float o=(aKind>.5&&aKind<1.5)?1.:0.,es=aKind>1.5?1.:0.,e=smoothstep(0.,1.,uProg),f=isFocus();
  float od=clamp((uOrgRot*aOrg).z/uR*.5+.5,0.,1.);
  float a=mix((.3+.7*dep)*(1.-.72*e),mix(.35+.65*dep,.4+.6*od,e),o);
  if(es>.5)a*=(1.-escF)*(1.-e);
  vG=max(es,o*e*.55);
  if(o>.5&&abs(aDept-uDeptLit)<.5)vG=max(vG,uDeptAmt*e);
  if(o>.5&&aSize>6.)vG=max(vG,uCeo*e);
  vG=max(vG,f*uFocusRing);
  a*=1.-uDolly*.6*(1.-f);
  a=mix(a,1.,f*uFocusRing)*(1.-f*uFocusDrift);
  vA=a;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_PointSize=min(aSize*mix(1.,1.3,o*e)*mix(1.,1.6,f*uFocusRing)*mix(1.,2.8,vG)*uPx*(6./-mv.z),(f>.5?70.:10.)*uPx);
  gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float vA,vG;
 void main(){float d=length(gl_PointCoord-.5);float cr=mix(.44,.16,vG);
  float core=1.-smoothstep(cr*.8,cr,d);
  float glow=vG*.3*pow(max(0.,1.-d/.5),2.);
  float a=max(core,glow)*vA;if(a<.004)discard;gl_FragColor=vec4(0.,0.,0.,a);}`});

const lineMat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,
 vertexShader:common+`
 attribute float aOE;uniform float uLA;varying float vA;
 void main(){float dep,escF;vec3 p=nodePos(dep,escF);float e=smoothstep(0.,1.,uProg);
  float a=(.1+.22*dep)*mix(1.-.7*e,1.-e,aOE)*uLA;if(aKind>1.5)a*=(1.-escF);
  a*=(1.-isFocus()*uFocusDrift)*(1.-.55*uDolly);
  vA=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying float vA;void main(){if(vA<.003)discard;gl_FragColor=vec4(0.,0.,0.,vA);}`});

const orgMat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,
 vertexShader:`attribute float aT;attribute float aW;uniform float uProg,uR;uniform mat3 uOrgRot;uniform vec3 uOC;varying float vA;
 void main(){float draw=clamp((uProg-.3)/.6,0.,1.);vec3 q=uOrgRot*position;float od=clamp(q.z/uR*.5+.5,0.,1.);
  vA=.5*aW*(.45+.55*od)*smoothstep(aT,aT+.12,draw*1.15);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q+uOC,1.);}`,
 fragmentShader:`varying float vA;void main(){if(vA<.003)discard;gl_FragColor=vec4(0.,0.,0.,vA);}`});

const sigMat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,
 vertexShader:`uniform mat3 uOrgRot;uniform vec3 uOC;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(uOrgRot*position+uOC,1.);}`,
 fragmentShader:`uniform float uSigA;void main(){gl_FragColor=vec4(0.,0.,0.,uSigA);}`});

const pulseMat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,
 vertexShader:`attribute float aA;uniform float uPx;varying float vA;
 void main(){vA=aA;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=3.4*uPx*(6./-mv.z);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.36,.5,d))*vA;if(a<.004)discard;gl_FragColor=vec4(0.,0.,0.,a);}`});

/* ---------- geometry ---------- */
const nodeGeo=new THREE.BufferGeometry();
nodeGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
nodeGeo.setAttribute('aUnit',new THREE.BufferAttribute(unit,3));
const orgAttr=new THREE.BufferAttribute(org,3);nodeGeo.setAttribute('aOrg',orgAttr);
nodeGeo.setAttribute('aKind',new THREE.BufferAttribute(kind,1));
nodeGeo.setAttribute('aPh',new THREE.BufferAttribute(ph,1));
nodeGeo.setAttribute('aSize',new THREE.BufferAttribute(size,1));
nodeGeo.setAttribute('aId',new THREE.BufferAttribute(ids,1));
nodeGeo.setAttribute('aDept',new THREE.BufferAttribute(dept,1));
const points=new THREE.Points(nodeGeo,ptsMat);points.frustumCulled=false;

const E=edges.length,lU=new Float32Array(E*6),lO=new Float32Array(E*6),lK=new Float32Array(E*2),lP=new Float32Array(E*2),lOE=new Float32Array(E*2),lI=new Float32Array(E*2);
function fillLineOrg(){edges.forEach(([i,j],n)=>{for(let c=0;c<3;c++){lO[n*6+c]=org[i*3+c];lO[n*6+3+c]=org[j*3+c];}});}
edges.forEach(([i,j],n)=>{for(let c=0;c<3;c++){lU[n*6+c]=unit[i*3+c];lU[n*6+3+c]=unit[j*3+c];}
 lK[n*2]=kind[i];lK[n*2+1]=kind[j];lP[n*2]=ph[i];lP[n*2+1]=ph[j];lI[n*2]=i;lI[n*2+1]=j;
 const oe=(kind[i]===1||kind[j]===1)?1:0;lOE[n*2]=oe;lOE[n*2+1]=oe;});
const lineGeo=new THREE.BufferGeometry();
lineGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(E*6),3));
lineGeo.setAttribute('aUnit',new THREE.BufferAttribute(lU,3));
const lineOrgAttr=new THREE.BufferAttribute(lO,3);lineGeo.setAttribute('aOrg',lineOrgAttr);
lineGeo.setAttribute('aKind',new THREE.BufferAttribute(lK,1));
lineGeo.setAttribute('aPh',new THREE.BufferAttribute(lP,1));
lineGeo.setAttribute('aOE',new THREE.BufferAttribute(lOE,1));
lineGeo.setAttribute('aId',new THREE.BufferAttribute(lI,1));
const lines=new THREE.LineSegments(lineGeo,lineMat);lines.frustumCulled=false;

const orgGeo=new THREE.BufferGeometry();
const orgLines=new THREE.LineSegments(orgGeo,orgMat);orgLines.frustumCulled=false;
const sigGeo=new THREE.BufferGeometry();
const sigLine=new THREE.Line(sigGeo,sigMat);sigLine.frustumCulled=false;

const MAXP=(mobile?24:56)+14+1,pulsePos=new Float32Array(MAXP*3*3),pulseA=new Float32Array(MAXP*3);
const pulseGeo=new THREE.BufferGeometry();
pulseGeo.setAttribute('position',new THREE.BufferAttribute(pulsePos,3));
pulseGeo.setAttribute('aA',new THREE.BufferAttribute(pulseA,1));
const pulses=new THREE.Points(pulseGeo,pulseMat);pulses.frustumCulled=false;

scene.add(lines,orgLines,sigLine,points,pulses);

/* ---------- organogram + signature (layout depends on screen width) ---------- */
let worldW=VH,orgPaths=[],SIGN=0,orbitAng=[];
function layoutOrg(){
 /* the orbit: the Office of the CEO in the centre, 7 departments on a ring around it, 3 seats as small moons on each */
 const R=mobile?Math.min(worldW*.4,.78):Math.min(worldW*.27,1.45),mr=R*.1;
 U.uR.value=R;
 const P=[[0,0,0]],ang=[];
 for(let d=0;d<DEP;d++){const th=d*6.2832/DEP;ang.push(th);const c=Math.cos(th),sn=Math.sin(th);P[1+d]=[R*c,0,R*sn];
  for(let k=0;k<3;k++){const a=k*2.0944+.5;P[1+DEP+d*3+k]=[R*c+c*mr*1.6*Math.cos(a),mr*1.6*Math.sin(a),R*sn+sn*mr*1.6*Math.cos(a)];}}
 for(let i=0;i<NO;i++){org[i*3]=P[i][0];org[i*3+1]=P[i][1];org[i*3+2]=P[i][2];}
 orgAttr.needsUpdate=true;fillLineOrg();lineOrgAttr.needsUpdate=true;
 const pos=[],tt=[],ww=[];const seg=(a,b,t,w)=>{pos.push(a[0],a[1],a[2],b[0],b[1],b[2]);tt.push(t,t);ww.push(w,w);};
 const RS=96;for(let i=0;i<RS;i++){const a0=i/RS*6.2832,a1=(i+1)/RS*6.2832;seg([R*Math.cos(a0),0,R*Math.sin(a0)],[R*Math.cos(a1),0,R*Math.sin(a1)],.05+.35*i/RS,1);}
 orgPaths=[];
 for(let d=0;d<DEP;d++){const D=P[1+d];
  seg(P[0],D,.45+.04*d,.32);
  for(let k=0;k<3;k++){const C=P[1+DEP+d*3+k];seg(D,C,.75,.55);orgPaths.push([C,D,P[0]]);}}
 orgGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 orgGeo.setAttribute('aT',new THREE.Float32BufferAttribute(tt,1));
 orgGeo.setAttribute('aW',new THREE.Float32BufferAttribute(ww,1));
 orgPaths=orgPaths.map(p=>{let L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],p[i][2]-p[i-1][2]));return{p,L,len:L[L.length-1]};});
 orbitAng=ang;
 /* a hand-drawn signature above the Office of the CEO (procedural, belongs to nobody) */
 const sw=mobile?.36:.5,sy=R*.42+(mobile?.3:.42),sg=[];SIGN=260;
 for(let i=0;i<SIGN;i++){const t=i/(SIGN-1),T=t*6.2832;
  let x=-sw+2*sw*t+sw*.07*Math.cos(T*8.5),y=sw*(.16*Math.sin(T*3.2)*Math.exp(-1.4*t)+.07*Math.sin(T*8.5+.6));
  if(t>.82){const k=(t-.82)/.18;x=sw*(1.0-.12*Math.cos(T*8.5))-2.2*sw*k*k;y=-sw*.22*k+sw*.05*Math.sin(k*3.14);}
  sg.push(x,sy+y,0);}
 sigGeo.setAttribute('position',new THREE.Float32BufferAttribute(sg,3));
}

function resize(){
 mobile=innerWidth<760;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobile?1.5:1.75));
 renderer.setSize(innerWidth,innerHeight,false);
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 worldW=VH*cam.aspect;
 U.uS.value=mobile?.565*Math.min(worldW,VH):.371*Math.min(worldW,VH);
 U.uPx.value=renderer.getPixelRatio();U.uLA.value=mobile?.7:1;
 layoutOrg();
}
addEventListener('resize',resize);resize();

/* ---------- CPU copy of positions (pulses, camera) ---------- */
const m3=(m,x,y,z,o)=>{const e=m.elements;o[0]=e[0]*x+e[3]*y+e[6]*z;o[1]=e[1]*x+e[4]*y+e[7]*z;o[2]=e[2]*x+e[5]*y+e[8]*z;return o;};
const sm=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const cl=x=>Math.min(1,Math.max(0,x));
const tmp=[0,0,0],tmp2=[0,0,0];
function nodeWorld(i,o){
 const S=U.uS.value,e=sm(U.uProg.value),lc=U.uLC.value,oc=U.uOC.value;
 m3(U.uRot.value,unit[i*3]*S,unit[i*3+1]*S,unit[i*3+2]*S,tmp);
 if(kind[i]===1){m3(U.uOrgRot.value,org[i*3],org[i*3+1],org[i*3+2],tmp2);
  o[0]=(tmp[0]+lc.x)*(1-e)+(tmp2[0]+oc.x)*e;o[1]=(tmp[1]+lc.y)*(1-e)+(tmp2[1]+oc.y)*e;o[2]=(tmp[2]+lc.z)*(1-e)+(tmp2[2]+oc.z)*e;return o;}
 o[0]=tmp[0]*(1+.5*e)+lc.x;o[1]=tmp[1]*(1+.5*e)+lc.y;o[2]=tmp[2]*(1+.5*e)+lc.z-2.2*e;return o;
}
const netEdges=edges.filter(([i,j])=>kind[i]!==2&&kind[j]!==2);
const adj=new Map();netEdges.forEach(ed=>{for(const v of ed){if(!adj.has(v))adj.set(v,[]);adj.get(v).push(ed);}});
let netP=[],orgP=[];
const A=[0,0,0],B=[0,0,0],F=[0,0,0];
function orgPoint(path,s,o){const d=cl(s)*path.len;let k=1;while(k<path.L.length-1&&path.L[k]<d)k++;
 const a=path.p[k-1],b=path.p[k],seg=path.L[k]-path.L[k-1]||1,f=(d-path.L[k-1])/seg;
 m3(U.uOrgRot.value,a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,o);const oc=U.uOC.value;o[0]+=oc.x;o[1]+=oc.y;o[2]+=oc.z;return o;}

/* ---------- where each section is on screen ---------- */
const secs={w:document.getElementById('weight'),s:document.getElementById('structure'),c:document.getElementById('conduct'),e:document.getElementById('evaluation')};
const rect=el=>el?el.getBoundingClientRect():{top:1e5,height:1};
const ORDER=[1,2,3,4,5,0,6,7]; /* live org chart rows -> 3D departments (row 5 is the Office of the CEO) */
const rows=[...document.querySelectorAll('#org .dept')],approve=document.getElementById('approve');
const AMB=!secs.w; /* ambient mode: not the home */
const cfg=()=>window.MIX3D||{};

/* ---------- loop ---------- */
let t=0,prog=0,mx=0,my=0,tmx=0,tmy=0,ceo=0,last=performance.now(),running=true,shown=false;
let ringA=0,yaw=0,focus=-1,focusNb=-1,wS=0,cS=0,eS=0,heroS=0,dolly=0,signed=false,litAmt=0,lit=-9;
const mRot=new THREE.Matrix4(),mTmp=new THREE.Matrix4(),look=new THREE.Vector3();
function pickFocus(){
 let best=-1,bz=-1e9;const S=U.uS.value;
 for(let i=NO;i<N;i++){if(kind[i]!==0||!adj.has(i))continue;
  m3(U.uRot.value,unit[i*3]*S,unit[i*3+1]*S,unit[i*3+2]*S,tmp);
  if(Math.abs(tmp[0])<S*.5&&Math.abs(tmp[1])<S*.35&&tmp[2]>bz){bz=tmp[2];best=i;}}
 if(best<0)return;focus=best;const ed=adj.get(best);const e0=ed[(Math.random()*ed.length)|0];focusNb=e0[0]===best?e0[1]:e0[0];
}
let skip=false;
function frame(now){
 if(!running)return;
 const C=cfg();
 if(C.lowfps){skip=!skip;if(skip){requestAnimationFrame(frame);return;}} /* ~30 fps where the page is a work tool */
 const dt=Math.min(.05,(now-last)/1000)*(C.speed==null?1:C.speed);last=now;t+=dt;const ih=innerHeight;
 /* section progress, eased */
 const rw=rect(secs.w),rs=rect(secs.s),rc=rect(secs.c),re=rect(secs.e);
 const ease=Math.min(1,dt*4);
 heroS+=(cl(scrollY/(ih*.85))-heroS)*ease;
 wS+=(cl((ih*.75-rw.top)/Math.max(rw.height,ih))-wS)*ease;
 prog+=(cl((ih*.9-rs.top)/(ih*.7))-prog)*ease;
 cS+=(cl((ih*.6-rc.top)/(rc.height*.55))-cS)*ease;
 eS+=(cl((ih*.8-re.top)/(ih*.6))-eS)*ease;
 mx+=(tmx-mx)*.04;my+=(tmy-my)*.04;

 /* 01: the opportunity nobody answers */
 if(!AMB&&(wS<.02||focus<0))pickFocus();
 const ring=sm((wS-.06)/.14), arrive=cl((wS-.28)/.22), drift=sm((wS-.62)/.23);
 dolly=sm((wS-.02)/.26)*(1-sm((wS-.86)/.14))*(1-sm(prog));
 let ringV=ring*(1-drift);
 if(wS>.5&&wS<.64)ringV*=.55+.45*Math.abs(Math.sin(t*5)); /* it rings; nobody answers */
 U.uFocusId.value=focus;U.uFocusRing.value=ringV;U.uFocusDrift.value=drift;

 yaw+=dt*.06*(1-.9*dolly)*(1-.6*eS);
 mRot.makeRotationX(.32+my*.25).multiply(mTmp.makeRotationY(yaw+mx*.5));U.uRot.value.setFromMatrix4(mRot);
 {const onRow=rows.findIndex(r=>r.classList.contains('on')),d=onRow>=0?ORDER[onRow]:-1;
  if(d>=1&&orbitAng.length){let target=orbitAng[d-1]-Math.PI/2,delta=Math.atan2(Math.sin(target-ringA),Math.cos(target-ringA));ringA+=delta*Math.min(1,dt*1.6);}
  else ringA+=dt*.14*(1-.75*eS);}
 mRot.makeRotationX(.4+my*.12).multiply(mTmp.makeRotationY(ringA+mx*.25));U.uOrgRot.value.setFromMatrix4(mRot);
 const cx=mobile?.5:.66-.16*sm(heroS);
 U.uLC.value.set((cx-.5)*worldW,0,0);U.uOC.value.set(0,mobile?.6:0,0);
 U.uProg.value=prog;U.uTime.value=t;

 /* camera: moves in on the opportunity, then back out for the structure */
 if(focus>=0){nodeWorld(focus,F);}
 U.uDolly.value=dolly;cam.position.set(F[0]*dolly,F[1]*dolly,6-2.3*dolly);
 look.set(F[0]*dolly,F[1]*dolly,F[2]*dolly);cam.lookAt(look);

 /* 02: the lit department follows the live org chart */
 const on=rows.findIndex(r=>r.classList.contains('on'));
 const want=on>=0?ORDER[on]:-9;
 if(want!==lit){litAmt=Math.max(0,litAmt-dt*4);if(litAmt===0)lit=want;}else litAmt=Math.min(1,litAmt+dt*3);
 U.uDeptLit.value=lit;U.uDeptAmt.value=litAmt*(1-cS*.6);
 if(approve&&approve.classList.contains('signed')&&!signed){signed=true;ceo=1;}else if(approve&&!approve.classList.contains('signed'))signed=false;

 /* 03: the signature */
 const sigK=sm((cS-.15)/.7);sigGeo.setDrawRange(0,Math.floor(sigK*SIGN));U.uSigA.value=.75*sm(prog)*(sigK>0?1:0);
 if(sigK>.99&&U.uCeo.value<.05&&!frame.sigDone){ceo=1;frame.sigDone=true;}if(sigK<.9)frame.sigDone=false;
 ceo*=Math.pow(.25,dt);U.uCeo.value=ceo;

 /* pulses */
 let n=0;const e=sm(prog);
 const netMax=Math.round((mobile?24:56)*(1-e)*(1-.6*dolly));
 if(netP.length<netMax&&Math.random()<.5){const ed=netEdges[(Math.random()*netEdges.length)|0];if(ed[0]!==focus&&ed[1]!==focus)netP.push({e:ed,k:0,v:.4+Math.random()*.7,dir:Math.random()<.5});}
 for(let q=netP.length-1;q>=0;q--){const p=netP[q];p.k+=p.v*dt;
  if(p.k>=1){const end=p.dir?p.e[0]:p.e[1],nx=adj.get(end)||[];
   if(Math.random()<.7&&nx.length&&netP.length<=netMax){const ed=nx[(Math.random()*nx.length)|0];if(ed[0]===focus||ed[1]===focus){netP.splice(q,1);continue;}p.e=ed;p.dir=ed[1]===end;p.k=0;}else{netP.splice(q,1);continue;}}
  nodeWorld(p.dir?p.e[1]:p.e[0],A);nodeWorld(p.dir?p.e[0]:p.e[1],B);
  for(let s=0;s<3;s++){const k=Math.max(0,p.k-s*.07);const i3=n*3;
   pulsePos[i3]=A[0]+(B[0]-A[0])*k;pulsePos[i3+1]=A[1]+(B[1]-A[1])*k;pulsePos[i3+2]=A[2]+(B[2]-A[2])*k;
   pulseA[n]=[.85,.45,.2][s]*(1-e);n++;}}
 /* the client at 11:14 PM: one pulse reaches the opportunity */
 if(focus>=0&&focusNb>=0&&arrive>0&&arrive<1&&drift<.01){nodeWorld(focusNb,A);nodeWorld(focus,B);
  for(let s=0;s<3;s++){const k=Math.max(0,arrive-s*.05);const i3=n*3;
   pulsePos[i3]=A[0]+(B[0]-A[0])*k;pulsePos[i3+1]=A[1]+(B[1]-A[1])*k;pulsePos[i3+2]=A[2]+(B[2]-A[2])*k;pulseA[n]=[1,.55,.25][s];n++;}}
 const orgRate=(.5+2.5*sm(cS))*(1-.7*eS);
 if(e>.55&&orgP.length<14&&Math.random()<dt*3*orgRate)orgP.push({path:orgPaths[(Math.random()*orgPaths.length)|0],s:0,v:.22+Math.random()*.12});
 for(let q=orgP.length-1;q>=0;q--){const p=orgP[q];p.s+=p.v*dt*(1-.5*eS);
  if(p.s>=1){ceo=Math.max(ceo,.7);orgP.splice(q,1);continue;}
  for(let s=0;s<3;s++){orgPoint(p.path,p.s-s*.018,A);const i3=n*3;pulsePos[i3]=A[0];pulsePos[i3+1]=A[1];pulsePos[i3+2]=A[2];
   pulseA[n]=[.9,.5,.22][s]*e;n++;}}
 pulseGeo.setDrawRange(0,n);pulseGeo.attributes.position.needsUpdate=true;pulseGeo.attributes.aA.needsUpdate=true;

 renderer.render(scene,cam);
 if(!shown){shown=true;}
 op();
 requestAnimationFrame(frame);
}
addEventListener('mousemove',ev=>{tmx=ev.clientX/innerWidth-.5;tmy=ev.clientY/innerHeight-.5;});
addEventListener('deviceorientation',ev=>{if(ev.gamma!=null){tmx=ev.gamma/90;tmy=(ev.beta-45)/90;}});
document.addEventListener('visibilitychange',()=>{running=!document.hidden;if(running){last=performance.now();requestAnimationFrame(frame);}});
/* strong on the first screen and during the 11:14 PM scene; softer under long text */
let lastOp='';
function op(){if(!shown)return;const below=scrollY>innerHeight*.6,scene01=dolly>.2,dim=cfg().dim==null?1:cfg().dim;
 const v=String(+((mobile?(below?(scene01?.45:.28):.42):(below?(scene01?.75:.5):.95))*dim).toFixed(3));
 if(v!==lastOp){cv.style.opacity=v;lastOp=v;}}
cv.addEventListener('webglcontextlost',ev=>{ev.preventDefault();running=false;cv.remove();window.__mixNet=0;fallback();});
requestAnimationFrame(frame);
})();
