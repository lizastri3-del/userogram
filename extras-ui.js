import { icon, escape as esc, luck, countdown } from './icons.js';
import { avatar, gameArt, starMark, starPrice } from './game-art.js';
import { gameNow } from './local.js';
import { card } from './cards.js';
import { grades, bonusOf } from './editions.js';
import { itemAttrs, closedLabel } from './pages.js';
import { price } from './currency.js';
import { builderQuote } from './builder.js';
import { canPay } from './telegram.js';
import { meltDust } from './rewards.js';
import { mutationOf } from './mutations.js';

const button=(action,text,attr='',cls='secondary')=>`<button class="${cls} wide" data-action="${action}" ${attr}>${text}</button>`;
const note=text=>`<p class="note">${text}</p>`;
const shop=(section,text)=>button('shop-section',text,`data-section="${section}"`);
const key=(title,value)=>`<div class="kv"><span>${title}</span><b>${value}</b></div>`;
const example=(name,grade)=>({name,grade});

function rarities(v) {
  const examples=['h9mxp72w','day05x','arc9n','ax777m','no77on','w4tt','xo7','wind','hi','q','p7p7','abcde','777','0'];
  const rules=['Две одинаковые части по 2–6 знаков','От 4 букв или цифр по порядку вперёд или назад',
    'Весь ник состоит из одинаковых знаков','Одна цифра'];
  return ['Редкости ников',`<div class="ug-rarities">
    ${grades.map(({label,color},grade)=>`<div>${card(example(examples[grade],grade),{size:'mini'})}
      <span style="color:${color}">${grade+1} · ${label}${grade>=10?`<small>${rules[grade-10]}</small>`:''}<small>Найдено: ${v.shop.counts[grade]}</small></span></div>`).join('')}</div>
    ${note('На редкость влияют длина, повторы, последовательности, зеркала и слова. Из подходящих уровней выпадет самый высокий. Календарь задаёт минимальный уровень, перекрутка сохраняет текущий.')}
    ${button('examples',icon('auto',18)+' Посмотреть примеры бесплатно')}
    ${button('mutations',icon('sparkle',18)+' Альбом мутаций')}${button('odds','Шансы и цены')}${button('pass','Сезон мутаций')}`];
}

function daily() {
  const now=gameNow(), day=Math.floor(now/86400000);
  const {symbol,label,rate}=bonusOf(day);
  const end=(day+1)*86400000;
  return ['Бонус дня',`
    <div class="ug-bonus"><span><b class="symbol-key">${esc(symbol)}</b> Символ дня</span><strong>×1,3</strong></div>
    <div class="ug-bonus"><span>${icon('sparkle')} ${esc(label)}</span><strong>×${luck(rate/10)}</strong></div>
    ${key('До смены бонусов',`<time data-until="${end}">${countdown(end-now)}</time>`)}
    ${note(`Если в нике есть «${esc(symbol)}», игра заплатит за него на 30% больше. Повторы этого знака не увеличивают надбавку. Совпало и свойство дня? Тогда сработают оба множителя.`)}
    ${note('Выкуп фиксируется при выпуске. Символ и свойство меняются в 00:00 UTC.')}
    ${button('odds','Шансы и цены')}${button('quests','Календарь и задания')}`];
}

export const builderFull=v=>Array.isArray(v.owned)&&v.owned.length>=(v.baseCapacity??v.capacity);
export function builderPreview(input,v) {
  let name,stars;
  try { ({name,stars}=builderQuote(input)); }
  catch(error) {
    return `<div class="ug-builder-face">${card(null)}</div>${note(input?esc(error.message):'Выбери от 6 до 12 знаков. Подойдут латинские буквы, цифры и одно подчёркивание внутри ника.')}`;
  }
  const afford=v.online && stars<=v.shop.stars;
  if(builderFull(v))return `<div class="ug-builder-face">${card({name})}</div>
    <div class="sh-full"><b>Нужно одно свободное место · ${v.owned.length}/${v.baseCapacity??v.capacity}</b>
    ${note('Ник сохранится до выхода из игры.')}</div>
    ${key('Цена выпуска',starPrice(stars))}
    <div class="sh-build-actions">${button('storage','Освободить место','','primary')}${shop('storage','Расширить')}</div>`;
  return `<div class="ug-builder-face">${card({name})}</div>
    ${key('Цена',starPrice(stars))}${key('На балансе',starPrice(v.shop.stars))}
    ${afford?button('review-build','Проверить и выпустить','','primary'):
      button('stars',v.online?`Не хватает ${starPrice(stars-v.shop.stars)} · О звёздах`:'Оплата через Telegram Stars',`data-amount="${stars-v.shop.stars}"`)}`;
}

function network(v) {
  const {people,ready,active,code}=v.network;
  return ['Друзья',`${v.online===true&&typeof code==='string'&&/^[a-f0-9]{20}$/.test(code)?
      `<div class="ow-code">Код игрока для поддержки<code>${esc(code)}</code>${button('copy-support','Скопировать код','','secondary')}</div>`:''}
    <div class="ug-gift">${gameArt('gift',68)}<span>+5 зарядов<small>За каждого активного друга</small></span></div>
    ${note('Пригласи нового игрока своей ссылкой. Когда он сделает 10 круток, забери награду здесь.')}
    ${v.online&&code?button('invite',`${icon('share',18)} Пригласить друга`,'','primary'):
      `${note('Приглашения с наградой доступны в общем мире Telegram. Сейчас можно поделиться ссылкой на игру.')}
      ${button('share-game',`${icon('share',18)} Поделиться игрой`)}`}
    ${key('Приглашено',people.length)}${key('Активны',active)}
    ${ready?button('friends',`Забрать ${ready*5} зарядов`,'','primary'):''}
    ${people.map(p=>`<div class="ug-friend">${avatar(p.label,'',36)}<span>${esc(p.label)}</span>
      <b>${p.ready?icon('check',20):`${p.rolls} / 10`}</b></div>`).join('')}`];
}

const fmt=n=>n.toLocaleString('ru-RU')+' ★';
export function topup(v,data,raw) {
  const text=raw.trim();
  const amount=/^(?:\d{1,4}|1[ \u00a0\u202f]\d{3})$/.test(text)?Number(text.replace(/\s/g,'')):0;
  if(!amount||amount>1499)return {error:!text?'Введи сумму пополнения.':amount>1499?'Максимум за один раз — 1 499 ★.':'Введи целое число от 1 до 1 499.'};
  const debt=v.shop.debt||0, paid=Math.min(debt,amount), net=amount-paid;
  // Пока долг не погашен, часть следующего пополнения тоже не попадёт на баланс.
  const missing=data.cost?Math.max(0,data.cost-v.shop.stars-net)+(debt-paid):0;
  const row=(s,n,cls='')=>`<div class="sh-between ${cls}">${s}<b>${fmt(n)}</b></div>`;
  const forecast=debt?row('В долг',paid)+row('На баланс',net)+(debt>paid?row('Остаток долга',debt-paid):''):
    row('Баланс после пополнения',v.shop.stars+net);
  return {amount,forecast:forecast+(missing?row('До покупки не хватает',missing,'sh-shortfall'):''),caption:`Пополнить на ${fmt(amount)}`};
}
function stars(v,data) {
  const title='Пополнение игрового баланса';
  if(!v.online)return [title,`${note('Пополнение доступно в общем мире Telegram. На устройстве реальных списаний нет.')}
    ${button('world','Режим игры')}`];
  const debt=v.shop.debt||0;
  const needed=Math.max(0,(data.cost||0)-v.shop.stars)+debt;
  const amount=Math.min(1499,Math.max(1,needed||data.amount||79));
  const balance=`<div class="ug-gift ug-stars-wallet">
      <span>Баланс в игре<small>1 Telegram Star = 1 ★</small></span>
      <strong class="sh-amount" aria-live="polite"><span id="stars-balance">${v.shop.stars}</span> ${starMark()}</strong>
    </div>
    ${data.label?`<div class="sh-product"><b>Для: ${esc(data.label)} · ${fmt(data.cost)}</b><br>Товар нужно купить отдельно.</div>`:note('Товары покупаются отдельно.')}
    ${debt?note(`Долг: ${fmt(debt)}. ${data.cost?`С учётом долга нужно ${fmt(needed)}.`:'Сначала погасим долг.'} Лимит за раз — 1 499 ★.`):''}`;
  if(data.sent)return [title,balance+note('Проверяем зачисление. Баланс обновится после подтверждения.')+
    button(data.label?'back':'close',data.label?'Вернуться к товару':'Готово','','primary')];
  if(!v.payments)return [title,balance+note('Пополнение временно недоступно. Помощь — /paysupport в чате с ботом.')];
  if(!canPay())return [title,balance+note('Обнови Telegram, чтобы открыть счёт.')];
  const info=topup(v,data,String(amount));
  return [title,`${balance}
    <label><span class="sh-between">Сумма пополнения <span>1–1 499 Stars</span></span>
      <span class="sh-stars-input"><span aria-hidden="true">${starMark()}</span><input id="stars-amount" type="text" value="${amount}" inputmode="numeric" autocomplete="off" aria-describedby="stars-error"></span>
    </label>
    <div id="stars-error" role="alert"></div>
    <div id="stars-forecast" aria-live="polite">${info.forecast}</div>
    <details class="ug-help" id="stars-conditions">
      <summary>Условия и возврат ${icon('down',16)}</summary>
      ${note('Разовый платёж. Звёзды поступят на игровой баланс после подтверждения Telegram. Товары покупаются отдельно. Вывести или перевести звёзды нельзя.')}
      ${note('При возврате спишем зачисленные звёзды. Если их не хватит, остаток вычтем из следующего пополнения.')}
      ${note('Сохрани чек. По вопросам оплаты и возврата отправь /paysupport в чат с ботом.')}
    </details>
    <label class="checkbox"><input type="checkbox" id="stars-terms" autocomplete="off" aria-describedby="stars-conditions">Принимаю условия пополнения</label>
    ${button('invoice',info.caption,'disabled','primary')}`];
}

export function extraSheet(keyName,v,data) {
  switch(keyName) {
    case 'daily-bonus':return daily();
    case 'rarities':return rarities(v);
    case 'network':return network(v);
    case 'stars':return stars(v,data);
    case 'builder':return ['Свой ник',`
      <label>Игровой ник с @ или без<input id="build-name" type="text" value="${esc(data.input)}" placeholder="@nova_777" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="ug-builder-preview">${builderPreview(data.input,v)}</div>
      ${note('8–12 знаков — 79 ★, 7 — 119 ★, 6 — 179 ★. За зеркало или три одинаковых знака подряд — ещё 100 ★. Словарные слова доступны в крутках и на рынке.')}
      ${note('Игра проверит имя при выпуске. За занятое имя звёзды не спишутся. Конструктор учитывается в заданиях на оригиналы, а крутки и случайные находки считаются отдельно.')}`];
    case 'review-build':return ['Выпустить ник?',`
      <h2 class="nickname">@${esc(data.name)}</h2>${key('Стоимость выпуска',starPrice(data.stars))}
      ${note('Проверь написание. Если ник свободен, он появится в коллекции. Конструктор не гарантирует метку «Оригинал».')}
      ${button('confirm-build',`Выпустить · ${starPrice(data.stars)}`,'','primary')}${button('back','Изменить')}`];
    case 'melt':case 'reroll': {
      const {item:i}=data, melt=keyName==='melt';
      const benefit=melt?`+${data.expectedDust??meltDust(i.grade,!!v.events.fusion)} пыли`:'−1 перекрутка';
      return [melt?'Переплавить ник?':'Перекрутить ник?',`
        <div class="ug-review">${card(i)}</div>
        ${key('Выкуп сейчас',price(i.price))}${key(melt?'После переплавки':'Стоимость',benefit)}
        ${note(melt?'Вместо игровых ₽ ты получишь пыль для дерева улучшений.':'Ты получишь другой ник той же длины и редкости. Дизайн сохранится, цена может измениться.')}
        ${mutationOf(i)?note(`Мутация «${mutationOf(i).label}» ${melt?'останется в истории выпуска.':'перейдёт на новый ник.'}`):''}
        <div class="warning">${icon('shield')}<p>Выпуск @${esc(i.name)} закроется. ${i.edition===1?'Оригинал исчезнет навсегда. ':''}Отменить действие нельзя.</p></div>
        ${button('back','Оставить в коллекции','','primary')}${button('confirm-recycle',melt?'Переплавить':'Перекрутить','','danger')}`];
    }
    case 'series':return ['Последняя серия',v.last.map(i=>button('detail',`@${esc(i.name)} · ${i.closed?closedLabel(i):price(i.price)}`,itemAttrs(i))).join('')];
    case 'share-link':return ['Ссылка на игру',`${note(esc(data.text))}<label>Скопируй ссылку<input id="game-link" type="text" readonly value="${esc(data.url)}"></label>${button('close','Закрыть')}`];
    default:throw Error('Экран недоступен');
  }
}
