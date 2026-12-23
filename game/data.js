'use strict';
/* Game content and balance numbers. */
const COLOURS=[{n:'black',c:'#23252c'},{n:'deep red',c:'#9c2420'},{n:'ocean blue',c:'#1f4f86'},{n:'forest green',c:'#2a5c3a'},{n:'plum',c:'#6b2f5e'}];
// A vibe sets every colour at once and draws more clients who want that style.
const VIBES={
  parlour:{name:'Old-school parlour',style:'trad',wall:'#3d5852',back:'brick',floor:'oak',neon:'#ff5a3c',seat:'#6d1f22',sofa:'#7a4a2a',rug:'#6d2a26'},
  harbour:{name:'Harbour',style:'trad',wall:'#2f5266',back:'tile',floor:'dark',neon:'#38d6ff',seat:'#7a2d22',sofa:'#35566b',rug:'#22405a'},
  noir:{name:'Neon noir',style:'black',wall:'#2b2836',back:'concrete',floor:'dark',neon:'#c04bff',seat:'#1c1b1e',sofa:'#3a3348',rug:'#3b2352'},
  punk:{name:'Punk garage',style:'black',wall:'#8d2f55',back:'graffiti',floor:'checker',neon:'#4dff9a',seat:'#1c1b1e',sofa:'#a83a66',rug:'#1f1f23'},
  gallery:{name:'Quiet gallery',style:'fine',wall:'#d9d4ca',back:'plaster',floor:'pale',neon:'#ffb25a',seat:'#c9bca8',sofa:'#b9ae9d',rug:'#a5937b'},
  green:{name:'Greenhouse',style:'fine',wall:'#6f8a6a',back:'panel',floor:'oak',neon:'#ffe08a',seat:'#5b3a24',sofa:'#4d6b4a',rug:'#35563c'}
};
const BACKS={brick:'Brick',tile:'Tiles',concrete:'Concrete',graffiti:'Graffiti',plaster:'Plaster',panel:'Wood panels'};
const FLOORS={oak:'Oak',dark:'Dark wood',pale:'Pale wood',checker:'Checkerboard',concrete:'Concrete'};
const PAINT=['#3d5852','#2f5266','#2b2836','#8d2f55','#d9d4ca','#6f8a6a','#b0654a','#c08f3f','#6b2a2a','#1f1f23'];
const SEATS=['#1c1b1e','#6d1f22','#7a4a2a','#35566b','#4d6b4a','#a83a66','#c9bca8','#c08f3f'];
const NEONS=['#ff5a3c','#38d6ff','#c04bff','#4dff9a','#ffb25a','#ff4fa3','#ffe08a','#f4f4ff'];
const SIGNS={script:['Script','italic 700','Georgia,serif'],block:['Block','900','Impact,Arial Black,sans-serif'],type:['Typewriter','700','Courier New,monospace']};
const SHOP_NAMES=['Steady Hand','Black Lantern','Ink & Anchor','Third Needle','Velvet Dagger','Paper Moon','Sailor’s Rest','Nine Moths','Good Bones','The Quiet Buzz'];
// w,d = floor space in metres
const DECOR={
  cactus:{name:'Big cactus',cost:60,w:.5,d:.5}, lava:{name:'Lava lamp table',cost:90,w:.5,d:.5}, guitar:{name:'Guitar',cost:150,w:.5,d:.45}, skull:{name:'Skull on a stand',cost:180,w:.5,d:.5},
  dog:{name:'Shop dog',cost:250,w:.9,d:.75}, arcade:{name:'Arcade machine',cost:350,w:.75,d:.75}, jukebox:{name:'Jukebox',cost:420,w:.85,d:.55}, tank:{name:'Fish tank',cost:480,w:1.15,d:.5}, bike:{name:'Vintage motorbike',cost:1400,w:.7,d:1.9}
};
const STYLES={trad:'Traditional',black:'Blackwork',fine:'Fine line'};
// len = how many of the day's four time slots a piece takes.
// Original flash designs, drawn in a 200x200 box. line = outlines to trace, fill = areas to shade.
const DESIGNS = [
  {id:'heart', style:'trad', len:2, name:'Banner heart', base:230, ink:'#9c2420',
   line:['M100 172 C40 130 22 98 32 68 C44 38 86 40 100 72 C114 40 156 38 168 68 C178 98 160 130 100 172 Z','M22 104 C60 90 140 122 178 98','M22 128 C60 114 140 146 178 122','M22 104 L22 128','M178 98 L178 122'],
   fill:['M100 72 C86 40 44 38 32 68 C26 82 28 94 34 102 C60 94 90 106 118 110 C140 112 156 108 166 102 C174 90 172 78 168 68 C156 38 114 40 100 72 Z']},
  {id:'dagger', style:'trad', len:1, name:'Dagger', base:150, ink:'#2b3b46',
   line:['M100 188 L86 84 L100 70 L114 84 Z','M100 82 L100 170','M62 66 C80 76 120 76 138 66 L134 54 C118 62 82 62 66 54 Z','M90 58 L92 28 L108 28 L110 58','M100 28 C86 26 86 8 100 8 C114 8 114 26 100 28 Z'],
   fill:['M100 188 L86 84 L100 70 L100 188 Z','M62 66 C80 76 120 76 138 66 L134 54 C118 62 82 62 66 54 Z']},
  {id:'moon', style:'black', len:1, name:'Crescent & stars', base:100, ink:'#22242c',
   line:['M124 30 C74 28 38 62 38 108 C38 154 80 182 124 172 C92 160 74 134 74 102 C74 70 94 42 124 30 Z','M140 68 L146 86 L164 92 L146 98 L140 116 L134 98 L116 92 L134 86 Z','M158 130 L162 140 L172 144 L162 148 L158 158 L154 148 L144 144 L154 140 Z'],
   fill:['M124 30 C74 28 38 62 38 108 C38 154 80 182 124 172 C92 160 74 134 74 102 C74 70 94 42 124 30 Z']},
  {id:'mountain', style:'black', len:2, name:'Mountain ring', base:260, ink:'#1f2a2e',
   line:['M100 20 C145 20 180 55 180 100 C180 145 145 180 100 180 C55 180 20 145 20 100 C20 55 55 20 100 20 Z','M28 136 L78 68 L104 104 L126 80 L172 136 Z','M62 90 L74 98 L82 88 L92 92','M52 154 L148 154','M72 168 L128 168'],
   fill:['M28 136 L78 68 L104 104 L90 136 Z','M90 136 L126 80 L172 136 Z']},
  {id:'leaf', style:'fine', len:1, name:'Fern sprig', base:90, ink:'#24382c',
   line:['M96 188 C92 130 100 70 128 16','M96 150 C66 150 48 134 42 112 C68 110 90 124 96 150','M97 130 C126 130 148 112 154 90 C128 90 104 104 97 130','M100 102 C76 100 62 84 60 62 C84 64 100 80 100 102','M107 76 C130 74 146 60 150 40 C128 40 110 54 107 76'],
   fill:['M96 150 C66 150 48 134 42 112 C68 110 90 124 96 150 Z','M97 130 C126 130 148 112 154 90 C128 90 104 104 97 130 Z','M100 102 C76 100 62 84 60 62 C84 64 100 80 100 102 Z']},
  {id:'eye', style:'black', len:1, name:'Watching eye', base:130, ink:'#2a2f45',
   line:['M22 100 C56 52 144 52 178 100 C144 148 56 148 22 100 Z','M100 72 C116 72 128 84 128 100 C128 116 116 128 100 128 C84 128 72 116 72 100 C72 84 84 72 100 72 Z','M100 46 L100 22','M66 54 L54 34','M134 54 L146 34','M100 154 L100 178'],
   fill:['M100 72 C116 72 128 84 128 100 C128 116 116 128 100 128 C84 128 72 116 72 100 C72 84 84 72 100 72 Z']},
  {id:'lotus', style:'fine', len:2, name:'Lotus', base:250, ink:'#7a3350',
   line:['M100 150 C70 120 74 74 100 44 C126 74 130 120 100 150 Z','M100 150 C62 146 42 112 48 76 C66 82 78 92 82 104','M100 150 C138 146 158 112 152 76 C134 82 122 92 118 104','M100 150 C62 160 28 142 18 112 C30 108 42 110 52 114','M100 150 C138 160 172 142 182 112 C170 108 158 110 148 114','M60 172 L140 172'],
   fill:['M100 150 C70 120 74 74 100 44 C126 74 130 120 100 150 Z']}
];
const PARTS = [
  {name:'forearm', pain:1.0, fee:1.0}, {name:'shoulder', pain:.85, fee:1.0},
  {name:'ribs', pain:1.7, fee:1.3}, {name:'ankle', pain:1.4, fee:1.15}, {name:'calf', pain:.95, fee:1.0}, {name:'chest', pain:1.4, fee:1.25}, {name:'upper back', pain:1.1, fee:1.15}
];
const TONES = ['#f0cdb0','#e3b18c','#c68e66','#a26c48','#7d4f34','#5c3a28'];
const PLACES = [{n:'centered and straight',x:0,y:0,a:0},{n:'a little higher than center',x:0,y:-.09,a:0},{n:'centered, tilted slightly right',x:0,y:0,a:15},{n:'a little lower, tilted slightly left',x:0,y:.08,a:-15}];
const NAMES=['Maya','Theo','Priya','Jonah','Lena','Marcus','Ines','Dario','Nadia','Cole','Yuki','Amara','Felix','Rosa','Owen','Tara','Hugo','Leila','Sam','Bea','Viktor','Noor','Gus','Elif'];
const ARTISTS=['Remy','Juno','Kit','Soren','Mika','Dell','Asha','Bruno','Wren','Tomas','Zadie','Ozan'];
const TIMES=['11:00','13:00','15:00','17:00'];
const WEEK=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const SOURCES=['saw your reviews','found you online','heard about you from a friend','walked past the shop'];
const UPGRADES=[
  {id:'pen',name:'Tuned brass coil machine',cost:450,desc:'Brass frame, red coils. Your hand shakes less when you tattoo.'},
  {id:'chair',name:'Adjustable client chairs',cost:350,desc:'Clients feel pain 30% slower.'},
  {id:'lamp',name:'Magnifier lamp',cost:220,desc:'Stencil stays visible under ink and blood.'},
  {id:'auto',name:'Autoclave',cost:700,desc:'The shop gets dirty at half the speed.'},
  {id:'sign',name:'Neon window sign',cost:600,desc:'Lights up the window. More walk-ins.'},
  {id:'trolley',name:'Supply trolley with stencil printer',cost:380,desc:'Pack the tray and print the stencil right at your chair. Much less walking.'},
  {id:'lounge',name:'Waiting lounge',cost:900,desc:'Clients wait longer and accept higher prices. Staff morale drops slower.'}
];
const PLACES_TO_RENT=[
  {name:'Back-room studio',rent:560,chairs:2,walk:.12,move:0},
  {name:'Side-street shop',rent:1050,chairs:4,walk:.28,move:1800},
  {name:'High-street parlour',rent:1900,chairs:6,walk:.5,move:5500}
];
const STOCK={needle:{name:'Sterile needles',cost:30},ppe:{name:'Gloves and film',cost:20},ink:{name:'Ink',cost:50}}; // per box of 10
const ADS=[
  {id:'flyers',name:'Flyers',cost:45,days:3,desc:'More walk-ins for 3 days.'},
  {id:'online',name:'Local online ads',cost:130,days:3,desc:'About 2 extra requests a day for 3 days.'},
  {id:'expo',name:'Tattoo convention booth',cost:600,days:1,desc:'Followers and a burst of requests tomorrow. Better with strong reviews.'}
];
const HELP=[
  {id:'desk',name:'Receptionist',wage:90,desc:'Greets walk-ins, halves no-shows, reorders and shelves stock, and can book requests for you.'},
  {id:'cleaner',name:'Cleaner',wage:50,desc:'Mops up around the shop all day.'},
  {id:'helper',name:'Apprentice',wage:70,desc:'Wipes your chair, packs your tray and prints the stencil. Sometimes grabs the wrong ink, so check. You still wash your own hands.'}
];
const GOALS=[
  {t:'Finish 5 tattoos',ok:s=>s.done>=5,pay:150},
  {t:'Hire your first artist',ok:s=>s.staff.length>0,pay:250},
  {t:'Reach 500 followers',ok:s=>s.fol>=500,pay:300},
  {t:'Hold a 4.2 rating with 15 reviews',ok:s=>s.count>=15&&rating()>=4.2,pay:500},
  {t:'Move into a street-front shop',ok:s=>s.prem>=1,pay:600},
  {t:'Have $10,000 in the bank',ok:s=>s.cash>=10000,pay:1000},
  {t:'Open the high-street parlour',ok:s=>s.prem>=2,pay:2000}
];
