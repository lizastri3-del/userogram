import {escape as esc,countdown,icon} from './icons.js';
import {balance,price,rub} from './currency.js';
import {avatar,gameArt} from './game-art.js';
import {card} from './cards.js';
import {grades} from './editions.js';
import {mutationOf} from './mutations.js';

const art = {luck:'sparkle',edition:'gem',energy:'bolt',fusion:'star',exclusive:'crown'};
const live = v => v.online ? 'LIVE' : 'Лента';
const empty = text => `<p class="cm-empty">${text}</p>`;
const deadline = c => `До ${new Date(c.endsAt).toLocaleString('ru-RU',{
  day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'UTC',
})} UTC`;

export function communityPage(v) {
  const c = v.community;
  const first = c.feed[0];
  const running = c.events.filter(e => e.until);
  const link = (action,picture,title,caption) => `<button class="cm-link sheet-link" data-action="${action}">
    ${picture}<span><strong>${title}</strong><small>${caption}</small></span>${icon('right',17)}</button>`;
  const feed=link('feed',first ? portrait(first,32,v) : icon('gem',24),
    `Лента находок${v.online?' <i class="live-badge">LIVE</i>':''}`,
    first ? `@${esc(first.name)} · ${price(first.price)}` : 'Пока нет находок');
  return `<section class="cm-page scroll-box">
    <h1>Сообщество</h1>
    ${v.online?feed:''}
    <button class="cm-feature" data-action="contest">${gameArt('imperial',150)}
      <span class="cm-kicker">Конкурс</span><strong>Ник недели</strong>
      <span>Imperial Edition + ${rub(c.prize)}</span>
      <b>${c.claims.length ? 'Забрать приз' : deadline(c)} →</b></button>
    ${link('weekly',icon('medal',24),'Рейтинг недели',c.best ? `Твой лучший ник · @${esc(c.best.name)}` : 'ТОП-30 находок')}
    ${link('rankings',icon('chart',24),'Рейтинг игроков','Игроки, ники и слова')}
    ${link('events',icon('sparkle',24),'Глобальные события',running.length ? running.map(e=>esc(e.title)).join(' · ') : `Твой вклад · ${rub(c.contribution)}`)}
    ${!v.online?feed:''}
    ${link('network',icon('people',24),'Друзья','Приглашения и бонусы')}
  </section>`;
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
  const grade = grades[item.grade];
  return `<div class="cm-find${item.mine?' cm-mine':''}">
    <div class="cm-person">${portrait(item,38,view)}${rank ? `<b>#${rank}</b>`:''}</div>
    <div class="cm-info">
      <small><bdi>${esc(item.label)}</bdi>${item.mine?' · Ты':''} · ${ago(view.community.now-item.issuedAt)}</small>
      <small style="color:${mutationOf(item)?.color??grade.color}">${esc(mutationOf(item)?.label || item.design || grade.label)}</small>
      <strong>@${esc(item.name)}</strong>
    </div>
    <span class="cm-mini">${card(item,{size:'tiny'})}</span>
    <b>${price(item.price)}</b>
  </div>`;
}

function feed(v,tab) {
  const c = v.community;
  const tabs = {all:'Все',rare:'Редкие',collections:'Издания',mutations:'Мутации'};
  if (!Object.hasOwn(tabs,tab)) tab = 'all';
  const items = c.feed.filter(x => tab==='rare' ? x.grade>=1 : tab==='collections' ? x.design :
    tab==='mutations'?mutationOf(x):true);
  return `<div class="cm-feed${v.online?' cm-live':''}" role="region" aria-label="${live(v)}">
    <div class="cm-tabs segments">${Object.entries(tabs).map(([key,title]) =>
      `<button class="${key===tab?'chosen':''}" data-action="feed-tab" data-tab="${key}" aria-pressed="${key===tab}">${title}</button>`).join('')}</div>
    ${items.map(x=>findRow(x,v)).join('') || empty(c.feed.length ? 'В этой категории пока нет находок.' : 'Здесь появятся ники после крутки.')}
  </div>`;
}

function claim(c) {
  return c.claims.length ? `<button class="primary wide" data-action="contest-claim" data-week="${c.claims[0]}">Забрать приз · неделя ${c.claims[0]}</button>` : '';
}

function contest(c,localSave,restore) {
  return `<div class="cm-contest">
    ${localSave?'<p>Ты в общем мире. Прежняя коллекция осталась на устройстве.</p><button class="secondary wide" data-action="world">Где мои ники?</button>':''}
    ${restore&&!localSave?'<p>Собирал ники до переезда? Отправь /restore боту на прежнем устройстве.</p>':''}
    <div class="cm-prize"><span>✦ Игровая награда</span>
      ${icon('crown',60)}<strong>1 × <em>Imperial Edition</em></strong>
      <div><b>+${rub(c.prize)}</b> на игровой баланс</div>
    </div>
    <h2>Ник недели</h2>
    <p>Выбей самый дорогой ник. Цена фиксируется при выпадении, продавать можно.</p>
    <strong>${deadline(c)}</strong>
    ${claim(c)}
    <button class="primary wide" data-action="weekly">Открыть рейтинг →</button>
    <button class="cm-dismiss secondary wide" data-action="home">Перейти к игре</button>
  </div>`;
}

function weekly(v) {
  const c=v.community;
  const place = c.top.findIndex(x=>x.mine)+1;
  return `<div class="cm-week">
    <button class="cm-summary" data-action="contest">${icon('crown',26)}
      <span>Ник недели · ${deadline(c)}<small>Imperial Edition и ${rub(c.prize)} в игре</small></span>${icon('right',16)}</button>
    ${claim(c)}
    <p>У каждого игрока учитывается самый дорогой ник при выпадении, даже после продажи. При равной цене побеждает тот, кто нашёл ник раньше.</p>
    ${c.best ? `<div class="cm-summary"><span>Твой лучший · ${place?'#'+place:'вне ТОП-30'}<small>@${esc(c.best.name)}</small></span>${price(c.best.price)}</div>` : ''}
    <h3>ТОП-30</h3>${c.top.map((x,i)=>findRow(x,v,i+1)).join('') || empty('На этой неделе ещё нет находок.')}
  </div>`;
}

function eventCard(e,now,button=true) {
  const percent = 100*e.amount/e.goal;
  return `<div class="cm-event cm-${esc(e.key)}">${icon(art[e.key],24)}
    <div><div class="cm-line"><strong>${esc(e.title)}</strong><b>${e.until ? `<time data-until="${e.until}">${countdown(e.until-now)}</time>` : e.minutes+' мин'}</b></div>
    <p>${esc(e.effect)}</p>
    <div class="cm-track"><div style="width:${percent}%;min-width:${percent?6:0}px"></div></div>
    <div class="cm-line"><span>${rub(e.amount)} / ${e.goal/1e6} млн ₽</span>
    ${e.until ? '<b>Активно</b>' : button ? `<button data-action="contribute" data-id="${esc(e.key)}">Внести вклад ›</button>` : ''}</div>
    </div></div>`;
}

function events(c) {
  return `<div class="cm-events">
    <div class="cm-summary">Твой вклад · ${rub(c.contribution)}</div>
    <p>Когда соберём всю сумму, бонус получат все игроки. После события сбор откроется снова.</p>
    ${c.events.map(e=>eventCard(e,c.now)).join('')}
  </div>`;
}

function contribute(v,id) {
  const c = v.community;
  const e = c.events.find(x=>x.key===id);
  const back = '<button class="secondary wide" data-action="events">К событиям</button>';
  if (!e || e.until) return empty('Сбор закрыт.')+back;
  const left = e.goal-e.amount;
  const max = Math.min(balance(v),left);
  return `<div class="cm-payment">${eventCard(e,c.now,false)}
    <div class="cm-line">Осталось собрать <b>${rub(left)}</b></div>
    <div class="cm-line">Игровой баланс <b>${rub(balance(v))}</b></div>
    <label for="contribution">Сумма вклада, ₽</label>
    <input id="contribution" type="text" inputmode="numeric" autocomplete="off" min="1" max="${max}" placeholder="До ${rub(max)}">
    <button class="primary wide" data-action="event-confirm" data-id="${esc(e.key)}"${max?'':' disabled'}>Внести вклад</button>
    ${back}</div>`;
}

export function communitySheet(key,v,data={}) {
  switch (key) {
    case 'feed': return ['Лента находок',feed(v,data.tab)];
    case 'contest': return ['Конкурс · приз за 1-е место',contest(v.community,data.localSave,v.online&&v.deviceMove===null)];
    case 'weekly': return ['Рейтинг недели',weekly(v)];
    case 'events': return ['Глобальные события',events(v.community)];
    case 'contribute': return ['Внести вклад',contribute(v,data.id)];
    default: throw Error('Раздел сообщества не найден.');
  }
}
