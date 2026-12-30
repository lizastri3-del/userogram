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
  return group('translate(13 1)',orbitArt(true))+
    '<text x="118" y="87" text-anchor="middle" fill="#ffdf91" stroke="#382243" stroke-width="4" paint-order="stroke" font-family="monospace" font-size="26" font-weight="bold">×10</text>';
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

function frameArt(id) {
  const facets=radial(12,line('M50 4 62 9 73 10 80 20 90 27','m',1.8));
  const gem=path('M50-7 61 7 50 16 39 7Z','v','#ffcbff',1.5)+
    path('M50-7V6L39 7Z','#fff7fa')+path('M50 6 61 7 50 16Z','#47035d');
  switch(id) {
    case 'patron':return ring(45,'#07444b',8)+ring(48,'m',2)+ring(41,'q',2)+
      pair(times(5,j=>turn(-29-j*17,
        path('M49 4Q40-6 34 1Q38 9 49 4Z','q','#adfff2',.9)+dot(50,5,1.6,'a')))+
        line('M49 96Q21 99 10 72Q24 87 39 85','m',3))+
      path('M50 106C45 100 30 92 37 84Q43 78 50 86Q57 78 63 84C70 92 55 100 50 106Z','q','m',2.5)+
      shine(43,87,5,'#fff')+shine(50,4,8);
    case 'magnate':return ring(46,'#301324',10)+ring(51,'g',2)+ring(41,'m',2)+
      radial(8,path('M33 7 50-2 67 7 50 11Z','m','#ffde89',.8)+
        path('M40 6 50 1 60 6 50 9Z','r')+dot(67.6,7.5,2.4,'a'))+
      pair(path('M48 99 20 95 8 77 30 89 21 75 46 88Z','g','#ffedb9'))+
      path('M33 89 40 81H60L67 89 50 108Z','r','a',2.5)+
      path('M35 89 46 90 50 105Z','#ff5262')+path('M46 90 53 83 63 89Z','#ffa6a1')+
      line('M35 89H65M45 89 50 105 55 89','#ffce83',1)+shine(41,85,6)+shine(84,15,8);
    case 'lens':return ring(45,'#243041',8)+ring(49,'s',1.7)+ring(41,'#a9b5c5',1.5)+
      radial(4,path('M44 0H56L50 7Z','#eef8ff')+line('M47 1H53','#5d6471'))+shine(17,17,5);
    case 'speed':return ring(45,'#54242d',8)+ring(49,'#cc3842')+
      radial(2,line('M50 3A47 47 0 0 1 92 71','f',4)+line('M38 7A45 45 0 0 1 94 46','#fc2c33',2)+
        line('M52 5 61 1M60 6 69 3M85 17 89 23','#fff5e3',3));
    case 'pearl':return ring(44,'o',6)+turn(50,`<ellipse cx="50" cy="50" rx="45" ry="51" fill="none" stroke="url(#o)" stroke-width="1.5"/>`)+
      turn(-39,ring(48,'o',1.3))+shine(81,14,9,'#fff')+shine(13,77,6,'#edffff');
    case 'tide':return ring(43,'q',3.3)+path('M63 93C3 110-5 55 18 51Q36 49 36 71C19 52 3 82 63 93Z','q')+
      line('M10 58Q23 45 33 63M8 73Q20 94 52 94','#b4fffe',1.5)+dot(19,40,3,'#70ffff')+
      dot(39,77,2,'#d6ffff')+dot(25,34,1.4,'#fff')+shine(57,85,3);
    case 'glacier':return ring(44,'i',4)+pair(path('M10 71-2 46 1 29 10 42 17 38 16 57Z','i','#97d4ff')+
      path('M10 71 8 48 1 29 11 42 17 38 11 53Z','#ddffffa8')+path('M0 39 9 58-2 46Z','#15359e')+shine(7,44,4));
    case 'triumph':return ring(44,'m',3)+ring(47,'#ffde8a')+pair(
      line('M-3 58Q8 95 50 98','g',3)+times(7,j=>turn(-j*9,
        path('M48 98Q34 97 30 81Q42 84 48 98Z','a','#733619',.65)+
        path('M46 98Q31 102 26 94Q35 93 46 98Z','m'))))+shine(50,97,8);
    case 'prism':return ring(43,'v',5)+facets.replaceAll('url(#m)','#fa88ff')+
      radial(4,gem)+turn(45,radial(4,shine(50,5,4,'#fff')));
    case 'phoenix':return turn(-55,ring(44,'f',4))+pair(
      path('M50 98Q-14 80-2 35Q11 86 50 94Z','f','#ffca53')+
      path('M49 100Q6 96-5 67Q22 93 49 96Z','#fa5525')+shine(0,27,5)+dot(8,19,1.6,'#fff'))+shine(50,98,8);
    case 'halo':return radial(24,path('M47 7 50-7 53 7Z','a'))+ring(44,'g',4)+ring(42,'#fff4c9',1.6)+
      turn(18,radial(4,shine(50,5,13,'#ffda88')+shine(50,5,9,'#fff')));
    case 'orbit':return line('M-3 91Q-6 83 7 67M103 9Q99 4 78 12','#6cdcff',2.4)+
      ring(44,'v',7)+turn(16,radial(8,dot(50,6,1.7,'#fff')))+
      line('M-3 91C7 101 115 20 103 9','#59deff',2.6)+
      shine(13,24,8,'#fff')+dot(87,42,7,'i')+dot(86,41,3,'#c7ffff');
    case 'constellation':return ring(48,'i',4)+radial(2,line('M2 50 18 15 36 0 82 14 98 50','#8dceff',1.5)+
      times(9,i=>turn(i*19,dot(50,2,i%3?1:2,'#eaffff'))))+turn(45,radial(4,shine(50,2,12,'#fff')));
    case 'absolute':return ring(43,'m',2)+ring(48,'m',1.5)+facets+turn(15,facets)+
      turn(29,radial(4,path('M50-10 60 8 50 15 40 8Z','g','#fff3ba')+
        path('M50-10V5L40 8Z','#fff5cf')+path('M50 5V15L60 8Z','#97623c')));
    case 'waves':return ring(42,'q',1.4)+radial(8,line('M33.16 9.35Q50-10 66.84 9.35','#8ddcff',1.6)+
      line('M50 7Q67 11 80.4 19.6','#548cf2')+dot(50,1,1,'#c4faff'));
    case 'crown':return path('M32 17 31 5 41 11 50-4 59 11 69 5 68 17Z','g','#ffb54d')+
      box(32,16,36,3,1,'m')+dot(50,14,2,'#f06831')+shine(51,-1,4);
    case 'vip':return ring(45,'m',2)+ring(41,'g',1.5)+radial(12,dot(50,7,1.7,'#fff3b4'))+
      line('M38 7Q50 2 62 7','#65ffc1',2)+shine(22,15,7)+
      path('M23 90 29 80H71L77 90 71 100H29Z','a','#1c1111',2)+
      line('M35 85 40 95 45 85M50 85V95M57 96V85H65Q71 91 65 91H57','#161015',3);
    default:return '';
  }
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
  const w=pixels(size), wide=id==='imperial';
  if(!icons.has(id)) {
    const body=shop(id);
    if(!body) return '';
    icons.set(id,image(body,wide?'0 0 146 100':'0 0 100 100'));
  }
  const glow=id==='diamond'?'#ad96ff47':id==='clover'||id==='reroll'?'#64ffc22e':'#ffb34e16';
  return `<img class="ug-art" alt="" draggable="false" width="${w}" height="${wide?w*100/146:w}" style="font-size:${w*.32}px;--ug-glow:${glow}" src="${icons.get(id)}">`;
}

// Один рисунок для остатка, цены, пополнения и отдельной крупной звезды.
export const starMark=()=>`<span class="sh-star">★${gameArt('star',18)}</span>`;
export const starPrice=amount=>`<span class="sh-amount">${amount} ${starMark()}</span>`;
export function avatar(label,frame='',size=40,view) {
  const n=pixels(size);
  const name=String(label??'');
  const initial=(name.match(/[\p{L}\p{N}]+/gu)??[]).slice(0,2)
    .map(word=>Array.from(word)[0].toUpperCase()).join('')||'@';
  let tone=207;
  for(const char of name)tone=(tone*31+char.codePointAt(0))%360;
  const url=personalPhoto(view);
  const photo=url?`<img class="ug-photo" alt="" referrerpolicy="no-referrer" draggable="false" width="${n}" height="${n}" src="${url}">`:'';
  if(frame&&!rims.has(frame)) {
    const body=frameArt(frame);
    if(body) rims.set(frame,image(body,'-10 -10 120 120'));
  }
  const rim=rims.has(frame)?`<img class="ug-rim" alt="" draggable="false" src="${rims.get(frame)}">`:'';
  return `<span class="ug-avatar" aria-hidden="true" style="width:${n}px;height:${n}px;font-size:${n}px;--avatar-tone:${tone}"><span class="ug-initial${initial.length>1?' pair':''}">${initial}</span>${photo}${rim}</span>`;
}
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
