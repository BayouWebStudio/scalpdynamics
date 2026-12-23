'use strict';
/* How people move. Every frame builds a full pose from what the person is doing, then cross-fades when that changes.
   Feet are placed with leg IK and driven by distance walked, so they never skate. Hands use arm IK, so they touch what they use. */
const Motion=(()=>{
const T=THREE, M=Models, TAU=Math.PI*2;
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v, mix=(a,b,w)=>a+(b-a)*w, ease=v=>{v=cl(v);return v*v*(3-2*v);}, damp=(r,dt)=>1-Math.exp(-r*dt), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];
const KEYS=['hx','hy','hz','hry','hrz','ux','uy','uz','nx','ny','nz','lx','lz','lk','lf','rx','rz','rk','rf','Af','Bf','Ah','Bh','Ap','Bp','Ac','Bc'];
const blank=()=>{const o={qA:new T.Quaternion(),qB:new T.Quaternion()};for(const k of KEYS)o[k]=0;return o;};
const copy=(a,b)=>{for(const k of KEYS)a[k]=b[k];a.qA.copy(b.qA);a.qB.copy(b.qB);};
const E=new T.Euler(), Q=new T.Quaternion(), Q2=new T.Quaternion(), V=new T.Vector3(), m1=new T.Matrix4(), m2=new T.Matrix4();
const vs=Array.from({length:8},()=>new T.Vector3());

/* ---------- limbs ---------- */
// k 'A' is the arm at -x, 'B' the arm at +x. Angles, w is how much of this to blend in.
function arm(o,k,x,y,z,f,w=1){Q.setFromEuler(E.set(x,y,z));o['q'+k].slerp(Q,w);o[k+'f']=mix(o[k+'f'],f,w);}
// gestures are written for one body and stretched to fit whoever is making them
function reach(o,k,x,y,z,w=1){const d=o.d;hand(o,k,x*(d.sx/.235*.35+.65),y<.5?y*d.sy/.5:d.sy+(y-.5)*(d.top||1),z*.95,w);}
// put a hand at a point in chest space, elbow down and slightly out
function hand(o,k,x,y,z,w=1){
  if(w<=0)return;const s=k==='A'?-1:1,[u,v,n,U,W,N]=vs,d=o.d,UA=d.ua,FA=d.fa+.07;U.set(x-d.sx*s,y-d.sy,z-d.sz);const L=cl(U.length(),.14,UA+FA-.01);U.normalize();
  const bend=Math.PI-Math.acos(cl((UA*UA+FA*FA-L*L)/(2*UA*FA),-1,1)),f=-bend;
  u.set(0,-UA-FA*Math.cos(f),-FA*Math.sin(f)).normalize();v.set(0,-1,0);v.addScaledVector(u,-v.dot(u)).normalize();n.crossVectors(u,v);
  W.set(.55*s,-1,-.45);W.addScaledVector(U,-W.dot(U)).normalize();N.crossVectors(U,W);
  m1.makeBasis(U,W,N);m2.makeBasis(u,v,n).transpose();Q.setFromRotationMatrix(m1.multiply(m2));o['q'+k].slerp(Q,w);o[k+'f']=mix(o[k+'f'],f,w);
}
// the same, for a point given in body space (floor at 0, facing +z)
function touch(o,k,x,y,z,w=1){if(w<=0)return;Q2.setFromEuler(E.set(0,o.hry,o.hrz)).multiply(Q.setFromEuler(E.set(o.ux,o.uy,o.uz))).invert();V.set(x-o.hx,y-o.hy,z-o.hz).applyQuaternion(Q2);hand(o,k,V.x,V.y,V.z,w);}
// turn the palm to face a direction given in body space, by rolling the forearm
function palm(o,k,x,y,z,w=1){
  Q2.setFromEuler(E.set(0,o.hry,o.hrz)).multiply(Q.setFromEuler(E.set(o.ux,o.uy,o.uz))).multiply(o['q'+k]).multiply(Q.setFromEuler(E.set(o[k+'f'],0,0))).invert();V.set(x,y,z).applyQuaternion(Q2);
  const r=k==='A'?cl(Math.atan2(-V.z,V.x),-1.3,1.9):cl(Math.atan2(V.z,-V.x),-1.9,1.3);o[k+'h']=mix(o[k+'h'],r,w);}
const down=(o,k,c=.2,w=1)=>{palm(o,k,0,-1,0,w);o[k+'c']=mix(o[k+'c'],c,w);};
// put a foot at a point in body space; pitch is toe down
function foot(o,k,x,y,z,pitch=0){
  const s=k==='l'?-1:1,TH=o.d.th,SHN=o.d.sh,dx=x-o.hx-o.d.hx*s,dz=z-o.hz,h=o.hy-y-o.d.an,d=cl(Math.hypot(dz,h,dx),.25,TH+SHN-.004);
  const knee=Math.PI-Math.acos(cl((TH*TH+SHN*SHN-d*d)/(2*TH*SHN),-1,1)),th=Math.atan2(-dz,h)-Math.acos(cl((TH*TH+d*d-SHN*SHN)/(2*TH*d),-1,1));
  o[k+'x']=th;o[k+'k']=knee;o[k+'z']=Math.atan2(dx,h);o[k+'f']=pitch-th-knee;
}

/* ---------- standing, walking, running ---------- */
function stand(o,a,t,dt){
  const p=a.p,c=p.char,v=Math.min(a.v,3.4),m=ease(v/.55),run=ease((v-2)/.9),st=(.55+.4*v)*c.stride/p.sc,D=mix(.62,.4,run),A=D*st/2;
  const g=a.gait,turn=(1-m)*ease((Math.abs(a.turn)-.7)/1.5),C=Math.cos(TAU*g),Sn=Math.sin(TAU*g),angry=a.mood<0?1:0,happy=a.mood>0?1:0;
  const b=Math.sin(t*1.7+p.phase),sh=Math.tanh(Math.sin(t*.33+p.phase*3)*4);        // breath, slow weight shift
  o.hy=mix(.832-.004*Math.abs(sh),mix(.803-.015*c.bounce*Math.cos(2*TAU*g),.775-.034*Math.cos(2*TAU*(g-.2)),run),m)+happy*m*.008;
  o.hx=mix(sh*.028,-.02*Sn*c.sway,m);o.hz=0;o.hry=m*.11*C;o.hrz=mix(-sh*.03,.03*Sn,m);
  o.ux=mix(b*.012,.035+c.lean+run*.17+angry*.09,m)+cl(a.accel*.02,-.12,.14);o.uy=-m*.2*C*c.arms;o.uz=mix(sh*.028,-.02*Sn-cl(a.turn*v*.014,-.14,.14),m);
  o.nx=-o.ux*.5+angry*.16+b*.01;o.ny=m*.09*C;o.nz=-o.uz*.6;
  for(const[k,s,ph]of[['l',-1,g%1],['r',1,(g+.5)%1]]){
    let z,y=0,q;
    if(ph<D){const u=ph/D;z=mix(A,-A,u);q=u<.16?-.3*(1-u/.16):u>.58?.75*Math.pow((u-.58)/.42,1.4):0;y=q>0?Math.sin(q)*.1:Math.sin(-q)*.03;}
    else{const u=(ph-D)/(1-D),e=u*u*(3-2*u);z=mix(-A,A,e);q=mix(.75,-.3,ease(u*1.15));y=mix(.068,.009,u)+(.05+run*.17)*Math.sin(Math.PI*Math.pow(u,.85));}
    const lift=turn*.06*Math.max(0,Math.sin(TAU*(ph-.5)));
    foot(o,k,s*mix(.125,.075,m),y*m+lift,z*m+(1-m)*s*sh*.02,q*m+lift*3);
  }
  const sw=(.42+run*.35)*c.arms*(angry?1.25:1), el=mix(-.22,-.42,m), fl=mix(el,-1.55,run)-angry*m*.3;
  const ab=p.sex==='f'?.17:.12;arm(o,'A',(sw*C-run*.12)*m+b*.02,0,-ab-m*.02,fl-Math.max(0,-C)*m*.4);arm(o,'B',(-sw*C-run*.12)*m+b*.02,0,ab+m*.02,fl-Math.max(0,C)*m*.4);o.Ah=.25;o.Bh=-.25;o.Ac=o.Bc=.3+run*.6+angry*.6;
}

/* ---------- habits: little things people do while they wait ---------- */
const HABITS={stand:['look','phone','cross','scratch','stretch','hips','look','watch'],sit:['phone','look','lean','phone','watch','scratch'],desk:['look','phone','stretch'],walk:['phone','look','look']};
const LONG={look:[2.4,4],phone:[5,10],cross:[4,8],scratch:[1.6,2.3],stretch:[2.6,3.2],hips:[4,7],watch:[1.7,2.4],lean:[4,8],wave:[1.5,1.7],nod:[1,1.4],pump:[1.3,1.5]};
function start(a,k,secs){a.act={k,t:0,d:secs||rnd(...LONG[k]),s:Math.random()<.5?-1:1};}
function habit(o,a,t,dt,set,seated){
  if(!a.act){a.rest=(a.rest??rnd(.5,3))-dt*(a.hurry?1.8:1);if(a.rest<0){a.rest=rnd(1.5,5);start(a,a.hurry&&Math.random()<.6?pick(['watch','cross','look']):pick(set));}return;}
  const q=a.act;q.t+=dt;if(q.t>q.d){a.act=null;return;}
  const w=ease(q.t/.45)*ease((q.d-q.t)/.45),u=q.t,s=q.s;
  if(q.k==='look'){o.ny+=w*s*.8*Math.sin(u/q.d*TAU*.75);o.uy+=w*s*.14*Math.sin(u/q.d*TAU*.75);o.nx-=w*.08;}
  if(q.k==='phone'){reach(o,'B',.07,.36+Math.sin(u*2)*.004,.3,w);palm(o,'B',-.1,.75,-.65,w);o.Bc=mix(o.Bc,.5,w);o.nx+=w*.38;o.ny+=w*.12;o.phone=w>.35;}
  if(q.k==='cross'&&!seated){reach(o,'A',.035,.07,.19,w);reach(o,'B',-.02,.1,.225,w);palm(o,'A',0,0,-1,w);palm(o,'B',0,0,-1,w);o.Ac=o.Bc=mix(o.Bc,.5,w);o.ux-=w*.04;}
  if(q.k==='cross'&&seated){o.nx+=w*.1;}
  if(q.k==='scratch'){reach(o,'B',.13,.93+Math.sin(u*17)*.014,.03,w);palm(o,'B',-1,0,-.3,w);o.Bc=mix(o.Bc,.5+.2*Math.sin(u*17),w);o.nz-=w*.14;o.nx+=w*.1;}
  if(q.k==='stretch'){reach(o,'A',-.14,1.0,-.03,w);reach(o,'B',.14,1.0,-.03,w);o.ux-=w*.16;o.nx-=w*.22;}
  if(q.k==='hips'&&!seated){reach(o,'A',-.21,.05,.05,w);reach(o,'B',.21,.05,.05,w);palm(o,'A',1,-.3,0,w);palm(o,'B',-1,-.3,0,w);o.Ap=o.Bp=-w*.5;}
  if(q.k==='watch'){reach(o,'A',.02,.4,.27,w);palm(o,'A',.3,-.4,1,w);o.nx+=w*.32;o.ny+=w*.1;}
  if(q.k==='lean'&&seated)o.leanIn=w;
  if(q.k==='wave'){reach(o,'B',.44+Math.sin(u*13)*.08,.76,.16,w);palm(o,'B',0,0,1,w);o.Bc=mix(o.Bc,0,w);o.nz-=w*.07;}
  if(q.k==='nod')o.nx+=w*.2*Math.max(0,Math.sin(u*11));
  if(q.k==='pump'){const h=Math.abs(Math.sin(u*6));reach(o,'B',.2,.55+.25*h,.22,w);o.Bc=mix(o.Bc,1,w);o.hy-=w*.03*(1-h);foot(o,'l',-.125,0,0);foot(o,'r',.125,0,0);}
}
function talk(o,t,p,w){ // both hands join in, never in a loop you can spot
  const a=Math.sin(t*2.7+p.phase)*Math.sin(t*1.1),b=Math.sin(t*2.3+p.phase*2)*Math.sin(t*.9+1);
  reach(o,'A',-.16-.06*b,.24+.1*Math.max(0,b),.26+.05*a,w*ease(.4+b));reach(o,'B',.17+.06*a,.26+.12*Math.max(0,a),.27+.05*b,w*ease(.5+a));palm(o,'A',.6,.7,0,w*ease(.4+b));palm(o,'B',-.6,.7,0,w*ease(.5+a));o.Ac=o.Bc=.18;o.nx+=w*.07*Math.sin(t*3.1+p.phase);o.nz+=w*.05*Math.sin(t*1.3+p.phase);
}

/* ---------- everything else ---------- */
const mopB=new T.Vector3(),mopT=new T.Vector3(),UP=new T.Vector3(0,1,0);
function placeMop(p,bx,by,bz,tx,ty,tz){const m=p.mop||(p.mop=M.mop(),p.root.add(p.mop),p.mop);m.visible=true;mopB.set(bx,by,bz);mopT.set(tx,ty,tz);m.position.copy(mopB);m.quaternion.setFromUnitVectors(UP,V.copy(mopT).sub(mopB).normalize());}
const along=w=>[mix(mopB.x,mopT.x,w),mix(mopB.y,mopT.y,w),mix(mopB.z,mopT.z,w)];
const kinds={
  stand(o,a,t,dt){stand(o,a,t,dt);const still=a.v<.25;
    if(a.carrying){const y=1.0+(o.hy-.83);for(const[k,s]of[['A',-1],['B',1]]){touch(o,k,.2*s,y+.03,.4);palm(o,k,-s,0,0);o[k+'c']=.12;}o.ux-=.07;o.boxY=y;return;}
    if(a.talking)talk(o,t,a.p,1);else if(still||a.kind==='ped'||a.act)habit(o,a,t,dt,still?(a.kind==='desk'?HABITS.desk:HABITS.stand):HABITS.walk);
    if(a.hurry&&still){foot(o,'r',.14,Math.max(0,Math.sin(t*9))*.018,.07,-Math.max(0,Math.sin(t*9))*.3);}   // tapping a foot
    if(a.kind==='cleaner'){const l=ease(a.v)*.09;placeMop(a.p,.33,.03+l,.2,.31,1.3+l,.16);touch(o,'B',...along(.72));palm(o,'B',-1,0,.2);o.Bc=1;}},
  desk(o,a,t,dt){a.v=0;stand(o,a,t,dt);o.ux+=.2;o.nx+=.24;const w=Math.sin(t*.4+a.p.phase)>-.4?1:.3;const K=1.12/a.p.sc;touch(o,'A',-.16,1.05*K,.42);touch(o,'B',.12+.05*Math.sin(t*.8)+.008*Math.sin(t*17)*w,(1.06+.006*Math.sin(t*23)*w)*K,.44);down(o,'A',.3);down(o,'B',.3);
    if(a.talking)talk(o,t,a.p,1);else habit(o,a,t,dt,HABITS.desk);},
  sit(o,a,t,dt){const p=a.p,b=Math.sin(t*1.6+p.phase),in_=a.leanW||0,K=1.12/p.sc;o.hy=.55*K;o.ux=mix(-.13,.42,in_)+b*.012;o.nx=mix(.08,-.22,in_);o.uz=.03*Math.sin(t*.3+p.phase);
    const j=a.hurry?Math.max(0,Math.sin(t*15))*.03:0;foot(o,'l',-.15,0,.4);foot(o,'r',.15,j,.43,j*7);
    touch(o,'A',-.13,.68*K,mix(.24,.34,in_));touch(o,'B',.13,.68*K+j*.6,mix(.24,.34,in_));down(o,'A');down(o,'B');if(a.talking)talk(o,t,p,.8);else habit(o,a,t,dt,HABITS.sit,true);
    a.leanW=mix(a.leanW||0,o.leanIn||0,damp(8,dt));},
  mop(o,a,t){const w=t*4.6,s=Math.sin(w),c=Math.cos(w);stand(o,{...a,v:0,turn:0,act:null},t,0);o.hx=s*.05;o.hy=.79;o.ux=.26;o.uy=-s*.2;o.nx=.3;o.ny=s*.2;foot(o,'l',-.16,0,.1);foot(o,'r',.16,0,-.06);
    placeMop(a.p,s*.33,.03,.62+.05*c*c,.02+s*.06,1.16,.2);touch(o,'A',...along(.97));touch(o,'B',...along(.66));palm(o,'A',1,-.4,0);palm(o,'B',-1,0,.2);o.Ac=o.Bc=1;},
  wash(o,a,t,dt){const K=1.12/a.p.sc,r=t*8,s=Math.sin(r),c=Math.cos(r);a.v=0;stand(o,a,t,dt);o.ux+=.24;o.nx+=.42;touch(o,'A',-.045+.02*s,1.06*K+.018*c,.43);touch(o,'B',.045+.02*s,1.07*K-.018*c,.44);palm(o,'A',1,0,0);palm(o,'B',-1,0,0);o.Ac=.25;o.Bc=.35;},
  wipe(o,a,t,dt){const K=1.12/a.p.sc,s=Math.sin(t*6),c=Math.cos(t*6),far=.5+.14*Math.sin(t*1.7);a.v=0;stand(o,a,t,dt);o.ux+=.62;o.nx+=.05;touch(o,'A',-.08+.17*s,.66*K,far+.07*c);down(o,'A',.12);touch(o,'B',.24,.78*K,.42);down(o,'B',.15);o.towel=true;},
  // seated on the stool, leaning over the client; a.skin is the skin being worked on
  work(o,a,t){const p=a.p,s=a.skin,cyc=(t+p.phase)%7.4,wipe=ease((cyc-5)/.35)*ease((7.2-cyc)/.35),b=Math.sin(t*1.6+p.phase),K=1.12/p.sc;o.hy=.6*K;
    let x=0,y=.72,z=.62;if(s){const dx=s.x-a.vx,dz=s.z-a.vz,c=Math.cos(a.ry),n=Math.sin(a.ry);x=cl((dx*c-dz*n)/p.sc,-.4,.4);z=cl((dx*n+dz*c)/p.sc,.35,.9);y=s.y/p.sc;}
    o.ux=cl(.3+(z-.5)*1.15-(y-.72)*.5,.2,.85)+b*.01;o.uy=x*.7;foot(o,'l',-.24,0,.16);foot(o,'r',.24,.02*Math.max(0,Math.sin(t*2)),.2);
    const ox=.022*Math.sin(t*1.9)+.012*Math.sin(t*.7),oz=.016*Math.sin(t*1.3);
    touch(o,'B',x+.07+ox+wipe*.1,y+.11+wipe*.13+.0015*Math.sin(t*90),z-.09+oz-wipe*.08);touch(o,'A',x-.1+wipe*(.09+.07*Math.sin(t*10)),y+.045,z-.05);palm(o,'B',-.8,-.6,0);o.Bc=.62;down(o,'A',.15);
    o.nx=.34+.05*Math.sin(t*.5);o.nz=.12*Math.sin(t*.27+p.phase);o.ny=-.05;o.towel=true;},
  // in the tattoo chair, arranged so the artist can get at the right body part
  chair(o,a,t){const p=a.p,s=a.near||1,near=s<0?'A':'B',far=s<0?'B':'A',b=Math.sin(t*1.5+p.phase),part=a.part||'forearm';
    const hurt=a.inked?Math.pow(Math.max(0,Math.sin(t*.8+p.phase)*Math.sin(t*2.1+p.phase)),2)*(a.nerve||.5):0;a.pain=hurt;const K=1.12/p.sc,rest=()=>{touch(o,'A',-.33*K,.745*K,.1);touch(o,'B',.33*K,.745*K,.1);down(o,'A',.35+hurt);down(o,'B',.35+hurt);};
    if(part==='upper back'){o.hy=.72*K;o.hz=-.02;o.ux=1.08+b*.012;o.nx=-.62;o.ny=s*(.75-hurt*.4);o.lx=o.rx=-1.0;o.lz=-.62;o.rz=.62;o.lk=o.rk=1.35;o.lf=o.rf=.1;
      reach(o,'A',-.42,.6,.02);reach(o,'B',.42,.6,.02);palm(o,'A',1,0,.3);palm(o,'B',-1,0,.3);o.Ac=o.Bc=.55;o.hx=hurt*.02*Math.sin(t*30);return;}
    o.hy=.7*K;o.ux=-.92+b*.014;o.nx=.42;o.lx=-1.5;o.rx=-1.47;o.lk=.22;o.rk=.2;o.lz=-.05;o.rz=.05;o.lf=-hurt*.5;o.rf=-hurt*.6;
    rest();
    if(part==='forearm'||part==='shoulder')o.ny=s*.45*(1-hurt);
    if(part==='ribs'){reach(o,near,.12*s,.86,-.1);o.uz=-s*.1;o.ny=-s*.5;}
    if(part==='calf'||part==='ankle'){const k=s<0?'l':'r';o[k+'k']=.3;o.nx=.6;}
    if(part==='chest'){o.nx=.15;o.ny=-s*.35;}
    const relaxed=(a.nerve||.5)<.5&&a.inked&&part!=='forearm';if(relaxed){reach(o,far,-.03*s,.42,.32,1);palm(o,far,0,.3,-1);o[far+'c']=.5;o.phone=far==='B';o.nx+=.12;}
    o.nx-=hurt*.35;o.nz+=hurt*.25;o.ny+=hurt*.3*Math.sin(t*3);o[far+'f']-=hurt*.4;},
  cheer(o,a,t,dt){a.v=0;stand(o,a,t,dt);const u=a.kindT,h=Math.abs(Math.sin(u*7.5))*ease((1.5-u)/.3);o.hy+=-.05*(1-h)+.1*h*h;const up=.1*h*h;foot(o,'l',-.13,up,0,up*4);foot(o,'r',.13,up,0,up*4);
    reach(o,'A',-.22,.72+.25*h,.14);reach(o,'B',.22,.72+.25*h,.14);o.Ac=o.Bc=1;o.nx=-.14;},
  admire(o,a,t,dt){a.v=0;stand(o,a,t,dt);const w=Math.sin(a.kindT*2.6);reach(o,'A',-.03+w*.03,.4,.31);reach(o,'B',.12,.3,.24);o.Ac=.1;o.nx=.32;o.ny=-.12+w*.15;o.nz=w*.1;},
  angry(o,a,t,dt){a.v=0;stand(o,a,t,dt);const u=a.kindT,h=Math.sin(u*9);reach(o,'A',-.38,.42+h*.07,.2);reach(o,'B',.38,.42-h*.07,.2);palm(o,'A',.4,1,0);palm(o,'B',-.4,1,0);o.Ac=o.Bc=.15;o.ux=.1;o.ny=.4*Math.sin(u*11);o.nx=.05;}
};
const FADE={sit:.55,chair:.7,work:.5,stand:.32,cheer:.2,angry:.2,admire:.35,mop:.3,desk:.4,wash:.3,wipe:.35};

// turn the machine in the hand so the needle meets the skin; the coils sit back over the hand
const TIP=.169, HOLD=new T.Vector3(0,-.27,.01), GRIP=new T.Vector3(-.03,-.115,.045), aimV=new T.Vector3(), aimD=new T.Vector3(), aimZ=new T.Vector3(), aimX=new T.Vector3();
function aim(p,spot){
  const f=p.real?p.Ar.hand:p.Ar.f,tool=p.tool,HOLD_=p.real?GRIP:HOLD;f.updateWorldMatrix(true,false);f.worldToLocal(aimV.copy(spot));aimD.copy(aimV).sub(HOLD_);const L=aimD.length();if(L<.02)return;aimD.divideScalar(L);
  aimZ.set(0,-1,0);aimZ.addScaledVector(aimD,-aimZ.dot(aimD));if(aimZ.lengthSq()<.01)aimZ.set(0,0,1).addScaledVector(aimD,-aimD.z);aimZ.normalize();aimD.negate();aimX.crossVectors(aimD,aimZ);
  tool.quaternion.setFromRotationMatrix(m1.makeBasis(aimX,aimD,aimZ));tool.position.copy(HOLD_).addScaledVector(aimD,-cl(L-TIP,-.07,.03));
}

/* ---------- the in-between joints: each one takes half the bend, so skin and cloth fold instead of pinching ---------- */
const ID=new T.Quaternion();
function joints(p,q){
  p.waist.quaternion.slerpQuaternions(ID,p.up.quaternion,.5);
  for(const[k,A,s]of[['A',p.Al,1],['B',p.Ar,-1]]){
    A.clav.quaternion.slerpQuaternions(ID,A.a.quaternion,.5);A.elbow.rotation.x=q[k+'f']/2;A.wrist.rotation.y=q[k+'h']/2;A.hand.rotation.set(q[k+'p'],q[k+'h'],0,'YXZ');
    const c=q[k+'c'];A.knuck.rotation.z=s*c*1.25;A.finger.rotation.z=s*c*1.6;A.thumb.rotation.set(-c*.35,s*c*.5,s*c*.35);}
  for(const L of[p.L,p.R]){L.hip.quaternion.slerpQuaternions(ID,L.th.quaternion,.5);L.knee.rotation.x=L.sh.rotation.x/2;}
}

/* ---------- one person, one frame ---------- */
function animate(a,kind,t,dt){
  const p=a.p;if(!p.now){p.now=blank();p.from=blank();p.next=blank();a.kindNow=kind;a.fade=1;a.kindT=0;a.look=0;a.lookUp=0;}
  if(a.kindNow!==kind){copy(p.from,p.now);a.fade=0;a.kindNow=kind;a.kindT=0;if(kind!=='stand'&&kind!=='sit'&&kind!=='desk')a.act=null;}
  a.kindT+=dt;a.fade=Math.min(1,a.fade+dt/(FADE[kind]||.35));
  const o=p.next,q=p.now;o.d=p.dim;for(const k of KEYS)o[k]=0;o.Ac=o.Bc=.3;o.qA.identity();o.qB.identity();o.phone=o.towel=false;o.leanIn=0;o.boxY=1;if(p.mop)p.mop.visible=false;
  kinds[kind](o,a,t,dt);
  // heads follow whatever is interesting
  let ly=0,lu=0;if(a.eye&&!o.phone&&kind!=='work'&&kind!=='mop'&&kind!=='wash'&&kind!=='wipe'&&kind!=='cheer'){const d=wrap(Math.atan2(a.eye.x-a.vx,a.eye.z-a.vz)-a.ry);if(Math.abs(d)<1.9)ly=cl(d,-1.05,1.05);}
  a.look+=(ly-a.look)*damp(6,dt);o.ny=cl(o.ny*(1-.7*Math.min(1,Math.abs(a.look)*3))+a.look*(kind==='chair'?.6:.85),-1.2,1.2);if(kind!=='chair')o.uy+=a.look*.15;
  const w=ease(a.fade);for(const k of KEYS)q[k]=w>=1?o[k]:mix(p.from[k],o[k],w);if(w>=1){q.qA.copy(o.qA);q.qB.copy(o.qB);}else{q.qA.slerpQuaternions(p.from.qA,o.qA,w);q.qB.slerpQuaternions(p.from.qB,o.qB,w);}
  p.hips.position.set(q.hx,q.hy+(w<1&&(kind==='chair'||p.wasChair)?Math.sin(Math.PI*w)*.1:0),q.hz);p.wasChair=kind==='chair'||(w<1&&p.wasChair);p.hips.rotation.set(0,q.hry,q.hrz);p.up.rotation.set(q.ux,q.uy,q.uz);if(p.real){p.neck.rotation.set(q.nx/2,q.ny/2,q.nz/2);p.head.rotation.copy(p.neck.rotation);}else p.head.rotation.set(q.nx,q.ny,q.nz);
  p.L.th.rotation.set(q.lx,0,q.lz);p.L.sh.rotation.x=q.lk;p.L.ft.rotation.x=q.lf;p.R.th.rotation.set(q.rx,0,q.rz);p.R.sh.rotation.x=q.rk;p.R.ft.rotation.x=q.rf;
  p.Al.a.quaternion.copy(q.qA);p.Al.f.rotation.x=q.Af;p.Ar.a.quaternion.copy(q.qB);p.Ar.f.rotation.x=q.Bf;if(p.real)joints(p,q);
  if(p.tool){p.tool.visible=kind==='work'&&w>.4;if(p.tool.visible&&a.skin)aim(p,a.skin);}
  if(o.phone&&!p.phone){p.phone=M.phone();if(p.real){p.phone.position.set(-.038,-.1,.0);p.phone.rotation.set(0,Math.PI/2,0);p.Ar.hand.add(p.phone);}else p.Ar.f.add(p.phone);}if(p.phone)p.phone.visible=o.phone;
  if(o.towel&&!p.towel){p.towel=M.towel();if(p.real){p.towel.position.set(.034,-.105,0);p.towel.scale.set(1,.3,1);p.towel.rotation.z=Math.PI/2;p.Al.hand.add(p.towel);}else p.Al.f.add(p.towel);}if(p.towel)p.towel.visible=o.towel&&w>.4;
  if(a.box)a.box.position.y=o.boxY-.15;
  // face: blinking, brows and mouth
  p.blink-=dt;if(p.blink<-.12)p.blink=rnd(1.6,5);const lid=p.blink<0||(a.pain||0)*(kind==='chair')>.12?.12:1;
  const mood=kind==='cheer'||kind==='admire'?1:kind==='angry'?-1:kind==='chair'&&a.pain>.1?-1:a.mood||(a.hurry?-.7:a.talking?.6:.25);p.face=mix(p.face,mood,damp(8,dt));
  if(p.real){const f=p.face,squint=cl((a.pain||0)*(kind==='chair')*1.6);p.lid=mix(p.lid||0,lid<1?1:squint*.5+Math.max(0,f)*.12+(o.nx>.25?.25:0),damp(lid<1?40:22,dt));
    const v={smile:Math.max(0,f),frown:Math.max(0,-f),browup:Math.max(0,f-.5)*.9+(a.talking?.25+.25*Math.sin(t*2.2+p.phase):0),browdown:Math.max(0,-f)*.9+squint*.6,blink:p.lid};for(const m of p.faces)for(const k in v){const i=m.morphTargetDictionary[k];if(i!==undefined)m.morphTargetInfluences[i]=v[k];}return;}
  for(const e of p.eyes)e.scale.y=lid;p.brows.forEach((e,i)=>{const s=i?1:-1;e.rotation.z=s*Math.max(0,-p.face)*.42;e.position.y=.065+Math.max(0,p.face)*.014-Math.max(0,-p.face)*.012;});p.mouth.scale.y=Math.abs(p.face)<.12?.12:p.face;
}
// where on the client the artist is working, in world space
const SPOT={forearm:p=>[p.f,0,-.1,.05],shoulder:p=>[p.a,0,-.05,.05],calf:p=>[p.sh,0,-.17,.07],ankle:p=>[p.sh,0,-.33,.06],ribs:(p,s)=>[p.up,.17*s,.25,.08],chest:(p,s)=>[p.up,.07*s,.4,.14],'upper back':p=>[p.up,0,.4,-.13]};
const PLACE={forearm:['f','fore'],shoulder:['a','arm'],calf:['sh','shin'],ankle:['sh','shin'],ribs:['up','chest'],chest:['up','chest'],'upper back':['up','chest']}, KEY={'upper back':'back'};
function spotOf(c,out){if(c.p.real){const s=(c.near||1)<0?'A':'B',p=c.p,e=p.decal[(KEY[c.part]||c.part)+s],[j,b]=PLACE[c.part],leg=j==='sh',ob=j==='up'?p.up:leg?(s==='A'?p.L:p.R).sh:(s==='A'?p.Al:p.Ar)[j],r=p.rest(j==='up'?b:b+(leg?(s==='A'?'l':'r'):s));return ob.localToWorld(out.set(e[6]-r[0],e[7]-r[1],e[8]-r[2]));}
  const s=c.near||1,A=s<0?c.p.Al:c.p.Ar,L=s<0?c.p.L:c.p.R,[ob,x,y,z]=SPOT[c.part](({f:A.f,a:A.a,sh:L.sh,up:c.p.up}),s);return ob.localToWorld(out.set(x,y,z));}
return {animate,start,spotOf,damp,ease,wrap};
})();
