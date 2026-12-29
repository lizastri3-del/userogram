import { card } from './cards.js';
import { price, rub } from './currency.js';
import { gradeOf, grades, traitText } from './editions.js';
import { art, escape as esc, icon, luck } from './icons.js';
import { filtered, PAGE_SIZE, protection, quickSale, salesByIssue } from './catalog.js';
import { bulkEligible, listItems, multiFooter, ordinary, valuable, visibleItems } from './inventory.js';
import { avatar, gameArt } from './game-art.js';
import { meltDust } from './rewards.js';
import { handle, itemAttrs } from './pages.js';
import { mutationOf } from './mutations.js';
import { mutationBadge } from './mutation-art.js';
import { mutationProgress } from './mutation-ui.js';

const value = items => price(items.reduce((sum,item) => sum + item.price, 0));

function summary(v) {
  const { amount=0, perHour=0, limit=0 } = v.passive ?? {};
  const used = v.owned.length;
  const fill = Math.min(100, 100 * used / Math.max(1,v.capacity));
  return `<div class="collection-summary">
    <div class="collection-worth">Стоимость коллекции<strong>${value(v.owned)}</strong></div>
    <button class="collection-storage" data-action="shop-section" data-section="storage">
      Хранилище<span><b>${used}</b> / ${esc(v.capacity)}</span><i style="--fill:${fill}%"></i>
    </button>
    <div class="collection-income">
      <details>
        <summary>Накоплено<b>${rub(amount)}</b>${icon('down',18)}</summary>
        <p>Доход: ${rub(perHour)}/ч · Лимит: ${rub(limit)}</p>
      </details>
      <button data-action="income" ${amount>0?'':'disabled'}>Забрать</button>
    </div>
  </div>`;
}

function row(item,selected,proceeds) {
  const grade = grades[gradeOf(item)];
  const reason = protection(item);
  const locked = !!reason;
  const active = !locked && selected?.has(item.name);
  const sold = !item.closed && !item.mine;
  const amount = sold ? proceeds(item) :
    item.closed&&!item.paidToMe ? null : item.price;
  const status = item.closed && item.paidToMe ? 'Получено' :
    sold && amount ? 'Продано · после комиссии' : reason;
  const properties = [item.design, item.word?.label, traitText(item)].filter(Boolean);
  const control = selected ? `aria-pressed="${!!active}" ${locked?'disabled':''}` : '';
  const mark = locked ? icon('lock',17) : `<i class="square">${active?icon('check',16):''}</i>`;
  return `<button class="collection-row${active?' selected':''}" data-action="${selected?'select-item':'detail'}" ${itemAttrs(item)} ${control} style="--rarity:${esc(grade.color)}">
    <span class="collection-main">
      <span class="collection-title">${handle(item)}${item.favorite?icon('star',14):''}</span>
      ${mutationBadge(item)}
      <small><b>${esc(grade.label)}</b> · ${esc(properties.join(' · '))}${item.luck&&!item.equipped?` · +${luck(item.luck)}`:''}</small>
    </span>
    <span class="collection-meta">
      <strong>${amount==null?'':price(amount)}${status?`<small>${status}</small>`:''}</strong>
      ${item.edition===1&&!item.closed?`<small>${icon('medal',14)}Оригинал</small>`:''}
    </span>
    ${selected?mark:icon('right',16)}
  </button>`;
}

export function collectionItems(v,f,selected,remote) {
  const items = remote?.items ?? visibleItems(v,false,f);
  if (!items.length) return listItems(v,false,f,selected,remote);
  const limit = f.limit ?? PAGE_SIZE;
  const more = !remote && items.length>limit;
  const proceeds=salesByIssue(v.trades);
  return items.slice(0,limit).map(item=>row(item,selected,proceeds)).join('') +
    (more?'<button class="secondary wide" data-action="more">Показать ещё</button>':'');
}

export function collectionPage(v,f,selected) {
  const tabs = ['Владею','Находки','Избранное'];
  const slots = `Удача ×${luck(v.luck)} · Слоты ${v.owned.filter(i=>i.equipped).length}/${esc(v.slots)}`;
  return `<section class="collection scroll-box">
    <div class="collection-head">
      <h1>Мои ники</h1>
      <button class="quiet" data-action="furnace" aria-haspopup="dialog">${gameArt('fire',18)}Плавильня</button>
      <button class="quiet" data-page="market">${icon('market',16)}Рынок</button>
    </div>
    ${summary(v)}
    <div class="collection-tabs segments">
      ${tabs.map((tab,i)=>`<button class="${i===f.tab?'chosen':''}" data-action="tab" data-index="${i}" aria-pressed="${i===f.tab}">${tab}</button>`).join('')}
    </div>
    <div class="collection-tools">
      <label class="search">${icon('search',18)}<input id="search" type="search" placeholder="Поиск ника" aria-label="Поиск ника" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="24" value="${esc(f.query)}"></label>
      <button data-action="filters" class="filter-toggle ${filtered(f)||f.sort!=='new'?'on':''}" aria-label="Фильтры и сортировка" title="Фильтры и сортировка" aria-haspopup="dialog">${icon('settings',19)}</button>
      <button class="quiet" data-action="luck" aria-label="${slots}" title="${slots}">${art('clover',17)}×${luck(v.luck)}</button>
      <button class="quiet" data-action="select" aria-pressed="${!!selected}" ${!selected&&!v.owned.length?'disabled':''}>${selected?'Отмена':'Выбрать'}</button>
      <button class="quiet" data-action="sell-grades" aria-haspopup="dialog" ${f.tab!==0||!v.owned.some(bulkEligible)?'disabled':''}>Продать по редкости</button>
    </div>
    <div class="mu-strip">
      <button data-action="mutations">${icon('sparkle',16)} Мутации <b>${mutationProgress(v)}</b>${icon('right',14)}</button>
      ${f.mutation?`<button data-action="clear-mutation">${mutationOf(f)?.label??'С мутацией'}${icon('close',14)}</button>`:''}
    </div>
    <div id="items">${collectionItems(v,f,selected)}</div>
    <div class="catalog-pages" aria-live="polite"></div>
    ${selected?`<div class="multi-footer">${multiFooter(v,f,selected)}</div>`:''}
  </section>`;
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
  if (!v.owned.length) return ['Плавильня',`<div class="fn-wrap fn-empty">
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
  return ['Плавильня',`<div class="fn-wrap">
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
