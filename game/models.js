'use strict';
/* Every 3D model in the game, built from code. Units are metres; models face +z. */
const Models=(()=>{
const T=THREE, mats={}, geos={};
const mat=(color,rough=.8,metal=0,glow=0)=>mats[[color,rough,metal,glow]]||(mats[[color,rough,metal,glow]]=new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,emissive:glow?color:0,emissiveIntensity:glow}));
const geo=(k,f)=>geos[k]||(geos[k]=f());
// box with soft edges
const rbox=(w,h,d,r=.03)=>geo('b'+[w,h,d,r],()=>{
  const x=w/2-r,y=h/2-r,s=new T.Shape();s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:2});g.translate(0,0,-(d/2-r));return g;});
const cyl=(a,b,h,n=16)=>geo('c'+[a,b,h,n],()=>new T.CylinderGeometry(a,b,h,n));
const sph=(r,n=14)=>geo('s'+[r,n],()=>new T.SphereGeometry(r,n,Math.ceil(n*.75)));
const cap=(r,l)=>geo('p'+[r,l],()=>new T.CapsuleGeometry(r,l,4,10));
function add(parent,g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
const box=(p,w,h,d,m,x,y,z,ry=0,r)=>add(p,rbox(w,h,d,r),m,x,y,z,0,ry,0);

function canvasTex(w,h,draw,rx=1,ry=1){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;return t;}
const R=(a,b)=>a+Math.random()*(b-a);
const speckle=(g,w,h,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${a})`;g.fillRect(R(0,w),R(0,h),2,2);}};
const planks=(hue,sat,lum)=>(g,w,h)=>{const n=8,pw=w/n;for(let i=0;i<n;i++){let y=-R(0,h/2);while(y<h){const l=h*.5;g.fillStyle=`hsl(${hue+R(-2,3)},${sat+R(-2,3)}%,${lum+R(-2,3)}%)`;g.fillRect(i*pw,y,pw,l);
  for(let k=0;k<9;k++){g.strokeStyle='rgba(40,20,8,.16)';g.lineWidth=R(.5,2);g.beginPath();const x=i*pw+R(3,pw-3);g.moveTo(x,y);g.bezierCurveTo(x+R(-5,5),y+l/3,x+R(-5,5),y+l*.66,x+R(-3,3),y+l);g.stroke();}
  g.fillStyle='rgba(15,6,2,.6)';g.fillRect(i*pw,y,pw,2);y+=l;}g.fillStyle='rgba(15,6,2,.6)';g.fillRect(i*pw,0,2,h);}};
const checker=(g,w,h)=>{for(let x=0;x<4;x++)for(let y=0;y<4;y++){g.fillStyle=(x+y)%2?'#d6d1c6':'#26262b';g.fillRect(x*w/4,y*h/4,w/4,h/4);}speckle(g,w,h,3000,.03);g.strokeStyle='rgba(0,0,0,.3)';g.lineWidth=2;for(let i=0;i<4;i++){g.strokeRect(i*w/4,-5,w/4,h+10);g.strokeRect(-5,i*h/4,w+10,h/4);}};
const concrete=lum=>(g,w,h)=>{g.fillStyle=`hsl(220,4%,${lum}%)`;g.fillRect(0,0,w,h);for(let i=0;i<60;i++){const x=R(0,w),y=R(0,h),q=R(20,110),gr=g.createRadialGradient(x,y,0,x,y,q);gr.addColorStop(0,`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},.06)`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-q,y-q,q*2,q*2);}speckle(g,w,h,3500,.05);};
const tiles=(g,w,h)=>{g.fillStyle='#8fa3a8';g.fillRect(0,0,w,h);for(let y=0;y<10;y++)for(let x=-1;x<6;x++){g.fillStyle=y===4||y===5?'#23607a':`hsl(190,12%,${R(82,89)}%)`;g.fillRect(x*w/5+(y%2)*w/10+2,y*h/10+2,w/5-4,h/10-4);}};
const panels=(g,w,h)=>{for(let i=0;i<8;i++){g.fillStyle=`hsl(${R(24,30)},30%,${R(24,31)}%)`;g.fillRect(i*w/8,0,w/8,h);g.fillStyle='rgba(0,0,0,.45)';g.fillRect(i*w/8,0,3,h);for(let k=0;k<6;k++){g.strokeStyle='rgba(0,0,0,.13)';g.beginPath();const x=i*w/8+R(6,w/8-4);g.moveTo(x,0);g.bezierCurveTo(x+R(-6,6),h/3,x+R(-6,6),h*.6,x,h);g.stroke();}}};
const graffiti=(g,w,h)=>{concrete(34)(g,w,h);const col=['#ff4fa3','#4dff9a','#38d6ff','#ffcf3a','#c04bff','#ff6a3c'];g.lineCap='round';g.lineJoin='round';for(let i=0;i<11;i++){const x=R(0,w),y=R(h*.1,h*.9),c=col[i%6];g.strokeStyle=c;g.globalAlpha=.8;g.lineWidth=R(6,20);g.beginPath();g.moveTo(x,y);for(let k=0;k<4;k++)g.quadraticCurveTo(x+R(-90,90),y+R(-60,60),x+R(-90,90),y+R(-60,60));g.stroke();
  if(i%3===0){g.lineWidth=3;for(let k=0;k<3;k++){g.beginPath();const dx=x+R(-40,40);g.moveTo(dx,y);g.lineTo(dx,y+R(30,90));g.stroke();}}}g.globalAlpha=1;};
const bricks=(g,w,h)=>{g.fillStyle='#3a2f2b';g.fillRect(0,0,w,h);const bh=h/12,bw=w/6;for(let r=0;r<12;r++)for(let c=-1;c<7;c++){g.fillStyle=`hsl(${R(10,18)},${R(17,25)}%,${R(30,38)}%)`;g.fillRect(c*bw+(r%2)*bw/2+2,r*bh+2,bw-4,bh-4);}speckle(g,w,h,2500,.05);};
const paving=(g,w,h)=>{g.fillStyle='#8d8a85';g.fillRect(0,0,w,h);speckle(g,w,h,5000,.05);g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=3;g.strokeRect(0,0,w,h);};
const asphalt=(g,w,h)=>{g.fillStyle='#34353a';g.fillRect(0,0,w,h);speckle(g,w,h,9000,.05);};
const texMat=(draw,w,h,rx,ry,rough=.85)=>new T.MeshStandardMaterial({map:canvasTex(w,h,draw,rx,ry),roughness:rough});

/* ---------- people ---------- */
const HAIR=['#1d1714','#3b2417','#6b4425','#a8763e','#8c2f22','#d9d2c4','#3d5d75','#7b3b63'];
const CLOTH=['#8a3b32','#3f5a6b','#c08f3f','#4d6b4a','#6b5876','#c9bfae','#2f3338','#b0654a','#7a8b94'];
const PANTS=['#28303c','#1f1f23','#4a4238','#3d4c61','#6a6253'];
const STYLE=['short','bun','long','mohawk','beanie','bald','bob','short','bob'];
const P=a=>a[Math.random()*a.length|0];
// a coil tattoo machine, needle pointing down, a little oversized so it reads from above
function coil(g,x,y,z,rx=0,rz=0){const m=new T.Group();m.position.set(x,y,z);m.rotation.set(rx,0,rz);g.add(m);const brass=mat('#c9a14a',.3,.8), st=mat('#b9bec4',.28,.85);
  add(m,cyl(.006,.003,.07,6),st,0,-.1,0);add(m,cyl(.02,.017,.08,10),st,0,-.04,0);box(m,.035,.02,.15,brass,0,.01,-.05,0,.004);box(m,.035,.13,.02,brass,0,.07,-.125,0,.004);
  for(const q of[-.04,-.088]){add(m,cyl(.021,.021,.07,12),mat('#a5241c',.4),0,.055,q);add(m,cyl(.024,.024,.008,12),mat('#ded6c4',.7),0,.092,q);}
  box(m,.022,.012,.13,st,0,.108,-.045,0,.003);add(m,cyl(.007,.007,.05,6),brass,0,.135,-.035);return m;}
function person(o={}){
  const skin=mat(o.skin||'#c68e66',.65), hair=mat(o.hair||P(HAIR),.9), shirt=mat(o.shirt||P(CLOTH),.9), pants=mat(o.pants||P(PANTS),.9), shoe=mat('#1a1818',.6), style=o.style||P(STYLE), long=o.sleeves??Math.random()<.4;
  const root=new T.Group();root.scale.setScalar(1.12);const hips=new T.Group(), up=new T.Group(); hips.position.y=.84; root.add(hips); hips.add(up);
  const leg=s=>{const th=new T.Group(), sh=new T.Group();th.position.set(.105*s,0,0);hips.add(th);
    add(th,cap(.092,.24),pants,0,-.2,0);sh.position.y=-.41;th.add(sh);add(sh,cap(.075,.24),pants,0,-.17,0);const ft=new T.Group();ft.position.y=-.38;ft.rotation.y=.16*s;sh.add(ft);add(ft,rbox(.13,.1,.27,.04),shoe,0,0,.045);return{th,sh,ft};};
  const L=leg(-1), Rr=leg(1);
  const body=add(up,cap(.18,.3),shirt,0,.28,0);body.scale.set(1.12,1,.72);
  add(up,cap(.17,.02),pants,0,.02,0).scale.set(1.05,.8,.74);
  const arm=s=>{const a=new T.Group(), f=new T.Group();a.position.set(.235*s,.5,0);a.rotation.z=.1*s;up.add(a);
    add(a,sph(.085,10),shirt,0,0,0);add(a,cap(.06,.16),shirt,0,-.12,0);f.position.y=-.26;a.add(f);
    add(f,cap(.048,.18),long?shirt:skin,0,-.1,0);
    if(o.ink)for(const y of[-.04,-.1,-.16])add(f,cyl(.052,.052,.022,10),mat('#27313c',.8),0,y,0,.25*s);
    add(f,sph(.056,10),o.gloves?mat('#17171a',.45):skin,0,-.25,0);return{a,f};};
  const Al=arm(-1), Ar=arm(1);
  if(o.apron){box(up,.3,.5,.05,mat(o.apron,.85),0,.2,.13);box(up,.04,.22,.03,mat(o.apron,.85),-.09,.5,.115);box(up,.04,.22,.03,mat(o.apron,.85),.09,.5,.115);}
  add(up,cyl(.06,.07,.1,10),skin,0,.61,0);
  const head=new T.Group();head.position.y=.8;up.add(head);
  add(head,sph(.165,18),skin).scale.set(.94,1.08,1);
  const eyes=[],brows=[];for(const s of[-1,1]){eyes.push(add(head,sph(.021,8),mat('#1a1412',.3),.06*s,.015,.152));brows.push(add(head,rbox(.055,.014,.02,.005),hair,.06*s,.065,.155));add(head,sph(.035,8),skin,.155*s,0,0);}
  add(head,sph(.026,8),skin,0,-.03,.168);const mouth=add(head,geo('mouth',()=>{const q=new T.TorusGeometry(.034,.0075,6,12,Math.PI);q.rotateZ(Math.PI);q.translate(0,.012,0);return q;}),mat('#7a3a33',.7),0,-.085,.152);
  const capG=geo('hair',()=>new T.SphereGeometry(.18,18,10,0,7,0,1.75));
  if(style!=='bald'&&style!=='mohawk'){const h=add(head,capG,style==='beanie'?shirt:hair,0,.028,-.018,-.28);h.scale.set(.98,1.06,1.03);}
  if(style==='bun')add(head,sph(.08,10),hair,0,.17,-.12);
  if(style==='long')add(head,rbox(.29,.4,.1,.045),hair,0,-.13,-.125);
  if(style==='bob'){for(const s of[-1,1])add(head,rbox(.07,.24,.22,.03),hair,.145*s,-.05,-.04);add(head,rbox(.28,.24,.09,.04),hair,0,-.05,-.13);}
  if(style==='mohawk')for(let i=0;i<6;i++)add(head,rbox(.06,.11,.075,.025),hair,0,.17-Math.abs(i-1.6)*.028,.11-i*.062,-.2*(i-2));
  if(style==='beanie')add(head,cyl(.178,.178,.055,16),shirt,0,.055,-.005);
  if(o.beard)add(head,rbox(.19,.11,.09,.035),hair,0,-.12,.095);
  if(o.clip){box(Al.f,.2,.26,.02,mat('#d9cfb8'),.05,-.28,.06);}
  let tool=null;if(o.gloves){tool=coil(Ar.f,0,-.31,0,1.45);tool.scale.setScalar(1.25);tool.visible=false;}
  // everyone walks a little differently
  return {root,hips,up,head,L,R:Rr,Al,Ar,tool,eyes,brows,mouth,sc:1.12,dim:{sx:.235,sy:.5,sz:0,ua:.26,fa:.18,hx:.105,th:.41,sh:.38,an:.05},dress(){},tattoo(){},dispose(){},face:.25,blink:R(1,4),phase:Math.random()*6,char:{stride:R(.92,1.08),bounce:R(.7,1.5),sway:R(.6,1.6),arms:R(.7,1.2),lean:R(-.02,.05)}};
}
// props for Motion
function phone(){const g=new T.Group();g.position.set(0,-.3,.045);g.rotation.x=.5;box(g,.075,.14,.014,dark(),0,0,0,0,.005);box(g,.064,.12,.004,mat('#a9dcf2',.4,0,.9),0,0,-.008,0,.001);return g;}
function towel(){const g=new T.Group();g.position.set(0,-.3,.02);box(g,.12,.05,.1,mat('#efece6',.95),0,0,0,.3,.018);return g;}
function mop(){const g=new T.Group();add(g,cyl(.014,.014,1.3,6),mat('#c9a14a'),0,.67,0);box(g,.34,.05,.13,mat('#e9e4da',.95),0,.0,0,0,.02);add(g,cyl(.03,.04,.08,8),mat('#3f5a6b',.6),0,.06,0);return g;}

/* ---------- furniture ---------- */
const leather=()=>mat('#1c1b1e',.42), steel=()=>mat('#b9bec4',.28,.85), wood=()=>mat('#5b3a24',.6), dark=()=>mat('#26221f',.7);
function tattooChair(g,x,z,pro,color){const c=new T.Group();c.position.set(x,0,z);g.add(c);const pad=mat(color,.42);
  add(c,cyl(.34,.38,.06,24),steel(),0,.03,.05);add(c,cyl(.07,.09,.42),steel(),0,.25,.05);
  box(c,.62,.14,.62,pad,0,.52,.02,0,.05);const b=box(c,.6,.14,.86,pad,0,.8,-.56,0,.05);b.rotation.x=.72;
  if(pro)for(const s of[-1,1]){box(c,.05,.1,.7,steel(),.33*s,.45,.02,0,.015);add(c,cyl(.05,.05,.05,12),steel(),.35*s,.56,-.28,0,0,1.57);}
  const f=box(c,.54,.12,.66,pad,0,.48,.64,0,.05);f.rotation.x=.12;box(c,.3,.12,.2,pad,0,1.16,-.93,0,.05).rotation.x=.72;
  for(const s of[-1,1]){add(c,cyl(.025,.025,.2,8),steel(),.38*s,.6,-.02);box(c,.12,.07,.55,pad,.39*s,.72,.02,0,.03);}}
function stool(g,x,z){add(g,cyl(.2,.2,.09,20),leather(),x,.5,z);add(g,cyl(.03,.03,.44,8),steel(),x,.25,z);add(g,cyl(.22,.25,.04,20),steel(),x,.04,z);}
function cart(g,x,z){box(g,.42,.04,.62,steel(),x,.82,z);box(g,.42,.04,.62,steel(),x,.4,z);for(const a of[-1,1])for(const b of[-1,1])add(g,cyl(.015,.015,.8,6),steel(),x+.18*a,.42,z+.28*b);
  ['#b3261e','#1f5fa8','#e0b02e','#2f7d4a','#1a1a1c','#7a3b8f'].forEach((c,i)=>{const px=x-.1+(i%2)*.13,pz=z-.22+(i>>1)*.12;add(g,cyl(.032,.032,.1,10),mat(c,.35),px,.89,pz);add(g,cyl(.012,.026,.045,8),mat('#e9e4da',.5),px,.96,pz);});
  box(g,.12,.05,.2,mat('#e9e4da',.9),x+.04,.865,z+.2);coil(g,x-.12,.865,z+.2,0,1.57);box(g,.34,.16,.2,mat('#7fa6b8',.6),x,.5,z);}
function lampStand(g,x,z,s){add(g,cyl(.16,.18,.04),dark(),x,.02,z);add(g,cyl(.018,.018,1.7,8),dark(),x,.86,z);add(g,cyl(.014,.014,.6,8),dark(),x-.27*s,1.75,z,0,0,1.35*s);
  add(g,geo('ring',()=>new T.TorusGeometry(.15,.03,8,24)),mat('#fff3d6',.4,0,1.6),x-.56*s,1.8,z,1.57);}
function sofa(g,x,z,fancy,color){const m=mat(color,fancy?.45:.9);box(g,.86,.28,2.5,m,x,.28,z,0,.06);box(g,.24,.62,2.5,m,x-.32,.55,z,0,.08);for(const s of[-1,1])box(g,.86,.46,.22,m,x,.42,z+1.24*s,0,.08);
  for(let i=-1;i<2;i++)box(g,.6,.16,.72,m,x+.08,.45,z+i*.74,0,.06);box(g,.12,.36,.36,mat('#c08f3f',.9),x-.12,.68,z-.85,.3,.05);}
function plant(g,x,z,h=1){add(g,cyl(.2,.15,.34),mat('#c9bfae',.8),x,.17,z);const lf=mat('#3f6b43',.75), lf2=mat('#5a8a4e',.75);
  const l=geo('leaf',()=>{const q=new T.SphereGeometry(.5,8,6);q.scale(.22,1,.05);q.translate(0,.5,0);return q;});
  for(let i=0;i<13;i++){const o=add(g,l,i%2?lf:lf2,x,.3,z);o.rotation.set(R(.25,1.0),i*2.4,0,'YXZ');o.scale.setScalar(R(.6,.95)*h);}}
function desk(g,x,z,w){box(g,w,1.02,.62,mat('#2f4a46',.7),x,.51,z,0,.03);box(g,w+.12,.07,.78,wood(),x,1.06,z,0,.02);
  for(let i=0;i<w/.32-1;i++)box(g,.03,.86,.02,wood(),x-w/2+.2+i*.32,.52,z+.32,0,.008);
  const sx=x+w/2-.55;box(g,.56,.36,.04,dark(),sx,1.38,z-.02,Math.PI,.015);box(g,.5,.3,.01,mat('#8fd0e0',.4,0,.8),sx,1.38,z-.045,0,.004);add(g,cyl(.03,.03,.12,8),dark(),sx,1.15,z);box(g,.22,.02,.16,dark(),sx,1.1,z,0,.008);box(g,.42,.02,.14,mat('#d8d4cb'),sx,1.105,z-.23,0,.008);
  box(g,.34,.14,.3,dark(),x-w/2+.35,1.16,z,0,.03);box(g,.24,.12,.02,mat('#ffcf7a',.4,0,.7),x-w/2+.35,1.28,z-.06,0,.006);
  add(g,cyl(.05,.04,.1,12),mat('#b23b2e'),x-.05,1.14,z+.1);box(g,.2,.03,.26,mat('#e9e4da'),x+.18,1.11,z+.14,.3,.008);}
function shelf(g,x,z,s,stock){const w=wood();for(const y of[.1,.62,1.14,1.66])box(g,.42,.05,1.5,w,x,y,z,0,.012);for(const q of[-1,1])box(g,.42,1.75,.05,w,x,.88,z+.74*q,0,.012);
  const col={needle:'#7fa6b8',ppe:'#d8d4cb',ink:'#b3261e'};let row=0;for(const k in col){const n=Math.min(10,Math.ceil(stock[k]/2));for(let i=0;i<n;i++){const zz=z-.62+(i%10)*.137;
    if(k==='ink')add(g,cyl(.045,.045,.18,10),mat(['#b3261e','#1f5fa8','#e0b02e','#2f7d4a','#1a1a1c'][i%5],.35),x-.04*s,1.26,zz);else box(g,.28,k==='ppe'?.2:.26,.12,mat(col[k],.8),x-.03*s,(row?.75:.26),zz,0,.012);}row++;}}
function sink(g,x,z,s,auto){box(g,.55,.86,1.3,mat('#d8d4cb',.6),x,.43,z,0,.02);box(g,.6,.05,1.36,mat('#3a3a3e',.4),x,.89,z,0,.012);box(g,.36,.02,.44,steel(),x,.92,z+.28,0,.01);add(g,cyl(.018,.018,.26,8),steel(),x+.2*s,1.04,z+.28);add(g,cyl(.014,.014,.2,8),steel(),x+.1*s,1.17,z+.28,0,0,1.57);add(g,cyl(.04,.04,.15,10),mat('#6fae9f',.4),x+.18*s,1,z+.56);
  if(auto){box(g,.46,.36,.5,mat('#e8eaec',.35,.2),x,1.1,z-.33,0,.05);add(g,cyl(.13,.13,.03,20),steel(),x-.24*s,1.1,z-.36,0,0,1.57);box(g,.02,.05,.08,mat('#7be08a',.4,0,1.2),x-.24*s,1.2,z-.14,0,.006);}
  box(g,.03,.7,.9,mat('#a9c4cc',.08,.7),x+.24*s,1.75,z,0,.01);}
function table(g,x,z){box(g,.55,.05,.95,wood(),x,.4,z,0,.015);for(const a of[-1,1])for(const b of[-1,1])add(g,cyl(.02,.02,.38,6),dark(),x+.21*a,.2,z+.4*b);box(g,.22,.02,.3,mat('#b0654a'),x-.05,.435,z-.2,.3,.006);box(g,.22,.02,.3,mat('#3f5a6b'),x+.05,.435,z+.15,-.4,.006);}
// clean paper and film over the tattoo chair, and the tray you carry to it
function wrap(){const g=new T.Group(),p=mat('#cfe3ea',.55),b=new T.Group();box(g,.5,.012,.66,p,0,.597,.02,0,.004);b.position.set(0,.8,-.56);b.rotation.x=.72;box(b,.5,.012,.88,p,0,.077,0,0,.004);g.add(b);const f=new T.Group();f.position.set(0,.48,.64);f.rotation.x=.12;box(f,.5,.012,.68,p,0,.067,0,0,.004);g.add(f);return g;}
function tray(col,paper){const g=new T.Group();box(g,.4,.02,.28,steel(),0,0,0,0,.01);for(const[w,d,x,z]of[[.4,.012,0,.14],[.4,.012,0,-.14],[.012,.28,.2,0],[.012,.28,-.2,0]])box(g,w,.045,d,steel(),x,.02,z,0,.004);
  add(g,cyl(.03,.03,.09,12),mat(col,.35),-.12,.055,-.05);add(g,cyl(.011,.024,.04,8),mat('#e9e4da',.5),-.12,.115,-.05);box(g,.14,.014,.05,mat('#7fa6b8',.6),-.08,.02,.07,0,.004);if(paper)box(g,.17,.004,.2,mat('#f4efe2',.8),.09,.018,0,.15,.001);return g;}
function deliveryBox(){const g=new T.Group();box(g,.42,.3,.34,mat('#b98a55',.9),0,.15,0,0,.012);box(g,.08,.305,.345,mat('#d9c39a',.7),0,.15,0,0,.006);return g;}
const splats=[0,1,2,3].map(()=>{let g;return()=>g||(g=(()=>{const s=new T.Shape(),n=22;let r=[];for(let i=0;i<n;i++)r.push(R(.1,.17)+(Math.random()<.22?R(.05,.12):0));
  const at=i=>[Math.cos(i/n*6.283)*r[i%n],Math.sin(i/n*6.283)*r[i%n]];s.moveTo(...at(0));for(let i=0;i<n;i++){const[a,b]=at(i),[c,d]=at(i+1);s.quadraticCurveTo(a,b,(a+c)/2,(b+d)/2);}return new T.ShapeGeometry(s,3);})());});
const splatMats=['#1f2030','#54201f','#2b3a4a'].map(c=>new T.MeshStandardMaterial({color:c,roughness:.25,transparent:true,opacity:.78}));
function mess(){const g=new T.Group(), m=P(splatMats);const a=add(g,P(splats)(),m,0,.02,0,-1.57,0,R(0,6));a.castShadow=false;
  for(let i=0;i<4;i++){const d=add(g,P(splats)(),m,R(-.34,.34),.02,R(-.34,.34),-1.57,0,R(0,6));d.scale.setScalar(R(.14,.3));d.castShadow=false;}
  for(let i=0;i<2;i++)add(g,geo('paper',()=>new T.IcosahedronGeometry(.05,0)),mat('#d9d4ca',.95),R(-.3,.3),.05,R(-.3,.3)).scale.y=.7;return g;}
function car(color){const g=new T.Group(), b=mat(color,.3,.4), gl=mat('#1c252c',.1,.5);box(g,3.9,.5,1.6,b,0,.55,0,0,.14);box(g,2.1,.5,1.4,gl,-.15,1,0,0,.16);box(g,1.7,.06,1.3,b,-.15,1.26,0,0,.02);
  for(const a of[-1,1])for(const z of[-1,1])add(g,cyl(.31,.31,.2,18),mat('#141416',.8),1.2*a,.31,.74*z,1.57);for(const z of[-1,1]){box(g,.05,.13,.3,mat('#fff2cf',.3,0,1.3),1.95,.6,.5*z,0,.02);box(g,.05,.13,.3,mat('#c22a22',.3,0,.9),-1.95,.6,.5*z,0,.02);}return g;}
function tree(g,x,z){add(g,cyl(.07,.11,1.6,8),wood(),x,.8,z);for(let i=0;i<5;i++)add(g,geo('bush',()=>new T.IcosahedronGeometry(.55,1)),mat(i%2?'#4c7344':'#5d8750',.95),x+R(-.35,.35),2+R(-.2,.5),z+R(-.35,.35)).scale.setScalar(R(.7,1.1));}
function frame(tex,w=.5,h=.5){const g=new T.Group();box(g,w+.08,h+.08,.04,dark(),0,0,0,0,.012);const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.9}));m.position.z=.024;g.add(m);return g;}
function neon(text,w,h,color,font=['','italic 700','Georgia,serif']){const t=canvasTex(1024,256,(g,a,b)=>{g.fillStyle='#000';g.fillRect(0,0,a,b);let q=130;do{g.font=`${font[1]} ${q}px ${font[2]}`;q-=6;}while(g.measureText(text).width>a-110&&q>30);
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.shadowColor=color;g.shadowBlur=46;g.strokeStyle=color;g.lineWidth=9;g.strokeText(text,a/2,b/2);g.strokeText(text,a/2,b/2);g.shadowBlur=8;g.strokeStyle='#fffaf4';g.lineWidth=3;g.strokeText(text,a/2,b/2);});
  return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));}

/* ---------- decorations, each centred on the origin ---------- */
// a part that keeps moving: pivot, then fn(time, group) every frame
const live=(g,x,y,z,fn)=>{const q=new T.Group(),i=new T.Group();q.position.set(x,y,z);q.userData.live=fn;i.position.set(-x,-y,-z);q.add(i);g.add(q);return i;};
const decor={
  cactus(g){const m=mat('#4f7a4c',.8);add(g,cyl(.2,.15,.32),mat('#b0654a',.85),0,.16,0);add(g,cap(.13,.7),m,0,.75,0);for(const[s,y,l]of[[1,.75,.3],[-1,.95,.22]]){add(g,cap(.07,.14),m,.17*s,y,0,0,0,1.57);add(g,cap(.07,l),m,.27*s,y+.16,0);}add(g,sph(.06,8),mat('#ff7fa8',.7),0,1.26,0);},
  lava(g){add(g,cyl(.24,.24,.04,20),wood(),0,.52,0);add(g,cyl(.03,.03,.5,8),dark(),0,.26,0);add(g,cyl(.17,.19,.03,16),dark(),0,.02,0);add(g,cyl(.055,.09,.12,14),steel(),0,.6,0);add(g,cyl(.045,.085,.32,14),mat('#ff7a3c',.3,0,1),0,.82,0);add(g,cyl(.03,.048,.08,14),steel(),0,1.02,0);for(let i=0;i<4;i++)add(live(g,0,0,0,(t,q)=>{const u=(t*.07+i*.27)%1,a=i*1.9;q.position.set(Math.cos(a)*.012,.69+u*.25,Math.abs(Math.sin(a))*.012);q.scale.setScalar(Math.sin(u*Math.PI)*.9+.1);}),sph(.03+i%2*.012,8),mat('#ffd36b',.3,0,1.6),(i-1.5)*.02,0,.05-.004*i);},
  guitar(g){const w=mat('#a63c30',.3);for(const s of[-1,1])add(g,cyl(.015,.015,.5,6),dark(),.13*s,.2,-.05,.35,0,.25*s);const b=new T.Group();b.position.set(0,.48,.03);b.rotation.x=-.2;g.add(b);add(b,cyl(.2,.2,.08,24),w,0,0,0,1.57);add(b,cyl(.155,.155,.08,24),w,0,.24,0,1.57);add(b,cyl(.06,.06,.085,16),dark(),0,.1,0,1.57);box(b,.055,.75,.04,wood(),0,.68,.03,0,.01);box(b,.1,.16,.035,dark(),0,1.1,.03,0,.01);box(b,.12,.03,.03,steel(),0,-.08,.05,0,.008);},
  skull(g){const m=mat('#e6dcc6',.7);box(g,.4,.85,.4,mat('#26221f',.6),0,.43,0,0,.02);add(g,sph(.17,18),m,0,1.07,-.02).scale.set(.92,.95,1.05);box(g,.2,.13,.16,m,0,.93,.06,0,.04);for(const s of[-1,1])add(g,sph(.045,10),mat('#1a1412',.9),.065*s,1.05,.13);add(g,sph(.02,6),mat('#1a1412',.9),0,.98,.15);for(let i=-2;i<3;i++)box(g,.022,.045,.02,mat('#cfc3a8',.7),i*.032,.89,.145,0,.006);},
  dog(g){const f=mat('#b98a55',.95),k=mat('#3b2417',.9);add(g,cyl(.42,.44,.14,28),mat('#3f5a6b',.95),0,.07,0);add(g,cyl(.34,.34,.04,28),mat('#d8d4cb',.95),0,.14,0);add(g,cap(.13,.24),f,0,.27,-.04,0,0,1.57);const h=live(g,.16,.3,.05,(t,q)=>{const u=t%13,up=u>8?Math.sin(Math.min(1,(u-8)*2)*1.57)*Math.min(1,(13-u)*2):0;q.rotation.set(-.35*up+Math.sin(t*1.8)*.025,up*Math.sin(t*1.1)*.55,up*Math.sin(t*.9)*.2);q.position.y=.3+up*.05;});add(h,sph(.115,14),f,.2,.31,.12);box(h,.1,.075,.11,f,.24,.27,.22,.3,.03);add(h,sph(.022,8),k,.255,.29,.275);for(const s of[-1,1])box(h,.05,.11,.05,k,.2+.09*s,.36,.08,0,.02);for(const s of[-1,1])add(h,sph(.013,6),k,.21+.045*s,.345,.215);add(live(g,-.2,.27,.02,(t,q)=>{const on=t%13>8?1:t%5<1?.5:.08;q.rotation.y=Math.sin(t*14)*.5*on;}),cap(.03,.2),f,-.27,.25,.1,1.3,.6,0);add(g,cap(.04,.12),f,.05,.2,.2,1.57);},
  arcade(g){const b=mat('#1f1f23',.6),c=mat('#c04bff',.5);box(g,.64,1.55,.5,b,0,.78,-.08,0,.03);box(g,.05,1.6,.62,c,.33,.8,-.04,0,.02);box(g,.05,1.6,.62,c,-.33,.8,-.04,0,.02);box(g,.52,.4,.04,mat('#4fd6e8',.3,0,1),0,1.15,.17,0,.01).rotation.x=-.25;box(g,.6,.08,.32,b,0,.86,.24,0,.02).rotation.x=.15;box(g,.6,.2,.12,mat('#ffcf3a',.4,0,.9),0,1.52,.16,0,.02);for(let i=0;i<5;i++)box(live(g,0,1.15,.195,(t,q)=>{const s=Math.floor(t*2.5);q.position.x=i<4?Math.abs((s*.02)%.16-.08)-.04:Math.sin(t*1.7)*.18;q.position.y=1.15+(i===4?0:-(s%14)*.006);}),.05,.035,.012,mat(i<4?['#ff4fa3','#ffcf3a','#4dff9a','#ffffff'][i]:'#ffffff',.4,0,1.2),i<4?(i-1.5)*.095:0,i<4?1.27:1.0,i<4?.165:.235,0,.004);add(g,cyl(.012,.012,.1,6),steel(),-.15,.95,.24);add(g,sph(.028,8),mat('#d0302a',.3),-.15,1.01,.24);for(let i=0;i<3;i++)add(g,cyl(.025,.025,.03,10),mat(['#d0302a','#4dff9a','#ffcf3a'][i],.3,0,.5),.05+i*.08,.92,.24);},
  jukebox(g){const w=wood();box(g,.78,.95,.46,w,0,.48,0,0,.05);add(g,cyl(.39,.39,.46,28),w,0,.95,0,1.57);add(g,geo('jb',()=>new T.TorusGeometry(.33,.035,8,28,3.14)),mat('#ffb25a',.3,0,1.3),0,.95,.24);for(const s of[-1,1])box(g,.06,.85,.05,mat('#ff4fa3',.3,0,1),.33*s,.5,.23,0,.02);for(let i=0;i<5;i++)add(live(g,0,.95,.28,(t,q)=>q.rotation.z=((t*.12+i/5)%1)*3.14-1.57),sph(.03,8),mat(['#4fd6e8','#ff4fa3','#ffffff'][i%3],.3,0,1.5),0,1.28,.28);box(g,.5,.3,.03,mat('#fff0c8',.4,0,.7),0,.98,.235,0,.01);box(g,.5,.42,.03,dark(),0,.4,.235,0,.01);for(let i=-2;i<3;i++)box(g,.03,.4,.02,steel(),i*.09,.4,.26,0,.006);},
  tank(g){box(g,1.1,.7,.44,wood(),0,.35,0,0,.02);box(g,1.06,.5,.4,mat('#2f9ac0',.08,0,.35),0,.97,0,0,.015);box(g,1.1,.05,.44,dark(),0,1.24,0,0,.012);box(g,1.0,.05,.36,mat('#d9c39a',.9),0,.745,.03,0,.01);const f=['#ff8a2a','#ffd23a','#ff5a6b','#ff8a2a'];f.forEach((c,i)=>{const x=-.36+i*.24,y=.9+(i%2)*.18;const f=live(g,x,y,.205,(t,q)=>{const w=t*(.35+i*.07)+i*2;q.position.x=Math.sin(w)*.42;q.position.y=y+Math.sin(t*.9+i)*.03;q.rotation.y=(1-Math.tanh(Math.cos(w)*7))*1.57;});add(f,sph(.045,8),mat(c,.4,0,.5),x,y,.205).scale.set(1.4,.8,.35);add(f,sph(.02,6),mat(c,.4,0,.5),x-.075,y,.205);});for(let i=0;i<4;i++)add(g,cap(.018,.18+i%2*.1),mat('#3f8a4b',.8,0,.3),-.42+i*.29,.86,.2);},
  bike(g){const k=mat('#17171a',.5),b=mat('#8a2f28',.3,.3),s=steel();for(const z of[-.66,.66]){add(g,geo('tyre',()=>new T.TorusGeometry(.27,.065,10,28)),k,0,.33,z,0,1.57);add(g,cyl(.045,.045,.14,12),s,0,.33,z,0,0,1.57);for(let i=0;i<4;i++)add(g,cyl(.007,.007,.5,5),s,0,.33,z,i*.785);}
    box(g,.24,.28,.36,s,0,.42,.02,0,.05);box(g,.24,.2,.5,b,0,.74,.16,0,.08);box(g,.26,.1,.56,k,0,.74,-.32,0,.045);box(g,.14,.05,.5,b,0,.64,-.62,0,.02);for(const q of[-1,1]){add(g,cyl(.02,.02,.62,8),s,.07*q,.6,.56,-.35);add(g,cyl(.035,.03,.8,10),s,.15*q,.28,-.36,1.5);}add(g,cyl(.016,.016,.62,8),s,0,.95,.42,0,0,1.57);for(const q of[-1,1])add(g,cyl(.024,.024,.12,8),k,.3*q,.95,.42,0,0,1.57);add(g,sph(.09,12),mat('#fff2cf',.3,.2,.6),0,.82,.62);add(g,cyl(.012,.012,.3,6),k,-.13,.15,0,0,0,-.5);}
};

// Collapse a finished static group into one mesh per material, so phones draw it quickly.
function merge(group){
  group.updateMatrixWorld(true);const by=new Map(), out=new T.Group();out.userData.live=[];
  const visit=o=>{
    if(o.userData.live){const pv=new T.Group(),fn=o.userData.live;o.parent.matrixWorld.decompose(pv.position,pv.quaternion,pv.scale);o.userData.live=null;const c=o.clone();o.userData.live=fn;pv.add(c);out.add(pv);out.userData.live.push(t=>fn(t,c));return;}
    for(const k of o.children)visit(k);if(!o.isMesh)return;if(o.material.transparent||o.material.map&&o.geometry.type==='PlaneGeometry'){const c=o.clone();o.matrixWorld.decompose(c.position,c.quaternion,c.scale);out.add(c);return;}
    if(!by.has(o.material))by.set(o.material,[]);let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);by.get(o.material).push(g);};visit(group);
  for(const[m,list]of by){const g=new T.BufferGeometry();for(const[k,n]of[['position',3],['normal',3],['uv',2]]){let len=0;for(const q of list)len+=q.attributes[k].array.length;const a=new Float32Array(len);let i=0;for(const q of list){a.set(q.attributes[k].array,i);i+=q.attributes[k].array.length;}g.setAttribute(k,new T.BufferAttribute(a,n));}
    list.forEach(q=>q.dispose());const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.own=true;out.add(mesh);}
  return out;
}
return {coil,mat,box,add,cyl,rbox,sph,person,phone,towel,mop,tattooChair,stool,cart,lampStand,sofa,plant,desk,shelf,sink,table,wrap,tray,deliveryBox,mess,car,tree,frame,neon,decor,merge,canvasTex,texMat,planks,bricks,paving,asphalt,checker,concrete,tiles,panels,graffiti,HAIR,CLOTH,STYLE};
})();
