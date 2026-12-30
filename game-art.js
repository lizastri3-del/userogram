import { frames } from './shop.js';
import { personalPhoto } from './network.js';

// Each image owns its paint servers, even when several dialogs show the same reward.
const paint = color => color.startsWith('#') || color === 'none' ? color : `url(#${color})`;
const edge = (color,w) => color ? ` stroke="${paint(color)}" stroke-width="${w}"` : '';
const path = (d,c,s,w=1) => `<path d="${d}" fill="${paint(c)}"${edge(s,w)}/>`;
const line = (d,s,w=1) => path(d,'none',s,w);
const dot = (x,y,r,c,s,w=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(c)}"${edge(s,w)}/>`;
const ring = (r,c,w=1) => dot(50,50,r,'none',c,w);
const box = (x,y,w,h,r,c,s) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(c)}"${edge(s,1)}/>`;
const group = (t,body) => `<g transform="${t}">${body}</g>`;
const turn = (a,body) => group(`rotate(${a} 50 50)`,body);
const times = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const radial = (n,body) => times(n,i=>turn(i*360/n,body));
const pair = body => body+group('translate(100 0) scale(-1 1)',body);
const shine = (x,y,r,c='#fff6d8') => group(`translate(${x} ${y}) scale(${r/10})`,
  path('M0-11Q1-1 10 0Q1 1 0 11Q-1 1-10 0Q-1-1 0-11',c));
function grad(id,colors,angle=0) {
  const list=colors.split(' ');
  const tag=angle==='round'?'radialGradient':'linearGradient';
  const focus=id==='h'?'':'cx=".38" cy=".35" r=".68"';
  return `<${tag} id="${id}" ${angle==='round'?focus:`gradientTransform="rotate(${angle} .5 .5)"`}>`+
    list.map((c,i)=>`<stop offset="${i/(list.length-1)}" stop-color="#${c}"/>`).join('')+`</${tag}>`;
}
const gold=grad('g','90501b e79d36 fff3bd ffc462 b76220 ffd991',28);
const amber=grad('a','fffbee ffd375 f9b64d fff7df',63);
const metal=grad('m','fff4c0 b97730 fff5bf f7bc65 93541c ffeabd');
const silver=grad('s','788292 f4fbff a7b1be 748192 e7f1ff 696f7e',45);
const ruby=grad('r','ff6162 c81435 710922 28091c','round');
const aqua=grad('q','c5ffff 53ebe7 0796b3 003d64',65);
const ice=grad('i','f2ffff 70e1ff 348dff 24207c',64);
const violet=grad('v','7851df f1ccff 8b69fe 3930a3',38);
const opal=grad('o','89c8ff ffb8ed fff1ff 77edff 9d77ff ffcfc5 8edcff',35);
const flame=grad('f','fffde0 ffd530 ff7a25 e22a31',90);
const glint=grad('h','ffffff ffffeea0 fff8ed00','round');
const star='M44 9Q50-2 56 9L67 30 90 33Q102 35 94 44L77 60 81 83Q83 96 71 90L50 79 29 90Q17 96 19 83L23 60 6 44Q-2 35 10 33L33 30Z';
const sunlight=grad('y','fffa9c ffe34b ffc31d ff9a03',76);
function telegramStar() {
  return group('translate(0 3)',path(star,'#d57000','#b95708',2.4))+
    path(star,'y','#fff097',1.8)+
    path('M7 39Q8 37 15 36L35 33 46 11Q50 4 53 10L45 40 14 46Z','#fff8b6')+
    path('M50 49 67 30 90 33Q102 35 94 44L77 60 81 83Q82 90 77 91L65 56 90 39Z','#ffae05')+
    path('M21 88 38 59 20 47 50 49 65 56 77 91 50 77 29 88Q23 92 21 88Z','#ff9904')+
    path('M21 88 38 59 50 49 50 77 29 88Q23 92 21 88Z','#ffc518')+
    path('M10 39 34 36 46 14 39 39Z','#fff')+
    path('M55 15 64 33 85 36 63 36Z','#fff9aa')+shine(34,34,8,'#fff');
}
const spark=shine(18,21,9);

function royal() {
  const arch='M50 66C-7 73-3 1 35 26Q44 32 50 62';
  return pair(path('M50 68H16C-5 30 18 10 37 26C52 16 60 41 50 68','r')+
    line(arch,'m',6)+line('M50 67C25 56 24 20 50 22','g',4)+
    times(8,j=>group('rotate('+(-104+j*20)+' 25 43)',dot(25,21,1.5,'#fff5ba'))))+
    line('M50 3V24M44 10H56','m',4)+dot(50,23,5,'r','#ffde86',2)+
    path('M11 52 24 63 31 48 41 63 50 46 59 63 70 48 76 63 89 52 85 65 80 88Q50 81 20 88L15 65Z','g','#fff3ad',1.2)+
    path('M17 67Q50 60 83 67L80 83Q50 76 20 83Z','#30151b','#ffdd8e',2)+
    pair(dot(28,74,5,'r','#ffdf91',2)+dot(38,72,2,'#fff9d6')+dot(30,53,3,'#ffffdd'))+
    path('M50 57 60 71 50 84 40 71Z','r','#ffe384',2)+shine(48,67,4)+shine(19,28,5);
}
function orbitArt(crowned=false) {
  const ink=crowned?'a':'i';
  return turn(-18,line('M2 50C2 30 98 30 98 50','v',2)+
    dot(50,50,33,'#18234a','v',2)+
    group('rotate(7 50 50)',
      line('M61 67A20.5 20.5 0 1 1 70.5 50Q70.5 59 61.5 59H58',ink,5.6)+
      dot(50,43,6.6,ink)+path('M39 59C39 55 44 52 50 52S61 55 61 59C61 64 39 65 39 59Z',ink))+
    line('M2 50C2 72 98 72 98 50','i',2)+dot(19,63,4,'i'))+
    shine(12,30,7)+shine(91,65,5)+dot(83,18,3,'v')+
    (crowned?group('translate(27 -1) scale(.46 .36)',royal()):shine(72,10,6));
}
function imperial() {
  const facet="M50 7 87 28 87 72 50 93 13 72 13 28Z";
  return '<title>Гарантия мутации</title>'+path(facet,'v','#cfc4ff',2)+
    path('M50 7 50 30 13 28ZM87 28 66 40 87 72ZM13 72 40 74 50 93Z','#f3ffff45')+
    path('M13 28 30 44 13 72ZM87 72 61 74 50 93Z','#342c8340')+
    group('translate(50 50) scale(1.95)',line(monoAt,'#171045',3.3)+line(monoAt,'#f9ffff',2.45))+
    shine(81,22,12,'#90ffe6')+shine(15,77,8,'#fff5ff');
}
function money(isGold) {
  const face=isGold?'g':'q', dark=isGold?'#773807':'#0b3149', light=isGold?'#ffeb99':'#cefff0';
  const pile=n=>times(n,i=>group(`translate(0 ${-5*i})`,
    path('M0 0V5C0 14 43 14 43 5V0',face,dark,.8)+
    `<ellipse cx="21.5" rx="21.5" ry="6" fill="${paint(face)}" stroke="${light}"/>`));
  return group('translate(6 76)',pile(5))+group('translate(51 70)',pile(10))+
    turn(-12,dot(47,60,30,face,dark,2)+dot(45,58,28,face,light,2)+dot(45,58,23,isGold?'a':'#5eeacc',dark,1.3)+
    line('M40 73V44H48C61 44 61 59 48 59H35M35 65H51',dark,5))+spark;
}

// The outer glyphs live outside the photograph. Paths keep their shape on
// Telegram clients without the same installed fonts.
const monoAt='M5 8A12 12 0 1 1 12 1C12 8 5 8 5 3V-5M5 0A5 6 0 1 1-5 0A5 6 0 1 1 5 0';
// The frame, including its badge, fits inside a 124-unit square centred on (50,50).
function frameArt(id){
  const ink='#111629', white='#f4fdff';
  const base=(c,w=5)=>ring(44,ink,w+3)+ring(44,c,w)+ring(41.8,white,.7);
  const pin=(glyph,color,x=50,y=94,size=1,weight=2.6)=>{
    const light=({q:'#88fff0',i:'#bceaff',v:'#e5ceff',o:'#ffe6fe',g:'#ffe39e',a:'#ffecab'})[color];
    return group(`translate(${x} ${y}) scale(${size})`,
      dot(0,0,14,ink,ink,3.2)+dot(0,0,13.4,ink,color,2.4)+
      `<g stroke-linecap="round">${line(glyph,light,weight)}</g>`);
  };
  const at='M2 8A8.3 8.3 0 1 1 8.3 0C8.3 5.3 3.4 5.3 3.4 2V-3M3.4 0A3.5 4 0 1 1-3.6 0A3.5 4 0 1 1 3.4 0';
  const hash='M-2.6-7-5 7M5-7 2.6 7M-7-2.6H7M-7 2.6H7';
  const starCode='M0-7V7M-6-3.5 6 3.5M-6 3.5 6-3.5';
  const blocks=(n,c)=>radial(n,box(48,-1,4,9,1,c));
  const braces=pair(line('M23 7Q5 16 6 36L-2 49 6 62Q6 84 23 93','v',7)+
    line('M23 7Q5 16 6 36L-2 49 6 62Q6 84 23 93',white,1.7));
  const packet=(n,c)=>radial(n,path('M40 6 50-2 60 6 50 10Z',c,ink,1));
  const traces=c=>pair(line('M26 5 9 18V29L1 39V61L9 72V82L26 95',c,3.6)+
    dot(26,5,3,c)+dot(26,95,3,c));
  switch(id){
    case 'patron':return base('q')+traces('#75ffdf')+pin(at,'a');
    case 'magnate':return base('g',7)+packet(8,'a')+pair(line('M34 91 19 96 10 84','a',5))+
      pin(hash,'a',50,92,1.12);
    case 'lens':return base('s',3)+radial(4,line('M21 21V10H35','#84fff1',4))+
      pin('M-6-5-1 0-6 5M1 5H7','q',82,82);
    case 'speed':return base('f',4)+turn(35,radial(3,
      path('M7 39Q14 5 58-1L44 6 54 8Q19 9 7 39','f')+line('M21 9 29 13M30 4 38 9','#ffdc80',3)))+
      pin('M-5 5 0-5M0 5 5-5','a',81,82);
    case 'pearl':return base('o',6)+radial(10,dot(50,2,4.5,'o',white,.8))+pin(starCode,'o');
    case 'tide':return base('q',3)+pair(line('M-4 50H3L7 39 11 60 14 51','#68ffcf',3.4))+
      pin('M-8 0H-4L-1-7 2 6 5 0H8','q');
    case 'glacier':return base('i')+turn(45,radial(4,line('M31 4Q50-4 69 4','#88ccff',3)+
      dot(50,1,3.2,white)))+pin('M-7 2Q-4-5 0 0T7-2','i',82,82);
    case 'triumph':return base('g',3)+times(32,i=>turn(i*11.25,
      box(48.5,4-(i%4)*3,3,7+(i%4)*3,1.3,'a')))+pin(hash,'g');
    case 'prism':return base('v',3)+braces+pin('M-6 3H6M-6-3H6','o',50,6);
    case 'phoenix':return base('o',4)+radial(6,path('M46 7 52-9 52 0 57 0 49 12 50 5Z','#ff83b4',ink,.8))+
      pin(starCode,'o');
    case 'halo':return base('i',3)+blocks(24,'q')+traces('#85f6ff')+
      pin('M-3-5-8 0-3 5M3-5 8 0 3 5','q');
    case 'orbit':return base('v')+radial(3,
      line('M19 11 31 2H69L81 11','#72ffe8',3)+dot(50,2,5,'q',white,1.2))+
      pin(at,'q',82,82,1.1);
    case 'constellation':return base('v',5)+radial(4,
      path('M29 9 42 3 50-8 58 3 71 9 54 7 50 15 46 7Z','o')+shine(50,3,7))+
      turn(45,radial(4,dot(50,3,2.4,white)))+pin(starCode,'v');
    case 'absolute':return base('g',7)+turn(15,packet(12,'m'))+pair(
      path('M39 97 21 99 4 82 20 89-3 62 25 86Z','a',ink,1))+shine(50,3,11)+pin(at,'a',50,92,1.12);
    case 'waves':return base('q',4)+times(3,i=>turn(i*120,
      line('M8 16Q40-9 67 5T100 42',i===1?'o':'q',4)+shine(36,3,7)))+
      pin('M-7-2Q-4-7 0-3T7-4M-7 4Q-4-1 0 3T7 2','o');
    case 'crown':return base('m',6)+traces('#ffcf6a')+
      path('M24-1 40 6 50-9 60 6 76-1 69 14Q50 9 31 14Z','g','#ffefb0',1.3)+
      dot(50,4,4,'v')+pin(at,'a',50,93,1.06);
    case 'vip':return base('a',6)+turn(15,blocks(12,'g'))+braces+
      pin('M-8.3-4-6 4-3.7-4M-.5-4V4M3 4V-4H6.4A2.4 2.4 0 0 1 6.4 .8H3','a',50,93,1.06,1.9);
    default:return '';
  }
}

export function avatar(label,frame='',size=40,view) {
  const n=pixels(size), name=String(label??'');
  // Uppercasing a ligature or ß can produce several letters. Take one per word.
  const initials=(name.normalize('NFKC').match(/[\p{L}\p{N}]+/gu)??[]).slice(0,2)
    .map(word=>Array.from(word.toUpperCase())[0]);
  let tone=207;
  for(const char of name)tone=(tone*31+char.codePointAt(0))%360;
  const url=personalPhoto(view);
  const photo=url?`<img class="ug-photo" alt="" referrerpolicy="no-referrer" draggable="false" width="${n}" height="${n}" src="${url}">`:'';
  if(frame&&!rims.has(frame)) {
    const body=frameArt(frame);
    if(body) {
      const label=frames.find(f=>f.id===frame).label;
      rims.set(frame,image(`<title>Рамка «${label}»</title>`+body,'-12 -12 124 124'));
    }
  }
  const rim=rims.has(frame)?`<img class="ug-rim" alt="" draggable="false" src="${rims.get(frame)}">`:'';
  return `<span class="ug-avatar${rim?' ug-framed':''}" aria-hidden="true" style="--avatar-size:${n}px;--avatar-tone:${tone}"><span class="ug-initial${initials.length===2?' pair':''}" dir="auto">${initials.join('')||'@'}</span>${photo}${rim}</span>`;
}
const gradients=[gold,amber,metal,silver,ruby,aqua,ice,violet,opal,flame,glint,sunlight];
function image(body,viewBox) {
  const defs=gradients.filter(g=>body.includes(`url(#${g.split('"')[1]})`)).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
const icons=new Map(), rims=new Map();
const pixels=n=>Number.isFinite(n)&&n>0?n:40;

export function gameArt(id,size=40) {
  const w=pixels(size);
  if(!icons.has(id)) {
    const body=shop(id);
    if(!body) return '';
    icons.set(id,image(body,'0 0 100 100'));
  }
  const glow=id==='diamond'?'#ad96ff47':id==='clover'||id==='reroll'?'#64ffc22e':'#ffb34e16';
  return `<img class="ug-art" alt="" draggable="false" width="${w}" height="${w}" style="font-size:${w*.32}px;--ug-glow:${glow}" src="${icons.get(id)}">`;
}

// Один рисунок для остатка, цены, пополнения и отдельной крупной звезды.
export const starMark=()=>`<span class="sh-star">★${gameArt('star',18)}</span>`;
export const starPrice=amount=>`<span class="sh-amount">${amount} ${starMark()}</span>`;

function shop(id) {
  switch(id) {
    case 'imperial':return imperial();
    case 'crown':return group('translate(-4 2) scale(1.08)',royal());
    case 'gold':case 'coin':return money(id==='gold');
    case 'gift':return turn(10,pair(line('M50 34C-13 34 22-23 50 34Z','g',8))+
      box(14,39,72,54,6,'s','#fff3c9')+box(41,40,18,53,0,'m')+
      box(13,44,74,6,0,'#2c221b55')+box(9,30,82,17,4,'s','#ffedc5')+box(41,30,18,17,0,'m'))+
      shine(83,10,10)+shine(7,84,7);
    case 'diamond':return path('M6 38 25 16H75L94 38 50 87Z','v','#e6daff')+
      path('M6 38H94L75 16H25Z','#fff7')+path('M33 38 50 16 67 38Z','#fff8')+
      path('M6 38 25 16 33 38 50 87Z','#321a7755')+path('M67 38 75 16 94 38 50 87Z','#27197655')+
      line('M6 38H94M25 16 33 38 50 87 67 38 75 16M33 38 50 16 67 38','#f5efffc9')+dot(36,31,12,'h');
    case 'bolt':return path('M50 6 65 3 54 37 83 32 43 97 46 59 20 63Z','a','#ffefc0')+
      path('M54 37 83 32 43 97Z','#b9741c99')+path('M20 63 54 37 65 3 50 6Z','#fffacc66');
    case 'energy':return path('M56 11H68L58 37H88L33 96 41 65H12Z','#924015')+
      path('M56 6H68L58 34H89L35 91 44 59H13Z','g','#fff4c0',2)+path('M13 59 56 6H68L58 34Z','#ffed9e')+
      path('M35 91 58 34 44 59Z','#fff7a4')+spark;
    case 'luck':return turn(14,times(8,i=>turn(i*45,path('M50 53C22-11 78-11 50 53Z',i%2?'a':'#ffc35c','#ffebb9'))))+
      dot(50,50,24,'h')+shine(50,50,16,'#ffffffe6');
    case 'clover':return radial(4,path('M50 50 22 23C17 8 41-2 50 15 59-2 83 8 78 23Z','#60ef83','#a6ff9a',1.5)+
      path('M50 50 22 23C17 8 41-2 50 15Z','#26aa5d'))+spark;
    case 'names':return orbitArt();
    case 'slot':case 'storage':return path('M8 41 88 26 96 66 57 94 14 84Z','a','#fff0ca')+
      path('M50 49 88 26 96 66 57 94Z','#4a357a99')+path('M8 41 53 51 89 26 91 35 54 65 9 55Z','#392742')+
      path('M5 41 44 10 88 22 51 52 7 49Z','a','#ffe8b3')+path('M51 52 88 22 89 30 52 59Z','#75506a')+
      line('M24 64 42 68M31 57 35 75','#fff',5);
    case 'frames':return turn(-12,line('M50 9 80 20 92 50 80 80 50 92 20 80 8 50 20 20Z','a',12)+
      path('M50 21 57 43 78 50 57 57 50 79 43 57 22 50 43 43Z','a','#ffeda9')+
      path('M50 21V50L43 43ZM50 79V50L57 57Z','#fff9'));
    case 'market':return turn(-10,box(16,39,68,46,1,'a','#ffeda9')+box(25,50,23,22,1,'#14303e')+box(57,50,17,35,1,'#153445')+
      times(5,i=>path(`M${19+i*12.4} 14h12.4L${7+(i+1)*17.2} 38q-8.6 16-17.2 0Z`,i%2?'#fff0c1':'a','#fff5d5')));
    case 'star':return telegramStar();
    case 'reroll':return radial(2,path('M10 44Q16-5 72 15L84 6 83 40 54 39 61 31Q35 18 10 44Z','q','#bcffed',2))+spark;
    case 'fire':return path('M52 5Q64 15 69 44L73 28C143 114-32 119 27 27Q25 37 32 44 54 28 52 5Z','#f8853322','#ff9957',4)+
      line('M50 51C9 102 90 102 50 51Z','#ffad73',4)+shine(80,19,10);
    case 'exclusive':return path('M10 26 72 13 90 28V78L23 89 10 78Z','#ebb25322','#ffda87',4)+
      line('M10 38 38 51 60 35 53 17M60 35 90 48M38 51 42 67 23 89M42 67 68 81','#ffda87',4)+shine(79,16,11);
  }
}
