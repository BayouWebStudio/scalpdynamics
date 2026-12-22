'use strict';
/* Realistic people: one skinned body per person, built from people-data.js. Same interface as Models.person, which stays as the fallback. */
const People=(()=>{
const T=THREE, M=Models, D=PEOPLE, simple=M.person, F=new T.Vector3();
const raw=atob(D.bin), buf=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);D.bin='';
const BI={};D.bones.forEach((b,i)=>BI[b]=i);
const lin=h=>{const c=new T.Color(h);return[c.r,c.g,c.b];}, hash=(n,k)=>{const x=Math.sin(n*127.1+k*311.7)*43758.5453;return x-Math.floor(x);}, R=(a,b)=>a+Math.random()*(b-a);

/* ---------- pictures ---------- */
const pics={}, waits=[];
function pic(name,colour=true){
  return pics[name]||(pics[name]=(()=>{const im=new Image(),t=new T.Texture(im);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(colour)t.colorSpace=T.SRGBColorSpace;waits.push(new Promise(ok=>{im.onload=()=>{t.needsUpdate=true;ok();};im.onerror=ok;}));im.src=D.pics[name];return t;})());
}
Object.keys(D.pics).forEach(k=>pic(k,k[1]!=='_'||k[0]!=='n'));
const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;};
let fuzzT;const fuzz=()=>fuzzT||(fuzzT=canvas(256,256,(g,w,h)=>{g.lineCap='round';for(let i=0;i<4200;i++){const x=R(0,w),y=R(0,h),l=R(120,255)|0,a=R(-.5,.5),n=R(9,20);g.strokeStyle=`rgba(${l},${l},${l},${R(.3,.85)})`;g.lineWidth=R(.8,1.6);for(const o of[0,-h]){g.beginPath();g.moveTo(x,y+o);g.lineTo(x+Math.sin(a)*n,y+o+n);g.stroke();}}}));fuzz().repeat.set(8,8);
let knitT;const knit=()=>knitT||(knitT=canvas(64,64,(g,w,h)=>{g.fillStyle='#777';g.fillRect(0,0,w,h);for(let x=0;x<8;x++)for(let y=0;y<8;y++){g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(x*8+1,y*8);g.lineTo(x*8+4,y*8+6);g.lineTo(x*8+7,y*8);g.stroke();}}));knit().repeat.set(120,120);

/* ---------- shapes ---------- */
const geos={};
const arr=(A,o,n)=>new A(buf.buffer,o,n);
function geo(key,part){ // several parts can be joined: 'm_tee:skin+hands'
  const id=key+':'+part;if(geos[id])return geos[id];
  const L=part.split('+').map(p=>D.mesh[key].find(e=>e.m===p)).filter(Boolean);if(!L.length)return geos[id]=null;
  const N=L.reduce((a,e)=>a+e.v,0), I=L.reduce((a,e)=>a+e.i,0), pos=new Float32Array(N*3), nor=new Int8Array(N*3), uv=new Float32Array(N*2), si=new Uint8Array(N*4), sw=new Uint8Array(N*4), ix=new Uint16Array(I), keys=[...new Set(L.flatMap(e=>Object.keys(e.d)))], mor=keys.map(()=>new Float32Array(N*3));
  let v=0,i=0;for(const e of L){
    const p=arr(Int16Array,e.p,e.v*3),u=arr(Int16Array,e.u,e.v*2),t=arr(Uint16Array,e.t,e.i);for(let q=0;q<p.length;q++)pos[v*3+q]=p[q]/16000;for(let q=0;q<u.length;q++)uv[v*2+q]=u[q]/8000;
    nor.set(arr(Int8Array,e.n,e.v*3),v*3);si.set(arr(Uint8Array,e.b,e.v*4),v*4);sw.set(arr(Uint8Array,e.w,e.v*4),v*4);for(let q=0;q<t.length;q++)ix[i+q]=t[q]+v;
    keys.forEach((k,n)=>{if(!e.d[k])return;const[s,o]=e.d[k],d=arr(Int8Array,o,e.v*3);for(let q=0;q<d.length;q++)mor[n][v*3+q]=d[q]/127*s;});v+=e.v;i+=e.i;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3,true));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));g.setIndex(new T.BufferAttribute(ix,1));
  if(L[0].a!==undefined){const a=arr(Uint8Array,L[0].a,N),c=new Uint8Array(N*4).fill(255);for(let q=0;q<N;q++)c[q*4+3]=a[q];g.setAttribute('color',new T.BufferAttribute(c,4,true));}
  if(keys.length){g.morphTargetsRelative=true;g.morphAttributes.position=keys.map((k,n)=>{const a=new T.BufferAttribute(mor[n],3);a.name=k;return a;});}
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.85,0),1.5);return geos[id]=g;
}

/* ---------- materials ---------- */
const mats={}, keep=(k,f)=>mats[k]||(mats[k]=f());
// hair is never as saturated as a paint swatch
const real=(c,k)=>{const q=new T.Color(c),l=q.r*.3+q.g*.59+q.b*.11;return q.lerp(new T.Color(l,l,l),.28).multiplyScalar(k);};
const std=o=>new T.MeshStandardMaterial(o);
const flat=(c,rough)=>keep('f'+c+rough,()=>std({color:c,roughness:rough}));
const fabric=(file,c,boost=1.25)=>keep('c'+file+c+boost,()=>std({color:new T.Color(c).multiplyScalar(boost),map:pic('c_'+file),normalMap:pic('n_'+file,false),normalScale:new T.Vector2(1.1,1.1),roughness:.92,side:T.DoubleSide}));
const locks=(file,c)=>keep('h'+file+c,()=>std({color:real(c,.85),map:pic('h_'+file),roughness:.62,alphaTest:.2,alphaToCoverage:true,side:T.DoubleSide}));
const stubble=c=>keep('z'+c,()=>new T.MeshLambertMaterial({color:real(c,.8),map:fuzz(),vertexColors:true,transparent:true,depthWrite:false}));
const brow=c=>keep('b'+c,()=>std({color:new T.Color(c).multiplyScalar(.28),map:pic('brows'),roughness:.9,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
// pick the photo closest to the wanted tone, then tint it the rest of the way
function skinOf(sex,tone,n){const c=lin(tone),l=(c[0]+c[1]+c[2])/3,k=sex+(l<.14?'a':['c','m','s'][n%3]),m=D.mean[k],t=c.map((v,i)=>Math.min(k[1]==='a'?1.8:1.04,Math.pow(v/m[i],.8)*.84));return{k,tint:new T.Color(t[0],t[1],t[2])};}

const OUT={ // outfit: cloth picture, tint strength
  m:{tee:'male_casualsuit04',tank:'male_casualsuit04',bare:'male_casualsuit04',shorts:'male_casualsuit04',long:'male_casualsuit02',smart:'male_casualsuit03',work:'male_worksuit01',suit:'male_elegantsuit01'},
  f:{tee:'female_casualsuit01',tank:'female_casualsuit01',bare:'female_casualsuit01',shorts:'female_casualsuit02',sport:'female_sportsuit01',smart:'female_elegantsuit01'}};
const HAIRPIC={short:'short',curly:'curly',messy:'messy',long:'long',bob:'bob',bun:'bun',tail:'tail',afro:'afro',mohawk:'long'};
const LADIES=new Set(['Maya','Priya','Lena','Ines','Nadia','Yuki','Amara','Rosa','Tara','Leila','Bea','Noor','Elif','Juno','Asha','Wren','Zadie','Mika']);
const bodyOf=name=>LADIES.has(name)?'f':'m';
// a full look from one number, so the same person always looks the same
function look(n,sex,tone){const h=k=>hash(n,k),p=(k,a)=>a[h(k)*a.length|0],dark=lin(tone)[0]<.3;return{body:sex,skin:tone,hair:p(1,dark?['#1d1714','#1d1714','#3b2417']:M.HAIR),face:h(2)*6|0,build:Math.max(0,h(3)*1.5-.5),eyes:p(5,dark?['brown']:['brown','brown','blue','green']),
  style:sex==='f'?p(4,['long','bob','bun','tail','tail','messy','long','beanie','mohawk',dark?'afro':'curly']):p(4,['short','messy','curly','short','messy','bald','mohawk','beanie','bun',dark?'afro':'long']),beard:sex==='m'&&h(6)<.4,
  shirt:p(7,M.CLOTH),pants:p(8,['#4c678f','#33445e','#26272c','#6a6253','#5a5f66'])};}

/* ---------- a person ---------- */
function person(o={}){
  const n=o.seed??(Math.random()*1e4|0),sex=o.body||(hash(n,9)<.5?'m':'f'),d=D.body[sex],dim=d.dim,rest=d.rest,B=k=>rest[BI[k]],G=[];
  const root=new T.Group(),sc=(sex==='m'?1.125:1.055)*(o.tall??(.965+.07*hash(n,10)));root.scale.setScalar(sc);
  const node=(k,par,pk)=>{const g=new T.Group(),r=B(k),q=pk?B(pk):[0,0,0];g.position.set(r[0]-q[0],r[1]-q[1],r[2]-q[2]);par.add(g);G[BI[k]]=g;return g;};
  const hips=node('hips',root),waist=node('waist',hips,'hips'),up=node('chest',hips,'hips'),neck=node('neck',up,'chest'),head=node('head',neck,'neck');
  const arm=s=>{const clav=node('clav'+s,up,'chest'),a=node('arm'+s,up,'chest'),elbow=node('elbow'+s,a,'arm'+s),f=node('fore'+s,a,'arm'+s),wrist=node('wrist'+s,f,'fore'+s),hand=node('hand'+s,f,'fore'+s),knuck=node('knuck'+s,hand,'hand'+s),finger=node('finger'+s,knuck,'knuck'+s),thumb=node('thumb'+s,hand,'hand'+s);return{clav,a,elbow,f,wrist,hand,knuck,finger,thumb};};
  const leg=s=>{const hip=node('hip'+s,hips,'hips'),th=node('thigh'+s,hips,'hips'),knee=node('knee'+s,th,'thigh'+s),sh=node('shin'+s,th,'thigh'+s),ft=node('foot'+s,sh,'shin'+s);return{hip,th,knee,sh,ft};};
  const Al=arm('A'),Ar=arm('B'),L=leg('l'),Rr=leg('r');
  const skel=new T.Skeleton(G,rest.map(r=>new T.Matrix4().makeTranslation(-r[0],-r[1],-r[2]))), I4=new T.Matrix4();
  const skin=skinOf(sex,o.skin||'#c68e66',o.face??n), dark=skin.k[1]==='a', asian=skin.k[1]==='s', hair=o.hair||'#1d1714', fv=o.face??(n%6);
  let skinM=keep('s'+skin.k+(o.skin||''),()=>std({map:pic('skin_'+skin.k),color:skin.tint,roughness:.62})), own=null, priv=false;
  const shape={heavy:Math.max(0,Math.min(1.2,o.build??0)),af:dark?.75+.12*(fv%3):fv===4?.35:0,as:asian?.85:fv===5?.4:0}, faces=[], outfit=[];
  const wear=(key,part,m,list,cast=true)=>{const g=geo(key,part);if(!g)return null;const q=new T.SkinnedMesh(g,m);q.bindMode='attached';q.bind(skel,I4);q.castShadow=cast;q.receiveShadow=cast;q.boundingSphere=g.boundingSphere;root.add(q);if(list)list.push(q);
    const dic=q.morphTargetDictionary||{};for(const k in shape)if(k in dic)q.morphTargetInfluences[dic[k]]=shape[k];if('smile' in dic)faces.push(q);return q;};
  const P_=sex+'_';let skins=[wear(P_+'head','skin',skinM)];
  wear(P_+'eyes','eyes',keep('e'+(o.eyes||'brown'),()=>std({map:pic('eye_'+(o.eyes||'brown')),roughness:.18})),null,false);
  wear(P_+'brows','brows',brow(hair),null,false);
  const style=o.style||'short';
  if(['mohawk','short','curly'].includes(style))wear(P_+'buzz','fuzz',stubble(hair),null,false);
  if(style==='beanie')wear(P_+'h_beanie','knit',keep('k'+(o.shirt||''),()=>std({color:new T.Color(o.shirt||'#444').multiplyScalar(1.3),map:knit(),bumpMap:knit(),bumpScale:.6,roughness:1,side:T.DoubleSide})));
  else if(HAIRPIC[style])wear(P_+'h_'+style,'hair',locks(HAIRPIC[style],hair));
  if(o.beard)wear(P_+'beard','fuzz',stubble(hair),null,false);
  function dress(name){
    if(!OUT[sex][name])name={sport:'tee',long:'smart',work:'tee',suit:'smart',smart:'long'}[name]||'tee';if(api.outfit===name)return;api.outfit=name;for(const q of outfit)root.remove(q);skins=skins.slice(0,1);outfit.length=0;const key=P_+name,file=OUT[sex][name];
    skins.push(wear(key,o.gloves?'skin':'skin+hands',skinM,outfit));if(o.gloves)wear(key,'hands',flat('#17171a',.38),outfit);
    wear(key,'pants',fabric(file,o.pants||'#33445e',name==='suit'||name==='smart'&&sex==='f'?1.05:1.2),outfit);wear(key,'shirt',fabric(file,o.shirt||'#7a8b94',name==='work'?1:1.3),outfit);
    const heel=sex==='f'&&name==='smart';wear(key,'shoes',keep('o'+heel+n%3,()=>std({map:pic(heel?'c_shoes03':'c_shoes01'),color:heel?'#ffffff':['#8f7d70','#6d6661','#3a3634'][n%3],roughness:.55})),outfit);
    if(o.apron&&name!=='bare')wear(P_+'apron','apron',keep('p'+o.apron,()=>std({color:o.apron,roughness:.85,side:T.DoubleSide,normalMap:pic('n_male_worksuit01',false)})),outfit);
  }
  /* tattoos are painted onto a private copy of the skin picture */
  function tattoo(list){
    const im=pic('skin_'+skin.k).image;if(!im.naturalWidth){Promise.all(waits).then(()=>tattoo(list));return;}
    const S_=1024,c=priv?own.map.image:document.createElement('canvas');c.width=c.height=S_;const g=c.getContext('2d');g.drawImage(im,0,0,S_,S_);
    for(const t of list){const q=d.decal[t.at],e=t.i===undefined?q:q[t.i];if(!e)continue;const s=t.size/200*S_;g.save();g.setTransform(e[2]*s,-e[3]*s,e[4]*s,-e[5]*s,e[0]*S_,(1-e[1])*S_);g.rotate(t.turn||0);g.globalAlpha=t.alpha??.9;g.globalCompositeOperation='multiply';t.draw(g);g.restore();}
    if(!priv){const m=skinM.clone();m.map=new T.CanvasTexture(c);m.map.colorSpace=T.SRGBColorSpace;m.map.anisotropy=4;priv=true;swap(m);}own.map.needsUpdate=true;
  }
  const swap=m=>{own?.dispose();own=m;skinM=m;skins.forEach(q=>{if(q)q.material=m;});};
  let inkTex=null;
  // finished work: the picture you inked is projected onto the skin from where you sat, so it follows the body in any pose
  function wearInk(a){
    inkTex?.dispose();inkTex=new T.CanvasTexture(a.canvas);inkTex.colorSpace=T.SRGBColorSpace;inkTex.anisotropy=4;const m=skinM.clone(),u={inkT:{value:inkTex},inkM:{value:a.m},inkP:{value:a.p},inkN:{value:a.n},inkD:{value:a.d},inkB:{value:D.bones.map(b=>a.on.test(b)?1:0)}};
    m.customProgramCacheKey=()=>'ink';m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vIP;varying vec3 vIN;varying float vIW;uniform float inkB['+D.bones.length+'];').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvIN=objectNormal;').replace('#include <skinning_vertex>','vIP=transformed;vIW=skinWeight.x*inkB[int(skinIndex.x)]+skinWeight.y*inkB[int(skinIndex.y)]+skinWeight.z*inkB[int(skinIndex.z)]+skinWeight.w*inkB[int(skinIndex.w)];\n#include <skinning_vertex>');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vIP;varying vec3 vIN;varying float vIW;uniform sampler2D inkT;uniform mat4 inkM;uniform vec3 inkP;uniform vec3 inkN;uniform float inkD;')
        .replace('#include <map_fragment>','#include <map_fragment>\nvec4 iq=inkM*vec4(vIP,1.);vec2 iu=iq.xy/iq.w*.5+.5;vec3 ic=texture2D(inkT,iu).rgb;float ik=smoothstep(.25,.5,vIW)*smoothstep(.02,.2,dot(normalize(vIN),inkN))*step(abs(dot(vIP-inkP,inkN)),inkD)*step(0.,iu.x)*step(iu.x,1.)*step(0.,iu.y)*step(iu.y,1.);diffuseColor.rgb*=mix(vec3(1.),ic,ik);');};
    swap(m);
  }
  const clipB=o.clip?(()=>{const g=new T.Group();g.position.set(.045,-.1,.02);Al.hand.add(g);M.add(g,M.rbox(.012,.27,.2,.004),M.mat('#6b4a2c'),0,0,0);M.add(g,M.rbox(.006,.24,.17,.002),M.mat('#f1ece0'),.009,0,0);M.add(g,M.rbox(.02,.02,.06,.004),M.mat('#b9bec4',.3,.8),.01,.125,0);return g;})():null;
  let tool=null;if(o.gloves){tool=M.coil(Ar.hand,0,0,0);tool.scale.setScalar(1.1);tool.visible=false;}
  const api={real:true,root,hips,waist,up,neck,head,L,R:Rr,Al,Ar,tool,faces,dim,sc,sex,decal:d.decal,rest:k=>B(k),dress,tattoo,wearInk,skins:()=>skins.filter(Boolean),outfit:'',face:.25,blink:R(1,4),phase:hash(n,11)*6,
    char:{stride:R(.94,1.06),bounce:R(.7,1.4),sway:R(.6,1.5)*(sex==='f'?1.15:.9),arms:R(.75,1.15),lean:R(-.02,.04)},dispose(){skel.dispose();inkTex?.dispose();if(own){if(priv)own.map.dispose();own.dispose();}}};
  dress(o.outfit||(o.sleeves?'long':'tee'));
  if(o.ink)tattoo(sleeve(o.inkSeed??n,o.gloves));
  return api;
}
// a sleeve of small pieces from the flash sheet, packed around both arms
function sleeve(n){const L=[];for(const a of['A','B'])for(let i=0;i<20;i++){if(hash(n,i+(a==='A'?30:60))<.18)continue;const k=DESIGNS[hash(n,i+(a==='A'?90:120))*DESIGNS.length|0];L.push({at:'sleeve'+a,i,size:.075+.02*hash(n,i),turn:(hash(n,i+200)-.5)*.9,alpha:.86,draw:g=>ink(g,k,hash(n,i+300)<.3?k.ink:'#20262c')});}return L;}
function ink(g,k,colour){g.translate(-100,-100);g.lineCap='round';g.lineJoin='round';g.fillStyle=colour;g.globalAlpha*=.6;for(const f of k.fill||[])g.fill(new Path2D(f));g.globalAlpha/=.6;g.strokeStyle=colour;g.lineWidth=7;for(const l of k.line)g.stroke(new Path2D(l));}

M.person=o=>{try{return person(o);}catch(e){console.warn('simple people',e);M.person=simple;return simple(o);}};
return {ready:()=>Promise.all(waits),look,bodyOf,ink,person};
})();
