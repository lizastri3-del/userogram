import { handle, itemAttrs, empty } from './pages.js';
import { icon, art, coins, escape as esc, lengthText, luck } from './icons.js';
import { rarity } from './motion.js';
import { grades, gradeOf } from './editions.js';
import { mutationBadge } from './mutation-art.js';
import { filterItems, query, filtered, PAGE_SIZE, protection, ordinary, bulkEligible, valuable } from './catalog.js';
export { ordinary, bulkEligible, valuable };

const filters = (f,market) => `<div class="filters">
  <label class="search">${icon('search',18)}<input type="search" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="24" placeholder="Поиск ника" aria-label="Поиск ника" id="search" value="${esc(f.query)}"></label>
  <button class="filter-toggle ${filtered(f)||f.sort!=='new'?'on':''}" data-action="filters" aria-label="Фильтры">${icon('settings')}</button>
</div><div class="segments">${(market?['Все лоты','Мои лоты']:['Мои ники','История','Избранное']).map((tab,i)=>
  `<button ${i===f.tab?'class="chosen"':''} aria-pressed="${i===f.tab}" data-action="tab" data-index="${i}">${tab}</button>`).join('')}${market?`<button data-action="trades">${icon('history',15)} Сделки</button>`:''}</div>`;

export function visibleItems(v,market,f) {
  const list=market?v.market:f.tab===1?v.history:v.owned;
  const items=filterItems(list,market,f,v.trades);
  if(market||f.tab===1)return items;
  switch(f.quick){
    case 'price':return items.sort((a,b)=>b.price-a.price);
    case 'rare':return items.filter(item=>gradeOf(item)>=1).sort((a,b)=>gradeOf(b)-gradeOf(a));
    case 'repeat':return items.filter(item=>item.edition>1);
    default:return items;
  }
}

function row(item,market,selected) {
  const r=rarity(item), reason=protection(item);
  const active=!reason && selected?.has(item.name);
  const word=item.word;
  const meta=market?esc(item.owner):reason||(word?'':esc(r.label));
  const control=selected?`aria-pressed="${active}" ${reason?'disabled':''}`:'';
  const indicator=reason?icon('lock',17):`<i class="square">${active?icon('check',16):''}</i>`;
  return `<button class="item-row ${active?'selected':''}" data-action="${selected?'select-item':market?'lot':'detail'}" ${itemAttrs(item)} ${control} style="--rarity:${r.color}">
    <span class="item-main">
      <span class="item-title">${handle(item)}${item.favorite&&!market?icon('star',14):''}${item.edition===1&&!item.closed?icon('medal',16):''}</span>
      <small>${meta?meta+'<em>·</em>':''}${lengthText(item.name.length)}${item.equipped&&item.mine?'':'<em>·</em>+'+luck(item.luck)}</small>
      ${word?`<span class="word-value" data-tier="${esc(word.tier)}">${esc(word.label)} · ${esc(word.category)}</span>`:''}
      ${mutationBadge(item)}
      ${item.design||gradeOf(item)>=3?`<small>${esc(grades[gradeOf(item)].label)} ${esc(item.design||'')}</small>`:''}
    </span>
    <span class="list-price">${item.closed ? (item.paidToMe ? `<small>Получено</small>${coins(item.price)}` : '') :
      `${word?`<small>${market?'Лот':'Оценка'}</small>`:''}${coins(market?item.ask:item.price)}`}
      ${word&&market&&!item.closed?`<small>Оценка ${coins(item.price)}</small>`:''}</span>
    ${selected?indicator:icon('right',16)}
  </button>`;
}

export function listItems(v,market,f,selected,remote) {
  const visible=remote?.items ?? visibleItems(v,market,f);
  if(!visible.length) {
    const restricted=!market&&f.tab!==1&&['rare','repeat'].includes(f.quick);
    if(filtered(f)||restricted)return empty('case','Ничего не найдено','Попробуй изменить фильтры или запрос.','clear-filters','Сбросить фильтры');
    if(query(f))return empty('case','Ничего не найдено','Проверь написание ника.','clear-filters','Очистить поиск');
    if(market && !v.online)return empty('case','Рынок игроков','Торговать с другими игроками можно в общем мире Telegram. Сейчас ники можно продавать игре и выполнять заказы.','orders','Заказы коллекционеров');
    if(market)return empty('case',f.tab?'Пока нет твоих лотов':'Лотов пока нет','Выставить ник можно из коллекции.','storage','В коллекцию');
    if(f.tab===2)return empty('case','Нет избранных ников','Открой ник и нажми «В избранное».');
    if(f.tab===1)return empty('case','История пока пуста','Здесь появятся результаты круток.','home','К крутке');
    return empty('case','Здесь будут твои ники','Крути, чтобы найти ник. Его можно использовать для удачи или продать.','home',v.rolls?'К крутке':'К первой крутке');
  }
  const html=visible.slice(0,f.limit).map(item=>row(item,market,selected)).join('');
  if(remote)return html;
  return html+(visible.length>f.limit?`<button class="secondary wide" data-action="more">Показать ещё</button>`:'');
}

export function pagination({total,offset,items}) {
  if(total<=PAGE_SIZE)return '';
  return `<button aria-label="Предыдущая страница" data-action="catalog-prev" ${offset?'':'disabled'}>${icon('left')}</button>
    <span>${offset+1}–${offset+items.length} из ${total}</span>
    <button aria-label="Следующая страница" data-action="catalog-next" ${offset+items.length<total?'':'disabled'}>${icon('right')}</button>`;
}

export function multiFooter(v,f,selected) {
  const available=visibleItems(v,false,f).filter(bulkEligible);
  const chosen=v.owned.filter(i=>selected.has(i.name) && bulkEligible(i));
  const total=chosen.reduce((sum,i)=>sum+i.price,0);
  const risky=chosen.filter(valuable).length;
  const originals=chosen.filter(i=>i.edition===1).length;
  const hidden=chosen.length-available.filter(i=>selected.has(i.name)).length;
  return `<div class="selection-tools">
      <button data-action="select-all" aria-label="Все (${available.length}) · выбрать доступные по фильтру" ${available.length?'':'disabled'}>Все (${available.length})</button>
      <button data-action="select-common" title="6–12 знаков без слов, свойств, дизайна и мутаций, до редкого включительно. Включая оригиналы" ${available.some(ordinary)?'':'disabled'}>Обычные</button>
      <button data-action="select-none" ${selected.size?'':'disabled'}>Сбросить</button>
    </div>
    <div class="selection-total" aria-live="polite">
      <span>Выбрано: ${chosen.length}</span>
      ${coins(total)}
      ${originals||risky||hidden>0?`<small class="selection-warnings">${[originals&&`Оригиналов: ${originals}`,risky&&`Ценных: ${risky}`,hidden>0&&`Скрыто фильтром: ${hidden}`].filter(Boolean).join(' · ')}</small>`:''}
    </div>
    <button class="secondary" data-action="bulk-sale" aria-haspopup="dialog" ${chosen.length?'':'disabled'}>Продать игре ${icon('right',15)}</button>`;
}

export function listPage(v,market,f,selected) {
  return `<section class="subpage inventory">
    <div class="page-top"><h1>${market?'Рынок':'Мои ники'}</h1>
      ${market?`<button class="quiet" data-action="orders">${icon('target',16)} Заказы${v.orders.ready?`<i class="dot"></i>`:''}</button>${v.online?'<button class="quiet" data-action="sell-start">+ Мой лот</button>':''}`:`
        ${f.tab===0&&!selected?`<button class="quiet" data-action="sell-all" aria-haspopup="dialog" title="Все доступные ники по текущим фильтрам" ${v.owned.some(bulkEligible)?'':'disabled'}>Продать все</button>`:''}
        <button class="quiet" data-action="select" aria-pressed="${!!selected}" ${!v.owned.length?'disabled':''}>${selected?'Отмена':'Выбрать'}</button>`}
    </div>
    ${market?`<button data-action="market-help" class="annotation">${icon('info',15)} ${v.online?'Общий рынок · Telegram':v.marketTotal?'Можно снять свои старые лоты':'Торговля доступна в общем мире'}</button>`:
      `<button data-action="luck" class="annotation">${art('clover',18)}Слоты ${v.owned.filter(i=>i.equipped).length}/${v.slots} <em>·</em> Удача ×${luck(v.luck)} ${icon('right',15)}</button>`}
    ${filters(f,market)}
    <div class="list scroll-box" id="items">${listItems(v,market,f,selected)}</div>
    <div class="catalog-pages" aria-live="polite"></div>
    ${selected?`<div class="multi-footer">${multiFooter(v,f,selected)}</div>`:''}
  </section>`;
}
