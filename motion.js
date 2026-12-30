import { grades, gradeOf } from './editions.js';
import { stageName, nameSize } from './cards.js';
import { mutationOf } from './mutations.js';
import { lightOf } from './spectacle.js';
import { mutationArt, prizeMark } from './mutation-art.js';
import { isDiscovery } from './discovery.js';

export const rarity=item=>grades[gradeOf(item)];
// Масштабируем только анимации выдачи. Часы игры и задержка сети не меняются.
export const rollTime=ms=>ms*11/10;
// Для «Меньше движения» результат виден сразу. Повторный запуск
// доступен с той же частотой, что и при прокрутке барабанов.
export const spinInterval=fast=>fast?500:1850;
// С версии 2.5.0 бывшая «Легендарная» ступень носит имя «Частота».
export const protectedRoll=items=>items.some(item=>gradeOf(item)>=3);
const ease='cubic-bezier(.22,.75,.22,1)';
const pose=(zoom,y=0)=>`translate3d(0,${y}px,0) scale(${zoom})`;
const alphabet='abcdefghjkmnpqrstuvwxyz234567890';
const shift=steps=>`translate3d(0,${-steps*100}%,0)`;
const done=motion=>motion.finished.catch(()=>{}); // отмена при закрытии

export function beginRoll(stage,count,{fast,signal,tick,light}) {
  const outgoing=stage.firstElementChild;
  const repeat=stage.dataset.state==='result'||stage.dataset.state==='sample';
  const launch=fast?138:780;
  const period=fast?300:435, brake=fast?255:765, snap=fast?55:100;
  const motions=new Set();
  let stopped=false;
  function run(node,frames,{duration,delay=0,...options}){
    // Петля и торможение должны иметь одну скорость в точке перехода.
    const motion=node.animate(frames,{...options,duration:rollTime(duration),delay:rollTime(delay)});
    motions.add(motion);
    return motion;
  }
  function stop(){
    if(stopped)return;
    stopped=true;
    signal.removeEventListener('abort',stop);
    for(const motion of motions)motion.cancel();
    motions.clear();
    outgoing?.remove();
    dust.remove();
    grid.querySelectorAll('.uc-leaving').forEach(slot=>slot.remove());
    // При отмене не оставляем декоративные буквы на месте результата.
    for(const {item,reels} of rows)reels.forEach(({slot},i)=>{
      if(!slot.classList.contains('uc-locked'))slot.textContent=item?.name[i]??'•';
    });
  }

  const bounds=stage.getBoundingClientRect();
  const old=outgoing?.getBoundingClientRect();
  const focus=count===1&&outgoing?.querySelector('.name-focus .uc-name')?.getBoundingClientRect();
  const cells=Array.from({length:count},()=>`<div class="uc-cell">${stageName(null)}</div>`);
  stage.dataset.state='rolling';
  stage.innerHTML=`<div class="uc-grid uc-count-${count}" style="--count:${count}" aria-hidden="true">${cells.join('')}</div>`;
  const grid=stage.firstElementChild;
  grid.toggleAttribute('data-lit',!!light);
  grid.toggleAttribute('data-turbo',!!fast);
  if(old?.height){
    outgoing.inert=true;
    outgoing.setAttribute('aria-hidden','true');
    Object.assign(outgoing.style,{position:'absolute',margin:'0',pointerEvents:'none',
      top:`${old.y-bounds.y}px`,left:`${old.x-bounds.x}px`,width:`${old.width}px`,height:`${old.height}px`});
    stage.append(outgoing);
    const fade=run(outgoing,[{opacity:1,transform:pose(1)},{opacity:0,transform:pose(.97)}],
      {duration:fast||repeat?75:125,easing:ease,fill:'both'});
    done(fade).then(()=>outgoing.remove());
  }
  const target=focus&&grid.firstElementChild.getBoundingClientRect();
  const y=focus?focus.y+focus.height/2-target.y-target.height/2:0;
  // Разгон и ход барабанов идут одновременно с запросом в общий мир.
  // До ответа ни один цвет или знак не подсказывает будущую находку.
  const entry=run(grid,[
    {transform:pose(.91,y),opacity:0,easing:ease},
    {transform:pose(1.015),opacity:1,offset:fast?.65:.24,easing:ease},
    {transform:pose(1),opacity:1}
  ],{duration:launch});

  // The decorative strips never draw from the game's random source.
  let sequence=Math.floor(performance.now());
  function spin(slot){
    const strip=slot.firstElementChild;
    const seed=++sequence;
    const loop=Array.from({length:6},(_,i)=>alphabet[(seed*13+7*i)%alphabet.length]);
    strip.textContent=[...loop,...loop].join('\n');
    const motion=run(strip,[{transform:shift(0)},{transform:shift(loop.length)}],
      {duration:period,delay:-(seed*137%period),iterations:Infinity,easing:'linear'});
    return {slot,strip,motion,loop};
  }
  const rows=Array.from(grid.querySelectorAll('.uc-name'),host=>({
    host,reels:Array.from(host.querySelectorAll('.uc-slot'),spin)
  }));
  if(light)rows.forEach(({host},i)=>{
    const scan=document.createElement('span');
    scan.className='ug-scan';
    scan.setAttribute('aria-hidden','true');
    host.parentElement.prepend(scan);
    run(scan,[
      {transform:'translateX(-104%)',opacity:0},
      {opacity:.85,offset:.29},{opacity:.69,offset:.67},
      {transform:'translateX(104%)',opacity:0}
    ],{duration:fast?280:710,delay:fast?0:30+i*35,fill:'both',easing:'ease-in-out'});
  });
  const dust=document.createElement('span');
  dust.className='ug-trails';
  dust.setAttribute('aria-hidden','true');
  stage.append(dust);
  for(let i=0;light&&i<12;i++){
    const spark=document.createElement('i');
    spark.className='ug-roll-spark';
    const angle=i*2.4,radius=24+(i*7)%17;
    spark.style.left=`${50+radius*Math.cos(angle)}%`;
    spark.style.top=`${50+radius*Math.sin(angle)}%`;
    dust.append(spark);
    const at=n=>`rotate(${angle}rad) translate3d(${n}px,0,0)`;
    run(spark,[{transform:at(-23),opacity:0},{transform:at(0),opacity:.58,offset:.46},{transform:at(27),opacity:0}],
      {duration:fast?520:950,delay:-i*137,iterations:Infinity,easing:'linear'});
  }
  if(signal.aborted)stop();
  else signal.addEventListener('abort',stop,{once:true});

  // Batch reads around the length change, including the @ in the same move.
  function fit(items){
    rows.forEach((row,i)=>{row.item=items[i];});
    const changed=rows.filter(row=>row.reels.length!==row.item.name.length);
    if(!changed.length)return;
    const measure=()=>new Map(changed.flatMap(({host})=>
      Array.from(host.children,node=>[node,node.getBoundingClientRect()])));
    const before=measure(),leaving=new Map();
    for(const {host,reels,item} of changed){
      const n=item.name.length;
      // Keep the central reels in view, even when eight slots collapse to one.
      if(reels.length>n){
        const outer=reels.splice(0,Math.floor((reels.length-n)/2));
        for(const {slot,motion} of outer.concat(reels.splice(n))){
          slot.classList.add('uc-leaving');
          leaving.set(slot,motion);
        }
      }
      const left=Math.floor((n-reels.length)/2);
      let added=0;
      while(reels.length<n){
        const slot=reels[0].slot.cloneNode(true);
        if(added++<left){
          reels[0].slot.before(slot);
          reels.unshift(spin(slot));
        }else{
          host.append(slot);
          reels.push(spin(slot));
        }
      }
      host.style.setProperty('--uc-font',`${nameSize(n).toFixed(2)}cqw`);
    }
    for(const [slot,to] of measure()){
      const from=before.get(slot);
      const dx=from?from.left-to.left+(from.width-to.width)/2:0;
      const scale=from&&to.width?from.width/to.width:.8;
      const start={transform:`translateX(${dx}px) scale(${scale})`};
      if(!from)start.opacity=0;
      if(leaving.has(slot)){
        const fade=run(slot,[start,{transform:`translateX(${dx}px) scale(.8)`,opacity:0}],
          {duration:fast?55:80,easing:ease,fill:'both'});
        done(fade).then(()=>{leaving.get(slot).cancel();slot.remove();});
      }else{
        run(slot,[start,{transform:'translateX(0) scale(1)'}],{duration:fast?100:180,easing:ease});
      }
    }
  }

  async function land({slot,strip,motion,loop,phase},char,coast,impact){
    // Keep the current pair of glyphs. Coast and brake on a single timeline:
    // the first tangent matches the loop speed, the last tangent is horizontal.
    const offset=Math.floor(phase),fraction=phase-offset;
    const speed=loop.length/period;
    const start=fraction+speed*coast;
    const steps=Math.round(start+speed*brake/2);
    const travel=.045;
    const slope=speed*brake/(steps+travel-start);
    const letters=Array.from({length:steps},(_,i)=>loop[(offset+i)%loop.length]);
    strip.textContent=[...letters,char].join('\n');
    motion.cancel();
    const frames=[{transform:shift(start),offset:coast/(brake+coast),
      easing:`cubic-bezier(.333333,${slope/3},.666667,1)`},{transform:shift(steps+travel)}];
    if(coast)frames.unshift({transform:shift(fraction),offset:0});
    const slowing=run(strip,frames,{duration:brake+coast,fill:'both'});
    await done(slowing);
    if(stopped)return;
    slot.textContent=char;
    slot.classList.add('uc-locked','uc-hit');
    slowing.cancel();
    tick('lock');
    const recoil=run(slot,impact?[
      {transform:`${shift(travel)} scale(.96,1.05)`},
      {transform:'translateY(3%) scale(1.05,.94)',offset:.42},
      {transform:shift(0)}
    ]:[{transform:shift(travel)},{transform:shift(0)}],{duration:snap,easing:ease});
    done(recoil).then(()=>slot.classList.remove('uc-hit'));
  }

  // Запускаем только после ответа игры. Знак поднимается из барабана
  // в такт торможению, штрихи сходятся к последней паре букв.
  function charge(host,item,shine,until){
    const face=host.parentElement;
    const compact=rows.length>1;
    const trail=document.createElement('span');
    trail.className='ug-charge';
    trail.setAttribute('aria-hidden','true');
    face.style.setProperty('--foil',shine.main);
    face.style.setProperty('--prism',shine.second);
    face.dataset.prize=shine.crest;
    const lines=`<path d="M5 31 120 62M37 50 110 68M-18 77 91 82M5 140 118 105M34 151 130 106M50 21 146 66" />
      <path d="M33 8 103 51 77 38ZM-5 107 85 95 25 100ZM142 114 89 153 104 136Z" fill="currentColor"/>
      <circle cx="69" cy="68" r="2"/><circle cx="130" cy="120" r="2"/>`;
    trail.innerHTML=`<svg viewBox="0 0 360 170" preserveAspectRatio="none" fill="none" stroke="currentColor">
        ${lines}<g transform="translate(360) scale(-1 1)">${lines}</g></svg>
      ${compact?'':mutationArt(item)+prizeMark(shine.crest,item)}`;
    face.prepend(trail);
    const rays=trail.firstElementChild;
    run(rays,[
      {opacity:0,transform:'scale(1.56,1.32)'},
      {opacity:.85,offset:.46},{opacity:.36,transform:'scale(.81,.8)'}
    ],{duration:until,fill:'both',easing:'ease-in'});
    if(!compact&&shine.crest==='mutation'){
      const motif=trail.querySelector('.um-art');
      run(motif,[
        {opacity:0,transform:'scale(1.49) rotate(9deg)'},
        {opacity:.85,offset:.49},{opacity:.44,transform:'scale(1)'}
      ],{duration:until,fill:'both',easing:ease});
    }
    if(!compact)run(trail.lastElementChild,[
      {opacity:0,transform:'translateY(90%) rotate(-18deg) scale(.25)'},
      {opacity:1,transform:'translateY(-8%) rotate(5deg) scale(1.09)',offset:.7},
      {opacity:1,transform:'none'}
    ],{duration:until,fill:'both',easing:ease});
    return rays;
  }

  async function revealRow({item,host,reels},index,spread){
    const shine=lightOf(item);
    const level=isDiscovery(item)?shine.level:0;
    const tone=shine?.main||mutationOf(item)?.color||rarity(item).color;
    if(level||gradeOf(item))host.style.setProperty('--spin-ink',tone);
    const last=spread+index*(fast?25:52);
    const rays=light&&shine&&charge(host,item,shine,brake+last);
    const center=(reels.length-1)/2;
    const step=Math.min(fast?32:92,spread/Math.max(1,Math.floor(center)));
    await Promise.all(reels.map((reel,j)=>{
      // Short and long names finish in row order, even in a mixed batch.
      const coast=last-Math.min(j,reels.length-1-j)*step;
      return land(reel,item.name[j],coast,!!rays);
    }));
    if(stopped)return;

    // The last detent and the accent overlap. No separate reveal timeout.
    const duration=(fast?[75,100,125,160]:[125,160,200,240])[level];
    const peak=rays?Math.min(reels.length>=8?1.048:1.088,1.045+level*.014):[1.012,1.024,1.033,1.04][level];
    if(rays)run(rays,[
      {opacity:.36,transform:'scale(.81,.8)'},{opacity:.92,offset:.35},
      {opacity:0,transform:'scale(1.22,1.1)'}
    ],{duration,fill:'both',easing:ease});
    if(light){
      const gleam=document.createElement('i');
      gleam.className='uc-gleam';
      host.append(gleam);
      run(gleam,[{opacity:0,transform:'scaleX(.25)'},{opacity:[.36,.62,.8,1][level],offset:.3},
        {opacity:0,transform:'scaleX(1)'}],{duration,easing:ease});
    }
    const accent=run(host,[{transform:pose(1),easing:ease},{transform:pose(peak),offset:.36,easing:ease},
      {transform:pose(1)}],{duration});
    await done(accent);
  }

  async function settle(items){
    if(stopped)return;
    await done(entry);
    if(stopped)return;
    fit(items);
    grid.setAttribute('data-braking','');
    // Read every loop on the same document frame, before changing any text.
    for(const {reels} of rows)for(const reel of reels){
      reel.phase=(reel.motion.effect.getComputedTiming().progress??0)*reel.loop.length;
    }
    run(dust,[{opacity:1},{opacity:0}],{duration:brake,fill:'forwards'});
    const rings=Math.max(...rows.map(row=>Math.floor((row.reels.length-1)/2)));
    const spread=Math.min(fast?96:276,rings*(fast?32:92));
    await Promise.all(rows.map((row,i)=>revealRow(row,i,spread)));
    if(!stopped)tick('reveal');
  }
  return {settle,stop};
}
export function finishReveal(origin,fast){
  if(!origin?.length)return;
  const stage=document.getElementById('stage');
  if(!stage)return;
  const duration=rollTime(fast?160:280), gap=rollTime(fast?14:32);
  const names=[...stage.querySelectorAll('.name-focus .uc-name,.ug-series-row .nickname')];
  const ends=names.map(node=>node.getBoundingClientRect());
  stage.querySelector('.ug-batch')?.animate([{backgroundColor:'transparent',boxShadow:'none'},{}],
    {duration,easing:ease});
  const show=(el,delay=0,y=5)=>el?.animate([
    {opacity:0,transform:pose(1,y)},{opacity:1,transform:pose(1)}
  ],{duration:duration*.76,delay,easing:ease,fill:'backwards'});
  names.forEach((el,i)=>{
    const from=origin[i],end=ends[i];
    if(!from?.width||!end.width)return;
    const dx=from.x-end.x+(from.width-end.width)/2;
    const dy=from.y-end.y+(from.height-end.height)/2;
    el.animate([{transform:`translate3d(${dx}px,${dy}px,0) scale(${from.width/end.width})`},
      {transform:'translate3d(0,0,0) scale(1)'}],{duration,easing:ease,delay:i*gap,fill:'backwards'});
  });
  stage.querySelectorAll('.ug-series-row').forEach((row,i)=>{
    for(const node of row.querySelectorAll('.ug-series-caption,.ug-quote,.ic-right,.um-art'))
      node.animate([{opacity:0},{}],{delay:duration*.44+i*gap,duration:duration*.72,easing:ease,fill:'backwards'});
  });
  show(stage.querySelector('.series-footer'),duration*.62+gap*names.length);
  stage.querySelectorAll('.rarity,.ug-value,.name-meta,.ug-actions button,.ug-constellation').forEach((el,i)=>show(el,gap*i));
}
