'use strict';
/* The hands-on tattoo session. World calls startSession(client, price, onDone);
   onDone gets {q, stars, infected, text, img, cream, art} and shop.js handles the money.
   The skin you work on is a picture of the client's own 3D body (closeup.js); body.js draws a flat stand-in if 3D is missing. */
let job=null, raf=0;
function startSession(c,price,onDone){job={c,price,onDone,real:false};try{job.real=!!(c.look&&Closeup.open(c.look,c.part.name,c.side));}catch(e){console.warn('flat skin',e);}tray();}

function thumb(cv,d,color){
  const g=cv.getContext('2d'); cv.width=cv.height=200; g.strokeStyle='#1b1714'; g.lineWidth=4; g.lineCap=g.lineJoin='round';
  g.fillStyle=(color||d.ink)+'99'; d.fill.forEach(p=>g.fill(new Path2D(p))); d.line.forEach(p=>g.stroke(new Path2D(p)));
}
const seen=k=>{S.seen=S.seen||{};if(S.seen[k])return true;S.seen[k]=1;return false;};   // first-time tips

/* ---------- setup: read the client, choose your tools ---------- */
const NEEDLES=[
  {n:'Fine',tip:3,style:'fine',w:.7,tol:.85,pain:.85,d:'Thin and gentle. Shows every wobble.'},
  {n:'Medium',tip:7,style:'black',w:1.05,tol:1,pain:1,d:'Solid all-round line.'},
  {n:'Bold',tip:14,style:'trad',w:1.6,tol:1.15,pain:1.25,d:'Thick and forgiving. Hurts more.'}];
const CLUES={fine:['Keep it thin and delicate, please.','I want it subtle, barely-there lines.'],black:['Clean, solid lines. Not too heavy.','Something in between, crisp but not chunky.'],trad:['Old-school, with nice thick outlines.','Make the outline chunky so it lasts.']};
// how dark each part of the shading should end up. v: 0 at the top of the design, 1 at the bottom
const FINISH={
  trad:{n:'solid colour',ask:c=>`Pack it solid with ${c}.`,tip:'Solid colour: go slowly and fill every gap.',t:()=>3.6},
  black:{n:'a fade',ask:c=>`Shade it in ${c}, dark at the bottom and fading out toward the top.`,tip:'A fade: slow at the bottom, quick flicks toward the top.',t:v=>.8+3*v},
  fine:{n:'a light wash',ask:c=>`Just a light wash of ${c}.`,tip:'A light wash: move quickly and don’t go over it twice.',t:()=>1.25}};
const face=()=>job.real?`<canvas class="face" width="160" height="160" aria-label="${job.c.name}’s face"></canvas>`:BODY.map(job.c.part.name);
function tray(){
  const c=job.c; let needle=-1,col=-1,cream=false; const fin=FINISH[c.d.style]||FINISH.black;
  const clue=(CLUES[c.d.style]||CLUES.black)[c.d.name.length%2];
  screen(`<h2>Set up for ${c.name}</h2><div class="card" style="flex-direction:row;align-items:center">${face()}<div><div>“${clue} ${fin.ask(COLOURS[c.col].n)}”</div><div class="muted">${c.nerve.n} Tattooing the ${c.part.name} ${c.part.pain>1.2?'hurts a lot':'is not too painful'}.</div></div></div>
  <div>Which needle?</div><div class="row">${NEEDLES.map((n,i)=>`<button data-n="${i}"><svg viewBox="0 0 60 16" width="60" height="16" aria-hidden="true"><path d="M4 10 Q18 2 30 8 T56 7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${[1.3,3,6][i]}"/></svg><br>${n.n}<div class="muted">${n.d}</div></button>`).join('')}</div>
  <div>Which ink for the shading?</div><div class="row">${COLOURS.map((k,i)=>`<button class="swatch" data-k="${i}" aria-label="${k.n}"><i style="background:${k.c}"></i></button>`).join('')}</div>
  <button id="cream"></button>
  <button class="primary" id="ok" disabled>Prepare the skin</button>`);
  const upd=()=>{view.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('on',+b.dataset.n===needle));view.querySelectorAll('[data-k]').forEach(b=>b.classList.toggle('on',+b.dataset.k===col));
    $('cream').classList.toggle('on',cream);$('cream').innerHTML=`Numbing cream: ${cream?'yes, $12':'no'}<div class="muted">Pain builds much slower, but the ink takes slower too</div>`;$('ok').disabled=needle<0||col<0;};
  on('n',v=>{needle=+v;upd();});on('k',v=>{col=+v;upd();});$('cream').onclick=()=>{cream=!cream;upd();};upd();
  if(job.real){Closeup.size(200,200);const g=view.querySelector('.face').getContext('2d'),nv=job.c.nerve.m;let n=0;(function loop(now){raf=requestAnimationFrame(loop);if(n++%3===0)Closeup.face(g,160,nv<1?.7:nv>1.3?-.35:.2,{hurt:0,talk:now%6000<2600},now/1000);})(performance.now());}
  $('ok').onclick=()=>{job.needle=NEEDLES[needle];job.color=COLOURS[col].c;job.cream=cream;job.fin=fin;
    const diff=Math.abs(needle-NEEDLES.findIndex(n=>n.style===c.d.style));job.needleScore=[1,.55,.15][diff];job.colourScore=col===c.col?1:.2;scrub();};
}

/* ---------- canvas helpers ---------- */
let W=0,H=0,DPR=1,LS=1;
function layer(){const c=document.createElement('canvas');c.width=Math.round(W*LS);c.height=Math.round(H*LS);const g=c.getContext('2d');g.scale(LS,LS);g.lineCap=g.lineJoin='round';return g;}
function setStage(cv){const r=cv.getBoundingClientRect();W=Math.round(r.width);H=Math.round(r.height);DPR=Math.min(2,window.devicePixelRatio||1);LS=Math.min(2.6,DPR*1.3);cv.width=W*DPR;cv.height=H*DPR;const g=cv.getContext('2d');g.scale(DPR,DPR);return g;}
const put=(g,l)=>g.drawImage(l.canvas,0,0,W,H);
let poreC=null;
function pores(){ // one tile of fine skin texture
  if(poreC)return poreC;const c=poreC=document.createElement('canvas'),n=c.width=c.height=320,g=c.getContext('2d');
  g.lineCap='round';for(let i=0;i<1500;i++){const x=rnd(0,n),y=rnd(0,n),a=pick([.5,2.2])+rnd(-.35,.35),l=rnd(4,11);g.strokeStyle=`rgba(60,28,15,${rnd(.02,.055)})`;g.lineWidth=rnd(.4,.9);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
  for(let i=0;i<2600;i++){const x=rnd(0,n),y=rnd(0,n),r=rnd(.4,1);g.fillStyle=`rgba(70,30,18,${rnd(.03,.1)})`;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle='rgba(255,236,220,.06)';g.beginPath();g.arc(x+.7,y+.8,r,0,7);g.fill();}
  return c;
}
/* The skin for a stage of the current size: dry and freshly cleaned pictures plus where skin is. */
function makeSkin(){
  const part=job.c.part.name;let dry=layer(),wet=layer(),maskC;
  if(job.real){
    const w=dry.canvas.width,h=dry.canvas.height,s=Closeup.shoot(w,h);dry.drawImage(s.dry,0,0,W,H);wet.drawImage(s.wet,0,0,W,H);
    maskC=document.createElement('canvas');maskC.width=w;maskC.height=h;const m=maskC.getContext('2d',{willReadFrequently:true});m.drawImage(s.mask,0,0);const d=m.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4)d.data[i+3]=d.data[i];m.putImageData(d,0,0);
  }else{
    const blot=(x,y,r,col)=>{const gr=dry.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');dry.fillStyle=gr;dry.fillRect(x-r,y-r,r*2,r*2);};
    BODY.paint(dry,part,W,H,()=>{dry.fillStyle=job.c.tone;dry.fillRect(0,0,W,H);for(let i=0;i<70;i++)blot(rnd(0,W),rnd(0,H),rnd(20,70),pick(['rgba(160,60,50,.06)','rgba(255,225,190,.08)','rgba(80,40,30,.04)']));});
    put(wet,dry);const m=layer();m.fillStyle='#fff';m.fill(BODY.outline(part,W,H));maskC=m.canvas;
  }
  const tex=layer();tex.fillStyle=tex.createPattern(pores(),'repeat');tex.fillRect(0,0,W,H);tex.globalCompositeOperation='destination-in';tex.drawImage(maskC,0,0,W,H);put(dry,tex);put(wet,tex);
  const lo=document.createElement('canvas');lo.width=W;lo.height=H;const lg=lo.getContext('2d',{willReadFrequently:true});lg.drawImage(maskC,0,0,W,H);const a=lg.getImageData(0,0,W,H).data;
  const is=(x,y)=>{x|=0;y|=0;return x>=0&&y>=0&&x<W&&y<H&&a[(y*W+x)*4+3]>120;};
  // the open skin around the middle decides where "centred" is and how big the piece can be
  const run=y=>{let c=W/2;if(!is(c,y))return null;let l=c,r=c;while(l>0&&is(l-1,y))l--;while(r<W-1&&is(r+1,y))r++;return[l,r];},rows=[-.16,-.08,0,.08,.16].map(k=>run(H*(.5+k))).filter(Boolean);
  const mid=run(H/2),wide=rows.length?Math.min(...rows.map(q=>q[1]-q[0])):W*.6;
  const box=samplePaths(job.c.d.line,new DOMMatrix()),bw=Math.max(60,...[Math.max(...box.map(q=>q.x))-Math.min(...box.map(q=>q.x))]),bh=Math.max(60,Math.max(...box.map(q=>q.y))-Math.min(...box.map(q=>q.y)));
  return {dry,wet,mask:maskC,is,cx:mid&&mid[1]-mid[0]<W*.85?(mid[0]+mid[1])/2:W/2,s:clamp(Math.min(W*.66/bw,H*.52/bh,wide*.76/bw),.55,2.4)};
}
// cleaned skin: a soft shine over the dry picture, with leftover foam or hair where you missed
function cleanSkin(sk){const g=layer();put(g,sk.dry);g.globalAlpha=.55;put(g,sk.wet);g.globalAlpha=1;return g;}
// design box -> stage
function matrix(p){return new DOMMatrix().translate(p.x,p.y).rotate(p.a).scale(p.s).translate(-100,-100);}
function placed(d,m){const xf=list=>list.map(s=>{const out=new Path2D();out.addPath(new Path2D(s),m);return out;});return {line:xf(d.line),fill:xf(d.fill)};}
// purple on light skin, pale lilac on dark skin, so the stencil always reads
const stencilInk=a=>TONES.indexOf(job.c.tone)>2?`rgba(196,170,255,${a})`:`rgba(75,50,160,${a})`;

/* ---------- shave and disinfect by rubbing ---------- */
function razor(g,x,y){ // blade at 0,0 with the handle toward the hand
  g.save();g.translate(x,y);g.rotate(-.35*S.hand);g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=8;g.shadowOffsetY=4;
  const m=g.createLinearGradient(-7,0,7,0);m.addColorStop(0,'#20262c');m.addColorStop(.5,'#5b6670');m.addColorStop(1,'#20262c');g.fillStyle=m;g.beginPath();g.roundRect?g.roundRect(-7,8,14,120,7):g.rect(-7,8,14,120);g.fill();
  g.fillStyle='#d9dee2';g.beginPath();g.roundRect?g.roundRect(-36,-9,72,18,4):g.rect(-36,-9,72,18);g.fill();g.shadowColor='transparent';g.fillStyle='#8d969e';g.fillRect(-33,-6,66,2);g.fillRect(-33,-1,66,2);g.restore();
}
function scrub(){
  const c=job.c,limb=c.part.name;
  screen(`<h2>Shave and clean the ${limb}</h2><div class="muted">Rub until the foam and hair are gone. Missed patches can get infected.</div>
  <div class="stage"><canvas id="cv"></canvas>${job.real?'':BODY.map(limb)}</div><div class="bar"><i id="mC"></i></div>
  <button class="primary" id="ok">Good enough, place the stencil</button>`);
  const cv=$('cv'), g=setStage(cv), sk=makeSkin(), top=layer(), R=36, cells=[];
  for(let y=16;y<H;y+=24)for(let x=12;x<W;x+=24)if(sk.is(x,y))cells.push({x,y,ok:false});
  // hair first, then a thick uneven layer of foam, both kept to the skin
  const dark=TONES.indexOf(c.tone)>3?'rgba(20,12,8,.7)':'rgba(50,30,20,.6)';top.lineWidth=1;
  for(let i=0;i<W*H/170;i++){const x=rnd(0,W),y=rnd(0,H);top.strokeStyle=dark;top.beginPath();top.moveTo(x,y);top.quadraticCurveTo(x+rnd(-3,3),y+rnd(3,7),x+rnd(-5,5),y+rnd(7,13));top.stroke();}
  top.fillStyle='rgba(240,245,246,.66)';top.fillRect(0,0,W,H);
  for(const[n,lo,hi,al]of[[420,16,38,.5],[260,7,16,.55],[60,1.5,4,.5]])for(let i=0;i<W*H/n;i++){const x=rnd(0,W),y=rnd(0,H),r=rnd(lo,hi),q=top.createRadialGradient(x-r*.25,y-r*.3,0,x,y,r);q.addColorStop(0,`rgba(255,255,255,${al})`);q.addColorStop(.6,`rgba(228,236,240,${al*.4})`);q.addColorStop(1,'rgba(176,192,200,0)');top.fillStyle=q;top.fillRect(x-r,y-r,r*2,r*2);if(n===420&&i>W*H/900)break;}
  for(let i=0;i<W*H/700;i++){top.strokeStyle='rgba(60,42,34,.4)';const x=rnd(0,W),y=rnd(0,H);top.beginPath();top.moveTo(x,y);top.lineTo(x+rnd(-4,4),y+rnd(4,9));top.stroke();}
  top.globalCompositeOperation='destination-in';top.drawImage(sk.mask,0,0,W,H);top.globalCompositeOperation='destination-out';top.strokeStyle='#000';
  let last=null,done=false,clean=false,fly=job.real?0:1,t0=performance.now();const cov=()=>cells.length?cells.filter(q=>q.ok).length/cells.length:1;
  const base=layer(),shine=layer();put(base,sk.dry);shine.globalCompositeOperation='source-over';
  const draw=()=>{g.clearRect(0,0,W,H);put(g,base);g.globalAlpha=.75;put(g,shine);g.globalAlpha=fly>=1?1:0;put(g,top);g.globalAlpha=1;if(last)razor(g,last.x,last.y);};
  const next=()=>{if(done)return;done=true;Sound.buzz(false);job.hyg=clamp(cov()*1.04);place();};
  // shaved strokes show glossy skin: paint the wet picture through the same brush
  const wetBrush=shine;const pat=wetBrush.createPattern(sk.wet.canvas,'no-repeat');pat.setTransform(new DOMMatrix().scale(1/LS));wetBrush.strokeStyle=pat;wetBrush.lineWidth=R*2;
  const rub=(x,y)=>{for(const[l,w]of[[top,R*2],[wetBrush,R*2]]){l.lineWidth=w;l.beginPath();l.moveTo(last.x,last.y);l.lineTo(x,y+.01);l.stroke();}
    const n=Math.ceil(Math.hypot(x-last.x,y-last.y)/12)+1;for(let i=0;i<=n;i++){const px=last.x+(x-last.x)*i/n,py=last.y+(y-last.y)*i/n;for(const q of cells)if(!q.ok&&Math.hypot(q.x-px,q.y-py)<R)q.ok=true;}
    last={x,y};draw();$('mC').style.width=cov()*100+'%';$('mC').style.background=cov()>.9?'#6fae6f':'#e2b866';if(cov()>=.97&&!clean){clean=true;Sound.clean();$('ok').textContent='All clean, place the stencil';$('ok').classList.add('pulse');}};
  cv.onpointerdown=e=>{if(fly<1)return;cv.setPointerCapture(e.pointerId);last={x:e.offsetX,y:e.offsetY};Sound.buzz(true);Sound.tune?.(180);rub(last.x,last.y);};
  cv.onpointermove=e=>{if(last)rub(e.offsetX,e.offsetY);};cv.onpointerup=cv.onpointercancel=()=>{last=null;Sound.buzz(false);draw();};
  $('ok').onclick=next;draw();
  // start on the whole client and move in, so you always know which part of them this is
  if(job.real)(function zoom(now){fly=clamp((now-t0-350)/1250);if(fly<1){g.drawImage(Closeup.wide(cv.width,cv.height,1-fly),0,0,cv.width,cv.height,0,0,W,H);raf=requestAnimationFrame(zoom);}else draw();})(t0);
}

/* A coil tattoo machine from the side. Needle tip at 0,0, tube along +y, the two coils stand beside it on +x (away from the work).
   When it runs, the armature bar slaps the coils and the contact screw sparks. */
function coilMachine(g,on,tuned){
  const tick=on?(performance.now()/28|0)%2:0, jig=tick*2.2;
  const metal=(x0,x1,lo,hi)=>{const q=g.createLinearGradient(x0,0,x1,0);q.addColorStop(0,lo);q.addColorStop(.35,hi);q.addColorStop(.55,hi);q.addColorStop(1,lo);return q;};
  const box=(x,y,w,h,c,r=1.5)=>{g.fillStyle=c;g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);g.fill();};
  const steel=(x,w)=>metal(x,x+w,'#5d636b','#eef1f4'), [lo,hi]=tuned?['#7d5518','#f2cd72']:['#34373d','#8d949d'], frame=(x,w)=>metal(x,x+w,lo,hi);
  g.lineCap='round';g.lineJoin='round';
  // clip cord hanging off the back
  g.strokeStyle='#141416';g.lineWidth=4;g.beginPath();g.moveTo(66,126);g.bezierCurveTo(92,130,84,170,104,210);g.stroke();
  g.save();g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=9;g.shadowOffsetX=3;g.shadowOffsetY=4;
  box(-6,56,72,9,frame(-6,72),3);                       // base the coils stand on
  box(60,56,9,72,frame(60,9),3);g.restore();             // back upright
  // needle, tube tip, knurled grip
  g.strokeStyle='#dfe3e7';g.lineWidth=1.8;g.beginPath();g.moveTo(0,jig*.5);g.lineTo(0,14);g.stroke();
  g.fillStyle=steel(-5,10);g.beginPath();g.moveTo(-2,9);g.lineTo(2,9);g.lineTo(5,27);g.lineTo(-5,27);g.closePath();g.fill();
  box(-9,26,18,31,steel(-9,18),4);g.strokeStyle='rgba(20,22,26,.5)';g.lineWidth=1;for(let y=31;y<54;y+=4){g.beginPath();g.moveTo(-8,y);g.lineTo(8,y+3);g.moveTo(8,y);g.lineTo(-8,y+3);g.stroke();}
  box(-4,64,8,44,steel(-4,8),2);                          // tube through the clamp
  box(-10,60,20,11,frame(-10,20),3);g.fillStyle='#d8dce0';g.beginPath();g.arc(-11,65.5,4,0,7);g.fill();g.strokeStyle='#3a3d42';g.beginPath();g.moveTo(-13.5,65.5);g.lineTo(-8.5,65.5);g.stroke();
  // coils: wire wound between two washers, steel core on top
  for(const x of[14,37]){box(x+6,62,8,47,steel(x+6,8));box(x,68,20,35,metal(x,x+20,tuned?'#4d0f0c':'#0d0d10',tuned?'#d0392c':'#55555f'),2);
    g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=.8;for(let y=71;y<102;y+=3){g.beginPath();g.moveTo(x+1,y);g.lineTo(x+19,y+1);g.stroke();}
    box(x-1.5,65,23,4,'#ded6c4');box(x-1.5,102,23,4,'#ded6c4');}
  g.strokeStyle='#b3261e';g.lineWidth=1.6;g.beginPath();g.moveTo(35,66);g.quadraticCurveTo(48,54,62,70);g.stroke();
  // needle bar, armature bar and springs: the parts that move
  g.save();g.translate(0,-jig);
  g.strokeStyle='#e9ecef';g.lineWidth=2.4;g.beginPath();g.moveTo(0,104);g.lineTo(0,118);g.stroke();
  box(-4,112,46,7,steel(-4,46),2);g.strokeStyle='#cfd4d9';g.lineWidth=2.2;g.beginPath();g.moveTo(38,119);g.lineTo(64,121);g.moveTo(34,119);g.quadraticCurveTo(26,124,17,125);g.stroke();
  g.fillStyle='#c9a14a';g.beginPath();g.arc(0,115.5,4.5,0,7);g.fill();g.fillStyle='#3a2c10';g.beginPath();g.arc(0,115.5,1.7,0,7);g.fill();g.restore();
  // rubber bands, contact screw and its post
  g.strokeStyle='#2f6f63';g.lineWidth=2;for(const y of[82,87]){g.beginPath();g.moveTo(-4,y);g.lineTo(60,y+3);g.stroke();}
  box(14,136,54,7,frame(14,54),3);box(60,124,9,19,frame(60,9),3);box(14.5,126,5,20,metal(14,20,'#7d5518','#f2cd72'));box(11,145,12,6,metal(11,23,'#7d5518','#f2cd72'),2);
  if(tick){g.fillStyle='#d8ecff';g.shadowColor='#7fc4ff';g.shadowBlur=12;g.beginPath();g.arc(17,125,2.4,0,7);g.fill();g.shadowBlur=0;}
}

/* ---------- stencil placement ---------- */
function place(){
  screen(`<h2>Place the stencil</h2><div class="muted">${job.c.name} wants it on the ${job.c.part.name}, <b>${job.c.place.n}</b>. Drag to move; the slider tilts it.</div>
  <div class="stage"><canvas id="cv"></canvas>${job.real?'':BODY.map(job.c.part.name)}</div>
  <input type="range" id="rot" aria-label="Tilt" min="-45" max="45" value="0">
  <button class="primary" id="ok">Looks good, start lining</button>`);
  const cv=$('cv'), g=setStage(cv), sk=makeSkin(), skin=cleanSkin(sk);
  const p={x:sk.cx+rnd(-30,30),y:H/2+rnd(-40,40),a:0,s:sk.s};
  const draw=()=>{put(g,skin);const s=placed(job.c.d,matrix(p));g.lineCap=g.lineJoin='round';g.strokeStyle=stencilInk(.95);g.lineWidth=2.2;s.line.forEach(q=>g.stroke(q));};
  let drag=null;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={x:e.offsetX-p.x,y:e.offsetY-p.y};};
  cv.onpointermove=e=>{if(!drag)return;p.x=clamp(e.offsetX-drag.x,0,W);p.y=clamp(e.offsetY-drag.y,0,H);draw();};
  cv.onpointerup=cv.onpointercancel=()=>drag=null;
  $('rot').oninput=e=>{p.a=+e.target.value;draw();};
  $('ok').onclick=()=>{
    const want=job.c.place, dist=Math.hypot(p.x-(sk.cx+W*want.x),p.y-H*(.5+want.y))/Math.min(W,H);
    job.placeScore=clamp(1-Math.max(0,dist-.04)*4 - Math.max(0,Math.abs(p.a-want.a)-4)/40);
    // every stage shows the same height of body, so positions carry over in units of height
    job.p={x:(p.x-W/2)/H,y:(p.y-H/2)/H,a:p.a,s:p.s/H}; tattoo();
  };
  draw();
}

/* ---------- small talk ---------- */
// first reply is the kind one; they are shuffled on screen
const TALK=[
  ['My hands are so sweaty.','Normal. Breathe out slowly with me.','That will mess up the lines.','Wait until the ribs, ha.'],
  ['Is this the worst bit?','It is. It gets easier from here.','No, shading is far worse.','I have no idea.'],
  ['My mum is going to kill me.','She will come round. Mine did.','You should have asked her.','Not my problem.'],
  ['Is it meant to feel hot?','Yes, like a sunburn. All good.','Hot? That is odd.','Stop talking for a second.'],
  ['Do people ever cry?','All the time. No shame in it.','Only the weak ones.','You look close to it.'],
  ['I can’t look at it.','Look at the wall art. I’ll tell you when.','You really should look now.','It does look a bit scary.'],
  ['This one is for my grandad.','Tell me about him.','Did he like tattoos?','Old people hate these.'],
  ['How long have you done this?','Years. You are in good hands.','You are my second one today.','Long enough.'],
  ['Can I have some water?','Of course. Sip, and stay still.','After this line. Maybe.','You should have had some before.'],
  ['I skipped lunch.','Here, have a sweet. Sugar helps.','People faint that way.','Me too.'],
  ['It tickles!','Think of something boring for me.','Then stop laughing.','It will hurt soon.'],
  ['What if I hate it later?','You chose well. It suits you.','Laser is expensive.','Everyone does a bit.']];

/* ---------- the session ---------- */
function samplePaths(paths,m){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','path'), out=[];
  paths.forEach((d,l)=>{svg.setAttribute('d',d);const len=svg.getTotalLength();
    for(let i=0;i<=len;i+=2){const q=m.transformPoint(svg.getPointAtLength(i));out.push({x:q.x,y:q.y,l,hit:0});}});
  return out;
}
// on deep skin tones colour needs a little body of its own to show
const tintOn=(g,l,w,h)=>{const n=TONES.indexOf(job.c.tone);if(n<3)return;const a=g.globalAlpha;g.globalAlpha=[.18,.3,.4][n-3];g.drawImage(l.canvas,0,0,w,h);g.globalAlpha=a;};
const RATE={fine:.8,black:1,trad:1.15};
function tattoo(){
  const c=job.c,d=c.d,N=job.needle,spot=job.real?Closeup.SPOT[c.part.name]:{},breathes=spot.breath||0;
  screen(`<div class="meters">
    <div>Pain<div class="bar"><i id="mPain"></i></div></div>
    <div>Ink<div class="bar"><i id="mInk"></i></div></div>
    <div>Speed <span id="spTxt"></span><div class="bar"><i id="mSpd"></i></div></div></div>
  <div class="stage" id="stage"><canvas id="cv"></canvas><div class="who">${face()}<b>${c.name}</b></div><div id="bubble" hidden></div>
    <div class="side"><button id="volt" aria-label="Machine power"></button><button id="hand" aria-label="Which hand holds the machine"></button>${breathes?'<button id="hold">Hold breath</button>':''}</div></div>
  <div id="msg">Trace the purple stencil. Hold the machine by its grip: the needle is above your finger.</div>
  <div class="row tools" id="tools"><button id="dip">Dip ink</button><button id="wipe">Wipe</button><button id="talk">Talk</button><button id="rest">Break</button><button id="zoom">Zoom</button></div>
  <button class="primary" id="next">Lines done, switch to shader</button>`);
  const cv=$('cv'), g=setStage(cv), sk=makeSkin(), skin=cleanSkin(sk);
  $('stage').style.cssText=`flex:none;height:${H}px`; // the picture must never change size under the needle
  const p={x:W/2+job.p.x*H,y:H/2+job.p.y*H,a:job.p.a,s:job.p.s*H};job.at=p;
  const m=matrix(p), sh=placed(d,m), ink=layer(), shade=layer(), red=layer(), mess=layer(), sten=layer();
  sten.strokeStyle=stencilInk(.85);sten.lineWidth=1.8;sh.line.forEach(q=>sten.stroke(q));
  const line=samplePaths(d.line,m), pulls=d.line.map((_,l)=>({n:line.filter(q=>q.l===l).length,hit:0,strokes:{},acc:0,pace:0,len:0,done:false}));
  // the shaded areas as a small bitmap, and a grid of how dark each spot should be and is
  const fc=document.createElement('canvas');fc.width=W;fc.height=H;const fg=fc.getContext('2d',{willReadFrequently:true}), area=new Path2D();sh.fill.forEach(f=>{fg.fill(f);area.addPath(f);});
  const fd=fg.getImageData(0,0,W,H).data, inFill=(x,y)=>{x|=0;y|=0;return x>=0&&y>=0&&x<W&&y<H&&fd[(y*W+x)*4+3]>90;}, nearFill=(x,y)=>[[0,0],[6,0],[-6,0],[0,6],[0,-6]].some(o=>inFill(x+o[0],y+o[1]));
  const fill=[], inv=m.inverse();let v0=1e9,v1=-1e9;for(let y=0;y<H;y+=5)for(let x=0;x<W;x+=5)if(inFill(x,y)){const v=inv.transformPoint({x,y}).y;v0=Math.min(v0,v);v1=Math.max(v1,v);fill.push({x,y,v,n:0});}
  for(const q of fill)q.t=job.fin.t((q.v-v0)/Math.max(1,v1-v0));
  const first=S.done<2, tol=Math.max(7,4.5*p.s)*N.tol*(first?1.3:1), hurt=c.part.pain*c.nerve.m*(S.own.chair?.7:1)*N.pain*(job.cream?.5:1);
  const k={mode:'line',pain:0,ink:1,volt:7,down:null,strokes:0,stray:0,total:0,acc:0,shaky:0,shakyN:0,pace:0,paceN:0,blow:[],over:0,shTotal:0,shOut:0,jit:0,streak:0,slips:[],
    sten:1,wipe:0,time:0,work:0,agony:0,jolts:0,calm:0,flinch:null,next:rnd(9,14),hold:0,holdWait:0,ask:rnd(9,14),line:null,chats:0,breaks:0,wince:0,pct:0,z:1,vx:W/2,vy:H/2,tz:1,tx:W/2,ty:H/2,auto:false};
  let sayT=0;const say=(t,hold=0)=>{const n=performance.now();if(n<sayT&&!hold)return;if(hold)sayT=n+hold*1000;if($('msg').textContent!==t)$('msg').textContent=t;};
  if(breathes&&!seen('breath'))say(`${c.name}’s ${c.part.name} ${c.part.name==='ribs'?'move':'moves'} with every breath. Work in the pauses, or ask them to hold it.`,6);
  const ideal=()=>k.volt*10*(.75+.25*k.z)*(job.cream?.8:1);           // finger pixels per second
  const pop=(t,x,y,cls='')=>{const e=document.createElement('div');e.className='pop '+cls;e.textContent=t;const s=toScreen(x,y);e.style.left=clamp(s.x,70,W-70)+'px';e.style.top=clamp(s.y-18,24,H-30)+'px';$('stage').appendChild(e);setTimeout(()=>e.remove(),1300);};

  /* breathing: in, out, then a still pause */
  let bt=0;const breath=()=>{const u=bt%1;return (u<.26?.5-.5*Math.cos(u/.26*Math.PI):u<.56?.5+.5*Math.cos((u-.26)/.3*Math.PI):0)*breathes*H*.017;};
  let by=0;
  const toScreen=(x,y)=>({x:(x-k.vx)*k.z+W/2,y:(y+by-k.vy)*k.z+H/2}), toStage=(x,y)=>({x:(x-W/2)/k.z+k.vx,y:(y-H/2)/k.z+k.vy-by});

  const redden=(x,y,a,r=16)=>{const gr=red.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(190,30,30,${a})`);gr.addColorStop(1,'rgba(190,30,30,0)');red.fillStyle=gr;red.fillRect(x-r,y-r,r*2,r*2);};
  const blowout=(x,y)=>{k.blow.push({x,y});const gr=ink.createRadialGradient(x,y,0,x,y,9);gr.addColorStop(0,'rgba(25,30,55,.55)');gr.addColorStop(1,'rgba(25,30,55,0)');ink.fillStyle=gr;ink.fillRect(x-9,y-9,18,18);redden(x,y,.25);say('Blowout! You sat in one spot too long.',2);k.streak=0;};
  // soft stippled dabs for shading, in the chosen ink
  const RS=13, dabs=[...Array(6)].map(()=>{const q=document.createElement('canvas'),n=q.width=q.height=Math.round(RS*2*LS),h=q.getContext('2d');h.fillStyle=job.color;for(let i=0;i<230;i++){const a=rnd(0,6.3),r=Math.pow(Math.random(),.62)*n*.48;h.globalAlpha=rnd(.4,1)*(1-r/n*1.1);h.beginPath();h.arc(n/2+Math.cos(a)*r,n/2+Math.sin(a)*r,rnd(.45,1)*LS,0,7);h.fill();}return q;});

  /* fingers hold the grip, so the tip sits well clear of them. Mouse and stylus point directly. */
  const GRIP={x:34,y:100};let direct=false;const pts=new Map();let pin=null;
  const raw=e=>{const b=cv.getBoundingClientRect();return{x:e.clientX-b.left,y:e.clientY-b.top};}, pos=e=>{const q=raw(e);return direct?q:{x:q.x-GRIP.x*S.hand,y:q.y-GRIP.y};};
  // the needle only drops once the tip meets the work, so touching down never leaves a stray mark
  const onWork=q=>k.mode==='line'?line.some(o=>Math.hypot(o.x-q.x,o.y-q.y)<tol*.8):inFill(q.x,q.y);
  const lift=()=>{if(k.down&&k.auto)follow();k.down=null;};
  document.body.classList.add('inking');   // listen on the whole screen: low lines are reached with the finger below the picture
  view.onpointerdown=e=>{if(e.target.closest('button'))return;pts.set(e.pointerId,raw(e));
    if(pts.size===2){k.down=null;const[a,b]=[...pts.values()];pin={d:Math.hypot(a.x-b.x,a.y-b.y),z:k.z,c:toStage((a.x+b.x)/2,(a.y+b.y)/2)};k.auto=false;return;}
    if(pts.size>2)return;try{view.setPointerCapture(e.pointerId);}catch(_){}direct=e.pointerType!=='touch';const q=pos(e);k.down={id:e.pointerId,sx:q.x,sy:q.y,fx:q.x,fy:q.y,x:0,y:0,still:0,speed:ideal(),on:false};};
  view.onpointermove=e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,raw(e));
    if(pin&&pts.size>1){const[a,b]=[...pts.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;k.z=k.tz=clamp(pin.z*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(20,pin.d),1,3);k.vx=pin.c.x-(mx-W/2)/k.z;k.vy=pin.c.y-(my-H/2)/k.z;fit();k.tx=k.vx;k.ty=k.vy;return;}
    if(k.down&&k.down.id===e.pointerId){const q=pos(e);k.down.fx=q.x;k.down.fy=q.y;}};
  view.onpointerup=view.onpointercancel=e=>{pts.delete(e.pointerId);if(pts.size<2)pin=null;if(k.down&&k.down.id===e.pointerId)lift();};
  const fit=()=>{const a=W/2/k.z,b=H/2/k.z;k.vx=clamp(k.vx,a,W-a);k.vy=clamp(k.vy,b,H-b);};
  // zoomed in, the view glides to the nearest unfinished part each time you lift
  function follow(){const left=k.mode==='line'?line.filter(q=>!q.hit):fill.filter(q=>q.n<q.t*.55);if(!left.length){k.tz=1;k.tx=W/2;k.ty=H/2;return;}
    const o=k.last||left[0];let b=left[0],bd=1e9;for(const q of left){const e=Math.hypot(q.x-o.x,q.y-o.y);if(e<bd){bd=e;b=q;}}const near=left.filter(q=>Math.hypot(q.x-b.x,q.y-b.y)<W/k.tz*.36&&(k.mode!=='line'||q.l===b.l));
    k.tx=near.reduce((s,q)=>s+q.x,0)/near.length;k.ty=near.reduce((s,q)=>s+q.y,0)/near.length+H*.06/k.tz;const a=W/2/k.tz,h=H/2/k.tz;k.tx=clamp(k.tx,a,W-a);k.ty=clamp(k.ty,h,H-h);}

  function finishLine(l,x,y){
    const q=pulls[l];q.done=true;const big=Object.values(q.strokes).filter(v=>v>q.len*.08).length,acc=q.acc/q.len,pace=q.pace/q.len;q.single=big<=1;
    if(acc>.78&&pace>.6&&q.single){k.streak++;k.pain=clamp(k.pain-.05);pop(k.streak>1?`Clean pull ×${k.streak}`:'One clean pull!',x,y,'gold');Sound.good?.(k.streak);navigator.vibrate?.(15);}
    else{k.streak=0;pop(acc>.78?'Clean line':acc>.55?'A little shaky':'Wobbly',x,y,acc>.78?'':'bad');if(acc>.78)Sound.pop();}
  }
  function clientLife(dt){
    k.time+=dt;k.hold=Math.max(0,k.hold-dt);k.holdWait=Math.max(0,k.holdWait-dt);k.calm=Math.max(0,k.calm-dt*.02);k.wince=Math.max(0,k.wince-dt*1.6);
    if(k.hold<=0)bt+=dt/(4.4-.9*k.pain-.5*(c.nerve.m-1));else bt+=(Math.ceil(bt)-bt)*Math.min(1,dt*5);
    by=breath();if($('hold')){$('hold').disabled=k.holdWait>0;$('hold').classList.toggle('on',k.hold>0);}
    const on=k.down&&k.down.on;if(on){k.work+=dt;if(k.pain>.75)k.agony+=dt;}
    // a jolt is coming: their face gives it away, so lift the needle
    if(k.flinch){k.flinch.t-=dt;if(k.flinch.t<=0){k.wince=1;if(on){k.jit=15;k.jolts++;k.streak=0;pop('Jolt!',k.down.x,k.down.y,'bad');say(`${c.name} jumped with the needle in.`,2);Sound.bad();}else{k.pain=clamp(k.pain-.05);say('Good read. Carry on.',1.6);}k.flinch=null;k.next=rnd(9,16)*(1+k.calm)/clamp(hurt,.6,1.8);$('stage').classList.remove('warn');}}
    else if(on&&S.done>0&&k.pain>.22&&(k.next-=dt)<0){k.flinch={t:1.15};$('stage').classList.add('warn');say(seen('flinch')?`${c.name} is about to jump. Lift!`:`Watch ${c.name}’s face: they are about to jump. Lift the needle!`,1.2);navigator.vibrate?.(30);}
    // now and then they say something
    if(!k.line&&k.chats<4&&(k.ask-=on?dt:dt*.3)<0){k.line=pick(TALK.filter(q=>!(job.said=job.said||[]).includes(q)));job.said.push(k.line);$('bubble').textContent=k.line[0];$('bubble').hidden=false;$('talk').classList.add('pulse');k.lineT=14;}
    if(k.line&&!k.talking&&(k.lineT-=dt)<0){k.line=null;k.ask=rnd(12,18);$('bubble').hidden=true;$('talk').classList.remove('pulse');}
  }
  function step(dt){
    const D=k.down;clientLife(dt);
    if(!D||!D.on)k.pain=clamp(k.pain-dt*.07);
    if(!D)return;
    // the tip trails the finger very slightly, like a machine with some weight to it
    const e=1-Math.exp(-dt*26),ox=D.sx,oy=D.sy;D.sx+=(D.fx-D.sx)*e;D.sy+=(D.fy-D.sy)*e;
    if(!D.on){const q=toStage(D.sx,D.sy);D.x=q.x;D.y=q.y;if(!onWork(q)){say(k.mode==='line'?'Slide the needle tip onto a purple line to start.':'Slide the tip into an area to shade.');return;}D.on=true;D.n=++k.strokes;}
    if(k.pain>=1){say(`${c.name}: “Stop, stop. I need a break.”`,2);lift();return;}
    if(k.ink<=0){say('The needle is dry. Dip ink.');return;}
    // hand shake: a slow natural tremor, worse when the client is in pain
    const T=performance.now()/1000,amp=((S.own.pen?.25:.8)+(k.pain>.7?(k.pain-.7)*9:0))/k.z;k.jit*=Math.pow(.02,dt);
    const at=toStage(D.sx,D.sy),nx=at.x+amp*(Math.sin(T*23)+Math.sin(T*37.3+1))*.5+k.jit*Math.sin(T*33),ny=at.y+amp*(Math.sin(T*27.1+2)+Math.sin(T*41.7))*.5;
    const dist=Math.hypot(nx-D.x,ny-D.y), v=Math.hypot(D.sx-ox,D.sy-oy)/Math.max(dt,.001);D.speed+=(v-D.speed)*Math.min(1,dt*5);
    k.pain=clamp(k.pain+dt*.045*hurt*(k.mode==='line'?1:.8)*(1+(k.volt-7)*.12)*(1-.35*Math.min(1,k.calm)));
    const ratio=D.speed/ideal();
    if(k.mode==='line'){
      if(ratio<.2){D.still+=dt;if(D.still>.55){blowout(nx,ny);D.still=0;}}else D.still=0;
      const good=ratio>.45&&ratio<1.9, faint=ratio>=2.1;
      // too slow spreads the line, too fast starves it; ease between widths so strokes stay smooth
      const want=Math.max(2.2,1.6*p.s)*N.w*(ratio<.45?1.6:clamp(1.9/ratio,.3,1));D.w=D.w?D.w+(want-D.w)*Math.min(1,dt*10):want;
      if(dist>.15){ink.strokeStyle='rgba(30,26,40,.28)';ink.lineWidth=D.w+1.6;ink.beginPath();ink.moveTo(D.x,D.y);ink.lineTo(nx,ny);ink.stroke();ink.strokeStyle='rgb(24,21,28)';ink.lineWidth=D.w;ink.beginPath();ink.moveTo(D.x,D.y);ink.lineTo(nx,ny);ink.stroke();}
      const n=Math.max(1,Math.ceil(dist/2)),ds=dist/n;
      for(let i=1;i<=n;i++){const x=D.x+(nx-D.x)*i/n,y=D.y+(ny-D.y)*i/n;let b=null,bd=1e9;
        for(const q of line){const dd=Math.hypot(q.x-x,q.y-y);if(dd<bd){bd=dd;b=q;}if(!faint&&dd<tol*.8&&!q.hit){q.hit=1;const o=pulls[q.l];o.hit++;}}
        const a=1-clamp((bd-tol*.22)/(tol*.85)),o=pulls[b.l];k.total+=ds;k.acc+=a*ds;if(a<.35)k.slips.push([x,y]);
        o.len+=ds;o.acc+=a*ds;o.pace+=(good?1:.4)*ds;o.strokes[D.n]=(o.strokes[D.n]||0)+ds;if(!o.done&&o.hit>=o.n*.96&&o.len>4)finishLine(b.l,x,y);}
      // steadiness: does each short stretch run the same way as the stencil under it?
      D.a=D.a||{x:D.x,y:D.y};const ax=nx-D.a.x,ay=ny-D.a.y,al=Math.hypot(ax,ay);if(al>6){let i=0,bd=1e9;line.forEach((q,j)=>{const e=Math.hypot(q.x-(nx+D.a.x)/2,q.y-(ny+D.a.y)/2);if(e<bd){bd=e;i=j;}});let off=1;
        for(let j=-5;j<=5;j++){const a=line[i+j-1],b=line[i+j+1];if(a&&b&&a.l===b.l)off=Math.min(off,Math.abs(ax*(b.y-a.y)-ay*(b.x-a.x))/al/Math.max(.01,Math.hypot(b.x-a.x,b.y-a.y)));}
        k.shaky+=off*al;k.shakyN+=al;D.a={x:nx,y:ny};}
      if(dist>.2){k.pace+=(good?1:faint?.3:.55)*dist;k.paceN+=dist;}
      k.ink=clamp(k.ink-dist/(W*3.2));
      say(faint?'Too fast: the ink is not taking.':ratio<.45?'Too slow: the line is spreading.':'Clean line.');
    }else{
      // slow is dark, quick is light: the skin takes ink for as long as the needle is over it
      const rate=7*RATE[d.style]*dt*(k.volt/7),dab=dabs[Math.random()*dabs.length|0],inside=inFill(nx,ny),n=Math.max(1,Math.ceil(dist/5));let here=0,want=0,c2=0;
      shade.save();if(inside)shade.clip(area);for(let i=1;i<=n;i++){const x=D.x+(nx-D.x)*i/n,y=D.y+(ny-D.y)*i/n;shade.globalAlpha=clamp(rate*1.35/n);shade.drawImage(dab,x-RS,y-RS,RS*2,RS*2);
        for(const q of fill){const r=Math.hypot(q.x-x,q.y-y);if(r<RS){q.n+=rate/n*(1.25-.6*r/RS);if(r<7){here+=q.n;want+=q.t;c2++;}if(q.n>6.5){k.over+=(q.n-6.5)*.5;q.n=6.5;}}}}
      shade.restore();k.shTotal+=dt;if(!nearFill(nx,ny)){k.shOut+=dt;k.slips.push([nx,ny]);}
      k.ink=clamp(k.ink-dt*.045);redden(nx,ny,.004);
      if(c2){const r=here/want;say(k.over>40?'You are overworking the skin.':!inside?'Mind the edge.':r>1.6?'That is too dark now. Move on.':r>.75?'Good tone here. Move on.':want/c2>2.6?'Slow and steady: this part should be dark.':'Keep it light and quick here.');}
    }
    if(dist>.2){
      redden(nx,ny,.012);
      if(Math.random()<dist/38){const b=Math.random()<.2;mess.fillStyle=b?'rgba(120,12,12,.42)':'rgba(24,20,32,.3)';mess.beginPath();mess.ellipse(nx+rnd(-6,6),ny+rnd(-2,9),rnd(1.5,b?3:6),rnd(1.5,b?3:5),rnd(0,3),0,7);mess.fill();}
    }
    D.x=nx;D.y=ny;k.last={x:nx,y:ny};
  }

  function draw(){
    g.setTransform(DPR,0,0,DPR,0,0);g.fillStyle='#17161a';g.fillRect(0,0,W,H);
    g.save();g.translate(W/2,H/2);g.scale(k.z,k.z);g.translate(-k.vx,-k.vy);if(by)put(g,skin);g.translate(0,by);put(g,skin);
    put(g,red);g.globalAlpha=k.sten;put(g,sten);g.globalAlpha=1;
    tintOn(g,shade,W,H);g.globalCompositeOperation='multiply';put(g,shade);put(g,ink);g.globalCompositeOperation='source-over';
    put(g,mess);if(S.own.lamp){g.globalAlpha=.45;put(g,sten);g.globalAlpha=1;}
    g.restore();
    if(k.wipe>0){const u=1-k.wipe,x=W*(-.35+1.7*u),y=H*(.42+.12*Math.sin(u*9));g.save();g.translate(x,y);g.rotate(-.25);g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=18;g.fillStyle='#f3f1ec';g.beginPath();g.roundRect?g.roundRect(-70,-H*.45,140,H*.9,10):g.rect(-70,-H*.45,140,H*.9);g.fill();g.shadowColor='transparent';g.fillStyle='rgba(120,130,140,.12)';for(let i=-3;i<4;i++)g.fillRect(-70,i*H*.12,140,5);g.fillStyle='rgba(40,30,50,.25)';for(const[a,b,r]of[[40,-30,16],[52,20,11],[30,60,13]]){g.beginPath();g.arc(a,b,r*u,0,7);g.fill();}g.restore();}
    const D=k.down;
    if(D){ // runs from the tip down into the hand, never over the work
      const hx=S.hand,q=D.on?toScreen(D.x,D.y):{x:D.sx,y:D.sy};g.save();g.translate(q.x,q.y);
      g.strokeStyle=D.on?'rgba(255,255,255,.75)':'#ffcf6b';g.lineWidth=1.5;g.beginPath();g.arc(0,0,D.on?6:9,0,7);g.stroke();
      g.rotate(-Math.atan2(GRIP.x*hx,GRIP.y));g.scale(hx,1);coilMachine(g,D.on,!!S.own.pen);g.restore();
    }
  }

  const fg2=job.real?view.querySelector('.face').getContext('2d'):null, ring=view.querySelector('.who');
  let last=performance.now(),tick=0,shown='';
  (function loop(now){
    const dt=Math.min(.1,(now-last)/1000||.016);last=now;tick++;
    for(let left=dt;left>0;left-=.034)step(Math.min(.034,left));
    if(k.wipe>0){const was=1-k.wipe;k.wipe=Math.max(0,k.wipe-dt/.55);const x=W*(-.35+1.7*(1-k.wipe));mess.clearRect(0,0,Math.max(0,x),H);if(k.wipe===0){mess.clearRect(0,0,W,H);red.globalCompositeOperation='destination-out';red.fillStyle='rgba(0,0,0,.25)';red.fillRect(0,0,W,H);red.globalCompositeOperation='source-over';}}
    if(!k.down&&!pin){const e=1-Math.exp(-dt*7);k.z+=(k.tz-k.z)*e;k.vx+=(k.tx-k.vx)*e;k.vy+=(k.ty-k.vy)*e;}
    draw();const on=!!(k.down&&k.down.on);Sound.buzz(on);Sound.tune?.(60+k.volt*5+(k.mode==='shade'?-14:0));
    if(fg2&&tick%4===0)Closeup.face(fg2,160,k.pain<.35?.35+k.calm*.5:k.pain>.7?-.7:0,{hurt:clamp((k.pain-.35)*1.4),wince:k.wince||(k.flinch?.55:0),warn:k.flinch?1:0,talk:!!k.line&&k.lineT>11,look:on},now/1000);
    ring.style.setProperty('--p',k.pain);
    const ratio=k.down&&k.down.on?k.down.speed/ideal():0;
    $('mPain').style.width=k.pain*100+'%';$('mPain').style.background=k.pain>.7?'#d0503f':'#e2b866';
    $('mInk').style.width=k.ink*100+'%';$('mInk').style.background=k.ink<.2?'#d0503f':'#e2b866';
    $('mSpd').style.width=clamp(ratio/2.4)*100+'%';$('mSpd').style.background=k.mode==='shade'||ratio>.45&&ratio<1.9?'#6fae6f':'#d0503f';
    $('spTxt').textContent=!ratio?'':k.mode==='shade'?(ratio<.8?'dark':ratio<1.8?'medium':'light'):ratio<.45?'slow':ratio>1.9?'fast':'good';
    if(tick%8===0){const pct=k.mode==='line'?line.filter(q=>q.hit).length/line.length:fill.length?fill.filter(q=>q.n>=q.t*.62).length/fill.length:1,n=Math.floor(pct*100),t=k.mode==='line'?(pct>=.985?(fill.length?'Lines done, switch to shader':'Finish and wrap'):`Lines ${n}% · ${fill.length?'switch to shader':'finish and wrap'}`):(pct>=.93?'Finish and wrap':`Shading ${n}% · finish and wrap`);
      if(pct>=(k.mode==='line'?.985:.93)&&!k.full){k.full=true;$('next').classList.add('pulse');say(k.mode==='line'?(fill.length?'Every line is in. Wipe, then switch to the shader.':'Every line is in. Wipe, then wrap it up.'):'That looks finished. Wrap it up.',2.5);}if(t!==shown)$('next').textContent=shown=t;}
    raf=requestAnimationFrame(loop);
  })(last);

  const voltTxt=()=>$('volt').textContent=k.volt+' V';
  $('volt').onclick=()=>{k.volt=k.volt>=9?6:k.volt+1;voltTxt();say(k.volt>7?'More power: move faster.':k.volt<7?'Less power: move slower, hurts less.':'Normal power.',2);};voltTxt();
  $('dip').onclick=()=>{k.ink=1;say('Needle loaded.',1);};
  $('wipe').onclick=()=>{if(k.wipe)return;k.wipe=1;if(!S.own.lamp)k.sten=Math.max(.4,k.sten*.93);say(k.sten<.75&&!seen('fade')?'Wiping slowly lifts the stencil too. Only wipe when you need to see.':'Wiped clean.',seen('fade')?1:3);};
  $('rest').onclick=()=>{k.pain=clamp(k.pain-.6);k.breaks++;k.streak=0;say(`${c.name} takes a breather.`,1.5);};
  $('zoom').onclick=()=>{k.auto=k.tz<1.5;k.tz=k.auto?2:1;if(k.auto)follow();else{k.tx=W/2;k.ty=H/2;}$('zoom').classList.toggle('on',k.auto);say(k.auto?'Closer in, your hand is steadier. The view moves on each time you lift.':'Whole piece.',2.5);};
  if($('hold'))$('hold').onclick=()=>{k.hold=5;k.holdWait=11;say(`${c.name} breathes out and holds still.`,2);};
  const handTxt=()=>$('hand').textContent=S.hand>0?'Right hand':'Left hand';
  $('hand').onclick=()=>{S.hand*=-1;handTxt();save();};handTxt();
  $('talk').onclick=()=>{
    if(!k.line){say(k.chats?`${c.name} is happy to sit quietly.`:`Nothing on ${c.name}’s mind yet.`,1.5);return;}if(k.talking)return;k.talking=true;k.down=null;
    const L=k.line,box=document.createElement('div');box.className='replies';box.innerHTML=[1,2,3].sort(()=>Math.random()-.5).map(i=>`<button data-r="${i}">${L[i]}</button>`).join('');$('stage').appendChild(box);$('talk').classList.remove('pulse');
    on('r',i=>{const ok=i==='1';box.remove();k.talking=false;k.line=null;k.chats++;k.ask=rnd(14,20);$('bubble').hidden=true;k.pain=clamp(k.pain+(ok?-.22:.08));if(ok){k.calm=Math.min(1.5,k.calm+.7);k.next+=5;job.kind=(job.kind||0)+1;Sound.pop();}else job.rude=(job.rude||0)+1;say(ok?`${c.name} relaxes.`:`${c.name} tenses up.`,2);},box);
  };
  $('next').onclick=()=>{
    const cover=line.filter(q=>q.hit).length/line.length;
    if(k.mode==='line'&&cover<.9&&!k.asked){k.asked=true;k.down=null;say(`Only ${Math.round(cover*100)}% of the outline is inked. Purple lines still need ink. Press again to move on anyway.`,4);return;}
    if(k.mode==='line'&&fill.length){k.mode='shade';k.ink=1;k.down=null;k.full=false;k.last=null;$('next').classList.remove('pulse');if(k.auto)follow();say(`Shader in. ${job.fin.tip}`,5);showRef();return;}
    const mean=(a,f)=>a.length?a.reduce((s,q)=>s+f(q),0)/a.length:1;
    // tone: how close every spot is to how dark it should be
    const tone=mean(fill,q=>q.n<.25?0:1-clamp((Math.abs(q.n-q.t)-.45-.2*q.t)/(.75*q.t+.7))), steady=k.shakyN?1-clamp((k.shaky/k.shakyN-.1)/.4):0, clean=k.total?clamp(k.acc/k.total*1.03):0;
    results({lines:cover,clean:cover*clean,steady:cover*steady,pulls:pulls.length?pulls.filter(q=>q.single).length/pulls.length:0,pace:k.paceN?cover*k.pace/k.paceN:0,
      shading:clamp(tone*1.06)*(!fill.length?1:k.shTotal?clamp(1-Math.max(0,k.shOut/k.shTotal-.08)*1.2):0), skin:clamp(1-k.blow.length*.12-k.over/400),
      place:job.placeScore, hygiene:job.hyg, needle:job.needleScore, colour:job.colourScore, comfort:clamp(1-k.agony/22-k.jolts*.14+(job.kind||0)*.06-(job.rude||0)*.08)},
      {ink,shade,skin,blow:k.blow,slips:k.slips,miss:line.filter(q=>!q.hit),patch:fill.filter(q=>q.n<q.t*.45),dark:fill.filter(q=>q.n>q.t*1.7+.6)});
  };
  // what the client asked for, kept beside the work while shading
  function showRef(){const r=document.createElement('canvas');r.className='ref';r.width=r.height=200;const q=r.getContext('2d');q.save();const f=new Path2D();d.fill.forEach(o=>f.addPath(new Path2D(o)));q.clip(f);const lg=q.createLinearGradient(0,v0,0,v1);for(const u of[0,.25,.5,.75,1])lg.addColorStop(u,job.color+Math.round(clamp(1-Math.pow(.58,job.fin.t(u)))*255).toString(16).padStart(2,'0'));q.fillStyle=lg;q.fillRect(0,0,200,200);q.restore();q.strokeStyle='#1b1714';q.lineWidth=4;q.lineCap=q.lineJoin='round';d.line.forEach(o=>q.stroke(new Path2D(o)));$('stage').appendChild(r);}
  if(location.hash==='#test')job.k={k,line,fill,toScreen,pulls,ink,shade};
}

/* ---------- results ---------- */
const WEIGHT={lines:.18,clean:.13,steady:.09,pulls:.04,pace:.08,shading:.17,skin:.07,place:.06,hygiene:.05,needle:.04,colour:.05,comfort:.04};
const ADVICE={ // good, bad
  lines:['The outline is complete','Parts of the outline are missing. Trace until the button says 100%'],clean:['Lines sit right on the stencil','Lines wander off the stencil. Zoom in for tight spots'],steady:['A steady hand: smooth lines','The lines shake. Zoom in, and move at one even speed'],pulls:['Long, single pulls','Lines were restarted a lot. Try to pull each one in one go'],
  pace:['Steady hand speed','Uneven hand speed. Keep the speed bar green'],shading:['Shading has the right tone','Shading tone is off. Slow makes it dark, quick keeps it light'],skin:['The skin is in good shape','The skin took a beating. Don’t rest the needle in one spot'],
  place:['Placed right where they asked','It is not where they asked for it'],hygiene:['Spotless prep','Foam and hair were left on the skin'],needle:['The right needle for the style','A different needle would suit this style'],colour:['The colour they asked for','That is not the colour they asked for'],comfort:['Kept the client calm','It hurt more than it had to. Take breaks, talk, and lift before a flinch']};
function results(sc,art){
  Sound.buzz(false);
  const c=job.c, p=job.at;
  const q=Object.keys(WEIGHT).reduce((s,k)=>s+sc[k]*WEIGHT[k],0);
  const infected=Math.random()<Math.max(0,.95-sc.hygiene)*.7+Math.max(0,(55-S.clean)/250);
  // hands-on work is judged harder than a quick session: five stars has to be earned
  let stars=clamp((q>=.9?5:q>=.79?4:q>=.64?3:q>=.46?2:1)-(infected?2:0),1,5);
  if(Math.min(sc.lines,sc.clean,sc.steady,sc.place,sc.hygiene,sc.needle,sc.colour,sc.shading)<.6) stars=Math.min(stars,4); // one real flaw rules out a perfect review
  const hand=Math.min(sc.clean,sc.steady);if(hand<.85)stars=Math.min(stars,hand<.5?2:hand<.72?3:4);if(sc.shading<.4)stars=Math.min(stars,3); // shaky work never gets a glowing review
  if(sc.lines<.85)stars=Math.min(stars,sc.lines<.6?2:3); // an unfinished outline is never a great tattoo
  const text=infected?'It got infected. Do not go here.'
    :sc.lines<.85?'Parts of the outline are just missing.'
    :sc.skin<.6?'The ink has spread under my skin in places.'
    :sc.place<.6?'Nice work, but that is not where I asked for it.'
    :sc.colour<.6?`Good work, but I asked for ${COLOURS[c.col].n}.`
    :sc.needle<.6?'The lines are not the thickness I described.'
    :sc.shading<.5?`I asked for ${job.fin.n}. This is not that.`
    :Math.min(sc.clean,sc.steady)<.75?'Kind of wobbly up close.'
    :sc.comfort<.5?'Looks good, but that was a rough few hours.'
    :stars===5?(job.kind>1?'Unreal work, and so kind while I was nervous.':'Unreal. Crisp lines and exactly where I wanted it.'):'Pretty happy with it.';
  const rows=[['Outline coverage','lines'],['Line accuracy','clean'],['Steady hand','steady'],['Single pulls','pulls'],['Hand speed','pace'],['Shading tone','shading'],['Skin condition','skin'],['Placement','place'],['Skin prep','hygiene'],['Needle choice','needle'],['Ink colour','colour'],['Client comfort','comfort']];
  const rank=Object.keys(WEIGHT).filter(k=>k!=='shading'||c.d.fill.length).sort((a,b)=>WEIGHT[a]*(1-sc[a])-WEIGHT[b]*(1-sc[b])), good=rank.filter(k=>sc[k]>=.8).sort((a,b)=>WEIGHT[b]*sc[b]-WEIGHT[a]*sc[a]).slice(0,2), bad=rank.filter(k=>sc[k]<.8).slice(-2).reverse();
  screen(`<h2><span class="stars">${starStr(stars)}</span></h2><div>${c.name}: “${text}”</div>
  <div class="stage reveal"><canvas id="cv"></canvas><div id="cap"></div></div>
  <div class="row small">${job.real?`<button data-w="body">On ${c.name}</button>`:''}<button data-w="fresh">Fresh</button><button data-w="healed">Healed</button><button data-w="slips">Mistakes</button></div>
  <div class="card notes">${good.map(k=>`<div class="good">${ADVICE[k][0]}</div>`).join('')}${bad.map(k=>`<div class="bad">${ADVICE[k][1]}</div>`).join('')}</div>
  <details class="card"><summary>All scores</summary><table>${rows.map(r=>`<tr><td>${r[0]}</td><td>${Math.round(sc[r[1]]*100)}%</td></tr>`).join('')}</table></details>
  <button class="primary" id="ok">Take payment</button>`);
  const cv=$('cv'), r=cv.getBoundingClientRect(), full={W,H};
  cv.width=r.width*2;cv.height=r.height*2;const g=cv.getContext('2d'), s=Math.max(cv.width/full.W,cv.height/full.H)*1.02;
  // healed ink softens a little: a few faint offset copies, since not every phone can blur a canvas
  const lay=(t,healed,w,h)=>{for(const[dx,dy,al]of healed?[[0,0,.5],[1,0,.12],[-1,0,.12],[0,1,.12],[0,-1,.12]]:[[0,0,1]]){t.globalAlpha=al;t.drawImage(art.shade.canvas,dx,dy,w,h);t.drawImage(art.ink.canvas,dx,dy,w,h);}t.globalAlpha=1;};
  function show(how){
    const healed=how==='healed';g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
    g.setTransform(s,0,0,s,clamp(cv.width/2-p.x*s,cv.width-full.W*s,0),clamp(cv.height/2-p.y*s,cv.height-full.H*s,0));
    g.drawImage(art.skin.canvas,0,0,full.W,full.H);tintOn(g,art.shade,full.W,full.H);g.globalCompositeOperation='multiply';lay(g,healed,full.W,full.H);g.globalCompositeOperation='source-over';
    for(const b of art.blow){const gr=g.createRadialGradient(b.x,b.y,0,b.x,b.y,healed?18:8);gr.addColorStop(0,healed?'rgba(45,65,100,.45)':'rgba(170,20,20,.4)');gr.addColorStop(1,'rgba(45,65,100,0)');g.fillStyle=gr;g.fillRect(b.x-18,b.y-18,36,36);}
    if(how!=='slips'&&(!healed||infected)){const R=100*p.s;const gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,R*1.2);gr.addColorStop(0,`rgba(200,40,40,${infected&&healed?.5:.16})`);gr.addColorStop(1,'rgba(200,40,40,0)');g.fillStyle=gr;g.fillRect(p.x-R*1.2,p.y-R*1.2,R*2.4,R*2.4);}
    if(how==='slips'){for(const[L,col,z]of[[art.patch,'rgba(90,170,255,.55)',2],[art.dark,'rgba(190,80,255,.6)',2],[art.miss,'rgba(255,225,80,.95)',1.6]]){g.fillStyle=col;for(const o of L){g.beginPath();g.arc(o.x,o.y,z,0,7);g.fill();}}g.fillStyle='rgba(255,90,50,.9)';for(const[x,y]of art.slips){g.beginPath();g.arc(x,y,2,0,7);g.fill();}}
    const cap=how==='slips'?[art.slips.length&&'<i style="background:#ff5a32"></i>off the line',art.miss.length&&'<i style="background:#ffe150"></i>missed',art.patch.length>3&&'<i style="background:#5aaaff"></i>too light',art.dark.length>3&&'<i style="background:#be50ff"></i>too dark'].filter(Boolean).join(' ')||'Nothing to point out.':healed?'Four weeks later':'';$('cap').innerHTML=cap;
  }
  let out=null, spin=0, drag=null;
  if(job.real){ // the finished piece, wrapped around the client
    const t=document.createElement('canvas'),w=t.width=Math.min(1100,art.ink.canvas.width);t.height=Math.round(w*full.H/full.W);const h=t.getContext('2d');h.fillStyle='#fff';h.fillRect(0,0,t.width,t.height);h.scale(w/full.W,w/full.W);lay(h,false,full.W,full.H);
    out=Closeup.art(t);Closeup.cur.p.wearInk(out);Closeup.size(cv.width,cv.height);
  }
  let t0=0,mode='';const go=how=>{mode=how;cancelAnimationFrame(raf);view.querySelectorAll('[data-w]').forEach(b=>b.classList.toggle('on',b.dataset.w===how));if(how!=='body')return show(how);
    t0=performance.now();$('cap').textContent='Drag to turn';(function loop(now){raf=requestAnimationFrame(loop);const t=clamp((now-t0-900)/1700),a=now/1000,H_=Closeup.cur.p.head;g.setTransform(1,0,0,1,0,0);
      const sd=c.side<0?-1:1,back=c.part.name==='upper back';H_.rotation.set(back?0:.16+(stars>3?Math.sin(a*3.2)*.05*(t>=1):0),back?sd*.9:sd*.35*(1-t)+(stars<3?Math.sin(a*4)*.16*(t>=1):0),0);
      Closeup.mood(stars>3?1:stars<3?-1:.15,{hurt:0,talk:stars>3},a);g.drawImage(Closeup.wide(cv.width,cv.height,t,spin+(drag?0:Math.sin(Math.max(0,a-t0/1000-2.6)*.5)*.22)),0,0);})(t0);};
  cv.onpointerdown=e=>{if(mode!=='body')return;cv.setPointerCapture(e.pointerId);drag={x:e.clientX,s:spin};};cv.onpointermove=e=>{if(drag)spin=drag.s-(e.clientX-drag.x)*.011;};cv.onpointerup=cv.onpointercancel=()=>drag=null;
  show('fresh');
  const t=document.createElement('canvas');t.width=t.height=150;const side=Math.min(cv.width,cv.height);t.getContext('2d').drawImage(cv,(cv.width-side)/2,(cv.height-side)/2,side,side,0,0,150,150);
  const img=t.toDataURL('image/jpeg',.7);
  on('w',go);go(job.real?'body':'fresh');if(stars>3)setTimeout(()=>job&&Sound.good?.(3),job.real?2300:200);
  $('ok').onclick=()=>{const j=job;cancelAnimationFrame(raf);let keep=null;
    if(out){const o=document.createElement('canvas');o.width=560;o.height=Math.round(560*full.H/full.W);const h=o.getContext('2d');h.drawImage(out.canvas,0,0,o.width,o.height);keep={...out,canvas:o};}
    Closeup.close();job=null;j.onDone({q,stars,infected,text,img,cream:j.cream,art:keep});};
}
