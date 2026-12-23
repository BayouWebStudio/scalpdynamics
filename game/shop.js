'use strict';
/* The business: state, bookings, reviews, staff, marketing, stock, money and end of day.
   world.js runs the live shop floor and calls in here when something happens. */
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.random()*a.length|0];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const esc=t=>String(t).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const usd=n=>(n<0?'−$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US');
const starStr=n=>'★'.repeat(n)+'☆'.repeat(5-n);
const starsFor=(q,infected)=>clamp(Math.round((q-.2)/.65*4+1)-(infected?2:0),1,5);
const design=id=>DESIGNS.find(d=>d.id===id)||S.custom.find(d=>d.id===id)||DESIGNS[0];
const view=$('view');
// Browsers can swallow a tap that closely follows a stroke, so buttons answer to the finger lifting instead.
let tapAt=null;
addEventListener('touchstart',e=>{const t=e.changedTouches[0],b=e.target.closest&&e.target.closest('button');tapAt=b?{b,id:t.identifier,x:t.clientX,y:t.clientY}:null;},{passive:true});
addEventListener('touchcancel',()=>{tapAt=null;});
addEventListener('touchend',e=>{const p=tapAt,t=e.changedTouches[0];tapAt=null;if(!p||t.identifier!==p.id||Math.hypot(t.clientX-p.x,t.clientY-p.y)>12)return;if(e.cancelable)e.preventDefault();if(p.b.isConnected&&!p.b.disabled)p.b.click();},{passive:false});

/* ---------- state ---------- */
const KEY='steadyhand.v2', OVERDRAFT=-500, LIVING=80;
const lookOf=v=>{const{name,style,...l}=VIBES[v];return {...l,vibe:v};};
function fresh(){return {cash:1500,day:1,slot:0,nid:1,done:0,count:0,my:.5,hand:1,fol:60,clean:85,prem:0,chairs:1,
  own:{},help:{},ads:{},stock:{needle:10,ppe:10,ink:10},coming:{},
  leads:[],appts:[],staff:[],cands:[],reviews:[],folio:[],led:{},log:[],t:11,later:[],boxes:[],wiped:false,washed:false,inspect:0,visit:0,mute:false,tut:0,
  name:'Steady Hand',sign:'script',look:lookOf('parlour'),decor:[],custom:[],me:{skin:'#b97e58',hair:'#1d1714',style:'mohawk',shirt:'#24262b',apron:'#8a3b32',beard:true},loan:0,goal:0,event:null};}
let S=null, tab='book';
try{S=JSON.parse(localStorage.getItem(KEY));
  if(S&&S.t===undefined){ // save from the turn-based version: carry on at the same time of day
    S.t=11+S.slot*2;S.event=null;S.appts.forEach(a=>{if(a.day===S.day&&a.slot<S.slot)a.done=true;});for(const k in S.coming)S.boxes=(S.boxes||[]).concat(Array(S.coming[k]/10).fill(k));S.coming={};}
}catch(e){}
if(S&&S.tut===undefined&&(S.day>2||S.done>3))S.tut=99; // already knows the ropes
S=S?Object.assign(fresh(),S):null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};

function money(n,cat){S.cash+=n;const d=S.led[S.day]=S.led[S.day]||{};d[cat]=(d[cat]||0)+n;}
// Recent reviews, blended with a neutral 3.5 so one bad day cannot sink a new shop.
const rating=()=>{const r=S.reviews.slice(0,30);return (3.5*4+r.reduce((a,x)=>a+x.stars,0))/(4+r.length);};
const prem=()=>PLACES_TO_RENT[S.prem];
const dayName=d=>WEEK[(d-1)%7];
const artists=()=>[{id:0,name:'You'},...S.staff];
const artist=id=>artists().find(a=>a.id===id);
const apptAt=(id,day,slot)=>S.appts.find(a=>a.artist===id&&a.day===day&&slot>=a.slot&&slot<a.slot+a.len);
function isFree(id,day,slot,len=1){for(let i=0;i<len;i++)if(slot+i>3||apptAt(id,day,slot+i))return false;return true;}
const skillOf=(a,style)=>a.id===0?S.my*100:a.skill[style];
const says=(a,style)=>a.claim?a.claim[style]:skillOf(a,style);   // what you know: a bluffer's own word until you see their work

/* ---------- screens ---------- */
// Full-screen panels cover the shop floor and pause it.
function screen(html){
  cancelAnimationFrame(raf);World.pause();document.body.classList.add('panel','session');document.body.classList.remove('inking');view.onpointerdown=view.onpointermove=view.onpointerup=view.onpointercancel=null;closeSheet();
  view.innerHTML=html;view.scrollTop=0;header();
}
function header(){
  $('hDay').textContent=`${dayName(S.day)} ${clock(S.t)}`;
  $('hRep').textContent=`★ ${rating().toFixed(1)}`;
  $('hCash').textContent=usd(S.cash);
}
const TABS={floor:['Shop floor'],book:['Bookings',tabBook],team:['Team',tabTeam],shop:['Shop',tabShop],money:['Money',tabMoney]};
function show(t=tab){
  if(S.event) return eventScreen();
  if(t==='floor'){cancelAnimationFrame(raf);save();return World.open();}
  const same=t===tab, top=view.scrollTop; tab=t;
  screen('');document.body.classList.remove('session');
  $('nav').innerHTML=Object.entries(TABS).map(([k,v])=>`<button data-t="${k}" class="${k===t?'on':''}">${v[0]}${k==='book'&&S.leads.length?` <b>${S.leads.length}</b>`:''}</button>`).join('');
  $('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.t));
  TABS[t][1](); if(same)view.scrollTop=top; save();
}
const on=(attr,fn,root=view)=>root.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>fn(b.dataset[attr]));
// Small dialog over the shop floor.
function sheet(html,setup){const b=$('sheet');b.innerHTML=html;b.hidden=false;setup(b);}
function closeSheet(){const b=$('sheet');b.hidden=true;b.className='';}
function toast(html){const d=document.createElement('div');d.innerHTML=html;const b=$('toasts');b.appendChild(d);while(b.children.length>3)b.firstChild.remove();setTimeout(()=>d.remove(),4200);}
function note(html){S.log.push(html);toast(html);}
const badge=()=>$('phone').innerHTML=`Phone${S.leads.length?` <b>${S.leads.length}</b>`:''}`;

/* ---------- clients ---------- */
function newLead(short){
  const vibe=VIBES[S.look.vibe], style=vibe&&Math.random()<.35?vibe.style:null; // the shop's vibe draws its own crowd
  const pool=DESIGNS.filter(x=>(!short||x.len===1)&&(!style||x.style===style)), mine=S.custom.filter(x=>!x.gone&&(!short||x.len===1)), d=mine.length&&Math.random()<.35?pick(mine):pick(pool.length?pool:DESIGNS), part=Math.random()*PARTS.length|0;
  const fair=Math.round(d.base*PARTS[part].fee*(.45+rating()*.12)/5)*5;
  return {id:S.nid++,name:pick(NAMES),d:d.id,part,nerve:Math.random()*3|0,tone:pick(TONES),place:Math.random()*PLACES.length|0,col:Math.random()*COLOURS.length|0,
    fair,budget:Math.round(fair*rnd(.9,1.45)*(S.own.lounge?1.12:1)/5)*5,left:2,src:pick(SOURCES)};
}
const NERVE=[{n:'Calm, already has tattoos.',m:.75},{n:'A bit nervous.',m:1.1},{n:'First tattoo, very nervous.',m:1.4}];
const forSession=l=>({id:l.id,name:l.name,col:colOf(l),d:design(l.d),part:PARTS[l.part],nerve:NERVE[l.nerve],tone:l.tone,place:PLACES[l.place]});
const wants=l=>`${design(l.d).name.toLowerCase()} in ${COLOURS[colOf(l)].n} on the ${PARTS[l.part].name}`;
const colOf=l=>l.col??l.id%COLOURS.length, colour=l=>COLOURS[colOf(l)].c;
function acceptChance(l,price,dep,wait){
  return clamp(1.05-Math.max(0,price/l.budget-.75)*2.2-(dep?.08:0)-wait*.04+(rating()-3.5)*.05,.02,.97);
}
function book(l,a,day,slot,price,dep){
  const d=design(l.d), deposit=dep?Math.round(price*.2):0;
  S.appts.push({id:S.nid++,lead:l,artist:a,day,slot,len:d.len,price,dep:deposit,
    noshow:Math.random()<(dep?.04:.22)*(S.help.desk?.5:1)});
  if(deposit)money(deposit,'Deposits');
  S.leads=S.leads.filter(x=>x!==l);
}
function openTimes(a,len){const out=[];for(let day=S.day;day<S.day+4;day++)for(let s=day===S.day?S.slot:0;s<4;s++)if(isFree(a,day,s,len))out.push([day,s]);return out;}

function tabBook(){
  const cell=(a,x)=>{const p=apptAt(a.id,S.day,x);return `<div class="${p?(p.done?'dn':'bk'):''}">${p?p.lead.name:'–'}</div>`;};
  view.innerHTML=`<h1>Bookings</h1>${S.tut===3?`<div class="tip">${S.tutReplied?'Nice. When the time comes they walk in the door. Tap “Shop floor” below to go back.':'These people want a tattoo. Tap Reply on one of them.'}</div>`:''}
  <div class="sched" style="grid-template-columns:1.1fr repeat(4,1fr)"><div class="h">Today</div>${TIMES.map(t=>`<div class="h">${t}</div>`).join('')}${artists().map(a=>`<div class="nm">${a.name}</div>${TIMES.map((t,x)=>cell(a,x)).join('')}`).join('')}</div>
  <div class="card"><h2>Requests</h2>${S.leads.length?S.leads.map(l=>`<div class="item"><canvas class="pic" data-pic="${l.id}"></canvas><div><b>${l.name}</b> ${l.src}. Wants a ${wants(l)}.<div class="muted">${STYLES[design(l.d).style]} · ${design(l.d).len*2} hours · ${l.left>1?'waits until tomorrow':'last day to reply'}</div></div><button data-l="${l.id}">Reply</button></div>`).join(''):'<div class="muted">No one is waiting for a reply. New requests come in each morning; marketing brings more.</div>'}
  ${S.help.desk&&S.leads.length?'<button id="auto">Let the receptionist book them</button>':''}</div>
  <div class="card"><h2>Get more clients</h2>
  <div class="muted">${S.fol.toLocaleString('en-US')} followers · ${S.count} reviews. Both bring in requests.</div>
  ${ADS.map(a=>`<div class="item"><div><b>${a.name}</b><div class="muted">${a.desc}</div></div><button data-ad="${a.id}" ${S.ads[a.id]||S.cash<a.cost?'disabled':''}>${S.ads[a.id]?`${S.ads[a.id]} day${S.ads[a.id]>1?'s':''} left`:usd(a.cost)}</button></div>`).join('')}</div>
  <div class="card"><h2>Portfolio</h2>${S.folio.length?`<div class="muted">${S.posted===S.day?'You posted today. Post again tomorrow.':'Post one piece a day to gain followers. Better work travels further.'}</div><div class="folio">${S.folio.map(f=>`<div><img alt="Your ${f.name}" src="${f.img}"><span class="stars">${starStr(f.stars)}</span>${f.posted?'<div class="muted">Posted</div>':`<button data-post="${f.id}" ${S.posted===S.day||!f.id?'disabled':''}>Post</button>`}</div>`).join('')}</div>`:'<div class="muted">Pieces you tattoo by hand appear here.</div>'}</div>
  <div class="card"><h2>Latest reviews</h2>${S.reviews.slice(0,6).map(r=>`<div class="item"><div><span class="stars">${starStr(r.stars)}</span> ${r.name}<div class="muted">“${r.text}” Tattooed by ${r.by==='You'?'you':r.by}</div></div></div>`).join('')||'<div class="muted">No reviews yet.</div>'}</div>`;
  view.querySelectorAll('[data-pic]').forEach(c=>{const l=S.leads.find(x=>x.id==c.dataset.pic);thumb(c,design(l.d),colour(l));});
  on('l',id=>replyTo(S.leads.find(l=>l.id==id)));
  on('ad',id=>{const a=ADS.find(x=>x.id===id);money(-a.cost,'Marketing');S.ads[id]=a.days;show();});
  on('post',id=>{const f=S.folio.find(x=>x.id==id);f.posted=true;S.posted=S.day;const n=Math.round((10+S.fol*.06)*Math.pow(f.stars/3,2)*rnd(.7,1.4));S.fol+=n;note(`You posted your ${f.name.toLowerCase()}: ${n} new followers.`);Sound.msg();checkGoal();show();});
  if($('auto'))$('auto').onclick=()=>{autoBook();show();};
}
function autoBook(){
  let n=0;
  for(const l of [...S.leads]){
    const d=design(l.d);
    const best=artists().map(a=>({a,t:openTimes(a.id,d.len)[0]})).filter(x=>x.t).sort((x,y)=>says(y.a,d.style)-says(x.a,d.style)-(y.t[0]-x.t[0])*8)[0];
    if(!best)continue;
    if(Math.random()<acceptChance(l,l.fair,true,best.t[0]-S.day)){book(l,best.a.id,best.t[0],best.t[1],l.fair,true);n++;}
    else S.leads=S.leads.filter(x=>x!==l);
  }
  note(`The receptionist booked ${n} client${n===1?'':'s'}.`);
}
function replyTo(l){
  const d=design(l.d); let who=artists().sort((a,b)=>says(b,d.style)-says(a,d.style))[0].id, when=null, dep=true, price=l.counter||l.fair;
  (function draw(note){
    if(when&&!isFree(who,when[0],when[1],d.len))when=null;
    if(!when)when=openTimes(who,d.len)[0]||null;
    const days=[0,1,2,3].map(i=>S.day+i), max=Math.round(l.fair*1.8/5)*5;
    screen(`<h2>Reply to ${l.name}</h2>${S.tut===3?'<div class="tip">Pick a time, set a price they will probably accept, then tap Send offer at the bottom.</div>':''}
    <div class="row" style="align-items:center"><canvas class="pic" style="flex:none"></canvas><div>“Hi, I ${l.src}. I’d love a ${wants(l)}.”<div class="muted">${NERVE[l.nerve].n}</div></div></div>
    <div class="card"><div>Artist</div><div class="row" style="flex-wrap:wrap">${artists().map(a=>`<button data-a="${a.id}" style="min-width:29%" class="${a.id===who?'on':''}">${a.name}<div class="muted">${STYLES[d.style]} ${Math.round(says(a,d.style))}</div></button>`).join('')}</div></div>
    <div class="card"><div>Time (${d.len*2} hours)</div><div class="times">${days.map(day=>`<span>${dayName(day)}</span>`+TIMES.map((t,s)=>`<button data-w="${day},${s}" class="${when&&when[0]===day&&when[1]===s?'on':''}" ${(day===S.day&&s<S.slot)||!isFree(who,day,s,d.len)?'disabled':''}>${t}</button>`).join('')).join('')}</div></div>
    <div class="card"><div>Quote: <b id="q"></b> <span class="muted">going rate ${usd(l.fair)}</span></div>
      <input type="range" id="price" aria-label="Quote" min="${Math.round(l.fair*.5/5)*5}" max="${max}" step="5" value="${price}">
      <label class="check"><input type="checkbox" id="dep" ${dep?'checked':''}><span>Ask for a 20% deposit<br><span class="muted">Slightly harder sell, far fewer no-shows</span></span></label>
      <div id="read"></div></div>
    <div id="msg">${note||''}</div>
    <button class="primary" id="ok" ${when?'':'disabled'}>${when?'Send offer':'No free time in the next 4 days'}</button>
    <div class="row"><button id="back">Back</button><button id="no">Decline request</button></div>`);
    thumb(view.querySelector('.pic'),d,colour(l));
    const read=()=>{price=+$('price').value;dep=$('dep').checked;$('q').textContent=usd(price);
      const p=acceptChance(l,price,dep,when?when[0]-S.day:0);$('read').innerHTML=p>.75?'<span class="good">They will probably say yes.</span>':p>.4?'Could go either way.':'<span class="bad">They will probably say no.</span>';};
    $('price').oninput=$('dep').onchange=read;read();
    on('a',v=>{who=+v;draw();});on('w',v=>{when=v.split(',').map(Number);draw();});
    $('back').onclick=()=>show();$('no').onclick=()=>{S.leads=S.leads.filter(x=>x!==l);show();};
    $('ok').onclick=()=>{
      if((l.counter&&price<=l.counter)||Math.random()<acceptChance(l,price,dep,when[0]-S.day)){book(l,who,when[0],when[1],price,dep);S.tutReplied=true;show('book');return;}
      if(!l.counter&&l.budget>=l.fair*.7&&Math.random()<.7){l.counter=Math.round(Math.min(price-5,l.budget*.92)/5)*5;const o=l.counter;price=o;save();draw(`${l.name}: “That is a bit much. Could you do ${usd(o)}?”`);return;}
      S.leads=S.leads.filter(x=>x!==l);save();
      screen(`<h2>${l.name} said no</h2><div>“Thanks, but I’ll look somewhere else.”</div><button class="primary" id="ok">Back to bookings</button>`);$('ok').onclick=()=>show('book');
    };
  })(l.counter?`They asked for ${usd(l.counter)}.`:'');
}

/* ---------- what happens to a booking ---------- */
const decorCount=()=>S.decor.filter(d=>!d.stored).length;
function useStock(items){
  let extra=0;
  for(const i of items){if(S.stock[i]>0)S.stock[i]--;else{money(-15,'Supplies');extra+=15;}}
  if(extra)note(`<span class="bad">Out of stock. Emergency supplies cost ${usd(extra)}.</span>`);
}
function finish(p,a,r){
  const l=p.lead; p.done=true;
  if(p.kit?p.kit.tray.cream:r&&r.cream)money(-12,'Supplies');
  useStock(['needle','ppe','ink']);
  if(!r){
    const kit=a.id===0&&p.kit, off=kit?(1-kit.match.needle)*.12+(1-kit.match.colour)*.16+(1-kit.match.size)*.1:0; // a wrong tray shows in quick sessions too
    const q=a.id===0?S.my*.95+rnd(-.08,.08)-off:.3+a.skill[design(l.d).style]*.006+(a.morale-60)/500+rnd(-.1,.1);
    const infected=Math.random()<Math.max(0,(55-S.clean)/180)+(a.scratcher?.12:0)+(kit?kit.risk:0), stars=starsFor(q+(S.clean-60)/800,infected);
    r={q,infected,stars,text:infected?'It got infected. Do not go here.':a.scratcher&&stars<3?pick([`${a.name} had no idea what they were doing.`,'My little cousin draws straighter lines.','How does this person have a job? Paying to get it covered.','Blown out, crooked and it hurt like hell.']):pick([['Awful. I am getting it covered up.'],['Not what I hoped for.','Shaky lines.'],['It’s fine.','Decent, nothing special.'],['Really nice work.','Healed well, happy with it.'],['Absolutely perfect.','Best tattoo I have.']][stars-1])};
  }else S.my=clamp(S.my*.75+r.q*.25);
  const fee=r.stars===1?Math.max(p.dep,Math.round(p.price*.4)):p.price, paid=fee-p.dep, tip=r.stars>=4?Math.round(p.price*((r.stars===5?.2:.1)+decorCount()*.01)):0;
  money(paid,'Tattoos');if(tip)money(tip,'Tips');
  if(r.infected)money(-120,'Refunds');
  if(a.id!==0){money(-Math.round(p.price*a.cut),'Artist pay');a.worked=(a.worked||0)+p.len;const k=design(l.d).style;a.skill[k]=clamp(a.skill[k]+.5,0,98);
    if(a.claim&&r.stars<3){a.claim=null;note(`<span class="bad">${a.name} lied about their experience. Coach them, or let them go in Phone > Team.</span>`);}}
  S.done++;S.clean=clamp(S.clean-(S.own.auto?2.5:5),0,100);
  S.fol+=Math.max(0,r.stars-2)*4;
  if(r.stars!==3||Math.random()<.5){S.count++;S.reviews.unshift({name:l.name,stars:r.stars,text:r.text,by:a.name});S.reviews.length=Math.min(S.reviews.length,30);}
  if(r.img){S.folio.unshift({id:S.nid++,img:r.img,name:design(l.d).name,stars:r.stars,q:r.q});S.folio.length=Math.min(S.folio.length,9);}
  note(`${a.name} finished ${l.name}’s ${design(l.d).name.toLowerCase()}. <span class="stars">${starStr(r.stars)}</span> ${r.stars===1?`They only paid ${usd(fee)}`:usd(fee)}${tip?` + ${usd(tip)} tip`:''}`);
  checkGoal();
  return {stars:r.stars,total:fee+tip};
}
function noShow(p){p.done=true;note(`<span class="bad">${p.lead.name} did not show up${p.dep?`. You keep the ${usd(p.dep)} deposit`:''}.</span>`);save();}
function gaveUp(p){ // waited too long for their appointment
  p.done=true;if(p.dep)money(-p.dep,'Refunds');S.count++;S.reviews.unshift({name:p.lead.name,stars:1,text:'Waited forever and left.',by:p.artist?artist(p.artist).name:'You'});S.reviews.length=Math.min(S.reviews.length,30);
  note(`<span class="bad">${p.lead.name} waited too long and left.</span>`);
}
function walkInAppt(l,id){const p={id:S.nid++,lead:l,artist:id,day:S.day,slot:clamp(Math.floor((S.t-11)/2),0,3),len:1,price:l.fair,dep:0,noshow:false};S.appts.push(p);return p;}
function inspection(){const ok=S.clean>=60;if(ok){S.fol+=25;note('Inspection passed. Word gets around: 25 new followers.');}else{money(-300,'Fines');note(`<span class="bad">The inspector found the shop only ${Math.round(S.clean)}% clean. You are fined $300.</span>`);}return ok;}
const chairCost=()=>400+S.chairs*200;
function buyChair(){ // caller checks the price
  money(-chairCost(),'Equipment');S.chairs++;}
function checkGoal(){const g=GOALS[S.goal];if(g&&g.ok(S)){money(g.pay,'Goals');note(`<span class="good">Goal reached: ${g.t}. You earned ${usd(g.pay)}.</span>`);S.goal++;}}

/* ---------- end of day ---------- */
function closeDay(){
  World.pause();S.slot=4; const today=S.log; // past the last slot: nothing left today
  for(const h of HELP)if(S.help[h.id])money(-h.wage,'Wages');
  money(-LIVING,'Your living costs');
  if(S.loan>0){const pay=Math.min(115,S.loan);S.loan-=pay;money(-pay,'Loan');}
  if(S.day%7===0)money(-prem().rent,'Rent');
  for(const a of [...S.staff]){
    const w=a.worked||0;a.worked=0;
    a.morale=clamp(a.morale+(w===0?-2:w<=3?2:S.own.lounge?-3:-6),0,100);
    if(a.morale<15){S.staff=S.staff.filter(x=>x!==a);today.push(`<span class="bad">${a.name} quit. Their bookings need a new artist.</span>`);dropBookings(a.id);}
  }
  const led=S.led[S.day]||{}, net=Object.values(led).reduce((a,b)=>a+b,0);
  // roll over to tomorrow before showing the report, so a reload cannot repeat the bills
  S.day++;S.slot=0;S.t=11;S.log=[];S.appts=S.appts.filter(a=>a.day>=S.day);
  for(const d in S.led)if(d<S.day-14)delete S.led[d];
  for(const k in S.coming)for(let i=0;i<S.coming[k];i+=10)S.boxes.push(k);S.coming={};
  if(S.moving){S.moving=false;S.prem++;S.decor.forEach(d=>d.stored=true);S.log=[];}
  if(S.help.desk)for(const k in STOCK)if(S.stock[k]<8){money(-STOCK[k].cost,'Supplies');S.coming[k]=10;}
  S.leads.forEach(l=>l.left--);const lost=S.leads.filter(l=>l.left<=0).length;S.leads=S.leads.filter(l=>l.left>0);
  // Demand: reviews matter most, then followers, ads and each artist's own regulars.
  let n=.8+Math.max(0,rating()-2.5)*(.7+Math.min(1,S.count/40))+Math.sqrt(S.fol)/14+(S.ads.online?2:0)+S.staff.length*.9+decorCount()*.08+S.prem*1.3;
  if(S.ads.expo){n+=rating()*1.2;S.fol+=Math.round(60*rating());}
  for(const k in S.ads)if(--S.ads[k]<=0)delete S.ads[k];
  n=Math.floor(n+Math.random());
  // about half write overnight, the rest during the day
  const early=Math.ceil(n/2);for(let i=0;i<early&&S.leads.length<14;i++)S.leads.push(newLead());
  S.later=Array.from({length:n-early},()=>rnd(11.5,17)).sort((a,b)=>a-b);
  if(S.day%3===1||!S.cands.length)newCands();
  const broke=S.cash<OVERDRAFT;
  S.inspect=0;S.visit=S.staff.length+1<prem().chairs&&(S.day===2||Math.random()<.45)?rnd(12,16):0;
  if(!broke){checkGoal();S.event=Math.random()<.3&&S.day>3?pickEvent():null;if(S.event&&S.event.k==='inspect'){S.event=null;S.inspect=rnd(13,17);}}
  if(broke){const d=S.done,keep=S.custom;S=null;try{localStorage.removeItem(KEY);}catch(e){}S=fresh();S.custom=keep;begin();
    screen(`<h1>The bank closed your account</h1><div>You went past the ${usd(OVERDRAFT)} overdraft after ${d} tattoos.</div><button class="primary" id="ok">Open a new shop</button>`);World.reset();$('ok').onclick=()=>show('floor');return;}
  save();
  screen(`<h1>Closed for the day</h1>${today.length?`<div class="card">${today.map(x=>`<div>${x}</div>`).join('')}</div>`:''}
  <div class="card"><table>${Object.entries(led).map(([k,v])=>`<tr><td>${k}</td><td>${usd(v)}</td></tr>`).join('')}<tr><td><b>Today’s result</b></td><td><b class="${net<0?'bad':'good'}">${usd(net)}</b></td></tr></table></div>
  <div class="muted">${S.leads.length} message${S.leads.length===1?'':'s'} on your phone.${S.inspect?' Word is a health inspector is coming tomorrow, so keep the floor clean.':''}${lost?` ${lost} gave up waiting for a reply.`:''} Rent of ${usd(prem().rent)} is due ${(S.day-1)%7===6?'tomorrow evening':'Sunday evening'}.</div>
  <button class="primary" id="ok">Start ${dayName(S.day)}</button>`);
  World.reset();$('ok').onclick=()=>show('floor');
}
// Bookings of an artist who leaves go back to the request list, deposit refunded.
function dropBookings(id){
  for(const p of S.appts.filter(a=>a.artist===id&&!a.done&&(a.day>S.day||(a.day===S.day&&a.slot>=S.slot)))){if(p.dep)money(-p.dep,'Refunds');p.lead.left=2;S.leads.push(p.lead);}
  S.appts=S.appts.filter(a=>a.artist!==id);
}

/* ---------- events ---------- */
function pickEvent(){
  const o=['inspect','leak','press'];if(S.staff.length)o.push('raise','raise');
  const k=pick(o);return k==='raise'?{k,id:pick(S.staff).id}:{k};
}
function eventScreen(){
  const e=S.event, a=e.id&&artist(e.id); let t,b,c;
  if(e.k==='leak'){t='The sink is leaking';b='A plumber wants $140. If you leave it, the shop gets filthy.';c=[['Pay $140',()=>money(-140,'Repairs')],['Leave it',()=>S.clean=clamp(S.clean-40,0,100)]];}
  else if(e.k==='press'){t='A local blog wants to feature you';b='They ask for a $90 sponsorship. You would gain followers, more if your reviews are good.';c=[['Pay $90',()=>{money(-90,'Marketing');S.fol+=Math.round(rating()*35);}],['No thanks',()=>{}]];}
  else if(a){t=`${a.name} wants a bigger cut`;b=`They take ${Math.round(a.cut*100)}% of each tattoo and ask for ${Math.round(a.cut*100)+5}%.`;c=[['Agree',()=>{a.cut+=.05;a.morale=clamp(a.morale+20,0,100);}],['Refuse',()=>a.morale=clamp(a.morale-25,0,100)]];}
  else{S.event=null;return show('floor');}
  screen(`<h1>${t}</h1><div>${b}</div>${c.map((x,i)=>`<button data-c="${i}" class="${i?'':'primary'}">${x[0]}</button>`).join('')}`);
  on('c',i=>{c[i][1]();S.event=null;show('floor');});
}

/* ---------- team ---------- */
function newArtist(bad){
  const base=rnd(38,58)+(rating()-3)*7, main=pick(Object.keys(STYLES)), skill={};
  for(const k in STYLES)skill[k]=Math.round(clamp(base+(k===main?18:0)+rnd(-10,8),20,92));
  const top=Math.max(...Object.values(skill)), used=[...S.staff,...S.cands].map(a=>a.name);
  const a={id:S.nid++,name:pick(ARTISTS.filter(n=>!used.includes(n))),skill,cut:Math.round((.3+top/400)*20)/20,morale:75};
  if(bad){ // a scratcher: cheap, confident and terrible
    a.scratcher=true;a.claim={};for(const k in STYLES){a.claim[k]=Math.round(rnd(58,84));a.skill[k]=Math.round(rnd(6,24));}a.cut=pick([.2,.25,.3]);}
  return a;
}
const hireCost=()=>S.staff.length+1>=S.chairs?chairCost():0;        // no free chair: hiring includes buying one
const canHire=()=>S.staff.length+1<prem().chairs&&S.cash>=hireCost();
const TRIAL=40;
function trial(a){money(-TRIAL,'Trial tattoos');const liar=!!a.claim;a.claim=null;a.tried=true;save();return liar;}
function hire(id){const a=S.cands.find(x=>x.id==id);if(!a||!canHire())return;if(hireCost())buyChair();S.cands=S.cands.filter(x=>x!==a);S.staff.push(a);note(`<span class="good">${a.name} joined your shop.</span>`);checkGoal();save();}
function newCands(){S.cands=[];const bad=Math.random()<.7?Math.random()*3|0:-1;for(let i=0;i<3;i++)S.cands.push(newArtist(i===bad));} // one at a time so names never repeat
const skills=a=>(a.claim?'Says: ':'')+Object.entries(a.claim||a.skill).map(([k,v])=>`${STYLES[k]} ${Math.round(v)}`).join(' · ');
function tabTeam(){
  const packed=S.staff.length+1>=prem().chairs, extra=hireCost();
  view.innerHTML=`<h1>Team</h1>
  <div class="card"><h2>Artists</h2><div class="item"><div><b>You</b><div class="muted">Skill ${Math.round(S.my*100)}, from your recent hands-on tattoos</div></div></div>
  ${S.staff.map(a=>`<div class="item"><div><b>${a.name}</b> <span class="muted">takes ${Math.round(a.cut*100)}%</span><div class="muted">${skills(a)}</div><div class="${a.morale<35?'bad':'muted'}">Morale ${Math.round(a.morale)}%${a.morale<35?', may quit soon':''}</div></div><button data-fire="${a.id}" ${World.artistBusy(a.id)?'disabled':''}>${World.artistBusy(a.id)?'Working':'Let go'}</button></div>`).join('')}
  <div class="muted">More than 3 slots of work a day wears artists down. A chair is needed for each one.</div></div>
  <div class="card"><h2>Looking for work</h2><div class="muted">${packed?'Your shop has no room for another chair. Move to a bigger place in the Shop tab.':extra?`You need another chair, so hiring now includes one for ${usd(extra)}.`:'You have a free chair ready.'} Artists take a share of each tattoo they do, and nothing when they are idle. Not everyone is as good as they say: a trial tattoo shows their real skill.</div>
  ${S.cands.map(a=>`<div class="item"><div><b>${a.name}</b> <span class="muted">wants ${Math.round(a.cut*100)}% of each tattoo</span><div class="muted">${skills(a)}</div>${a.tried?(a.scratcher?'<div class="bad">Trial tattoo was a mess</div>':'<div class="good">Trial done, skill confirmed</div>'):`<button data-try="${a.id}" style="margin-top:6px;min-height:36px;padding:4px 10px;font-size:13px" ${S.cash<TRIAL?'disabled':''}>Trial tattoo, ${usd(TRIAL)}</button>`}</div><button data-hire="${a.id}" ${canHire()?'':'disabled'}>Hire${extra&&!packed?`<br><span class="muted">+${usd(extra)}</span>`:''}</button></div>`).join('')||'<div class="muted">New applicants come every few days.</div>'}</div>
  <div class="card"><h2>Support staff</h2>${HELP.map(h=>`<div class="item"><div><b>${h.name}</b> <span class="muted">${usd(h.wage)} a day</span><div class="muted">${h.desc}</div></div><button data-help="${h.id}">${S.help[h.id]?'Let go':'Hire'}</button></div>`).join('')}</div>`;
  on('hire',id=>{hire(id);show();});
  on('try',id=>{const a=S.cands.find(x=>x.id==id);toast(trial(a)?`<span class="bad">${a.name}’s trial was a mess. They made it all up.</span>`:`<span class="good">${a.name} did a clean trial piece.</span>`);show();});
  on('help',id=>{S.help[id]=!S.help[id];show();});
  view.querySelectorAll('[data-fire]').forEach(b=>b.onclick=()=>{ // second tap confirms
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Sure?';return;}
    const id=+b.dataset.fire;S.staff=S.staff.filter(a=>a.id!==id);dropBookings(id);show();});
}

/* ---------- shop ---------- */
function tabShop(){
  const p=prem(), nx=PLACES_TO_RENT[S.prem+1];
  view.innerHTML=`<h1>${esc(S.name)}</h1><div class="muted">${p.name}</div><button id="toStyle">Change the name, vibe and decor</button>
  <div class="card"><div class="item"><div>Cleanliness<div class="bar"><i style="width:${S.clean}%;background:${S.clean<60?'#d0503f':'#6fae6f'}"></i></div><div class="muted">${Math.round(S.clean)}%. Inspectors want 60% or more; dirty shops cause infections.</div></div></div>
  <div class="item"><div><b>Chairs: ${S.chairs} of ${p.chairs}</b><div class="muted">One per artist, including you.</div></div><button id="chair" ${S.chairs>=p.chairs||S.cash<chairCost()?'disabled':''}>${S.chairs>=p.chairs?'Full':usd(chairCost())}</button></div>
  ${nx?`<div class="item"><div><b>Move to a ${nx.name.toLowerCase()}</b><div class="muted">Room for ${nx.chairs} chairs, more walk-ins. Rent ${usd(nx.rent)} a week instead of ${usd(p.rent)}. You move overnight.</div></div><button id="move" ${S.moving||S.cash<nx.move?'disabled':''}>${S.moving?'Tonight':usd(nx.move)}</button></div>`:''}</div>
  <div class="card"><h2>Supplies</h2><div class="muted">Each tattoo uses one of each. Boxes of 10 arrive at the door the next morning; carry them to the shelf.</div>
  ${Object.entries(STOCK).map(([k,v])=>`<div class="item"><div><b>${v.name}</b><div class="${S.stock[k]<4?'bad':'muted'}">${S.stock[k]} left${S.coming[k]?`, ${S.coming[k]} arriving tomorrow`:''}${S.boxes.includes(k)?', a box by the door':''}</div></div><button data-buy="${k}" ${S.cash<v.cost?'disabled':''}>${usd(v.cost)}</button></div>`).join('')}</div>
  <div class="card"><h2>Equipment</h2>${UPGRADES.map(u=>`<div class="item"><div><b>${u.name}</b><div class="muted">${u.desc}</div></div><button data-u="${u.id}" ${S.own[u.id]||S.cash<u.cost?'disabled':''}>${S.own[u.id]?'Owned':usd(u.cost)}</button></div>`).join('')}</div>`;
  $('toStyle').onclick=()=>{show('floor');Studio.open();};
  $('chair').onclick=()=>{buyChair();show();};
  if($('move'))$('move').onclick=()=>{money(-nx.move,'Moving');S.moving=true;show();};
  on('buy',k=>{money(-STOCK[k].cost,'Supplies');S.coming[k]=(S.coming[k]||0)+10;show();});
  on('u',id=>{money(-UPGRADES.find(u=>u.id===id).cost,'Equipment');S.own[id]=true;show();});
}

/* ---------- money ---------- */
function tabMoney(){
  const sum=(from)=>{const o={};for(const d in S.led)if(+d>=from)for(const k in S.led[d])o[k]=(o[k]||0)+S.led[d][k];return o;};
  const week=sum(S.day-6), now=sum(S.day), tot=o=>Object.values(o).reduce((a,b)=>a+b,0), due=(7-S.day%7)%7;
  view.innerHTML=`<h1>${usd(S.cash)}</h1><div class="muted">Rent of ${usd(prem().rent)} is due ${due?`in ${due} day${due>1?'s':''}`:'tonight'}. You also need ${usd(LIVING)} a day to live on. The bank closes the shop below ${usd(OVERDRAFT)}.</div>
  <div class="card"><table><tr><td class="muted">Income and costs</td><td class="muted">Today</td><td class="muted">7 days</td></tr>
  ${Object.keys(week).map(k=>`<tr><td>${k}</td><td>${usd(now[k]||0)}</td><td>${usd(week[k])}</td></tr>`).join('')}
  <tr><td><b>Total</b></td><td><b>${usd(tot(now))}</b></td><td><b>${usd(tot(week))}</b></td></tr></table></div>
  <div class="card"><h2>Bank loan</h2>${S.loan>0?`<div>You owe ${usd(S.loan)}, paid at $115 a day.</div>`:'<div>Borrow $2,000 and repay $2,300 at $115 a day.</div><button id="loan">Take the loan</button>'}</div>
  <div class="muted">${S.done} tattoos finished so far.</div><button id="tut">Replay the tutorial</button><button id="reset">Start over with a new shop</button>`;
  if($('loan'))$('loan').onclick=()=>{money(2000,'Loan');S.loan=2300;show();};
  $('tut').onclick=()=>{S.tut=1;S.tutReplied=false;show('floor');};
  $('reset').onclick=e=>{if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent='Tap again to erase this shop';return;}const keep=S.custom;S=fresh();S.custom=keep;begin();World.reset();show('floor');};
}

/* ---------- start ---------- */
function begin(){
  for(let i=0;i<3;i++)S.leads.push(newLead());
  newCands();
}
if(!S){S=fresh();begin();}
