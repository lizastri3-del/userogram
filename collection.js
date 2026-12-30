import { card } from './cards.js';
import { showHint } from './local.js';
import { price, rub } from './currency.js';
import { gradeOf, grades } from './editions.js';
import { escape as esc, icon, lengthText } from './icons.js';
import { filtered, PAGE_SIZE, quickSale, salesByIssue } from './catalog.js';
import { bulkEligible, catalogRow, listItems, multiFooter, ordinary, valuable, visibleItems } from './inventory.js';
import { avatar, gameArt } from './game-art.js';
import { meltDust } from './rewards.js';
import { itemAttrs } from './pages.js';
import { mutationOf } from './mutations.js';

const value = items => price(items.reduce((sum,item) => sum + item.price, 0));

function summary(v) {
  const {amount=0,perHour=0,limit=0}=v.passive??{};
  if(!amount&&!perHour&&!limit)return '';
  const left=Math.max(0,limit-amount);
  const minutes=perHour?Math.ceil(left*60/perHour):0;
  const duration=[minutes>=60&&`${Math.floor(minutes/60)} ч`,minutes%60&&`${minutes%60} мин`].filter(Boolean).join(' ');
  return `<div class="collection-income">
    <details>
      <summary>Доход <b>${rub(amount)}</b>${icon('down',16)}</summary>
      <div class="income-breakdown">
        <p>${perHour?`Ники приносят ${rub(perHour)} в час. Лимит накопления — ${rub(limit)}.`:'Доход от проданных ников можно забрать. Для новых начислений оставь ники в коллекции.'}</p>
        ${limit?`<progress value="${Math.min(amount,limit)}" max="${limit}" aria-label="Накоплено до лимита"></progress>`:''}
        ${minutes?`<p>До лимита: ${rub(left)} · около ${duration}</p>`:perHour?'<p>Лимит достигнут. Забери доход, чтобы он снова начал копиться.</p>':''}
      </div>
    </details>
    ${amount>0?`<button data-action="income" aria-label="Забрать доход ${rub(amount)}">Забрать</button>`:''}
  </div>`;
}
export function collectionItems(v,f,selected,remote) {
  const chips=filterChips(f);
  const conditions=chips?`<div class="active-filters">${chips}</div>`:'';
  const items = remote?.items ?? visibleItems(v,false,f);
  if (!items.length) return conditions+listItems(v,false,f,selected,remote);
  const limit = f.limit ?? PAGE_SIZE;
  const more = !remote && items.length>limit;
  const proceeds=salesByIssue(v.trades);
  const saleView = f.tab===0 && !selected && !remote ? v : null;
  return conditions+items.slice(0,limit).map(item=>catalogRow(item,{selected,proceeds,saleView})).join('') +
    (more?'<button class="secondary wide" data-action="more">Показать ещё</button>':'');
}

function filterChips(f) {
  const sorting={short:'Сначала короткие',high:'Цена ↓',low:'Цена ↑',luck:'Удача ↓'};
  const labels={
    quick:({rare:'Редкие и выше',repeat:'Повторные выпуски'})[f.quick],
    length:f.length&&lengthText(f.length),original:f.original&&'Оригиналы',
    trait:f.trait,mutation:f.mutation&&(mutationOf(f)?.label||'С мутацией'),
    sort:sorting[f.sort]
  };
  return Object.entries(labels).filter(([,label])=>label).map(([key,label])=>
    `<button data-action="remove-filter" data-key="${key}" aria-label="Убрать фильтр: ${esc(label)}"><span>${esc(label)}</span> ${icon('close',14)}</button>`).join('');
}

export function collectionPage(v,f,selected) {
  const emptyOwned=!v.owned.length&&!f.tab&&!filtered(f)&&!f.quick&&!f.query&&!selected;
  const title=['Мои ники','История','Избранное'][f.tab];
  const active=!!(filtered(f)||f.quick||f.sort!=='new');
  return `${selected?'<div class="selection-layout">':''}<section class="collection scroll-box${emptyOwned?' empty-owned':''}">
    <div class="collection-head">
      <h1>${selected?'Выбор ников':`<button data-action="collection-views" aria-haspopup="dialog" aria-description="Перейти в другой раздел коллекции">${title}${icon('down',19)}</button>`}</h1>
      ${!f.tab&&v.owned.length?`<button class="quiet" data-action="select" aria-pressed="${!!selected}">${selected?'Отмена':'Выбрать'}</button>`:''}
      ${selected?'':`<button class="quiet" data-action="collection-more" aria-label="Ещё" aria-haspopup="dialog" title="Ещё">
        <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="11" r="1.8"/><circle cx="11" cy="11" r="1.8"/><circle cx="18" cy="11" r="1.8"/>
        </svg></button>`}
    </div>
    ${selected||f.tab?'':summary(v)}
    ${emptyOwned?'':`<div class="collection-tools">
      <label class="search">${icon('search',18)}<input id="search" type="search" placeholder="Поиск ника" aria-label="Поиск ника" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="24" value="${esc(f.query)}"></label>
      <button data-action="filters" class="filter-toggle ${active?'on':''}" aria-label="Фильтры и сортировка" aria-haspopup="dialog">${icon('settings',18)}Фильтры</button>
    </div>`}
    <div id="items">${collectionItems(v,f,selected)}</div>
    <div class="catalog-pages" aria-live="polite"></div>
  </section>${selected?`<div class="multi-footer">${multiFooter(v,f,selected)}</div></div>`:''}`;
}
const furnaceId = i => `${i.name}:${i.edition}`;
const furnaceRisk = i => i.edition===1 || valuable(i);

function furnaceRow(i,fusion,selected) {
  const grade = grades[gradeOf(i)];
  const locked = !bulkEligible(i);
  const tag = i.edition===1?'Оригинал':`Выпуск №${esc(i.edition)}`;
  const content = `<span aria-hidden="true">${avatar(i.name,'',34)}</span>
    <span class="fn-meta"><strong>@${esc(i.name)}</strong>
      <small style="color:${esc(grade.color)}">${esc(grade.label)}${mutationOf(i)?' · '+mutationOf(i).label:''}</small>
      <small class="${furnaceRisk(i)?'fn-warn':''}">${tag}${valuable(i)?' · Особо ценный':''}${locked?' · Защищён':''}</small>
    </span>
    <b class="fn-dust">+${meltDust(gradeOf(i),fusion)} ${icon('sparkle',16)}</b>`;
  if (!selected) return `<div class="fn-row">${content}</div>`;
  const on = !locked && selected.has(furnaceId(i));
  return `<button class="fn-row" data-action="furnace-toggle" ${itemAttrs(i)} aria-pressed="${on}" ${locked?'disabled':''}>
    ${content}<span class="fn-mark">${locked?icon('lock',17):on?icon('check',16):''}</span>
  </button>`;
}

export function furnaceSheet(key,v,data={},now=v.community?.now??0) {
  const items = data.items ?? [];
  if (key==='furnace-result') {
    const stack = data.skip?[]:items.slice(0,3);
    return ['Переплавка завершена',`<div class="fn-wrap fn-result">
      <div class="fn-stage${stack.length?' fn-play':''}" aria-hidden="true">
        ${stack.map((i,n)=>`<span class="fn-card" style="--fn-pos:${n-(stack.length-1)/2}">${card(i,{size:'mini'})}</span>`).join('')}
        <span class="fn-flash">${icon('sparkle',54)}</span>
      </div>
      <strong role="status">+${esc(data.dust)} пыли</strong>
      <p>Выпусков закрыто навсегда: ${items.length}</p>
      <button class="primary" data-action="tree-open">${icon('tree')}Дерево улучшений</button>
      <button class="secondary" data-action="close">Готово</button>
    </div>`];
  }
  if (!v.owned.length) return ['Переплавить ники',`<div class="fn-wrap fn-empty">
    ${gameArt('fire',60)}<strong>Коллекция пуста</strong>
    <p>На крутках можно получить первый ник.</p>
    <button class="primary" data-page="roll">К круткам ${icon('right')}</button>
  </div>`];

  const fusion = data.fusion??(v.events?.fusion>now);
  if (key==='furnace-review') {
    const risk = items.some(furnaceRisk);
    const confirmed = data.confirmed===true;
    const ready = items.length && items.every(bulkEligible) && (!risk || confirmed);
    return ['Проверка',`<div class="fn-wrap">
      <div class="fn-banner">${gameArt('fire',44)}<span>Выбрано: ${items.length}
        <strong class="fn-dust">${icon('sparkle')}+${esc(data.expectedDust)} пыли</strong></span></div>
      <p>Выпуски закроются навсегда. Ты получишь только пыль, без продажи. Отменить переплавку нельзя.</p>
      <div class="fn-list">${items.map(i=>furnaceRow(i,fusion)).join('')}</div>
      ${risk?`<label class="checkbox fn-risk"><input id="furnace-risk" type="checkbox" ${confirmed?'checked':''}>
        Подтверждаю, что хочу навсегда закрыть выбранные выпуски, включая оригиналы или особо ценные ники.</label>`:''}
      <button class="primary" data-action="furnace-confirm" ${ready?'':'disabled'}>Переплавить · +${esc(data.expectedDust)} пыли</button>
      <button class="secondary" data-action="back">Изменить выбор</button>
    </div>`];
  }

  const selected = new Set(items.map(furnaceId));
  const picked = v.owned.filter(i=>bulkEligible(i) && selected.has(furnaceId(i)));
  const dust = picked.reduce((sum,i)=>sum+meltDust(gradeOf(i),fusion),0);
  const common = v.owned.filter(quickSale);
  return ['Переплавить ники',`<div class="fn-wrap">
    <div class="fn-banner">${gameArt('fire',44)}
      <span><strong>Fusion Time</strong>${fusion?'Удвоение пыли активно':'Сейчас без удвоения'}</span>
      <b class="${fusion?'fn-warn':''}">×${fusion?2:1}</b>
    </div>
    <p>Переплавь ники в звёздную пыль без продажи. Выпуски закроются навсегда.</p>
    <div class="fn-tools">
      <button class="secondary" data-action="furnace-common" ${common.length?'':'disabled'}>Обычные без оригиналов · ${common.length}</button>
      <button data-action="furnace-clear" ${picked.length?'':'disabled'}>Сбросить</button>
    </div>
    <div class="fn-list">${v.owned.map(i=>furnaceRow(i,fusion,selected)).join('')}</div>
    <div class="fn-total">
      <span aria-live="polite">Выбрано: ${picked.length}<strong class="fn-dust">${icon('sparkle',17)}+${dust} пыли</strong></span>
      <button class="primary" data-action="furnace-review" ${picked.length?'':'disabled'}>Проверить ${icon('right',17)}</button>
    </div>
  </div>`];
}

export function gradeSheet(v,f) {
  const available = visibleItems(v,false,f).filter(bulkEligible);
  const groups = grades.map(()=>[]);
  for (const item of available) groups[gradeOf(item)].push(item);
  const common = available.filter(ordinary);
  return ['Продать по редкости',`<div class="collection-grades">
    <p>${available.length?'Выбери группу по текущим фильтрам. Перед продажей можно проверить список.':'Нет доступных ников. Проверь фильтры.'}</p>
    ${groups.map((items,i)=>items.length?`<button data-action="sell-grade" data-grade="${i}" aria-haspopup="dialog">
      <span style="color:${esc(grades[i].color)}">${esc(grades[i].label)} · ${items.length}</span>
      <b>${value(items)}</b>
    </button>`:'').join('')}
    <button data-action="sell-all" aria-haspopup="dialog" ${available.length?'':'disabled'}>
      <span>Продать всё · ${available.length}</span><b>${value(available)}</b>
    </button>
    <button data-action="sell-common" aria-haspopup="dialog" ${common.length?'':'disabled'}>
      <span>Обычные от 6 символов · ${common.length}</span><b>${value(common)}</b>
    </button>
    <p>Избранные и закреплённые ники, ники в слотах и на рынке защищены от массовой продажи.</p>
  </div>`];
}
