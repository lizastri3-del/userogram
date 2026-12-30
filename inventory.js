import { handle, itemAttrs, saleShortcut, protectionLabel } from './pages.js';
import { icon, money, coins, escape as esc, lengthText, luck } from './icons.js';
import { mutationOf } from './mutations.js';
import { grades, gradeOf, traitText } from './editions.js';
import { mutationBadge } from './mutation-art.js';
import { filterItems, query, filtered, PAGE_SIZE, ordinary, bulkEligible, valuable, salesByIssue } from './catalog.js';
import { UNIT, price } from './currency.js';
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

export function issueAmount(item,proceeds) {
  if(item.closed)return item.paidToMe?{label:'Получено',amount:item.price}:{};
  if(item.mine)return {label:'Выкуп сейчас',amount:item.price};
  const amount=proceeds?.(item);
  return amount==null?{}:{label:'После комиссии',amount};
}

export function catalogRow(item,{market=false,selected,proceeds,saleView,history=false,listing=false}) {
  const grade=grades[gradeOf(item)];
  const reason=protectionLabel(item);
  const lot=!market&&!history&&item.mine&&item.listed;
  const receipt=history?issueAmount(item,proceeds):null;
  const amount=history?receipt.amount:market||lot?item.ask:item.price;
  const status=market||(lot&&amount!=null)||(receipt?.label&&!item.mine)?'':reason;
  const selectable=selected&&!reason;
  const active=selectable&&selected.has(item.name);
  const shortcut=saleView&&bulkEligible(item)?listing?
    `<button class="sale-shortcut" data-action="list-item" ${itemAttrs(item)} aria-haspopup="dialog" aria-label="Выставить на рынок @${esc(item.name)}">Выставить</button>`:
    saleShortcut(item,saleView):'';
  const protectedRow=saleView&&reason&&!lot;
  const mark=reason?icon('lock',17):`<i class="square">${active?icon('check',16):''}</i>`;
  const action=selectable?'select-item':market?'lot':listing&&bulkEligible(item)?'list-item':'detail';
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
        ${amount==null?'':`<span class="${meta}"${market?' title="Цена продавца"':''}>${lot?'На рынке · ':''}${coins(amount)}</span>`}
      </span>
      ${history?`<small class="issue-caption">№${esc(item.edition)} · ${new Date(item.issuedAt).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}${receipt.label?`<b>${receipt.label}</b>`:''}</small>`:''}
      ${lot?`<small class="issue-caption">Выкуп игрой ${coins(item.price)}</small>`:''}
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

export function marketRange(from,to){
  const parse=(input,round)=>{
    const raw=input.replace(/\s/g,'');
    if(!raw)return 0;
    if(!/^\d{1,12}$/.test(raw)||Number(raw)<UNIT||Number(raw)>1e9*UNIT)return NaN;
    return round(Number(raw)/UNIT);
  };
  const minimum=parse(from,Math.ceil),maximum=parse(to,Math.floor);
  if(Number.isNaN(minimum)||Number.isNaN(maximum))
    return {error:`Укажи целую цену от ${price(1)} до ${price(1e9)} или оставь поле пустым.`};
  if(maximum&&minimum>maximum)return {error:`В этом диапазоне нет цены с шагом ${price(1)}.`};
  const range=[minimum&&`От ${price(minimum)}`,maximum&&`До ${price(maximum)}`].filter(Boolean);
  return {minimum,maximum,text:`${range.length?range.join(' · ')+' включительно. ':''}Шаг ${price(1)}. Минимум округляем вверх, максимум вниз.`};
}

export function filterChips(f) {
  const sorting={short:'Сначала короткие',high:'Сначала дорогие',low:'Сначала дешёвые',luck:'По удаче'};
  const labels={quick:({rare:'Импульс и выше',repeat:'Повторные выпуски'})[f.quick],
    minimum:f.minimum&&`От ${money(f.minimum)}`,maximum:f.maximum&&`До ${money(f.maximum)}`,
    length:f.length&&lengthText(f.length),original:f.original&&'Оригиналы',trait:f.trait,
    mutation:f.mutation&&(mutationOf(f)?.label||'С мутацией'),sort:sorting[f.sort]};
  const chips=Object.entries(labels).filter(([,label])=>label).map(([key,label])=>
    `<button data-action="remove-filter" data-key="${key}" aria-label="Убрать фильтр: ${esc(label)}"><span>${esc(label)}</span>${icon('close',14)}</button>`).join('');
  return chips?`<div class="active-filters">${chips}</div>`:'';
}

function catalogEmpty(v,market,f) {
  const empty=(symbol,title,description,action='',label='')=>`<div class="empty">
    ${icon(symbol,40)}
    <h2>${title}</h2><p>${description}</p>
    ${action?`<button class="secondary" data-action="${action}">${label}</button>`:''}
  </div>`;
  if(filtered(f)||f.quick||f.sort!=='new')
    return empty('settings','Нет совпадений','Измени запрос или сними фильтры.','clear-filters','Сбросить фильтры')+
      (f.query?'<button class="text-btn wide" data-action="clear-all">Очистить всё</button>':'');
  if(query(f))return empty('search','Ник не найден','Проверь написание ника.','clear-all','Очистить поиск');
  if(market&&!v.online)return empty('market','Рынок игроков','Торговля доступна в общем мире Telegram. Здесь можно продавать ники игре и выполнять заказы.','orders','Заказы коллекционеров');
  if(market)return empty('market',f.tab?'У тебя пока нет лотов':'Лотов пока нет',
    'Открой ник в коллекции и нажми «Выставить на рынок».','storage','В коллекцию');
  if(f.tab===2)return empty('star','Нет избранных ников','Открой ник и нажми «В избранное».');
  if(f.tab===1)return empty('history','История пока пуста','Здесь появятся результаты круток.','home','К крутке');
  return empty('handle','Здесь будут твои ники','Найди ник на крутке. Его можно оставить для удачи или продать.','home',v.rolls?'К крутке':'К первой крутке');
}
export function listItems(v,market,f,selected,remote) {
  const visible=remote?.items ?? visibleItems(v,market,f);
  const conditions=market?filterChips(f):'';
  if(!visible.length)return conditions+catalogEmpty(v,market,f);
  const history=!market&&f.tab===1;
  const proceeds=history?salesByIssue(v.trades):null;
  const rows=visible.slice(0,f.limit).map(item=>catalogRow(item,{market,selected,history,proceeds})).join('');
  const html=conditions+rows;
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
  const additions=available.filter(i=>!selected.has(i.name));
  const space=140-chosen.length;
  return `<div class="selection-tools">
      <button data-action="select-all" ${additions.length&&space?'':'disabled'}>Добавить найденные (${Math.min(space,additions.length)})</button>
      <button data-action="select-only" ${available.length&&hidden?'':'disabled'}>Оставить только найденные</button>
      <button data-action="select-common" title="Добавить обычные, включая оригиналы" ${space&&additions.some(ordinary)?'':'disabled'}>Обычные</button>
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
