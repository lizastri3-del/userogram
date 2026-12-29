import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown, date } from './icons.js';
import { extraSheet } from './extras-ui.js';
import { prefs, gameNow, memoryOnly, onlineAvailable, serverConfigured, reducedMotion, systemMotion } from './local.js';
import { balance, price, rub, UNIT } from './currency.js';
import { autoCost, spinCost } from './energy.js';
import { bonusOf, designRates, finishCard, grades, gradeOf } from './editions.js';
import { profileSheet } from './profile-ui.js';
import { communitySheet } from './community-ui.js';
import { passSheet } from './season-ui.js';
import { purchaseSheet } from './shop-ui.js';
import { gradeSheet, furnaceSheet } from './collection.js';
import { gameArt } from './game-art.js';
import { newsSheet } from './news-ui.js';
import { PRIZES, priceFor } from './engine.js';
import { canExpand } from './telegram.js';
import { handle, nameBadge, itemAttrs } from './pages.js';
import { rarity } from './motion.js';
import { treeSheet } from './tree-ui.js';
import { rankingsSheet } from './rankings-ui.js';
import { albumTopic, beforeSale, journalSheet } from './journal-ui.js';
import { matchingOrders, ordersSheet } from './orders-ui.js';
import { traits as allTraits } from './catalog.js';
import { mutations, mutationChance, mutationOf } from './mutations.js';
import { mutationSheet } from './mutation-ui.js';
import { ownerPanel, ownerAvailable } from './owner-ui.js';
import { wordInfo, wordBonuses } from './words.js';
import { lightOf, sampleSeal } from './spectacle.js';
import { ordinary, valuable, bulkEligible } from './inventory.js';

export const examples = [
  {name:'4bc6wj4g', traits:[], probability:1/3},
  {name:'ejbdllrd', traits:['Повтор ll'], probability:1/15},
  {name:'xd3cuvwp', traits:['Последовательность uvw'], probability:1/39},
  {name:'3smsp834', traits:[], probability:1/3},
  {name:'hrfp4', traits:[], probability:1/7},
  {name:'5oc5wbvs', traits:[], probability:1/3},
  {name:'7', traits:[], probability:1e-6},
  {name:'xo', traits:[], probability:2e-5},
  ...['noon','pixel','crypto','pizza','interstellar'].map(name=>({name,traits:['Слово'],word:wordInfo(name),probability:0})),
  ...mutations.map(({id},i)=>sampleItem(['sonar7','orion','volt','level','byte01','prism','a7'][i],{mutation:id})),
  ...['Aurora','Black','Kintsugi','Imperial'].map((design,i)=>
    sampleItem(['polaris','eclipse','kintsugi','crown'][i],{design:`${design} Edition`})),
  {name:'pizza',word:wordInfo('pizza'),design:'Aurora Edition',mutation:'constellation',traits:['Слово'],probability:0},
  {name:'zzz8',traits:['Повтор zzz'],probability:0},
];

function sampleItem(name,attributes) {
  const word=wordInfo(name);
  return {name,...attributes,word,traits:word?['Слово']:[],probability:0};
}

function gallery(title,indices) {
  const tile=n=>{
    const item=examples[n],light=lightOf(item),mutation=mutationOf(item);
    const label=mutation&&item.design ? `${mutation.label} · ${item.design}` :
      mutation?.label || item.design || (item.word ? `${item.word.label} слово` :
      n<6 ? `Пример ${n+1}` : grades[gradeOf(item)].label);
    return `<button type="button" class="uf-tile" data-action="sample" data-variant="${n}"
      style="--fx-main:${light?.main||'#a7bedb'};--fx-second:${light?.second||'#6b8ebd'}">
      ${light?sampleSeal(item):icon('dice',24)}
      <span><b>${esc(label)}</b><small>@${esc(item.name)}</small></span></button>`;
  };
  return `<section class="uf-list"><h3>${title}</h3><div>${indices.map(tile).join('')}</div></section>`;
}
export const themes=[
  {id:'ocean',label:'Полярное сияние',color:'#65f0cf'},
  {id:'rose',label:'Закат',color:'#ffa9cd'},
  {id:'solar',label:'Сверхновая',color:'#ffd783'},
  {id:'violet',label:'Туманность',color:'#bdacff',special:true}
];
const btn = (a,text,style='secondary',params='')=>`<button data-action="${a}" class="${style} wide" ${params}>${text}</button>`;
const link = (a,ic,t,detail='')=>`<button class="sheet-link" data-action="${a}">${icon(ic)}<span>${t}</span><small>${detail}</small>${icon('right',16)}</button>`;
const note=t=>`<p class="note">${t}</p>`;
const keyValue=(label,value)=>`<div class="kv"><span>${label}</span><b>${value}</b></div>`;
const toggle=(field,t,d='',on=prefs[field])=>`<button role="switch" aria-checked="${!!on}" class="toggle" data-action="toggle" data-key="${field}"><span>${t}${d?`<small>${d}</small>`:''}</span><i></i></button>`;
const focus=item=>`<div class="detail-hero" style="--rarity:${rarity(item).color}">${handle(item)}${nameBadge(item)}</div>`;
const actionPair=(text,action,style='primary')=>`<div class="pair">${btn('close','Отмена')}${btn(action,text,style)}</div>`;
const marketFee=amount=>Math.floor(amount*5/100);
const styleOptions=(key,choices)=>`<div class="segments style-options">${choices.map(([value,title])=>
  `<button data-action="style" data-key="${key}" data-value="${value}" aria-pressed="${prefs[key]===value}" class="${prefs[key]===value?'chosen':''}">${title}</button>`
).join('')}</div>`;
export function proceeds(amount,buyback=0) {
  const fee=marketFee(amount);
  const warning=amount-fee<buyback?`<br><span class="risk">Игра выкупит дороже: ${coins(buyback)}</span>`:'';
  return `Цена выставления после округления: ${coins(amount)}<br>Комиссия 5%: ${coins(fee)}<br>Ты получишь ${coins(amount-fee)}${warning}`;
}
function tradeCard(t) {
  const sold=t.delta>0;
  const time=new Date(t.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  return `<article class="trade-card ${sold?'sale':''}">
    <div>${handle(t)}<strong>${sold?'+':'−'}${coins(Math.abs(t.delta))}</strong></div>
    <small>${sold?'Продажа':'Покупка'} · ${esc(t.partner)} · ${date(t.at)}, ${time}</small>
    <small>${t.edition===1?'Оригинал':`Выпуск №${t.edition}`}${sold?` · Цена ${money(t.ask)} · Комиссия ${money(t.fee)}`:''}</small>
  </article>`;
}
export function wheelPrizes(v) {
  const extra=v.tree.bonuses.wheel;
  return PRIZES.map(p=>{
    if(p.type!=='coins')return p;
    const units=Math.floor(p.value*(100+extra)/100);
    return {...p,label:price(units),short:`+${Math.round(units*UNIT/1000)}к`};
  });
}
const worldNote = v=>v.online?'Один ник может принадлежать только одному игроку в общем мире Telegram.':
  memoryOnly()?'Временная игра до закрытия страницы. Новые находки и изменения исчезнут при перезагрузке.':
  'Твоя коллекция хранится на этом устройстве. В рейтинге видны только твои результаты.';
const priceHint=()=>note(`Вводи целые игровые ₽. Минимум — ${price(1)}, максимум — ${price(1_000_000_000)}. Округлим до ближайшей цены с шагом ${price(1)}.`);
// Ограничение количества цифр в inputPrice применяется после удаления пробелов.
// maxlength обрезал бы правые разряды скопированной цены ещё до проверки.
const priceField=(id,units,placeholder='230')=>`<input id="${id}" type="text" inputmode="numeric" min="${UNIT}" max="${1_000_000_000*UNIT}" step="${UNIT}" placeholder="${placeholder}" value="${units?units*UNIT:''}">`;
const shop=(section,title)=>btn('shop-section',title,'secondary',`data-section="${section}"`);
const timer=until=>until===Number.MAX_SAFE_INTEGER?'Навсегда':`<time data-until="${until}">${countdown(until-gameNow())}</time>`;
const countFor=v=>Math.min(prefs.count??1,v.shop.multi);
function costText({tickets,charges,units,rescue}) {
  if(rescue)return 'Бесплатно';
  return [tickets&&`Гарантии: ${tickets}`,charges&&`${charges} ⚡`,units&&price(units)].filter(Boolean).join(' + ');
}
function reserves(v) {
  const {count,max,nextAt}=v.energy;
  return `${keyValue('Энергия',`${count} ⚡`)}
    ${nextAt?keyValue('Следующий заряд',timer(nextAt)):''}
    ${v.shop.freeSpins.length?keyValue('Гарантированные крутки',v.shop.freeSpins.length):''}
    ${note(`Сначала расходуются гарантированные крутки, затем энергия, потом по ${price(100)} за ник. Энергия восстанавливается до ${max} зарядов.`)}
    ${v.events.energy>gameNow()?keyValue('Energy Time · заряд за 40 с',timer(v.events.energy)):''}`;
}
const autoSale=()=>toggle('autoSell','Автопродажа','Только повторные выпуски на 6–12 знаков без слов, свойств и особого дизайна, до редкого включительно. Оригиналы и мутации останутся у тебя.');
function rollOptions(v) {
  const {fastUntil,multi,multiUntil}=v.shop;
  const fast=fastUntil>gameNow();
  return `${multi>1?keyValue(`Мультикрутка до ×${multi}`,timer(multiUntil)):''}
    ${fast?toggle('fast','Быстрая крутка',timer(fastUntil),prefs.fast):''}
    ${shop('energy',fast?'Энергия и режимы':'Купить ускорение или мультикрутку')}
    ${toggle('classicRoll','Классическая анимация',reducedMotion()?'Сейчас все ники появляются сразу. Выбранный стиль включится после отключения «Меньше движения».':'Знаки останавливаются по очереди. Выключи для короткой прокрутки на карточках. Эффекты — только у особых находок.')}
    ${autoSale()}${link('auto','auto','Автокрутка',`×${countFor(v)}`)}${link('examples','dice','Посмотреть анимации')}`;
}
function boosts(v) {
  const now=gameNow(),s=v.shop,e=v.events;
  return `${v.wheel.boostUntil>now?keyValue('Колесо · +20 п. п.',timer(v.wheel.boostUntil)):''}
    ${s.luckUntil>now?keyValue(`Усилитель ×${s.luck}`,timer(s.luckUntil)):''}
    ${s.weakUntil>s.luckUntil?keyValue('Затем ×2',countdown(s.weakUntil-s.luckUntil)):''}
    ${e.luck>now?keyValue('Luck Time · лучший из трёх',timer(e.luck)):''}
    ${e.edition>now?keyValue('Шанс дизайна ×3',timer(e.edition)):''}
    ${e.exclusive>now?keyValue('Kintsugi Edition',timer(e.exclusive)):''}
    ${v.imperial?keyValue('Гарантия Imperial Edition',v.imperial):''}`;
}
function commonSale(v) {
  const common=v.owned.filter(ordinary);
  if(!common.length)return '';
  const total=common.reduce((sum,item)=>sum+item.price,0);
  return `<button class="choice" data-action="sell-common">${icon('tag',22)}
    <span>Сдать обычные (${common.length}) · ${coins(total)}<small>6–12 знаков без свойств и дизайна, до редкого включительно. Сначала покажем список и оригиналы.</small></span>${icon('right',16)}</button>`;
}
function orderOffer(v,items) {
  if(!v.orders.ready)return '';
  const best=matchingOrders(v.orders.entries,items).filter(o=>o.matches.length)
    .sort((a,b)=>b.bonus-a.bonus)[0];
  if(!best)return '';
  if(items.length>1)return `<button class="choice order-offer" data-action="orders">${icon('target',22)}
    <span>Есть заказы на эти ники<small>Премия к выкупу за один ник — до ${coins(best.bonus)}.</small></span>${icon('right',16)}</button>`;
  return `<button class="choice order-offer" data-action="order-review" data-id="${esc(best.id)}" ${itemAttrs(items[0])}>${icon('target',22)}
    <span>Заказ «${esc(best.title)}» · ${coins(items[0].price+best.bonus)}<small>Включая премию ${coins(best.bonus)}. Выпуск закроется.</small></span>${icon('right',16)}</button>`;
}
export function sheetContent(key,data,v,filter) {
  const i=data.item;
  const w=v.wheel;
  const now=gameNow();
  if(data.loading && (key==='rankings'||key==='trades')){
    return [key==='rankings'?'Рейтинг':'Мои сделки','<p class="note" role="status">Обновляем данные…</p>'];
  }
  switch(key) {
    case 'owner':return ['Панель владельца',ownerAvailable(v,now)?ownerPanel(data):note('Открой игру заново из Telegram.')];
    case 'profile':case 'detail':case 'lot':case 'profile-preview':case 'titles':return profileSheet(key,v,data);
    case 'feed':case 'contest':case 'weekly':case 'events':case 'contribute':return communitySheet(key,v,data);
    case 'pass':return passSheet(v);
    case 'purchase':return purchaseSheet(v,data.sku);
    case 'sell-grades':return gradeSheet(v,filter);
    case 'furnace':case 'furnace-review':case 'furnace-result':return furnaceSheet(key,v,data,now);
    case 'connection':return ['Связь с сервером',`
      ${note(esc(data.message))}
      ${note('При обрыве связи действие могло завершиться. Сначала обнови профиль, чтобы проверить результат.')}
      ${btn('play-online','Обновить профиль','primary')}${btn('play-offline','Открыть местную игру')}`];
    case 'tree-info':case 'ascend':return treeSheet(key,v);
    case 'rankings':return rankingsSheet(v,data.tab);
    case 'orders':return ordersSheet(v,data);
    case 'journal':return journalSheet(v,data.tab,data.word);
    case 'album-topic':return albumTopic(v,data.category);
    case 'mutations':return mutationSheet(v,data.id);
    case 'news':return newsSheet();
    case 'world':return ['Режим игры',`
      <div class="info-bar">${icon('tree')}Сейчас <strong>${v.online?'Общий мир':memoryOnly()?'До закрытия':'На устройстве'}</strong></div>
      ${note(worldNote(v))}
      ${note('Профиль общего мира привязан к Telegram. Местные коллекции остаются в своём браузере. Баланс и ники между мирами не переносятся.')}
      ${v.online?btn('play-offline','Открыть местную коллекцию','secondary'):
        onlineAvailable()?btn('play-online','Войти в общий мир','primary'):
        serverConfigured()?'<a class="primary wide bot-link" target="_blank" rel="noopener noreferrer" href="https://t.me/UserogramGameBot?startapp">Играть в Telegram</a>':''}
      ${btn('close','Закрыть')}`];
    case 'odds': {
      const daily=bonusOf(Math.floor(now/86400000));
      const factor=v.events.edition>now?3:1;
      // Пример без слов, свойств, издания и символа дня.
      const sample='2805137964p8q'.replaceAll(daily.symbol,'');
      const bonuses=wordBonuses(5);
      const pizza=priceFor('pizza'), premium=wordInfo('pizza').bonus;
      const plain=o=>finishCard({name:sample.slice(0,o.length),traits:[],price:o.price},now).value;
      return ['Шансы выпадения',`
      <div class="info-bar">${art('clover')} Твоя удача <strong>×${luck(v.luck)}</strong></div>
      ${boosts(v)}
      ${note('Удача повышает шанс на короткие ники из 1–5 знаков, английские слова и редкие комбинации.')}
      ${keyValue('Поиск слова · 5–12 знаков',percent(v.wordRate/100))}
      ${keyValue('Поиск узора · 5–12 знаков',percent(v.patternRate/100))}
      ${link('mutations','sparkle','Мутации · '+mutations.length+' видов',percent(mutationChance))}
      ${note('Узор — это зеркало, три одинаковых знака подряд или лесенка вроде abc. При удаче выше ×1 игра специально ищет такие ники. Слова и узоры могут выпасть и при обычном наборе.')}
      <div class="odds-table"><div><small>Длина</small><small>Вероятность</small><small>Выкуп</small></div>
        ${v.odds.map(o=>`<div><span>${lengthText(o.length)}${o.length<=2?`<small>Свободно ${o.free}/${o.length===1?36:1296}</small>`:''}</span><b>${percent(o.probability)}</b>${coins(plain(o))}</div>`).join('')}
      </div>
      ${note('В таблице — шанс длины за одну попытку и выкуп простого ника без надбавок. Во время Luck Time игра делает три попытки и выдаёт самый дорогой ник. Если длина полностью занята, её шанс переходит к самой большой доступной длине.')}
      ${note('У ников из 6–12 знаков без слов выкуп зависит от редкости.')}
      <h3>Словарь · ${v.wordCount.toLocaleString('ru-RU')} слов</h3>
      ${keyValue('@pizza · 5 букв',coins(pizza-premium))}
      ${keyValue('Легендарное слово','+'+coins(premium))}
      ${keyValue('Выкуп до множителей',coins(pizza))}
      ${note('При длине 5–12 знаков игра может выбрать свободное слово из словаря. Если все слова этой длины заняты, выпадет обычная комбинация. За каждое слово получаешь ещё 2 пылинки.')}
      ${['Обычное','Редкое','Легендарное'].map((name,i)=>keyValue(`${name} · 5–12 букв`,'+'+coins(bonuses[i]))).join('')}
      ${note(`У слов из 3–4 букв надбавка выше: у @fox +${price(wordInfo('fox').bonus)}. Такие слова выпадают только при обычном наборе.`)}
      ${btn('open-album',icon('cards',18)+' Проверить слово в альбоме')}
      ${btn('tree-open',icon('tree',18)+' Улучшить поиск слов','secondary','data-id="words"')}
      ${btn('rarities',icon('gem',18)+' Все 10 редкостей')}
      <h3>Бонусы дня</h3>
      ${keyValue(`Символ дня · «${esc(daily.symbol)}»`,'×1,3')}
      ${keyValue(`Свойство дня · ${esc(daily.label)}`,'×'+luck(daily.rate/10))}
      ${note('За символ дня в любой позиции — одна надбавка. Оба множителя действуют вместе. Цена фиксируется при выпуске. Бонусы меняются в 00:00 UTC.')}
      ${btn('daily-bonus','До смены бонусов · '+timer((Math.floor(now/86400000)+1)*86400000))}
      <h3>Особые дизайны</h3>
      ${Object.entries(designRates).map(([name,rate])=>{
        const chance={'Aurora Edition':0.005,'Black Edition':0.015,'Kintsugi Edition':v.events.exclusive>now?0.01:0}[name];
        return keyValue(`${esc(name)} · ×${rate}`,chance==null?'По гарантии':percent(chance*factor));
      }).join('')}
      ${note('Edition Time утраивает шансы особых изданий. Kintsugi доступен только в Exclusive Time. Гарантия Imperial заменяет случайное оформление. В Luck Time из трёх попыток остаётся ник с самым высоким выкупом.')}
      ${btn('events','События')}
      ${btn('rules',icon('medal',18)+' Как работают оригиналы?')}`];
    }
    case 'rules': return ['Что такое оригинал?',`
      <div class="detail-hero" style="--rarity:#ffc65c">${handle({name:'fox'})}${nameBadge({edition:1})}</div>
      <div class="instructions"><p><b>Первое открытие.</b> Когда ник выпадает впервые, его владелец получает выпуск №1 с золотой меткой.</p>
        <p><b>Продажа на рынке.</b> Покупатель получает тот же экземпляр с меткой. В истории навсегда остаётся имя первооткрывателя.</p>
        <p><b>Сдача игре.</b> Ник возвращается в оборот. Следующий выпуск уже без метки, даже если его снова найдёшь ты.</p></div>
        ${note('Игровые ники не регистрируются в Telegram. '+worldNote(v))}`];
    case 'space':{
      const available=Math.max(0,v.capacity-v.owned.length),count=countFor(v);
      const upgrade=v.upgrades.find(u=>u.id==='capacity'&&!u.maxed);
      return ['Места для крутки',`
        <div class="info-bar">${art('case',24)}В коллекции <strong>${v.owned.length} / ${v.capacity}</strong></div>
        ${note(`Свободно мест: ${available}. Для ×${count} нужно ${count} до автопродажи.`)}
        ${available&&count>1?btn('count','Выбрать ×1 · '+costText(spinCost(v,1,now)),'primary','data-count="1"'):''}
        ${v.orders.ready?btn('orders',icon('target',18)+' Заказы с премией · '+v.orders.ready):''}
        ${commonSale(v)}
        ${btn('storage','Выбрать ники вручную')}
        ${upgrade?btn('upgrade',`${esc(upgrade.description)} за ${coins(upgrade.price)}`,'secondary',`data-id="capacity" ${v.coins<upgrade.price?'disabled':''}`):''}
        ${shop('storage','Места в магазине')}
        ${note('Автопродажа сохраняет все оригиналы. При массовой сдаче закреплённые ники, избранные, ники в слотах и на рынке остаются у тебя.')}`];
    }
    case 'balance': {
      const count=countFor(v),single=spinCost(v,1,now);
      return ['Баланс',`<div class="big-balance">${rub(balance(v))}</div>
        ${note('Игровые ₽ нужны для круток, улучшений и рынка. Вывести их нельзя.'+(v.payments?'':' Реальные списания отключены.'))}
        ${keyValue(`Следующая крутка ×${count}`,costText(spinCost(v,count,now)))}
        ${reserves(v)}
        ${single.rescue?btn('free-mode','Выбрать бесплатную ×1','primary'):single.units>v.coins?
          `<div class="info-bar">Бесплатная крутка ×1 ${timer(v.freeAt)}</div>${btn('free-mode','Выбрать бесплатную ×1','primary','hidden')}`:
          count>1?btn('count','Выбрать ×1 · '+costText(single),'primary','data-count="1"'):''}
        ${btn('stars',v.online?`Telegram Stars · ${v.shop.stars} ★`:'Telegram Stars')}
        ${shop('energy','Энергия и режимы')}
        ${btn('quests','Задания','primary')}
        <button class="secondary wide" data-page="wheel">Колесо и награды</button>
        ${btn('journal',v.journal.ready?`Награды за достижения · ${v.journal.ready}`:'Достижения')}
        ${btn('orders',v.orders.ready?`Заказы с премией · ${v.orders.ready}`:'Заказы коллекционеров')}
        ${v.coins<500?commonSale(v):''}${btn('storage','Мои ники')}`];
    }
    case 'imperial':{
      const count=countFor(v),n=Math.min(v.imperial,count);
      return ['Imperial Edition',`
        <div class="ug-gift">${gameArt('imperial',72)}<span>${n>1?`Ников Imperial: ${n}`:'Следующий ник'}<small>Imperial Edition · выкуп ×10</small></span></div>
        ${note('Гарантия даёт нику имперское оформление. Длина и символы выпадают как обычно. Стоимость крутки не меняется.')}
        ${keyValue(`Крутка ×${count}`,costText(spinCost(v,count,now)))}
        ${data.runs?keyValue(`До ${data.runs} запусков`, `до ${price(data.budget)}`):''}
        ${btn('imperial-spin',data.runs?'Начать серию':'Крутить · Imperial Edition','primary')}
        ${btn('close','Отложить крутку')}`];
    }
    case 'mode':return ['Режим крутки',`
      ${note('Выбери количество ников за одно нажатие.')}
      <div class="modes">${[1,2,3,4].map(n=>n>v.shop.multi?
        `<button data-action="shop-section" data-section="energy"><b>×${n}</b>${icon('lock',15)} Купить</button>`:
        `<button data-action="count" data-count="${n}" class="${n===countFor(v)?'active':''}"><b>×${n}</b><small>${costText(spinCost(v,n,now))}</small></button>`).join('')}</div>
      ${v.imperial?keyValue('Гарантия Imperial · выкуп ×10',v.imperial):''}
      ${v.shop.freeSpins.length?keyValue('Ближайшая бесплатная крутка',esc(grades[v.shop.freeSpins[0]].label)+'+'):''}
      ${reserves(v)}${rollOptions(v)}
      ${btn('close','Готово','primary')}`];
    case 'auto': {
      const count=countFor(v),cost=spinCost(v,count,now);
      const full=v.capacity-v.owned.length<count,poor=cost.units>v.coins;
      return ['Автокрутка',`
      ${note(`По ${count} ${count===1?'нику':'ника'} за раз. Стоп на редком нике и выше, при мутации, любом свойстве, особом дизайне или длине до 5 знаков. Серия прервётся при нехватке мест, денег или сворачивании игры.`)}
      ${keyValue('Первый запуск',costText(cost))}
      ${keyValue('Баланс',rub(balance(v)))}
      ${full?btn('storage','Освободить места'):''}${poor?btn('balance','Не хватает игровых ₽'):''}
      ${autoSale()}
      <h3>Лимит запусков</h3>
      ${[3,5,10,20].map(n=>{
        const budget=autoCost(v,count,n,now);
        return `<button class="sheet-link" data-action="start-auto" data-count="${n}" data-width="${count}" data-budget="${budget}" ${full||poor?'disabled':''}>${icon('dice')}<span>${n} ${n===3?'крутки':'круток'}</span><small>до ${price(budget)}</small>${icon('right',18)}</button>`;
      }).join('')}
      ${note('Сумма — предел на всю серию. Списание происходит перед каждой круткой. «Остановить» завершает текущую и отменяет оставшиеся.')}`];
    }
    case 'luck': return ['Удача и улучшения',`
      <div class="info-bar">${art('clover',29)} Удача <strong>×${luck(v.luck)}</strong></div>
      ${note('Чем выше удача, тем чаще выпадают короткие ники, английские слова и редкие комбинации.')}
      ${keyValue('Ник из 1–5 знаков',percent(v.odds.slice(0,5).reduce((sum,o)=>sum+o.probability,0)))}
      ${keyValue('Поиск слова · 5–12 знаков',percent(v.wordRate/100))}
      ${keyValue('Поиск узора · 5–12 знаков',percent(v.patternRate/100))}
      ${boosts(v)}${shop('luck','Усилители удачи')}${btn('odds','Шансы и надбавки')}
      <h3>Активные слоты · ${v.owned.filter(a=>a.equipped).length}/${v.slots}</h3>
      <div class="equip-list">${v.owned.filter(a=>a.equipped).map(a=>`<button data-action="detail" ${itemAttrs(a)}>${handle(a)}<span>+${luck(a.luck)}</span></button>`).join('') || '<span>Установи ник в слот, чтобы повысить удачу.</span>'}</div>
      ${btn('best',icon('sparkle',18)+' Поставить лучшие','secondary',v.owned.some(a=>!a.listed)?'':'disabled')}
      ${btn('tree-open',icon('tree',19)+` Дерево улучшений · Этап ${v.tree.stage}`)}
      <h3>Постоянные улучшения</h3>
      ${v.upgrades.map(u=>`<button class="upgrade" data-action="upgrade" data-id="${esc(u.id)}" ${u.maxed?'disabled':''}><span>${esc(u.title)}<small>${esc(u.description)}</small></span><b>${u.maxed?'Макс.':coins(u.price)}</b></button>`).join('')}
      ${note(`Предел до усилителя ×${luck((150+v.tree.bonuses.cap)/100)}. Множитель магазина применяется после ограничения.`)}`];
    case 'upgrade':return ['Купить улучшение?',`
      <h2>${esc(data.upgrade.title)}</h2>${note(esc(data.upgrade.description))}
      ${keyValue('Баланс',rub(balance(v)))}${keyValue('Стоимость',coins(data.upgrade.price))}
      ${actionPair('Купить','confirm-upgrade')}`];
    case 'sell':
      if(!bulkEligible(i))return ['Ник защищён',`${focus(i)}
        ${note('Чтобы продать ник, сначала сними защиту. После этого сможешь выбрать способ продажи.')}
        ${i.pinned?btn('pin','Открепить от профиля','secondary',itemAttrs(i)):''}
        ${i.equipped?btn('equip','Снять со слота удачи','secondary',itemAttrs(i)):''}
        ${i.favorite?btn('favorite','Убрать из избранного','secondary',itemAttrs(i)):''}
        ${btn('close','Оставить в коллекции','primary')}`];
      return ['Как продать?',`${focus(i)}
      ${mutationOf(i)?note(`Мутация «${mutationOf(i).label}» передаётся вместе с ником. При сдаче игре она останется только в истории этого выпуска.`):''}
      ${beforeSale(v,[i])}
      ${orderOffer(v,[i])}
      ${v.online?`<button class="choice" data-action="sell-form">${icon('market',23)}<span>На рынок<small>Установи цену. Выпуск и метка сохранятся.</small></span>${icon('right',18)}</button>`:''}
      <button class="choice" data-action="cashout">${icon('tag',23)}<span>Сдать игре · ${coins(i.price)}<small>Ник вернётся в генератор. ${i.edition===1?'Оригинал исчезнет.':'Выпуск закроется.'}</small></span>${icon('right',18)}</button>
      ${btn('close','Оставить')}`];
    case 'cashout': {
      const items=data.items;
      const locked=items.find(a=>!bulkEligible(a));
      if(locked)return sheetContent('sell',{item:locked},v,filter);
      if(!items.length)return ['Сдать игре?',note('Нет доступных ников.')+btn('close','Закрыть')];
      const originals=items.filter(a=>a.edition===1).length;
      const risky=items.filter(valuable);
      const confirmRisk=(data.bulk||items.length>1)&&risky.length>0;
      const total=items.reduce((sum,a)=>sum+a.price,0);
      return ['Сдать игре?',`
        <div class="cash-summary">Ников: ${items.length}${coins(total)}</div>
        ${beforeSale(v,items)}
        ${data.bulk?orderOffer(v,items):''}
        ${data.skipped?note(`Останутся в коллекции: ${data.skipped}. Закреплённые ники, избранные, ники в слотах и на рынке защищены.`):''}
        <div class="sell-list">${[...items].sort((a,b)=>b.price-a.price).map(a=>`<div class="${valuable(a)?'costly':''}"><span>${handle(a)}${valuable(a)?`<small>${esc(a.design||grades[gradeOf(a)].label)}${mutationOf(a)?' · '+mutationOf(a).label:''}</small>`:''}</span>${a.edition===1?icon('medal',17):''}${coins(a.price)}</div>`).join('')}</div>
        ${originals?`<div class="warning">${icon('shield',22)}<p>${originals===1?'Оригинал исчезнет навсегда.':`Будут утрачены оригиналы: ${originals}.`} Первое открытие останется в истории.</p></div>`:note('Ники вернутся в генератор. Отменить сдачу нельзя.')}
        ${risky.length?`<p class="risk">Ценные ники: ${risky.length}. Это слова, ники до 5 знаков, мутации, особые издания и ники от легендарной редкости. При сдаче выпуск закроется навсегда.</p>`:''}
        ${confirmRisk?`<label class="checkbox risk"><input type="checkbox" id="sell-valuable" ${data.confirmValuable?'checked':''}>Подтверждаю сдачу ценных ников (${risky.length})</label>`:''}
        ${data.bulk&&data.common>0&&data.common<items.length?btn('cashout-common',`Оставить только обычные для сдачи (${data.common})`):''}
        ${btn('close','Оставить в коллекции','primary')}${btn('confirm-sale',`Сдать за ${coins(total)}`,'danger',confirmRisk&&!data.confirmValuable?'disabled':'')}`];
    }
    case 'sell-form':{
      if(!v.online || !bulkEligible(i))return sheetContent('sell',{item:i},v,filter);
      const ask=Math.min(1_000_000_000,Math.max(1,Math.ceil(i.price*110/100)));
      return ['Выставить на рынок',`${focus(i)}
      <label class="price-label">Цена в игровых ₽${priceField('price',ask)}</label>
      ${priceHint()}
      <p class="proceeds">${proceeds(ask,i.price)}</p>
      ${note('Лот виден всем игрокам. До покупки или снятия с рынка ник заблокирован.')}
      ${btn('post-lot','Разместить лот','primary')}`];
    }
    case 'trades':return ['Мои сделки',`
      ${v.trades.length?`${note('Здесь сохраняются последние 50 покупок и продаж на рынке. Доход указан после комиссии.')}
        ${v.trades.map(tradeCard).join('')}`:note('Сделок пока нет. После покупки или продажи на рынке здесь появятся ник, цена и сумма, которая прошла по балансу.')}
      ${btn('close','Закрыть')}`];
    case 'buy':return ['Купить ник?',`${focus(i)}${keyValue('Продавец',esc(i.owner))}${keyValue('Твой баланс',rub(balance(v)))}${keyValue('Цена',coins(i.ask))}
      ${note('После покупки в коллекции появится именно этот выпуск. Первооткрыватель останется прежним.')}
      ${actionPair('Купить','confirm-buy')}`];
    case 'market-help':return [v.online?'Общий рынок':'Рынок игроков',`${note(worldNote(v))}
      ${v.online?priceHint()+note('Покупатель получает тот же выпуск. Продавец получает игровые ₽ за вычетом комиссии 5%. Комиссия округляется вниз до кратного 230 ₽.'):
        note('Торговля с игроками доступна в общем мире Telegram. Старые лоты можно снять с рынка и вернуть в коллекцию.')}
      ${btn('orders','Заказы коллекционеров','primary')}${btn('world','Режим игры')}`];
    case 'filters': {
      const traits=allTraits;
      const options=(pairs,key)=>pairs.map(([value,t])=>`<option value="${esc(value)}" ${String(filter[key])===String(value)?'selected':''}>${esc(t)}</option>`).join('');
      return ['Фильтры',`
        <label>Длина<select id="f-length">${options([[0,'Любая'],...v.odds.map(a=>[a.length,lengthText(a.length)])],'length')}</select></label>
        <label>Порядок<select id="f-sort">${options([['new','Сначала новые'],['short','Сначала короткие'],['high','Сначала дорогие'],['low','Сначала дешёвые'],['luck','По удаче']],'sort')}</select></label>
        <label>Свойство<select id="f-trait">${options([['','Все свойства'],...traits.map(a=>[a,a])],'trait')}</select></label>
        <label>Мутация<select id="f-mutation">${options([['','Все ники'],['any','С любой мутацией'],...mutations.map(m=>[m.id,m.label])],'mutation')}</select></label>
        ${data.market?`<div class="pair range"><label>Цена от, ₽${priceField('f-min',filter.minimum)}</label>
        <label>Цена до, ₽${priceField('f-max',filter.maximum,'Любая')}</label></div>${priceHint()}`:''}
        <label class="checkbox"><input type="checkbox" id="f-original" ${filter.original?'checked':''}>Только оригиналы</label>
        ${btn('apply-filters','Применить','primary')}${btn('clear-filters','Сбросить')}`];
    }
    case 'wheel-info':return ['Призы колеса',`
      ${note('Одна бесплатная попытка в день. Обновление в 00:00 UTC. Каждая седьмая крутка колеса даёт билет на оформление. Пропущенные дни не сбрасывают счётчик.')}
      ${wheelPrizes(v).map(p=>keyValue(esc(p.label),percent(1/PRIZES.length))).join('')}
      ${note('Вероятности указаны для обычного дня. Призы колеса не продаются за Stars.')}`];
    case 'prize': {
      const p=PRIZES[data.index];
      return ['Награда',`<div class="prize">${art(p.type==='coins'?'coin':p.type==='boost'?'clover':'gift',94)}
        <h2>${p.type==='coins'?money(data.amount??p.value):esc(p.label)}</h2><p>${p.type==='coins'?'Выигрыш уже на балансе.':p.type==='boost'?'Бонус учтён в твоей удаче.':'Теперь можно выбрать особую тему в профиле.'}</p></div>
        ${btn('close','Отлично','primary')}`];
    }
    case 'themes':return ['Оформление',`
      <div class="look-preview">
        <div class="sample-sign">${handle({name:'orbit01'})}${Array.from({length:12},(_,i)=>`<i style="--spin:${30*i}deg;--time:-${(i%4)*.36}s"></i>`).join('')}</div>
        <i class="sample-dial">${icon('star',17)}</i>
      </div>
      <h3>Тема</h3>
      <div class="theme-grid">${themes.map(t=>`<button class="choice" data-action="theme" data-theme="${t.id}" aria-pressed="${prefs.theme===t.id}" ${t.special&&!w.tickets?'disabled':''}><i class="swatch" style="background:${t.color}"></i><span>${t.label}${t.special?'<small>Билет с колеса</small>':''}</span>${prefs.theme===t.id?icon('check',16):t.special&&!w.tickets?icon('lock',16):''}</button>`).join('')}</div>
      <h3>Шрифт ников</h3>
      ${styleOptions('typeface',[['jet','JetBrains Mono'],['space','Space Mono']])}
      <h3>Частицы</h3>
      ${styleOptions('trail',[['classic','Искры'],['comet','Кометы'],['prism','Призмы']])}
      <h3>Цвета колеса</h3>
      ${styleOptions('dial',[['rainbow','Радуга'],['tide','Прилив'],['neon','Неон']])}
      ${note('Выбор сохраняется сразу. Оформление не меняет шансы.'+(v.payments?'':' Реальные списания отключены.'))}
      ${btn('close','Готово','primary')}`];
    case 'settings':return ['Настройки',`
      ${toggle('sound','Звук')}${toggle('haptic','Вибрация')}
      ${systemMotion.matches?'<button role="switch" aria-checked="true" class="toggle" data-key="reduced" disabled><span>Меньше движения<small>Включено в настройках устройства</small></span><i></i></button>':toggle('reduced','Меньше движения','Показывать ники сразу, без прокрутки и вспышек')}
      ${link('mode','dice','Режим крутки',`×${countFor(v)} · ${costText(spinCost(v,countFor(v),now))}`)}
      ${rollOptions(v)}
      ${toggle('hints','Подсказки')}${toggle('privacy','Скрыть имя','Скрывает имя из Telegram в рейтинге, ленте, истории и на рынке',v.hidden)}
      ${canExpand()?link('fullscreen','expand','Полноэкранный режим'):''}
      ${btn('close','Готово','primary')}`];
    case 'examples':return ['Анимации круток',`${note('Энергия и игровые ₽ не тратятся. Примеры не попадают в коллекцию. Шансы в примерах условные.')}
      ${reducedMotion()?note('Сейчас включено «Меньше движения». Примеры откроются без прокрутки.'):''}
      ${gallery('Семь мутаций',[13,14,15,16,17,18,19])}
      ${gallery('Особые издания',[20,21,22,23])}
      ${gallery('Издание со словом и мутацией',[24])}
      ${gallery('Слова и редкие сочетания',[6,7,8,9,10,11,12,25])}
      ${gallery('Обычная прокрутка',[0,1,2,3,4,5])}`];
    default:return extraSheet(key,v,data);
  }
}
