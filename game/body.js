'use strict';
/* What each body part looks like while you work on it. Shapes use a 100x100 box stretched over the stage. */
const BODY=(()=>{
const parts={
  forearm:{skin:'M4 -5C8 20 9 40 12 56C15 71 24 80 27 87C20 90 7 88 3 96L-3 108L82 108C83 100 77 94 73 87C77 79 87 70 89 55C93 38 94 20 97 -5Z',
    soft:['M20 2Q50 10 80 2','M46 84C45 76 46 68 47 60','M55 84C55 76 54 70 53 64'],lines:['M29 87Q50 91 71 87','M30 90Q50 94 71 90','M34 108L37 99','M50 108L50 98','M66 108L64 99','M27 92Q22 98 22 108']},
  calf:{skin:'M14 -5C12 10 4 24 5 42C6 60 22 76 28 90C29 97 26 102 23 108L79 108C74 100 71 96 72 88C78 74 95 60 95 40C95 24 88 10 86 -5Z',
    soft:['M50 50Q48 66 50 80','M22 62Q38 76 50 63Q62 78 78 62','M42 84L42 106','M58 84L58 106'],lines:['M18 3Q50 9 82 3','M22 6Q50 12 78 6']},
  ankle:{skin:'M20 -5C22 25 24 45 21 60C15 73 4 80 -6 85L-6 108L86 108C92 100 90 90 86 80C82 68 82 40 86 -5Z',
    soft:['M54 84A9 7 0 1 1 72 84','M56 87A8 6 0 0 0 71 87','M78 30Q76 60 80 84','M20 74Q30 84 44 90'],lines:['M-6 103Q40 107 88 102']},
  shoulder:{skin:'M106 -5L80 -5C78 4 72 7 58 9C32 12 10 22 6 44C3 62 5 85 7 108L106 108Z',
    soft:['M98 13Q80 13 66 17','M16 74Q38 90 60 72','M30 28Q20 40 20 56'],lines:['M79 108C79 94 77 86 73 79'],cloth:[['M88 -5C84 24 84 52 94 74L95 108L108 108L108 -5Z','#33363d']]},
  ribs:{skin:'M8 -5C14 15 12 30 10 45C8 62 16 76 11 108L93 108C91 84 87 70 90 50C92 30 97 14 95 -5Z',
    soft:['M16 20Q48 38 86 22','M15 32Q48 51 86 35','M14 45Q48 64 86 48','M15 58Q46 76 82 62','M18 71Q42 84 70 75'],lines:[],cloth:[['M-6 -6H106V7Q50 15 -6 7Z','#7a3b38'],['M-6 108V94Q50 89 106 94V108Z','#39506b']]},
  chest:{skin:'M-6 20C16 16 33 11 36 -5L64 -5C67 11 84 16 106 20L106 108L-6 108Z',
    soft:['M50 24L50 78','M12 74Q32 88 49 77','M88 74Q68 88 51 77','M40 -5L47 16','M60 -5L53 16'],lines:['M45 17Q28 13 4 26','M55 17Q72 13 96 26','M46 18Q50 22 54 18'],cloth:[['M-6 18L3 20C5 58 12 90 50 91C88 90 95 58 97 20L106 18V108H-6Z','#3f5a4b']]},
  'upper back':{skin:'M-6 20C16 15 34 10 36 -5L64 -5C66 10 84 15 106 20L106 108L-6 108Z',
    soft:['M22 32C35 44 35 62 25 76','M78 32C65 44 65 62 75 76','M50 8L50 88','M36 8Q28 18 10 24','M64 8Q72 18 90 24'],lines:[],cloth:[['M-6 18L3 20C5 58 12 91 50 92C88 91 95 58 97 20L106 18V108H-6Z','#5a4068']],hair:'M34 -6H66C66 2 58 5 50 5C42 5 34 2 34 -6Z'}
};
const fit=(d,w,h)=>{const p=new Path2D();p.addPath(new Path2D(d),new DOMMatrix().scale(w/100,h/100));return p;};
const outline=(name,w,h)=>fit(parts[name].skin,w,h);
// paint: skin(g) fills the skin tone and texture inside the shape
function paint(g,name,w,h,skin){
  const p=parts[name], s=outline(name,w,h), bg=g.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#2b2a2f');bg.addColorStop(1,'#17161a');g.fillStyle=bg;g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(255,255,255,.05)';g.lineWidth=2;for(let y=30;y<h;y+=64){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
  g.save();g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=30;g.shadowOffsetY=8;g.fillStyle='#000';g.fill(s);g.restore();
  g.save();g.clip(s);skin(g);
  // rounded form: a wide soft shadow cast inwards from the edge
  const inv=new Path2D();inv.rect(-200,-200,w+400,h+400);inv.addPath(s);
  for(const[b,a]of[[70,.55],[26,.4]]){g.shadowColor=`rgba(45,16,6,${a})`;g.shadowBlur=b*(g.getTransform().a||1);g.fillStyle='#000';g.fill(inv,'evenodd');}
  g.shadowColor='transparent';g.lineCap='round';
  for(const d of p.soft){const q=fit(d,w,h);for(const[l,a]of[[26,.035],[17,.045],[9,.05],[4,.06]]){g.strokeStyle=`rgba(70,25,10,${a})`;g.lineWidth=l;g.stroke(q);}}
  for(const d of p.lines){const q=fit(d,w,h);g.strokeStyle='rgba(60,22,10,.14)';g.lineWidth=7;g.stroke(q);g.strokeStyle='rgba(55,20,10,.5)';g.lineWidth=1.6;g.stroke(q);}
  g.restore();
  for(const[d,c]of p.cloth||[]){const q=fit(d,w,h);g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=16;g.fillStyle=c;g.fill(q);g.restore();g.save();g.clip(q);g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=9;g.stroke(q);g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=2;g.setLineDash([5,4]);g.stroke(q);g.restore();}
  if(p.hair){g.fillStyle='#2a1c15';g.fill(fit(p.hair,w,h));}
}
// little figure with the spot marked
const SPOT={forearm:[10,45],shoulder:[14,25],ribs:[24,38],ankle:[23,88],calf:[23,75],chest:[30,27],'upper back':[30,26]};
function map(name){const[x,y]=SPOT[name];return `<svg class="bodymap" viewBox="0 0 60 104" role="img" aria-label="${name}"><g fill="none" stroke="#d9cfc0" stroke-linecap="round" stroke-linejoin="round"><circle cx="30" cy="9" r="6.5" fill="#d9cfc0" stroke="none"/><path d="M30 24V46" stroke-width="17"/><path d="M19 23L10 45L9 55M41 23L50 45L51 55" stroke-width="6"/><path d="M25 52L23 90L21 96M35 52L37 90L39 96" stroke-width="8"/></g><circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#ff5a3c" stroke-width="3"/><circle cx="${x}" cy="${y}" r="2.5" fill="#ff5a3c"/></svg>`;}
return {paint,outline,map};
})();
