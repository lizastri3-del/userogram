import {escape as esc,countdown,icon} from './icons.js';
import {balance,price,rub} from './currency.js';
import {avatar} from './game-art.js';
import {grades} from './editions.js';
import {mutationOf} from './mutations.js';

const art = {luck:'sparkle',edition:'gem',energy:'bolt',fusion:'star',exclusive:'crown'};
const live = v => v.online ? 'Находки игроков' : 'Находки на устройстве';
const empty = text => `<p class="cm-empty">${text}</p>`;
const deadline = c => `До ${new Date(c.endsAt).toLocaleString('ru-RU',{
  day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'UTC',
})} UTC`;

// Shared by the community page and the contest sheet. The cutout is the game's @.
const cup = `<svg class="cm-cup" aria-hidden="true" viewBox="0 0 116 112" fill="none">
  <g transform="rotate(9 58 56)" stroke-linejoin="round">
    <path d="M37 22H12Q12 56 43 57M79 22H104Q104 56 73 57" stroke="#90b54f" stroke-width="7"/>
    <path d="M37 20H12Q12 42 27 50M79 20H104Q104 42 89 50" stroke="currentColor" stroke-width="3"/>
    <path fill="#90b54f" d="M52 62H64V80L79 87V93H37V87L52 80Z"/>
    <path fill="currentColor" d="M52 70H58V83H65L77 88H39L52 80Z"/>
    <path fill="currentColor" d="M26 13H90L86 43A28 28 0 0 1 30 43Z"/>
    <path fill="#95bd52" d="M80 13H90L86 43A28 28 0 0 1 55 68Q78 61 78 39Z"/>
    <path d="M26 13H90M34 22L36 39" stroke="#ecffbc" stroke-width="4" stroke-linecap="round"/>
    <path d="M64 34V44C64 50 72 49 72 40A14 14 0 1 0 64 53M64 40A6 6 0 1 1 52 40A6 6 0 0 1 64 40Z"
      stroke="#1b1d21" stroke-width="3.6" stroke-linecap="round"/>
    <path fill="currentColor" d="M34 93H82V100H34Z"/>
  </g>
  <path fill="#faf8ef" d="M21 57Q22 67 31 68Q22 69 21 79Q20 69 11 68Q20 67 21 57M99 70Q100 76 106 77Q100 78 99 84Q98 78 92 77Q98 76 99 70"/>
</svg>`;

const nick = item => `<bdi dir="ltr" class="cm-nick">@${esc(item.name)}</bdi>`;
const reward = c => `гарантия мутации и <span class="ug-price">${rub(c.prize)}</span> в игре`;
const closes = c => `<span class="cm-closes">${icon('clock',15)}${deadline(c)}</span>`;
const toRoll = kind => `<button class="${kind}" data-action="home">К круткам</button>`;
const placeOf = c => c.top.findIndex(item => item.mine) + 1;

function prizeWeek(c) {
  const day = 86400000;
  const end = c.endsAt - (c.week - c.claims[0]) * 7 * day;
  const date = t => new Date(t).toLocaleDateString('ru-RU',{day:'2-digit', month:'2-digit',timeZone:'UTC'});
  return `${date(end-7*day)}–${date(end-day)}`;
}

function podium(c) {
  const first = c.top[0], place = placeOf(c);
  return `<button class="cm-podium" data-action="weekly">
    <span class="cm-line"><strong>Рейтинг недели</strong>
      ${place ? `<span class="cm-rank">Ты на ${place}-м</span>` :
        c.best ? '<span class="cm-rank">Вне топ-30</span>' : ''}${icon('right',17)}</span>
    ${first ? `<span class="cm-lead">
      <span>${first.mine ? 'Ты лидируешь' : 'Лидер'} ${nick(first)}</span>
      <b>${price(first.price)}</b>
    </span>` : '<small>Первое место пока свободно</small>'}
  </button>`;
}

function latest(item,v) {
  const tone = mutationOf(item) || grades[item.grade];
  return `<span class="cm-recent" style="--tone:${tone.color}">
    ${portrait(item,38,v)}
    <span class="cm-preview">
      <span>${nick(item)}<b>${price(item.price)}</b></span>
      <span><bdi>${item.mine ? 'Ты' : esc(item.label)}</bdi><time>${ago(v.community.now-item.issuedAt)}</time></span>
    </span>
  </span>`;
}

function eventStatus(c) {
  const running = c.events.filter(event => event.until > c.now);
  if (running.length) return running.map(event => event.title).join(' · ');
  const next = c.events.filter(e => e.amount && !e.until)
    .sort((a,b) => b.amount/b.goal - a.amount/a.goal)[0];
  if (next) return `${next.title} · собрано ${rub(next.amount)}`;
  return c.contribution ? `Твой вклад · ${rub(c.contribution)}` : 'Сбор на бонусы для всех игроков';
}

export function communityPage(v) {
  const c = v.community, players = v.rankings?.players;
  const link = (action,shape,title,caption) =>
    `<button class="cm-route" data-action="${action}" aria-description="${esc(caption)}">${icon(shape,18)}${title}</button>`;
  const standing = players?.place ? `Твоё место: ${players.place} из ${players.total}` : 'Игроки, ники и слова';
  return `<section class="cm-page scroll-box">
    <header class="cm-heading"><h1>Игроки</h1>
      <button data-action="network">${icon('people',18)}Друзья${v.network.ready ?
        `<span aria-label="Наград: ${v.network.ready}">${v.network.ready}</span>` : ''}</button>
    </header>
    <div class="cm-routes">
      ${link('rankings','chart','Общий рейтинг',standing)}
      ${link('events','sparkle','События',eventStatus(c))}
    </div>
    <section class="cm-feature" aria-label="Конкурс недели">
      <div class="cm-intro">
        <h2>Ник недели</h2>${closes(c)}${cup}
        <p><span class="cm-condition">За самый дорогой ник из круток —<br></span>${reward(c)}</p>
      </div>
      <div class="cm-buttons">${c.claims.length ?
        `<button class="primary" data-action="contest">${icon('gift',18)}Забрать приз</button>${toRoll('secondary')}` :
        `${toRoll('primary')}<button class="secondary" data-action="contest">О конкурсе</button>`}
      </div>
      ${podium(c)}
    </section>
    <button class="cm-stream" data-action="feed" aria-haspopup="dialog">
      <span class="cm-line"><strong>Лента находок</strong><span>${c.feed.length ? 'Все' : ''}${icon('right',16)}</span></span>
      ${!v.online ? '<small>На этом устройстве</small>' : ''}
      ${c.feed.slice(0,3).map(item => latest(item,v)).join('') ||
        '<small>Здесь появятся ники из круток.</small>'}
    </button>
  </section>`;
}

function contestBody(c) {
  return `<div class="cm-award">${cup}<div><small>За 1-е место</small>
      <strong>Гарантия мутации</strong>
      <span class="ug-price">+${rub(c.prize)}</span> на игровой баланс
    </div></div>
    ${claim(c)}
    <div class="cm-rules">
      ${closes(c)}
      <p>Крути ники. В зачёт идёт самый дорогой за неделю. Мы запоминаем цену в момент находки, так что ник можно продать.</p>
      <p>При равной цене побеждает тот, кто нашёл ник раньше.</p>
      <p>Гарантия даёт случайную мутацию без множителя цены.</p>
    </div>
    <div class="cm-buttons">${toRoll(c.claims.length ? 'secondary' : 'primary')}
      <button class="secondary" data-action="weekly">Рейтинг недели</button>
    </div>`;
}

function weekly(v) {
  const c = v.community, place = placeOf(c);
  return `<div class="cm-week">
    <button class="cm-summary" data-action="contest">${icon('crown',24)}
      <span>Ник недели<small>${deadline(c)}</small></span>Приз и условия ${icon('right',16)}
    </button>
    ${claim(c)}
    ${c.best ? `<div class="cm-personal">
      <span>Твой лучший ник · ${place ? `${place}-е место` : 'вне топ-30'}</span>
      <div class="cm-line">${nick(c.best)}<b>${price(c.best.price)}</b></div>
    </div>` : ''}
    <h3>Топ-30 за неделю</h3>
    <p>По одному нику от игрока. Сравниваем цены в момент находки, даже если ник продан. При равной цене выше тот, кто нашёл ник раньше.</p>
    ${c.top.map((item,i) => findRow(item,v,i+1)).join('') || empty('На этой неделе ещё нет находок.')}
  </div>`;
}
function portrait(item,size,view) {
  return item.hidden ? `<span class="cm-hidden" aria-label="Скрыто">?</span>` : avatar(item.label,item.frame,size,item.mine?view:undefined);
}

function ago(ms) {
  const min = Math.floor(ms/60000);
  if (min < 1) return 'только что';
  return `${min < 60 ? min+' мин' : min < 1440 ? Math.floor(min/60)+' ч' : Math.floor(min/1440)+' дн'} назад`;
}

function findRow(item,view,rank) {
  const mutation=mutationOf(item), tone=mutation||grades[item.grade];
  const age=ago(view.community.now-item.issuedAt);
  return `<div class="cm-find${item.mine?' cm-mine':''}" data-find="${esc(item.name)}:${esc(item.edition)}" style="--tone:${tone.color}">
    <div class="cm-person">${portrait(item,38,view)}${rank?`<b>#${rank}</b>`:''}</div>
    <div class="cm-entry">
      <div class="cm-quote">
        <strong dir="ltr"><span>@</span>${esc(item.name)}</strong>
        <b>${price(item.price)}</b>
      </div>
      <div class="cm-when">
        <span>${mutation?icon('sparkle',15):''}${esc(tone.label)}</span>
        <time>${age}</time>
      </div>
      <div class="cm-author">${item.mine?'<em>Ты · </em>':''}<bdi>${esc(item.label)}</bdi></div>
    </div>
  </div>`;
}
export function publicFind(v) {
  const item=v.community?.feed?.find(x=>x.mine);
  if(!item)return '';
  const guest={...item,mine:false,hidden:v.hidden,label:v.hidden?'Скрыто':v.label};
  return `<div class="cm-sample"><strong>В ленте находок</strong>${findRow(guest,v)}</div>`;
}
function feed(v,tab) {
  const c = v.community;
  const tabs = {all:'Все',rare:'Редкие',mutations:'Мутации'};
  if (!Object.hasOwn(tabs,tab)) tab = 'all';
  const items = c.feed.filter(x => tab==='rare' ? x.grade>=1 :
    tab==='mutations'?mutationOf(x):true);
  const n=c.feed.length;
  const windowText=n===0?'в ленте пока нет находок':n%10===1&&n!==11?`в ленте ${n} находка`:`среди последних ${n} находок`;
  return `<div class="cm-feed${v.online?' cm-live':''}" role="region" aria-label="${live(v)}">
    <div class="cm-filters">
    <div class="cm-tabs segments" role="group" aria-label="Фильтр находок">${Object.entries(tabs).map(([key,title]) =>
      `<button class="${key===tab?'chosen':''}" data-action="feed-tab" data-tab="${key}" aria-pressed="${key===tab}">${title}</button>`).join('')}</div>
    ${tab==='rare'?`<small class="cm-threshold">От Импульса · ${windowText}<span>Все уровни, кроме Бита</span></small>`:''}
    </div>
    ${items.map(x=>findRow(x,v)).join('') || empty(c.feed.length ? 'В этой категории пока нет находок.' : 'Пока нет находок. Сюда попадают ники из круток.')}
  </div>`;
}

// Храним только ключи выпусков и экранные координаты на время перерисовки.
export function feedAnchor(sheet) {
  const body=sheet.querySelector('.sheet-body');
  if(body.scrollTop<=1)return;
  const edge=body.querySelector('.cm-filters').getBoundingClientRect().bottom;
  const bottom=body.getBoundingClientRect().bottom;
  const rows=[...body.querySelectorAll('[data-find]')].map(el=>{
    const rect=el.getBoundingClientRect();
    return {key:el.dataset.find,top:rect.top,visible:rect.top>=edge-1&&rect.bottom<=bottom+1};
  });
  if(!rows.length)return;
  const head=sheet.querySelector('.cm-new').dataset.head||rows[0].key;
  const index=rows.findIndex(row=>row.visible);
  const order=index<0?rows.sort((a,b)=>Math.abs(a.top-edge)-Math.abs(b.top-edge)):
    rows.slice(index).concat(rows.slice(0,index).reverse());
  return {order,head};
}

export function restoreFeed(sheet,anchor) {
  const body=sheet.querySelector('.sheet-body');
  const rows=new Map([...body.querySelectorAll('[data-find]')].map(el=>[el.dataset.find,el]));
  if(!rows.size)return;
  const button=sheet.querySelector('.cm-new');
  const count=[...rows.keys()].indexOf(anchor.head);
  if(count!==0){
    button.dataset.head=anchor.head;
    button.textContent=count<0?'↑ Новые находки':`↑ Новые · ${count}`;
    button.hidden=false;
  }
  const saved=anchor.order.find(row=>rows.has(row.key));
  if(!saved){body.scrollTop=body.scrollHeight;return;}
  const target=body.scrollTop+rows.get(saved.key).getBoundingClientRect().top-saved.top;
  // В конце полного окна вытесненные записи больше не создают высоту под якорем.
  const missing=Math.ceil(target+body.clientHeight-body.scrollHeight);
  if(missing>0){
    const spacer=document.createElement('div');
    spacer.className='cm-spacer';
    spacer.style.height=`${missing}px`;
    body.querySelector('.cm-feed').append(spacer);
  }
  body.scrollTop=target;
}

function claim(c) {
  return c.claims.length ? `<button class="primary wide" data-action="contest-claim" data-week="${c.claims[0]}">Забрать приз за ${prizeWeek(c)}</button>` : '';
}

function contest(c,localSave,restore) {
  return `<div class="cm-contest">
    ${localSave?'<p>Ты в общем мире. Прежняя коллекция осталась на устройстве.</p><button class="secondary wide" data-action="world">Где мои ники?</button>':''}
    ${restore&&!localSave?'<p>Собирал ники до переезда? Отправь /restore боту на прежнем устройстве.</p>':''}
${contestBody(c)}
  </div>`;
}
function eventCard(e,now,button=true) {
  const percent = 100*e.amount/e.goal;
  return `<div class="cm-event cm-${esc(e.key)}">${icon(art[e.key],24)}
    <div><div class="cm-line"><strong>${esc(e.title)}</strong><b>${e.until ? `<time data-until="${e.until}">${countdown(e.until-now)}</time>` : e.minutes+' мин'}</b></div>
    <p>${esc(e.effect)}</p>
    <div class="cm-track"><div style="width:${percent}%;min-width:${percent?6:0}px"></div></div>
    <div class="cm-line"><span>${rub(e.amount)} / ${e.goal/1e6} млн ₽</span>
    ${e.until ? '<b>Активно</b>' : button ? `<button data-action="contribute" data-id="${esc(e.key)}" aria-label="Внести вклад: ${esc(e.title)}">Внести вклад ${icon('right',15)}</button>` : ''}</div>
    </div></div>`;
}

function events(c) {
  return `<div class="cm-events">
    <div class="cm-summary">Твой вклад · ${rub(c.contribution)}</div>
    <p>Когда соберём всю сумму, бонус получат все игроки. После события сбор откроется снова.</p>
    ${c.events.map(e=>eventCard(e,c.now)).join('')}
  </div>`;
}

export function validateContribution(sheet,v,id) {
  const input=sheet.querySelector('#contribution');
  const event=v.community.events.find(e=>e.key===id);
  const raw=input.value.trim().replace(/[ \u00a0\u202f]/g,'');
  const amount=Number(raw), available=balance(v);
  let error='';
  if(!event||event.until||event.amount>=event.goal)error='Сбор закрыт.';
  else if(!available)error='На балансе нет игровых рублей.';
  else if(!raw)error='Введи сумму вклада.';
  else if(!/^[1-9]\d*$/.test(raw)||!Number.isSafeInteger(amount))error='Введи целую сумму больше нуля.';
  else if(amount>event.goal-event.amount)error=`Осталось собрать ${rub(event.goal-event.amount)}.`;
  else if(amount>available)error=`На балансе не хватает ${rub(amount-available)}.`;
  sheet.querySelector('#cm-error').textContent=error;
  input.setAttribute('aria-invalid',String(!!error));
  sheet.querySelector('[data-action=event-confirm]').disabled=!!error;
  return error?0:amount;
}

function contribute(v,id) {
  const c = v.community;
  const e = c.events.find(x=>x.key===id);
  const back = '<button class="secondary wide" data-action="events">К событиям</button>';
  if (!e || e.until || e.amount>=e.goal) return empty('Сбор закрыт.')+back;
  const left = e.goal-e.amount;
  const max = Math.min(balance(v),left);
  return `<div class="cm-payment">${eventCard(e,c.now,false)}
    <div class="cm-line">Осталось собрать <b>${rub(left)}</b></div>
    <div class="cm-line">Игровой баланс <b>${rub(balance(v))}</b></div>
    <label for="contribution">Сумма, ₽ <span>Доступно до ${rub(max)}</span></label>
    <input id="contribution" type="text" inputmode="numeric" autocomplete="off" aria-describedby="cm-error" placeholder="До ${rub(max)}">
    <small id="cm-error" aria-live="polite">${max?'':'На балансе нет игровых рублей.'}</small>
    <button class="primary wide" data-action="event-confirm" data-id="${esc(e.key)}" aria-label="Внести вклад: ${esc(e.title)}" disabled>Внести вклад</button>
    </div>`;
}

export function communitySheet(key,v,data={}) {
  switch (key) {
    case 'feed': return ['Лента находок',feed(v,data.tab),'<button class="cm-new" data-action="feed-new" hidden></button>'];
    case 'contest': return ['Конкурс «Ник недели»',contest(v.community,data.localSave,v.online&&v.deviceMove===null)];
    case 'weekly': return ['Рейтинг недели',weekly(v)];
    case 'events': return ['Глобальные события',events(v.community)];
    case 'contribute': return ['Внести вклад',contribute(v,data.id)];
    default: throw Error('Раздел сообщества не найден.');
  }
}
