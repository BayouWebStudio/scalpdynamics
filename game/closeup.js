'use strict';
/* The client's real 3D body, seen from the artist's stool. It takes the picture you tattoo on, shows their face while
   you work, and wraps the finished ink back around the body for the reveal. Returns null if 3D people are unavailable. */
const Closeup=(()=>{
const T=THREE, V=(x,y,z)=>new T.Vector3(x,y,z);
// at: spot in people-data, bone it rides on, view height in metres, how the body is posed, and a nudge up the body
const SPOT={ // m/f: [nudge up, view height] so the piece sits on open skin
  forearm:{at:'forearm',bone:s=>['Al','Ar'][s]+'.f',rest:s=>'fore'+'AB'[s],m:[0,.2],f:[0,.18],pad:.075,pose(p,s,k){p[s?'Ar':'Al'].a.rotation.z=k*.9;}},
  shoulder:{at:'shoulder',bone:s=>['Al','Ar'][s]+'.a',rest:s=>'arm'+'AB'[s],m:[0,.25],f:[-.01,.22],pose(p,s,k){p[s?'Ar':'Al'].a.rotation.z=k*.12;}},
  calf:{at:'calf',bone:s=>['L','R'][s]+'.sh',rest:s=>'shin'+'lr'[s],m:[0,.25],f:[-.01,.23],pad:.1,pose(p,s,k){p[s?'R':'L'].th.rotation.z=k*.5;}},
  ankle:{at:'ankle',bone:s=>['L','R'][s]+'.sh',rest:s=>'shin'+'lr'[s],m:[.075,.22],f:[.065,.21],pad:.12,pose(p,s,k){p[s?'R':'L'].th.rotation.z=k*.5;}},
  ribs:{at:'ribs',bone:()=>'up',rest:()=>'chest',m:[.02,.33],f:[-.025,.23],deep:1,breath:1,pose(p,s,k){p[s?'Ar':'Al'].a.rotation.z=k*2.5;}},
  chest:{at:'chest',bone:()=>'up',rest:()=>'chest',m:[.07,.3],f:[.045,.24],deep:1,breath:.8,pose(){}},
  'upper back':{at:'back',bone:()=>'up',rest:()=>'chest',m:[.02,.38],f:[.035,.29],deep:1,breath:.6,pose(){}}
};
let scene=null,key,fill,rim,pad,cam,cur=null;
function build(){
  scene=new T.Scene();scene.background=new T.Color('#1b1a1e');
  scene.add(new T.HemisphereLight('#fff1e2','#5a4a42',1.5));
  key=new T.DirectionalLight('#fff0da',2.7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0004;key.shadow.normalBias=.004;scene.add(key,key.target);
  rim=new T.DirectionalLight('#cfe0ff',.45);scene.add(rim,rim.target);
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#23232a';g.fillRect(0,0,512,512);
  for(let i=0;i<9000;i++){const l=20+Math.random()*50|0;g.fillStyle=`rgba(${l},${l},${l+6},.35)`;g.beginPath();g.arc(Math.random()*512,Math.random()*512,Math.random()*2.4,0,7);g.fill();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);
  pad=new T.Mesh(new T.PlaneGeometry(1.2,1.2),new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.5,roughness:.55}));pad.receiveShadow=true;scene.add(pad);
  cam=new T.PerspectiveCamera(20,1,.05,20);
}
const get=(p,path)=>path.split('.').reduce((o,k)=>o[k],p);
function open(look,part,side){
  const gl=World.gl;if(!gl||!People.person)return null;if(!scene)build();close();
  const p=Models.person(look);if(!p.real){p.dispose?.();return null;}
  const s=side<0?0:1,q=SPOT[part],k=s?1:-1;q.pose(p,s,k);p.head.rotation.set(.25,k*.5,0);scene.add(p.root);p.root.updateMatrixWorld(true);
  const e=p.decal[q.at+'AB'[s]],r=p.rest(q.rest(s)),bone=get(p,q.bone(s));
  cur={p,q,s,part,bone,toWorld:new T.Matrix4(),rest:new T.Matrix4().makeTranslation(-r[0],-r[1],-r[2]),h:q[p.sex][1],pos:V(e[6],e[7]+q[p.sex][0],e[8]),nor:V(e[9],e[10],e[11]).normalize()};return cur;
}
function close(){if(cur){scene.remove(cur.p.root);cur.p.dispose();cur=null;}}
// aim the camera at the spot; back = how far to pull away (1 = working distance)
function aim(asp,back=1){
  const c=cur;c.p.root.updateMatrixWorld(true);c.toWorld.multiplyMatrices(c.bone.matrixWorld,c.rest);
  const P=c.pos.clone().applyMatrix4(c.toWorld),N=c.nor.clone().transformDirection(c.toWorld),U=V(0,1,0).transformDirection(c.toWorld),d=c.h/2/Math.tan(10*Math.PI/180)*back;
  U.addScaledVector(N,-U.dot(N)).normalize();const R=U.clone().cross(N);
  cam.aspect=asp;cam.up.copy(U);cam.position.copy(P).addScaledVector(N,d);cam.lookAt(P);cam.near=.05;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  key.position.copy(P).addScaledVector(N,1.1).addScaledVector(U,1).addScaledVector(R,-1.2);key.target.position.copy(P);const sc=key.shadow.camera,w=c.h*1.1*Math.max(1,back);sc.left=sc.bottom=-w;sc.right=sc.top=w;sc.near=.2;sc.far=4;sc.updateProjectionMatrix();
  rim.position.copy(P).addScaledVector(N,-.2).addScaledVector(R,1.4).addScaledVector(U,.4);rim.target.position.copy(P);
  pad.visible=!!c.q.pad;if(c.q.pad){pad.position.copy(P).addScaledVector(N,-c.q.pad);pad.quaternion.copy(cam.quaternion);}
}
const grab=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(World.gl.domElement,0,0,w,h,0,0,w,h);return c;};
function size(w,h){const gl=World.gl;gl.setPixelRatio(1);gl.setSize(w,h,false);World.resized();}
// the still pictures the session draws on: dry skin, clean glossy skin, and where the skin is
function shoot(w,h){
  size(w,h);const gl=World.gl,p=cur.p,S0=[],mesh=[];aim(w/h);gl.render(scene,cam);const dry=grab(w,h);
  p.skins().forEach(m=>S0.push(m.material));const wet=S0[0].clone();wet.roughness=.3;p.skins().forEach(m=>m.material=wet);gl.render(scene,cam);const gloss=grab(w,h);
  const on=new T.MeshBasicMaterial({color:'#fff',toneMapped:false}),off=new T.MeshBasicMaterial({color:'#000',toneMapped:false}),skins=new Set(p.skins()),old=[];
  scene.traverse(m=>{if(m.isMesh){old.push([m,m.material]);m.material=skins.has(m)?on:off;}});const bg=scene.background;scene.background=new T.Color(0);gl.render(scene,cam);const mask=grab(w,h);scene.background=bg;old.forEach(([m,t])=>m.material=t);p.skins().forEach((m,i)=>m.material=S0[i]);wet.dispose();on.dispose();off.dispose();
  return {dry,wet:gloss,mask};
}
// everything the shader needs to lay the finished ink over the body: bind-space camera plus the picture
function art(canvas){aim(canvas.width/canvas.height);return {canvas,m:cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).multiply(cur.toWorld),p:cur.pos.clone(),n:cur.nor.clone(),d:cur.q.deep?.13:.075,on:cur.q.deep?/^(hips|waist|chest|neck|clav.)$/:new RegExp(cur.part==='calf'||cur.part==='ankle'?`^(thigh|knee|shin|foot)${'lr'[cur.s]}$`:`^(clav|arm|elbow|fore|wrist|hand)${'AB'[cur.s]}$`)};}
/* one frame of the client from further away. t: 0 = working distance, 1 = pulled back; spin = your own turn around them */
const E3=V(0,0,0);let back_='#3a3531';
function wide(w,h,t,spin=0){
  const c=cur,e=t*t*(3-2*t);c.q.pose(c.p,c.s,(c.s?1:-1)*(c.part==='ribs'?1-.1*e:1-.72*e));aim(w/h,1);const near=cam.position.clone(),up=cam.up.clone(),P=c.pos.clone().applyMatrix4(c.toWorld),N=c.nor.clone().transformDirection(c.toWorld);
  const leg=c.part==='calf'||c.part==='ankle',mid=V(P.x*.62,leg?.42:P.y*.62+c.p.head.getWorldPosition(E3).y*.38,P.z*.5),dir=V(N.x,0,N.z).normalize();if(c.part!=='upper back'&&dir.z<.8)dir.lerp(V(0,0,1),c.q.deep?.4:.15).normalize();
  dir.applyAxisAngle(V(0,1,0),spin);const far=mid.clone().addScaledVector(dir,leg?2.7:c.part==='forearm'?2.7:2.3).add(V(0,.18,0));
  cam.position.copy(near).lerp(far,e);cam.up.copy(up).lerp(V(0,1,0),e).normalize();cam.lookAt(P.clone().lerp(mid,e));cam.updateMatrixWorld();
  pad.visible=pad.visible&&t<.02;scene.background.set(t>.02?back_:'#1b1a1e');if(t>.02){key.position.copy(mid).add(V(-1.2,1.5,0)).addScaledVector(dir,1.6);key.target.position.copy(mid);const s=key.shadow.camera;s.left=s.bottom=-1.1;s.right=s.top=1.1;s.far=6;s.updateProjectionMatrix();rim.position.copy(mid).add(V(1.5,1,0)).addScaledVector(dir,-1.2);rim.target.position.copy(mid);}
  World.gl.render(scene,cam);return World.gl.domElement;
}
/* their face, in a small square. mood: -1..1, hurt: 0..1, talk: moves the brows, wince: eyes shut */
let faceCam=null,lid=0,nextBlink=2;
function mood(m,o,time){const v={smile:Math.max(0,m)*(1-o.hurt),frown:Math.max(0,-m,o.hurt*.8),browup:o.talk?.45+.3*Math.sin(time*3):o.warn?.8:0,browdown:clamp(o.hurt*1.1+(o.wince||0)-(o.warn||0)*.6),blink:Math.max(o.wince||0,lid,o.hurt*.35)};
  for(const q of cur.p.faces)for(const k in v){const i=q.morphTargetDictionary[k];if(i!==undefined)q.morphTargetInfluences[i]=v[k];}}
function face(g,px,m,o,time){
  if(!cur)return;const p=cur.p,gl=World.gl;faceCam=faceCam||new T.PerspectiveCamera(17,1,.1,10);
  if(time>nextBlink){lid=1;nextBlink=time+2+Math.random()*3;}lid=Math.max(0,lid-.35);mood(m,o,time);
  const s=cur.s?1:-1,back=cur.part==='upper back';p.head.rotation.set((o.look?.32:.06)+Math.sin(time*.7)*.02+(o.wince||0)*.12,back?0:s*(o.look?.45:.12)+Math.sin(time*.5)*.05,(o.wince||0)*.12);
  p.root.updateMatrixWorld(true);const H=p.head.getWorldPosition(V(0,0,0));H.y+=.085*p.sc;faceCam.position.set(H.x+.25*s,H.y+.04,H.z+1.25);faceCam.lookAt(H);
  key.position.set(H.x-.8*s,H.y+1,H.z+1.6);key.target.position.copy(H);rim.position.set(H.x+1*s,H.y+.5,H.z-1);rim.target.position.copy(H);const pv=pad.visible;pad.visible=false;
  const n=Math.min(px,gl.domElement.width,gl.domElement.height),dh=gl.domElement.height;gl.shadowMap.autoUpdate=false;const cs=key.castShadow;key.castShadow=false;gl.setScissorTest(true);gl.setScissor(0,0,n,n);gl.setViewport(0,0,n,n);scene.background.set('#5d554d');const ex=gl.toneMappingExposure;gl.toneMappingExposure=1.6;gl.render(scene,faceCam);gl.toneMappingExposure=ex;scene.background.set('#1b1a1e');gl.setScissorTest(false);gl.setViewport(0,0,gl.domElement.width,dh);gl.shadowMap.autoUpdate=true;key.castShadow=cs;pad.visible=pv;
  g.drawImage(gl.domElement,0,dh-n,n,n,0,0,g.canvas.width,g.canvas.height);
}
return {open,close,shoot,aim,size,art,wide,face,mood,get cur(){return cur;},get scene(){return scene;},get cam(){return cam;},SPOT};
})();
