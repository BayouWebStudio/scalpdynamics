'use strict';
/* Getting ready for a client: what they asked for, the tray you pack and the stencil you print.
   world.js decides where on the floor each job is done; tattoo.js scores the result.
   A client's `prep` is {heard, tray:{needle,col,cream}, stencil}. `S.wiped` and `S.washed` are the chair and your hands. */
const NEEDLES=[
  {n:'Fine',tip:3,style:'fine',w:.7,tol:.85,pain:.85,d:'Thin and gentle. Shows every wobble.'},
  {n:'Medium',tip:7,style:'black',w:1.05,tol:1,pain:1,d:'Solid all-round line.'},
  {n:'Bold',tip:14,style:'trad',w:1.6,tol:1.15,pain:1.25,d:'Thick and forgiving. Hurts more.'}];
const CLUES={fine:['Keep it thin and delicate, please.','I want it subtle, barely-there lines.'],black:['Clean, solid lines. Not too heavy.','Something in between, crisp but not chunky.'],trad:['Old-school, with nice thick outlines.','Make the outline chunky so it lasts.']};
const SIZES=[{n:'Small',k:.74,ask:['Keep it small, I want it discreet.','Something little.']},{n:'Medium',k:.87,ask:['About the size of my palm.','Not tiny, not huge.']},{n:'Large',k:1,ask:['Go big, I want people to see it.','As big as you can fit.']}];

const Prep=(()=>{
const styleOf=l=>FINISH[design(l.d).style]?design(l.d).style:'black';
const sizeOf=l=>(l.id*5+l.name.length)%3, needleOf=l=>NEEDLES.findIndex(n=>n.style===styleOf(l));
const words=l=>{const st=styleOf(l),v=l.id%2;return `${CLUES[st][v]} ${FINISH[st].ask(COLOURS[colOf(l)].n)} ${SIZES[sizeOf(l)].ask[v]}`;};
const ready=q=>!!(q&&q.tray&&q.stencil);

/* how well the kit matches the order, 0 to 1 each */
function match(l,q){return {needle:[1,.55,.15][Math.abs(q.tray.needle-needleOf(l))],colour:q.tray.col===colOf(l)?1:.2,size:[1,.5,.1][Math.abs(q.stencil-sizeOf(l))]};}
// what skipping the hygiene costs: the chance of an infection it adds
const risk=q=>(q.washed?0:.16)+(q.wiped?0:.14);

function order(c,done){ // the one time they explain it all
  const l=c.lead;c.prep=c.prep||{};c.prep.heard=true;
  sheet(`<div class="row" style="align-items:center"><canvas class="pic"></canvas><div><h2>${l.name} explains</h2><div class="muted">${design(l.d).name}, on the ${PARTS[l.part].name}</div></div></div>
  <div class="quote">“${words(l)}”</div><div class="muted">Remember this. You pack the tray and print the stencil from memory. ${NERVE[l.nerve].n}</div>
  <button class="primary" id="got">Got it</button>`,b=>{thumb(b.querySelector('.pic'),design(l.d),colour(l));b.querySelector('#got').onclick=()=>{closeSheet();done&&done();};});
}
const again=l=>`<button data-ask="1">Ask ${l.name} again<div class="muted">They lose some patience</div></button><div class="quote" id="told" hidden>“${words(l)}”</div>`;
const askAgain=(c,b)=>on('ask',()=>{c.left=S.tut<4?c.left:Math.max(.08,c.left-.15);b.querySelector('#told').hidden=false;b.querySelector('[data-ask]').hidden=true;Sound.pop();},b);

function tray(c,done){
  const l=c.lead,old=c.prep.tray||{};let needle=old.needle??-1,col=old.col??-1,cream=!!old.cream;
  const out=['needle','ink','ppe'].filter(k=>S.stock[k]<1).map(k=>STOCK[k].name.toLowerCase());
  sheet(`<h2>Pack the tray for ${l.name}</h2>${out.length?`<div class="bad">Out of ${out.join(' and ')}. Buying from the corner shop costs $15 each.</div>`:''}
  <div>Needle</div><div class="row">${NEEDLES.map((n,i)=>`<button data-n="${i}"><svg viewBox="0 0 60 16" width="60" height="16" aria-hidden="true"><path d="M4 10 Q18 2 30 8 T56 7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${[1.3,3,6][i]}"/></svg><br>${n.n}</button>`).join('')}</div>
  <div>Ink <span class="muted" id="inkName"></span></div><div class="row">${COLOURS.map((k,i)=>`<button class="swatch" data-k="${i}" aria-label="${k.n}"><i style="background:${k.c}"></i></button>`).join('')}</div>
  <button id="cream"></button>${again(l)}<button class="primary" id="take">Take the tray</button>`,b=>{
    const upd=()=>{b.querySelectorAll('[data-n]').forEach(e=>e.classList.toggle('on',+e.dataset.n===needle));b.querySelectorAll('[data-k]').forEach(e=>e.classList.toggle('on',+e.dataset.k===col));
      b.querySelector('#inkName').textContent=col<0?'':COLOURS[col].n;const q=b.querySelector('#cream');q.classList.toggle('on',cream);q.innerHTML=`Numbing cream: ${cream?'yes, $12':'no'}<div class="muted">Pain builds much slower, but the ink takes slower too</div>`;b.querySelector('#take').disabled=needle<0||col<0;};
    on('n',v=>{needle=+v;upd();},b);on('k',v=>{col=+v;upd();},b);b.querySelector('#cream').onclick=()=>{cream=!cream;upd();};askAgain(c,b);upd();
    b.querySelector('#take').onclick=()=>{c.prep.tray={needle,col,cream};closeSheet();done();};});
}

// a design drawn as a purple stencil on tracing paper, at the size it would be printed
function paper(cv,d,k){cv.width=cv.height=200;const g=cv.getContext('2d');g.fillStyle='#f4efe2';g.fillRect(0,0,200,200);g.translate(100,100);g.scale(k*.92,k*.92);g.translate(-100,-100);g.strokeStyle='#5b3fa8';g.lineWidth=4/k;g.lineCap=g.lineJoin='round';d.line.forEach(p=>g.stroke(new Path2D(p)));}
function stencil(c,done){
  const l=c.lead,d=design(l.d),all=[...DESIGNS,...S.custom.filter(x=>!x.gone)].filter(x=>x.id!==d.id),pool=[d];
  for(let i=0;pool.length<Math.min(4,all.length+1);i++)pool.push(all.splice((l.id*3+i*5)%all.length,1)[0]);
  const sheets=pool.map((x,i)=>[(l.id*7+i*3)%4,x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);let pick=null,size=c.prep.stencil??-1;
  sheet(`<h2>Print ${l.name}’s stencil</h2><div>Which drawing?</div><div class="row papers">${sheets.map((x,i)=>`<button data-d="${i}" aria-label="${esc(x.name)}"><canvas></canvas></button>`).join('')}</div>
  <div>How big?</div><div class="row papers">${SIZES.map((z,i)=>`<button data-z="${i}"><canvas></canvas>${z.n}</button>`).join('')}</div>${again(l)}
  <button class="primary" id="print">Print it</button>`,b=>{
    b.querySelectorAll('[data-d] canvas').forEach((q,i)=>paper(q,sheets[i],1));
    const upd=()=>{b.querySelectorAll('[data-d]').forEach(e=>e.classList.toggle('on',sheets[+e.dataset.d]===pick));b.querySelectorAll('[data-z]').forEach((e,i)=>{e.classList.toggle('on',i===size);paper(e.firstElementChild,pick||{line:['M40 40 L160 40 L160 160 L40 160 Z']},[.42,.66,.95][i]);});b.querySelector('#print').disabled=!pick||size<0;};
    on('d',v=>{pick=sheets[+v];upd();},b);on('z',v=>{size=+v;upd();},b);askAgain(c,b);upd();
    b.querySelector('#print').onclick=()=>{
      if(pick!==d){c.left=S.tut<4?c.left:Math.max(.08,c.left-.2);Sound.bad();toast(`<span class="bad">${l.name}: “That’s not what I asked for!” Print it again.</span>`);pick=null;upd();return;}
      c.prep.stencil=size;closeSheet();done();};});
}
// an apprentice does the same, and now and then gets it wrong
const packFor=l=>{const slip=Math.random()<.12;return{needle:needleOf(l),col:slip?(colOf(l)+1)%COLOURS.length:colOf(l),cream:false,slip};};

const tick=(ok,good,bad)=>`<div class="${ok?'good':'bad'}">${ok?good:bad}</div>`;
// a last look at the station before the needle comes out
const summary=q=>`<div class="card"><div class="kit"><i style="background:${COLOURS[q.tray.col].c}"></i><div>${NEEDLES[q.tray.needle].n} needle, ${COLOURS[q.tray.col].n} ink, ${SIZES[q.stencil].n.toLowerCase()} stencil${q.tray.cream?', numbing cream':''}</div></div>${tick(q.wiped,'The chair is clean and wrapped','They are sitting on a used chair: infection risk')}${tick(q.washed,'Your hands are clean','You have not washed your hands: infection risk')}</div>`;
return {sizeOf,needleOf,match,risk,ready,order,tray,stencil,packFor,summary};
})();
