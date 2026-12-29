import { icon, escape as esc, lengthText, date, luck, percent } from './icons.js';
import { prefs, memoryOnly, storageWarning, newsUnread, gameNow } from './local.js';
import { ownerAvailable } from './owner-ui.js';
import { releases } from './releases.js';
import { avatar } from './game-art.js';
import { card } from './cards.js';
import { grades, gradeOf, traitText } from './editions.js';
import { price, rub, balance } from './currency.js';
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

function identity(v) {
  const rolls=v.rolls;
  const step=12, level=1+Math.floor(rolls/step);
  const title=chosen(v)?.label || v.title || v.journal?.title;
  const ending=rolls%100>=11 && rolls%100<=14 ? 'круток' :
    ['круток','крутка','крутки','крутки','крутки'][rolls%10] || 'круток';
  return `<div class="pf-identity">${avatar(v.label,v.shop?.frame,62)}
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
  return `${identity(v)}
    ${preview?'':link('news','sparkle','Что нового',`${newsUnread()?'<b class="pf-new">Новое</b> · ':''}${esc(releases[0].version)}`)}
    ${best?`<div class="pf-best"><strong>${icon('star',13)} Лучший ник</strong>
      <span style="color:${grade.color}">${icon('gem',17)}${esc(grade.label)}${best.design?' · '+esc(best.design):''}</span></div>
      ${cardButton(best,'full')}`:preview?note('В коллекции пока нет ников.'):
      `<button class="pf-empty secondary" data-page="roll">${icon('sparkle',22)}Выпусти первый ник ${icon('right',17)}</button>`}
    ${pins.length?`<div class="pf-pins${pins.some(i=>i.name.length>8)?' present-long':''}"><h3>Витрина</h3><div>${pins.map(i=>cardButton(i,'mini')).join('')}</div></div>`:''}
    ${preview?'':`<div class="pf-shortcuts">
      <button data-page="names">${icon('archive',19)}Коллекция</button>
      ${button('rankings',icon('chart',19)+'Рейтинг','pf-shortcut')}${button('network',icon('people',19)+'Моя сеть','pf-shortcut')}</div>`}
    <div class="pf-metrics">${row('Оригиналы',originals)}${row('Коллекция',price(total))}
      ${row('Место',place?'#'+esc(place):'—')}${row('Лучший ник',best?price(best.price):'—')}</div>`;
}

function menu(v) {
  const j=v.journal;
  const theme={ocean:'Полярное сияние',rose:'Закат',solar:'Сверхновая',violet:'Туманность'}[prefs.theme];
  return `<div class="pf-menu">
    <button class="pf-link sheet-link" data-page="market">${icon('market',19)}<span>Рынок</span>${icon('right',16)}</button>
    ${link('trades','history','Мои сделки',v.trades?.length||'')}
    ${link('orders','target','Заказы коллекционеров',v.orders?.ready||'')}
    ${link('journal','medal','Достижения и слова',j?.ready?`Забрать · ${j.ready}`:`${j?.completed??0} / ${j?.badges?.length??0}`)}
    ${link('open-album','cards','Альбом слов')}
    ${link('mutations','sparkle','Мутации',mutationProgress(v))}
    ${link('tree-open','tree','Дерево улучшений',`Этап ${v.tree?.stage??1}`)}
    ${link('rules','medal','Об оригиналах')}
    ${link('examples','dice','Посмотреть анимации')}
    ${link('themes','palette','Оформление',esc(theme))}
    ${link('world','info','Режим игры',v.online?'Общий мир':memoryOnly()?'До закрытия':'На устройстве')}
  </div>${note((v.online?'В общем мире видно имя из Telegram. Скрыть его можно в настройках.':'Коллекция и рейтинг хранятся на этом устройстве.')+' Рубли и ники действуют только в игре.')}`;
}

function profile(v,preview) {
  if(preview && v.hidden) return `<div class="pf-hidden">${icon('lock',32)}<h3>Профиль скрыт</h3>
    ${note('Другие игроки не видят твоё имя и витрину.')}</div>${button('close','Закрыть')}`;
  if(preview) return showcase(v,true)+button('close','Закрыть');
  const warning=!v.online && storageWarning();
  return `${warning?`<p class="pf-note" role="alert">${esc(warning)}</p>`:''}
    ${showcase(v,false)}
    ${ownerAvailable(v,gameNow())?link('owner','lock','Панель владельца','Общий мир'):''}
    ${button('titles',`<span><b>Титулы и награды</b><small>Твой вклад · ${rub(v.contribution??0)}</small></span><strong>Выбрать ›</strong>`,'pf-title')}
    <div class="pf-tools">
      ${button('profile-preview',icon('people',19)+'Как меня видят другие','pf-btn secondary pf-preview')}
      ${button('shop-section',`${icon('target',18)}Рамки`,secondary,'data-section="frames"')}
    </div>
    <div class="pf-share">${button('close','Закрыть')}${button('share-game','Поделиться игрой','pf-btn primary')}</div>
    ${note(`Круток: ${v.rolls} · Перекруток: ${v.journal?.rerolls??0} · Открытий: ${v.discoveries??0} · Ников: ${v.owned.length}`)}
    ${menu(v)}`;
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

function controls(v,i) {
  const act=(action,text,cls=secondary,attrs='')=>button(action,text,cls,`${itemAttrs(i)} ${attrs}`);
  if(i.closed) return note('Выпуск закрыт. Следующие выпуски идут без метки «Оригинал».');
  if(i.listed && !i.mine && !v.online) return note('Торговля с игроками доступна в общем мире Telegram.');
  if(i.listed) return `${row(i.mine?'Твой лот':'Продавец',i.mine?price(i.ask):esc(i.owner))}
    ${i.mine?act('cancel-lot','Снять с рынка'):row('Твой баланс',rub(balance(v)))+act('buy',`Купить за ${price(i.ask)}`,'pf-btn primary')}`;
  if(!i.mine) return note(`Владелец: ${esc(i.owner)}. Этот ник не выставлен на рынок.`);

  const count=pinned(v).length;
  const full=!i.pinned && count===3;
  const locks=[i.pinned&&'открепи ник',i.favorite&&'убери из избранного',i.equipped&&'сними со слота удачи'].filter(Boolean);
  const disabled=locks.length?'disabled':'';
  const rerolls=v.shop?.rerolls??0;
  return `${locks.length?note(`${icon('shield',18)} Ник защищён. Для продажи и переплавки ${locks.join(', ')}.`):''}
    ${act('sell',`Продать · ${price(i.price)}`,'pf-btn primary',disabled)}
    ${v.online?act('sell-form','Выставить на рынок',secondary,disabled):''}
    ${act('pin',`${i.pinned?'Открепить от профиля':'Закрепить в профиле'} · ${count}/3`,'pf-pin',`aria-pressed="${!!i.pinned}" ${full?'disabled':''}`)}
    ${full?note('Витрина заполнена. Сначала открепи один из трёх ников в профиле.'):''}
    ${fold('Ещё',`
      ${act('favorite',icon('star',18)+(i.favorite?'Убрать из избранного':'В избранное'),secondary,`aria-pressed="${!!i.favorite}"`)}
      ${act('equip',icon('sparkle',19)+`${i.equipped?'Снять со слота':'В слот'} · ×${luck(v.luck)} → ×${luck(luckAfter(v,i))}`)}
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
    ${i.edition===1?note(i.closed?'Оригинал утрачен.':'При продаже на рынке оригинал сохранится. При сдаче игре он исчезнет навсегда.'):''}
    ${button('rules','Об оригиналах')}`;
  const traits=`
    ${row('Ник','@'+esc(i.name))}
    ${row('Редкость',esc(grade.label))}
    ${i.design?row('Издание',esc(i.design)):''}
    ${row('Длина ника',lengthText(i.name.length))}
    ${row('Свойства',esc(i.traits?.join(' · ') || traitText(i)))}
    ${i.source==='builder'?row('Способ получения','Конструктор'):i.source==='reroll'?row('Способ получения','Перекрутка'):row('Шанс длины',percent(i.probability))}
    ${i.symbolRate>10?row('Символ дня','×'+luck(i.symbolRate/10)):''}
    ${i.traitRate>10?row('Свойство дня','×'+luck(i.traitRate/10)):''}
    ${row('Удача','+'+luck(i.luck))}
    ${showPrice?row(i.closed?'Получено при сдаче':'Выкуп игрой',price(i.price)):''}
    ${i.listed?row('На рынке',price(i.ask)):''}
    ${i.word?`${row('Английское слово',`${esc(i.word.label)} · ${esc(i.word.category)}`)}
      ${row('Надбавка к цене','+'+price(i.word.bonus))}
      ${button('open-album','Открыть в альбоме слов',secondary,itemAttrs(i))}`:''}`;
  return [grade.label,`<div class="pf-root pf-detail">
    <div class="pf-face${showPrice?'':' pf-no-price'}">${card(i)}</div>
    ${mutation?button('mutations',`${icon('sparkle',18)}<span>Мутация · ${mutation.label}</span><small>${percent(mutation.chance)}</small>${icon('right',15)}`,
      'pf-link sheet-link mu-profile',`data-id="${mutation.id}"`):''}
    ${i.word && !i.closed ? row(`${esc(i.word.label)} слово`,'+'+price(i.word.bonus)) : ''}
    ${controls(v,i)}
    ${fold('Характеристики ника',traits+history)}
  </div>`];
}

export const profileSettings = () => `<button data-action="settings" aria-label="Настройки" title="Настройки">${icon('settings',21)}</button>`;
export function profileSheet(key,v,data={}) {
  if(key==='detail'||key==='lot') return details(v,data.item);
  const title={profile:'Мой профиль','profile-preview':'Как меня видят другие',titles:'Титулы и награды'}[key];
  if(!title) throw Error('Экран недоступен');
  return [title,`<div class="pf-root">${key==='titles'?titles(v):profile(v,key==='profile-preview')}</div>`];
}
