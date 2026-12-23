'use strict';
/* The live shop floor: 3D scene, movement, clients, staff and the running clock.
   Rules about money, bookings and reviews live in shop.js. */
const HOUR=28;              // real seconds per in-game hour
const OPEN=11, CLOSE=19;
const clock=t=>{const m=Math.floor((t%1)*60/5)*5;return `${Math.floor(t)}:${String(m).padStart(2,'0')}`;};
const slotStart=s=>OPEN+s*2;

/* ---------- sound, all synthesised ---------- */
const Sound=(()=>{
  let ac=null,bz=null;
  const wake=()=>{if(S.mute)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}};
  const tone=(f,at,len,vol,type='sine')=>{if(!ac||S.mute||api.quiet)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len+.05);};
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  const api={quiet:false,
    bell(){tone(1568,0,.9,.09);tone(1976,.12,1.1,.08);}, cash(){tone(988,0,.12,.08,'square');tone(1319,.09,.35,.07,'square');},
    pop(){tone(620,0,.09,.09);}, clean(){tone(880,0,.12,.06);tone(1175,.07,.2,.06);}, bad(){tone(220,0,.3,.1,'triangle');tone(165,.16,.45,.1,'triangle');},
    msg(){tone(1047,0,.1,.06);tone(1397,.1,.16,.06);},
    tune(f){if(bz)bz.frequency.value=f;},
    good(n=0){tone(784*Math.pow(1.122,Math.min(n,6)),0,.12,.06);tone(1175*Math.pow(1.122,Math.min(n,6)),.08,.22,.06);},
    buzz(on){if(on&&ac&&!S.mute){if(bz)return;const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='square';o.frequency.value=96;f.type='bandpass';f.frequency.value=720;f.Q.value=.6;g.gain.value=.022;o.connect(f).connect(g).connect(ac.destination);o.start();bz=o;}
      else if(!on&&bz){bz.stop();bz=null;}}
  };
  return api;
})();

const World=(()=>{
const T=THREE, M=Models, cv=$('world');
let R3,scene,cam,sun,hemi,glow,neonMesh,shopG=null,shadowG,door,car,ok=true;
let G=null;                  // geometry of the current premises
let people=[], messes=[], boxes=[], me=null, sig='', fast=false, zoom=1, time=0, carry=0, resign=0, saveIn=5, pedIn=1, carIn=4;
const joy={on:false,x:0,y:0}, keys={};

/* ---------- scene ---------- */
function init(){
  try{R3=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});}catch(e){ok=false;$('hint').textContent='This device cannot show 3D graphics (WebGL is off).';return;}
  R3.setPixelRatio(Math.min(2,devicePixelRatio||1));R3.shadowMap.enabled=true;R3.shadowMap.type=T.PCFSoftShadowMap;R3.toneMapping=T.ACESFilmicToneMapping;R3.toneMappingExposure=1.12;
  scene=new T.Scene();scene.background=new T.Color('#17161a');
  cam=new T.PerspectiveCamera(40,1,.5,90);
  hemi=new T.HemisphereLight('#fff4e6','#8a7a6a',2.1);scene.add(hemi);
  sun=new T.DirectionalLight('#ffe9c8',2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;
  const c=sun.shadow.camera;c.left=-11;c.right=11;c.top=12;c.bottom=-12;c.near=1;c.far=45;scene.add(sun,sun.target);
  arrow=new T.Group();{const m=M.mat('#ffcf6b',.4,0,.9);M.add(arrow,new T.ConeGeometry(.2,.34,4),m,0,0,0,Math.PI);M.add(arrow,M.cyl(.07,.07,.26,8),m,0,.28,0);arrow.traverse(o=>o.castShadow=false);arrow.visible=false;scene.add(arrow);}
  glow=new T.PointLight('#ff6a4d',0,9,1.6);scene.add(glow);
  me=actor('me',{root:new T.Group()});dressMe();
}
function dressMe(){ // rebuild your artist after a change of look
  scene.remove(me.p.root);me.p.dispose?.();me.p=M.person({...S.me,body:S.me.body||'m',build:+(S.me.build??.25),face:+(S.me.face??1),seed:4,tall:1,pants:'#39455a',sleeves:false,ink:true,gloves:true});scene.add(me.p.root);
  const ring=new T.Mesh(new T.RingGeometry(.32,.385,32),new T.MeshBasicMaterial({color:'#ffcf6b',transparent:true,opacity:.85}));ring.rotation.x=-Math.PI/2;ring.position.y=.02;me.p.root.add(ring);
  me.box=M.deliveryBox();me.box.position.set(0,.98,.42);me.box.visible=carry>0;me.p.root.add(me.box);me.sig=JSON.stringify(S.me);if(me.tray){me.tray=null;hold(me.trayFor);}
}
const actor=(kind,p,o={})=>{scene.add(p.root);return Object.assign({kind,p,x:0,z:0,ry:0,path:[],st:'',spd:1.75,pose:'idle'},o);};

function layoutFor(tier){
  const W=[7,7.4,7.8][tier], D=[9.8,12.8,15.8][tier], F=D/2, st=[];
  for(let i=0;i<PLACES_TO_RENT[tier].chairs;i++){const s=i%2?1:-1,cz=-F+1.95+(i>>1)*3;st.push({s,cx:s*(W/2-1.55),cz,ax:s*(W/2-2.42),az:cz});}
  return {tier,W,D,F,st,deskX:W/2-1.75,deskZ:F-2.3,shelf:{x:W/2-.3,z:F-4.1},sink:{x:-W/2+.36,z:F-4.35},
    counter:[0,1,2].map(i=>({x:W/2-2.4+i*.75,z:F-1.5})),
    seats:[...[0,1,2].map(i=>({x:-W/2+.68,z:F-2.75+i*.74,sit:1})),{x:-W/2+1.9,z:F-3.2},{x:-W/2+1.95,z:F-.55},{x:-1.2,z:F-3.6}],
    drop:{x:1.15,z:F-.5},obs:[]};
}
let paveM,roadM;const flash={};const surf={};
const FL={oak:()=>M.texMat(M.planks(28,22,38),1024,1024,1,1,.62),dark:()=>M.texMat(M.planks(20,20,22),1024,1024,1,1,.5),pale:()=>M.texMat(M.planks(34,22,62),1024,1024,1,1,.7),checker:()=>M.texMat(M.checker,512,512,1,1,.4),concrete:()=>M.texMat(M.concrete(48),512,512,1,1,.6)};
const BK={brick:()=>M.texMat(M.bricks,512,512,1,1,.95),tile:()=>M.texMat(M.tiles,512,512,1,1,.35),concrete:()=>M.texMat(M.concrete(38),512,512,1,1,.9),graffiti:()=>M.texMat(M.graffiti,1024,512,1,1,.9),plaster:()=>M.texMat(M.concrete(84),512,512,1,1,.95),panel:()=>M.texMat(M.panels,512,512,1,1,.7)};
const RUG=c=>()=>M.texMat((g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);g.strokeStyle='#d9b26a';g.lineWidth=8;g.strokeRect(18,18,w-36,h-36);g.lineWidth=3;g.strokeRect(34,34,w-68,h-68);for(let i=0;i<5;i++){g.beginPath();const y=h*(i+1)/6;g.moveTo(w/2,y-26);g.lineTo(w/2+40,y);g.lineTo(w/2,y+26);g.lineTo(w/2-40,y);g.closePath();g.stroke();}},256,512,1,1,.98);
const surface=(k,f)=>surf[k]||(surf[k]=f());
const shade=(c,k)=>'#'+new T.Color(c).multiplyScalar(k).getHexString();
function build(){
  sig=signature();
  if(shopG){scene.remove(shopG);shopG.traverse(o=>{if(o.userData.own)o.geometry.dispose();if(o.userData.neon)o.material.map.dispose();});}
  G=layoutFor(S.prem);const{W,D,F}=G, L=S.look, g=new T.Group(), ob=(x0,x1,z0,z1)=>G.obs.push([x0,x1,z0,z1]);
  if(!paveM){paveM=M.texMat(M.paving,256,256,1,1,.95);roadM=M.texMat(M.asphalt,512,512,1,1,.95);}
  const planksM=surface('f'+L.floor,FL[L.floor]), brickM=surface('b'+L.back,BK[L.back]), rugM=surface('r'+L.rug,RUG(L.rug));
  const live=new T.Group();
  const plane=(w,h,m,x,y,z,rep,wall)=>{const q=new T.PlaneGeometry(w,h);if(rep){const uv=q.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/rep,uv.getY(i)*h/rep);}const o=new T.Mesh(q,m);o.position.set(x,y,z);if(!wall)o.rotation.x=-Math.PI/2;else o.rotation.y=wall===1?0:wall;o.receiveShadow=true;o.userData.own=true;live.add(o);return o;};
  // ground, street
  plane(70,60,M.mat('#211f22',1),0,-.06,0);plane(W,D,planksM,0,0,0,3);plane(44,2.7,paveM,0,-.012,F+1.4,1.35);plane(44,5.6,roadM,0,-.05,F+5.6,5);plane(44,2.4,paveM,0,-.012,F+9.6,1.35);
  M.box(g,44,.12,.14,M.mat('#a9a59e',.9),0,-.03,F+2.8,0,.02);for(let i=-7;i<8;i++)M.box(g,1.3,.01,.1,M.mat('#d8d2c0',.9),i*2.9,-.043,F+5.6,0,.004);
  M.tree(g,-W/2-.6,F+2.2);M.tree(g,W/2+2.4,F+2.2);
  // neighbours
  for(const s of[-1,1])M.box(g,9,2.2,D,M.mat(s<0?'#4a3b35':'#39434a',.95),s*(W/2+4.75),1.04,0,0,.05);
  // walls
  const H=2.5, wall=M.mat(shade(L.wall,.72),.92), trim=M.mat('#d9c9a8',.7), topM=M.mat('#1b1a1c',.9);
  plane(W,H,brickM,0,H/2,-F+.002,L.back==='graffiti'?3.5:1.6,1);
  for(const s of[-1,1]){plane(D,H,M.mat(L.wall,.95),s*(W/2-.002),H/2,0,0,-s*Math.PI/2);M.box(g,.05,.1,D,trim,s*(W/2-.03),1.12,0,0,.01);M.box(g,.04,.14,D,topM,s*(W/2-.02),.07,0,0,.01);M.box(g,.22,H,D+.22,topM,s*(W/2+.11),H/2,0,0,.02);}
  M.box(g,W+.4,H,.2,topM,0,H/2,-F-.1,0,.02);
  const half=W/2-.7;for(const s of[-1,1]){M.box(g,half,.55,.16,wall,s*(.7+half/2),.27,F,0,.02);M.box(g,half,.06,.22,trim,s*(.7+half/2),.57,F,0,.015);for(const x of[.74,W/2-.06])M.box(g,.09,1.5,.12,topM,s*x,.75,F,0,.015);ob(...(s<0?[-W/2,-.7]:[.7,W/2]),F-.12,F+.12);
    const gm=plane(half,.9,new T.MeshStandardMaterial({color:'#a9d0d8',transparent:true,opacity:.16,roughness:.1}),s*(.7+half/2),1.03,F,0,1);gm.receiveShadow=false;}
  door=new T.Group();door.position.set(-.66,0,F);M.box(door,1.28,.1,.06,topM,.66,.06,0,0,.01);M.box(door,1.28,.08,.06,topM,.66,1.46,0,0,.01);for(const x of[.05,1.27])M.box(door,.08,1.46,.06,topM,x,.75,0,0,.01);M.box(door,1.2,.5,.03,M.mat(L.seat,.6),.66,.35,0,0,.01);M.box(door,.05,.24,.1,M.mat('#c9a14a',.3,.8),1.14,.85,0,0,.01);live.add(door);
  M.box(g,1.5,.02,.75,M.mat('#3b3430',1),0,.012,F-.6,0,.006);
  // art on the walls: flash designs, and your own pieces on the back wall
  const flashTex=[...S.custom.filter(d=>!d.gone),...DESIGNS].slice(0,2*Math.floor((D-3.4)/.95)).map(d=>flash[d.id]||(flash[d.id]=M.canvasTex(200,200,(c)=>{c.fillStyle='#eadfc8';c.fillRect(0,0,200,200);const q=document.createElement('canvas');thumb(q,d);c.drawImage(q,14,14,172,172);})));
  flashTex.forEach((t,i)=>{const s=i%2?1:-1,f=M.frame(t,.46,.46);f.position.set(s*(W/2-.05),1.75,-F+.9+(i>>1)*.95+(i%2)*.2);f.rotation.y=-s*Math.PI/2;live.add(f);});
  S.folio.slice(0,8).forEach((f,i)=>{const im=new Image(), t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;im.onload=()=>t.needsUpdate=true;im.src=f.img;const o=M.frame(t,.5,.5);o.position.set((i%4-1.5)*.68,1.12-.6*(i>>2),-F+.04);live.add(o);});
  neonMesh=M.neon(S.name||' ',4.2,1.05,L.neon,SIGNS[S.sign]);neonMesh.userData.neon=true;glow.color.set(L.neon);neonMesh.position.set(0,1.92,-F+.1);live.add(neonMesh);M.box(g,4.1,.92,.05,M.mat('#17161a',.7),0,1.92,-F+.04,0,.02);glow.position.set(0,1.9,-F+1);
  if(S.own.sign){const n=M.neon('TATTOO',2.4,.7,L.neon,SIGNS.block);n.userData.neon=true;n.position.set(W/2-1.6,1.15,F+.1);n.rotation.x=-.35;live.add(n);}
  // stations
  G.st.forEach((q,i)=>{
    if(i<S.chairs){M.tattooChair(g,q.cx,q.cz,S.own.chair,L.seat);M.cart(g,q.cx+q.s*.95,q.cz-.1);if(S.own.lamp)M.lampStand(g,q.cx+q.s*.85,q.cz-.95,q.s);ob(q.cx-.42,q.cx+.42,q.cz-1,q.cz+1);
      {const mt=M.add(g,M.cyl(1.22,1.22,.012,40),M.mat(i?shade(L.wall,.8):L.rug,1),q.cx-q.s*.15,.007,q.cz);mt.scale.z=1.1;}}
    else{const m=M.mat('#ffcf6b',.8,0,.35);for(const a of[-1,1]){M.box(g,1.3,.01,.05,m,q.cx,.01,q.cz+.95*a,0,.004);M.box(g,.05,.01,1.95,m,q.cx+.63*a,.01,q.cz,0,.004);}}
  });
  G.wrap=M.wrap();G.wrap.position.set(G.st[0].cx,0,G.st[0].cz);live.add(G.wrap);
  G.stools=G.st.slice(0,S.chairs).map(q=>{const o=new T.Group();M.stool(o,0,0);const m=M.merge(o);m.position.set(q.ax,0,q.az);live.add(m);return m;});
  // front of house
  const dk=G.deskX;M.desk(g,dk,G.deskZ,2.3);ob(dk-1.2,dk+1.2,G.deskZ-.36,G.deskZ+.36);
  M.sofa(g,-W/2+.52,F-2.01,S.own.lounge,L.sofa);ob(-W/2,-W/2+.98,F-3.4,F-.65);
  plane(1.5,2.5,rugM,-W/2+1.75,.009,F-2);M.table(g,-W/2+1.7,F-2);ob(-W/2+1.42,-W/2+1.98,F-2.48,F-1.52);
  M.shelf(g,G.shelf.x,G.shelf.z,1,S.stock);ob(W/2-.55,W/2,G.shelf.z-.8,G.shelf.z+.8);
  M.sink(g,G.sink.x,G.sink.z,-1,S.own.auto);ob(-W/2,-W/2+.68,G.sink.z-.7,G.sink.z+.7);
  M.plant(g,W/2-.4,F-.45,1.1);ob(W/2-.75,W/2,F-.8,F-.1);ob(1.4,2.1,-F,-F+.65);if(S.own.lounge){M.plant(g,-W/2+.35,F-.35,1.2);M.plant(g,-1.6,-F+.4,1.3);}M.plant(g,1.75,-F+.35,1);
  G.base=G.obs.length;
  for(const d of S.decor)if(!d.stored&&d.id!==placing?.id){const q=new T.Group();M.decor[d.k](q);q.position.set(d.x,0,d.z);q.rotation.y=d.r*Math.PI/2;g.add(q);ob(...foot(d));}
  const fixed=M.merge(g);G.live=fixed.userData.live;shopG=new T.Group();shopG.add(fixed,live);scene.add(shopG);
  sun.position.set(6,15,F+4);sun.target.position.set(0,0,0);
}
// floor rectangle of a decoration; quarter turns swap its sides
const foot=d=>{const k=DECOR[d.k],w=(d.r%2?k.d:k.w)/2,h=(d.r%2?k.w:k.d)/2;return[d.x-w,d.x+w,d.z-h,d.z+h];};
function fits(d){
  const[a,b,c,e]=foot(d), over=(q,w,s,t)=>a<w&&b>q&&c<t&&e>s;
  if(a<-G.W/2+.03||b>G.W/2-.03||c<-G.F+.05||e>G.F-.15||over(-.5,.5,-99,99))return false;       // walls and the walkway
  if(G.obs.slice(0,G.base).some(o=>over(...o)))return false;
  if(G.st.some(q=>over(Math.min(q.ax-q.s*.3,q.cx+q.s*1.25),Math.max(q.ax-q.s*.3,q.cx+q.s*1.25),q.cz-1.15,q.cz+1.2)))return false;
  if([...G.seats,...G.counter,{x:G.shelf.x-.6,z:G.shelf.z},{x:G.drop.x+.4,z:G.drop.z},{x:G.deskX,z:G.deskZ-.7}].some(p=>over(p.x-.22,p.x+.22,p.z-.22,p.z+.22)))return false;
  if([where.sink(),{x:G.shelf.x-.62,z:G.shelf.z},{x:G.deskX+.6,z:G.deskZ-.72}].some(p=>over(Math.min(0,p.x),Math.max(0,p.x),p.z-.25,p.z+.25)))return false;   // keep the way to the sink, shelf and desk open
  return !S.decor.some(o=>o.id!==d.id&&!o.stored&&over(...foot(o)));
}
function findSpot(d){const zs=[];for(let z=G.F-.4;z>-G.F;z-=.2)zs.push(z);zs.sort((a,b)=>Math.abs(a-G.F+5)-Math.abs(b-G.F+5)); // start mid-room, where it is easy to see
  for(let r=0;r<2;r++)for(const z of zs)for(let x=G.W/2;x>=0;x-=.1)for(const s of[1,-1]){const t={...d,x:x*s,z,r:r?1:0};if(fits(t))return t;}return null;}
let placing=null, ghost=null, pad=null;
function startPlace(d){placing=d;build();ghost=new T.Group();M.decor[d.k](ghost);pad=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,opacity:.45,depthWrite:false}));pad.rotation.x=-Math.PI/2;scene.add(ghost,pad);movePlace();}
function movePlace(){const[a,b,c,e]=foot(placing);ghost.position.set(placing.x,0,placing.z);ghost.rotation.y=placing.r*Math.PI/2;pad.position.set(placing.x,.03,placing.z);pad.scale.set(b-a+.08,e-c+.08,1);const good=fits(placing);pad.material.color.set(good?'#6fe08a':'#ff5a4a');return good;}
function endPlace(){scene.remove(ghost,pad);placing=ghost=pad=null;build();}
const signature=()=>JSON.stringify([S.name,S.custom.map(d=>d.id+(d.gone||'')),S.sign,S.look,S.decor,S.prem,S.chairs,S.own,S.folio.length&&S.folio[0].id,S.folio.length,Object.values(S.stock).map(v=>Math.min(10,Math.ceil(v/2)))]);

/* ---------- moving about ---------- */
// Walk along the middle aisle, which is always clear.
function route(a,x,z){const out=[];if(Math.abs(a.z-z)>.5||Math.abs(a.x-x)>3){if(Math.abs(a.x)>.35)out.push({x:0,z:a.z});out.push({x:0,z});}out.push({x,z});a.path=out;}
function stepPath(a,dt){
  if(!a.path.length)return true;const n=a.path[0],dx=n.x-a.x,dz=n.z-a.z,d=Math.hypot(dx,dz);
  // speed up, slow down for the last step, and round off corners
  const last=a.path.length===1;a.pace=Math.min(1,(a.pace||.25)+dt*3.2);const v=a.spd*(a.mood<0?1.12:1)*Math.min(a.pace,last?Math.max(.3,d/.45):1)*dt;
  if(a!==me&&!last&&d<.28){a.path.shift();return false;}
  if(d<=v){a.x=n.x;a.z=n.z;a.path.shift();if(!a.path.length)a.pace=0;return !a.path.length;}
  a.x+=dx/d*v;a.z+=dz/d*v;a.face=Math.atan2(dx,dz);return false;
}
function hits(x,z){const r=.24;if(z<G.F&&Math.abs(x)>G.W/2-r)return true;if(z<-G.F+r||z>G.F+2.6||Math.abs(x)>9)return true;return G.obs.some(o=>x>o[0]-r&&x<o[1]+r&&z>o[2]-r&&z<o[3]+r);}
function movePlayer(dt){
  let x=joy.x+(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0), z=joy.y+(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  const l=Math.hypot(x,z);me.moving=false;
  if(l>.12){me.path=[];me.pace=Math.min(1,(me.pace||.3)+dt*4.5);const v=3.1*me.pace*dt*Math.min(1,l)/l,nx=me.x+x*v,nz=me.z+z*v;me.face=Math.atan2(x,z);if(!hits(nx,me.z))me.x=nx;if(!hits(me.x,nz))me.z=nz;me.moving=true;}
  else if(me.path.length){me.spd=3.1;const px=me.x,pz=me.z;stepPath(me,dt);if(hits(me.x,me.z)&&!hits(px,pz)){me.x=px;me.z=pz;me.path=[];}else me.moving=true;}
  else me.pace=0;
}

/* ---------- clients ---------- */
const clients=()=>people.filter(a=>a.kind==='client');
const inside=()=>clients().filter(c=>c.st!=='leave');
const station=id=>G.st[id===0?0:1+S.staff.findIndex(s=>s.id===id)];
const staffer=id=>people.find(a=>a.kind==='staff'&&a.id===id);
// clients dress so the spot they want tattooed is easy to reach; for ribs, chest and back the top comes off in the chair
const WEAR={shoulder:'tank',calf:'shorts',ankle:'shorts'};
const look=l=>{const part=PARTS[l.part].name;const q={...People.look(l.id*7.3+l.name.length,People.bodyOf(l.name),l.tone),seed:l.id,outfit:WEAR[part]||'tee'};if(part==='upper back'&&(q.style==='long'||q.style==='tail'))q.style='bun';return q;};
// how they sit in the chair, for the close-up while you work
const clientLook=c=>({...look(c.lead),outfit:c.p.outfit||'tee'});
const BARE=['ribs','chest','upper back'], AT={'upper back':'back'};
// draw the finished piece (or the purple stencil it starts as) on the client's skin
function inkOn(c,stencil,stars=5){
  const l=c.lead,d=design(l.d),part=PARTS[l.part].name,s=(c.near||1)<0?'A':'B',off=Math.max(0,3.5-stars);
  c.p.tattoo([{at:(AT[part]||part)+s,size:{forearm:.10,shoulder:.10,calf:.12,ankle:.085,ribs:.15,chest:.13,'upper back':.14}[part]*(SIZES[c.prep?.stencil]?.k||1),turn:(PLACES[l.place]?.a||0)*Math.PI/180+off*.12*(l.id%2?1:-1),alpha:stencil?.55:.92,draw:g=>{if(off&&!stencil)g.transform(1,off*.07,off*-.09,1-off*.06,0,0);People.ink(g,d,stencil?'#4b32a0':colour(l));}}]);
}
const workHours=p=>p.len*2-(p.artist===0?.9:.5);   // your own set-up happens on the floor, so the chair time is shorter
function comeIn(lead,appt,from){
  const c=actor('client',from?from.p:M.person(look(lead)),{lead,appt,st:'in',left:1,mood:0});
  if(from){c.x=from.x;c.z=from.z;}else{c.x=pick([-10,10]);c.z=G.F+1.3;}
  people.push(c);toSpot(c);return c;
}
function toSpot(c){
  const spots=c.appt?G.seats:G.counter, used=clients().filter(o=>o!==c&&o.spot&&!!o.appt===!!c.appt).map(o=>o.spot);
  c.spot=spots.find(s=>!used.includes(s))||spots[spots.length-1];route(c,c.spot.x,c.spot.z);c.st='in';
}
function leave(c,mood){if(BARE.includes(c.part))c.p.dress(c.p.street||'tee');c.st='leave';c.mood=mood||0;c.spot=null;c.pose='idle';if(c.mood)c.react=1.5;if(c.mood<0)burst('puff',c.x,1.9,c.z,6);if(c.onChair){glide(c);const q=c.onChair;c.x=q.ax;c.z=q.az+.7;c.onChair=null;}route(c,0,G.F+1.3);c.path.push({x:c.x<0?-11:11,z:G.F+1.3});}
function toChair(c){const q=station(c.appt.artist);c.st='toChair';c.spot=null;route(c,q.ax,q.az+.75);}
function seatNow(c){glide(c);const q=station(c.appt.artist);c.part=PARTS[c.lead.part].name;c.near=c.part==='upper back'?q.s:-q.s;c.nerve=c.lead.nerve/Math.max(1,NERVE.length-1);c.onChair=q;c.x=q.cx;c.z=q.cz;c.face=c.part==='upper back'?Math.PI:0;c.st='chair';c.path=[];c.p.street=c.p.outfit;if(c.appt.artist===0){c.cleanSeat=S.wiped;S.wiped=false;}
  if(BARE.includes(c.part))c.p.dress('bare');else if(WEAR[c.part])c.p.dress(c.p.outfit==='shorts'&&c.part==='shoulder'?'tank':WEAR[c.part]);else if(['long','smart','suit','work'].includes(c.p.outfit))c.p.dress('tee');}
const waitingFor=id=>clients().filter(c=>c.appt&&c.appt.artist===id&&(c.st==='wait'||c.st==='in')).sort((a,b)=>a.appt.slot-b.appt.slot);
const chairTaken=id=>clients().some(c=>c.appt&&c.appt.artist===id&&(c.st==='toChair'||c.st==='chair'||c.st==='work'));
const artistBusy=id=>chairTaken(id)||waitingFor(id).length>0;

function stepClient(c,h,dt){
  const p=c.appt;c.inked=c.st==='work';
  if(c.react>0){c.react-=dt;return;}
  if(p&&!S.appts.includes(p)&&c.st!=='leave')return leave(c);          // their artist left the shop
  if(c.st==='in'){if(stepPath(c,dt)){c.st='wait';if(c.spot.sit){glide(c);c.pose='sit';c.face=Math.PI/2;}else{c.pose='idle';c.face=c.appt?0:Math.PI;}}}
  if((c.st==='in'||c.st==='wait')&&(!p||S.t>=slotStart(p.slot))||(c.st==='chair'&&p.artist===0&&!c.held)){
    const secs=(p?1.9:1.25)*(S.own.lounge?1.4:1)*(c.st==='chair'?2:p&&c.prep?.heard&&p.artist===0?1.6:1)*(me.st==='work'?1.8:1);   // people wait longer when they can see you getting ready for them
    if(!teaching())c.left-=h/secs/(1+decorCount()*.03);
    if(c.left<=0){Sound.bad();if(p)gaveUp(p);else note(`${c.lead.name} got tired of waiting at the counter.`);leave(c,-1);return;}
  }
  if(c.st==='toChair'&&stepPath(c,dt))seatNow(c);
  if(c.st==='leave'&&stepPath(c,dt))c.gone=true;
}
function payUp(c,result){
  const p=c.appt,r=finish(p,artist(p.artist),result);if(result?.art&&c.p.wearInk){c.p.tattoo([]);c.p.wearInk(result.art);}else inkOn(c,false,r.stars);
  floatText(c.x,1.7,c.z,`+${usd(r.total)}`,'good');floatText(c.x,2.3,c.z,starStr(r.stars),'stars');if(r.stars===1)floatText(c.x,2.8,c.z,pick(['What is THIS?!','I want my money back!','Is that supposed to be a tattoo?']),'bad');r.stars===1?Sound.bad():Sound.cash();burst('coin',c.x,1.3,c.z,Math.min(16,6+r.total/40|0));if(r.stars===5)burst('love',c.x,1.8,c.z,6);leave(c,r.stars>3?1:r.stars<3?-1:0);syncMess();save();
}

/* ---------- staff ---------- */
const drop=a=>{scene.remove(a.p.root);a.p.dispose?.();};
const staffLook=(id,name)=>{const n=id*13;name=name||S.staff.find(a=>a.id===id)?.name||'';return{...People.look(id*3.7+1,People.bodyOf(name),TONES[n%6]),seed:id,outfit:n%3?'tee':'tank',shirt:pick2(n,['#24262b','#2f3338','#5a2f2f','#c9bfae']),apron:n%2?M.CLOTH[n%9]:0,ink:true,gloves:true};};
const pick2=(n,a)=>a[n%a.length];
function syncStaff(){
  const want=[...S.staff.map(a=>['staff',a.id]),...(S.help.desk?[['desk',-1]]:[]),...(S.help.cleaner?[['cleaner',-2]]:[]),...(S.help.helper?[['helper',-3]]:[])];
  people=people.filter(a=>{if(!['staff','desk','cleaner','helper'].includes(a.kind)||want.some(w=>w[0]===a.kind&&w[1]===a.id))return true;drop(a);return false;});
  for(const[k,id]of want){if(people.some(a=>a.kind===k&&a.id===id))continue;
    const p=M.person(k==='staff'?staffLook(id):k==='desk'?{...People.look(21,'f',TONES[1]),seed:21,style:'bun',hair:'#3b2417',outfit:'smart',shirt:'#c08f3f',pants:'#28303c'}:k==='helper'?{...People.look(47,'f',TONES[2]),seed:47,style:'tail',hair:'#7a3b2a',outfit:'tee',shirt:'#3f6b5c',pants:'#2c3440',apron:M.CLOTH[3],gloves:true}:{...People.look(33,'m',TONES[4]),seed:33,style:'curly',hair:'#1d1714',outfit:'work',shirt:'#d8d4cb',pants:'#4c678f',gloves:true});
    const a=actor(k,p,{id,z:G.F+1});
    people.push(a);}
}
const homeOf=a=>{if(a.kind==='staff'){const q=station(a.id);return{x:q.ax-q.s*.12,z:q.az+.95};}return a.kind==='desk'?{x:G.deskX-.1,z:G.deskZ-.75}:a.kind==='helper'?{x:G.st[0].ax-G.st[0].s*.5,z:G.st[0].az+1.5}:{x:-1.3,z:G.F-4.6};};
function goHome(a,dt){const q=homeOf(a);if(Math.hypot(a.x-q.x,a.z-q.z)>.15&&!a.path.length)route(a,q.x,q.z);if(stepPath(a,dt)&&!a.path.length)a.face=a.kind==='desk'?0:a.kind==='staff'?-station(a.id).s*Math.PI/2:0;}
function stepStaff(a,h,dt){
  if(a.kind==='staff'){
    const q=station(a.id);if(!q)return;
    if(a.job){a.x=q.ax;a.z=q.az;a.face=q.s*Math.PI/2;a.pose='work';a.prog+=h/workHours(a.job.appt);if(a.prog>=1){const c=a.job;a.job=null;glide(a);a.pose='idle';payUp(c);}return;}
    goHome(a,dt);
    const c=clients().find(c=>c.st==='chair'&&c.appt.artist===a.id);
    if(c){glide(a);a.job=c;inkOn(c,true);c.st='work';a.prog=0;a.path=[];return;}
    if(!chairTaken(a.id)){const w=waitingFor(a.id).find(c=>c.st==='wait');if(w)toChair(w);}
  }else if(a.kind==='desk'){
    goHome(a,dt);
    const w=clients().find(c=>!c.appt&&c.st==='wait'&&c.left<.85);
    if(w){const st=design(w.lead.d).style,f=S.staff.filter(s=>!artistBusy(s.id)&&!soon(s.id)).sort((x,y)=>y.skill[st]-x.skill[st])[0];if(f){assign(w,f.id);floatText(a.x,2,a.z,'This way!');}}
  }else if(a.kind==='helper')stepHelper(a,dt);
  else{
    const m=messes[0];
    if(m){if(a.goal!==m){a.goal=m;route(a,m.x,m.z);}if(stepPath(a,dt)){a.pose='mop';m.p-=dt/2.6;if(m.p<=0){a.pose='idle';wipe(m);}}else a.pose='idle';}else{a.pose='idle';goHome(a,dt);}
  }
}

/* ---------- getting ready: chair, tray, stencil, hands ---------- */
// whose set-up you are working on: the client in your chair, otherwise the next one waiting for you
const mine=()=>clients().filter(c=>c.appt&&c.appt.artist===0&&['chair','toChair','wait','in'].includes(c.st)).sort((a,b)=>['chair','toChair','wait','in'].indexOf(a.st)-['chair','toChair','wait','in'].indexOf(b.st)||a.appt.slot-b.appt.slot)[0];
const seat0=()=>clients().some(c=>c.appt&&c.appt.artist===0&&['toChair','chair','work'].includes(c.st));
const where={chair:()=>({x:G.st[0].ax,z:G.st[0].az+.5}),shelf:()=>S.own.trolley?where.chair():{x:G.shelf.x-.62,z:G.shelf.z},desk:()=>S.own.trolley?where.chair():{x:G.deskX+.6,z:G.deskZ-.72},sink:()=>({x:G.sink.x+.62,z:G.sink.z+.28})};
let doing=null;              // a job with your hands: {pose,label,t,d,end}
const dirty=()=>{if(S.washed&&mine())floatText(me.x,2.2,me.z,'Hands dirty again','bad');S.washed=false;};
function work(pose,label,d,at,face,end){glide(me);Object.assign(me,at,{path:[],face,pose});doing={pose,label,t:0,d,end};Sound.pop();}
function handsOn(dt){if(!doing)return;if(me.moving||me.st==='work'){doing=null;return;}doing.t+=dt;me.pose=doing.pose;if(doing.t>=doing.d){const f=doing.end;doing=null;me.pose='idle';f();save();}}
const washUp=()=>work('wash','Washing hands',1.7,where.sink(),-Math.PI/2,()=>{S.washed=true;floatText(me.x,2.2,me.z,'Clean hands','good');burst('spark',me.x-.4,1.1,me.z,8);Sound.clean();});
const wipeDown=()=>work('wipe','Wiping the chair',2,where.chair(),G.st[0].s*Math.PI/2,()=>{if(seat0())return;dirty();S.wiped=true;floatText(G.st[0].cx,1.5,G.st[0].cz,'Clean and wrapped','good');burst('spark',G.st[0].cx,.8,G.st[0].cz,10);Sound.clean();});
function hold(c){ // the tray in your hands, until you put it down at the chair
  if(me.tray){me.p.root.remove(me.tray);me.tray=null;}if(!c||!c.prep?.tray||c.prep.down)return;me.tray=M.tray(COLOURS[c.prep.tray.col].c,c.prep.stencil!==undefined);me.tray.position.set(0,1.03,.42);me.p.root.add(me.tray);me.trayFor=c;}
const packTray=c=>Prep.tray(c,()=>{c.prep.down=S.own.trolley;hold(c);floatText(me.x,2.2,me.z,'Tray packed','good');Sound.pop();});
const printIt=c=>Prep.stencil(c,()=>{hold(c);floatText(me.x,2.2,me.z,'Stencil printed','good');Sound.pop();});
function prepOptions(a){
  const c=mine(),q=c&&c.prep,k=where.chair(),s=where.sink();
  if(!S.wiped&&!seat0())a(k.x,k.z,1.3,'Wipe down your chair',wipeDown,1.5);
  if(!S.washed)a(s.x,s.z,1,'Wash your hands',washUp,q?.heard?2.3:1);   // the sofa is close by: at the sink, washing comes first
  if(c&&!q?.heard&&(c.st==='wait'||c.st==='in'&&c.z<G.F-.3))a(c.x,c.z,2.2,`Ask what ${c.lead.name} wants`,()=>Prep.order(c),2);
  if(!q?.heard)return;const f=where.shelf(),d=where.desk();
  a(f.x,f.z,1.2,q.tray?'Change the tray':`Pack the tray for ${c.lead.name}`,()=>packTray(c),q.tray?-1:1.4);
  a(d.x,d.z,1.2,q.stencil!==undefined?'Print another stencil':`Print ${c.lead.name}’s stencil`,()=>printIt(c),q.stencil!==undefined?-1:1.3);
}
// what is still to do, in a sensible order (washing last, because the other jobs dirty your hands)
function steps(c){const q=c.prep||{},sat=c.st==='chair'||c.st==='toChair';return [['Chair','chair',sat?c.cleanSeat??S.wiped:S.wiped,sat],['Tray','shelf',!!q.tray],['Stencil','desk',q.stencil!==undefined],['Hands','sink',S.washed]];}
let chipsWas='';
function chips(){
  const c=mine(),e=$('prep'),show=c&&c.prep?.heard&&me.st!=='work'&&!view3,h=show?steps(c).map(([n,w,ok,shut])=>`<button data-go2="${w}" class="${ok?'ok':shut?'no':''}" ${ok||shut?'disabled':''}>${ok?'✓ ':shut?'✕ ':''}${n}</button>`).join(''):'';
  if(h===chipsWas)return;chipsWas=h;e.innerHTML=h;e.hidden=!h;on('go2',w=>{const p=where[w]();doing=null;route(me,p.x,p.z);},e);
}
function prepHint(c,at){ // null when there is nothing left to get ready
  const n=c.lead.name,q=c.prep||{};
  if(!q.heard){if(c.st!=='wait'&&c.z>G.F-.3)return `${n} is on the way in.`;at(c.x,c.z);return `${n} is here for you. Ask what they want.`;}
  const next=steps(c).find(x=>!x[2]&&!x[3]);if(!next)return null;const p=where[next[1]]();at(p.x,p.z,next[1]==='chair'?1.6:2.1);
  return {chair:`Wipe down your chair before ${n} sits in it.`,shelf:`Pack the tray for ${n}${S.own.trolley?' at your trolley':' at the shelf'}.`,desk:`Print ${n}’s stencil${S.own.trolley?' at your trolley':' at the desk'}.`,sink:'Last thing: wash your hands at the sink.'}[next[1]];
}
function stepHelper(a,dt){
  const c=mine(),q=c&&c.prep,j=a.task;
  if(j){if(!j.on()){a.task=null;a.pose='idle';return;}if(a.path.length){stepPath(a,dt);return;}a.pose=j.pose;a.face=j.face;j.t-=dt;if(j.t<=0){a.task=null;a.pose='idle';j.end();}return;}
  const go=(p,pose,face,t,on,end)=>{a.task={pose,face,t,on,end};a.pose='idle';route(a,p.x,p.z);};
  if(!S.wiped&&!seat0()&&doing?.pose!=='wipe')go(where.chair(),'wipe',G.st[0].s*Math.PI/2,2.4,()=>!S.wiped&&!seat0(),()=>{S.wiped=true;floatText(G.st[0].cx,1.5,G.st[0].cz,'Clean and wrapped','good');});
  else if(q?.heard&&!q.tray)go(where.shelf(),'idle',Math.PI/2,1.6,()=>clients().includes(c)&&!q.tray,()=>{q.tray=Prep.packFor(c.lead);q.down=true;floatText(a.x,2.1,a.z,'Tray packed','good');});
  else if(q?.heard&&q.stencil===undefined)go(where.desk(),'idle',0,1.6,()=>clients().includes(c)&&q.stencil===undefined,()=>{q.stencil=Prep.sizeOf(c.lead);floatText(a.x,2.1,a.z,'Stencil printed','good');});
  else goHome(a,dt);
}
const soon=id=>S.appts.some(p=>p.artist===id&&p.day===S.day&&!p.done&&slotStart(p.slot)>S.t-.2&&slotStart(p.slot)<S.t+1);
function assign(c,id){c.appt=walkInAppt(c.lead,id);c.left=1;toSpot(c);save();}

/* ---------- mess and deliveries ---------- */
function syncMess(){
  const n=Math.min(12,Math.floor((100-S.clean)/7));
  while(messes.length>n)scene.remove(messes.pop().g);
  let guard=0;while(messes.length<n&&guard++<300){const x=rnd(-G.W/2+.6,G.W/2-.6),z=rnd(-G.F+.7,G.F-.8);if(hits(x,z)||messes.some(m=>Math.hypot(m.x-x,m.z-z)<.8))continue;const g=M.mess();g.position.set(x,0,z);scene.add(g);messes.push({x,z,g,p:1});}
}
function wipe(m){messes=messes.filter(x=>x!==m);scene.remove(m.g);S.clean=clamp(S.clean+7,0,100);floatText(m.x,.5,m.z,'Clean','good');burst('spark',m.x,.15,m.z,9);}
function syncBoxes(){
  if(S.help.desk&&S.boxes.length){S.boxes.forEach(stockUp);S.boxes=[];note('The receptionist put the delivery away.');}
  const n=S.boxes.length-carry;while(boxes.length>n)scene.remove(boxes.pop());
  while(boxes.length<n){const g=M.deliveryBox(),i=boxes.length;g.position.set(G.drop.x+(i%3)*.48,(i/3|0)*.31,G.drop.z);scene.add(g);boxes.push(g);}
  me.box.visible=carry>0;
}
const stockUp=k=>S.stock[k]+=10;

/* ---------- what the player can do here ---------- */
function options(){
  const o=[], a=(x,z,r,label,fn,rank=1)=>{const d=Math.hypot(me.x-x,me.z-z);if(d<r)o.push({d:d/r-rank,label,fn});};
  if(me.st==='work'||doing)return null;
  if(carry)a(G.shelf.x-.5,G.shelf.z,1.3,'Stock the shelf',()=>{S.boxes.splice(0,carry).forEach(stockUp);carry=0;syncBoxes();Sound.pop();floatText(G.shelf.x-.3,1.9,G.shelf.z,'Stocked','good');save();},3);
  else if(boxes.length)a(G.drop.x+.4,G.drop.z,1.3,`Carry delivery (${boxes.length})`,()=>{carry=S.boxes.length;dirty();syncBoxes();Sound.pop();});
  const q=G.st[0];prepOptions(a);
  for(const c of clients()){
    if(!c.appt&&c.st==='wait')a(c.x,c.z,1.9,`Talk to ${c.lead.name}`,()=>talk(c),2);
    if(c.appt&&c.appt.artist===0){
      if(c.st==='wait'&&c.prep?.heard)a(c.x,c.z,2.2,chairTaken(0)?'Your chair is taken':`Bring ${c.lead.name} to your chair`,()=>{if(!chairTaken(0)){toChair(c);c.pose='idle';Sound.pop();}},2);
      if(c.st==='chair'&&Prep.ready(c.prep&&{tray:c.prep.tray,stencil:c.prep.stencil!==undefined}))a(q.ax,q.az,1.4,`Tattoo ${c.lead.name}`,()=>begin(c),3);
    }}
  for(const n of people)if(n.kind==='applicant'&&!n.out&&!n.path.length)a(n.x,n.z,1.9,`Talk to ${n.name}`,()=>interview(n),2);
  for(const s of S.staff){const n=staffer(s.id);if(n&&!n.job&&s.coached!==S.day)a(n.x,n.z,1.1,`Coach ${s.name}`,()=>{s.coached=S.day;for(const k in s.skill)s.skill[k]=clamp(s.skill[k]+1.5,0,98);s.morale=clamp(s.morale+6,0,100);floatText(n.x,2.1,n.z,'Skill up, morale up','good');Sound.clean();});}
  G.st.forEach((q,i)=>{if(i>=S.chairs)a(q.cx,q.cz,1.3,`Add a chair, ${usd(chairCost())}`,()=>{if(S.cash<chairCost()){toast('Not enough money for another chair.');return;}buyChair();refresh();Sound.cash();toast('Chair ready. Pick an artist to work at it.');show('team');});});
  for(const n of people)if(n.kind==='ped'&&!n.carded)a(n.x,n.z,1.5,'Offer a card',()=>{n.carded=true;S.fol+=1;const r=Math.random();
    if(r<.3&&S.t<CLOSE-1){people=people.filter(x=>x!==n);const l=newLead(true);l.tone=n.tone;if(n.p.sex)l.name=pick(NAMES.filter(x=>People.bodyOf(x)===n.p.sex));comeIn(l,null,n);floatText(n.x,2,n.z,'Sure, why not?','good');Sound.pop();}
    else if(r<.5){S.leads.push(newLead());floatText(n.x,2,n.z,'I’ll message you','good');Sound.msg();}else floatText(n.x,2,n.z,pick(['No thanks','Maybe later','In a hurry!']));},0);
  a(G.deskX+.6,G.deskZ-.7,.9,'Use the computer',()=>show('book'),0);
  return o.sort((x,y)=>x.d-y.d)[0];
}
function goAway(a){a.out=true;route(a,0,G.F+1.3);a.path.push({x:11,z:G.F+1.3});}
function interview(n){
  const a=S.cands.find(c=>c.id===n.id), extra=hireCost(), packed=S.staff.length+1>=prem().chairs;
  sheet(`<h2>${a.name}, tattoo artist</h2><div>“Got room for one more? Here’s my book.”</div><div class="muted">${skills(a)}${a.claim?'<br>There are no healed tattoos in the book.':a.tried?'':'<br>The book has fresh and healed photos.'}<br>Takes ${Math.round(a.cut*100)}% of each tattoo.${packed?' You have no room for another chair.':extra?` You need another chair for them, ${usd(extra)}.`:''}</div>
  <button class="primary" data-h="yes" ${canHire()?'':'disabled'}>Hire ${a.name}${extra&&!packed?` and buy a chair, ${usd(extra)}`:''}</button>${a.tried?'':`<button data-h="try" ${S.cash<TRIAL?'disabled':''}>Ask for a trial tattoo, ${usd(TRIAL)}</button>`}<button data-h="later">Let me think</button><button data-h="no">No thanks</button>`,
  b=>on('h',v=>{closeSheet();if(v==='later')return;if(v==='try'){const lied=trial(a);toast(lied?`<span class="bad">That was a mess. ${a.name} made it all up.</span>`:`<span class="good">Clean work. ${a.name} is the real thing.</span>`);lied?Sound.bad():Sound.clean();interview(n);return;}if(v==='no'){goAway(n);return;}
    hire(a.id);n.gone=true;people=people.filter(x=>x!==n);drop(n);refresh();const s=staffer(a.id);if(s){s.x=n.x;s.z=n.z;s.path=[];}Sound.cash();},b));
}
function talk(c){
  const l=c.lead,st=design(l.d).style;
  sheet(`<div class="row" style="align-items:center"><canvas class="pic"></canvas><div><h2>${l.name}</h2>“Could I get a ${wants(l)} today?”</div></div><div class="muted">${STYLES[st]} · about ${workHours({len:1})} hours · pays ${usd(l.fair)}. ${NERVE[l.nerve].n}</div>
  ${artists().map(a=>`<button data-as="${a.id}"><b>${a.id?a.name:'I’ll do it'}</b> <span class="muted">${STYLES[st]} ${Math.round(says(a,st))} · ${artistBusy(a.id)?'busy now':soon(a.id)?'has a booking soon':'free now'}</span></button>`).join('')}${teaching()?'':'<button data-as="no">Sorry, not today</button>'}`,
  b=>{thumb(b.querySelector('.pic'),design(l.d),colour(l));on('as',v=>{closeSheet();if(v==='no')leave(c);else{assign(c,+v);if(+v===0)Prep.order(c);}Sound.pop();},b);});
}
function begin(c){
  const p=c.appt,l=p.lead,q={...c.prep,washed:S.washed,wiped:!!c.cleanSeat};q.match=Prep.match(l,q);q.risk=Prep.risk(q);hold(null);
  sheet(`<h2>${l.name}, ${design(l.d).name.toLowerCase()}</h2><div class="muted">On the ${PARTS[l.part].name}, ${usd(p.price)}. ${NERVE[l.nerve].n}</div>${Prep.summary(q)}<button class="primary" data-go="hand">Tattoo it myself</button><button data-go="quick">Quick session (skill ${Math.round(S.my*100)})</button><button data-go="back">Not yet</button><div class="muted">Good hands-on work raises your skill and hangs on your wall.</div>`,
  b=>on('go',v=>{closeSheet();if(v==='back')return;p.kit=q;c.held=true;c.st='work';
    if(v==='quick')startWork(c);
    else startSession({...forSession(l),kit:q,side:c.near||1,look:clientLook(c)},p.price,r=>{open();startWork(c);let left=workHours(p)*HOUR;const dt=1/20;Sound.quiet=true;while(left>0&&me.st==='work'){step(dt);left-=dt;if(me.prog>=.97)break;}Sound.quiet=false;me.result=r;});},b));
}
function startWork(c){inkOn(c,true);const q=G.st[0];glide(me);me.st='work';me.job=c;me.prog=0;me.result=null;me.path=[];me.x=q.ax;me.z=q.az;me.face=q.s*Math.PI/2;}

/* ---------- one tick of the shop ---------- */
function step(dt){
  const h=dt/HOUR;
  if(!teaching()&&(S.t<CLOSE||inside().length))S.t+=h;
  S.slot=clamp(Math.ceil((S.t-OPEN)/2-.25),0,4);
  for(const p of S.appts)if(p.day===S.day&&!p.done&&!clients().some(c=>c.appt===p)){
    const at=slotStart(p.slot);
    if(p.noshow){if(S.t>at+.4)noShow(p);}
    else if(S.t>=at-.2){comeIn(p.lead,p);Sound.bell();}
  }
  // walk-ins
  const rate=.1+PLACES_TO_RENT[S.prem].walk*.75+(S.own.sign?.18:0)+(S.ads.flyers?.35:0)+(rating()-3.5)*.12;
  if(!teaching()&&S.t>OPEN+.3&&S.t<CLOSE-1.6&&clients().filter(c=>!c.appt&&c.st!=='leave').length<2&&Math.random()<rate*h){comeIn(newLead(true),null);Sound.bell();}
  while(S.later.length&&S.t>=S.later[0]){S.later.shift();const l=newLead();S.leads.push(l);toast(`New message from ${l.name}`);Sound.msg();badge();}
  if(S.visit&&S.t>S.visit){S.visit=0;const a=S.cands[0];if(a){const n=actor('applicant',M.person(staffLook(a.id,a.name)),{id:a.id,x:pick([-10,10]),z:G.F+1.3,wait:1.8,name:a.name});route(n,G.counter[2].x,G.counter[2].z);people.push(n);note(`${a.name} is looking for work. Go and talk to them.`);Sound.bell();}}
  if(S.inspect&&S.t>S.inspect){S.inspect=0;const a=actor('inspector',M.person({...People.look(58,'m',TONES[0]),seed:58,style:'short',beard:false,outfit:'suit',shirt:'#59606c',pants:'#59606c',clip:true}),{x:10,z:G.F+1.3,spd:1.3});route(a,0,-G.F+1.2);a.path.push({x:0,z:G.F-3},{x:-1,z:G.F-3.6});people.push(a);note('The health inspector is here.');Sound.bell();}
  for(const a of [...people]){
    if(a.kind==='client')stepClient(a,h,dt);
    else if(a.kind==='inspector'){if(stepPath(a,dt)){if(a.done)a.gone=true;else{a.done=true;const r=inspection();floatText(a.x,2.1,a.z,r?'Passed':'Fined $300',r?'good':'bad');r?Sound.clean():Sound.bad();route(a,0,G.F+1.3);a.path.push({x:11,z:G.F+1.3});}}}
    else if(a.kind==='applicant'){if(a.out){if(stepPath(a,dt))a.gone=true;}else{if(stepPath(a,dt)){a.face=Math.PI;a.wait-=h;}if(a.wait<0||!S.cands.some(c=>c.id===a.id))goAway(a);}}
    else if(a.kind==='ped'){if(stepPath(a,dt))a.gone=true;}
    else stepStaff(a,h,dt);
  }
  if(me.st==='work'){me.pose='work';me.prog+=h/workHours(me.job.appt);
    if(me.prog>=1){const c=me.job;glide(me);me.st='';me.job=null;me.pose='idle';S.washed=S.wiped=false;me.z+=.6;if(!me.result||me.result.stars!==1)Motion.start(me,'pump');payUp(c,me.result);me.result=null;}}
  people=people.filter(a=>{if(a.gone)drop(a);return !a.gone;});
  pedIn-=dt;if(pedIn<0&&people.filter(a=>a.kind==='ped').length<5){pedIn=rnd(2.5,7);const s=pick([-1,1]),tone=pick(TONES),a=actor('ped',M.person((n=>({...People.look(n,n%2?'f':'m',tone),seed:n,outfit:n%2?pick(['tee','smart','smart','shorts','tank']):pick(['tee','long','smart','long','shorts','suit'])}))(Math.random()*9999|0)),{tone,x:11*s,z:G.F+rnd(.9,2.2),spd:rnd(1.1,1.7)});a.path=[{x:-11*s,z:a.z}];people.push(a);}
}

/* ---------- drawing ---------- */
const tags=new Map(), floats=[];
function label(id,x,y,z,html,cls=''){let e=tags.get(id);if(!e){e={el:document.createElement('div')};$('tags').appendChild(e.el);tags.set(id,e);}
  if(e.html!==html){e.html=html;e.el.innerHTML=html;}if(e.cls!==cls){e.cls=cls;e.el.className='tag '+cls;}e.used=true;const pin=cls==='alert',v=new T.Vector3(x,y,z).project(cam),w=innerWidth,h=innerHeight;
  e.el.style.transform=`translate(${pin?clamp((v.x+1)/2*w,52,w-52):(v.x+1)/2*w}px,${pin?clamp((1-v.y)/2*h,150,h-150):(1-v.y)/2*h}px) translate(-50%,-100%)`;}
const floatText=(x,y,z,t,cls='')=>{if(floats.length<14)floats.push({x,y,z,t,cls,age:0,id:'f'+Math.random()});};
// slide smoothly from where someone is standing to where they are about to sit
function glide(a){if(a.vx!==undefined)a.gl={x:a.vx,z:a.vz,t:0};}
const spotV=new T.Vector3();
function drawPerson(a,dt){
  const moving=a===me?a.moving:a.path.length>0&&!(a.react>0);let kind=a.onChair?'chair':a.react>0?(a.mood>0?(a.lead.id%2?'cheer':'admire'):'angry'):a.pose==='work'||['mop','wash','wipe'].includes(a.pose)&&!moving?a.pose:moving?'stand':a.pose==='sit'?'sit':a.kind==='desk'?'desk':'stand';
  // where they really are, plus rolling the stool along the client
  let tx=a.x,tz=a.z,face=a.face??a.ry;const c=a.job;a.skin=null;
  if(kind==='work'&&c&&c.onChair&&c.p.now){a.skin=Motion.spotOf(c,a.skinV||(a.skinV=new T.Vector3()));a.roll=(a.roll||0)+(clamp(a.skin.z-c.onChair.cz,-.62,.72)-(a.roll||0))*Motion.damp(3,dt);tz+=a.roll;}else a.roll=0;
  if(kind==='chair'){tz-=a.part==='upper back'?-.06:.12;}
  if(a.vx===undefined){a.vx=tx;a.vz=tz;a.v=a.turn=a.accel=0;a.gait=Math.random();a.mood=a.mood||0;}
  if(a.gl){a.gl.t+=dt/.7;const k=Motion.ease(a.gl.t);tx=a.gl.x+(tx-a.gl.x)*k;tz=a.gl.z+(tz-a.gl.z)*k;if(a.gl.t>=1)a.gl=null;}
  const d=Math.hypot(tx-a.vx,tz-a.vz),v0=a.v;a.vx=tx;a.vz=tz;
  if(dt>0){a.v+=((kind==='work'||kind==='chair'?0:Math.min(d/dt,3.6))-a.v)*Motion.damp(16,dt);a.accel+=((a.v-v0)/dt-a.accel)*Motion.damp(8,dt);
    const ry0=a.ry;a.ry+=Motion.wrap(face-a.ry)*Motion.damp(a===me?12:8,dt);a.turn+=(Motion.wrap(a.ry-ry0)/dt-a.turn)*Motion.damp(12,dt);
    // steps follow the ground covered, so feet stay planted
    const vv=Math.min(a.v,3.4),step=vv<.08?0:Math.min(d,3.6*dt)/((.55+.4*vv)*a.p.char.stride);a.gait+=step+(a.v<.5?Math.min(3,Math.abs(a.turn))*dt*.42:0);}
  a.hurry=a.kind==='client'&&a.left<.4&&(a.st==='wait'||a.st==='in');a.carrying=a===me&&(carry>0||!!me.tray&&!['wash','wipe','work','mop'].includes(kind));if(a===me&&me.tray)me.tray.visible=a.carrying&&!carry;
  a.p.root.position.set(a.vx,0,a.vz);a.p.root.rotation.y=a.ry;Motion.animate(a,kind,time,dt);
}
// who is looking at whom, and who is chatting
function attention(){
  const open=!$('sheet').hidden&&!view3;let mate=null,best=2.4;
  {for(const a of people){const d=Math.hypot(a.x-me.x,a.z-me.z);if(d<best&&(a.kind==='client'&&a.st!=='leave'||a.kind==='applicant')){best=d;mate=a;}}}
  me.talking=false;for(const a of people){
    const d=Math.hypot(a.x-me.x,a.z-me.z);a.eye=a.kind!=='ped'&&d<2.6||d<1.7?me:null;a.talking=false;
    if(a.kind==='desk'){const c=people.find(o=>o.kind==='client'&&o.st==='in'&&Math.abs(o.z-G.F)<1.6);if(c){a.eye=c;if(c!==a.met){a.met=c;Motion.start(a,'wave');}}}
    if(a.kind==='client'&&a.st==='wait'&&a.said!==1){a.said=1;Motion.start(a,'wave');}
  }
  me.eye=mate;
  if(mate&&open){const q=Math.sin(time*.9)>0;mate.eye=me;me.eye=mate;if(!mate.onChair)mate.talking=q;me.talking=!q;if(me.st!=='work'){me.face=Math.atan2(mate.x-me.x,mate.z-me.z);if(!mate.onChair&&mate.pose!=='sit')mate.face=Math.atan2(me.x-mate.x,me.z-mate.z);}}
}
// little bursts: coins when paid, sparkles when clean, puffs when angry
const bits=[],BIT={coin:['#e2b33c',.045,.3,.8],spark:['#d8f4ff',.03,.3,0],puff:['#8d8378',.07,1,0],love:['#ff5f7a',.045,.5,0]};
function burst(kind,x,y,z,n=10){
  if(!ok||Sound.quiet)return;const[c,r,rough,metal]=BIT[kind];
  for(let i=0;i<n&&bits.length<60;i++){const m=new T.Mesh(kind==='coin'?M.cyl(r,r,.012,12):M.sph(r,8),M.mat(c,rough,metal,kind==='coin'?.25:kind==='puff'?0:.9)),a=rnd(0,6.28),s=rnd(.4,1.5);m.position.set(x,y,z);m.castShadow=kind==='coin';scene.add(m);
    bits.push({m,kind,t:0,d:kind==='coin'?rnd(1,1.5):rnd(.6,1),x:Math.cos(a)*s,z:Math.sin(a)*s,y:kind==='coin'?rnd(2.6,4):rnd(.5,1.4),s:rnd(5,14)});}
}
function flyBits(dt){for(let i=bits.length;i--;){const b=bits[i],m=b.m;b.t+=dt;if(b.t>b.d){scene.remove(m);bits.splice(i,1);continue;}
  if(b.kind==='coin'){b.y-=9.8*dt;m.rotation.x+=b.s*dt;m.rotation.z+=b.s*.6*dt;if(m.position.y<.03&&b.y<0){b.y*=-.4;b.x*=.6;b.z*=.6;m.position.y=.03;}}else{b.y*=1-dt*1.5;b.x*=1-dt*2.5;b.z*=1-dt*2.5;}
  m.position.x+=b.x*dt;m.position.y+=b.y*dt;m.position.z+=b.z*dt;m.scale.setScalar(Math.max(.01,b.kind==='puff'?Math.sin(b.t/b.d*3.14)*1.5:Math.min(1,(b.d-b.t)/.3)));}}
function light(){
  const e=clamp((S.t-16)/3);   // evening
  sun.intensity=2-e*1.3;sun.color.set('#ffe9c8').lerp(new T.Color('#ff9d63'),e);sun.position.x=6-e*14;hemi.intensity=2.1-e*.6;hemi.color.set('#fff1dc').lerp(new T.Color('#ffd0a0'),e*.7);
  glow.intensity=3+e*6;neonMesh.material.opacity=.75+e*.25;
}
function frame(dt){
  time+=dt;attention();for(const a of people)drawPerson(a,dt);drawPerson(me,dt);flyBits(dt);for(const f of G.live)f(time);
  G.stools.forEach((o,i)=>{const q=G.st[i],w=i?people.find(a=>a.kind==='staff'&&a.job&&station(a.id)===q):me.st==='work'?me:null,k=Motion.damp(w?14:2.5,dt),z=w&&!w.gl?w.vz:w?q.az:q.az,d=z-o.position.z;o.position.z+=d*k;o.rotation.y+=d*k*2;});
  const near=[me,...people].some(a=>Math.abs(a.x)<.9&&Math.abs(a.z-G.F)<1.1);for(let n=Math.max(1,Math.ceil(dt/.02)),i=0;i<n;i++){const h=dt/n,u=door.userData;u.v=(u.v||0)+(((near?1.5:0)-door.rotation.y)*(near?70:38)-(u.v||0)*(near?11:5))*h;door.rotation.y+=u.v*h;}
  if(car){car.position.x+=car.userData.v*dt;car.position.y=-.05+Math.sin(time*9)*.008;if(Math.abs(car.position.x)>24){scene.remove(car);car=null;carIn=rnd(3,9);}}
  else if((carIn-=dt)<0){const s=pick([-1,1]);car=M.car(pick(['#8a3b32','#3f5a6b','#d8d4cb','#c08f3f','#2f3338']));car.position.set(-23*s,-.05,G.F+(s>0?6.9:4.3));car.rotation.y=s>0?0:Math.PI;car.userData.v=s*7;scene.add(car);}
  light();
  const w=innerWidth,h=innerHeight,asp=w/h;if(cv.dataset.s!==w+'x'+h){cv.dataset.s=w+'x'+h;R3.setSize(w,h,false);cam.aspect=asp;}
  const v=view3, busy=me.st==='work'&&!v, dist=v==='me'?6:v?(asp<.8?21:16):(busy?(asp<.8?8.5:8):asp<.8?18.5:15)*zoom, lim=Math.max(0,G.W/2-dist*.36*asp+.5);
  const tx=v==='me'?me.x:v?0:busy?(me.x+G.st[0].cx)/2:clamp(me.x,-lim,lim), tz=v==='me'?me.z:v==='place'&&placing?clamp(placing.z,-G.F+3,G.F-1):v?-G.F+4.2:busy?me.vz:clamp(me.z-.4,-G.F+3.2,G.F), pitch=v==='me'?.42:busy?.7:.86, ty=v==='me'?1:busy?.6:0, off=$('sheet').hidden?0:v==='me'?.16:v?.07:.12;
  const q=me.cam||(me.cam={x:tx,z:tz,d:dist,p:pitch,y:ty,o:off}), k=me.camOk?Motion.damp(busy||q.d<14&&!v?2.4:5,dt):1;me.camOk=true;
  q.x+=(tx-q.x)*k;q.z+=(tz-q.z)*k;q.d+=(dist-q.d)*k;q.p+=(pitch-q.p)*k;q.y+=(ty-q.y)*k;q.o+=(off-q.o)*k;
  cam.position.set(q.x,q.y+q.d*q.p,q.z+q.d*Math.sqrt(1-q.p*q.p));cam.lookAt(q.x,q.y,q.z);cam.setViewOffset(w,h,0,h*q.o,w,h);cam.updateMatrixWorld();
  if(v==='me')me.face=Math.sin(time*.35)*.7;
  for(const e of tags.values())e.used=false;
  for(const c of clients()){
    const mine=c.appt&&c.appt.artist===0, bar=`<i class="pat"><b style="width:${Math.round(clamp(c.left)*20)*5}%;background:${c.left>.5?'#6fae6f':c.left>.25?'#e2b866':'#d0503f'}"></b></i>`;
    if(!c.appt&&c.st!=='leave')label('c'+c.lead.id,c.x,2.05+(G.counter.indexOf(c.spot)%2>0?.75:0),c.z,`Walk-in ${c.lead.name}${bar}`,'alert');
    else if(mine&&(c.st==='wait'||c.st==='in'))label('c'+c.lead.id,c.x,c.pose==='sit'?1.75:2.05,c.z,`${c.lead.name} for you${bar}`,'alert');
    else if(mine&&c.st==='chair')label('c'+c.lead.id,c.x,1.6,c.z,`${c.lead.name} is ready${bar}`,'alert');
    else if(c.appt&&(c.st==='wait')&&c.left<.5)label('c'+c.lead.id,c.x,1.75,c.z,`${c.lead.name}${bar}`);
  }
  for(const s of S.staff){const a=staffer(s.id);if(a)label('s'+s.id,a.x,1.95,a.z,a.job?`${s.name}<i class="pat"><b style="width:${Math.round(a.prog*50)*2}%;background:#7fa6d8"></b></i>`:s.name,'staff');}
  if(doing)label('me',me.x,1.95,me.z,`${doing.label}<i class="pat"><b style="width:${Math.round(Math.min(1,doing.t/doing.d)*100)}%;background:#7fc4d8"></b></i>`,'staff');
  G.wrap.visible=S.wiped||clients().some(c=>c.onChair===G.st[0]&&c.cleanSeat);
  if(me.st==='work')label('me',me.x,1.95,me.z,`Tattooing<i class="pat"><b style="width:${Math.round(me.prog*100)}%;background:#7fa6d8"></b></i>`,'staff');
  if(boxes.length&&!carry)label('box',G.drop.x+.3,.9,G.drop.z,'Delivery','staff');
  for(const n of people)if(n.kind==='applicant'&&!n.out)label('a'+n.id,n.x,2.1,n.z,`${n.name} wants a job`,'alert');
  if(view3)for(const e of tags.values())e.used=false;
  arrow.visible=!!goal&&!view3&&$('sheet').hidden;if(goal){arrow.position.set(goal.x,goal.y+Math.sin(time*5)*.12,goal.z);arrow.rotation.y=time*2;}
  for(const f of [...floats]){f.age+=dt;if(f.age>1.9){floats.splice(floats.indexOf(f),1);continue;}label(f.id,f.x,f.y+f.age*.6,f.z,f.t,'float '+f.cls);}
  for(const[k,e]of tags)if(!e.used){e.el.remove();tags.delete(k);}
  R3.render(scene,cam);
}

/* ---------- hud and loop ---------- */
let act=null, goal=null, view3=null, hintWas='', arrow=null;
function hud(){
  header();act=options();
  const closing=S.t>=CLOSE&&!inside().length&&me.st!=='work', b=$('act');
  b.hidden=!act&&!closing;b.textContent=act?act.label:closing?'Close up for the day':'';
  b.classList.add('primary');b.classList.toggle('pulse',teaching()&&!!act);
  chips();goal=null;const lesson=Studio.lesson(), text=lesson??esc(hint(closing));
  if(text!==hintWas){hintWas=text;const e=$('hint');e.innerHTML=text;e.classList.toggle('tut',lesson!=null);const s=e.querySelector('button');if(s)s.onclick=Studio.skip;}
}
function hint(closing){
  if(me.st==='work')return `Tattooing ${me.job.lead.name}…`;
  if(closing)return messes.length>2?'Closing time. Mop up first if you like.':'Closing time. Lock up when you are ready.';
  if(carry){goal={x:G.shelf.x-.6,z:G.shelf.z,y:1.6};return 'Take the boxes to the shelf on the right.';}
  const c=clients(), ready=c.find(x=>x.st==='chair'&&x.appt.artist===0), w=c.find(x=>!x.appt&&x.st==='wait'), m=waitingFor(0).find(x=>x.st==='wait');
  const at=(x,z,y=2.7)=>goal={x,z,y};
  const own=mine(),todo=own&&prepHint(own,at);if(todo)return todo;
  if(ready)at(G.st[0].ax,G.st[0].az,1.6);else if(m&&!chairTaken(0))at(m.x,m.z);else if(w)at(w.x,w.z);
  if(ready)return `All set, and ${ready.lead.name} is in your chair. Walk over and start.`;
  if(m&&!chairTaken(0))return `All set. Bring ${m.lead.name} to your chair.`;
  if(w)return `${w.lead.name} is at the counter. Go and talk to them.`;
  if(S.leads.length)return `${S.leads.length} message${S.leads.length>1?'s':''} on your phone. Reply to fill the day.`;
  if(boxes.length)return 'A delivery is waiting by the door.';
  if(messes.length>3)return 'The floor is dirty. Walk over the mess to clean it.';
  const g=GOALS[S.goal];return g?`Goal: ${g.t}, pays ${usd(g.pay)}`:'';
}
let last=0, running=false, slow=.016, quality=2, settle=4;
function loop(now){
  requestAnimationFrame(loop);const dt=Math.min(.15,(now-last)/1000||0);last=now;
  if(!running||!ok)return;
  if(!$('sheet').hidden){if(signature()!==sig&&!placing)build();if(JSON.stringify(S.me)!==me.sig)dressMe();frame(dt);return;}
  for(let left=me.st==='work'?0:dt;left>0;left-=.04)movePlayer(Math.min(.04,left));
  const speed=me.st==='work'?(fast?14:8):fast?4:1;
  for(let left=dt*speed;left>0;left-=.05)step(Math.min(.05,left));
  if(!running)return;
  if(me.st!=='work'){const m=messes.find(m=>Math.hypot(m.x-me.x,m.z-me.z)<.75);me.pose=m&&!me.moving&&!carry&&!doing?'mop':'idle';if(m&&!carry&&!doing){m.p-=dt/(me.moving?1.1:.55);if(m.p<=0){wipe(m);dirty();Sound.clean();}}handsOn(dt);}
  if(me.tray){const c=me.trayFor;if(!clients().includes(c)||c.st==='leave')hold(null);else if(Math.hypot(me.x-G.st[0].ax,me.z-G.st[0].az)<1.5){c.prep.down=true;hold(null);floatText(me.x,2.2,me.z,'Tray is at your chair','good');}}
  Sound.buzz(me.st==='work'||people.some(a=>a.job&&Math.hypot(a.x-me.x,a.z-me.z)<2.6));
  if(signature()!==sig)refresh();
  frame(dt);hud();
  // slow phone: draw fewer pixels, then drop shadows
  slow=slow*.98+dt*.02;if(slow>.034&&quality&&(settle-=dt)<0){quality--;settle=4;if(quality===1)R3.setPixelRatio(1);else{sun.castShadow=false;}cv.dataset.s='';}
  if((saveIn-=dt)<0){saveIn=5;save();}
}
function refresh(){if(!ok)return;if(JSON.stringify(S.me)!==me.sig)dressMe();build();syncStaff();syncMess();syncBoxes();}
function open(){document.body.classList.remove('panel');closeSheet();view3=null;running=true;refresh();badge();hintWas='';if(ok)hud();Studio.welcome();}
function pause(){running=false;joy.x=joy.y=0;joy.on=false;$('stick').hidden=true;Sound.buzz(false);if(S)save();}
function reset(){ // new day or new shop: empty the floor
  if(!ok)return;for(const a of people)drop(a);people=[];messes.forEach(m=>scene.remove(m.g));messes=[];boxes.forEach(b=>scene.remove(b));boxes=[];carry=0;doing=null;hold(null);
  G=layoutFor(S.prem);Object.assign(me,{x:0,z:G.F-1.2,ry:Math.PI,face:Math.PI,path:[],st:'',job:null,pose:'idle',camOk:false,vx:undefined,gl:null,act:null});for(const b of bits)scene.remove(b.m);bits.length=0;
  if(JSON.stringify(S.me)!==me.sig)dressMe();build();syncStaff();for(const a of people){const h=homeOf(a);a.x=h.x;a.z=h.z;}
}

/* ---------- controls ---------- */
function press(){if(act)act.fn();else if(S.t>=CLOSE&&!inside().length&&me.st!=='work')closeDay();}
$('act').onclick=press;
const ground=e=>{const q=new T.Raycaster();q.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const p=new T.Vector3();return q.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),p);};
let held=null;
let start=null;const touches=new Map();let pinch=0;
cv.addEventListener('pointerdown',e=>{if(placing){const p=ground(e);if(p)held={x:placing.x-p.x,z:placing.z-p.z};if(held&&Math.hypot(held.x,held.z)>1.2)held={x:0,z:0};dragTo(e);return;}if(!$('sheet').hidden)return;touches.set(e.pointerId,e);if(touches.size===2){const[a,b]=[...touches.values()];pinch=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)*zoom;start=null;joy.x=joy.y=0;$('stick').hidden=true;return;}
  try{cv.setPointerCapture(e.pointerId);}catch(_){}start={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),drag:false};});
const dragTo=e=>{const p=ground(e);if(!p||!held)return;const c={...placing,x:clamp(p.x+held.x,-G.W/2,G.W/2),z:clamp(p.z+held.z,-G.F,G.F)},[a,b,s,t]=foot(c);
  if(a<-G.W/2+.04)c.x+=-G.W/2+.04-a;if(b>G.W/2-.04)c.x-=b-G.W/2+.04;if(s<-G.F+.06)c.z+=-G.F+.06-s;if(t>G.F-.16)c.z-=t-G.F+.16;placing.x=c.x;placing.z=c.z;Studio.placed(movePlace());};
cv.addEventListener('pointermove',e=>{if(placing){dragTo(e);return;}if(touches.has(e.pointerId))touches.set(e.pointerId,e);
  if(touches.size===2){const[a,b]=[...touches.values()];zoom=clamp(pinch/Math.max(30,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),.6,1.7);return;}
  if(!start||e.pointerId!==start.id)return;let dx=e.clientX-start.x,dy=e.clientY-start.y;const d=Math.hypot(dx,dy);if(d>9)start.drag=true;if(!start.drag)return;
  const m=52,k=Math.min(1,d/m);joy.x=dx/d*k;joy.y=dy/d*k;const s=$('stick');s.hidden=false;s.style.transform=`translate(${start.x-52}px,${start.y-52}px)`;s.firstElementChild.style.transform=`translate(${joy.x*34}px,${joy.y*34}px)`;});
const up=e=>{held=null;touches.delete(e.pointerId);if(!start||e.pointerId!==start.id)return;const tap=!start.drag&&performance.now()-start.t<400&&e.type==='pointerup';joy.x=joy.y=0;$('stick').hidden=true;start=null;
  if(tap&&me.st!=='work'&&ok){const p=ground(e);if(p)route(me,p.x,p.z);}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*(1+e.deltaY*.001),.6,1.7);},{passive:false});
addEventListener('keydown',e=>{if(!running||!$('sheet').hidden)return;const k=e.key.toLowerCase();keys[k]=true;if((k==='e'||k===' ')&&!e.repeat){e.preventDefault();press();}});
addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);addEventListener('blur',()=>{for(const k in keys)delete keys[k];});
$('fast').onclick=()=>{fast=!fast;$('fast').classList.toggle('on',fast);};
$('mute').onclick=()=>{S.mute=!S.mute;Sound.buzz(false);$('mute').textContent=S.mute?'Unmute':'Mute';save();};
$('phone').onclick=()=>show('book');$('style').onclick=()=>Studio.open();

const teaching=()=>S.tut<4;
return {get gl(){return ok?R3:null;},resized(){cv.dataset.s='';},lookOf:look,setView(v){view3=v;},startPlace,movePlace,endPlace,findSpot,point(x,z,y=2.7){goal={x,z,y};},
  walkIn(){const l=newLead(true);l.d='leaf';l.part=0;l.place=0;l.nerve=0;l.fair=80;const c=comeIn(l,null);c.x=5*Math.sign(c.x);Sound.bell();},
  init(){init();requestAnimationFrame(loop);$('mute').textContent=S.mute?'Unmute':'Mute';},open,pause,reset,step,artistBusy,
  // used by the automated tests
  dbg:{go:(x,z)=>route(me,x,z),mine,steps,where,get doing(){return doing;},wipeDown,washUp,get me(){return me;},get people(){return people;},get G(){return G;},get messes(){return messes;},options,clients,inside,toChair,assign,startWork,wipe,chairTaken,leave,frame:d=>frame(d),move:d=>movePlayer(d),get cam(){return cam;},get scene(){return scene;},get R3(){return R3;},joy,burst,comeIn,seatNow,setCarry(n){carry=n;me.box.visible=n>0;},render:()=>R3.info.render}};
})();

World.init();World.reset();show('floor');
