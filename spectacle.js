// Световые сцены работают по часам самой крутки. Никаких бросков удачи,
// доплат, ожидания картинок или таймеров, задерживающих следующий ход.
import { gradeOf } from './editions.js';
import { hasSpotlight, priceBand } from './discovery.js';
import { mutationOf } from './mutations.js';

// Индекс — ячейка в regalia.webp. Четвёртый столбец — слой туманности.
const themes = [
  ['echo',          '#77f7ff','#579dff',0],
  ['constellation', '#ffe792','#ffd077',6],
  ['discharge',     '#a3ffb5','#31e9d8',2],
  ['mirror',        '#d6bcff','#9291ff',3],
  ['code',          '#6dffba','#55f7ef',2],
  ['split',         '#ff8ac6','#48f4ff',4],
  ['singularity',   '#ffb579','#ff6388',1],
  ['ripple',        '#77eaff','#548dff',0,7],
  ['meteor',        '#ffbf78','#ff7052',1,11],
  ['bloom',         '#ffacd9','#eb78ff',4,14],
  ['pulse',         '#ff819d','#ff477e',1,5],
  ['star',          '#76edff','#8391ff',0],
  ['moon',          '#e0b0ff','#8398ff',3],
  ['sun',           '#ffe49a','#ffa656',6],
  ['prism',         '#ffbbd9','#c18aff',4],
  ['zenith',        '#fff2a1','#9ecaff',7],
  ['portal',        '#b6a2ff','#64f5ff',3,8],
];
const stones = [11,11,11,13,12,14,11,12,15,15,12,13,14,15];
const tierMist = [0,0,0,6,3,4,0,7,5,6,2,1,3,6];
// У тонированной вспышки nova сохраняются белая сердцевина и прозрачность.
const hues = [157,-19,110,229,291,180,1,142];
const tint = ['','','','#ffdc99','#d0a6ff','#ff9fbf','#92efff','#a5baff','#ffd7f3','#ffea97','#acff84','#ff9471','#e4caff','#fff7a1'];
const sealXY = i => `${i%4*100/3}% ${Math.floor(i/4)*100/3}%`;

export function lightOf(item) {
  if (!hasSpotlight(item)) return null;
  const mutation = mutationOf(item);
  const word = item.word?.tier;
  const grade = gradeOf(item);
  const mark = mutation ? themes.findIndex(row=>row[0]===mutation.id) : -1;
  const emblem = mark >= 0 ? mark :
    [1,2,3].includes(word) ? 10+word : stones[grade];
  const [theme,base,second,mist,seal=emblem] = themes[emblem];
  const main=mark>=7 ? mutation.color||base : base;
  const pure = !mutation && !word;
  const level = grade >= 8 || mark===6 ? 3 :
    grade >= 6 || mark >= 3 ? 2 : 1;
  const band=priceBand(item);
  const crest=mutation ? 'mutation' : band===2 ? 'crown' : 'gem';
  return {theme,emblem:seal,level,band,crest,
    main:crest==='crown'?'#ffda71':pure&&tint[grade]||main,
    second:crest==='crown'?'#ff8938':second,
    mist:pure?tierMist[grade]:mist};
}

export function sampleSeal(item) {
  const light=lightOf(item);
  if(!light)return '';
  return `<span class="ug-seal" aria-hidden="true" style="--fx-seal:${sealXY(light.emblem)};--fx-main:${light.main}"></span>`;
}

const repeat = (count, draw) => Array.from({length:count},(_,i)=>draw(i)).join('');
const point = (angle, distance) => [
  Math.round(Math.cos(angle)*distance*10)/10,Math.round(Math.sin(angle)*distance*10)/10];
const star = (x,y,r) => `<path transform="translate(${x} ${y}) scale(${r})" fill="currentColor"
  stroke="none" d="M0-1Q.07-.08.78 0Q.07.08 0 1Q-.07.08-.78 0Q-.07-.08 0-1"/>`;
const trace = (d,extra='') => `<path pathLength="1" class="uf-trace" d="${d}" ${extra}/>`;
const twin = (shape) => shape+`<g transform="rotate(180)">${shape}</g>`;
const compass = `<circle r="77" stroke-dasharray=".8 5.25" opacity=".8"/>
  <circle r="68" stroke-dasharray="53 6 22 5 15 6" opacity=".66"/>
  <circle r="57" stroke-dasharray="5 6 115 53" opacity=".44"/>
  ${repeat(8,i=>`<g transform="rotate(${i*45})"><path d="M0-62V-82"/>
    ${i%2?'':`<path d="M-5-75L0-85 5-75 0-65Z" fill="currentColor"/>`}</g>`)}`;

// Каждая фигура рисуется под буквами, на одном общем слое из двух половин.
// Статичные контуры переиспользуются; никаких идентификаторов SVG между строками.
const gates = repeat(2,i=>{
  const r=i?95:134;
  return `<g stroke="${i?'currentColor':'var(--fx-main)'}">
    <circle r="${r}" opacity=".21" stroke-width="10"/>
    <circle r="${r}" stroke-width="3" stroke-dasharray="${i?'88 14 4 43':'120 20 6 22'}"/>
    <path d="M0 ${-r}A${r} ${r} 0 0 1 ${r} 0" stroke="white" stroke-width="2"/>
    ${star(r,0,13)}${star(-r,0,7)}</g>`;
});
function spinGates(groups,turn) {
  groups[0].style.transform=`rotate(${turn}deg)`;
  groups[1].style.transform=`rotate(${55-turn*1.35}deg)`;
}
function pattern(theme) {
  switch(theme) {
    case 'echo':
      return twin(repeat(4,i=>`<ellipse cx="${-51-i*24}" cy="0" rx="${62-i*7}" ry="${115-i*9}"
        transform="rotate(-24)" stroke-width="${2.2-i*.43}" opacity="${1-i*.17}"/>`)+
        trace('M-196 31C-118-173-44-132-7-61')+star(-79,-106,10));
    case 'constellation':
      return twin(trace('M-196 0L-157-82 -118-55 -75-122 -42-74 24-89 84-60 133-108 195-50')+
        '<path opacity=".6" stroke-dasharray="2 4" d="M-157-82L-75-122 -36-142 -42-74 -118-55M24-89L60-116 133-108 184-124"/>'+
        '<path fill="currentColor" opacity=".12" d="M-157-82L-118-55 -75-122ZM24-89L84-60 133-108Z"/>'+
        '<circle cx="-75" cy="-122" r="13"/><circle cx="133" cy="-108" r="8"/>'+
        [[-157,-82,8],[-118,-55,4],[-75,-122,10],[-42,-74,6],[24,-89,7],[84,-60,5],[133,-108,10],[184,-124,4]].map(p=>star(...p)).join(''));
    case 'discharge':
      return twin(trace('M-201 18L-158-11 -180-15 -95-89 -110-58 -53-76 -65-45 -13-65 68-140 24-57 96-85 70-60 138-93 213-40','stroke-width="2.4"')+
        '<path d="M-95-89L-86-127 -66-134 -52-161M-53-76L-29-102 -14-100 11-128M24-57L76-60 107-98 120-127 174-133"/>'+
        star(-95,-89,14)+star(67,-139,8));
    case 'mirror':
      return twin(trace('M-177 0L-90-87 -42-46 17-120 128-7 166-48 200-11')+
        '<path d="M-175 2L-90-87 -105 1ZM-90-87L-73-1 -46-44ZM-6-94L17-120 34-28Z" fill="currentColor" opacity=".24"/>'+
        repeat(5,i=>`<path d="M${-178+i*13} ${81+i*5}h${137-i*16}"/>`)+star(17,-120,12));
    case 'code':
      return twin(repeat(15,i=>`<path d="M${-181+i*25} ${-122+(i*41)%53}v${28+(i*37)%77}"
        stroke-dasharray="${i%3===0?'2 4':i%3===1?'7 3':'1 5'}" stroke-width="${1+i%3}" opacity="${.27+.1*(i%6)}"/>`)+
        trace('M-193 17H-170L-128-25V-71H-99L-78-92H-42M43-68H73L102-97H127L160-130H183')+
        '<circle cx="-42" cy="-92" r="4"/><circle cx="43" cy="-68" r="3"/>');
    case 'split':
      return twin(repeat(2,i=>`<g transform="translate(${i?-8:8} 0)" stroke="${i?'#62ffff':'#ff699f'}">
        ${trace('M-203 5H-163L-67-91H-96L-50-137M22-76H83L163-155','stroke-width="2"')}
        <path fill="${i?'#62ffff':'#ff699f'}" opacity=".3" d="M-196 4L-117-75H-97L-178 4ZM75-59L140-124H160L95-59Z"/>
        <path d="M-157-47H-111M-124-112H-108M114-69H202"/></g>`));
    case 'singularity':
      return `<g transform="rotate(-19)">
        <circle r="101" fill="#030716" fill-opacity=".72" stroke-width="1.7"/>
        <circle r="108" stroke-width="4" opacity=".34"/>
        <circle r="114" stroke-dasharray="68 21 9 2 79 60"/>
        ${trace('M-226 4Q-110-92 133-36T67 49Q-196 55-226 4Z','stroke-width="3"')}
        <path fill="currentColor" opacity=".67" d="M-229-5Q-81 70 232 0Q62 111-229-5"/>
        ${repeat(4,i=>`<ellipse rx="${212-i*13}" ry="${52+i*5}" opacity="${.9-i*.18}" stroke-dasharray="119 34 56 33"/>`)}
        ${star(70,-81,14)+star(-105,14,10)}</g>`;
    case 'ripple':
      return twin(repeat(3,i=>`<ellipse cx="84" rx="${45+48*i}" ry="${39+43*i}"
        stroke-width="${3-i}" opacity="${1-i*.23}"/>`));
    case 'meteor':
      return repeat(7,i=>{
        const x=i*59-190,y=(i*97)%217-104;
        return `<path d="M${x} ${y}l142-158-136 161Z" fill="currentColor"/>`+star(x,y,7+i%4);
      });
    case 'bloom':
      return repeat(10,i=>`<path transform="rotate(${36*i})" d="M0-20Q-73-90 0-151Q73-90 0-20Z"
        fill="currentColor" fill-opacity=".19" stroke-width="2"/>`);
    case 'pulse':
      return '<path stroke-width="4" d="M-210 0H-160L-124-56 -89 36 -56-127 -14 119 27-44 53 0H89L116-69 145 38 162 0H208"/>';
    case 'portal':
      return gates;
    case 'prism':
      return twin(repeat(4,i=>`<path transform="rotate(${i*45})" d="M-70-71L0-140 72-70 0-107Z" opacity=".7"/>`)+
        trace('M-200 0L-110-89 -56-89 -9-134 103-53 145-94 208-30')+star(-110,-89,13));
    case 'sun':
      return `<circle r="99"/><circle r="106" stroke-dasharray="3 5"/>`+
        repeat(32,i=>`<path transform="rotate(${i*11.25})" d="M-2-111L0-${i%2?124:149} 2-111Z"
          fill="currentColor" opacity="${i%4?.48:.98}"/>`);
    case 'moon':
      return twin('<path fill="currentColor" opacity=".27" d="M-93 78Q-180-57-14-128Q-150-29-93 78"/>'+
        '<path d="M-127 65Q-169-99-9-132"/>'+trace('M-211-17Q-65-162 185-59')+star(-96,-105,13)+star(128,-74,6));
    case 'zenith':
      return `<circle r="105" stroke-width=".8" stroke-dasharray="38 4 2 4 1 6"/>
        <circle r="130" opacity=".65" stroke-width="2" stroke-dasharray="1 9.21"/>
        ${repeat(8,i=>`<g transform="rotate(${i*45})">
          <path d="M-21-85L0-146 21-85 0-117Z" fill="currentColor" opacity=".34"/>
          <path d="M-38-94L0-127 38-94M-25-91L0-113 25-91"/>
          ${star(0,-128,i%2?7:13)}</g>`)}
        ${twin(trace('M-191-36Q-132-127 0-147Q147-132 191-36')+star(-138,-87,10))}`;
    default:
      return twin(trace('M-202 0Q-156-104-66-96L0-139 66-96Q156-104 202 0')+
        repeat(6,i=>`<g transform="rotate(${i*30-75})">${star(0,-117,i%2?6:11)}</g>`)+
        '<circle r="96" opacity=".45" stroke-dasharray="23 5 2 1"/>');
  }
}

const orbit = `<svg class="uf-clock" viewBox="-93 -93 186 186" fill="none" stroke="currentColor" stroke-width="1.3">${compass}</svg>`;
const drawings = new Map();
// Две дуги по краям кадра: середина свободна даже при 12 знаках.
// Каждая дуга движется целиком, без отдельной анимации на каждый осколок.
function sparks(level) {
  return repeat(2,layer=>`<svg class="uf-sparks" viewBox="0 0 360 224" preserveAspectRatio="none">
    ${repeat(6+level*3,i=>{
      const x=17+(i*79+layer*37)%328;
      const y=13+(i*19+layer*13)%57;
      const r=3+(i*5+layer*7)%7;
      const color=['var(--foil)','var(--prism)','#fff8d7','var(--metal)'][(i+layer)%4];
      const glyph=i%3===0?star(0,0,r+3):i%3===1?
        `<path d="M0 -${r} 4 0 0 ${r} -4 0Z" fill="currentColor"/><path d="M0 -${r} 0 ${r} -4 0Z" fill="#fff" opacity=".6"/>`:
        `<path d="M-2 -${r}L3 -${r+3} 2 ${r} -3 ${r+2}Z" fill="currentColor"/>`;
      return `<g transform="translate(${x} ${layer?224-y:y}) rotate(${(i*67%114)-57})" color="${color}">${glyph}</g>`;
    })}</svg>`);
}
function artwork({theme,level},compact,crowned) {
  const key = `${theme}-${level}-${compact}-${crowned}`;
  if (!drawings.has(key)) {
    const motif=`<svg class="uf-map" viewBox="-200 -160 400 320" fill="none" stroke="currentColor" stroke-width="1.1"
      stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="none">${pattern(theme)}</svg>`;
    const jewels = crowned ? `<span class="uf-crown">${orbit}<span class="ug-seal"></span></span>` : '';
    const light = `<span class="uf-heart"></span><span class="uf-mist"></span>${motif}
      <span class="uf-ring"></span><span class="uf-horizon"></span>${jewels}`;
    // У каждой звезды своя траектория. Разбивка на группы даёт разную глубину.
    const stars = compact ? 4 : 7+level*3;
    const dust = repeat(2, layer=>`<svg class="uf-stars" viewBox="-200 -160 400 320" preserveAspectRatio="none">
      ${repeat(stars,i=>{
        const [x,y]=point((i*2.399+layer*.87),87+((i*37+layer*51)%100));
        const yy=Math.round(y*.8);
        return (i+layer)%3===0 ? star(x,yy,layer?3.5+i%4:4.5+i%5)
          : `<circle cx="${x}" cy="${yy}" r="${.9+((i*7)%4)*.36}" fill="currentColor"/>`;
      })}</svg>`);
    // У самых ценных находок тонкие лучи расходятся от места остановки.
    // Две дуги вместо полного диска оставляют свободными ник и его цену.
    const rays=compact||level<2 ? '' : `<svg class="uf-rays" viewBox="-200 -160 400 320" preserveAspectRatio="none">
      ${twin(repeat(level===3?25:14,i=>{
        const angle=(i*2.399)%2.27+.43;
        const start=point(angle,68+i*29%52),tip=point(angle,137+i*73%61);
        const end=point(angle+.009,68+i*29%52);
        return `<path d="M${start}L${tip} ${end}Z" fill="currentColor" opacity="${.4+i%7*.1}"/>`+
          (i%4?'':star(...tip,4+i%6));
      }))}</svg>`;
    drawings.set(key, light+dust+rays+(!compact&&!crowned?sparks(level):''));
  }
  return drawings.get(key);
}

const clamp=n=>Math.max(0,Math.min(1,n));
const out=n=>1-(1-clamp(n))**3;
const smooth=t=>{const x=clamp(t);return x*x*(3-2*x);};

// Пропуски при первой загрузке текстур не должны портить весь показ.
// После четырёх частых задержек остаёмся в лёгком режиме до конца сцены.
export function framePressure(previous) {
  let slow=0,steady=0;
  return now=>{
    if(slow===4)return true;
    if(now-previous>35){
      slow++;
      steady=0;
    }else if(slow&&++steady===5){
      slow--;
      steady=0;
    }
    previous=now;
    return slow===4;
  };
}

function paint(el,opacity,transform) {
  el.style.opacity=opacity.toFixed(3);
  if(opacity>.002)el.style.transform=transform;
}

// Рисуем только геометрию: у слоя нет текстового содержимого. Нули и
// единицы не могут попасть в буфер обмена вместе с настоящим ником.
function bits() {
  return repeat(16,col=>{
    const stream=repeat(8,row=>{
      const x=col*24+12, y=row*22+(col*7)%14;
      return ((row*3+col*13+row*col)%11<6) ? `M${x} ${y}h6v10h-6Z` : `M${x} ${y+3}l4-3v10m-3 0h6`;
    });
    return `<path d="${stream}" opacity="${.35+col%5*.15}"/>`;
  });
}
function ink(theme,count) {
  const svg=(content,box='0 0 360 112')=>`<svg viewBox="${box}" preserveAspectRatio="none" stroke="currentColor"
    fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${content}</svg>`;
  switch(theme) {
    case 'echo':
      return '<span class="uf-scan"></span><span class="uf-scan"></span>';
    case 'ripple':
      // The leading @ and its .07em gap offset each monospaced glyph.
      return repeat(count,i=>`<i style="left:calc(50% + ${i+1-count/2}ch + .035em)"></i>`);
    case 'meteor':
      return svg(repeat(8,i=>`<g>
        <path d="M0 0L${i%2?53:84} ${i%2?-36:-57} 3 2Z" fill="currentColor" stroke="none"/>
        <path d="M0 0L23-15" stroke="white" stroke-width="1.2"/>
        ${star(0,0,5+i%4)}</g>`));
    case 'bloom':
      return svg(repeat(2,side=>`<g transform="translate(${side?'301 79':'59 33'})">
        ${repeat(6,i=>`<path transform="rotate(${i*60})" d="M0-3C-21-19-4-35 0-29C4-35 21-19 0-3Z"
          fill="currentColor" fill-opacity=".38" stroke-width="1.4"/>`)}
        <circle r="4" fill="white"/></g>`));
    case 'pulse':
      return svg(trace('M4 79H57L72 72 82 83 92 56 103 91 113 73 123 79H206L220 71 233 83 245 51 258 92 269 70 282 79H356'));
    case 'portal':
      return svg(gates,'-200 -160 400 320');
    case 'constellation': {
      const n=Math.max(3,Math.min(count,9));
      const coords=Array.from({length:n},(_,i)=>[Math.round(54+276*i/(n-1)),[19,9,23,14,7,17,11][i%7]]);
      const ribbon='M'+coords.map(p=>p.join(' ')).join('L');
      return svg(trace(ribbon)+coords.map(([x,y],i)=>`<g>${star(x,y,i%3?6:9)}
        <circle cx="${x}" cy="${y}" r="3" fill="white" opacity=".8"/></g>`).join(''));
    }
    case 'discharge':
      return svg(trace('M-3 73L25 44 22 58 64 25 57 42 98 18 115 30 157 12 132 34 184 25 207 37 258 15 247 35 304 23 297 35 327 28 365 55','stroke-width="2.6"')+
        '<path opacity=".7" d="M64 25L54 21 51 9 22 12M132 34L116 39 107 52 75 58M207 37L204 58 235 62 218 79 242 86M304 23L318 13 341 17 349 3"/>');
    case 'mirror':
      return '<span class="uf-water"></span>';
    case 'code':
      return svg(bits(),'0 0 384 156');
    case 'split':
      return '<span class="uf-shear"></span><span class="uf-shear"></span>';
    case 'singularity':
      return svg(repeat(31,i=>{
        const [u,v]=point(i*2.39,110+i*7%83);
        return `<circle cx="${180+u}" cy="${56+v*.39}" r="${.8+i%4*.52}" fill="currentColor" stroke="none"/>`;
      })+'<ellipse cx="180" cy="56" rx="155" ry="38" stroke-width="1.2" stroke-dasharray="82 14 3 6 11 8"/>');
  }
}

// Мутация проявляется на самой надписи только после фиксации последнего
// знака. В многорядном результате достаточно рисунка на заднем плане.
function inscribe(face,theme,count) {
  const layer=face.ownerDocument.createElement('span');
  layer.className=`uf-etch uf-${theme}`;
  layer.setAttribute('aria-hidden','true');
  layer.innerHTML=ink(theme,count);
  if(theme==='ripple')layer.style.fontSize=face.querySelector('.uc-name')?.style.getPropertyValue('--uc-font')||'12cqw';
  const petals=theme==='bloom'?layer.querySelectorAll('path'):[];
  face.append(layer);
  const letters=theme==='mirror'||theme==='split' ?
    face.querySelectorAll('.ug-roll-glyph,.uc-name') : [];
  for(const letter of letters){
    if(theme==='mirror')letter.setAttribute('data-uf-mirror',letter.textContent);
    else letter.classList.add('uf-twin');
  }
  const [a,b]=layer.children;
  const nodes=layer.querySelectorAll('g'),line=layer.querySelector('.uf-trace');
  const draw=p=>{
    const alpha=1-smooth((p-.61)/.39);
    const step=smooth(p/.76);
    layer.style.opacity=alpha;
    switch(theme){
      case 'ripple':
        for(let i=0;i<count;i++){
          const age=clamp((p-.34*i/Math.max(1,count-1))/.66);
          paint(layer.children[i],.8*Math.sin(Math.PI*age),`translate(-50%,-50%) scale(${.35+2.55*out(age)})`);
        }
        break;
      case 'meteor':
        nodes.forEach((g,i)=>{
          const age=clamp((p-.057*(i*5%8))/.6);
          paint(g,Math.sin(Math.PI*age),`translate(${64+42*i-185*age}px,${-12+i%3*12+126*age}px)`);
        });
        break;
      case 'bloom':
        petals.forEach((petal,i)=>{
          const open=out((p-.04*(i%6)-.08*(i>5))/.59);
          paint(petal,open,`rotate(${60*i+38*(1-open)}deg) scale(${.23+.77*open},${.44+.56*open})`);
        });
        break;
      case 'portal':
        spinGates(nodes,165*p);
        break;
      case 'pulse':
        line.style.strokeDashoffset=1-clamp(p/.8);
        break;
      case 'echo':
        paint(a,1,`translateX(${smooth(p/.68)*850}%)`);
        paint(b,.65,`translateX(${smooth((p-.18)/.75)*850}%)`);
        break;
      case 'constellation':
        line.style.strokeDashoffset=1-step;
        nodes.forEach((g,i)=>{g.style.opacity=clamp((step-i/(nodes.length-1)) * 14+.65);});
        break;
      case 'discharge':
        line.style.strokeDashoffset=1-out(p/.59);
        paint(a,.18+.78*(1-smooth((p-.25)/.54)),`translateY(${(1-step)*8}%)`);
        break;
      case 'mirror':
        face.style.setProperty('--uf-drift',`${Math.sin(p*15)*alpha*.055}em`);
        face.style.setProperty('--uf-alpha',alpha*.69);
        break;
      case 'code':
        paint(a,.74,`translateY(${-29+44*p}%)`);
        break;
      case 'split': {
        const shift=Math.sin(Math.PI * smooth(p/.8));
        face.style.setProperty('--uf-shift',`${shift*.135}em`);
        paint(a,shift*.72,`translateX(${12*shift}%)`);
        paint(b,shift*.72,`translateX(${-12*shift}%)`);
        break;
      }
      case 'singularity':
        paint(a,alpha*.87,`rotate(${-23+48*p}deg) scale(${1.53-.94*step})`);
    }
  };
  const remove=()=>{
    layer.remove();
    for(const letter of letters) {
      letter.removeAttribute('data-uf-mirror');
      letter.classList.remove('uf-twin');
    }
    if(letters.length)for(const key of ['--uf-shift','--uf-alpha','--uf-drift'])face.style.removeProperty(key);
  };
  return {draw,remove};
}

// Вход: t=0 — остановка последней буквы, 1 — конец короткого послесвечения.
// Абсолютное время не даёт эффектам догонять сцену после пропуска кадров.
export function mountSky(parent,item,compact=false,outro=false) {
  const light=lightOf(item);
  if (!light) return;
  const {main,second,emblem,theme,mist,level}=light;
  const sky=parent.ownerDocument.createElement('span');
  sky.className=`ug-sky uf-${theme}${compact?' uf-compact':''}`;
  sky.setAttribute('aria-hidden','true');
  sky.setAttribute('data-power',level);
  parent.style.setProperty('--fx-main',main);
  parent.style.setProperty('--fx-second',second);
  parent.style.setProperty('--fx-hue',hues[mist]+'deg');
  sky.style.setProperty('--fx-mist', `${mist%4*100/3}% ${Math.floor(mist/4)*100}%`);
  sky.style.setProperty('--fx-seal',sealXY(emblem));
  const etched=!!mutationOf(item) && !(outro&&compact);
  const crowned=!compact&&!outro;
  sky.innerHTML=artwork(light,compact,crowned);
  // Ограничиваем свет областью ника. Заголовок, цена и кнопки не должны
  // терять контраст при разных высотах экрана.
  const focus=outro&&!compact&&parent.querySelector?.('.name-focus');
  (focus||parent).append(sky);
  const [heart,mistEl,map,ring,horizon]=sky.children;
  const crown=crowned?sky.children[5]:null;
  const [far,near,extra]=Array.from(sky.children).slice(crowned?6:5);
  const rays=!compact&&level>=2?extra:null;
  const fragments=sky.querySelectorAll?.('.uf-sparks')||[];
  const traces=sky.querySelectorAll?.('.uf-trace')||[];
  const strength=.68+level*.106;
  let visible=false,frugal=false,detail,traced=false;
  const remove=()=>{
    detail?.remove();
    detail=null;
    sky.remove();
  };
  const draw=(t,slow=false)=>{
    if(t>=1){
      remove();
      return;
    }
    if (!heart || t<-2.85) return;
    if(!visible){sky.style.visibility='visible';visible=true;}
    if(slow&&!frugal){
      frugal=true;
      sky.setAttribute('data-frugal','');
      detail?.remove();
      detail=null;
    }
    if(etched && t>=0 && !frugal) {
      if(!detail&&t<.42) {
        const face=parent.querySelector('.ug-roll-plate,.uc-full:not(.uc-rolling)');
        if(face)detail=inscribe(face,theme,item.name.length);
      }
      detail?.draw(t);
    }
    const rush = smooth((t+2.85)/2.4);
    const pull = smooth((t+1.52)/1.52);
    const hit = out(t/.245);
    const settle = out(t);
    // В конце прокрутки остаётся свет за плашкой. Карточка подхватывает его
    // с той же яркостью, без чёрного кадра и второй резкой вспышки.
    const wave = t<0 ? 0 : (1-smooth(t/.83))*(outro ? .64*smooth(t/.29) : 1);
    const after = outro ? (.54+.46*smooth(t/.26))*(1-smooth((t-.38)/.62))
      : 1-.46*smooth((t-.45)/.55);
    const rise = .23*rush+.32*pull;
    const rotation=theme==='singularity' ? t*26+settle*68 : theme==='mirror'?0:t*4+settle*6;
    const alpha = clamp(rise+wave*.52)*strength*after;
    const radius = outro ? 1.15+.09*settle : 1.24-.48*pull+.39*settle;
    paint(heart,alpha,`scale(${.72+.35*rush+.18*hit})`);
    paint(mistEl,alpha*(.54+.33*wave),`scale(${radius}) rotate(${rotation}deg)`);
    if(!frugal) {
      if(!traced){
        const trace=outro?1:Math.min(1,.53*rush+.34*pull+.13*hit);
        for(const path of traces)path.style.strokeDashoffset=1-trace;
        traced=trace>=1;
      }
      let pose=`scale(${.92+.08*rush-.085*pull+.14*settle})`;
      switch(theme){
        case 'singularity':pose+=` rotate(${rotation*.48}deg)`;break;
        case 'echo':pose=`scale(${1.23-.43*pull+.41*settle},${.87+.13*rush})`;break;
        case 'mirror':pose=`scaleY(${.66+.34*pull+.1*wave})`;break;
        case 'code':pose+=` translateY(${(t+.28)*7}%)`;break;
        case 'split':pose+=` skewX(${(1-hit)*pull*13}deg)`;break;
        case 'discharge':pose+=` scaleY(${.72+.28*pull+.18*wave})`;break;
        case 'ripple':pose=`scale(${.68+.72*settle})`;break;
        case 'meteor':pose+=` translate(${-39*t}%,${54*t}%)`;break;
        case 'bloom':pose=`rotate(${-27+36*settle}deg) scale(${.54+.62*settle})`;break;
        case 'pulse':pose+=` scaleY(${.5+.64*Math.sin(2*Math.PI*t)**2})`;break;
        case 'portal':
          if(!detail)spinGates(map.children,84*t);
          break;
        case 'sun':case 'prism':case 'zenith':pose+=` rotate(${t*7+27*(settle-.5)}deg)`;break;
        case 'moon':pose+=` rotate(${-17*t}deg)`;break;
      }
      paint(map,theme==='portal'&&detail ? 0 : clamp(.24*rush+.32*pull+.47*wave)*after,pose);
      paint(ring,wave*(.72+.16*level/3),`scale(${.36+1.04*out(t/.84)})`);
      if(rays)paint(rays,wave*.83,`scale(${.46+.76*out(t/.67)}) rotate(${9*settle}deg)`);
      for(let i=0;i<fragments.length;i++){
        const age=clamp((t-.03-i*.042)/.88);
        const spread=out(age);
        const y=(i?1:-1)*15*spread+26*age*age;
        paint(fragments[i],smooth(age/.15)*(1-smooth((age-.37)/.63)),
          `translateY(${y}%) rotate(${(i?1:-1)*(-8+13*age)}deg) scale(${.54+.56*spread},${.24+.72*spread})`);
      }
      paint(near,clamp(.6*rush+.63*wave)*after,`rotate(${7*t}deg) scale(${1.18-.53*pull+.66*settle})`);
    }
    paint(horizon,(pull*.43+wave*.57)*after,`scaleX(${.1+.63*pull+.52*hit})`);
    if(crown){
      const shine=out((t+1.28)/1.22);
      const tilt=(1-shine)*-33+Math.sin(hit*Math.PI)*8;
      const end=smooth((t-.55)/.45);
      const scale=.53+.47*shine+.21*hit-.18*settle-.3*end;
      paint(crown,shine*(1-end),`translate(-50%,-50%) translateY(${(1-shine)*58-12*end}%) scale(${scale}) rotate(${tilt}deg)`);
      if(!frugal)crown.firstElementChild.style.transform=`rotate(${rotation*2+32*pull+13*hit}deg)`;
    }
    paint(far,alpha*.88,`rotate(${-12*t}deg) scale(${1.35-.48*pull+.32*settle})`);
  };
  return {draw,remove};
}

// У карточек свой таймер остановки. Свет следует за ним и не задерживает игру.
export function playSky(group,delay,duration,onFinish) {
  if(!group.length)return ()=>{};
  const win=group[0].host.ownerDocument.defaultView;
  const scenes=group.map(({host,item,compact})=>mountSky(host,item,compact,delay===0));
  const start=win.performance.now(),pressure=framePressure(start);
  let id,stopped=false;
  function stop(){
    if(stopped)return;
    stopped=true;
    win.cancelAnimationFrame(id);
    for (const scene of scenes)scene?.remove();
    onFinish?.();
  }
  function frame(now){
    if(stopped)return;
    if (!group[0].host.isConnected || now-start>=delay+duration)return stop();
    const lowFPS=pressure(now);
    const elapsed=Math.max(0,now-start)-delay;
    const t=elapsed<0?elapsed*2.4/delay:elapsed/duration;
    for(const scene of scenes)scene?.draw(t,lowFPS);
    id=win.requestAnimationFrame(frame);
  }
  frame(start);
  return stop;
}
