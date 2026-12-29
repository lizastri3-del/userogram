import {icon, escape as esc} from './icons.js';
import {gameArt} from './game-art.js';
import {rub, UNIT} from './currency.js';
import {grades} from './editions.js';

const bar = (value,max) => `<div class="season-meter"><i style="width:${100*value/max}%"></i></div>`;
const dayText = n => `${n} ${n>=11 && n<=14 ? 'дней' : n%10===1 ? 'день' : [2,3,4].includes(n%10) ? 'дня' : 'дней'}`;
const grade = d => esc(grades[d.grade].label)+'+';

function hero(s) {
  const ready = s.rewards.some(row => row.some(r => r.ready));
  return `<div class="season-hero">
    <div class="season-line"><b>Батлпасс · Сезон ${s.season}</b><span>${icon('clock',17)} ${dayText(s.daysLeft)}</span></div>
    <div class="season-feature"><div><h2>Imperial Edition</h2>50-й уровень · Без VIP<br>Стоимость ника ×10</div>${gameArt('imperial',150)}</div>
    <div class="season-line"><strong>Уровень ${s.level} из 50</strong><span>${s.xp} / 80 XP</span></div>
    ${bar(s.xp,80)}
    <button class="season-open primary" data-action="pass">Открыть батлпасс ${icon('right',19)}${ready ? '<i class="season-dot"></i>' : ''}</button>
  </div>`;
}

function calendar({taken,index,days,tomorrow}) {
  const d = taken && tomorrow ? tomorrow : days[index];
  return `<div class="season-calendar">
    <div class="season-line"><div>Бонус на ${taken ? 'завтра' : 'сегодня'}<strong>+${rub(d.cash)}</strong></div>
      ${taken ? `<span class="season-done">${icon('check',16)} Получен</span>` : '<button data-action="calendar" class="primary">Забрать</button>'}
    </div>
    Бесплатная крутка · ${grade(d)}${d.energy?` · +${d.energy} ⚡`:''}${d.rerolls?` · перекрутки +${d.rerolls}`:''}
    <details><summary class="season-line"><span>Календарь · день ${index+1} из 7</span><span>Правила ${icon('down',13)}</span></summary>
      ${days.map((r,i) => {
        const reward=i===index?d:r;
        return `<div class="season-line${i===index ? ' season-next' : ''}"><span>День ${i+1}</span><b>+${rub(reward.cash)}</b><span>${grade(reward)}</span></div>`;
      }).join('')}
      <p>Забирай бонус каждый день после 00:00 UTC. После седьмого дня или пропуска календарь начинается сначала. Бесплатная крутка гарантирует указанную редкость или выше.</p>
      <p>Забирай XP за задания. Каждый уровень стоит 80 XP. Сезон длится 30 дней. Забери награды до его окончания. Игровые ₽ не выводятся.</p>
    </details>
  </div>`;
}

const symbols = {rolls:'dice',repeats:'sparkle',words:'search',orders:'bag',originals:'medal'};
function mission(q) {
  const limit = q.xpLimited ? (q.xp ? 'До 50-го уровня' : 'Уже 50-й уровень') : '';
  return `<article class="season-task" data-task="${esc(q.id)}">
    <div class="season-symbol season-${esc(q.stat)}">${q.stat==='sales' ? '₽' : icon(symbols[q.stat],20)}</div>
    <div><h3>${esc(q.title)}</h3>${esc(q.text)}${bar(q.progress,q.goal)}</div>
    <div class="season-line"><div><b>+${rub(q.cash)}</b>${q.claimed?'':`<small>+${q.xp} XP</small>${limit?`<small>${limit}</small>`:''}`}</div>
      ${q.ready ? `<button class="primary" data-action="mission" data-id="${esc(q.id)}">Забрать</button>` :
        q.claimed ? `<span class="season-done">${icon('check',16)} Получено</span>` : `<small>${q.progress} / ${q.goal}</small>`}
    </div>
  </article>`;
}

export function dayCountdown(ms) {
  const minutes=Math.max(0,Math.ceil(ms/60000));
  return [Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
}

// В одну группу входят обычные задания с фиксированными ₽ и XP.
// Календарь, колесо, батлпасс и награды с выбором остаются отдельными.
export function taskRewards(v) {
  const {missions,day,level,xp}=v.season;
  let room=Math.max(0,(50-level)*80-xp);
  const rows=[];
  for(const tab of ['day','week','badges']){
    for(const q of missions[tab]){
      if(q.claimed||!q.ready)continue;
      const gain=Math.min(room,q.xp);
      rows.push({title:q.title,cash:q.cash,xp:gain,action:{type:'mission',day,id:q.id}});
      room-=gain;
    }
  }
  for(const q of v.quests??[]){
    if(q.claimed||q.progress<q.goal)continue;
    rows.push({title:q.title,cash:q.reward*UNIT,xp:0,action:{type:'claim',id:q.id}});
  }
  return {rows,day,cash:rows.reduce((n,q)=>n+q.cash,0),xp:rows.reduce((n,q)=>n+q.xp,0)};
}

function rewardSummary(v){
  const {rows,cash,xp}=taskRewards(v);
  if(!rows.length)return '';
  const bonus=n=>n?` · +${n} XP`:'';
  return `<div class="season-batch">
    <details>
      <summary><span>За задания · ${rows.length}<b>+${rub(cash)}${bonus(xp)}</b></span>${icon('down',16)}</summary>
      ${rows.map(q=>`<div><span>${esc(q.title)}</span><b>+${rub(q.cash)}${bonus(q.xp)}</b></div>`).join('')}
      <p>Включены выполненные задания со всех вкладок и задания у колеса. Календарь и батлпасс забирай отдельно.</p>
    </details>
    <button class="primary" data-action="claim-tasks" aria-label="Забрать ${rows.length>1?'все ':''}награды за задания: ${rub(cash)}${bonus(xp)}">${rows.length>1?'Забрать все':'Забрать'}</button>
  </div>`;
}

export function tasksPage(v,tab='day',now) {
  const s = v.season;
  const tabs = {day:'Сегодня',week:'Неделя',badges:'Достижения'};
  if (!Object.hasOwn(tabs,tab)) tab = 'day';
  const end=(s.day+1)*86400000;
  const clock=dayCountdown(now===undefined?s.dayLeft:end-now);
  const hint = {day:`Обновление в полночь UTC · через <time data-day-end="${end}">${clock}</time>`, week:'Обновление в понедельник · 00:00 UTC', badges:'Достижения сохраняются между сезонами'};
  return `<section class="season-page scroll-box">
    <div class="season-line season-heading"><h1>Задания</h1><button class="quiet" data-action="events">${icon('sparkle',17)}События</button></div>
    ${rewardSummary(v)}
    ${hero(s)}${calendar(s.calendar)}
    <div class="season-tabs">${Object.entries(tabs).map(([id,label]) => {
      const list = s.missions[id];
      return `<button data-action="tasks-tab" data-tab="${id}" aria-pressed="${id===tab}">${label} ${list.length}${list.some(q=>q.ready) ? '<i class="season-dot"></i>' : ''}</button>`;
    }).join('')}</div>
    <div class="season-hint">${hint[tab]}</div>
    ${s.missions[tab].slice().sort((a,b)=>a.claimed-b.claimed).map(mission).join('')}
    <div class="season-links">
      <button data-page="wheel">${icon('dice')}Задания и колесо</button>
      <button data-action="journal">${icon('medal')}Журнал достижений</button>
      <button data-action="tree-open">${icon('tree')}Дерево</button>
      <button data-action="orders">${icon('bag')}Заказы</button>
    </div>
  </section>`;
}

function prize(r,vip) {
  if (r.cash) return [vip ? 'gold' : 'coin',rub(r.cash)];
  if (r.energy) return ['energy',`${r.energy} ⚡`];
  if (r.rerolls) return ['reroll',`${r.rerolls} ${r.rerolls===1 ? 'перекрутка' : r.rerolls<5 ? 'перекрутки' : 'перекруток'}`];
  if (r.slots !== undefined) {
    if (r.claimed) return ['slot','Места в коллекции'];
    const noun = r.slots===1 ? 'место' : r.slots>=2 && r.slots<=4 ? 'места' : 'мест';
    return ['slot',`+${r.slots} ${noun}`,`Постоянных: ${r.permanentSlots}/140. Временные места VIP не учитываются.`];
  }
  return ['clover',`удача ×${r.luck} · ${r.minutes<60 ? r.minutes+' мин' : r.minutes/60+' ч'}`];
}

function reward(r,level,vip) {
  const [art,text,note] = prize(r,vip);
  const status = r.ready ? 'Забрать' : r.claimed ? 'Получено' : 'Закрыто';
  return `<button class="season-prize ${vip?'season-vip':'season-free'} ${r.ready?'season-ready':r.claimed?'season-used':''}"
    data-action="pass-claim" data-level="${level}" data-vip="${vip}" ${r.ready?'':'disabled'}
    aria-label="${status} · ${vip?'VIP':'Бесплатная'} · ${level} · ${esc(text)}${note?' · '+esc(note):''}${r.imperial?' и Imperial Edition ×10':''}">
    <span>${icon(r.ready?'gift':r.claimed?'check':'lock',16)}</span>
    ${gameArt(r.imperial?'imperial':art,r.imperial?72:44)}${r.imperial?'<strong>Imperial Edition ×10</strong>':''}<b>${esc(text)}</b>${note?`<small>${esc(note)}</small>`:''}
  </button>`;
}

export function passSheet(v) {
  const s = v.season;
  return ['Imperial Edition', `<div class="season-pass">
    <div class="season-top"><details><summary>${gameArt('imperial',68)}
      <div><strong>Imperial Edition</strong><div class="season-line"><span>Уровень ${s.level}/50</span><span>${s.xp} / 80 XP</span></div>${bar(s.xp,80)}</div>${icon('down',20)}
    </summary>
    <p>80 XP за уровень. Слева — бесплатные награды, справа — бонусы VIP. На 50-м уровне доступно оформление Imperial Edition без VIP. Оно увеличивает стоимость ника в 10 раз. Перед круткой подтверди применение оформления. Игровые ₽ не выводятся.</p>
    </details><button data-action="close" aria-label="Закрыть">${icon('close',18)}</button></div>
    <div class="season-tracks"><b>Бесплатная</b><b>${icon('crown',14)}VIP</b></div>
    <div class="pass-list" tabindex="0" aria-label="Уровни батлпасса">
      ${s.rewards.map(([free,vip],i) => {
        const n = i+1;
        return `<div class="season-row ${n===s.level?'season-current':n<s.level?'season-past':''}" data-level="${n}">
          ${reward(free,n,0)}<div class="season-level">${n===50 ? gameArt('crown',32) : ''}<b>${n}</b></div>${reward(vip,n,1)}
        </div>`;
      }).join('')}
    </div>
    <div class="season-jump"><button class="secondary" data-action="pass-scroll" data-target="current">Мой уровень</button><button class="secondary" data-action="pass-scroll" data-target="end">К Imperial ↓</button></div>
  </div>`];
}
