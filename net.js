/* Miami iX - network background (white theme). Shared by every page: sits behind the content, all the way down. */
(()=>{
if(window.__mixNet)return;window.__mixNet=1;
const st=document.createElement('style');
st.textContent='html{background:#fff}body{background:transparent!important}#net{position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;opacity:.9;transition:opacity .6s}@media (max-width:720px){#net{opacity:.35!important}}';
document.head.appendChild(st);
let cv=document.getElementById('net');
if(!cv){cv=document.createElement('canvas');cv.id='net';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);}
const x=cv.getContext('2d');
let cxF=.66,W,H,DPR,N,nodes=[],edges=[],pulses=[],t=0,mx=0,my=0,tmx=0,tmy=0;
const mobile=()=>innerWidth<760;
function build(){
 DPR=Math.min(devicePixelRatio||1,2);W=cv.offsetWidth;H=cv.offsetHeight;cv.width=W*DPR;cv.height=H*DPR;x.setTransform(DPR,0,0,DPR,0,0);
 N=mobile()?110:200;nodes=[];
 for(let i=0;i<N;i++){const u=Math.random()*2-1,a=Math.random()*Math.PI*2,r=Math.pow(Math.random(),.45),s=Math.sqrt(1-u*u);
  nodes.push({x:s*Math.cos(a)*r*1.25,y:u*r*.8,z:s*Math.sin(a)*r*1.25,hub:Math.random()<.07,ph:Math.random()*6.28});}
 edges=[];
 for(let i=0;i<N;i++){const d=[];for(let j=0;j<N;j++)if(i!==j){const a=nodes[i],b=nodes[j];d.push([j,(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2])}
  d.sort((p,q)=>p[1]-q[1]);for(let k=0;k<(nodes[i].hub?6:3);k++){const j=d[k][0];if(i<j||nodes[i].hub)edges.push([i,j])}}
 pulses=[];
}
function proj(n,rot,tilt){
 let X=n.x*Math.cos(rot)-n.z*Math.sin(rot),Z=n.x*Math.sin(rot)+n.z*Math.cos(rot),Y=n.y;
 const Y2=Y*Math.cos(tilt)-Z*Math.sin(tilt);Z=Y*Math.sin(tilt)+Z*Math.cos(tilt);
 const cam=3.1,f=Math.min(W,H)*(mobile()?1.75:1.15),p=f/(cam-Z);
 const cx=mobile()?W*.5:W*cxF,cy=H*.5;
 return{x:cx+X*p,y:cy+Y2*p,z:Z,s:p/f};
}
let running=true,paused=false;const vc=document.getElementById('vopen');
function frame(){
 t+=1/60;{const k=Math.min(1,scrollY/(innerHeight*.9));cxF+=((.66-.16*k)-cxF)*.05;}mx+=(tmx-mx)*.04;my+=(tmy-my)*.04;
 const rot=t*.06+mx*.5,tilt=.32+my*.25;
 x.clearRect(0,0,W,H);
 const P=nodes.map(n=>proj(n,rot,tilt));
 x.lineWidth=1;
 for(const [i,j] of edges){const a=P[i],b=P[j],d=(a.z+b.z)/2;x.strokeStyle=`rgba(0,0,0,${mobile()?.05+.14*((d+1.3)/2.6):.12+.2*((d+1.3)/2.6)})`;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke();}
 if(pulses.length<(mobile()?28:55)&&Math.random()<.5){const e=edges[(Math.random()*edges.length)|0];pulses.push({e,k:0,v:.006+Math.random()*.012,dir:Math.random()<.5});}
 for(let q=pulses.length-1;q>=0;q--){const p=pulses[q];p.k+=p.v;if(p.k>=1){
   const end=p.dir?p.e[0]:p.e[1];const nx=edges.filter(e=>e[0]===end||e[1]===end);
   if(Math.random()<.7&&nx.length){const e=nx[(Math.random()*nx.length)|0];p.e=e;p.dir=e[1]===end;p.k=0;nodes[end].flash=1;}else{pulses.splice(q,1);continue;}}
  const a=P[p.dir?p.e[1]:p.e[0]],b=P[p.dir?p.e[0]:p.e[1]],k=p.k;
  const px=a.x+(b.x-a.x)*k,py=a.y+(b.y-a.y)*k,tx=a.x+(b.x-a.x)*Math.max(0,k-.18),ty=a.y+(b.y-a.y)*Math.max(0,k-.18);
  const g=x.createLinearGradient(tx,ty,px,py);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.85)');
  x.strokeStyle=g;x.lineWidth=1.4;x.beginPath();x.moveTo(tx,ty);x.lineTo(px,py);x.stroke();
  x.fillStyle='#000';x.beginPath();x.arc(px,py,1.6,0,6.28);x.fill();}
 const order=P.map((p,i)=>i).sort((a,b)=>P[a].z-P[b].z);
 for(const i of order){const n=nodes[i],p=P[i],dep=(p.z+1.3)/2.6;n.flash=(n.flash||0)*.94;
  const r=(n.hub?3.2:1.4)*(.6+p.s*1.3)+n.flash*2.5;
  if(n.hub||n.flash>.05){const gr=r*(n.hub?7:5)*(1+n.flash);const g=x.createRadialGradient(p.x,p.y,0,p.x,p.y,gr);
   g.addColorStop(0,`rgba(0,0,0,${(n.hub?.22:0)+n.flash*.35})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.beginPath();x.arc(p.x,p.y,gr,0,6.28);x.fill();}
  x.fillStyle=`rgba(0,0,0,${mobile()?.25+.75*dep:.42+.58*dep})`;x.beginPath();x.arc(p.x,p.y,r,0,6.28);x.fill();
  if(n.hub){const rr=r*3+Math.sin(t*2+n.ph)*2;x.strokeStyle=`rgba(0,0,0,${.25*dep})`;x.lineWidth=1;x.beginPath();x.arc(p.x,p.y,rr,0,6.28);x.stroke();}}
 const w=(t*.18)%1,cx=mobile()?W*.5:W*cxF,cy=H*.5,R=Math.min(W,H)*.9*w;
 x.strokeStyle=`rgba(0,0,0,${.08*(1-w)})`;x.lineWidth=1;x.beginPath();x.ellipse(cx,cy,R,R*.35,0,0,6.28);x.stroke();
 /* soft fade around the hero video card: the net never touches it */
 if(vc&&!mobile()){const r=vc.getBoundingClientRect();if(r.bottom>0&&r.top<H){x.save();x.fillStyle='#fff';x.shadowColor='#fff';x.shadowBlur=70;for(let k=0;k<2;k++)x.fillRect(r.left-8,r.top-8,r.width+16,r.height+16);x.restore();}}
 if(running)requestAnimationFrame(frame);else paused=true;
}
addEventListener('mousemove',e=>{tmx=e.clientX/W-.5;tmy=e.clientY/H-.5});
addEventListener('deviceorientation',e=>{if(e.gamma!=null){tmx=e.gamma/90;tmy=(e.beta-45)/90}});
addEventListener('resize',build);build();
document.addEventListener('visibilitychange',()=>{running=!document.hidden;if(running&&paused){paused=false;requestAnimationFrame(frame);}});
/* stays visible all the way down; softer below the first screen so text keeps reading well */
const op=()=>{cv.style.opacity=scrollY>innerHeight*.6?.45:.9};addEventListener('scroll',op,{passive:true});op();
if(matchMedia('(prefers-reduced-motion: reduce)').matches){t=8;running=false;}
requestAnimationFrame(frame);
})();
