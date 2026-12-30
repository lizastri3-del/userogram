import {icon, escape as esc} from './icons.js';
import {gameArt} from './game-art.js';
import {rub, UNIT} from './currency.js';
import {grades} from './editions.js';

const bar = (value,max) => `<div class="season-meter"><i style="width:${100*value/max}%"></i></div>`;

const grade = d => esc(grades[d.grade].label)+'+';

function seasonEnd(s,month='short') {
  const end = new Date((s.day + s.daysLeft) * 86400000);
  const date = end.toLocaleDateString('ru-RU',{day:'numeric',month,timeZone:'UTC'});
  return {end,date};
}

function deadline(s,clock=dayCountdown(s.dayLeft)) {
  const {end,date} = seasonEnd(s);
  const stamp = `datetime="${end.toISOString()}" title="До ${date} 00:00 UTC"`;
  const text = s.daysLeft === 1
    ? `Осталось <time ${stamp} data-day-end="${end.getTime()}">${clock}</time>`
    : `<time ${stamp}>до ${date}</time>`;
  return `<span class="season-deadline">${icon('clock',15)}${text}</span>`;
}

function passProgress(s) {
  return `<div class="season-progress">
    <div class="season-line"><b>Уровень ${s.level} из 50</b><span>${s.level===50?'Максимум':`${s.xp} / 80 XP`}</span></div>
    ${bar(s.xp,80)}
  </div>`;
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

function hero(s,clock) {
  const count = s.rewards.flat().filter(r => r.ready).length;
  const final = s.rewards[49][0];
  const hint = final.claimed ? 'Награда получена' : final.ready ? 'Можно забрать' : 'Уровень 50 · Без VIP';
  return `<section class="season-hero">
    <div class="season-line"><h2>Батлпасс <span>· Сезон ${s.season}</span></h2>${deadline(s,clock)}</div>
    ${passProgress(s)}
    <div class="season-feature">
      ${gameArt('imperial',48)}
      <div><strong>Гарантия мутации</strong><small>${hint}</small></div>
      <button class="season-open" data-action="pass" aria-haspopup="dialog"
        aria-label="Открыть батлпасс${count ? ` · Награды: ${count}` : ''}">
        ${count ? `${icon('gift',17)}<span class="pass-caption">Награды:</span><b>${count}</b>` : 'Открыть'}${icon('right',16)}
      </button>
    </div>
  </section>`;
}

function calendar({taken,index,days,tomorrow}) {
  // После получения index уже указывает на следующий день, включая переход 7 → 1.
  const d = taken && tomorrow ? tomorrow : days[index];
  const when = taken ? 'Завтра' : 'Сегодня';
  const extras = [
    d.energy && `Энергия +${d.energy}`,
    d.rerolls && `Перекрутки +${d.rerolls}`
  ].filter(Boolean);
  return `<section class="season-calendar">
    <div class="season-line">
      <h2>Ежедневный бонус</h2>
      ${taken ? `<span class="season-done">${icon('check',16)} Получен</span>` : ''}
    </div>
    <div class="daily-offer">
      <div>
        <strong>${taken ? 'Завтра ' : ''}+${rub(d.cash)}</strong>
        <div>Бесплатная крутка <b>${grade(d)}</b></div>
        ${extras.length ? `<div>${extras.join(' · ')}</div>` : ''}
      </div>
      ${taken ? '' : '<button data-action="calendar" class="primary" aria-label="Забрать ежедневный бонус">Забрать</button>'}
    </div>
    <details>
      <summary aria-description="${when} день ${index+1} из 7. Показать награды и правила">
        <span class="daily-steps" aria-hidden="true">${days.map((r,i) =>
          `<span class="${i<index ? 'past' : i===index ? 'next' : ''}">${i<index ? icon('check',15) : i+1}</span>`
        ).join('')}</span>
        Календарь ${icon('down',15)}
      </summary>
      ${days.map((r,i) => {
        const reward = i===index ? d : r;
        return `<div class="daily-row${i===index ? ' season-next' : ''}">
          <span>День ${i+1}</span><b>+${rub(reward.cash)}</b><span>${grade(reward)}</span>
        </div>`;
      }).join('')}
      <p>${when} день ${index+1} из 7. Забирай бонус каждый день с 00:00 UTC. После седьмого дня или пропуска календарь начинается сначала. Крутка даёт ник указанной редкости или выше.</p>
      <p>За задания начисляется опыт. Каждые 80 XP дают уровень батлпасса. Сезон длится 30 дней. Забери награды до его окончания. Игровые ₽ не выводятся.</p>
    </details>
  </section>`;
}

function mission(q) {
  const limit = q.xpLimited ? (q.xp ? 'До 50-го уровня' : 'Уже 50-й уровень') : '';
  const link = q.stat==='orders' ? ['data-action="orders"','Заказы']
    : q.stat==='sales' ? ['data-page="names"','Коллекция'] : ['data-page="roll"','Крутки'];
  const status = q.claimed ? 'claimed' : q.ready ? 'ready' : 'active';
  return `<article class="season-task ${status}" data-task="${esc(q.id)}">
    <div class="task-goal">
      <h3>${esc(q.text)}</h3>
      <span class="task-count">${q.progress} / ${q.goal}</span>
    </div>
    ${bar(q.progress,q.goal)}
    <div class="task-bottom">
      <div class="task-payout">
        <span>${esc(q.title)}</span>
        <div><b>+${rub(q.cash)}</b>${!q.claimed && q.xp ? `<b>+${q.xp} XP</b>` : ''}</div>
        ${!q.claimed && limit ? `<small>${limit}</small>` : ''}
      </div>
      ${q.claimed ? `<span class="season-done">${icon('check',16)} Получено</span>` :
        q.ready ? `<button class="primary" data-action="mission" data-id="${esc(q.id)}" aria-label="Забрать награду за задание «${esc(q.title)}»">Забрать</button>` :
        `<button class="task-link" ${link[0]} aria-label="${link[1]} · ${esc(q.title)}">${link[1]}${icon('right',16)}</button>`}
    </div>
  </article>`;
}

function missionOrder(q) {
  return q.claimed ? 2 : q.ready ? 0 : 1;
}

export function tasksPage(v,tab='day',now) {
  const {season:s} = v;
  const tabs = {day:'Сегодня',week:'Неделя',badges:'Достижения'};
  if (!Object.hasOwn(tabs,tab)) tab = 'day';
  const end = (s.day+1)*86400000;
  const clock = dayCountdown(now===undefined ? s.dayLeft : end-now);
  const hint = {
    day:`Обновление через <time data-day-end="${end}" title="В 00:00 UTC">${clock}</time>`,
    week:'Обновление в пн, 00:00 UTC',
    badges:'Сохраняются между сезонами'
  };
  const list = s.missions[tab].slice().sort((a,b) => missionOrder(a)-missionOrder(b));
  const done = list.filter(q => q.ready || q.claimed).length;
  return `<section class="season-page scroll-box">
    <div class="season-line season-heading"><h1>Задания</h1><button class="quiet" data-action="events">${icon('sparkle',17)}События</button></div>
    ${rewardSummary(v)}
    <div class="season-ticket">${hero(s,clock)}${calendar(s.calendar)}</div>
    <div class="season-tabs" role="group" aria-label="Задания по сроку">${Object.entries(tabs).map(([id,label]) => {
      const ready = s.missions[id].filter(q => q.ready).length;
      return `<button data-action="tasks-tab" data-tab="${id}" aria-pressed="${id===tab}"
        ${ready ? `aria-description="Наград доступно: ${ready}"` : ''}>${label}${ready ? `<span class="season-dot" aria-hidden="true">${ready}</span>` : ''}</button>`;
    }).join('')}</div>
    <div class="season-hint"><span>Готово <b>${done}/${list.length}</b></span><span>${hint[tab]}</span></div>
    ${list.map(mission).join('')}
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
    aria-label="${status} · ${vip?'VIP':'Бесплатная'} · ${level} · ${esc(text)}${note?' · '+esc(note):''}${r.imperial?' и гарантия мутации':''}">
    <span>${icon(r.ready?'gift':r.claimed?'check':'lock',16)}</span>
    ${gameArt(r.imperial?'imperial':art,r.imperial?52:44)}${r.imperial?'<strong>Гарантия мутации</strong>':''}<b>${esc(text)}</b>${note?`<small>${esc(note)}</small>`:''}
  </button>`;
}

export function passSheet(v) {
  const s = v.season;
  return ['Батлпасс', `<div class="season-pass">
    <div class="season-top"><details><summary>
      <div><div class="season-line"><strong>Сезон ${s.season}</strong>${deadline(s)}</div>
        ${passProgress(s)}
      </div>${icon('down',18)}
    </summary>
    <p>Забери награды до ${seasonEnd(s,'long').date}, 00:00 UTC. За каждые 80 XP даётся уровень.</p>
    <p>Гарантия мутации на 50-м уровне доступна без VIP. Перед круткой игра попросит подтверждение. Игровые ₽ не выводятся.</p>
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
    <div class="season-jump"><button class="secondary" data-action="pass-scroll" data-target="current">Мой уровень</button><button class="secondary" data-action="pass-scroll" data-target="end">К награде ↓</button></div>
  </div>`];
}
