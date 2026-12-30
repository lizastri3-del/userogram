import { icon, escape as esc, luck, countdown } from './icons.js';
import { avatar, gameArt, starMark, starPrice } from './game-art.js';
import { gameNow } from './local.js';
import { card } from './cards.js';
import { grades, bonusOf, designRates } from './editions.js';
import { itemAttrs, closedLabel } from './pages.js';
import { price } from './currency.js';
import { builderQuote } from './builder.js';
import { meltDust } from './rewards.js';
import { mutationOf } from './mutations.js';

const button=(action,text,attr='',cls='secondary')=>`<button class="${cls} wide" data-action="${action}" ${attr}>${text}</button>`;
const note=text=>`<p class="note">${text}</p>`;
const shop=(section,text)=>button('shop-section',text,`data-section="${section}"`);
const key=(title,value)=>`<div class="kv"><span>${title}</span><b>${value}</b></div>`;
const example=(name,grade,design='')=>({name,grade,design});

function rarities(v) {
  const examples=['h9mxp72w','day05x','arc9n','ax777m','no77on','w4tt','xo7','wind','hi','q'];
  return ['Редкости ников',`<div class="ug-rarities">
    ${grades.map(({label,color},grade)=>`<div>${card(example(examples[grade],grade),{size:'mini'})}
      <span style="color:${color}">${label}<small>Найдено: ${v.shop.counts[grade]}</small></span></div>`).join('')}</div>
    ${note('На редкость влияют длина, повторы, последовательности, зеркала и слова. Календарь может гарантировать ник определённой редкости или выше.')}
    <h3>Особые издания</h3><div class="ug-rarities">${Object.entries(designRates).map(([design,m])=>`<div>
      ${card(example('sun_24',1,design),{size:'mini'})}<span>${design}<small>К выкупу ×${m}</small></span></div>`).join('')}</div>
    ${button('mutations',icon('sparkle',18)+' Альбом мутаций')}${button('odds','Шансы и цены')}${button('pass','Imperial Edition · батлпасс')}`];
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

export function builderPreview(input,v) {
  let name,stars;
  try { ({name,stars}=builderQuote(input)); }
  catch(error) {
    return `<div class="ug-builder-face">${card(null)}</div>${note(input?esc(error.message):'Выбери от 6 до 12 знаков. Подойдут латинские буквы, цифры и одно подчёркивание внутри ника.')}`;
  }
  const afford=v.online && stars<=v.shop.stars;
  return `<div class="ug-builder-face">${card({name})}</div>
    ${key('Цена',starPrice(stars))}${key('На балансе',starPrice(v.shop.stars))}
    ${afford?button('review-build','Проверить и выпустить','','primary'):
      button('stars',v.online?`Не хватает ${starPrice(stars-v.shop.stars)} · О звёздах`:'Оплата через Telegram Stars',`data-amount="${stars-v.shop.stars}"`)}`;
}

function network(v) {
  const {people,ready,active,code}=v.network;
  return ['Друзья',`<div class="ug-gift">${gameArt('gift',68)}<span>+5 зарядов<small>За каждого активного друга</small></span></div>
    ${note('Пригласи нового игрока своей ссылкой. Когда он сделает 10 круток, забери награду здесь.')}
    ${v.online&&code?button('invite',`${icon('share',18)} Пригласить друга`,'','primary'):
      `${note('Приглашения с наградой доступны в общем мире Telegram. Сейчас можно поделиться ссылкой на игру.')}
      ${button('share-game',`${icon('share',18)} Поделиться игрой`)}`}
    ${key('Приглашено',people.length)}${key('Активны',active)}
    ${v.online&&/^[a-f0-9]{20}$/.test(code)?`<div class="ow-code">Код игрока для поддержки<code>${esc(code)}</code></div>`:''}
    ${ready?button('friends',`Забрать ${ready*5} зарядов`,'','primary'):''}
    ${people.map(p=>`<div class="ug-friend">${avatar(p.label,'',36)}<span>${esc(p.label)}</span>
      <b>${p.ready?icon('check',20):`${p.rolls} / 10`}</b></div>`).join('')}`];
}

function stars(v,data) {
  const debt=v.shop.debt||0;
  const amount=Math.min(1499,Math.max(1,(data.amount||79)+debt));
  return ['Telegram Stars',`<div class="ug-gift ug-stars-wallet">${gameArt('star',65)}<span>${v.online?`${v.shop.stars} ★<small>Оплачено в игре</small>`:'Telegram Stars<small>Для покупок в игре</small>'}</span></div>
    ${note('★ можно получить только за оплату через Telegram Stars. Крутки, задания и сезон не дают звёзд.')}
    ${note('Оплаченный остаток действует только в Юзерограме. Его можно потратить в магазине и конструкторе. Вывод и перевод другим игрокам недоступны.')}
    ${debt?note(`После возврата осталось погасить ${debt} ★. Следующее пополнение сначала покроет этот остаток.`):''}
    ${v.online&&v.payments?`
      <label>Сумма в Telegram Stars (от 1 до 1 499)<span class="sh-stars-input"><span aria-hidden="true">${starMark()}</span><input id="stars-amount" type="text" value="${amount}" inputmode="numeric" autocomplete="off"></span></label>
      <div id="stars-conditions">
        <b>Условия пополнения</b>
        ${note('1 Telegram Star = 1 ★. Оплата разовая. После подтверждения Telegram сумма зачисляется в общий мир этого аккаунта. Покупка товара оформляется отдельно.')}
        ${note('По вопросам оплаты и возврата отправь /paysupport в чат с ботом. Сохрани квитанцию. При возврате ★ вычитаются из баланса. Если их уже потратили, разница погашается при следующем пополнении.')}
      </div>
      <label class="checkbox"><input type="checkbox" id="stars-terms" autocomplete="off" aria-describedby="stars-conditions">Я прочитал и принимаю условия пополнения</label>
      ${button('invoice','Открыть счёт в Telegram','','primary')}${button('check-wallet','Проверить баланс')}`:
      v.online?`${note('Пополнение за Telegram Stars пока отключено. Реальных списаний нет. По вопросам оплаты и возврата — /paysupport в чате с ботом.')}${button('check-wallet','Проверить баланс')}`:
      `${note('На устройстве пополнение недоступно. Реальных списаний нет. Для покупок за ★ открой общий мир в Telegram. У него отдельная коллекция.')}${button('world','Режим игры')}`}
    ${button('back','Назад')}`];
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
