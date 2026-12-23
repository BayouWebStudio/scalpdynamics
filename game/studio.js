'use strict';
/* Making the shop yours (name, vibe, colours, decor, your look) and the guided first client. */
const Studio=(()=>{
const HAIRS={short:'Short',bun:'Bun',long:'Long',bob:'Bob',mohawk:'Mohawk',beanie:'Beanie',messy:'Messy',curly:'Wavy',tail:'Ponytail',afro:'Afro',bald:'Bald'};
const BODIES={m:'Man',f:'Woman'}, BUILDS={0:'Slim',.25:'Average',.9:'Big'}, FACES={0:'1',1:'2',2:'3',3:'4',4:'5',5:'6'}, EYES={brown:'Brown',blue:'Blue',green:'Green'};
let tab='vibe';
const sw=(attr,list,cur)=>`<div class="chips">${list.map(c=>`<button class="swatch ${c===cur?'on':''}" data-${attr}="${c}" aria-label="Colour ${c}"><i style="background:${c}"></i></button>`).join('')}</div>`;
const chips=(attr,obj,cur)=>`<div class="chips">${Object.entries(obj).map(([k,v])=>`<button class="${k===String(cur)?'on':''}" data-${attr}="${k}">${Array.isArray(v)?v[0]:v}</button>`).join('')}</div>`;
const vibes=()=>`<div class="chips">${Object.entries(VIBES).map(([k,v])=>`<button data-vibe="${k}" class="${S.look.vibe===k?'on':''}">${v.name}<div class="muted">draws ${STYLES[v.style].toLowerCase()} fans</div></button>`).join('')}</div>`;
const nameBox=()=>`<div class="row"><input type="text" id="shopName" maxlength="22" aria-label="Shop name" autocomplete="off" value="${esc(S.name)}"><button id="dice" style="flex:0 0 96px">Suggest</button></div>`;
function wireName(b){let t;const i=b.querySelector('#shopName');i.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{S.name=i.value.trim()||'Tattoo';save();},180);};
  b.querySelector('#dice').onclick=()=>{S.name=i.value=pick(SHOP_NAMES.filter(n=>n!==S.name));save();};}

const VIEWS={
  vibe:()=>`<div>Shop name</div>${nameBox()}<div>Vibe</div>${vibes()}`,
  colour:()=>`<div>Walls</div>${sw('wall',PAINT,S.look.wall)}<div>Back wall</div>${chips('back',BACKS,S.look.back)}<div>Floor</div>${chips('floor',FLOORS,S.look.floor)}<div>Tattoo chairs</div>${sw('seat',SEATS,S.look.seat)}<div>Sofa</div>${sw('sofa',SEATS,S.look.sofa)}<div>Rug</div>${sw('rug',['#6d2a26','#22405a','#3b2352','#1f1f23','#a5937b','#35563c'],S.look.rug)}`,
  sign:()=>`<div>Neon colour</div>${sw('neon',NEONS,S.look.neon)}<div>Lettering</div>${chips('sign',SIGNS,S.sign)}<div>What it says</div>${nameBox()}`,
  decor:()=>`<div class="muted">Each piece in the shop brings more requests, better tips and more patient clients.</div>
    ${S.decor.length?`<b>Yours</b>${S.decor.map(d=>`<div class="item"><div>${DECOR[d.k].name}${d.stored?' <span class="muted">in storage</span>':''}</div><button data-move="${d.id}">${d.stored?'Place':'Move'}</button><button data-sell="${d.id}">Sell ${usd(DECOR[d.k].cost/2)}</button></div>`).join('')}`:''}
    <b>Buy</b>${Object.entries(DECOR).map(([k,d])=>`<div class="item"><div>${d.name}</div><button data-get="${k}" ${S.cash<d.cost?'disabled':''}>${usd(d.cost)}</button></div>`).join('')}`,
  flash:()=>`<div class="muted">Your own designs hang on the wall and clients ask for them. Use art you made or have permission to use.</div>
    <div class="row"><label class="filebtn">Import a picture<input type="file" id="dFile" accept="image/png,image/jpeg,image/webp"></label><button id="dDraw">Draw one</button></div>
    ${Designer.active().map(d=>`<div class="item"><canvas class="pic" data-pic="${d.id}"></canvas><div><b>${d.name}</b><div class="muted">${STYLES[d.style]} · ${d.len*2} hours · about ${usd(d.base)}</div></div><button data-drop="${d.id}">Remove</button></div>`).join('')}`,
  you:()=>`<div>Body</div>${chips('body',BODIES,S.me.body||'m')}${chips('build',BUILDS,S.me.build??.25)}<div>Face</div>${chips('face',FACES,S.me.face??1)}<div>Eyes</div>${chips('eyes',EYES,S.me.eyes||'brown')}<div>Hair</div>${chips('style',HAIRS,S.me.style)}${sw('hair',Models.HAIR,S.me.hair)}<div>Skin</div>${sw('skin',[...TONES,'#b97e58'],S.me.skin)}<div>Shirt</div>${sw('shirt',['#24262b',...Models.CLOTH],S.me.shirt)}<div>Apron</div><div class="chips"><button data-apron="" class="${S.me.apron?'':'on'}">None</button></div>${sw('apron',['#8a3b32','#1f1f23','#3f5a6b','#4d6b4a','#c08f3f','#d8d4cb'],S.me.apron)}<div class="chips"><button id="beard" class="${S.me.beard?'on':''}">Beard</button></div>`
};
function open(t){
  if(S.tut<4&&S.tut>0)return toast('Finish the tutorial first, or skip it.');
  tab=t||tab;World.setView(tab==='you'?'me':'room');
  sheet(`<div class="row" style="align-items:center"><h2>Style</h2><button id="doneStyle" class="primary" style="flex:0 0 96px;min-height:40px;padding:6px">Done</button></div>
    <div class="tabs">${[['vibe','Vibe'],['colour','Colours'],['sign','Sign'],['decor','Decor'],['flash','Flash'],['you','You']].map(([k,n])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${n}</button>`).join('')}</div>${VIEWS[tab]()}`,wire);
  $('sheet').className='style';
}
function redraw(){const y=$('sheet').scrollTop;save();open();$('sheet').scrollTop=y;header();}
function wire(b){
  b.querySelector('#doneStyle').onclick=()=>{closeSheet();World.setView(null);World.open();};
  on('tab',t=>{open(t);$('sheet').scrollTop=0;},b);
  if(b.querySelector('#shopName'))wireName(b);
  on('vibe',v=>{S.look=lookOf(v);redraw();},b);
  for(const k of['wall','back','floor','seat','sofa','rug','neon'])on(k,v=>{S.look[k]=v;redraw();},b);
  on('sign',v=>{S.sign=v;redraw();},b);
  for(const k of['style','hair','skin','shirt','apron','body','build','face','eyes'])on(k,v=>{S.me[k]=v;redraw();},b);
  const bd=b.querySelector('#beard');if(bd)bd.onclick=()=>{S.me.beard=!S.me.beard;redraw();};
  b.querySelectorAll('[data-pic]').forEach(c=>thumb(c,design(c.dataset.pic)));
  const f=b.querySelector('#dFile');if(f){f.onchange=()=>Designer.importFile(f.files[0]);b.querySelector('#dDraw').onclick=Designer.draw;}
  b.querySelectorAll('[data-drop]').forEach(x=>x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent='Sure?';return;}Designer.remove(x.dataset.drop);redraw();});
  on('get',k=>place({id:S.nid++,k,r:0},true),b);
  on('move',id=>place(S.decor.find(d=>d.id==id)),b);
  b.querySelectorAll('[data-sell]').forEach(x=>x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent='Sure?';return;}const d=S.decor.find(q=>q.id==x.dataset.sell);S.decor=S.decor.filter(q=>q!==d);money(DECOR[d.k].cost/2,'Decor');redraw();});
}

/* ---------- placing a decoration ---------- */
function place(d,buying){
  const t=d.stored||buying?World.findSpot(d):{...d};
  if(!t)return toast('There is no room for that. Move something or get a bigger shop.');
  World.setView('place');World.startPlace(t);
  sheet(`<div>Drag the <b>${DECOR[d.k].name.toLowerCase()}</b> where you want it.</div><div class="row"><button id="turn">Turn</button><button id="noPlace">Cancel</button><button id="yesPlace" class="primary">${buying?`Buy, ${usd(DECOR[d.k].cost)}`:'Place'}</button></div>`,b=>{
    b.querySelector('#turn').onclick=()=>{t.r=(t.r+1)%4;placed(World.movePlace());};
    b.querySelector('#noPlace').onclick=()=>{World.endPlace();open('decor');};
    b.querySelector('#yesPlace').onclick=()=>{t.stored=false;if(buying){money(-DECOR[d.k].cost,'Decor');S.decor.push(t);}else S.decor=S.decor.map(q=>q.id===t.id?t:q);World.endPlace();Sound.pop();save();header();open('decor');};});
  $('sheet').className='place';placed(World.movePlace());
}
function placed(good){const b=document.getElementById('yesPlace');if(b)b.disabled=!good;}

/* ---------- first steps ---------- */
// S.tut: 0 welcome, 1 walk, 2 first client, 3 phone, 4+ finished. Time stands still until it is over.
let from=null, spawned=false;
function welcome(){
  if(S.tut!==0||!$('sheet').hidden)return;
  World.setView('room');
  sheet(`<h2>Welcome to your new tattoo shop</h2><div>What’s it called?</div>${nameBox()}<div>Pick a vibe. You can change everything later under Style.</div>${vibes()}
    <div class="stick"><button class="primary" id="openUp">Open the doors</button><button id="skipTut">Skip the tutorial</button></div>`,b=>{
    wireName(b);on('vibe',v=>{S.look=lookOf(v);save();b.querySelectorAll('[data-vibe]').forEach(x=>x.classList.toggle('on',x.dataset.vibe===v));},b);
    const go=n=>()=>{S.name=b.querySelector('#shopName').value.trim()||'Steady Hand';S.tut=n;from=null;spawned=false;closeSheet();World.setView(null);World.open();};
    b.querySelector('#openUp').onclick=go(1);b.querySelector('#skipTut').onclick=go(99);});
  $('sheet').className='style tall';
}
const skip=()=>{S.tut=99;$('phone').classList.remove('pulse');save();};
const SKIP='<button>Skip tutorial</button>';
function lesson(){ // the current instruction, or null when there is none
  $('phone').classList.toggle('pulse',S.tut===3&&!S.tutReplied);
  const w=World.dbg, me=w.me;
  if(S.tut===1){
    if(!from)from={x:me.x,z:me.z};
    if(Math.hypot(me.x-from.x,me.z-from.z)>1.6){S.tut=2;S.tut0=S.done;spawned=false;save();}
    return 'This is you, in the gold ring.<br>Put a finger anywhere on the floor and drag to walk.'+SKIP;
  }
  if(S.tut===2){
    if(S.done>(S.tut0||0)){S.tut=3;S.tutReplied=false;if(!S.leads.length)S.leads.push(newLead(true),newLead(true));badge();save();return '';}
    const all=w.clients().filter(c=>c.st!=='leave'), c=all.find(c=>c.appt&&c.appt.artist===0)||all.find(c=>!c.appt);
    if(!c){if(!spawned||!all.length){spawned=true;World.walkIn();}return 'Your first client is coming in…'+SKIP;}
    const n=c.lead.name, near=(x,z,r)=>Math.hypot(me.x-x,me.z-z)<r, q=w.G.st[0];
    if(me.st==='work')return `You are tattooing ${n}. The bar shows how far along you are.`;
    if(!c.appt){World.point(c.x,c.z);return (c.st==='in'?`${n} is coming to the counter.<br>Walk over to meet them.`:near(c.x,c.z,1.9)?`Tap the red button to talk to ${n}, then choose “I’ll do it”.`:`Follow the arrow and walk up to ${n}.`)+SKIP;}
    if(c.prep?.heard){const s=w.steps(c),t=s.find(x=>!x[2]&&!x[3]);if(t){const p=w.where[t[1]](),by=near(p.x,p.z,1.1),i=s.filter(x=>x[2]).length+1;World.point(p.x,p.z,t[1]==='chair'?1.6:2.1);
      if(w.doing)return 'Hold still for a moment…';
      return `Get ready, ${i} of 4. `+{chair:by?'Tap the red button to wipe the chair and wrap it in clean paper.':'Go to your chair and wipe it down.',shelf:by?`Tap the red button. Pick the needle and ink ${n} asked for.`:'Go to the shelf on the right for your needle and ink.',desk:by?'Tap the red button and print their stencil.':'Go to the front desk and print the stencil.',sink:by?'Tap the red button to wash your hands.':'Wash your hands at the sink. Do it last, because the other jobs make them dirty.'}[t[1]]+(i===1&&!by?'<br>Tap “Chair” below to walk there.':'')+SKIP;}}
    if(c.st==='in')return `${n} is taking a seat.`+SKIP;
    if(c.st==='wait'){World.point(c.x,c.z);return (near(c.x,c.z,2.2)?`Tap the red button to ${c.prep?.heard?'bring them to your chair':'hear what they want'}.`:`Go to ${n} on the sofa.`)+SKIP;}
    if(c.st==='toChair')return `${n} is walking to your chair. Head over there too.`+SKIP;
    World.point(q.ax,q.az,1.6);return (near(q.ax,q.az,1.4)?`Tap the red button to tattoo ${n}.`:'Follow the arrow to your stool, next to the chair.')+SKIP;
  }
  if(S.tut===3){
    if(S.tutReplied){S.tut=4;save();setTimeout(finale,50);return '';}
    return 'First client done, and paid!<br>Now tap <b>Phone</b>, bottom left. People have written to you.'+SKIP;
  }
  return null;
}
function finale(){
  if(!document.body.classList.contains('panel'))sheet(`<h2>${esc(S.name)} is open for business</h2>
    <div class="item"><div><b>Each day</b><div class="muted">Look after clients, and answer messages to fill the calendar. An arrow shows who needs you. Rent is due every Sunday.</div></div></div>
    <div class="item"><div><b>Hire artists</b><div class="muted">Phone, then Team. Or step into the gold outline on the floor to add a chair. Artists looking for work also drop by.</div></div></div>
    <div class="item"><div><b>Make it yours</b><div class="muted">Tap Style for the name, colours, neon sign, decor and your own look.</div></div></div>
    <div class="row"><button id="fStyle">Style my shop</button><button class="primary" id="fGo">Start the day</button></div>`,b=>{b.querySelector('#fGo').onclick=()=>closeSheet();b.querySelector('#fStyle').onclick=()=>{closeSheet();open('colour');};});
}
return {open,welcome,lesson,skip,placed};
})();
