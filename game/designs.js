'use strict';
/* Your own flash: turn a picture into a traceable stencil, or draw one by hand. */
const Designer=(()=>{
const N=180; // working grid; the finished design lives in a 200x200 box
const MAXLEN=3000, MAXCUSTOM=8;

/* ---------- picture -> lines and shaded areas ---------- */
function grey(img,crop,n){ // n x n luminance, transparent counts as white
  const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,n,n);
  const s=Math.min(n/crop.w,n/crop.h)*(crop.full?1:.96),w=crop.w*s,h=crop.h*s;g.drawImage(img,crop.x,crop.y,crop.w,crop.h,(n-w)/2,(n-h)/2,w,h);
  const d=g.getImageData(0,0,n,n).data,o=new Uint8Array(n*n);for(let i=0;i<o.length;i++)o[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
  return{o,x0:(n-w)/2,y0:(n-h)/2,s,w,h};
}
function otsu(a){const h=new Array(256).fill(0);for(const v of a)h[v]++;let sum=0;h.forEach((c,i)=>sum+=c*i);let b=0,wb=0,best=-1,t=128;for(let i=0;i<256;i++){wb+=h[i];if(!wb||wb===a.length)continue;b+=i*h[i];const mb=b/wb,mf=(sum-b)/(a.length-wb),v=wb*(a.length-wb)*(mb-mf)**2;if(v>best){best=v;t=i;}}return t;}
const near8=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
function grow(m,n,r,on){ // dilate (on=1) or erode (on=0) by a disc
  const o=m.slice();for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y*n+x]===on)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r&&x+i>=0&&y+j>=0&&x+i<n&&y+j<n)o[(y+j)*n+x+i]=on;return o;}
function despeck(m,n,min){const seen=new Uint8Array(n*n);for(let i=0;i<m.length;i++){if(!m[i]||seen[i])continue;const q=[i];seen[i]=1;for(let k=0;k<q.length;k++){const x=q[k]%n,y=q[k]/n|0;for(const[a,b]of near8){const u=x+a,v=y+b,j=v*n+u;if(u>=0&&v>=0&&u<n&&v<n&&m[j]&&!seen[j]){seen[j]=1;q.push(j);}}}if(q.length<min)for(const j of q)m[j]=0;}return m;}
function thin(m,n){ // Zhang-Suen skeleton
  const at=(x,y)=>x<0||y<0||x>=n||y>=n?0:m[y*n+x];let changed=true,guard=0;
  while(changed&&guard++<60){changed=false;for(let pass=0;pass<2;pass++){const kill=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++){if(!m[y*n+x])continue;const p=[at(x,y-1),at(x+1,y-1),at(x+1,y),at(x+1,y+1),at(x,y+1),at(x-1,y+1),at(x-1,y),at(x-1,y-1)];let b=0,a=0;for(let i=0;i<8;i++){b+=p[i];if(!p[i]&&p[(i+1)%8])a++;}
    if(b<2||b>6||a!==1)continue;if(pass===0?(p[0]*p[2]*p[4]||p[2]*p[4]*p[6]):(p[0]*p[2]*p[6]||p[0]*p[4]*p[6]))continue;kill.push(y*n+x);}for(const i of kill){m[i]=0;changed=true;}}}
  return m;}
function strokes(m,n){ // walk the skeleton from ends and junctions, then join pieces that continue each other
  const on4=(i,d)=>{const x=i%n+d[0],y=(i/n|0)+d[1];return x>=0&&y>=0&&x<n&&y<n&&m[y*n+x];};
  // drop stair-step corners so every ordinary point has exactly two neighbours
  for(let i=0;i<m.length;i++)if(m[i])for(const[a,b,c,d,e]of[[[0,-1],[1,0],[-1,1],[-1,0],[0,1]],[[1,0],[0,1],[-1,-1],[-1,0],[0,-1]],[[0,1],[-1,0],[1,-1],[1,0],[0,-1]],[[-1,0],[0,-1],[1,1],[1,0],[0,1]]])if(on4(i,a)&&on4(i,b)&&!on4(i,c)&&!on4(i,d)&&!on4(i,e)){m[i]=0;break;}
  const nb=i=>{const x=i%n,y=i/n|0,o=[];for(const[a,b]of near8){const u=x+a,v=y+b;if(u>=0&&v>=0&&u<n&&v<n&&m[v*n+u])o.push(v*n+u);}return o;};
  const on=[];m.forEach((v,i)=>v&&on.push(i));const node=new Set(on.filter(i=>nb(i).length!==2)), used=new Set(), key=(a,b)=>a<b?a*n*n+b:b*n*n+a;let out=[];
  const walk=(a,b)=>{const line=[a];let p=a,c=b;for(;;){used.add(key(p,c));line.push(c);if(node.has(c)||c===a)break;const nx=nb(c).find(q=>q!==p&&!used.has(key(c,q)));if(nx===undefined)break;p=c;c=nx;}out.push(line.map(i=>[i%n+.5,(i/n|0)+.5]));};
  for(const a of node)for(const b of nb(a))if(!used.has(key(a,b)))walk(a,b);
  for(const a of on)for(const b of nb(a))if(!node.has(a)&&!node.has(b)&&!used.has(key(a,b)))walk(a,b);
  // greedy joining: longest pieces first, always taking the straightest continuation
  const dir=(l,end)=>{const k=Math.min(7,l.length-1),[a,b]=end?[l[l.length-1-k],l[l.length-1]]:[l[k],l[0]],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/d,(b[1]-a[1])/d];};
  out=out.filter(l=>l.length>1);const closed=l=>l.length>8&&Math.hypot(l[0][0]-l[l.length-1][0],l[0][1]-l[l.length-1][1])<2.5;
  for(let go=true;go;){go=false;out.sort((a,b)=>b.length-a.length);
    outer:for(const l of out){if(closed(l))continue;for(const end of[1,0]){const e=end?l[l.length-1]:l[0],d=dir(l,end);let best=null,score=.2;
      for(const o of out){if(o===l)continue;for(const oe of[0,1]){const q=oe?o[o.length-1]:o[0];if(Math.hypot(q[0]-e[0],q[1]-e[1])>2.3)continue;const f=dir(o,oe),c=o.length<5?.5:-(d[0]*f[0]+d[1]*f[1]);if(c>score){score=c;best=[o,oe];}}}
      if(best){const[o,oe]=best,add=oe?o.slice().reverse():o;if(end)l.push(...add);else l.unshift(...add.slice().reverse());out.splice(out.indexOf(o),1);go=true;break outer;}}}}
  return out.filter(l=>l.length>6).map(l=>closed(l)?[...l,l[0]]:l);}
function outlines(m,n){ // closed borders of solid areas
  const next=new Map(),on=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&m[y*n+x],put=(a,b,c,d)=>{const k=b*(n+1)+a;(next.get(k)||next.set(k,[]).get(k)).push([c,d]);};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(on(x,y)){if(!on(x,y-1))put(x,y,x+1,y);if(!on(x+1,y))put(x+1,y,x+1,y+1);if(!on(x,y+1))put(x+1,y+1,x,y+1);if(!on(x-1,y))put(x,y+1,x,y);}
  const out=[];for(const[k,l]of next)while(l.length){const s=[k%(n+1),k/(n+1)|0],loop=[s];let c=l.pop();while(c[0]!==s[0]||c[1]!==s[1]){loop.push(c);const e=next.get(c[1]*(n+1)+c[0]);if(!e||!e.length)break;c=e.pop();}if(loop.length>12)out.push(loop);}return out;}
function smooth(p,closed,times=2){for(let t=0;t<times;t++)p=p.map((q,i)=>{if(!closed&&(i===0||i===p.length-1))return q;const a=p[(i-1+p.length)%p.length],b=p[(i+1)%p.length];return[(a[0]+2*q[0]+b[0])/4,(a[1]+2*q[1]+b[1])/4];});return p;}
function simplify(p,e){if(p.length<3)return p;const[a,b]=[p[0],p[p.length-1]],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);let m=0,k=0;for(let i=1;i<p.length-1;i++){const d=l<.01?Math.hypot(p[i][0]-a[0],p[i][1]-a[1]):Math.abs(dy*(p[i][0]-a[0])-dx*(p[i][1]-a[1]))/l;if(d>m){m=d;k=i;}}return m<=e?[a,b]:[...simplify(p.slice(0,k+1),e).slice(0,-1),...simplify(p.slice(k),e)];}
const lengthOf=p=>p.reduce((a,q,i)=>i?a+Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1]):0,0);
// curves are rounded through their points; real corners stay sharp
const toPath=(p,closed)=>{
  const f=q=>q.map(v=>Math.round(v*10)/10).join(' '), same=Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<.5;if(closed&&same)p=p.slice(0,-1);
  const n=p.length, mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2], sharp=(a,b,c)=>{const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1];return (x*u+y*v)/((Math.hypot(x,y)*Math.hypot(u,v))||1)<.45;};
  let d;if(closed){d='M'+f(mid(p[n-1],p[0]));for(let i=0;i<n;i++){const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n];d+=sharp(a,b,c)?`L${f(b)}L${f(mid(b,c))}`:`Q${f(b)} ${f(mid(b,c))}`;}return d+'Z';}
  d='M'+f(p[0]);for(let i=1;i<n-1;i++)d+=sharp(p[i-1],p[i],p[i+1])?`L${f(p[i])}`:`Q${f(p[i])} ${f(i===n-2?p[n-1]:mid(p[i],p[i+1]))}`;return d+'L'+f(p[n-1]);
};
function trace(img,detail,invert){
  const iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height;
  // find the drawing inside the picture, then look closer at just that part
  const cut=(q,n)=>{const vals=[];for(let y=Math.ceil(q.y0);y<q.y0+q.h-1;y++)for(let x=Math.ceil(q.x0);x<q.x0+q.w-1;x++)vals.push(q.o[y*n+x]);
    const t=otsu(vals);let edge=0,c=0;for(let x=Math.ceil(q.x0);x<q.x0+q.w-1;x++)for(const y of[Math.ceil(q.y0)+1,Math.floor(q.y0+q.h)-2]){edge+=q.o[y*n+x]<=t?1:0;c++;}
    const flip=(edge/c>.6)!==invert, k=t+detail;return q.o.map((v,i)=>{const x=i%n,y=i/n|0;if(x<q.x0||y<q.y0||x>=q.x0+q.w-1||y>=q.y0+q.h-1)return 0;return flip?(v>2*t-k?1:0):(v<=k?1:0);});};
  const q=grey(img,{x:0,y:0,w:iw,h:ih,full:1},N), a=despeck(cut(q,N),N,6);let x0=N,y0=N,x1=0,y1=0;a.forEach((v,i)=>{if(v){const x=i%N,y=i/N|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}});
  if(x1<=x0)return null;const bx=Math.max(0,(x0-2-q.x0)/q.s),by=Math.max(0,(y0-2-q.y0)/q.s);
  const crop={x:bx,y:by,w:Math.min(iw-bx,(x1-x0+5)/q.s),h:Math.min(ih-by,(y1-y0+5)/q.s)};
  const m=despeck(cut(grey(img,crop,N),N),N,10);
  // solid areas become shading with an outline; thin marks become single lines
  const solid=despeck(grow(grow(m,N,4,0),N,4,1).map((v,i)=>v&m[i]),N,45), halo=grow(solid,N,2,1), fine=thin(m.map((v,i)=>v&&!halo[i]?1:0),N);
  const k=184/N, at=p=>p.map(([x,y])=>[8+x*k,8+y*k]);
  const loops=outlines(solid,N).map(l=>at(smooth(l,true,4))).map(l=>simplify([...l,l[0]],.45)).filter(l=>l.length>3);
  let lines=[...loops.map(l=>({l,z:1,n:lengthOf(l)})),...strokes(fine,N).map(l=>{const p=simplify(at(smooth(l,false,3)),.45);return{l:p,z:0,n:lengthOf(p)};})].filter(o=>o.n>8).sort((a,b)=>b.n-a.n);
  let total=0,dropped=0;lines=lines.filter(o=>{if(total+o.n>MAXLEN){dropped++;return false;}total+=o.n;return true;});
  return lines.length?{line:lines.map(o=>toPath(o.l,o.z)),fill:loops.length?[loops.map(l=>toPath(l,1)).join('')]:[],total,dropped}:null;
}

/* ---------- saving ---------- */
const active=()=>S.custom.filter(d=>!d.gone);
function store(name,style,r){
  const len=r.total>1100?2:1;
  S.custom.push({id:'my'+S.nid++,name:name.replace(/[<>&"'`]/g,'').trim()||'Custom piece',style,len,base:Math.round((70+r.total*.12)/5)*5,ink:'#23252c',line:r.line,fill:r.fill});save();
}
function remove(id){const used=[...S.leads,...S.appts.map(a=>a.lead)].some(l=>l.d===id);if(used)S.custom.find(d=>d.id===id).gone=true;else S.custom=S.custom.filter(d=>d.id!==id);save();}
function preview(cv,r,extra){const n=Math.min(2,devicePixelRatio||1)*cv.clientWidth;cv.width=cv.height=n;const g=cv.getContext('2d');g.scale(n/200,n/200);g.fillStyle='#f3ead8';g.fillRect(0,0,200,200);g.lineCap=g.lineJoin='round';
  if(r){g.fillStyle='rgba(35,37,44,.3)';r.fill.forEach(p=>g.fill(new Path2D(p)));g.strokeStyle='#4b2d96';g.lineWidth=1.6;r.line.forEach(p=>g.stroke(new Path2D(p)));}if(extra)extra(g);}
const form=()=>`<input type="text" id="dName" maxlength="24" placeholder="Name this design" aria-label="Design name" autocomplete="off"><div class="chips">${Object.entries(STYLES).map(([k,v],i)=>`<button data-st="${k}" class="${i===1?'on':''}">${v}</button>`).join('')}</div>`;
function wire(get){let style='black';on('st',v=>{style=v;view.querySelectorAll('[data-st]').forEach(b=>b.classList.toggle('on',b.dataset.st===v));});
  $('dBack').onclick=back;$('dSave').onclick=()=>{const r=get();if(!r)return;store($('dName').value,style,r);note('New design added to your flash. Clients can ask for it now.');back();};}
function back(){World.open();Studio.open('flash');}
function room(){if(active().length<MAXCUSTOM)return true;toast(`You can keep ${MAXCUSTOM} designs of your own. Remove one first.`);return false;}

function importFile(file){
  if(!file||!room())return;const img=new Image(),url=URL.createObjectURL(file);
  img.onerror=()=>{URL.revokeObjectURL(url);toast('That file could not be opened as a picture. Try a JPG or PNG.');};
  img.onload=()=>{URL.revokeObjectURL(url);editor(img);};img.src=url;
}
function editor(img){
  let r=null,invert=false;
  screen(`<h2>Turn it into a stencil</h2><div class="muted">Purple is what you will trace. Grey is what you will shade. Clear line drawings on a plain background work best.</div>
  <div class="card" style="align-items:center"><canvas id="dc" style="width:min(100%,300px);aspect-ratio:1;border-radius:10px"></canvas><div id="dInfo" class="muted"></div></div>
  <label>Detail<input type="range" id="dt" min="-70" max="70" value="0"></label><button id="dInv">Swap dark and light</button>${form()}
  <div class="row"><button id="dBack">Cancel</button><button class="primary" id="dSave">Add to my flash</button></div>`);
  const run=()=>{r=trace(img,+$('dt').value,invert);preview($('dc'),r);$('dSave').disabled=!r;
    $('dInfo').textContent=!r?'Nothing to trace. Move the detail slider or swap dark and light.':`${r.line.length} lines, ${r.total>1100?'a 4-hour piece':'a 2-hour piece'}${r.dropped?`. ${r.dropped} small lines left out to keep it tattooable`:''}`;};
  let t;$('dt').oninput=()=>{clearTimeout(t);t=setTimeout(run,60);};$('dInv').onclick=()=>{invert=!invert;run();};wire(()=>r);run();
}
function draw(){
  if(!room())return;const items=[];let cur=null,solid=false;
  screen(`<h2>Draw your own design</h2><div class="stage" style="flex:none;aspect-ratio:1;min-height:0"><canvas id="dc"></canvas></div>
  <div class="row"><button id="dLine" class="on">Line</button><button id="dFill">Shaded shape</button><button id="dUndo">Undo</button></div>${form()}
  <div class="row"><button id="dBack">Cancel</button><button class="primary" id="dSave" disabled>Add to my flash</button></div>`);
  const cv=$('dc'), result=()=>items.length?{line:items.map(o=>o.d),fill:items.filter(o=>o.z).map(o=>o.d),total:items.reduce((a,o)=>a+o.n,0)}:null;
  const paint=()=>{preview(cv,result(),g=>{if(cur){g.beginPath();cur.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();}});$('dSave').disabled=!items.length;};
  const at=e=>{const b=cv.getBoundingClientRect();return[clamp((e.clientX-b.left)/b.width*200,4,196),clamp((e.clientY-b.top)/b.height*200,4,196)];};
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);cur=[at(e)];};
  cv.onpointermove=e=>{if(!cur)return;const p=at(e),l=cur[cur.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])>1.5){cur.push(p);paint();}};
  cv.onpointerup=cv.onpointercancel=()=>{if(cur&&cur.length>3){let p=simplify(smooth(cur,false,3),.6);if(solid)p=[...p,p[0]];const n=lengthOf(p),sum=items.reduce((a,o)=>a+o.n,0);if(sum+n>MAXLEN)toast('That is as detailed as one tattoo can get.');else if(n>6)items.push({d:toPath(p,solid),z:solid,n});}cur=null;paint();};
  const mode=v=>()=>{solid=v;$('dLine').classList.toggle('on',!v);$('dFill').classList.toggle('on',v);};$('dLine').onclick=mode(false);$('dFill').onclick=mode(true);$('dUndo').onclick=()=>{items.pop();paint();};
  wire(result);paint();
}
return {trace,importFile,draw,remove,active};
})();
