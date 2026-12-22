'use strict';
/* The hands-on tattoo session. shop.js calls startSession(client, price, onDone);
   onDone gets {q, stars, infected, text, img, cream} and shop.js handles the money. */
let job=null, raf=0;
function startSession(c,price,onDone){ job={c,price,onDone}; tray(); }

function thumb(cv,d,color){
  const g=cv.getContext('2d'); cv.width=cv.height=200; g.strokeStyle='#1b1714'; g.lineWidth=4; g.lineCap=g.lineJoin='round';
  g.fillStyle=(color||d.ink)+'99'; d.fill.forEach(p=>g.fill(new Path2D(p))); d.line.forEach(p=>g.stroke(new Path2D(p)));
}
/* ---------- setup: read the client, choose your tools ---------- */
const NEEDLES=[
  {n:'Fine',tip:3,style:'fine',w:.7,tol:.85,pain:.85,d:'Thin and gentle. Shows every wobble.'},
  {n:'Medium',tip:7,style:'black',w:1.05,tol:1,pain:1,d:'Solid all-round line.'},
  {n:'Bold',tip:14,style:'trad',w:1.6,tol:1.15,pain:1.25,d:'Thick and forgiving. Hurts more.'}];
const CLUES={fine:['Keep it thin and delicate, please.','I want it subtle, barely-there lines.'],black:['Clean, solid lines. Not too heavy.','Something in between, crisp but not chunky.'],trad:['Old-school, with nice thick outlines.','Make the outline chunky so it lasts.']};
function tray(){
  const c=job.c; let needle=-1,col=-1,cream=false;
  const clue=CLUES[c.d.style][c.d.name.length%2];
  screen(`<h2>Set up for ${c.name}</h2><div class="card" style="flex-direction:row;align-items:center">${BODY.map(c.part.name)}<div><div>“${clue} And shaded in ${COLOURS[c.col].n}.”</div><div class="muted">${c.nerve.n} Tattooing the ${c.part.name} ${c.part.pain>1.2?'hurts a lot':'is not too painful'}.</div></div></div>
  <div>Which needle?</div><div class="row">${NEEDLES.map((n,i)=>`<button data-n="${i}"><svg viewBox="0 0 60 16" width="60" height="16" aria-hidden="true"><path d="M4 10 Q18 2 30 8 T56 7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${[1.3,3,6][i]}"/></svg><br>${n.n}<div class="muted">${n.d}</div></button>`).join('')}</div>
  <div>Which ink for the shading?</div><div class="row">${COLOURS.map((k,i)=>`<button class="swatch" data-k="${i}" aria-label="${k.n}"><i style="background:${k.c}"></i></button>`).join('')}</div>
  <button id="cream"></button>
  <button class="primary" id="ok" disabled>Prepare the skin</button>`);
  const upd=()=>{view.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('on',+b.dataset.n===needle));view.querySelectorAll('[data-k]').forEach(b=>b.classList.toggle('on',+b.dataset.k===col));
    $('cream').classList.toggle('on',cream);$('cream').innerHTML=`Numbing cream: ${cream?'yes, $12':'no'}<div class="muted">Pain builds much slower, but the ink takes slower too</div>`;$('ok').disabled=needle<0||col<0;};
  on('n',v=>{needle=+v;upd();});on('k',v=>{col=+v;upd();});$('cream').onclick=()=>{cream=!cream;upd();};upd();
  $('ok').onclick=()=>{job.needle=NEEDLES[needle];job.color=COLOURS[col].c;job.cream=cream;
    const diff=Math.abs(needle-NEEDLES.findIndex(n=>n.style===c.d.style));job.needleScore=[1,.55,.15][diff];job.colourScore=col===c.col?1:.2;scrub();};
}

/* ---------- shave and disinfect by rubbing ---------- */
function scrub(){
  screen(`<h2>Shave and clean the ${job.c.part.name}</h2><div class="muted">Rub until the foam and hair are gone. Missed patches can get infected.</div>
  <div class="stage"><canvas id="cv"></canvas>${BODY.map(job.c.part.name)}</div><div class="bar"><i id="mC"></i></div>
  <button class="primary" id="ok">Good enough, place the stencil</button>`);
  const cv=$('cv'), g=setStage(cv), skin=makeSkin(job.c.tone,job.c.part.name), shape=BODY.outline(job.c.part.name,W,H), probe=layer(), top=layer(), R=34, cells=[];
  probe.setTransform(1,0,0,1,0,0);
  for(let y=16;y<H;y+=24)for(let x=W*.1;x<W*.9;x+=24)if(probe.isPointInPath(shape,x,y))cells.push({x,y,ok:false});
  top.save();top.clip(shape);
  top.fillStyle='rgba(222,240,232,.5)';top.fillRect(0,0,W,H);
  for(let i=0;i<520;i++){top.fillStyle=`rgba(255,255,255,${rnd(.12,.5)})`;top.beginPath();top.arc(rnd(0,W),rnd(0,H),rnd(2,11),0,7);top.fill();}
  top.strokeStyle='rgba(45,28,18,.6)';top.lineWidth=1.1;for(let i=0;i<650;i++){const x=rnd(0,W),y=rnd(0,H);top.beginPath();top.moveTo(x,y);top.quadraticCurveTo(x+rnd(-4,4),y+rnd(3,8),x+rnd(-7,7),y+rnd(7,14));top.stroke();}
  top.restore();top.globalCompositeOperation='destination-out';top.strokeStyle='#000';top.lineWidth=R*2;
  const draw=()=>{put(g,skin);put(g,top);};
  let last=null,done=false,clean=false;const cov=()=>cells.filter(c=>c.ok).length/cells.length;
  const next=()=>{if(done)return;done=true;Sound.buzz(false);job.hyg=clamp(cov()*1.04);job.skin=skin;place();};
  const rub=e=>{const x=e.offsetX,y=e.offsetY;top.beginPath();top.moveTo(last.x,last.y);top.lineTo(x,y+.01);top.stroke();
    const n=Math.ceil(Math.hypot(x-last.x,y-last.y)/12)+1;for(let i=0;i<=n;i++){const px=last.x+(x-last.x)*i/n,py=last.y+(y-last.y)*i/n;for(const c of cells)if(!c.ok&&Math.hypot(c.x-px,c.y-py)<R)c.ok=true;}
    last={x,y};draw();$('mC').style.width=cov()*100+'%';$('mC').style.background=cov()>.9?'#6fae6f':'#e2b866';if(cov()>=.97&&!clean){clean=true;Sound.clean();$('ok').textContent='All clean, place the stencil';$('ok').classList.add('pulse');}};
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);last={x:e.offsetX,y:e.offsetY};Sound.buzz(true);rub(e);};
  cv.onpointermove=e=>{if(last)rub(e);};cv.onpointerup=cv.onpointercancel=()=>{last=null;Sound.buzz(false);};
  $('ok').onclick=next;draw();
}

/* ---------- canvas helpers ---------- */
let W=0,H=0,DPR=1;
function layer(){const c=document.createElement('canvas');c.width=W*DPR;c.height=H*DPR;const g=c.getContext('2d');g.scale(DPR,DPR);g.lineCap=g.lineJoin='round';return g;}
function makeSkin(tone,part){
  const g=layer(), blot=(x,y,r,col)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);};
  BODY.paint(g,part,W,H,()=>{
    g.fillStyle=tone;g.fillRect(0,0,W,H);
    for(let i=0;i<70;i++) blot(rnd(0,W),rnd(0,H),rnd(20,70),pick(['rgba(160,60,50,.06)','rgba(255,225,190,.08)','rgba(80,40,30,.04)']));
    for(let i=0;i<W*H/35;i++){g.fillStyle=pick(['rgba(70,35,20,.13)','rgba(255,235,215,.14)']);g.fillRect(rnd(0,W),rnd(0,H),1,1);}
    g.strokeStyle='rgba(60,35,20,.12)';g.lineWidth=.6;
    for(let i=0;i<120;i++){const x=rnd(0,W),y=rnd(0,H);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+rnd(-4,4),y+rnd(2,7),x+rnd(-7,7),y+rnd(6,12));g.stroke();}
  });
  return g;
}
function setStage(cv){const r=cv.getBoundingClientRect();W=Math.round(r.width);H=Math.round(r.height);DPR=Math.min(2,window.devicePixelRatio||1);cv.width=W*DPR;cv.height=H*DPR;const g=cv.getContext('2d');g.scale(DPR,DPR);return g;}
const put=(g,l)=>g.drawImage(l.canvas,0,0,W,H);
// design box -> screen
function matrix(p){return new DOMMatrix().translate(p.x,p.y).rotate(p.a).scale(p.s).translate(-100,-100);}
function placed(d,m){const xf=list=>list.map(s=>{const out=new Path2D();out.addPath(new Path2D(s),m);return out;});return {line:xf(d.line),fill:xf(d.fill)};}
const baseScale=()=>Math.min(W*.68,H*.62)/200;

// purple on light skin, pale lilac on dark skin, so the stencil always reads
const stencilInk=a=>TONES.indexOf(job.c.tone)>2?`rgba(196,170,255,${a})`:`rgba(75,50,160,${a})`;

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
  <div class="stage"><canvas id="cv"></canvas>${BODY.map(job.c.part.name)}</div>
  <input type="range" id="rot" aria-label="Tilt" min="-45" max="45" value="0">
  <button class="primary" id="ok">Looks good, start lining</button>`);
  const cv=$('cv'), g=setStage(cv), skin=job.skin;
  const p={x:W/2+rnd(-30,30),y:H/2+rnd(-40,40),a:0,s:baseScale()};
  const draw=()=>{put(g,skin);const s=placed(job.c.d,matrix(p));g.strokeStyle=stencilInk(.95);g.lineWidth=2.2;s.line.forEach(q=>g.stroke(q));};
  let drag=null;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={x:e.offsetX-p.x,y:e.offsetY-p.y};};
  cv.onpointermove=e=>{if(!drag)return;p.x=clamp(e.offsetX-drag.x,0,W);p.y=clamp(e.offsetY-drag.y,0,H);draw();};
  cv.onpointerup=cv.onpointercancel=()=>drag=null;
  $('rot').oninput=e=>{p.a=+e.target.value;draw();};
  $('ok').onclick=()=>{
    const want=job.c.place, dist=Math.hypot(p.x-W*(.5+want.x),p.y-H*(.5+want.y))/Math.min(W,H);
    job.placeScore=clamp(1-Math.max(0,dist-.04)*4 - Math.max(0,Math.abs(p.a-want.a)-4)/40);
    job.p=p; job.box=[W,H]; tattoo();
  };
  draw();
}

/* ---------- the session ---------- */
function samplePaths(paths,m){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','path'), out=[];
  for(const d of paths){svg.setAttribute('d',d);const len=svg.getTotalLength();
    for(let l=0;l<=len;l+=2){const q=m.transformPoint(svg.getPointAtLength(l));out.push({x:q.x,y:q.y,hit:0});}}
  return out;
}
function tattoo(){
  screen(`<div class="meters">
    <div>Pain<div class="bar"><i id="mPain"></i></div></div>
    <div>Ink<div class="bar"><i id="mInk"></i></div></div>
    <div>Hand speed <span id="spTxt"></span><div class="bar"><i id="mSpd"></i></div></div></div>
  <div class="stage"><canvas id="cv"></canvas>${BODY.map(job.c.part.name)}</div>
  <div id="msg">Trace the purple stencil. Hold the machine by its grip: the needle is above your finger.</div>
  <div class="row tools"><button id="dip">Dip ink</button><button id="wipe">Wipe</button><button id="rest">Break</button><button id="volt" aria-label="Machine power"></button><button id="hand" aria-label="Which hand holds the machine"></button></div>
  <button class="primary" id="next">Lines done, switch to shader</button>`);
  const cv=$('cv'), g=setStage(cv), d=job.c.d, N=job.needle;
  job.p={x:job.p.x*W/job.box[0],y:job.p.y*H/job.box[1],a:job.p.a,s:baseScale()}; // this stage is a different height
  const m=matrix(job.p);
  const sh=placed(d,m);
  const ink=layer(), shade=layer(), red=layer(), mess=layer();
  const line=samplePaths(d.line,m);
  // shading targets on a grid
  const probe=layer(), fill=[];
  probe.setTransform(1,0,0,1,0,0);
  for(let y=0;y<H;y+=7)for(let x=0;x<W;x+=7) if(sh.fill.some(q=>probe.isPointInPath(q,x,y))) fill.push({x,y,n:0});
  const inFill=(x,y)=>sh.fill.some(f=>probe.isPointInPath(f,x,y));
  const nearFill=(x,y)=>[[0,0],[7,0],[-7,0],[0,7],[0,-7]].some(o=>inFill(x+o[0],y+o[1])); // small spill is forgiven
  const k={mode:'line',pain:0,ink:1,volt:7,down:null,t:0,strokeLen:0,stray:0,total:0,pace:0,paceN:0,blow:[],over:0,shTotal:0,shOut:0,jit:0};
  const say=t=>{if($('msg').textContent!==t)$('msg').textContent=t;};
  const ideal=()=>k.volt*11*job.p.s/1.8*(job.cream?.8:1);           // px per second
  const tol=Math.max(7,4.5*job.p.s)*N.tol;

  const redden=(x,y,a)=>{const gr=red.createRadialGradient(x,y,0,x,y,16);gr.addColorStop(0,`rgba(190,30,30,${a})`);gr.addColorStop(1,'rgba(190,30,30,0)');red.fillStyle=gr;red.fillRect(x-16,y-16,32,32);};
  const blowout=(x,y)=>{k.blow.push({x,y});const gr=ink.createRadialGradient(x,y,0,x,y,9);gr.addColorStop(0,'rgba(25,30,55,.55)');gr.addColorStop(1,'rgba(25,30,55,0)');ink.fillStyle=gr;ink.fillRect(x-9,y-9,18,18);redden(x,y,.25);say('Blowout! You sat in one spot too long.');};
  // Fingers hold the grip, so the tip sits well clear of them. Mouse and stylus point directly.
  const GRIP={x:34,y:100};let direct=false;
  const pos=e=>{const b=cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;return direct?{x,y}:{x:x-GRIP.x*S.hand,y:y-GRIP.y};};
  // the needle only drops once the tip meets the work, so touching down never leaves a stray mark
  const onWork=p=>k.mode==='line'?line.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<tol*.8):inFill(p.x,p.y);

  // listen on the whole screen: low lines are reached with the finger below the picture
  document.body.classList.add('inking');
  view.onpointerdown=e=>{if(!e.isPrimary||e.target.closest('button'))return;view.setPointerCapture(e.pointerId);direct=e.pointerType!=='touch';const p=pos(e);k.down={...p,fx:p.x,fy:p.y,px:p.x,py:p.y,t:performance.now(),still:0,speed:ideal(),on:false};};
  view.onpointermove=e=>{if(k.down&&e.isPrimary){const p=pos(e);k.down.fx=p.x;k.down.fy=p.y;}};
  view.onpointerup=view.onpointercancel=()=>k.down=null;

  function step(dt){
    const D=k.down, hurt=job.c.part.pain*job.c.nerve.m*(S.own.chair?.7:1)*N.pain*(job.cream?.5:1);
    if(!D||!D.on)k.pain=clamp(k.pain-dt*.07);
    if(!D)return;
    if(!D.on){D.x=D.px=D.fx;D.y=D.py=D.fy;if(!onWork(D)){say(k.mode==='line'?'Slide the needle tip onto a purple line to start.':'Slide the tip into an area to shade.');return;}D.on=true;}
    if(k.pain>=1){say(`${job.c.name}: “Stop, stop. I need a break.”`);k.down=null;return;}
    if(k.ink<=0){say('The needle is dry. Dip ink.');return;}
    // hand shake: base tremor plus flinching when pain is high
    const shake=(S.own.pen?.15:.5)+(k.pain>.7?(k.pain-.7)*14:0);
    if(k.pain>.7&&Math.random()<dt*1.5){k.jit=12;say(`${job.c.name} flinches. Ease off or take a break.`);}
    k.jit*=Math.pow(.02,dt);
    const nx=D.fx+rnd(-shake,shake)+k.jit*Math.sin(performance.now()/30), ny=D.fy+rnd(-shake,shake);
    const dist=Math.hypot(nx-D.x,ny-D.y), v=Math.hypot(D.fx-D.px,D.fy-D.py)/Math.max(dt,.001);
    D.px=D.fx;D.py=D.fy;
    D.speed+= (v-D.speed)*Math.min(1,dt*4);
    k.pain=clamp(k.pain+dt*.045*hurt*(k.mode==='line'?1:.8)*(1+(k.volt-7)*.12));
    if(D.speed<ideal()*.22){D.still+=dt;if(D.still>(k.mode==='line'?.55:1.2)){blowout(nx,ny);D.still=0;}}else D.still=0;
    const ratio=D.speed/ideal();
    if(k.mode==='line'){
      const good=ratio>.45&&ratio<1.9, faint=ratio>=2.1;
      // too slow spreads the line, too fast starves it; ease between widths so strokes stay smooth
      const want=Math.max(2.4,1.6*job.p.s)*N.w*(ratio<.45?1.6:clamp(1.9/ratio,.3,1));
      D.w=D.w?D.w+(want-D.w)*Math.min(1,dt*10):want;
      ink.strokeStyle='rgb(26,23,30)';ink.lineWidth=D.w;
      ink.beginPath();ink.moveTo(D.x,D.y);ink.lineTo(nx,ny);ink.stroke();
      const n=Math.max(1,Math.ceil(dist/2));
      for(let i=1;i<=n;i++){const x=D.x+(nx-D.x)*i/n,y=D.y+(ny-D.y)*i/n;let near=false;
        for(const q of line){const dd=Math.hypot(q.x-x,q.y-y);if(dd<tol){near=true;if(!faint&&dd<tol*.8)q.hit=1;}}
        k.total+=dist/n;if(!near)k.stray+=dist/n;}
      if(dist>.3){k.pace+=(good?1:faint?.3:.55)*dist;k.paceN+=dist;}
      k.ink=clamp(k.ink-dist/(W*3.2));
      say(k.pain>.7?$('msg').textContent:faint?'Too fast: the ink is not taking.':ratio<.45?'Too slow: the line is spreading.':'Clean line.');
    }else{
      const R=9;
      shade.globalAlpha=.13;shade.fillStyle=job.color;
      const n=Math.max(1,Math.ceil(dist/4));
      for(let i=1;i<=n;i++){const x=D.x+(nx-D.x)*i/n,y=D.y+(ny-D.y)*i/n;
        for(let j=0;j<6;j++){const a=rnd(0,7),r=Math.sqrt(Math.random())*R;shade.beginPath();shade.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,1.7,0,7);shade.fill();}
        for(const q of fill) if(Math.hypot(q.x-x,q.y-y)<R){q.n+=dist/n/R;if(q.n>7){k.over+=dist/n/R;q.n=7;}}
        k.shTotal+=dist/n; if(!nearFill(x,y)) k.shOut+=dist/n;}
      shade.globalAlpha=1;
      k.ink=clamp(k.ink-dist/(W*6));
      if(k.pain<=.7) say(k.over>40?'You are overworking the skin.':'Build the shade in soft passes.');
    }
    if(dist>.3){
      redden(nx,ny,.012);
      if(Math.random()<dist/45){mess.fillStyle=Math.random()<.25?'rgba(120,10,10,.5)':'rgba(30,25,40,.28)';mess.beginPath();mess.ellipse(nx+rnd(-8,8),ny+rnd(-8,8),rnd(2,8),rnd(1.5,6),rnd(0,3),0,7);mess.fill();}
    }
    D.x=nx;D.y=ny;
  }

  function draw(){
    put(g,job.skin);put(g,red);
    const stencil=()=>{g.strokeStyle=stencilInk(.8);g.lineWidth=1.8;sh.line.forEach(q=>g.stroke(q));};
    stencil();
    g.globalCompositeOperation='multiply';put(g,shade);put(g,ink);g.globalCompositeOperation='source-over';
    put(g,mess);
    if(S.own.lamp){g.globalAlpha=.45;stencil();g.globalAlpha=1;}
    const D=k.down;
    if(D){ // runs from the tip down into the hand, never over the work
      const hx=S.hand;g.save();g.translate(D.x,D.y);
      g.strokeStyle=D.on?'rgba(255,255,255,.75)':'#ffcf6b';g.lineWidth=1.5;g.beginPath();g.arc(0,0,D.on?6:9,0,7);g.stroke();
      g.rotate(-Math.atan2(GRIP.x*hx,GRIP.y));g.scale(hx,1);coilMachine(g,D.on,!!S.own.pen);g.restore();
    }
  }

  let last=performance.now();
  (function loop(now){
    const dt=Math.min(.1,(now-last)/1000||.016);last=now;
    step(dt);draw();Sound.buzz(!!(k.down&&k.down.on));
    const ratio=k.down?k.down.speed/ideal():0;
    $('mPain').style.width=k.pain*100+'%';$('mPain').style.background=k.pain>.7?'#d0503f':'#e2b866';
    $('mInk').style.width=k.ink*100+'%';
    $('mSpd').style.width=clamp(ratio/2.4)*100+'%';$('mSpd').style.background=ratio>.45&&ratio<1.9?'#6fae6f':'#d0503f';
    $('spTxt').textContent=!k.down?'':ratio<.45?'slow':ratio>1.9?'fast':'good';
    raf=requestAnimationFrame(loop);
  })(last);

  const voltTxt=()=>$('volt').textContent=k.volt+' V';
  $('volt').onclick=()=>{k.volt=k.volt>=9?6:k.volt+1;voltTxt();say(k.volt>7?'More power: move faster.':k.volt<7?'Less power: move slower, hurts less.':'Normal power.');};voltTxt();
  $('dip').onclick=()=>{k.ink=1;say('Needle loaded.');};
  $('wipe').onclick=()=>{mess.clearRect(0,0,W,H);red.globalCompositeOperation='destination-out';red.fillStyle='rgba(0,0,0,.25)';red.fillRect(0,0,W,H);red.globalCompositeOperation='source-over';say('Wiped clean.');};
  $('rest').onclick=()=>{k.pain=clamp(k.pain-.6);k.breaks=(k.breaks||0)+1;say(`${job.c.name} takes a breather.`);};
  const handTxt=()=>$('hand').textContent=S.hand>0?'Right hand':'Left hand';
  $('hand').onclick=()=>{S.hand*=-1;handTxt();save();};handTxt();
  $('next').onclick=()=>{
    const cover=line.filter(q=>q.hit).length/line.length;
    if(k.mode==='line'&&cover<.9&&!k.asked){k.asked=true;k.down=null;$('next').textContent='Switch to shader anyway';say(`Only ${Math.round(cover*100)}% of the outline is inked. Purple lines still need ink.`);return;}
    if(k.mode==='line'){k.mode='shade';k.ink=1;k.down=null;$('next').textContent='Finish and wrap';say('Magnum needle in. Shade the areas you see on the design.');showRef();return;}
    const clean=k.total?clamp(1-k.stray/k.total*1.8):0;
    const shadeCov=fill.length?fill.reduce((a,q)=>a+clamp(q.n/3),0)/fill.length:1;
    const shadeClean=k.shTotal?clamp(1-Math.max(0,k.shOut/k.shTotal-.1)*1.2):0;
    results({lines:cover,clean:cover*clean,pace:k.paceN?cover*k.pace/k.paceN:0,
      shading:shadeCov*shadeClean, skin:clamp(1-k.blow.length*.12-k.over/400),
      place:job.placeScore, hygiene:job.hyg, needle:job.needleScore, colour:job.colourScore},{ink,shade,blow:k.blow,breaks:k.breaks||0});
  };
  // reference card over the stage while shading
  function showRef(){const r=document.createElement('canvas');thumb(r,d,job.color);r.style.cssText='position:absolute;inset:8px 8px auto auto;width:84px;height:84px;background:#e8ddcc;border-radius:8px;pointer-events:none';cv.parentNode.appendChild(r);}
}

/* ---------- results ---------- */
function results(sc,art){
  Sound.buzz(false);
  const c=job.c;
  const q=sc.lines*.2+sc.clean*.19+sc.pace*.1+sc.shading*.16+sc.skin*.1+sc.place*.07+sc.hygiene*.07+sc.needle*.06+sc.colour*.05;
  const infected=Math.random()<Math.max(0,.95-sc.hygiene)*.7+Math.max(0,(55-S.clean)/250);
  let stars=starsFor(q,infected);
  if(Math.min(sc.lines,sc.clean,sc.place,sc.hygiene,sc.needle,sc.colour)<.6) stars=Math.min(stars,4); // one real flaw rules out a perfect review
  if(sc.lines<.85)stars=Math.min(stars,sc.lines<.6?2:3); // an unfinished outline is never a great tattoo
  const text=infected?'It got infected. Do not go here.'
    :sc.lines<.85?'Parts of the outline are just missing.'
    :sc.skin<.6?'The ink has spread under my skin in places.'
    :sc.place<.6?'Nice work, but that is not where I asked for it.'
    :sc.colour<.6?`Good work, but I asked for ${COLOURS[c.col].n}.`
    :sc.needle<.6?'The lines are not the thickness I described.'
    :sc.shading<.5?'The shading looks patchy.'
    :sc.clean<.6?'Kind of wobbly up close.'
    :stars===5?'Unreal. Crisp lines and exactly where I wanted it.':'Pretty happy with it.';
  const rows=[['Outline coverage','lines'],['Line accuracy','clean'],['Hand speed','pace'],['Shading','shading'],['Skin condition','skin'],['Placement','place'],['Skin prep','hygiene'],['Needle choice','needle'],['Ink colour','colour']];
  screen(`<h2><span class="stars">${starStr(stars)}</span></h2><div>${c.name}: “${text}”</div>
  <div class="stage" style="flex:none;height:280px"><canvas id="cv"></canvas></div>
  <div class="row"><button id="freshB" class="on">Fresh</button><button id="healB">4 weeks healed</button></div>
  <div class="card"><table>${rows.map(r=>`<tr><td>${r[0]}</td><td>${Math.round(sc[r[1]]*100)}%</td></tr>`).join('')}</table></div>
  <button class="primary" id="ok">Take payment</button>`);
  const cv=$('cv'), r=cv.getBoundingClientRect(), full={W,H};
  cv.width=r.width*2;cv.height=r.height*2;const g=cv.getContext('2d');
  const s=Math.max(cv.width/full.W,cv.height/full.H)*1.02;
  function show(healed){
    g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
    g.setTransform(s,0,0,s,clamp(cv.width/2-job.p.x*s,cv.width-full.W*s,0),clamp(cv.height/2-job.p.y*s,cv.height-full.H*s,0));
    g.fillStyle=c.tone;g.fillRect(-full.W,-full.H,full.W*3,full.H*3);
    g.drawImage(job.skin.canvas,0,0,full.W,full.H);
    g.globalCompositeOperation='multiply';
    // healed ink softens a little: a few faint offset copies, since not every phone can blur a canvas
    for(const[dx,dy,al]of healed?[[0,0,.5],[1,0,.12],[-1,0,.12],[0,1,.12],[0,-1,.12]]:[[0,0,1]]){g.globalAlpha=al;g.drawImage(art.shade.canvas,dx,dy,full.W,full.H);g.drawImage(art.ink.canvas,dx,dy,full.W,full.H);}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    for(const b of art.blow){const gr=g.createRadialGradient(b.x,b.y,0,b.x,b.y,healed?18:8);gr.addColorStop(0,healed?'rgba(45,65,100,.45)':'rgba(170,20,20,.4)');gr.addColorStop(1,'rgba(45,65,100,0)');g.fillStyle=gr;g.fillRect(b.x-18,b.y-18,36,36);}
    if(!healed||infected){const R=100*job.p.s;const gr=g.createRadialGradient(job.p.x,job.p.y,0,job.p.x,job.p.y,R*1.2);gr.addColorStop(0,`rgba(200,40,40,${infected&&healed?.5:.22})`);gr.addColorStop(1,'rgba(200,40,40,0)');g.fillStyle=gr;g.fillRect(job.p.x-R*1.2,job.p.y-R*1.2,R*2.4,R*2.4);}
    $('freshB').classList.toggle('on',!healed);$('healB').classList.toggle('on',healed);
  }
  $('freshB').onclick=()=>show(false);$('healB').onclick=()=>show(true);
  show(false);
  const t=document.createElement('canvas');t.width=t.height=150;
  const side=Math.min(cv.width,cv.height);t.getContext('2d').drawImage(cv,(cv.width-side)/2,(cv.height-side)/2,side,side,0,0,150,150);
  const img=t.toDataURL('image/jpeg',.7);
  $('ok').onclick=()=>{const j=job;job=null;j.onDone({q,stars,infected,text,img,cream:j.cream});};
}
