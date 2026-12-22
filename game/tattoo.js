'use strict';
/* The hands-on tattoo session. shop.js calls startSession(client, price, onDone);
   onDone gets {q, stars, infected, text, img, steps} and shop.js handles the money. */
let job=null, raf=0;
function startSession(c,price,onDone){ job={c,price,onDone}; station(); }

function thumb(cv,d){
  const g=cv.getContext('2d'); cv.width=cv.height=200; g.strokeStyle='#1b1714'; g.lineWidth=4; g.lineCap=g.lineJoin='round';
  g.fillStyle=d.ink+'99'; d.fill.forEach(p=>g.fill(new Path2D(p))); d.line.forEach(p=>g.stroke(new Path2D(p)));
}
/* ---------- station setup ---------- */
const STEPS=[['gloves','Wash hands and put on fresh gloves'],['barrier','Wrap the machine, cord and table in barrier film'],['needle','Open a new sterile needle in front of the client'],['skin','Shave and disinfect the skin'],['caps','Pour fresh ink into single-use caps']];
function station(){
  screen(`<h2>Set up your station</h2><div class="muted">${job.c.name}, ${job.c.d.name.toLowerCase()} on the ${job.c.part.name}. What you skip here shows up later.</div>
  ${STEPS.map(s=>`<label class="check"><input type="checkbox" id="c_${s[0]}"><span>${s[1]}</span></label>`).join('')}
  <button class="primary" id="ok">Apply stencil</button>`);
  $('ok').onclick=()=>{ job.steps=STEPS.map(s=>s[0]).filter(s=>$('c_'+s).checked); job.hyg=job.steps.length/STEPS.length; place(); };
}

/* ---------- canvas helpers ---------- */
let W=0,H=0,DPR=1;
function layer(){const c=document.createElement('canvas');c.width=W*DPR;c.height=H*DPR;const g=c.getContext('2d');g.scale(DPR,DPR);g.lineCap=g.lineJoin='round';return g;}
function makeSkin(tone){
  const g=layer(); g.fillStyle=tone; g.fillRect(0,0,W,H);
  const blot=(x,y,r,col)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'transparent');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);};
  for(let i=0;i<70;i++) blot(rnd(0,W),rnd(0,H),rnd(20,70),pick(['rgba(160,60,50,.07)','rgba(255,225,190,.09)','rgba(80,40,30,.06)']));
  for(let i=0;i<W*H/35;i++){g.fillStyle=pick(['rgba(70,35,20,.13)','rgba(255,235,215,.14)']);g.fillRect(rnd(0,W),rnd(0,H),1,1);}
  g.strokeStyle='rgba(60,35,20,.12)';g.lineWidth=.6;
  for(let i=0;i<120;i++){const x=rnd(0,W),y=rnd(0,H);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+rnd(-4,4),y+rnd(2,7),x+rnd(-7,7),y+rnd(6,12));g.stroke();}
  // rounded limb shading
  const gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'rgba(20,8,4,.6)');gr.addColorStop(.22,'rgba(20,8,4,0)');gr.addColorStop(.75,'rgba(20,8,4,0)');gr.addColorStop(1,'rgba(20,8,4,.6)');
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  return g;
}
function setStage(cv){const r=cv.getBoundingClientRect();W=Math.round(r.width);H=Math.round(r.height);DPR=Math.min(2,window.devicePixelRatio||1);cv.width=W*DPR;cv.height=H*DPR;const g=cv.getContext('2d');g.scale(DPR,DPR);return g;}
const put=(g,l)=>g.drawImage(l.canvas,0,0,W,H);
// design box -> screen
function matrix(p){return new DOMMatrix().translate(p.x,p.y).rotate(p.a).scale(p.s).translate(-100,-100);}
function placed(d,m){const xf=list=>list.map(s=>{const out=new Path2D();out.addPath(new Path2D(s),m);return out;});return {line:xf(d.line),fill:xf(d.fill)};}
const baseScale=()=>Math.min(W,H)*.78/200;

/* ---------- stencil placement ---------- */
function place(){
  screen(`<h2>Place the stencil</h2><div class="muted">${job.c.name} asked for it <b>${job.c.place.n}</b>. Drag to move; the slider tilts it.</div>
  <div class="stage"><canvas id="cv"></canvas></div>
  <input type="range" id="rot" aria-label="Tilt" min="-45" max="45" value="0">
  <button class="primary" id="ok">Looks good, start lining</button>`);
  const cv=$('cv'), g=setStage(cv), skin=makeSkin(job.c.tone);
  const p={x:W/2+rnd(-30,30),y:H/2+rnd(-40,40),a:0,s:baseScale()};
  const draw=()=>{put(g,skin);const s=placed(job.c.d,matrix(p));g.strokeStyle='rgba(70,45,150,.75)';g.lineWidth=2.2;s.line.forEach(q=>g.stroke(q));};
  let drag=null;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={x:e.offsetX-p.x,y:e.offsetY-p.y};};
  cv.onpointermove=e=>{if(!drag)return;p.x=clamp(e.offsetX-drag.x,0,W);p.y=clamp(e.offsetY-drag.y,0,H);draw();};
  cv.onpointerup=cv.onpointercancel=()=>drag=null;
  $('rot').oninput=e=>{p.a=+e.target.value;draw();};
  $('ok').onclick=()=>{
    const want=job.c.place, dist=Math.hypot(p.x-W*(.5+want.x),p.y-H*(.5+want.y))/Math.min(W,H);
    job.placeScore=clamp(1-Math.max(0,dist-.04)*4 - Math.max(0,Math.abs(p.a-want.a)-4)/40);
    job.p=p; job.skin=skin; tattoo();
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
  <div class="stage"><canvas id="cv"></canvas></div>
  <div id="msg">Trace the purple stencil. ${S.offset?'The needle sits above your fingertip.':'Move at a steady pace.'}</div>
  <label class="muted">Machine voltage <b id="vTxt">7.0 V</b> (higher means move faster)<input type="range" id="volt" min="5" max="10" step=".5" value="7"></label>
  <div class="row"><button id="dip">Dip ink</button><button id="wipe">Wipe</button><button id="rest">Break</button><button id="off"></button></div>
  <button class="primary" id="next">Lines done, switch to shader</button>`);
  const cv=$('cv'), g=setStage(cv), m=matrix(job.p), d=job.c.d;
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
  const ideal=()=>k.volt*11*job.p.s/1.8;           // px per second
  const tol=Math.max(7,4.5*job.p.s);

  const redden=(x,y,a)=>{const gr=red.createRadialGradient(x,y,0,x,y,16);gr.addColorStop(0,`rgba(190,30,30,${a})`);gr.addColorStop(1,'rgba(190,30,30,0)');red.fillStyle=gr;red.fillRect(x-16,y-16,32,32);};
  const blowout=(x,y)=>{k.blow.push({x,y});const gr=ink.createRadialGradient(x,y,0,x,y,9);gr.addColorStop(0,'rgba(25,30,55,.55)');gr.addColorStop(1,'rgba(25,30,55,0)');ink.fillStyle=gr;ink.fillRect(x-9,y-9,18,18);redden(x,y,.25);say('Blowout! You sat in one spot too long.');};
  const pos=e=>({x:e.offsetX,y:e.offsetY-(S.offset?64:0)});

  cv.onpointerdown=e=>{if(!e.isPrimary)return;cv.setPointerCapture(e.pointerId);const p=pos(e);k.down={...p,fx:p.x,fy:p.y,px:p.x,py:p.y,t:performance.now(),still:0,speed:ideal()};};
  cv.onpointermove=e=>{if(k.down&&e.isPrimary){const p=pos(e);k.down.fx=p.x;k.down.fy=p.y;}};
  cv.onpointerup=cv.onpointercancel=()=>k.down=null;

  function step(dt){
    const D=k.down, hurt=job.c.part.pain*job.c.nerve.m*(S.own.chair?.7:1);
    if(!D){k.pain=clamp(k.pain-dt*.07);return;}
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
      const want=Math.max(2.6,1.7*job.p.s)*(ratio<.45?1.6:clamp(1.9/ratio,.3,1));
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
      shade.globalAlpha=.13;shade.fillStyle=d.ink;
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
    const stencil=()=>{g.strokeStyle='rgba(75,50,160,.6)';g.lineWidth=1.8;sh.line.forEach(q=>g.stroke(q));};
    stencil();
    g.globalCompositeOperation='multiply';put(g,shade);put(g,ink);g.globalCompositeOperation='source-over';
    put(g,mess);
    if(S.own.lamp){g.globalAlpha=.45;stencil();g.globalAlpha=1;}
    const D=k.down;
    if(D){ // machine
      g.save();g.translate(D.x,D.y);g.rotate(.6);
      g.strokeStyle='#d8d8d8';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(0,-16);g.stroke();
      g.fillStyle='rgba(30,30,34,.92)';g.fillRect(-6,-62,12,46);g.fillStyle='rgba(95,95,105,.95)';g.fillRect(-10,-98,20,38);
      g.restore();
      if(S.offset){g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=1;g.beginPath();g.arc(D.fx,D.fy+64,20,0,7);g.stroke();}
    }
  }

  let last=performance.now();
  (function loop(now){
    const dt=Math.min(.1,(now-last)/1000||.016);last=now;
    step(dt);draw();Sound.buzz(!!k.down);
    const ratio=k.down?k.down.speed/ideal():0;
    $('mPain').style.width=k.pain*100+'%';$('mPain').style.background=k.pain>.7?'#d0503f':'#e2b866';
    $('mInk').style.width=k.ink*100+'%';
    $('mSpd').style.width=clamp(ratio/2.4)*100+'%';$('mSpd').style.background=ratio>.45&&ratio<1.9?'#6fae6f':'#d0503f';
    $('spTxt').textContent=!k.down?'':ratio<.45?'slow':ratio>1.9?'fast':'good';
    raf=requestAnimationFrame(loop);
  })(last);

  $('volt').oninput=e=>{k.volt=+e.target.value;$('vTxt').textContent=k.volt.toFixed(1)+' V';};
  $('dip').onclick=()=>{k.ink=1;say('Needle loaded.');};
  $('wipe').onclick=()=>{mess.clearRect(0,0,W,H);red.globalCompositeOperation='destination-out';red.fillStyle='rgba(0,0,0,.25)';red.fillRect(0,0,W,H);red.globalCompositeOperation='source-over';say('Wiped clean.');};
  $('rest').onclick=()=>{k.pain=clamp(k.pain-.6);k.breaks=(k.breaks||0)+1;say(`${job.c.name} takes a breather.`);};
  const offTxt=()=>$('off').textContent=S.offset?'Offset on':'Offset off';
  $('off').onclick=()=>{S.offset=!S.offset;offTxt();save();};offTxt();
  $('next').onclick=()=>{
    if(k.mode==='line'){k.mode='shade';k.ink=1;k.down=null;$('next').textContent='Finish and wrap';say('Magnum needle in. Shade the areas you see on the design.');showRef();return;}
    const cover=line.filter(q=>q.hit).length/line.length;
    const clean=k.total?clamp(1-k.stray/k.total*1.8):0;
    const shadeCov=fill.length?fill.reduce((a,q)=>a+clamp(q.n/3),0)/fill.length:1;
    const shadeClean=k.shTotal?clamp(1-Math.max(0,k.shOut/k.shTotal-.1)*1.2):0;
    results({lines:cover,clean:cover*clean,pace:k.paceN?cover*k.pace/k.paceN:0,
      shading:shadeCov*shadeClean, skin:clamp(1-k.blow.length*.12-k.over/400),
      place:job.placeScore, hygiene:job.hyg},{ink,shade,blow:k.blow,breaks:k.breaks||0});
  };
  // reference card over the stage while shading
  function showRef(){const r=document.createElement('canvas');thumb(r,d);r.style.cssText='position:absolute;inset:8px 8px auto auto;width:84px;height:84px;background:#e8ddcc;border-radius:8px;pointer-events:none';cv.parentNode.appendChild(r);}
}

/* ---------- results ---------- */
function results(sc,art){
  Sound.buzz(false);
  const c=job.c;
  const q=sc.lines*.22+sc.clean*.2+sc.pace*.12+sc.shading*.18+sc.skin*.12+sc.place*.08+sc.hygiene*.08;
  const infected=Math.random()<(1-sc.hygiene)*.7;
  let stars=starsFor(q,infected);
  if(Math.min(sc.lines,sc.clean,sc.place,sc.hygiene)<.6) stars=Math.min(stars,4); // one real flaw rules out a perfect review
  const text=infected?'It got infected. Do not go here.'
    :sc.lines<.6?'Parts of the outline are just missing.'
    :sc.skin<.6?'The ink has spread under my skin in places.'
    :sc.place<.6?'Nice work, but that is not where I asked for it.'
    :sc.shading<.5?'The shading looks patchy.'
    :sc.clean<.6?'Kind of wobbly up close.'
    :stars===5?'Unreal. Crisp lines and exactly where I wanted it.':'Pretty happy with it.';
  const rows=[['Outline coverage','lines'],['Line accuracy','clean'],['Hand speed','pace'],['Shading','shading'],['Skin condition','skin'],['Placement','place'],['Hygiene','hygiene']];
  screen(`<h2><span class="stars">${starStr(stars)}</span></h2><div>${c.name}: “${text}”</div>
  <div class="stage" style="flex:none;height:280px"><canvas id="cv"></canvas></div>
  <div class="row"><button id="freshB" class="on">Fresh</button><button id="healB">4 weeks healed</button></div>
  <div class="card"><table>${rows.map(r=>`<tr><td>${r[0]}</td><td>${Math.round(sc[r[1]]*100)}%</td></tr>`).join('')}</table></div>
  <button class="primary" id="ok">Take payment</button>`);
  const cv=$('cv'), r=cv.getBoundingClientRect(), full={W,H};
  cv.width=r.width*2;cv.height=r.height*2;const g=cv.getContext('2d');
  const s=Math.max(cv.width/full.W,cv.height/full.H)*1.15;
  function show(healed){
    g.setTransform(1,0,0,1,0,0);g.filter='none';g.globalAlpha=1;
    g.setTransform(s,0,0,s,cv.width/2-job.p.x*s,cv.height/2-job.p.y*s);
    g.fillStyle=c.tone;g.fillRect(-full.W,-full.H,full.W*3,full.H*3);
    g.drawImage(job.skin.canvas,0,0,full.W,full.H);
    g.globalCompositeOperation='multiply';
    g.globalAlpha=healed?.8:1;g.filter=healed?'blur(1.6px)':'none';
    g.drawImage(art.shade.canvas,0,0,full.W,full.H);g.drawImage(art.ink.canvas,0,0,full.W,full.H);
    g.filter='none';g.globalCompositeOperation='source-over';g.globalAlpha=1;
    for(const b of art.blow){const gr=g.createRadialGradient(b.x,b.y,0,b.x,b.y,healed?18:8);gr.addColorStop(0,healed?'rgba(45,65,100,.45)':'rgba(170,20,20,.4)');gr.addColorStop(1,'rgba(45,65,100,0)');g.fillStyle=gr;g.fillRect(b.x-18,b.y-18,36,36);}
    if(!healed||infected){const R=100*job.p.s;const gr=g.createRadialGradient(job.p.x,job.p.y,0,job.p.x,job.p.y,R*1.2);gr.addColorStop(0,`rgba(200,40,40,${infected&&healed?.5:.22})`);gr.addColorStop(1,'rgba(200,40,40,0)');g.fillStyle=gr;g.fillRect(job.p.x-R*1.2,job.p.y-R*1.2,R*2.4,R*2.4);}
    $('freshB').classList.toggle('on',!healed);$('healB').classList.toggle('on',healed);
  }
  $('freshB').onclick=()=>show(false);$('healB').onclick=()=>show(true);
  show(false);
  const t=document.createElement('canvas');t.width=t.height=150;
  const side=Math.min(cv.width,cv.height);t.getContext('2d').drawImage(cv,(cv.width-side)/2,(cv.height-side)/2,side,side,0,0,150,150);
  const img=t.toDataURL('image/jpeg',.7);
  $('ok').onclick=()=>{const j=job;job=null;j.onDone({q,stars,infected,text,img,steps:j.steps});};
}
