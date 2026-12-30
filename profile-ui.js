import { icon, escape as esc, lengthText, date, luck, percent } from './icons.js';
import { memoryOnly, storageWarning, newsUnread, gameNow, showHint } from './local.js';
import { ownerAvailable } from './owner-ui.js';
import { releases } from './releases.js';
import { avatar } from './game-art.js';
import { card } from './cards.js';
import { grades, gradeOf, traitText } from './editions.js';
import { price, rub, balance, UNIT } from './currency.js';
import { itemAttrs, nameBadge, luckAfter } from './pages.js';
import { mutationProgress } from './mutation-ui.js';
import { mutationOf } from './mutations.js';

const secondary='pf-btn secondary';
const button = (action, text, cls=secondary, attrs='') =>
  `<button class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
const note = text => `<p class="pf-note">${text}</p>`;
const row = (label, value) => `<div class="pf-row"><span>${label}</span><b>${value}</b></div>`;
const fold = (label, html) => `<details class="pf-fold"><summary>${label}${icon('down',17)}</summary><div>${html}</div></details>`;
const link = (action, image, label, value='') =>
  button(action,`${icon(image,19)}<span>${label}</span>${value?`<small>${value}</small>`:''}${icon('right',16)}`,'pf-link sheet-link');
const pinned = v => v.owned.filter(i=>i.pinned).slice(0,3);
const chosen = v => v.titles?.find(t=>t.id===v.title) ?? v.titles?.find(t=>t.label===v.title);
const cardButton = (i,size) => button('detail',card(i,{size}),'pf-card',itemAttrs(i));
export const tip=(topic,text)=>showHint(topic)?
  button('dismiss-tip',`<span>${text}</span>${icon('close',16)}`,'ug-inline-tip',
    `data-tip="${topic}" aria-description="Скрыть эту подсказку"`):'';

function identity(v,preview) {
  const rolls=v.rolls;
  const step=12, level=1+Math.floor(rolls/step);
  const title=chosen(v)?.label || v.title || v.journal?.title;
  const ending=rolls%100>=11 && rolls%100<=14 ? 'круток' :
    ['круток','крутка','крутки','крутки','крутки'][rolls%10] || 'круток';
  return `<div class="pf-identity">${avatar(v.label,v.shop?.frame,62,preview?undefined:v)}
    <div><h3 dir="auto"${v.label.length>20?' class="pf-long-label"':''}>${esc(v.label)}</h3>
      <small>уровень ${level} · ${rolls} ${ending}${title?` · <b>${esc(title)}</b>`:''}</small>
      <progress aria-label="До следующего уровня" value="${rolls%step}" max="${step}"></progress>
    </div></div>`;
}

function showcase(v,preview) {
  const best=v.owned.reduce((a,b)=>!a || b.price>a.price ? b : a,null);
  const grade=best && grades[gradeOf(best)];
  const pins=pinned(v);
  const originals=v.owned.filter(i=>i.edition===1).length;
  const total=v.owned.reduce((sum,i)=>sum+i.price,0);
  const place=v.rankings?.players?.place;
  return `${identity(v,preview)}
    ${preview?'':`<button class="pf-storage" data-action="world">${icon('info',17)}
      <span>Прогресс</span><b>${v.online?'На сервере':memoryOnly()?'До закрытия':'На устройстве'}</b>${icon('right',15)}</button>
      <div class="pf-groups">
        ${button('profile-progress',`${icon('medal',18)}Достижения${v.journal?.ready?` · ${v.journal.ready}`:''}`)}
        ${button('settings',icon('settings',18)+'Настройки')}
      </div>
      ${link('news','sparkle','Что нового',`${newsUnread()?'<b class="pf-new">Новое</b> · ':''}${esc(releases[0].version)}`)}`}
    ${best?`<div class="pf-best"><strong>${icon('star',13)} Лучший ник</strong>
      <span style="color:${grade.color}">${icon('gem',17)}${esc(grade.label)}${best.design?' · '+esc(best.design):''}</span></div>
      ${cardButton(best,'full')}`:preview?note('В коллекции пока нет ников.'):
      `<button class="pf-empty secondary" data-page="roll">${icon('sparkle',22)}Выпусти первый ник ${icon('right',17)}</button>`}
    ${pins.length?`<div class="pf-pins${pins.some(i=>i.name.length>8)?' present-long':''}"><h3>Витрина</h3><div>${pins.map(i=>cardButton(i,'mini')).join('')}</div></div>`:''}
    ${preview?'':`<div class="pf-shortcuts">
      <button data-page="names">${icon('archive',19)}Коллекция</button>
      ${button('rankings',icon('chart',19)+'Рейтинг','pf-shortcut')}${button('network',icon('people',19)+'Друзья','pf-shortcut')}</div>`}
    <div class="pf-metrics">${row('Оригиналы',originals)}${row('Коллекция',price(total))}
      ${row('Место',place?'#'+esc(place):'—')}${row('Ников',v.owned.length)}</div>`;
}

function progress(v) {
  const j=v.journal;
  return `${button('titles',`<span><b>Титулы и награды</b><small>Твой вклад · ${rub(v.contribution??0)}</small></span><strong>Выбрать ›</strong>`,'pf-title')}
    <div class="pf-menu">
    ${link('journal','medal','Журнал достижений',j?.ready?`Забрать · ${j.ready}`:`${j?.completed??0} / ${j?.badges?.length??0}`)}
    ${link('open-album','cards','Альбом слов')}
    ${link('mutations','sparkle','Мутации',mutationProgress(v))}
    ${link('tree-open','tree','Дерево улучшений',`Этап ${v.tree?.stage??1}`)}
    ${link('rules','medal','Об оригиналах')}</div>
    ${row('Первых открытий',v.discoveries??0)}${row('Перекруток',j?.rerolls??0)}`;
}

function profile(v,preview) {
  if(preview && v.hidden) return `<div class="pf-hidden">${icon('lock',32)}<h3>Профиль скрыт</h3>
    ${note('Другие игроки не видят твоё имя и витрину.')}</div>`;
  if(preview) return showcase(v,true);
  const warning=!v.online && storageWarning();
  return `${warning?`<p class="pf-note" role="alert">${esc(warning)}</p>`:''}
    ${showcase(v,false)}
    ${ownerAvailable(v,gameNow())?link('owner','lock','Панель владельца','Общий мир'):''}
    <div class="pf-tools">
      ${button('profile-preview',icon('people',19)+'Как меня видят другие','pf-btn secondary pf-preview')}
      ${button('shop-section',`${icon('target',18)}Рамки`,secondary,'data-section="frames"')}
    </div>
    ${button('share-game','Поделиться игрой','pf-btn primary')}
    <div class="pf-menu">
      <button class="pf-link sheet-link" data-page="market">${icon('market',19)}<span>Рынок</span>${icon('right',16)}</button>
      ${link('trades','history','Мои сделки',v.trades?.length||'')}
      ${link('orders','target','Заказы коллекционеров',v.orders?.ready||'')}
    </div>${note((v.online?'Фото из Telegram видишь только ты. Другие игроки видят имя и инициалы, если профиль открыт.':
      memoryOnly()?'При перезагрузке временный прогресс исчезнет.':'Коллекция и рейтинг хранятся в этом браузере.')+' Рубли и ники действуют только в игре.')}`;
}

function titles(v) {
  const current=chosen(v);
  return `${row('Твой вклад',rub(v.contribution??0))}
    ${(v.titles??[]).map(t=>button('title',
      `${t.unlocked?icon('crown',24):icon('lock',24)}
       <span><b>${esc(t.label)}</b><small>${esc(t.description)}</small></span>${current===t?icon('check'):''}`,
      'pf-title',`data-id="${esc(t.id)}" aria-pressed="${current===t}" ${t.unlocked?'':'disabled'}`)).join('')||note('Пока нет доступных титулов.')}
    ${button('journal','Достижения и награды')}`;
}

// В weightsFor движка все доступные длины 1–5 пропорциональны удаче.
// Вес занятых длин уходит самой длинной свободной. Когда длиннее пяти
// ничего не осталось, сумма вероятностей коротких всегда равна единице.
export function luckPreview(v,i) {
  const next=luckAfter(v,i);
  const short=v.odds.filter(o=>o.length<=5).reduce((sum,o)=>sum+o.probability,0);
  const long=v.odds.some(o=>o.length>5&&o.probability>0);
  return {next,short,afterShort:long?short*next/v.luck:short,
    word:v.wordRate/100,afterWord:(v.wordRate+next-v.luck)/100};
}
function equipControl(v,i,act){
  const next=luckAfter(v,i);
  const active=v.owned.filter(a=>a.equipped);
  const replacement=!i.equipped&&active.length>=v.slots&&active.reduce((a,b)=>a.luck<b.luck?a:b);
  const label=i.equipped?'Снять с удачи':next>v.luck?'Повысить удачу':replacement?'Заменить ник':'Применить для удачи';
  const compare=(a,b)=>a===b?a:`${a} → ${b}`;
  const changes=v.odds&&Number.isFinite(v.wordRate)?luckPreview(v,i):null;
  const rates=changes?`<div class="pf-forecast">
    ${row('Ник из 1–5 знаков',compare(percent(changes.short),percent(changes.afterShort)))}
    ${row('Поиск слова',compare(percent(changes.word),percent(changes.afterWord)))}
    ${note('Шансы за одну попытку. Поиск слова работает при длине 5–12 знаков.')}
  </div>`:'';
  return `${act('equip',`${icon('sparkle',18)}<span>${label}</span><b>${compare('×'+luck(v.luck),'×'+luck(next))}</b>`,'pf-btn secondary pf-equip')}
    ${replacement?note(`Заменит @${esc(replacement.name)}. ${next<v.luck?'Удача снизится.':''}`):''}
    ${next===v.luck?note('Итоговая удача останется прежней.'):''}
    ${!i.equipped&&next>v.luck?tip('luck','Примени ник, чтобы чаще получать короткие ники. Для продажи его можно снять.'):''}
    ${rates?fold('Как изменятся шансы',rates):''}`;
}

function controls(v,i) {
  const act=(action,text,cls=secondary,attrs='')=>button(action,text,cls,`${itemAttrs(i)} ${attrs}`);
  if(i.closed) return note('Выпуск закрыт. Следующие выпуски идут без метки «Оригинал».');
  if(i.listed && !i.mine && !v.online) return note('Торговля с игроками доступна в общем мире Telegram.');
  if(i.listed) {
    if(i.mine)return `${row('Твой лот',price(i.ask))}${note('Сними ник с рынка, чтобы использовать его или продать игре.')}${act('cancel-lot','Снять с рынка')}`;
    const short=i.ask>v.coins,full=v.owned.length>=v.capacity;
    return `${row('Продавец',esc(i.owner))}${row('Твой баланс',rub(balance(v)))}
      ${act('buy',`Купить за ${price(i.ask)}`,'pf-btn primary',short||full?'disabled':'')}
      ${short?button('balance',`Не хватает ${rub(i.ask*UNIT-balance(v))} · Где заработать?`):''}
      ${full?button('storage','Нет мест · Освободить'):''}`;
  }
  if(!i.mine) return note(`Владелец: ${esc(i.owner)}. Этот ник не выставлен на рынок.`);

  const count=pinned(v).length;
  const full=!i.pinned && count===3;
  const locks=[i.pinned&&'открепи ник',i.favorite&&'убери из избранного',i.equipped&&'сними с удачи'].filter(Boolean);
  const disabled=locks.length?'disabled':'';
  const rerolls=v.shop?.rerolls??0;
  return `${locks.length?note(`${icon('shield',18)} Ник защищён. Для продажи и переплавки ${locks.join(', ')}.`):''}
    ${act('sell',`Продать · ${price(i.price)}`,'pf-btn primary',disabled)}
    ${v.online?act('sell-form','Выставить на рынок',secondary,disabled):''}
    ${equipControl(v,i,act)}
    ${act('favorite',icon('star',18)+(i.favorite?'Убрать из избранного':'В избранное'),secondary,`aria-pressed="${!!i.favorite}"`)}
    ${act('pin',`${i.pinned?'Открепить от профиля':'Закрепить в профиле'} · ${count}/3`,'pf-pin',`aria-pressed="${!!i.pinned}" ${full?'disabled':''}`)}
    ${full?note('Витрина заполнена. Сначала открепи один из трёх ников в профиле.'):''}
    ${fold('Ещё',`
      ${act('share-card',icon('share',19)+'Поделиться ником')}
      ${act('reroll',icon('auto',19)+`Перекрутить · ${rerolls}`,secondary,rerolls?disabled:'disabled')}
      ${!rerolls?button('shop-section','Получить перекрутки',secondary,'data-section="names"'):''}
      ${act('melt',icon('gem',19)+'Переплавить в пыль','pf-btn secondary pf-melt',disabled)}
    `)}`;
}

function details(v,i) {
  const grade=grades[gradeOf(i)];
  const mutation=mutationOf(i);
  const showPrice=!i.closed || i.paidToMe;
  const history=`
    ${row('Выпуск',nameBadge(i))}
    ${row('Дата выпуска',`№${esc(i.edition)} · <time>${date(i.issuedAt)}</time>`)}
    ${row('Первооткрыватель',`${esc(i.finder)}<time class="pf-found">${date(i.foundAt)}</time>`)}
    ${row('Владелец',i.closed?'Выпуск закрыт':esc(i.owner))}
    ${i.edition===1?note(i.closed?'Оригинал утрачен.':'При продаже на рынке оригинал сохранится. При продаже игре он исчезнет навсегда.'):''}
    ${button('rules','Об оригиналах')}`;
  const traits=`
    ${row('Ник','@'+esc(i.name))}
    ${row('Редкость',esc(grade.label))}
    ${i.design?row('Издание',esc(i.design)):''}
    ${row('Длина ника',lengthText(i.name.length))}
    ${row('Свойства',esc(i.traits?.join(' · ') || traitText(i)))}
    ${i.source==='device'?row('Способ получения','С устройства'):i.source==='builder'?row('Способ получения','Конструктор'):i.source==='reroll'?row('Способ получения','Перекрутка'):row('Шанс длины',percent(i.probability))}
    ${i.symbolRate>10?row('Символ дня','×'+luck(i.symbolRate/10)):''}
    ${i.traitRate>10?row('Свойство дня','×'+luck(i.traitRate/10)):''}
    ${row('Удача','+'+luck(i.luck))}
    ${showPrice?row(i.closed?'Получено при продаже':'Выкуп игрой',price(i.price)):''}
    ${i.listed?row('На рынке',price(i.ask)):''}
    ${i.word?`${row('Английское слово',`${esc(i.word.label)} · ${esc(i.word.category)}`)}
      ${row('Надбавка к цене','+'+price(i.word.bonus))}
      ${button('open-album','Открыть в альбоме слов',secondary,itemAttrs(i))}`:''}`;
  return [grade.label,`<div class="pf-root pf-detail">
    <div class="pf-face${showPrice?'':' pf-no-price'}">${card(i)}</div>
    ${mutation?button('mutations',`${icon('sparkle',18)}<span>Мутация · ${mutation.label}</span><small>${percent(mutation.chance)}</small>${icon('right',15)}`,
      'pf-link sheet-link mu-profile',`data-id="${mutation.id}"`):''}
    ${mutation&&i.mine?tip('mutation','Мутация меняет вид ника. Она останется в истории, даже если ты его продашь.'):''}
    ${i.word && !i.closed ? row(`${esc(i.word.label)} слово`,'+'+price(i.word.bonus)) : ''}
    ${controls(v,i)}
    ${fold('Характеристики ника',traits+history)}
  </div>`];
}

export function profileSheet(key,v,data={}) {
  if(key==='detail'||key==='lot') return details(v,data.item);
  if(key==='profile-progress')return ['Достижения',`<div class="pf-root">${progress(v)}</div>`];
  const title={profile:'Мой профиль','profile-preview':'Как меня видят другие',titles:'Титулы и награды'}[key];
  if(!title) throw Error('Экран недоступен');
  return [title,`<div class="pf-root">${key==='titles'?titles(v):profile(v,key==='profile-preview')}</div>`];
}
