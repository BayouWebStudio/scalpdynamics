'use strict';
/* Running the studio: state, days, bookings, staff, marketing, stock and money. */
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.random()*a.length|0];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const usd=n=>(n<0?'−$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US');
const starStr=n=>'★'.repeat(n)+'☆'.repeat(5-n);
const starsFor=(q,infected)=>clamp(Math.round((q-.2)/.65*4+1)-(infected?2:0),1,5);
const design=id=>DESIGNS.find(d=>d.id===id);
const view=$('view');

/* ---------- state ---------- */
const KEY='steadyhand.v2', OVERDRAFT=-500, LIVING=80;
function fresh(){return {cash:1500,day:1,slot:0,nid:1,done:0,count:0,my:.5,offset:true,fol:60,clean:85,prem:0,chairs:1,
  own:{},help:{},ads:{},stock:{needle:10,ppe:10,ink:10},coming:{},
  leads:[],appts:[],staff:[],cands:[],reviews:[],folio:[],led:{},log:[],walkin:null,loan:0,goal:0,event:null};}
let S=null, tab='today';
try{S=JSON.parse(localStorage.getItem(KEY));}catch(e){}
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

/* ---------- screens ---------- */
function screen(html){
  cancelAnimationFrame(raf);document.body.classList.add('session');
  view.innerHTML=html;view.scrollTop=0;header();
}
function header(){
  $('hDay').textContent=`${dayName(S.day)}, day ${S.day} · ${TIMES[Math.min(S.slot,3)]}`;
  $('hRep').textContent=`★ ${rating().toFixed(1)}`;
  $('hCash').textContent=usd(S.cash);
}
const TABS={today:['Today',tabToday],book:['Bookings',tabBook],team:['Team',tabTeam],shop:['Shop',tabShop],money:['Money',tabMoney]};
function show(t=tab){
  const same=t===tab, top=view.scrollTop; tab=t;
  if(S.event) return eventScreen();
  screen('');document.body.classList.remove('session');
  $('nav').innerHTML=Object.entries(TABS).map(([k,v])=>`<button data-t="${k}" class="${k===t?'on':''}">${v[0]}${k==='book'&&S.leads.length?` <b>${S.leads.length}</b>`:''}</button>`).join('');
  $('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.t));
  TABS[t][1](); if(same)view.scrollTop=top; save();
}
const on=(attr,fn)=>view.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>fn(b.dataset[attr]));

/* ---------- clients ---------- */
function newLead(short){
  const d=pick(short?DESIGNS.filter(x=>x.len===1):DESIGNS), part=Math.random()*PARTS.length|0;
  const fair=Math.round(d.base*PARTS[part].fee*(.45+rating()*.12)/5)*5;
  return {id:S.nid++,name:pick(NAMES),d:d.id,part,nerve:Math.random()*3|0,tone:pick(TONES),place:Math.random()*PLACES.length|0,
    fair,budget:Math.round(fair*rnd(.9,1.45)*(S.own.lounge?1.12:1)/5)*5,left:2,src:pick(SOURCES)};
}
const NERVE=[{n:'Calm, already has tattoos.',m:.75},{n:'A bit nervous.',m:1.1},{n:'First tattoo, very nervous.',m:1.4}];
const forSession=l=>({name:l.name,d:design(l.d),part:PARTS[l.part],nerve:NERVE[l.nerve],tone:l.tone,place:PLACES[l.place]});
const wants=l=>`${design(l.d).name.toLowerCase()} on the ${PARTS[l.part].name}`;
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
  view.innerHTML=`<h1>Bookings</h1>
  <div class="card"><h2>Requests</h2>${S.leads.length?S.leads.map(l=>`<div class="item"><canvas class="pic" data-pic="${l.d}"></canvas><div><b>${l.name}</b> ${l.src}. Wants a ${wants(l)}.<div class="muted">${STYLES[design(l.d).style]} · ${design(l.d).len*2} hours · ${l.left>1?'waits until tomorrow':'last day to reply'}</div></div><button data-l="${l.id}">Reply</button></div>`).join(''):'<div class="muted">No one is waiting for a reply. New requests come in each morning; marketing brings more.</div>'}
  ${S.help.desk&&S.leads.length?'<button id="auto">Let the receptionist book them</button>':''}</div>
  <div class="card"><h2>Get more clients</h2>
  <div class="muted">${S.fol.toLocaleString('en-US')} followers · ${S.count} reviews. Both bring in requests.</div>
  ${ADS.map(a=>`<div class="item"><div><b>${a.name}</b><div class="muted">${a.desc}</div></div><button data-ad="${a.id}" ${S.ads[a.id]||S.cash<a.cost?'disabled':''}>${S.ads[a.id]?`${S.ads[a.id]} day${S.ads[a.id]>1?'s':''} left`:usd(a.cost)}</button></div>`).join('')}</div>
  <div class="card"><h2>Portfolio</h2>${S.folio.length?`<div class="muted">Post a piece during a free slot (Today tab) to gain followers.</div><div class="folio">${S.folio.map(f=>`<div><img alt="Your ${f.name}" src="${f.img}"><span class="stars">${starStr(f.stars)}</span><div class="muted">${f.posted?'Posted':'Not posted'}</div></div>`).join('')}</div>`:'<div class="muted">Pieces you tattoo by hand appear here.</div>'}</div>
  <div class="card"><h2>Latest reviews</h2>${S.reviews.slice(0,6).map(r=>`<div class="item"><div><span class="stars">${starStr(r.stars)}</span> ${r.name}<div class="muted">“${r.text}” Tattooed by ${r.by==='You'?'you':r.by}</div></div></div>`).join('')||'<div class="muted">No reviews yet.</div>'}</div>`;
  view.querySelectorAll('[data-pic]').forEach(c=>thumb(c,design(c.dataset.pic)));
  on('l',id=>replyTo(S.leads.find(l=>l.id==id)));
  on('ad',id=>{const a=ADS.find(x=>x.id===id);money(-a.cost,'Marketing');S.ads[id]=a.days;show();});
  if($('auto'))$('auto').onclick=()=>{autoBook();show();};
}
function autoBook(){
  let n=0;
  for(const l of [...S.leads]){
    const d=design(l.d);
    const best=artists().map(a=>({a,t:openTimes(a.id,d.len)[0]})).filter(x=>x.t).sort((x,y)=>skillOf(y.a,d.style)-skillOf(x.a,d.style)-(y.t[0]-x.t[0])*8)[0];
    if(!best)continue;
    if(Math.random()<acceptChance(l,l.fair,true,best.t[0]-S.day)){book(l,best.a.id,best.t[0],best.t[1],l.fair,true);n++;}
    else S.leads=S.leads.filter(x=>x!==l);
  }
  S.log=[`The receptionist booked ${n} client${n===1?'':'s'}.`];
}
function replyTo(l){
  const d=design(l.d); let who=artists().sort((a,b)=>skillOf(b,d.style)-skillOf(a,d.style))[0].id, when=null, dep=true, price=l.counter||l.fair;
  (function draw(note){
    if(when&&!isFree(who,when[0],when[1],d.len))when=null;
    if(!when)when=openTimes(who,d.len)[0]||null;
    const days=[0,1,2,3].map(i=>S.day+i), max=Math.round(l.fair*1.8/5)*5;
    screen(`<h2>Reply to ${l.name}</h2>
    <div class="row" style="align-items:center"><canvas class="pic" style="flex:none"></canvas><div>“Hi, I ${l.src}. I’d love a ${wants(l)}.”<div class="muted">${NERVE[l.nerve].n}</div></div></div>
    <div class="card"><div>Artist</div><div class="row" style="flex-wrap:wrap">${artists().map(a=>`<button data-a="${a.id}" style="min-width:29%" class="${a.id===who?'on':''}">${a.name}<div class="muted">${STYLES[d.style]} ${Math.round(skillOf(a,d.style))}</div></button>`).join('')}</div></div>
    <div class="card"><div>Time (${d.len*2} hours)</div><div class="times">${days.map(day=>`<span>${dayName(day)}</span>`+TIMES.map((t,s)=>`<button data-w="${day},${s}" class="${when&&when[0]===day&&when[1]===s?'on':''}" ${(day===S.day&&s<S.slot)||!isFree(who,day,s,d.len)?'disabled':''}>${t}</button>`).join('')).join('')}</div></div>
    <div class="card"><div>Quote: <b id="q"></b> <span class="muted">going rate ${usd(l.fair)}</span></div>
      <input type="range" id="price" aria-label="Quote" min="${Math.round(l.fair*.5/5)*5}" max="${max}" step="5" value="${price}">
      <label class="check"><input type="checkbox" id="dep" ${dep?'checked':''}><span>Ask for a 20% deposit<br><span class="muted">Slightly harder sell, far fewer no-shows</span></span></label>
      <div id="read"></div></div>
    <div id="msg">${note||''}</div>
    <button class="primary" id="ok" ${when?'':'disabled'}>${when?'Send offer':'No free time in the next 4 days'}</button>
    <div class="row"><button id="back">Back</button><button id="no">Decline request</button></div>`);
    thumb(view.querySelector('.pic'),d);
    const read=()=>{price=+$('price').value;dep=$('dep').checked;$('q').textContent=usd(price);
      const p=acceptChance(l,price,dep,when?when[0]-S.day:0);$('read').innerHTML=p>.75?'<span class="good">They will probably say yes.</span>':p>.4?'Could go either way.':'<span class="bad">They will probably say no.</span>';};
    $('price').oninput=$('dep').onchange=read;read();
    on('a',v=>{who=+v;draw();});on('w',v=>{when=v.split(',').map(Number);draw();});
    $('back').onclick=()=>show();$('no').onclick=()=>{S.leads=S.leads.filter(x=>x!==l);show();};
    $('ok').onclick=()=>{
      if((l.counter&&price<=l.counter)||Math.random()<acceptChance(l,price,dep,when[0]-S.day)){book(l,who,when[0],when[1],price,dep);show('book');return;}
      if(!l.counter&&l.budget>=l.fair*.7&&Math.random()<.7){l.counter=Math.round(Math.min(price-5,l.budget*.92)/5)*5;const o=l.counter;price=o;save();draw(`${l.name}: “That is a bit much. Could you do ${usd(o)}?”`);return;}
      S.leads=S.leads.filter(x=>x!==l);save();
      screen(`<h2>${l.name} said no</h2><div>“Thanks, but I’ll look somewhere else.”</div><button class="primary" id="ok">Back to bookings</button>`);$('ok').onclick=()=>show('book');
    };
  })(l.counter?`They asked for ${usd(l.counter)}.`:'');
}

/* ---------- today ---------- */
function tabToday(){
  const mine=apptAt(0,S.day,S.slot), working=mine&&mine.slot<S.slot, g=GOALS[S.goal], w=S.walkin;
  const free=artists().filter(a=>isFree(a.id,S.day,S.slot));
  const cell=(a,s)=>{const p=apptAt(a.id,S.day,s);return `<div class="${s===S.slot?'now ':''}${p?(s<S.slot?'dn':'bk'):''}">${p?p.lead.name:'–'}</div>`;};
  const post=S.folio.some(f=>!f.posted);
  view.innerHTML=`<h1>${TIMES[S.slot]}, ${dayName(S.day)}</h1>
  ${S.log.length?`<div class="card">${S.log.map(x=>`<div>${x}</div>`).join('')}</div>`:''}
  <div class="sched" style="grid-template-columns:1.1fr repeat(4,1fr)"><div class="h"></div>${TIMES.map(t=>`<div class="h">${t}</div>`).join('')}${artists().map(a=>`<div class="nm">${a.name}</div>${TIMES.map((t,s)=>cell(a,s)).join('')}`).join('')}</div>
  ${w?`<div class="card"><h2>Walk-in: ${w.name}</h2><div>Wants a ${wants(w)} right now and will pay ${usd(w.fair)}.</div><div class="row" style="flex-wrap:wrap">${free.map(a=>`<button data-walk="${a.id}" style="min-width:29%">${a.name}<div class="muted">${STYLES[design(w.d).style]} ${Math.round(skillOf(a,design(w.d).style))}</div></button>`).join('')}<button data-walk="no" style="min-width:29%">Turn away</button></div></div>`:''}
  <div class="card"><h2>Your next two hours</h2>${working?`<div>You are still working on ${mine.lead.name}.</div><button class="primary" id="go">Continue</button>`
   :mine?`<div>${mine.lead.name} is booked for a ${wants(mine.lead)}, ${usd(mine.price)}.</div><button class="primary" id="hand">Tattoo by hand</button><button id="quick">Skip the tattooing (skill ${Math.round(S.my*100)})</button><div class="muted">Tattooing by hand well raises your skill score and adds to your portfolio.</div>`
   :`<div class="muted">No client booked. Choose what to do.</div>
    <button data-do="clean">Clean the shop <span class="muted">(${Math.round(S.clean)}% clean)</span></button>
    <button data-do="post" ${post?'':'disabled'}>Post your best new piece online</button>
    ${S.staff.length?'<button data-do="mentor">Coach your artists</button>':''}
    <button data-do="street">Hand out cards on the street</button>
    <button data-do="wait">Just wait</button>`}</div>
  ${g?`<div class="card"><div class="muted">Next goal, pays ${usd(g.pay)}</div><b>${g.t}</b></div>`:''}`;
  on('walk',v=>{if(v!=='no'){S.appts.push({id:S.nid++,lead:w,artist:+v,day:S.day,slot:S.slot,len:1,price:w.fair,dep:0,noshow:false});}S.walkin=null;S.log=[];show();});
  on('do',v=>runSlot(v));
  if($('go'))$('go').onclick=()=>runSlot();
  if($('hand'))$('hand').onclick=()=>{
    if(mine.noshow)return runSlot();
    startSession(forSession(mine.lead),mine.price,r=>runSlot(null,r));
  };
  if($('quick'))$('quick').onclick=()=>runSlot();
}
function useStock(items){
  let extra=0;
  for(const i of items){if(S.stock[i]>0)S.stock[i]--;else{money(-15,'Supplies');extra+=15;}}
  if(extra)S.log.push(`<span class="bad">Out of stock. Emergency supplies cost ${usd(extra)}.</span>`);
}
function finish(p,a,r){
  const l=p.lead;
  if(p.noshow){S.log.push(`<span class="bad">${l.name} did not show up${p.dep?`. You keep the ${usd(p.dep)} deposit`:''}.</span>`);return;}
  const steps=r?r.steps:null;
  useStock(steps?[steps.includes('needle')&&'needle',(steps.includes('gloves')||steps.includes('barrier'))&&'ppe',steps.includes('caps')&&'ink'].filter(Boolean):['needle','ppe','ink']);
  if(!r){
    const q=a.id===0?S.my*.95+rnd(-.08,.08):.3+a.skill[design(l.d).style]*.006+(a.morale-60)/500+rnd(-.1,.1);
    const infected=Math.random()<Math.max(0,(55-S.clean)/180), stars=starsFor(q+(S.clean-60)/800,infected);
    r={q,infected,stars,text:infected?'It got infected. Do not go here.':pick([['Awful. I am getting it covered up.'],['Not what I hoped for.','Shaky lines.'],['It’s fine.','Decent, nothing special.'],['Really nice work.','Healed well, happy with it.'],['Absolutely perfect.','Best tattoo I have.']][stars-1])};
  }else S.my=clamp(S.my*.75+r.q*.25);
  const paid=(r.stars===1?Math.round(p.price*.4):p.price)-p.dep, tip=r.stars>=4?Math.round(p.price*(r.stars===5?.2:.1)):0;
  money(paid,'Tattoos');if(tip)money(tip,'Tips');
  if(r.infected)money(-120,'Refunds');
  if(a.id!==0){money(-Math.round(p.price*a.cut),'Artist pay');a.worked=(a.worked||0)+p.len;const k=design(l.d).style;a.skill[k]=clamp(a.skill[k]+.5,0,98);}
  S.done++;S.clean=clamp(S.clean-(S.own.auto?2.5:5),0,100);
  S.fol+=Math.max(0,r.stars-2)*4;
  if(r.stars!==3||Math.random()<.5){S.count++;S.reviews.unshift({name:l.name,stars:r.stars,text:r.text,by:a.name});S.reviews.length=Math.min(S.reviews.length,30);}
  if(r.img){S.folio.unshift({img:r.img,name:design(l.d).name,stars:r.stars,q:r.q});S.folio.length=Math.min(S.folio.length,9);}
  S.log.push(`${a.name} finished ${l.name}’s ${design(l.d).name.toLowerCase()}. <span class="stars">${starStr(r.stars)}</span> ${usd(p.price)}${tip?` + ${usd(tip)} tip`:''}`);
}
function runSlot(activity,result){
  S.log=[];
  for(const a of artists()){const p=apptAt(a.id,S.day,S.slot);if(p&&p.slot===S.slot)finish(p,a,a.id===0?result:null);}
  if(activity==='clean'){S.clean=clamp(S.clean+35,0,100);S.log.push('You scrubbed the shop down.');}
  if(activity==='post'){const f=S.folio.filter(x=>!x.posted).sort((a,b)=>b.q-a.q)[0];f.posted=true;const n=Math.round((10+S.fol*.06)*Math.pow(f.stars/3,2)*rnd(.7,1.4));S.fol+=n;S.log.push(`You posted your ${f.name.toLowerCase()}: ${n} new followers.`);}
  if(activity==='mentor'){S.staff.forEach(a=>{for(const k in a.skill)a.skill[k]=clamp(a.skill[k]+1.5,0,98);a.morale=clamp(a.morale+5,0,100);});S.log.push('You coached the team. Skills and morale went up.');}
  if(activity==='street'){const hit=Math.random()<.55;S.fol+=6;if(hit)S.leads.push(newLead());S.log.push(hit?'Someone took a card and sent a request.':'A few people took cards. No request yet.');}
  S.walkin=null;S.slot++;
  if(S.slot>3)return closeDay();
  rollWalkin();checkGoal();show('today');
}
function rollWalkin(){
  const p=prem().walk+(S.own.sign?.15:0)+(S.ads.flyers?.25:0)+(rating()-3.5)*.05;
  S.walkin=artists().some(a=>isFree(a.id,S.day,S.slot))&&Math.random()<p?newLead(true):null;
}
function checkGoal(){const g=GOALS[S.goal];if(g&&g.ok(S)){money(g.pay,'Goals');S.log.push(`<span class="good">Goal reached: ${g.t}. You earned ${usd(g.pay)}.</span>`);S.goal++;}}

/* ---------- end of day ---------- */
function closeDay(){
  S.slot=4; const today=S.log; // past the last slot: nothing left today
  for(const h of HELP)if(S.help[h.id])money(-h.wage,'Wages');
  money(-LIVING,'Your living costs');
  if(S.help.cleaner)S.clean=clamp(S.clean+30,0,100);
  if(S.loan>0){const pay=Math.min(115,S.loan);S.loan-=pay;money(-pay,'Loan');}
  if(S.day%7===0)money(-prem().rent,'Rent');
  for(const a of [...S.staff]){
    const w=a.worked||0;a.worked=0;
    a.morale=clamp(a.morale+(w===0?-2:w<=3?2:S.own.lounge?-3:-6),0,100);
    if(a.morale<15){S.staff=S.staff.filter(x=>x!==a);today.push(`<span class="bad">${a.name} quit. Their bookings need a new artist.</span>`);dropBookings(a.id);}
  }
  const led=S.led[S.day]||{}, net=Object.values(led).reduce((a,b)=>a+b,0);
  // roll over to tomorrow before showing the report, so a reload cannot repeat the bills
  S.day++;S.slot=0;S.log=[];S.appts=S.appts.filter(a=>a.day>=S.day);
  for(const d in S.led)if(d<S.day-14)delete S.led[d];
  for(const k in S.coming)S.stock[k]+=S.coming[k];S.coming={};
  if(S.help.desk)for(const k in STOCK)if(S.stock[k]<8){money(-STOCK[k].cost,'Supplies');S.coming[k]=10;}
  S.leads.forEach(l=>l.left--);const lost=S.leads.filter(l=>l.left<=0).length;S.leads=S.leads.filter(l=>l.left>0);
  // Demand: reviews matter most, then followers, ads and each artist's own regulars.
  let n=.8+Math.max(0,rating()-2.5)*(.7+Math.min(1,S.count/40))+Math.sqrt(S.fol)/14+(S.ads.online?2:0)+S.staff.length*.6;
  if(S.ads.expo){n+=rating()*1.2;S.fol+=Math.round(60*rating());}
  for(const k in S.ads)if(--S.ads[k]<=0)delete S.ads[k];
  n=Math.floor(n+Math.random());for(let i=0;i<n&&S.leads.length<14;i++)S.leads.push(newLead());
  if(S.day%3===1||!S.cands.length)newCands();
  const broke=S.cash<OVERDRAFT;
  if(!broke){checkGoal();rollWalkin();S.event=Math.random()<.3&&S.day>3?pickEvent():null;}
  if(broke){const d=S.done;S=null;try{localStorage.removeItem(KEY);}catch(e){}S=fresh();begin();
    screen(`<h1>The bank closed your account</h1><div>You went past the ${usd(OVERDRAFT)} overdraft after ${d} tattoos.</div><button class="primary" id="ok">Open a new shop</button>`);$('ok').onclick=()=>show('today');return;}
  save();
  screen(`<h1>Closed for the day</h1>${today.length?`<div class="card">${today.map(x=>`<div>${x}</div>`).join('')}</div>`:''}
  <div class="card"><table>${Object.entries(led).map(([k,v])=>`<tr><td>${k}</td><td>${usd(v)}</td></tr>`).join('')}<tr><td><b>Today’s result</b></td><td><b class="${net<0?'bad':'good'}">${usd(net)}</b></td></tr></table></div>
  <div class="muted">${n} new request${n===1?'':'s'} for tomorrow.${lost?` ${lost} gave up waiting for a reply.`:''} Rent of ${usd(prem().rent)} is due ${(S.day-1)%7===6?'tomorrow evening':'Sunday evening'}.</div>
  <button class="primary" id="ok">Start ${dayName(S.day)}</button>`);
  $('ok').onclick=()=>show('today');
}
// Bookings of an artist who leaves go back to the request list, deposit refunded.
function dropBookings(id){
  for(const p of S.appts.filter(a=>a.artist===id&&(a.day>S.day||(a.day===S.day&&a.slot>=S.slot)))){if(p.dep)money(-p.dep,'Refunds');p.lead.left=2;S.leads.push(p.lead);}
  S.appts=S.appts.filter(a=>a.artist!==id);
}

/* ---------- events ---------- */
function pickEvent(){
  const o=['inspect','leak','press'];if(S.staff.length)o.push('raise','raise');
  const k=pick(o);return k==='raise'?{k,id:pick(S.staff).id}:{k};
}
function eventScreen(){
  const e=S.event, a=e.id&&artist(e.id); let t,b,c;
  if(e.k==='inspect'){const ok=S.clean>=60;t='Health inspection';
    b=ok?`The inspector found the shop ${Math.round(S.clean)}% clean and signed you off. Word gets around: 25 new followers.`:`The inspector found the shop only ${Math.round(S.clean)}% clean. You are fined $300. Keep it above 60%.`;
    c=[['OK',()=>ok?S.fol+=25:money(-300,'Fines')]];}
  else if(e.k==='leak'){t='The sink is leaking';b='A plumber wants $140. If you leave it, the shop gets filthy.';c=[['Pay $140',()=>money(-140,'Repairs')],['Leave it',()=>S.clean=clamp(S.clean-40,0,100)]];}
  else if(e.k==='press'){t='A local blog wants to feature you';b='They ask for a $90 sponsorship. You would gain followers, more if your reviews are good.';c=[['Pay $90',()=>{money(-90,'Marketing');S.fol+=Math.round(rating()*35);}],['No thanks',()=>{}]];}
  else if(a){t=`${a.name} wants a bigger cut`;b=`They take ${Math.round(a.cut*100)}% of each tattoo and ask for ${Math.round(a.cut*100)+5}%.`;c=[['Agree',()=>{a.cut+=.05;a.morale=clamp(a.morale+20,0,100);}],['Refuse',()=>a.morale=clamp(a.morale-25,0,100)]];}
  else{S.event=null;return show();}
  screen(`<h1>${t}</h1><div>${b}</div>${c.map((x,i)=>`<button data-c="${i}" class="${i?'':'primary'}">${x[0]}</button>`).join('')}`);
  on('c',i=>{c[i][1]();S.event=null;show('today');});
}

/* ---------- team ---------- */
function newArtist(){
  const base=rnd(38,58)+(rating()-3)*7, main=pick(Object.keys(STYLES)), skill={};
  for(const k in STYLES)skill[k]=Math.round(clamp(base+(k===main?18:0)+rnd(-10,8),20,92));
  const top=Math.max(...Object.values(skill)), used=[...S.staff,...S.cands].map(a=>a.name);
  return {id:S.nid++,name:pick(ARTISTS.filter(n=>!used.includes(n))),skill,cut:Math.round((.3+top/400)*20)/20,morale:75};
}
function newCands(){S.cands=[];for(let i=0;i<3;i++)S.cands.push(newArtist());} // one at a time so names never repeat
const skills=a=>Object.entries(a.skill).map(([k,v])=>`${STYLES[k]} ${Math.round(v)}`).join(' · ');
function tabTeam(){
  const full=S.staff.length+1>=S.chairs;
  view.innerHTML=`<h1>Team</h1>
  <div class="card"><h2>Artists</h2><div class="item"><div><b>You</b><div class="muted">Skill ${Math.round(S.my*100)}, from your recent hands-on tattoos</div></div></div>
  ${S.staff.map(a=>`<div class="item"><div><b>${a.name}</b> <span class="muted">takes ${Math.round(a.cut*100)}%</span><div class="muted">${skills(a)}</div><div class="${a.morale<35?'bad':'muted'}">Morale ${Math.round(a.morale)}%${a.morale<35?', may quit soon':''}</div></div><button data-fire="${a.id}">Let go</button></div>`).join('')}
  <div class="muted">More than 3 slots of work a day wears artists down. A chair is needed for each one.</div></div>
  <div class="card"><h2>Looking for work</h2>${full?`<div class="muted">All ${S.chairs} chair${S.chairs>1?'s are':' is'} taken. Buy another in the Shop tab to hire.</div>`:''}
  ${S.cands.map(a=>`<div class="item"><div><b>${a.name}</b> <span class="muted">wants ${Math.round(a.cut*100)}% of each tattoo</span><div class="muted">${skills(a)}</div></div><button data-hire="${a.id}" ${full?'disabled':''}>Hire</button></div>`).join('')||'<div class="muted">New applicants come every few days.</div>'}</div>
  <div class="card"><h2>Support staff</h2>${HELP.map(h=>`<div class="item"><div><b>${h.name}</b> <span class="muted">${usd(h.wage)} a day</span><div class="muted">${h.desc}</div></div><button data-help="${h.id}">${S.help[h.id]?'Let go':'Hire'}</button></div>`).join('')}</div>`;
  on('hire',id=>{const a=S.cands.find(x=>x.id==id);S.cands=S.cands.filter(x=>x!==a);S.staff.push(a);checkGoal();show();});
  on('help',id=>{S.help[id]=!S.help[id];show();});
  view.querySelectorAll('[data-fire]').forEach(b=>b.onclick=()=>{ // second tap confirms
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Sure?';return;}
    const id=+b.dataset.fire;S.staff=S.staff.filter(a=>a.id!==id);dropBookings(id);show();});
}

/* ---------- shop ---------- */
function tabShop(){
  const p=prem(), nx=PLACES_TO_RENT[S.prem+1], chairCost=400+S.chairs*200;
  view.innerHTML=`<h1>${p.name}</h1>
  <div class="card"><div class="item"><div>Cleanliness<div class="bar"><i style="width:${S.clean}%;background:${S.clean<60?'#d0503f':'#6fae6f'}"></i></div><div class="muted">${Math.round(S.clean)}%. Inspectors want 60% or more; dirty shops cause infections.</div></div></div>
  <div class="item"><div><b>Chairs: ${S.chairs} of ${p.chairs}</b><div class="muted">One per artist, including you.</div></div><button id="chair" ${S.chairs>=p.chairs||S.cash<chairCost?'disabled':''}>${S.chairs>=p.chairs?'Full':usd(chairCost)}</button></div>
  ${nx?`<div class="item"><div><b>Move to a ${nx.name.toLowerCase()}</b><div class="muted">Room for ${nx.chairs} chairs, more walk-ins. Rent ${usd(nx.rent)} a week instead of ${usd(p.rent)}.</div></div><button id="move" ${S.cash<nx.move?'disabled':''}>${usd(nx.move)}</button></div>`:''}</div>
  <div class="card"><h2>Supplies</h2><div class="muted">Each tattoo uses one of each. Boxes of 10 arrive the next morning.</div>
  ${Object.entries(STOCK).map(([k,v])=>`<div class="item"><div><b>${v.name}</b><div class="${S.stock[k]<4?'bad':'muted'}">${S.stock[k]} left${S.coming[k]?`, ${S.coming[k]} arriving`:''}</div></div><button data-buy="${k}" ${S.cash<v.cost?'disabled':''}>${usd(v.cost)}</button></div>`).join('')}</div>
  <div class="card"><h2>Equipment</h2>${UPGRADES.map(u=>`<div class="item"><div><b>${u.name}</b><div class="muted">${u.desc}</div></div><button data-u="${u.id}" ${S.own[u.id]||S.cash<u.cost?'disabled':''}>${S.own[u.id]?'Owned':usd(u.cost)}</button></div>`).join('')}</div>`;
  $('chair').onclick=()=>{money(-chairCost,'Equipment');S.chairs++;show();};
  if($('move'))$('move').onclick=()=>{money(-nx.move,'Moving');S.prem++;checkGoal();show();};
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
  <div class="muted">${S.done} tattoos finished so far.</div><button id="reset">Start over with a new shop</button>`;
  if($('loan'))$('loan').onclick=()=>{money(2000,'Loan');S.loan=2300;show();};
  $('reset').onclick=e=>{if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent='Tap again to erase this shop';return;}S=fresh();begin();show('today');};
}

/* ---------- start ---------- */
function begin(){
  for(let i=0;i<3;i++)S.leads.push(newLead());
  newCands();S.log=['Welcome to your studio. Three people have written in: answer them in Bookings.'];S.walkin=newLead(true);
}
if(!S){S=fresh();begin();}
show('today');
