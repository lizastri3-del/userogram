import { coins, escape as esc, icon } from './icons.js';
import { beforeSale } from './journal-ui.js';
import { valuable } from './catalog.js';
import { mutationOf } from './mutations.js';

const back = '<button class="secondary wide" data-action="back">Назад</button>';
const close = '<button class="secondary wide" data-action="close">Закрыть</button>';

// Если заказы открыты из подтверждения продажи, ограничиваем выбор этими выпусками.
export function matchingOrders(entries, scope) {
  if (!scope) return entries;
  const selected = new Map(scope.filter(item=>!item.pinned).map(item => [item.name, item.edition]));
  return entries.map(entry => ({
    ...entry, matches: entry.matches.filter(m => selected.get(m.name) === m.edition),
  }));
}

function card({ id, title, details, bonus, done, matches },choice) {
  const count = matches.length;
  const status = done ? 'Выполнено' : count ? `Выбрать ник · ${count}` : 'Нет подходящих ников';
  return `<button class="order-card" data-action="order-choose" data-id="${esc(id)}" ${count ? '' : 'disabled'}>
    ${choice===id&&count&&!done?`<span class="ug-sasha" data-frame="hello">
      <span class="fn-picture" aria-hidden="true"></span>
      <span><b>Выбор Саши</b>Я бы взял этот заказ. У тебя есть подходящий ник!</span>
    </span>`:''}
    <b>${esc(title)}</b><span class="order-bonus">+${coins(bonus)}</span>
    <span class="order-rule">${esc(details)}</span>
    <small>${status}${count ? icon('right', 15) : ''}</small>
  </button>`;
}

export function ordersSheet(v, data = {}) {
  const { day } = v.orders;
  const available = matchingOrders(v.orders.entries,v.owned);
  const entries = matchingOrders(available,data.scope);
  if (data.id == null) return ['Заказы', `
    ${data.updated ? '<p class="note" role="status">Начался новый день. Условия заказов обновились.</p>' : ''}
    ${data.scope ? '<div class="info-bar">Только ники из списка продажи</div>' : ''}
    <p class="note">Игровые коллекционеры принимают по одному нику в сутки. Премия добавляется к выкупу. Новые заказы в 00:00 UTC.</p>
    ${entries.map(entry=>card(entry,data.sashaDay===day?data.sashaOrder:null)).join('')}
    <p class="note">Подойдут ники из 6–12 символов без метки «Слово». Закреплённые в профиле, избранные, ники в слотах и на рынке не участвуют.</p>
    ${close}`];

  const order = entries.find(entry => entry.id === data.id);
  if (!order || order.done || (data.day != null && data.day !== day)) {
    return ['Заказы', `<p class="note">Заказ уже недоступен. Проверь список заказов.</p>${back}`];
  }
  const { id, title, details, matches, bonus } = order;
  const editions = new Map(matches.map(m => [m.name, m.edition]));
  const items = v.owned.filter(i => editions.get(i.name) === i.edition);
  if (!data.item) return [title, `
    <p class="note">${esc(details)} · Выкуп + ${coins(bonus)}</p>
    ${items.map(i => `<button class="order-item" data-action="order-review" data-id="${esc(id)}"
        data-name="${esc(i.name)}" data-edition="${i.edition}">
        <span>@${esc(i.name)}<small>${i.edition === 1 ? 'Оригинал' : `Выпуск №${i.edition}`}${valuable(i)?' · Ценный':''}${mutationOf(i)?' · '+mutationOf(i).label:''}</small></span>
        ${coins(i.price + bonus)}${icon('right', 16)}
      </button>`).join('') || '<p class="note">В коллекции пока нет подходящих ников.</p>'}
    ${back}`];

  const item = items.find(i => i.name === data.item.name && i.edition === data.item.edition);
  if (!item || data.day !== day) return ['Заказы', `<p class="note">Выбери ник заново.</p>${back}`];
  return ['Продать по заказу?', `
    <div class="kv"><span>${esc(title)}</span><b>@${esc(item.name)} · №${item.edition}</b></div>
    <div class="kv"><span>Продажа игре${item.basePrice!=null?` (+${v.tree.buyback}%)`:''}</span>${coins(item.price)}</div>
    <div class="kv"><span>Премия за заказ</span><b>+${coins(bonus)}</b></div>
    <div class="kv"><span>Итого за заказ</span>${coins(item.price+bonus)}</div>
    ${beforeSale(v,[item])}
    <div class="warning">${icon('shield', 22)}<p>
      ${item.edition === 1 ? '<b>Оригинал исчезнет навсегда.</b>' : ''}
      ${valuable(item)?'<b>Ты продаёшь ценный ник.</b>':''}
      ${mutationOf(item)?`Мутация «${mutationOf(item).label}» останется только в истории выпуска.`:''}
      Выпуск закроется, ник вернётся в генератор. История сохранится. Отменить продажу нельзя.
    </p></div>
    <button class="primary wide" data-action="close">Оставить в коллекции</button>
    <button class="danger wide" data-action="confirm-order">Продать за ${coins(item.price + bonus)}</button>
    ${back}`];
}
