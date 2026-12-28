import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown, date } from './icons.js';
import { currentPlayer, prefs, memoryOnly, storageWarning, gameNow, onlineAvailable, serverConfigured, newsUnread } from './local.js';
import { releases } from './releases.js';
import { newsSheet } from './news-ui.js';
import { PRIZES } from './engine.js';
import { canExpand } from './telegram.js';
import { handle, nameBadge, itemAttrs, luckAfter } from './pages.js';
import { baseRarity, rarity } from './motion.js';
import { treeSheet } from './tree-ui.js';
import { rankingsSheet } from './rankings-ui.js';
import { albumTopic, beforeSale, journalSheet } from './journal-ui.js';
import { matchingOrders, ordersSheet } from './orders-ui.js';
import { traits as allTraits } from './catalog.js';
import { wordInfo } from './words.js';
import { ordinary } from './inventory.js';

export const examples = [
  {name:'4bc6wj4g', traits:[], probability:1/3},
  {name:'ejbdllrd', traits:['Повтор ll'], probability:1/15},
  {name:'xd3cuvwp', traits:['Последовательность uvw'], probability:1/39},
  {name:'3smsp834', traits:[], probability:1/3},
  {name:'hrfp4', traits:[], probability:1/7},
  {name:'5oc5wbvs', traits:[], probability:1/3},
  {name:'7', traits:[], probability:1e-6},
  {name:'xo', traits:[], probability:2e-5},
  ...['noon','pixel','crypto'].map(name=>({name,traits:['Слово'],word:wordInfo(name),probability:0}))
];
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
  const warning=amount-fee<buyback?`<br><span class="risk">Игра выкупит дороже: ${coins(buyback,15)}</span>`:'';
  return `Комиссия 5%: ${coins(fee,15)}<br>Ты получишь ${coins(amount-fee,16)}${warning}`;
}
function tradeCard(t) {
  const sold=t.delta>0;
  const time=new Date(t.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  return `<article class="trade-card ${sold?'sale':''}">
    <div>${handle(t)}<strong>${sold?'+':'−'}${coins(Math.abs(t.delta),16)}</strong></div>
    <small>${sold?'Продажа':'Покупка'} · ${esc(t.partner)} · ${date(t.at)}, ${time}</small>
    <small>${t.edition===1?'Оригинал':`Выпуск №${t.edition}`}${sold?` · Цена ${money(t.ask)} · Комиссия ${money(t.fee)}`:''}</small>
  </article>`;
}
export function wheelPrizes(v) {
  const extra=v.tree.bonuses.wheel;
  return extra?PRIZES.map(p=>{
    if(p.type!=='coins')return p;
    const n=money(Number(p.short)*(100+extra));
    return {...p,label:`${n} мон.`,short:'+'+n};
  }):PRIZES;
}
const worldNote = v=>v.online?'Один ник может принадлежать только одному игроку в общем мире Telegram.':'Сохранение на устройстве. Имена и лоты общие для двух местных профилей.';
const rewardCount = n => n ? `Забрать · ${n}` : '';
function commonSale(v) {
  const common=v.owned.filter(ordinary);
  if(!common.length)return '';
  const total=common.reduce((sum,item)=>sum+item.price,0);
  return `<button class="choice" data-action="sell-common">${icon('tag',22)}
    <span>Сдать обычные (${common.length}) · ${coins(total,16)}<small>6–8 знаков без свойств. Сначала покажем список и оригиналы.</small></span>${icon('right',16)}</button>`;
}
function orderOffer(v,items) {
  if(!v.orders.ready)return '';
  const best=matchingOrders(v.orders.entries,items).filter(o=>o.matches.length)
    .sort((a,b)=>b.bonus-a.bonus)[0];
  if(!best)return '';
  if(items.length>1)return `<button class="choice order-offer" data-action="orders">${icon('target',22)}
    <span>Есть заказы на эти ники<small>Премия к выкупу за один ник — до ${coins(best.bonus,15)}.</small></span>${icon('right',16)}</button>`;
  return `<button class="choice order-offer" data-action="order-review" data-id="${esc(best.id)}" ${itemAttrs(items[0])}>${icon('target',22)}
    <span>Заказ «${esc(best.title)}» · ${coins(items[0].price+best.bonus,17)}<small>Включая премию ${coins(best.bonus,15)}. Выпуск закроется.</small></span>${icon('right',16)}</button>`;
}
export function sheetContent(key,data,v,filter) {
  const i=data.item;
  const w=v.wheel;
  if(data.loading && (key==='rankings'||key==='trades')){
    return [key==='rankings'?'Рейтинг':'Мои сделки','<p class="note" role="status">Обновляем данные…</p>'];
  }
  switch(key) {
    case 'connection':return ['Связь с сервером',`
      ${note(esc(data.message))}
      ${note('При обрыве связи действие могло завершиться. Сначала обнови профиль, чтобы проверить результат.')}
      ${btn('play-online','Обновить профиль','primary')}${btn('play-offline','Открыть местную игру')}`];
    case 'tree-info':case 'ascend':return treeSheet(key,v);
    case 'rankings':return rankingsSheet(v,data.tab);
    case 'orders':return ordersSheet(v,data);
    case 'journal':return journalSheet(v,data.tab,data.word);
    case 'album-topic':return albumTopic(v,data.category);
    case 'news':return newsSheet();
    case 'world':return ['Режим игры',`
      <div class="info-bar">${icon('tree')}Сейчас <strong>${v.online?'Общий мир':'На устройстве'}</strong></div>
      ${note(worldNote(v))}
      ${note('Профиль общего мира привязан к Telegram. Местные коллекции остаются в своём браузере. Баланс и ники между мирами не переносятся.')}
      ${v.online?btn('play-offline','Открыть местную коллекцию','secondary'):
        onlineAvailable()?btn('play-online','Войти в общий мир','primary'):
        serverConfigured()?'<a class="primary wide bot-link" target="_blank" rel="noopener noreferrer" href="https://t.me/UserogramGameBot?startapp">Играть в Telegram</a>':''}
      ${btn('close','Закрыть')}`];
    case 'odds': return ['Шансы выпадения',`
      <div class="info-bar">${art('clover')} Твоя удача <strong>×${luck(v.luck)}</strong></div>
      <div class="odds-table"><div><small>Длина</small><small>Вероятность</small><small>Выкуп</small></div>
        ${v.odds.map(o=>`<div><span>${lengthText(o.length)}${o.length<=2?`<small>Свободно ${o.free}/${o.length===1?36:1296}</small>`:''}</span><b>${percent(o.probability)}</b>${coins(o.price,16)}</div>`).join('')}
      </div>
      ${note('В таблице — шанс длины и базовая цена. Удача повышает вероятность 3–5 символов. Регистр не учитывается.')}
      <h3>Словарь · ${v.wordCount.toLocaleString('ru-RU')} слов</h3>
      ${note(`После выбора длины 5–8 игра с вероятностью ${v.wordRate}% ищет свободное английское слово. Слова также встречаются при обычном наборе. За слово ты получаешь ещё 2 пылинки и надбавку к выкупу.`)}
      ${keyValue('Обычное · 5–8 букв','+'+coins(200))}${keyValue('Редкое · 5–8 букв','+'+coins(800))}${keyValue('Легендарное · 5–8 букв','+'+coins(3000))}
      ${note('За слова из 3–4 букв надбавка выше: например, @fox стоит 110 монет. Если слов нужной длины нет, выпадет обычная комбинация.')}
      ${btn('open-album',icon('cards',18)+' Проверить слово в альбоме')}
      ${btn('tree-open',icon('tree',18)+' Улучшить поиск слов','secondary','data-id="words"')}
      ${btn('rules',icon('medal',18)+' Как работают оригиналы?')}`];
    case 'rules': return ['Что такое оригинал?',`
      <div class="detail-hero" style="--rarity:#ffc65c">${handle({name:'fox'})}${nameBadge({edition:1})}</div>
      <div class="instructions"><p><b>Первое открытие.</b> Когда ник выпадает впервые, его владелец получает выпуск №1 с золотой меткой.</p>
        <p><b>Продажа на рынке.</b> Покупатель получает тот же экземпляр с меткой. В истории навсегда остаётся имя первооткрывателя.</p>
        <p><b>Сдача игре.</b> Ник возвращается в оборот. Следующий выпуск уже без метки, даже если его снова найдёшь ты.</p></div>
        ${note('Игровые ники не регистрируются в Telegram. '+worldNote(v))}`];
    case 'space':{
      const available=v.capacity-v.owned.length;
      const upgrade=v.upgrades.find(u=>u.id==='capacity'&&!u.maxed);
      return ['Места для крутки',`
        <div class="info-bar">${art('case',24)}В коллекции <strong>${v.owned.length} / ${v.capacity}</strong></div>
        ${note(available?`Свободно мест: ${available}. Для серии ×${prefs.count} нужно ${prefs.count}.`:'Коллекция заполнена. Освободи место, чтобы сохранить следующую находку.')}
        ${available?btn('count','Выбрать ×1','primary','data-count="1"'):''}
        ${v.orders.ready?btn('orders',icon('target',18)+' Заказы с премией · '+v.orders.ready):''}
        ${commonSale(v)}
        ${btn('storage','Выбрать ники вручную')}
        ${upgrade?btn('upgrade',`Ещё 20 мест за ${coins(upgrade.price)}`,'secondary',`data-id="capacity" ${v.coins<upgrade.price?'disabled':''}`):''}
        ${note('Автопродажа сохраняет все оригиналы. При массовой сдаче ники в слотах, избранном и на рынке остаются у тебя.')}`];
    }
    case 'balance':return ['Баланс',`<div class="big-balance">${coins(v.coins,44)}</div>
        ${note('Игровые монеты нужны для круток, улучшений и покупок на рынке. Получай их за задания и продажу ненужных ников.')}
        ${v.coins>=100 && v.coins<prefs.count*100?btn('count','Выбрать ×1 за '+coins(100),'primary','data-count="1"'):''}
        ${v.coins<100?`<div class="info-bar">Бесплатная крутка ×1 <b data-until="${v.freeAt}">${v.freeAt<=gameNow()?'Доступно':countdown(v.freeAt-gameNow())}</b></div>
          ${btn('free-mode','Выбрать бесплатную ×1','primary',v.freeAt<=gameNow()?'':'hidden')}`:''}
        ${btn('quests','Задания и колесо',v.coins<prefs.count*100&&(v.coins>=100||v.freeAt<=gameNow())?'secondary':'primary')}
        ${btn('journal',v.journal.ready?`Награды за достижения · ${v.journal.ready}`:'Достижения')}
        ${btn('orders',v.orders.ready?`Заказы с премией · ${v.orders.ready}`:'Заказы коллекционеров')}
        ${v.coins<500?commonSale(v):''}${btn('storage','Мои ники')}`];
    case 'mode':return ['Режим крутки',`
      ${note('Выбери количество ников за одно нажатие.')}
      <div class="modes">${[1,2,3,4].map(n=>`<button data-action="count" data-count="${n}" class="${n===prefs.count?'active':''}"><b>×${n}</b>${coins(100*n,15)}</button>`).join('')}</div>
      ${toggle('fast','Быстрая крутка','Ускоренное раскрытие всех символов')}
      ${toggle('autoSell','Автопродажа','Только простые повторные выпуски. Оригиналы защищены.')}
      ${btn('close','Готово','primary')}`];
    case 'auto': return ['Автокрутка',`
      ${note(`По ${prefs.count} ${prefs.count===1?'нику':'ника'} за раз. Серия остановится на редкой находке, при нехватке мест, баланса или сворачивании игры.`)}
      <div class="info-bar">${icon('auto')} За один запуск ${coins(prefs.count*100)}</div>
      <h3>Лимит запусков</h3>
      ${[3,5,10,20].map(n=>`<button class="sheet-link" data-action="start-auto" data-count="${n}" ${v.capacity-v.owned.length<prefs.count||v.coins<prefs.count*100?'disabled':''}>${icon('dice')}<span>${n} ${n===3?'крутки':'круток'}</span><small>до ${coins(n*prefs.count*100,16)}</small>${icon('right',18)}</button>`).join('')}
      ${note('Списание происходит перед каждой круткой. «Стоп» завершает текущую и отменяет оставшиеся.')}`];
    case 'luck': return ['Удача и улучшения',`
      <div class="info-bar">${art('clover',29)} Удача <strong>×${luck(v.luck)}</strong></div>
      ${w.boostUntil>gameNow()?`<p class="boost">Усиление ещё <time data-until="${w.boostUntil}">${countdown(w.boostUntil-gameNow())}</time></p>`:''}
      <h3>Активные слоты · ${v.owned.filter(a=>a.equipped).length}/${v.slots}</h3>
      <div class="equip-list">${v.owned.filter(a=>a.equipped).map(a=>`<button data-action="detail" ${itemAttrs(a)}>${handle(a)}<span>+${luck(a.luck)}</span></button>`).join('') || '<span>Установи ник в слот, чтобы повысить удачу.</span>'}</div>
      ${btn('best',icon('sparkle',18)+' Поставить лучшие','secondary',v.owned.some(a=>!a.listed)?'':'disabled')}
      ${btn('tree-open',icon('tree',19)+` Дерево улучшений · Этап ${v.tree.stage}`)}
      <h3>Постоянные улучшения</h3>
      ${v.upgrades.map(u=>`<button class="upgrade" data-action="upgrade" data-id="${esc(u.id)}" ${u.maxed?'disabled':''}><span>${esc(u.title)}<small>${esc(u.description)}</small></span><b>${u.maxed?'Макс.':coins(u.price)}</b></button>`).join('')}
      ${note(`Предел удачи ×${luck((150+v.tree.bonuses.cap)/100)}. Удача влияет на шанс получить ник длиной 3–5 символов.`)}`];
    case 'upgrade':return ['Купить улучшение?',`
      <h2>${esc(data.upgrade.title)}</h2>${note(esc(data.upgrade.description))}
      ${keyValue('Баланс',coins(v.coins))}${keyValue('Стоимость',coins(data.upgrade.price))}
      ${actionPair('Купить','confirm-upgrade')}`];
    case 'detail': case 'lot': {
      const mine=i.mine, onMarket=i.listed;
      const next=luckAfter(v,i);
      const label=`${i.equipped?'Снять':'В слот'} · ×${luck(v.luck)} → ×${luck(next)}`;
      const price=onMarket?`${keyValue('На рынке',coins(i.ask))}`:'';
      return ['Игровой ник',`
        <div class="detail-head">${focus(i)}${mine&&!onMarket?`<button data-action="favorite" ${itemAttrs(i)} aria-pressed="${i.favorite}" class="fav" aria-label="Избранное">${icon('star',23)}</button>`:''}</div>
        ${i.word?`<div class="word-card" style="--rarity:${rarity(i).color}">
          <strong>${icon('sparkle',19)}${esc(i.word.label)} слово · ${esc(i.word.category)}</strong>
          <small>Английское слово. Надбавка к базовой цене: +${coins(i.word.bonus,15)}</small>
        </div>`:''}
        ${i.traits.length?`<div class="traits">${i.traits.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}
        ${keyValue('Редкость ника',`${esc(baseRarity(i).label)} · ${lengthText(i.name.length)}`)}
        ${keyValue('Шанс длины',percent(i.probability))}
        ${keyValue('Удача','+'+luck(i.luck))}
        ${keyValue('Выпуск','№'+i.edition+' · '+date(i.issuedAt))}
        ${keyValue('Первооткрыватель',`${esc(i.finder)} · ${date(i.foundAt)}`)}
        ${keyValue('Владелец',i.closed?'Выпуск закрыт':esc(i.owner))}
        ${i.closed&&!i.paidToMe?'':keyValue(i.closed?'Получено при сдаче':'Выкуп игрой',coins(i.price))}${price}
        ${mine&&onMarket ?btn('cancel-lot','Снять с рынка'):mine?`${btn('equip',art('clover',18)+label,'primary',itemAttrs(i))}${btn('sell',icon('tag',17)+'Продать…','secondary',itemAttrs(i))}`:
          onMarket?btn('buy',`Купить за ${coins(i.ask)}`,'primary'):note(i.closed?'Этот выпуск сдали игре. Следующие выпуски идут без метки «Оригинал».':'Этот экземпляр больше не в твоей коллекции.')}
        ${i.word?btn('open-album',icon('cards',18)+' Открыть в альбоме слов','secondary',`data-name="${esc(i.name)}"`):''}
        `];
    }
    case 'sell':
      if(i.equipped||i.favorite)return ['Ник защищён',`${focus(i)}
        ${note('Чтобы продать ник, сначала сними защиту. После этого сможешь выбрать способ продажи.')}
        ${i.equipped?btn('equip','Снять со слота удачи','secondary',itemAttrs(i)):''}
        ${i.favorite?btn('favorite','Убрать из избранного','secondary',itemAttrs(i)):''}
        ${btn('close','Оставить в коллекции','primary')}`];
      return ['Как продать?',`${focus(i)}
      ${beforeSale(v,[i])}
      ${orderOffer(v,[i])}
      <button class="choice" data-action="sell-form">${icon('market',23)}<span>На рынок<small>Установи цену. Выпуск и метка сохранятся.</small></span>${icon('right',18)}</button>
      <button class="choice" data-action="cashout">${icon('tag',23)}<span>Сдать игре · ${coins(i.price,17)}<small>Ник вернётся в генератор. ${i.edition===1?'Оригинал исчезнет.':'Выпуск закроется.'}</small></span>${icon('right',18)}</button>
      ${btn('close','Оставить')}`];
    case 'cashout': {
      const items=data.items;
      const originals=items.filter(a=>a.edition===1).length;
      const valuable=items.filter(a=>a.word||a.name.length<=5);
      const confirmRisk=data.bulk&&valuable.length>0;
      const total=items.reduce((sum,a)=>sum+a.price,0);
      return ['Сдать игре?',`
        <div class="cash-summary">Ников: ${items.length}${coins(total,21)}</div>
        ${beforeSale(v,items)}
        ${data.bulk?orderOffer(v,items):''}
        ${data.skipped?note(`Останутся в коллекции: ${data.skipped}. Ники в слотах, избранном и на рынке защищены.`):''}
        <div class="sell-list">${[...items].sort((a,b)=>b.price-a.price).map(a=>`<div class="${a.word||a.name.length<=5?'costly':''}">${handle(a)}${a.edition===1?icon('medal',17):''}${coins(a.price,16)}</div>`).join('')}</div>
        ${originals?`<div class="warning">${icon('shield',22)}<p>${originals===1?'Оригинал исчезнет навсегда.':`Будут утрачены оригиналы: ${originals}.`} Первое открытие останется в истории.</p></div>`:note('Ники вернутся в генератор. Отменить сдачу нельзя.')}
        ${confirmRisk?`<label class="checkbox risk"><input type="checkbox" id="sell-valuable" ${data.confirmValuable?'checked':''}>Включить ценные ники (${valuable.length}): короткие и английские слова</label>`:''}
        ${data.bulk&&data.common>0&&data.common<items.length?btn('cashout-common',`Оставить только обычные для сдачи (${data.common})`):''}
        ${btn('close','Оставить в коллекции','primary')}${btn('confirm-sale',`Сдать за ${coins(total)}`,'danger',confirmRisk&&!data.confirmValuable?'disabled':'')}`];
    }
    case 'sell-form':{
      const ask=Math.ceil(i.price*110/100);
      return ['Выставить на рынок',`${focus(i)}
      <label class="price-label">Цена в монетах<input id="price" inputmode="decimal" type="text" maxlength="11" value="${(ask/100).toFixed(2).replace('.',',')}"></label>
      <p class="proceeds">${proceeds(ask,i.price)}</p>
      ${note(v.online?'Лот виден всем игрокам. До покупки или снятия с рынка ник заблокирован.':'На время продажи ник блокируется. Купить его можно из второго профиля на этом устройстве.')}
      ${btn('post-lot','Разместить лот','primary')}`];
    }
    case 'trades':return ['Мои сделки',`
      ${v.trades.length?`${note('Здесь сохраняются последние 50 покупок и продаж на рынке. Доход указан после комиссии.')}
        ${v.trades.map(tradeCard).join('')}`:note('Сделок пока нет. После покупки или продажи на рынке здесь появятся ник, цена и сумма, которая прошла по балансу.')}
      ${btn('close','Закрыть')}`];
    case 'buy':return ['Купить ник?',`${focus(i)}${keyValue('Продавец',esc(i.owner))}${keyValue('Твой баланс',coins(v.coins))}${keyValue('Цена',coins(i.ask))}
      ${note('После покупки в коллекции появится именно этот выпуск. Первооткрыватель останется прежним.')}
      ${actionPair('Купить','confirm-buy')}`];
    case 'market-help':return [v.online?'Общий рынок':'Местный рынок',`${note(worldNote(v))}
      ${note(v.online?'Выставляй ники за игровые монеты. Покупатель получает тот же выпуск. Продавец получает сумму за вычетом 5% комиссии.':'Стартовые лоты созданы для тестирования. Выстави свой ник, открой второй профиль и купи лот. Затем проверь баланс в первом профиле.')}
      ${btn('orders','Заказы коллекционеров','primary')}${btn('world','Режим игры')}`];
    case 'filters': {
      const traits=v.online?allTraits:Array.from(new Set(data.items.flatMap(a=>a.traits)));
      const options=(pairs,key)=>pairs.map(([value,t])=>`<option value="${esc(value)}" ${String(filter[key])===String(value)?'selected':''}>${esc(t)}</option>`).join('');
      return ['Фильтры',`
        <label>Длина<select id="f-length">${options([[0,'Любая'],...v.odds.map(a=>[a.length,lengthText(a.length)])],'length')}</select></label>
        <label>Порядок<select id="f-sort">${options([['new','Сначала новые'],['short','Сначала короткие'],['high','Сначала дорогие'],['low','Сначала дешёвые'],['luck','По удаче']],'sort')}</select></label>
        <label>Свойство<select id="f-trait">${options([['','Все свойства'],...traits.map(a=>[a,a])],'trait')}</select></label>
        ${data.market?`<div class="pair range"><label>Цена от<input id="f-min" type="text" inputmode="decimal" maxlength="11" placeholder="0,01" value="${filter.minimum?filter.minimum/100:''}"></label>
        <label>Цена до<input id="f-max" type="text" inputmode="decimal" maxlength="11" placeholder="Любая" value="${filter.maximum?filter.maximum/100:''}"></label></div>`:''}
        <label class="checkbox"><input type="checkbox" id="f-original" ${filter.original?'checked':''}>Только оригиналы</label>
        ${btn('apply-filters','Применить','primary')}${btn('clear-filters','Сбросить')}`];
    }
    case 'wheel-info':return ['Призы колеса',`
      ${note('Одна бесплатная попытка каждый день. Новый день начинается в 00:00 UTC. На седьмой день гарантирован билет на оформление.')}
      ${wheelPrizes(v).map(p=>keyValue(esc(p.label),percent(1/PRIZES.length))).join('')}
      ${note('Вероятности указаны для обычного дня. Призы колеса не продаются за Stars.')}`];
    case 'prize': {
      const p=PRIZES[data.index];
      return ['Награда',`<div class="prize">${art(p.type==='coins'?'coin':p.type==='boost'?'clover':'gift',94)}
        <h2>${data.amount?money(data.amount)+' мон.':esc(p.label)}</h2><p>${p.type==='coins'?'Монеты уже на балансе.':p.type==='boost'?'Бонус учтён в твоей удаче.':'Теперь можно выбрать особую тему в профиле.'}</p></div>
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
      ${note('Выбор сохраняется сразу. Оформление не меняет шансы. Покупки за Telegram Stars отключены.')}
      ${btn('close','Готово','primary')}`];
    case 'profile':return ['Профиль',`
      <div class="user-card">${art('avatar',66)}<div><h2>${esc(v.label)}</h2><small>${esc(v.journal.title)} · ${v.online?'Общий мир':memoryOnly()?'до закрытия':'На устройстве'}</small></div></div>
      ${!v.online&&storageWarning()?`<p class="warning" role="alert">${esc(storageWarning())}</p>`:''}
      <div class="metrics">${[[v.rolls,'Круток'],[v.discoveries,'Открытий'],[v.owned.length,'Ников']].map(([n,s])=>`<div><b>${n}</b><small>${s}</small></div>`).join('')}</div>
      ${v.owned.length?`<div class="showcase">${[...v.owned].sort((a,b)=>Number(b.favorite)-Number(a.favorite)||b.price-a.price).slice(0,3).map(a=>`<button data-action="detail" ${itemAttrs(a)}>${handle(a)}</button>`).join('')}</div>`:''}
      ${link('news','sparkle','Что нового',`${newsUnread()?'Новое · ':''}${esc(releases[0].version)}`)}
      ${link('rankings','crown','Рейтинг',`Место ${v.rankings.players.place}`)}
      ${link('trades','history','Мои сделки',v.trades.length||'')}
      ${link('journal','medal','Достижения и слова',rewardCount(v.journal.ready)||`${v.journal.completed} / ${v.journal.badges.length}`)}
      ${link('tree-open','tree','Дерево улучшений',`Этап ${v.tree.stage}`)}
      ${link('themes','palette','Оформление',themes.find(t=>t.id===prefs.theme)?.label||'')}
      ${link('settings','settings','Настройки')}
      ${link('rules','medal','Об оригиналах')}
      ${link('examples','dice','Посмотреть анимации')}
      ${v.online?'':link('switch','auto','Сменить игрока',currentPlayer()==='me'?'Спутник':'Космонавт')}
      ${link('world','flag','Режим игры',v.online?'Общий мир':'На устройстве')}
      ${note(worldNote(v)+' Монеты и ники действуют только в игре.')}`];
    case 'settings':return ['Настройки',`
      ${toggle('sound','Звук')}${toggle('haptic','Вибрация')}${toggle('reduced','Меньше движения','Мягкое раскрытие без ярких вспышек')}${toggle('fast','Быстрые крутки')}
      ${toggle('hints','Подсказки')}${toggle('privacy','Скрыть имя','Скрывает псевдоним в истории, на рынке и в рейтинге',v.hidden)}
      ${canExpand()?link('fullscreen','expand','Полноэкранный режим'):''}
      ${btn('close','Готово','primary')}`];
    case 'examples':return ['Анимации круток',`${note('Здесь можно посмотреть все варианты. Монеты не тратятся, примеры не попадают в коллекцию. Шансы в примерах условные.')}
      ${examples.map((item,n)=>`<button class="sheet-link" data-action="sample" data-variant="${n}">${icon(item.word?'sparkle':'dice')}<span>${handle(item)}</span><small>${item.word?esc(item.word.label)+' слово':n<6?'Пример '+(n+1):lengthText(item.name.length)}</small>${icon('right',16)}</button>`).join('')}`];
    default: throw new Error('Экран недоступен');
  }
}
