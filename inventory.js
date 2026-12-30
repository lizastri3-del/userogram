import { handle, itemAttrs, saleShortcut, protectionLabel } from './pages.js';
import { icon, money, coins, escape as esc, lengthText, luck } from './icons.js';
import { mutationOf } from './mutations.js';
import { grades, gradeOf, traitText } from './editions.js';
import { mutationBadge } from './mutation-art.js';
import { filterItems, query, filtered, PAGE_SIZE, ordinary, bulkEligible, valuable } from './catalog.js';
export { ordinary, bulkEligible, valuable };

const filters = (f,market) => `<div class="segments">${(market?['Все лоты','Мои лоты']:['Мои ники','История','Избранное']).map((tab,i)=>
  `<button ${i===f.tab?'class="chosen"':''} aria-pressed="${i===f.tab}" data-action="tab" data-index="${i}">${tab}</button>`).join('')}${market?`<button data-action="trades">${icon('history',15)} Сделки</button>`:''}</div><div class="filters">
  <label class="search">${icon('search',18)}<input type="search" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="24" placeholder="Поиск ника" aria-label="Поиск ника" id="search" value="${esc(f.query)}"></label>
  <button class="filter-toggle ${filtered(f)||f.sort!=='new'?'on':''}" data-action="filters" aria-label="Фильтры" aria-haspopup="dialog">${icon('settings')}</button>
</div>`;

export function visibleItems(v,market,f) {
  const list=market?v.market:f.tab===1?v.history:v.owned;
  const items=filterItems(list,market,f,v.trades);
  if(market||f.tab===1)return items;
  switch(f.quick){
    case 'rare':return items.filter(item=>gradeOf(item)>=1);
    case 'repeat':return items.filter(item=>item.edition>1);
    default:return items;
  }
}

// The amount in history can be actual proceeds, not the current buyback price.
export function catalogRow(item,{market=false,selected,proceeds,saleView}) {
  const grade=grades[gradeOf(item)];
  const reason=protectionLabel(item);
  const sold=!market&&!item.mine&&!item.closed;
  const amount=market?item.ask:sold?proceeds?.(item):item.closed&&!item.paidToMe?null:item.price;
  const status=market?'':item.closed&&item.paidToMe?'Получено':
    sold&&amount?'Продано · после комиссии':reason;
  const selectable=selected&&!reason;
  const active=selectable&&selected.has(item.name);
  const shortcut=saleView&&bulkEligible(item)?saleShortcut(item,saleView):'';
  const protectedRow=saleView&&reason;
  const mark=reason?icon('lock',17):`<i class="square">${active?icon('check',16):''}</i>`;
  const action=selectable?'select-item':market?'lot':'detail';
  const title=market?'item-title':'collection-title';
  const meta=market?'list-price':'collection-meta';
  const word=item.word;
  const traits=market?[lengthText(item.name.length)]:[word?.label,traitText(item)].filter(Boolean);
  const bonus=(market||item.luck)&&!(item.mine&&item.equipped)?`+${luck(item.luck)}`:'';
  const badge=item.edition===1&&!item.closed?
    `<span role="img" aria-label="Оригинал" title="Оригинал">${icon('medal',16)}</span>`:'';
  const favorite=!market&&item.favorite?`<span role="img" aria-label="В избранном">${icon('star',14)}</span>`:'';
  const seller=market?`<small class="market-seller">${item.mine?'<b>Твой лот</b> ':'Продавец: '}<bdi>${esc(item.owner)}</bdi></small>`:'';
  const state=status?`<small class="cat-status">${esc(status)}</small>`:'';
  const row=`<button class="cat-row ${market?'item-row':'collection-row'}${active?' selected':''}"
    data-action="${action}" ${itemAttrs(item)} ${selectable?`aria-pressed="${active}"`:'aria-haspopup="dialog"'}
    style="--rarity:${grade.color}">
    <span class="cat-body ${market?'item-main':'collection-main'}">
      <span class="cat-line">
        <span class="cat-title ${title}">${handle(item)}${badge}${favorite}</span>
        ${amount==null?'':`<span class="${meta}"${market?' title="Цена продавца"':''}>${coins(amount)}</span>`}
      </span>
      <small class="cat-spec">
        <b>${esc(grade.label)}</b>
        ${traits.map(t=>`<span>${esc(t)}</span>`).join('')}
        ${bonus?`<span title="Удача ${bonus}">${bonus}</span>`:''}
        ${market?mutationBadge(item):''}
      </small>
      ${market&&word?`<small class="word-value" data-tier="${esc(word.tier)}">${esc(word.label)} · ${esc(word.category)}</small>
        <small>Выкуп игрой ${coins(item.price)}</small>`:''}
      ${market?'':mutationBadge(item)}
      ${seller}
      ${protectedRow?'':state}
    </span>
    ${selected?mark:protectedRow?`<span class="cat-protected">${state}</span>`:shortcut?'':icon('right',16)}
  </button>`;
  return shortcut?`<div class="collection-offer">${row}${shortcut}</div>`:row;
}

function marketFilters(f) {
  const sorting={short:'Сначала короткие',high:'Сначала дорогие',low:'Сначала дешёвые',luck:'По удаче'};
  const parts=[f.minimum&&`От ${money(f.minimum)}`,f.maximum&&`До ${money(f.maximum)}`,
    f.length&&lengthText(f.length),f.original&&'Оригиналы',f.trait,
    f.mutation&&(mutationOf(f)?.label||'С мутацией'),sorting[f.sort]].filter(Boolean);
  if(!parts.length)return '';
  return `<div class="active-filters"><button data-action="clear-filters" aria-label="Сбросить фильтры и поиск">
    <span>${esc(parts.join(' · '))}</span>${icon('close',15)}</button></div>`;
}

function catalogEmpty(v,market,f) {
  const empty=(symbol,title,description,action='',label='')=>`<div class="empty">
    ${icon(symbol,40)}
    <h2>${title}</h2><p>${description}</p>
    ${action?`<button class="secondary" data-action="${action}">${label}</button>`:''}
  </div>`;
  if(filtered(f)||(!market&&f.tab!==1&&['rare','repeat'].includes(f.quick)))
    return empty('settings','Нет совпадений','Измени условия поиска или сбрось фильтры.','clear-filters','Сбросить фильтры');
  if(query(f))return empty('search','Ник не найден','Проверь написание ника.','clear-filters','Очистить поиск');
  if(market&&!v.online)return empty('market','Рынок игроков','Торговля доступна в общем мире Telegram. Здесь можно продавать ники игре и выполнять заказы.','orders','Заказы коллекционеров');
  if(market)return empty('market',f.tab?'У тебя пока нет лотов':'Лотов пока нет',
    'Открой ник в коллекции и нажми «Выставить на рынок».','storage','В коллекцию');
  if(f.tab===2)return empty('star','Нет избранных ников','Открой ник и нажми «В избранное».');
  if(f.tab===1)return empty('history','История пока пуста','Здесь появятся результаты круток.','home','К крутке');
  return empty('handle','Здесь будут твои ники','Найди ник на крутке. Его можно оставить для удачи или продать.','home',v.rolls?'К крутке':'К первой крутке');
}
export function listItems(v,market,f,selected,remote) {
  const visible=remote?.items ?? visibleItems(v,market,f);
if(!visible.length)return catalogEmpty(v,market,f);
  const rows=visible.slice(0,f.limit).map(item=>catalogRow(item,{market,selected})).join('');
  const html=market?marketFilters(f)+rows:rows;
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
      <button data-action="select-common" title="6–12 знаков без слов, свойств и мутаций, до уровня «Импульс» включительно. Включая оригиналы" ${available.some(ordinary)?'':'disabled'}>Обычные</button>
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
      ${market?`<button class="market-info" data-action="market-help" aria-label="Как работает рынок">${icon('info',19)}</button>
      <button class="quiet" data-action="orders">${icon('target',16)} Заказы${v.orders.ready?`<i class="dot"></i>`:''}</button>${v.online?`<button class="quiet" data-action="sell-start">${icon('plus',16)}Мой лот</button>`:''}`:`
        ${f.tab===0&&!selected?`<button class="quiet" data-action="sell-all" aria-haspopup="dialog" title="Все доступные ники по текущим фильтрам" ${v.owned.some(bulkEligible)?'':'disabled'}>Продать все</button>`:''}
        <button class="quiet" data-action="select" aria-pressed="${!!selected}" ${!v.owned.length?'disabled':''}>${selected?'Отмена':'Выбрать'}</button>`}
    </div>
${market?'':
      `<button data-action="luck" class="annotation">${art('clover',18)}Слоты ${v.owned.filter(i=>i.equipped).length}/${v.slots} <em>·</em> Удача ×${luck(v.luck)} ${icon('right',15)}</button>`}
    ${filters(f,market)}
    <div class="list scroll-box" id="items">${listItems(v,market,f,selected)}</div>
    <div class="catalog-pages" aria-live="polite"></div>
    ${selected?`<div class="multi-footer">${multiFooter(v,f,selected)}</div>`:''}
  </section>`;
}
