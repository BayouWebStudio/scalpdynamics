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
    buzz(on){if(on&&ac&&!S.mute){if(bz)return;const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='sawtooth';o.frequency.value=112;f.type='lowpass';f.frequency.value=900;g.gain.value=.025;o.connect(f).connect(g).connect(ac.destination);o.start();bz=o;}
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
  glow=new T.PointLight('#ff6a4d',0,9,1.6);scene.add(glow);
  me=actor('me',M.person({skin:'#b97e58',hair:'#1d1714',style:'mohawk',shirt:'#24262b',pants:'#28303c',sleeves:false,ink:true,gloves:true,beard:true,apron:'#8a3b32'}));
  const ring=new T.Mesh(new T.RingGeometry(.36,.43,32),new T.MeshBasicMaterial({color:'#ffcf6b',transparent:true,opacity:.85}));ring.rotation.x=-Math.PI/2;ring.position.y=.02;me.p.root.add(ring);
  me.box=M.deliveryBox();me.box.position.set(0,.98,.42);me.box.visible=false;me.p.root.add(me.box);
}
const actor=(kind,p,o={})=>{scene.add(p.root);return Object.assign({kind,p,x:0,z:0,ry:0,path:[],st:'',spd:1.75,pose:'idle'},o);};

function layoutFor(tier){
  const W=[7,7.4,7.8][tier], D=[8.6,11.6,14.6][tier], F=D/2, st=[];
  for(let i=0;i<PLACES_TO_RENT[tier].chairs;i++){const s=i%2?1:-1,cz=-F+1.95+(i>>1)*3;st.push({s,cx:s*(W/2-1.55),cz,ax:s*(W/2-2.42),az:cz});}
  return {tier,W,D,F,st,deskX:W/2-1.75,deskZ:F-2.3,shelf:{x:W/2-.3,z:F-4.1},sink:{x:-W/2+.36,z:F-4.35},
    counter:[0,1,2].map(i=>({x:W/2-2.4+i*.75,z:F-1.5})),
    seats:[...[0,1,2].map(i=>({x:-W/2+.68,z:F-2.75+i*.74,sit:1})),{x:-W/2+1.9,z:F-3.2},{x:-W/2+1.95,z:F-.55},{x:-1.2,z:F-3.6}],
    drop:{x:1.15,z:F-.5},obs:[]};
}
let planksM,brickM,paveM,roadM,rugM,flash=null;
function build(){
  sig=signature();
  if(shopG){scene.remove(shopG);shopG.traverse(o=>{if(o.userData.own)o.geometry.dispose();});}
  G=layoutFor(S.prem);const{W,D,F}=G, g=new T.Group(), ob=(x0,x1,z0,z1)=>G.obs.push([x0,x1,z0,z1]);
  if(!planksM){planksM=M.texMat(M.planks,1024,1024,1,1,.62);brickM=M.texMat(M.bricks,512,512,1,1,.95);paveM=M.texMat(M.paving,256,256,1,1,.95);roadM=M.texMat(M.asphalt,512,512,1,1,.95);
    rugM=M.texMat((c,w,h)=>{c.fillStyle='#6d2a26';c.fillRect(0,0,w,h);c.strokeStyle='#d9b26a';c.lineWidth=8;c.strokeRect(18,18,w-36,h-36);c.lineWidth=3;c.strokeRect(34,34,w-68,h-68);for(let i=0;i<5;i++){c.beginPath();const y=h*(i+1)/6;c.moveTo(w/2,y-26);c.lineTo(w/2+40,y);c.lineTo(w/2,y+26);c.lineTo(w/2-40,y);c.closePath();c.stroke();}},256,512,1,1,.98);}
  const live=new T.Group();
  const plane=(w,h,m,x,y,z,rep,wall)=>{const q=new T.PlaneGeometry(w,h);if(rep){const uv=q.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/rep,uv.getY(i)*h/rep);}const o=new T.Mesh(q,m);o.position.set(x,y,z);if(!wall)o.rotation.x=-Math.PI/2;else o.rotation.y=wall===1?0:wall;o.receiveShadow=true;o.userData.own=true;live.add(o);return o;};
  // ground, street
  plane(70,60,M.mat('#211f22',1),0,-.06,0);plane(W,D,planksM,0,0,0,3);plane(44,2.7,paveM,0,-.012,F+1.4,1.35);plane(44,5.6,roadM,0,-.05,F+5.6,5);plane(44,2.4,paveM,0,-.012,F+9.6,1.35);
  M.box(g,44,.12,.14,M.mat('#a9a59e',.9),0,-.03,F+2.8,0,.02);for(let i=-7;i<8;i++)M.box(g,1.3,.01,.1,M.mat('#d8d2c0',.9),i*2.9,-.043,F+5.6,0,.004);
  M.tree(g,-W/2-.6,F+2.2);M.tree(g,W/2+2.4,F+2.2);
  // neighbours
  for(const s of[-1,1])M.box(g,9,2.2,D,M.mat(s<0?'#4a3b35':'#39434a',.95),s*(W/2+4.75),1.04,0,0,.05);
  // walls
  const H=2.5, wall=M.mat('#2f4a46',.92), trim=M.mat('#d9c9a8',.7), topM=M.mat('#1b1a1c',.9);
  plane(W,H,brickM,0,H/2,-F+.002,1.6,1);
  for(const s of[-1,1]){plane(D,H,M.mat('#3d5852',.95),s*(W/2-.002),H/2,0,0,-s*Math.PI/2);M.box(g,.05,.1,D,trim,s*(W/2-.03),1.12,0,0,.01);M.box(g,.04,.14,D,topM,s*(W/2-.02),.07,0,0,.01);M.box(g,.22,H,D+.22,topM,s*(W/2+.11),H/2,0,0,.02);}
  M.box(g,W+.4,H,.2,topM,0,H/2,-F-.1,0,.02);
  const half=W/2-.7;for(const s of[-1,1]){M.box(g,half,.55,.16,wall,s*(.7+half/2),.27,F,0,.02);M.box(g,half,.06,.22,trim,s*(.7+half/2),.57,F,0,.015);for(const x of[.74,W/2-.06])M.box(g,.09,1.5,.12,topM,s*x,.75,F,0,.015);ob(...(s<0?[-W/2,-.7]:[.7,W/2]),F-.12,F+.12);
    const gm=plane(half,.9,new T.MeshStandardMaterial({color:'#a9d0d8',transparent:true,opacity:.16,roughness:.1}),s*(.7+half/2),1.03,F,0,1);gm.receiveShadow=false;}
  door=new T.Group();door.position.set(-.66,0,F);M.box(door,1.28,.1,.06,topM,.66,.06,0,0,.01);M.box(door,1.28,.08,.06,topM,.66,1.46,0,0,.01);for(const x of[.05,1.27])M.box(door,.08,1.46,.06,topM,x,.75,0,0,.01);M.box(door,1.2,.5,.03,M.mat('#8a3b32',.6),.66,.35,0,0,.01);M.box(door,.05,.24,.1,M.mat('#c9a14a',.3,.8),1.14,.85,0,0,.01);live.add(door);
  M.box(g,1.5,.02,.75,M.mat('#3b3430',1),0,.012,F-.6,0,.006);
  // art on the walls: flash designs, and your own pieces on the back wall
  const flashTex=flash||(flash=DESIGNS.map(d=>M.canvasTex(200,200,(c)=>{c.fillStyle='#eadfc8';c.fillRect(0,0,200,200);const q=document.createElement('canvas');thumb(q,d);c.drawImage(q,14,14,172,172);})));
  flashTex.forEach((t,i)=>{const s=i%2?1:-1,f=M.frame(t,.46,.46);f.position.set(s*(W/2-.05),1.75,-F+.9+(i>>1)*.95+(i%2)*.2);f.rotation.y=-s*Math.PI/2;live.add(f);});
  S.folio.slice(0,8).forEach((f,i)=>{const im=new Image(), t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;im.onload=()=>t.needsUpdate=true;im.src=f.img;const o=M.frame(t,.5,.5);o.position.set((i%4-1.5)*.68,.95-.62*(i>>2)+.15,-F+.04);live.add(o);});
  neonMesh=M.neon('Steady Hand',3.6,.9,'#ff5a3c');neonMesh.position.set(0,1.95,-F+.07);live.add(neonMesh);glow.position.set(0,1.9,-F+1);
  if(S.own.sign){const n=M.neon('TATTOO',2.4,.7,'#38d6ff');n.position.set(W/2-1.6,1.15,F+.1);n.rotation.x=-.35;live.add(n);}
  // stations
  G.st.forEach((q,i)=>{
    if(i<S.chairs){M.tattooChair(g,q.cx,q.cz,S.own.chair);M.stool(g,q.ax,q.az);M.cart(g,q.cx+q.s*.95,q.cz-.1);if(S.own.lamp)M.lampStand(g,q.cx+q.s*.85,q.cz-.95,q.s);ob(q.cx-.42,q.cx+.42,q.cz-1,q.cz+1);
      {const mt=M.add(g,M.cyl(1.22,1.22,.012,40),M.mat(i?'#4a565c':'#6b4a44',1),q.cx-q.s*.15,.007,q.cz);mt.scale.z=1.1;}}
    else{const m=M.mat('#ffcf6b',.8,0,.35);for(const a of[-1,1]){M.box(g,1.3,.01,.05,m,q.cx,.01,q.cz+.95*a,0,.004);M.box(g,.05,.01,1.95,m,q.cx+.63*a,.01,q.cz,0,.004);}}
  });
  // front of house
  const dk=G.deskX;M.desk(g,dk,G.deskZ,2.3);ob(dk-1.2,dk+1.2,G.deskZ-.36,G.deskZ+.36);
  M.sofa(g,-W/2+.52,F-2.01,S.own.lounge);ob(-W/2,-W/2+.98,F-3.4,F-.65);
  plane(1.5,2.5,rugM,-W/2+1.75,.009,F-2);M.table(g,-W/2+1.7,F-2);ob(-W/2+1.42,-W/2+1.98,F-2.48,F-1.52);
  M.shelf(g,G.shelf.x,G.shelf.z,1,S.stock);ob(W/2-.55,W/2,G.shelf.z-.8,G.shelf.z+.8);
  M.sink(g,G.sink.x,G.sink.z,-1,S.own.auto);ob(-W/2,-W/2+.68,G.sink.z-.7,G.sink.z+.7);
  M.plant(g,W/2-.4,F-.45,1.1);if(S.own.lounge){M.plant(g,-W/2+.35,F-.35,1.2);M.plant(g,-1.6,-F+.4,1.3);}M.plant(g,1.75,-F+.35,1);
  shopG=new T.Group();shopG.add(M.merge(g),live);scene.add(shopG);
  sun.position.set(6,15,F+4);sun.target.position.set(0,0,0);
}
const signature=()=>JSON.stringify([S.prem,S.chairs,S.own,S.folio.length&&S.folio[0].id,S.folio.length,Object.values(S.stock).map(v=>Math.min(10,Math.ceil(v/2)))]);

/* ---------- moving about ---------- */
// Walk along the middle aisle, which is always clear.
function route(a,x,z){const out=[];if(Math.abs(a.z-z)>.5||Math.abs(a.x-x)>3){if(Math.abs(a.x)>.35)out.push({x:0,z:a.z});out.push({x:0,z});}out.push({x,z});a.path=out;}
function stepPath(a,dt){
  if(!a.path.length)return true;const n=a.path[0],dx=n.x-a.x,dz=n.z-a.z,d=Math.hypot(dx,dz),v=a.spd*dt;
  if(d<=v){a.x=n.x;a.z=n.z;a.path.shift();return !a.path.length;}
  a.x+=dx/d*v;a.z+=dz/d*v;a.face=Math.atan2(dx,dz);return false;
}
function hits(x,z){const r=.24;if(z<G.F&&Math.abs(x)>G.W/2-r)return true;if(z<-G.F+r||z>G.F+2.6||Math.abs(x)>9)return true;return G.obs.some(o=>x>o[0]-r&&x<o[1]+r&&z>o[2]-r&&z<o[3]+r);}
function movePlayer(dt){
  let x=joy.x+(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0), z=joy.y+(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  const l=Math.hypot(x,z);me.moving=false;
  if(l>.12){me.path=[];const v=3.1*dt*Math.min(1,l)/l,nx=me.x+x*v,nz=me.z+z*v;me.face=Math.atan2(x,z);if(!hits(nx,me.z))me.x=nx;if(!hits(me.x,nz))me.z=nz;me.moving=true;}
  else if(me.path.length){me.spd=3.1;const px=me.x,pz=me.z;stepPath(me,dt);if(hits(me.x,me.z)&&!hits(px,pz)){me.x=px;me.z=pz;me.path=[];}else me.moving=true;}
}

/* ---------- clients ---------- */
const clients=()=>people.filter(a=>a.kind==='client');
const inside=()=>clients().filter(c=>c.st!=='leave');
const station=id=>G.st[id===0?0:1+S.staff.findIndex(s=>s.id===id)];
const staffer=id=>people.find(a=>a.kind==='staff'&&a.id===id);
const look=l=>{const r=(l.id*7919)%97;return{skin:l.tone,hair:M.HAIR[r%M.HAIR.length],shirt:M.CLOTH[(r>>1)%M.CLOTH.length],style:M.STYLE[(r>>2)%M.STYLE.length],beard:r%7===0};};
const workHours=p=>p.len*2-.5;
function comeIn(lead,appt,from){
  const c=actor('client',from?from.p:M.person(look(lead)),{lead,appt,st:'in',left:1,mood:0});
  if(from){c.x=from.x;c.z=from.z;}else{c.x=pick([-10,10]);c.z=G.F+1.3;}
  people.push(c);toSpot(c);return c;
}
function toSpot(c){
  const spots=c.appt?G.seats:G.counter, used=clients().filter(o=>o!==c&&o.spot&&!!o.appt===!!c.appt).map(o=>o.spot);
  c.spot=spots.find(s=>!used.includes(s))||spots[spots.length-1];route(c,c.spot.x,c.spot.z);c.st='in';
}
function leave(c,mood){c.st='leave';c.mood=mood||0;c.spot=null;c.pose='idle';if(c.onChair){const q=c.onChair;c.x=q.ax;c.z=q.az+.7;c.onChair=null;}route(c,0,G.F+1.3);c.path.push({x:c.x<0?-11:11,z:G.F+1.3});}
function toChair(c){const q=station(c.appt.artist);c.st='toChair';c.spot=null;route(c,q.ax,q.az+.75);}
function seatNow(c){const q=station(c.appt.artist);c.onChair=q;c.x=q.cx;c.z=q.cz;c.face=0;c.ry=0;c.st='chair';c.path=[];}
const waitingFor=id=>clients().filter(c=>c.appt&&c.appt.artist===id&&(c.st==='wait'||c.st==='in')).sort((a,b)=>a.appt.slot-b.appt.slot);
const chairTaken=id=>clients().some(c=>c.appt&&c.appt.artist===id&&(c.st==='toChair'||c.st==='chair'||c.st==='work'));
const artistBusy=id=>chairTaken(id)||waitingFor(id).length>0;

function stepClient(c,h,dt){
  const p=c.appt;
  if(p&&!S.appts.includes(p)&&c.st!=='leave')return leave(c);          // their artist left the shop
  if(c.st==='in'){if(stepPath(c,dt)){c.st='wait';if(c.spot.sit){c.pose='sit';c.face=Math.PI/2;}else{c.pose='idle';c.face=c.appt?0:Math.PI;}}}
  if((c.st==='in'||c.st==='wait')&&(!p||S.t>=slotStart(p.slot))||(c.st==='chair'&&p.artist===0&&!c.held)){
    const secs=(p?1.9:1.25)*(S.own.lounge?1.4:1)*(c.st==='chair'?2:1)*(me.st==='work'?1.8:1);
    c.left-=h/secs;
    if(c.left<=0){Sound.bad();if(p)gaveUp(p);else note(`${c.lead.name} got tired of waiting at the counter.`);leave(c,-1);return;}
  }
  if(c.st==='toChair'&&stepPath(c,dt))seatNow(c);
  if(c.st==='leave'&&stepPath(c,dt))c.gone=true;
}
function payUp(c,result){
  const p=c.appt,r=finish(p,artist(p.artist),result);
  floatText(c.x,1.7,c.z,`+${usd(r.total)}`,'good');floatText(c.x,2.3,c.z,starStr(r.stars),'stars');Sound.cash();leave(c,r.stars>3?1:r.stars<3?-1:0);syncMess();save();
}

/* ---------- staff ---------- */
function syncStaff(){
  const want=[...S.staff.map(a=>['staff',a.id]),...(S.help.desk?[['desk',-1]]:[]),...(S.help.cleaner?[['cleaner',-2]]:[])];
  people=people.filter(a=>{if(!['staff','desk','cleaner'].includes(a.kind)||want.some(w=>w[0]===a.kind&&w[1]===a.id))return true;scene.remove(a.p.root);return false;});
  for(const[k,id]of want){if(people.some(a=>a.kind===k&&a.id===id))continue;
    const n=Math.abs(id)*13, p=M.person({skin:TONES[n%6],hair:M.HAIR[(n>>1)%8],style:M.STYLE[(n>>2)%9],shirt:k==='staff'?'#24262b':k==='desk'?'#c08f3f':'#7a8b94',apron:k==='staff'?M.CLOTH[n%9]:k==='cleaner'?'#d8d4cb':0,ink:k==='staff',gloves:k!=='desk',sleeves:k!=='staff'});
    const a=actor(k,p,{id,z:G.F+1});if(k==='cleaner'){const mop=new T.Group();M.add(mop,M.cyl(.016,.016,1.3,6),M.mat('#c9a14a'),0,0,0,.5);M.box(mop,.34,.06,.12,M.mat('#e9e4da',.95),0,-.6,-.3,0,.02);mop.position.set(0,.72,.55);mop.rotation.y=Math.PI;p.root.add(mop);}
    people.push(a);}
}
const homeOf=a=>{if(a.kind==='staff'){const q=station(a.id);return{x:q.ax-q.s*.12,z:q.az+.95};}return a.kind==='desk'?{x:G.deskX-.1,z:G.deskZ-.75}:{x:-1.3,z:G.F-4.6};};
function goHome(a,dt){const q=homeOf(a);if(Math.hypot(a.x-q.x,a.z-q.z)>.15&&!a.path.length)route(a,q.x,q.z);if(stepPath(a,dt)&&!a.path.length)a.face=a.kind==='desk'?0:a.kind==='staff'?-station(a.id).s*Math.PI/2:0;}
function stepStaff(a,h,dt){
  if(a.kind==='staff'){
    const q=station(a.id);if(!q)return;
    if(a.job){a.x=q.ax;a.z=q.az;a.face=q.s*Math.PI/2;a.pose='work';a.prog+=h/workHours(a.job.appt);if(a.prog>=1){const c=a.job;a.job=null;a.pose='idle';payUp(c);}return;}
    goHome(a,dt);
    const c=clients().find(c=>c.st==='chair'&&c.appt.artist===a.id);
    if(c){a.job=c;c.st='work';a.prog=0;a.path=[];return;}
    if(!chairTaken(a.id)){const w=waitingFor(a.id).find(c=>c.st==='wait');if(w)toChair(w);}
  }else if(a.kind==='desk'){
    goHome(a,dt);
    const w=clients().find(c=>!c.appt&&c.st==='wait'&&c.left<.85);
    if(w){const st=design(w.lead.d).style,f=S.staff.filter(s=>!artistBusy(s.id)&&!soon(s.id)).sort((x,y)=>y.skill[st]-x.skill[st])[0];if(f){assign(w,f.id);floatText(a.x,2,a.z,'This way!');}}
  }else{
    const m=messes[0];
    if(m){if(a.goal!==m){a.goal=m;route(a,m.x,m.z);}if(stepPath(a,dt)){a.pose='mop';m.p-=dt/2.6;if(m.p<=0){a.pose='idle';wipe(m);}}else a.pose='idle';}else{a.pose='idle';goHome(a,dt);}
  }
}
const soon=id=>S.appts.some(p=>p.artist===id&&p.day===S.day&&!p.done&&slotStart(p.slot)>S.t-.2&&slotStart(p.slot)<S.t+1);
function assign(c,id){c.appt=walkInAppt(c.lead,id);c.left=1;toSpot(c);save();}

/* ---------- mess and deliveries ---------- */
function syncMess(){
  const n=Math.min(12,Math.floor((100-S.clean)/7));
  while(messes.length>n)scene.remove(messes.pop().g);
  let guard=0;while(messes.length<n&&guard++<300){const x=rnd(-G.W/2+.6,G.W/2-.6),z=rnd(-G.F+.7,G.F-.8);if(hits(x,z)||messes.some(m=>Math.hypot(m.x-x,m.z-z)<.8))continue;const g=M.mess();g.position.set(x,0,z);scene.add(g);messes.push({x,z,g,p:1});}
}
function wipe(m){messes=messes.filter(x=>x!==m);scene.remove(m.g);S.clean=clamp(S.clean+7,0,100);floatText(m.x,.5,m.z,'Clean','good');}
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
  if(me.st==='work')return null;
  if(carry)a(G.shelf.x-.5,G.shelf.z,1.3,'Stock the shelf',()=>{S.boxes.splice(0,carry).forEach(stockUp);carry=0;syncBoxes();Sound.pop();floatText(G.shelf.x-.3,1.9,G.shelf.z,'Stocked','good');save();},3);
  else if(boxes.length)a(G.drop.x+.4,G.drop.z,1.3,`Carry delivery (${boxes.length})`,()=>{carry=S.boxes.length;syncBoxes();Sound.pop();});
  const q=G.st[0];
  for(const c of clients()){
    if(!c.appt&&c.st==='wait')a(c.x,c.z,1.9,`Talk to ${c.lead.name}`,()=>talk(c),2);
    if(c.appt&&c.appt.artist===0){
      if(c.st==='wait')a(c.x,c.z,1.7,chairTaken(0)?'Your chair is taken':`Bring ${c.lead.name} to your chair`,()=>{if(!chairTaken(0)){toChair(c);c.pose='idle';Sound.pop();}},2);
      if(c.st==='chair')a(q.ax,q.az,1.4,`Tattoo ${c.lead.name}`,()=>begin(c),3);
    }}
  for(const s of S.staff){const n=staffer(s.id);if(n&&!n.job&&s.coached!==S.day)a(n.x,n.z,1.1,`Coach ${s.name}`,()=>{s.coached=S.day;for(const k in s.skill)s.skill[k]=clamp(s.skill[k]+1.5,0,98);s.morale=clamp(s.morale+6,0,100);floatText(n.x,2.1,n.z,'Skill up, morale up','good');Sound.clean();});}
  G.st.forEach((q,i)=>{if(i>=S.chairs)a(q.cx,q.cz,1.3,`Add a chair, ${usd(chairCost())}`,()=>{if(S.cash<chairCost()){toast('Not enough money for another chair.');return;}buyChair();refresh();Sound.cash();});});
  for(const n of people)if(n.kind==='ped'&&!n.carded)a(n.x,n.z,1.5,'Offer a card',()=>{n.carded=true;S.fol+=1;const r=Math.random();
    if(r<.3&&S.t<CLOSE-1){people=people.filter(x=>x!==n);const l=newLead(true);l.tone=n.tone;comeIn(l,null,n);floatText(n.x,2,n.z,'Sure, why not?','good');Sound.pop();}
    else if(r<.5){S.leads.push(newLead());floatText(n.x,2,n.z,'I’ll message you','good');Sound.msg();}else floatText(n.x,2,n.z,pick(['No thanks','Maybe later','In a hurry!']));},0);
  a(G.deskX+.6,G.deskZ-.7,.9,'Use the computer',()=>show('book'),0);
  return o.sort((x,y)=>x.d-y.d)[0];
}
function talk(c){
  const l=c.lead,st=design(l.d).style;
  sheet(`<div class="row" style="align-items:center"><canvas class="pic"></canvas><div><h2>${l.name}</h2>“Could I get a ${wants(l)} today?”</div></div><div class="muted">${STYLES[st]} · about ${workHours({len:1})} hours · pays ${usd(l.fair)}. ${NERVE[l.nerve].n}</div>
  ${artists().map(a=>`<button data-as="${a.id}"><b>${a.id?a.name:'I’ll do it'}</b> <span class="muted">${STYLES[st]} ${Math.round(skillOf(a,st))} · ${artistBusy(a.id)?'busy now':soon(a.id)?'has a booking soon':'free now'}</span></button>`).join('')}<button data-as="no">Sorry, not today</button>`,
  b=>{thumb(b.querySelector('.pic'),design(l.d));on('as',v=>{closeSheet();if(v==='no')leave(c);else assign(c,+v);Sound.pop();},b);});
}
function begin(c){
  const p=c.appt;
  sheet(`<h2>${p.lead.name}, ${design(p.lead.d).name.toLowerCase()}</h2><div class="muted">On the ${PARTS[p.lead.part].name}, ${usd(p.price)}. ${NERVE[p.lead.nerve].n}</div><button class="primary" data-go="hand">Tattoo it myself</button><button data-go="quick">Quick session (skill ${Math.round(S.my*100)})</button><div class="muted">Good hands-on work raises your skill and hangs on your wall.</div>`,
  b=>on('go',v=>{closeSheet();c.held=true;c.st='work';
    if(v==='quick')startWork(c);
    else startSession(forSession(p.lead),p.price,r=>{open();startWork(c);let left=workHours(p)*HOUR;const dt=1/20;Sound.quiet=true;while(left>0&&me.st==='work'){step(dt);left-=dt;if(me.prog>=.97)break;}Sound.quiet=false;me.result=r;});},b));
}
function startWork(c){const q=G.st[0];me.st='work';me.job=c;me.prog=0;me.result=null;me.path=[];me.x=q.ax;me.z=q.az;me.face=q.s*Math.PI/2;}

/* ---------- one tick of the shop ---------- */
function step(dt){
  const h=dt/HOUR;
  if(S.t<CLOSE||inside().length)S.t+=h;
  S.slot=clamp(Math.ceil((S.t-OPEN)/2-.25),0,4);
  for(const p of S.appts)if(p.day===S.day&&!p.done&&!clients().some(c=>c.appt===p)){
    const at=slotStart(p.slot);
    if(p.noshow){if(S.t>at+.4)noShow(p);}
    else if(S.t>=at-.2){comeIn(p.lead,p);Sound.bell();}
  }
  // walk-ins
  const rate=.1+PLACES_TO_RENT[S.prem].walk*.75+(S.own.sign?.18:0)+(S.ads.flyers?.35:0)+(rating()-3.5)*.12;
  if(S.t>OPEN+.3&&S.t<CLOSE-1.6&&clients().filter(c=>!c.appt&&c.st!=='leave').length<2&&Math.random()<rate*h){comeIn(newLead(true),null);Sound.bell();}
  while(S.later.length&&S.t>=S.later[0]){S.later.shift();const l=newLead();S.leads.push(l);toast(`New message from ${l.name}`);Sound.msg();badge();}
  if(S.inspect&&S.t>S.inspect){S.inspect=0;const a=actor('inspector',M.person({shirt:'#e9e4da',pants:'#28303c',style:'short',sleeves:true,clip:true}),{x:10,z:G.F+1.3,spd:1.3});route(a,0,-G.F+1.2);a.path.push({x:0,z:G.F-3},{x:-1,z:G.F-3.6});people.push(a);note('The health inspector is here.');Sound.bell();}
  for(const a of [...people]){
    if(a.kind==='client')stepClient(a,h,dt);
    else if(a.kind==='inspector'){if(stepPath(a,dt)){if(a.done)a.gone=true;else{a.done=true;const r=inspection();floatText(a.x,2.1,a.z,r?'Passed':'Fined $300',r?'good':'bad');r?Sound.clean():Sound.bad();route(a,0,G.F+1.3);a.path.push({x:11,z:G.F+1.3});}}}
    else if(a.kind==='ped'){if(stepPath(a,dt))a.gone=true;}
    else stepStaff(a,h,dt);
  }
  if(me.st==='work'){me.pose='work';me.prog+=h/workHours(me.job.appt);
    if(me.prog>=1){const c=me.job;me.st='';me.job=null;me.pose='idle';me.z+=.6;payUp(c,me.result);me.result=null;}}
  people=people.filter(a=>{if(a.gone)scene.remove(a.p.root);return !a.gone;});
  pedIn-=dt;if(pedIn<0&&people.filter(a=>a.kind==='ped').length<5){pedIn=rnd(2.5,7);const s=pick([-1,1]),tone=pick(TONES),a=actor('ped',M.person({skin:tone}),{tone,x:11*s,z:G.F+rnd(.9,2.2),spd:rnd(1.1,1.7)});a.path=[{x:-11*s,z:a.z}];people.push(a);}
}

/* ---------- drawing ---------- */
const tags=new Map(), floats=[];
function label(id,x,y,z,html,cls=''){let e=tags.get(id);if(!e){e={el:document.createElement('div')};$('tags').appendChild(e.el);tags.set(id,e);}
  if(e.html!==html){e.html=html;e.el.innerHTML=html;}if(e.cls!==cls){e.cls=cls;e.el.className='tag '+cls;}e.used=true;const pin=cls==='alert',v=new T.Vector3(x,y,z).project(cam),w=innerWidth,h=innerHeight;
  e.el.style.transform=`translate(${pin?clamp((v.x+1)/2*w,52,w-52):(v.x+1)/2*w}px,${pin?clamp((1-v.y)/2*h,150,h-150):(1-v.y)/2*h}px) translate(-50%,-100%)`;}
const floatText=(x,y,z,t,cls='')=>{if(floats.length<14)floats.push({x,y,z,t,cls,age:0,id:'f'+Math.random()});};
function drawPerson(a,dt){
  const walking=a===me?a.moving:a.path.length>0&&a.pose!=='mop';
  let k=walking?'walk':a.pose;if(a===me&&carry)k=walking?'carry':'hold';if(a.onChair)k='lie';
  M.pose(a.p,k,time,a===me?1.25:1);
  let d=(a.face??a.ry)-a.ry;d=Math.atan2(Math.sin(d),Math.cos(d));a.ry+=d*Math.min(1,dt*12);
  a.p.root.position.set(a.x,0,a.onChair?a.z-.12:a.z);a.p.root.rotation.y=a.ry;
}
function light(){
  const e=clamp((S.t-16)/3);   // evening
  sun.intensity=2-e*1.3;sun.color.set('#ffe9c8').lerp(new T.Color('#ff9d63'),e);sun.position.x=6-e*14;hemi.intensity=2.1-e*.6;hemi.color.set('#fff1dc').lerp(new T.Color('#ffd0a0'),e*.7);
  glow.intensity=3+e*6;neonMesh.material.opacity=.75+e*.25;
}
function frame(dt){
  time+=dt;for(const a of people)drawPerson(a,dt);drawPerson(me,dt);
  const near=[me,...people].some(a=>Math.abs(a.x)<.9&&Math.abs(a.z-G.F)<1.1);door.rotation.y+=((near?1.5:0)-door.rotation.y)*Math.min(1,dt*7);
  if(car){car.position.x+=car.userData.v*dt;if(Math.abs(car.position.x)>24){scene.remove(car);car=null;carIn=rnd(3,9);}}
  else if((carIn-=dt)<0){const s=pick([-1,1]);car=M.car(pick(['#8a3b32','#3f5a6b','#d8d4cb','#c08f3f','#2f3338']));car.position.set(-23*s,-.05,G.F+(s>0?6.9:4.3));car.rotation.y=s>0?0:Math.PI;car.userData.v=s*7;scene.add(car);}
  light();
  const w=innerWidth,h=innerHeight,asp=w/h;if(cv.dataset.s!==w+'x'+h){cv.dataset.s=w+'x'+h;R3.setSize(w,h,false);cam.aspect=asp;cam.updateProjectionMatrix();}
  const dist=(asp<.8?18.5:15)*zoom, lim=Math.max(0,G.W/2-dist*.36*asp+.5), tx=clamp(me.x,-lim,lim), tz=clamp(me.z-.4,-G.F+3.2,G.F);
  const k=me.camOk?Math.min(1,dt*5):1;me.camOk=true;me.cx=(me.cx||0)+(tx-(me.cx||0))*k;me.cz=(me.cz||0)+(tz-(me.cz||0))*k;
  cam.position.set(me.cx,dist*.86,me.cz+dist*.51);cam.lookAt(me.cx,0,me.cz);
  for(const e of tags.values())e.used=false;
  for(const c of clients()){
    const mine=c.appt&&c.appt.artist===0, bar=`<i class="pat"><b style="width:${Math.round(clamp(c.left)*20)*5}%;background:${c.left>.5?'#6fae6f':c.left>.25?'#e2b866':'#d0503f'}"></b></i>`;
    if(!c.appt&&c.st!=='leave')label('c'+c.lead.id,c.x,2.05+(G.counter.indexOf(c.spot)%2>0?.75:0),c.z,`Walk-in ${c.lead.name}${bar}`,'alert');
    else if(mine&&(c.st==='wait'||c.st==='in'))label('c'+c.lead.id,c.x,c.pose==='sit'?1.75:2.05,c.z,`${c.lead.name} for you${bar}`,'alert');
    else if(mine&&c.st==='chair')label('c'+c.lead.id,c.x,1.6,c.z,`${c.lead.name} is ready${bar}`,'alert');
    else if(c.appt&&(c.st==='wait')&&c.left<.5)label('c'+c.lead.id,c.x,1.75,c.z,`${c.lead.name}${bar}`);
  }
  for(const s of S.staff){const a=staffer(s.id);if(a)label('s'+s.id,a.x,1.95,a.z,a.job?`${s.name}<i class="pat"><b style="width:${Math.round(a.prog*50)*2}%;background:#7fa6d8"></b></i>`:s.name,'staff');}
  if(me.st==='work')label('me',me.x,1.95,me.z,`Tattooing<i class="pat"><b style="width:${Math.round(me.prog*100)}%;background:#7fa6d8"></b></i>`,'staff');
  if(boxes.length&&!carry)label('box',G.drop.x+.3,.9,G.drop.z,'Delivery','staff');
  for(const f of [...floats]){f.age+=dt;if(f.age>1.9){floats.splice(floats.indexOf(f),1);continue;}label(f.id,f.x,f.y+f.age*.6,f.z,f.t,'float '+f.cls);}
  for(const[k,e]of tags)if(!e.used){e.el.remove();tags.delete(k);}
  R3.render(scene,cam);
}

/* ---------- hud and loop ---------- */
let act=null;
function hud(){
  header();act=options();
  const closing=S.t>=CLOSE&&!inside().length&&me.st!=='work', b=$('act');
  b.hidden=!act&&!closing;b.textContent=act?act.label:closing?'Close up for the day':'';
  b.classList.toggle('primary',true);$('hint').textContent=hint(closing);
}
function hint(closing){
  if(me.st==='work')return `Tattooing ${me.job.lead.name}…`;
  if(closing)return messes.length>2?'Closing time. Mop up first if you like.':'Closing time. Lock up when you are ready.';
  if(carry)return 'Take the boxes to the shelf on the right.';
  const c=clients(), ready=c.find(x=>x.st==='chair'&&x.appt.artist===0), w=c.find(x=>!x.appt&&x.st==='wait'), m=waitingFor(0).find(x=>x.st==='wait');
  if(ready)return `${ready.lead.name} is in your chair. Walk over and start.`;
  if(m&&!chairTaken(0))return `${m.lead.name} is waiting for you by the door.`;
  if(w)return `${w.lead.name} is at the counter. Go and talk to them.`;
  if(S.leads.length)return `${S.leads.length} message${S.leads.length>1?'s':''} on your phone. Reply to fill the day.`;
  if(boxes.length)return 'A delivery is waiting by the door.';
  if(messes.length>3)return 'The floor is dirty. Walk over the mess to clean it.';
  const g=GOALS[S.goal];return g?`Goal: ${g.t}, pays ${usd(g.pay)}`:'';
}
let last=0, running=false, slow=.016, quality=2, settle=4;
function loop(now){
  requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000||0);last=now;
  if(!running||!ok)return;
  if(!$('sheet').hidden){frame(dt);return;}
  movePlayer(me.st==='work'?0:dt);
  const speed=me.st==='work'?(fast?14:8):fast?4:1;
  for(let left=dt*speed;left>0;left-=.05)step(Math.min(.05,left));
  if(!running)return;
  if(me.st!=='work'){const m=messes.find(m=>Math.hypot(m.x-me.x,m.z-me.z)<.75);me.pose=m&&!me.moving&&!carry?'mop':'idle';if(m&&!carry){m.p-=dt/(me.moving?1.1:.55);if(m.p<=0){wipe(m);Sound.clean();}}}
  Sound.buzz(me.st==='work'||people.some(a=>a.job&&Math.hypot(a.x-me.x,a.z-me.z)<2.6));
  if(signature()!==sig)refresh();
  frame(dt);hud();
  // slow phone: draw fewer pixels, then drop shadows
  slow=slow*.98+dt*.02;if(slow>.034&&quality&&(settle-=dt)<0){quality--;settle=4;if(quality===1)R3.setPixelRatio(1);else{sun.castShadow=false;}cv.dataset.s='';}
  if((saveIn-=dt)<0){saveIn=5;save();}
}
function refresh(){if(!ok)return;build();syncStaff();syncMess();syncBoxes();}
function open(){document.body.classList.remove('panel');$('sheet').hidden=true;running=true;refresh();badge();if(ok)hud();}
function pause(){running=false;joy.x=joy.y=0;joy.on=false;$('stick').hidden=true;Sound.buzz(false);if(S)save();}
function reset(){ // new day or new shop: empty the floor
  if(!ok)return;for(const a of people)scene.remove(a.p.root);people=[];messes.forEach(m=>scene.remove(m.g));messes=[];boxes.forEach(b=>scene.remove(b));boxes=[];carry=0;
  G=layoutFor(S.prem);Object.assign(me,{x:0,z:G.F-1.2,ry:Math.PI,face:Math.PI,path:[],st:'',job:null,pose:'idle',camOk:false,cx:0,cz:0});
  build();syncStaff();for(const a of people){const h=homeOf(a);a.x=h.x;a.z=h.z;}
}

/* ---------- controls ---------- */
function press(){if(act)act.fn();else if(S.t>=CLOSE&&!inside().length&&me.st!=='work')closeDay();}
$('act').onclick=press;
let start=null;const touches=new Map();let pinch=0;
cv.addEventListener('pointerdown',e=>{touches.set(e.pointerId,e);if(touches.size===2){const[a,b]=[...touches.values()];pinch=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)*zoom;start=null;joy.x=joy.y=0;$('stick').hidden=true;return;}
  try{cv.setPointerCapture(e.pointerId);}catch(_){}start={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),drag:false};});
cv.addEventListener('pointermove',e=>{if(touches.has(e.pointerId))touches.set(e.pointerId,e);
  if(touches.size===2){const[a,b]=[...touches.values()];zoom=clamp(pinch/Math.max(30,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),.6,1.7);return;}
  if(!start||e.pointerId!==start.id)return;let dx=e.clientX-start.x,dy=e.clientY-start.y;const d=Math.hypot(dx,dy);if(d>9)start.drag=true;if(!start.drag)return;
  const m=52,k=Math.min(1,d/m);joy.x=dx/d*k;joy.y=dy/d*k;const s=$('stick');s.hidden=false;s.style.transform=`translate(${start.x-52}px,${start.y-52}px)`;s.firstElementChild.style.transform=`translate(${joy.x*34}px,${joy.y*34}px)`;});
const up=e=>{touches.delete(e.pointerId);if(!start||e.pointerId!==start.id)return;const tap=!start.drag&&performance.now()-start.t<400&&e.type==='pointerup';joy.x=joy.y=0;$('stick').hidden=true;start=null;
  if(tap&&me.st!=='work'&&ok){const r=new T.Raycaster();r.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const p=new T.Vector3();if(r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),p))route(me,p.x,p.z);}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*(1+e.deltaY*.001),.6,1.7);},{passive:false});
addEventListener('keydown',e=>{if(!running||!$('sheet').hidden)return;const k=e.key.toLowerCase();keys[k]=true;if((k==='e'||k===' ')&&!e.repeat){e.preventDefault();press();}});
addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);addEventListener('blur',()=>{for(const k in keys)delete keys[k];});
$('fast').onclick=()=>{fast=!fast;$('fast').classList.toggle('on',fast);};
$('mute').onclick=()=>{S.mute=!S.mute;Sound.buzz(false);$('mute').textContent=S.mute?'Sound off':'Sound on';save();};
$('phone').onclick=()=>show('book');

return {init(){init();requestAnimationFrame(loop);$('mute').textContent=S.mute?'Sound off':'Sound on';},open,pause,reset,step,artistBusy,
  // used by the automated tests
  dbg:{get me(){return me;},get people(){return people;},get G(){return G;},get messes(){return messes;},options,clients,inside,toChair,assign,startWork,wipe,chairTaken,leave,frame:d=>frame(d),render:()=>R3.info.render}};
})();

World.init();World.reset();show('floor');
