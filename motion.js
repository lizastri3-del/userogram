import { grades, gradeOf } from './editions.js';
import { stageName, nameSize } from './cards.js';
import { mutationOf } from './mutations.js';
import { lightOf, mountSky, framePressure } from './spectacle.js';
import { mutationArt, prizeMark } from './mutation-art.js';
import { isDiscovery } from './discovery.js';
import { lengthText, percent } from './icons.js';

export const rarity=item=>grades[gradeOf(item)];
// Барабаны 2.4.5: длительность, задержанные позиции (с единицы) и время
// первой из двух остановок. У двух разных сцен одинаковая длительность.
const scenes=[
  {duration:6000,wait:[1,4],first:3650},
  {duration:7100,wait:[7,4],first:4220},
  {duration:7100,wait:[4,7],first:4000},
  {duration:6100,wait:[6,3],first:3710},
  {duration:5000,wait:[3],span:5},
  {duration:4100,wait:[]}
];
const single={duration:3420,wait:[1]};
const pair={duration:4410,wait:[1,2],span:2,first:1930};
export const rollTime=(ms,fast=false)=>fast?ms/4:ms;

// Сцену выбираем один раз на всю серию уже после выдачи ников сервером.
// Этот выбор не зависит от цены и не использует генератор розыгрыша.
export function rollPlan(items,fast=false,variant){
  const length=items.length===1?items[0].name.length:0;
  const scene=length===1?single:length===2?pair:
    scenes[variant]??scenes[Math.floor(Math.random()*scenes.length)];
  return items.map(({name},row)=>{
    const n=name.length,units=Math.min(n,8);
    const at=ms=>rollTime(ms+115*row,fast);
    const ready=250+175*units,start=ready+275,reveal=scene.duration-880;
    const position=k=>Math.round((k-1)*(n-1)/((scene.span||8)-1));
    const held=n===1?[0]:[...new Set(scene.wait.map(position))];
    const focus=held.at(-1)??n-1;
    const regular=n-held.length;
    const sweep=held.length?195*Math.max(0,units-held.length-1):reveal-start;
    const step=regular>1?sweep/(regular-1):195;
    let order=0;
    const locks=Array.from({length:n},(_,i)=>at(
      i===focus?reveal:held.includes(i)?scene.first:start+step*order++
    ));
    return {ready:at(ready),locks,focus,end:at(scene.duration)};
  });
}

// При «Меньше движения» показываем ответ сразу, сохраняя защиту от повторов.
export const spinInterval=fast=>fast?500:1850;
// От «Легендарного» и выше действует защита выдачи.
export const protectedRoll=items=>items.some(item=>gradeOf(item)>=3);
const ease='cubic-bezier(.22,.75,.22,1)';
const pose=(zoom,y=0)=>`translate3d(0,${y}px,0) scale(${zoom})`;
const alphabet='abcdefghjkmnpqrstuvwxyz234567890';
const shift=steps=>`translate3d(0,${-steps*100}%,0)`;
const done=motion=>motion.finished.catch(()=>{}); // отмена при закрытии
const clamp=n=>Math.min(1,Math.max(0,n));

// Центр эффекта движется с буквой даже при повороте экрана. Внутри барабана
// полоска обрезана маской, поэтому искры лежат рядом с ней, на том же шрифте.
function sparks(host,focus,count,bright){
  const field=document.createElement('span');
  field.className='ug-roll-field';
  field.setAttribute('aria-hidden','true');
  field.style.left=`calc(50% + ${focus+1-count/2}ch + .035em)`;
  host.append(field);
  const compact=!!host.closest('.uc-grid:not(.uc-count-1)');
  const total=bright?(compact?10:24):(compact?5:9);
  const pulse=bright&&!compact?document.createElement('i'):null;
  if(pulse){
    pulse.className='ug-roll-pulse';
    field.append(pulse);
  }
  // Декоративные траектории не потребляют случайные числа игры.
  const points=Array.from({length:total},(_,i)=>{
    const node=document.createElement('i');
    node.className='ug-roll-spark';
    field.append(node);
    return {node,angle:i*2.4,seed:(i*37+count*7)%101/101};
  });
  let tile=-1;
  return (time,slow)=>{
    if(time>=1){field.remove();return;}
    const pull=clamp(1+time),burst=clamp(time);
    if(pulse&&!slow&&time>=0){
      const index=Math.min(11,Math.floor(burst*12));
      if(tile!==index){
        tile=index;
        pulse.style.backgroundPosition=`${tile%4*100/3}% ${Math.floor(tile/4)*50}%`;
      }
      pulse.style.opacity=.82*(1-burst*burst);
    }
    for(let i=0;i<points.length;i++){
      const {node,angle,seed}=points[i];
      if(slow&&i>=total/2){node.hidden=true;continue;}
      const phase=(seed+pull*1.75)%1;
      const a=angle+(time<0?(pull-1)*(2+seed):burst*.28);
      const radius=time<0?1.38-phase*.98:.42+seed*.5+(.88+seed*.46)*(1-(1-burst)**3);
      const x=Math.cos(a)*radius,y=Math.sin(a)*radius*.86+burst*burst*.38;
      const scale=(.65+seed)*(time<0?.7:1-burst*.5);
      node.style.opacity=time<0?Math.sin(phase*Math.PI)*Math.cbrt(pull):(1-burst)**1.5;
      node.style.transform=`translate(${x}em,${y}em) rotate(${a}rad) scale(${scale})`;
    }
  };
}

export function beginRoll(stage,count,{fast,signal,tick,light,variant}) {
  const started=performance.now();
  const outgoing=stage.firstElementChild;
  const repeat=stage.dataset.state==='result'||stage.dataset.state==='sample';
  const launch=rollTime(600,fast);
  const period=fast?330:478.5, snap=fast?55:100, travel=.045;
  const motions=new Set();
  let stopped=false,frame,finish;
  function run(node,frames,options){
    const motion=node.animate(frames,options);
    motions.add(motion);
    return motion;
  }
  function stop(){
    if(stopped)return;
    stopped=true;
    signal.removeEventListener('abort',stop);
    cancelAnimationFrame(frame);
    finish?.();
    for(const motion of motions)motion.cancel();
    motions.clear();
    for(const row of rows)row.scene?.remove();
    grid.querySelectorAll('.ug-charge,.ug-roll-field,.ug-roll-readout,.ug-scan,.uc-gleam').forEach(el=>el.remove());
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
  run(grid,[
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

  // Пока до остановки далеко, повторяем короткую ленту из шести букв.
  // Начинаем замедление с текущего символа и скорости этой ленты.
  function brake(reel,char,duration){
    const {strip,motion,loop}=reel;
    const phase=motion.effect.getComputedTiming().progress*loop.length;
    const offset=Math.floor(phase),fraction=phase-offset;
    const speed=loop.length/period;
    const steps=Math.max(1,Math.round(fraction+speed*duration/2));
    const slope=speed*duration/(steps+travel-fraction);
    const letters=Array.from({length:steps},(_,i)=>loop[(offset+i)%loop.length]);
    strip.textContent=[...letters,char].join('\n');
    motion.cancel();
    reel.slowing=true;
    reel.motion=run(strip,[
      {transform:shift(fraction),easing:`cubic-bezier(.333333,${slope/3},.666667,1)`},
      {transform:shift(steps+travel)}
    ],{duration,fill:'both'});
  }

  function land(reel,char,impact,held){
    const {slot,motion}=reel;
    reel.locked=true;
    slot.textContent=char;
    slot.classList.add('uc-locked','uc-hit');
    motion.cancel();
    tick('lock');
    if(stopped)return;
    const recoil=run(slot,held?[
      {transform:`${shift(travel)} rotate(-7deg) scale(1.31)`},
      {transform:'translateY(3%) rotate(2deg) scale(.93)',offset:.33},
      {transform:'translateY(0) scale(1.025)',offset:.65},
      {transform:shift(0)}
    ]:impact?[
      {transform:`${shift(travel)} scale(.96,1.05)`},
      {transform:'translateY(3%) scale(1.05,.94)',offset:.42},
      {transform:shift(0)}
    ]:[{transform:shift(travel)},{transform:shift(0)}],{duration:held&&impact?rollTime(360,fast):snap,easing:ease});
    done(recoil).then(()=>slot.classList.remove('uc-hit'));
  }

  // Ноль эффекта — остановка последней буквы в своей строке.
  function charge({host,item,reels},shine,focus,until,span){
    const face=host.parentElement;
    const cell=face.parentElement;
    const compact=rows.length>1;
    const n=reels.length,held=reels[focus].slot;
    const field=sparks(host,focus,n,!!shine);
    let sky,flare,odds;
    if(shine){
      cell.classList.add('uc-lit');
      face.style.setProperty('--foil',shine.main);
      face.style.setProperty('--prism',shine.second);
      face.dataset.prize=shine.crest;
      sky=mountSky(cell,item,compact);
      const plate=document.createElement('span');
      plate.className='ug-charge';
      plate.setAttribute('aria-hidden','true');
      plate.innerHTML=(compact?'':mutationArt(item))+'<i class="ug-roll-flare"></i>';
      face.prepend(plate);
      flare=plate.lastElementChild;
      run(plate,[{opacity:0,transform:'scaleX(1.05)'},{opacity:1,transform:'none'}],
        {duration:until*.49,easing:ease,fill:'both'});
      if(!compact){
        face.style.setProperty('--trim',`${Math.min(27,Math.max(2,42-(n+1)*nameSize(n)*.306))}%`);
        const crown=cell.querySelector('.uf-crown');
        crown.style.setProperty('--prism',shine.second);
        crown.insertAdjacentHTML('beforeend',prizeMark(shine.crest,item));
      }
    }
    if(!compact){
      const info=document.createElement('span');
      info.className='ug-roll-readout';
      info.setAttribute('aria-hidden','true');
      info.textContent=lengthText(n);
      face.append(info);
      run(info,[{opacity:0,transform:pose(.93,6)},{opacity:1,transform:pose(1)}],
        {duration:until*.36,easing:ease,fill:'both'});
      const p=item.probability;
      if(p>0&&p<=1){
        odds=document.createElement('b');
        const inverse=1/p;
        odds.textContent=p<=.05&&Math.abs(Math.round(inverse)-inverse)<1e-8?
          `1 из ${Math.round(inverse).toLocaleString('ru-RU')}`:percent(p);
        info.append(odds);
      }
    }
    const lead=Math.min(until,rollTime(1750,fast));
    let spent=false;
    function draw(age,slow){
      if(spent||age < -lead)return;
      const t=age<0?age/lead:clamp(age/span);
      // Когда соседняя строка ещё крутится, держим послесвечение на месте.
      // Все строки одновременно передают его итоговым карточкам в stop().
      sky?.draw(t<0?t*2.5:Math.min(t,.999),slow);
      const phase=t<0?t:t*(shine?880/610:1);
      field(phase,slow);
      if(t<0&&!slow){
        const pull=clamp(1+t*1.85);
        held.style.transform=`rotate(${Math.sin(t*12)*pull*6}deg) scale(${1+pull*.19})`;
      }
      if(t>=1)spent=true;
    }
    return {
      draw,
      land(){
        held.style.transform='';
        cell.dataset.landed='';
        if(odds)run(odds,[{opacity:0,transform:pose(.86,4)},{opacity:1,transform:pose(1)}],
          {duration:span*.36,easing:ease,fill:'both'});
        if(flare)return run(flare,[
          {transform:'translateX(-104%)',opacity:0},
          {opacity:.94,offset:.13},{opacity:.76,offset:.55},
          {transform:'translateX(104%)',opacity:0,offset:.87},
          {transform:'translateX(104%)',opacity:0}
        ],{duration:span,fill:'both'});
      },
      remove(){sky?.remove();held.style.transform='';}
    };
  }

  function prepareRow(row,plan){
    const {item,host}=row;
    const shine=lightOf(item);
    row.shine=shine;
    row.level=isDiscovery(item)?shine.level:0;
    const tone=shine?.main||mutationOf(item)?.color||rarity(item).color;
    if(row.level||gradeOf(item))host.style.setProperty('--spin-ink',tone);
    const last=plan.locks[plan.focus];
    if(light)row.scene=charge(row,shine,plan.focus,last-plan.ready,plan.end-last);
  }

  function revealRow(row,index){
    const {host,reels,level}=row;
    const duration=(fast?[75,100,125,160]:[125,160,200,240])[level];
    if(index===rows.length-1)tick('reveal');
    if(stopped)return;
    const sweep=row.scene?.land();
    const peak=sweep?Math.min(reels.length>=8?1.048:1.088,1.045+level*.014):[1.012,1.024,1.033,1.04][level];
    if(light){
      const gleam=document.createElement('i');
      gleam.className='uc-gleam';
      host.append(gleam);
      run(gleam,[{opacity:0,transform:'scaleX(.25)'},{opacity:[.36,.62,.8,1][level],offset:.3},
        {opacity:0,transform:'scaleX(1)'}],{duration,easing:ease});
    }
    run(host,[{transform:pose(1),easing:ease},{transform:pose(peak),offset:.36,easing:ease},
      {transform:pose(1)}],{duration});
  }

  async function settle(items){
    if(stopped)return;
    const plans=rollPlan(items,fast,variant);
    const first=Math.min(...plans.map(p=>p.ready));
    // Быстрый ответ укладывается в разгон. При задержке сети нейтральные
    // барабаны продолжают вращение, затем каждая буква получает свою паузу.
    const received=performance.now(),origin=Math.max(started,received-first);
    const pressure=framePressure(received);
    const slowing=rollTime(765,fast),lastBrake=rollTime(1500,fast);
    let fitted=false;
    return new Promise((resolve,reject)=>{
      finish=resolve;
      function draw(now){
        if(stopped)return;
        try {
          // Все моменты отсчитываем от начала, чтобы не складывать ошибки
          // соседних кадров и не удлинять крутку на медленных устройствах.
          const time=now-origin,slow=pressure(now);
          if(!fitted&&time>=first){
            fit(items);
            fitted=true;
            grid.setAttribute('data-braking','');
            run(dust,[{opacity:1},{opacity:0}],{duration:slowing,fill:'forwards'});
          }
          for(let i=0;i<rows.length;i++){
            const row=rows[i],plan=plans[i];
            if(time<plan.ready)continue;
            if(!row.prepared){
              prepareRow(row,plan);
              row.prepared=true;
            }
            for(let j=0;j<row.reels.length;j++){
              const reel=row.reels[j];
              if(reel.locked)continue;
              const left=plan.locks[j]-time,held=j===plan.focus;
              if(left<=0)land(reel,row.item.name[j],light&&row.shine,light&&held);
              else if(!reel.slowing&&left<=(held?lastBrake:slowing))brake(reel,row.item.name[j],left);
              if(stopped)return;
            }
            const age=time-plan.locks[plan.focus];
            if(age>=0&&!row.landed){
              row.landed=true;
              revealRow(row,i);
              if(stopped)return;
            }
            row.scene?.draw(age,slow);
          }
          if(time>=plans.at(-1).end)resolve();
          else frame=requestAnimationFrame(draw);
        }catch(error){reject(error);}
      }
      draw(received);
    });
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
