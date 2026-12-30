import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown, date } from './icons.js';
import { extraSheet } from './extras-ui.js';
import { prefs, gameNow, memoryOnly, onlineAvailable, serverConfigured, reducedMotion, systemMotion, deviceOffer } from './local.js';
import { balance, price, rub, UNIT } from './currency.js';
import { autoCost, spinCost } from './energy.js';
import { bonusOf, finishCard, grades, gradeOf } from './editions.js';
import { profileSheet, privacyToggle, tip } from './profile-ui.js';
import { communitySheet } from './community-ui.js';
import { passSheet } from './season-ui.js';
import { purchaseSheet } from './shop-ui.js';
import { gradeSheet, furnaceSheet } from './collection.js';
import { gameArt, starMark, starPrice } from './game-art.js';
import { newsSheet } from './news-ui.js';
import { PRIZES, priceFor } from './engine.js';
import { canExpand, gameLink } from './telegram.js';
import { handle, nameBadge, itemAttrs, questLine, liveBadge, guideNote, guidePrompt } from './pages.js';
import { rarity } from './motion.js';
import { treeSheet } from './tree-ui.js';
import { rankingsSheet } from './rankings-ui.js';
import { albumTopic, beforeSale, journalSheet } from './journal-ui.js';
import { matchingOrders, ordersSheet } from './orders-ui.js';
import { traits as allTraits, quickSale, filtered, query } from './catalog.js';
import { mutations, mutationChance, mutationOf } from './mutations.js';
import { mutationSheet, mutationProgress } from './mutation-ui.js';
import { ownerPanel, ownerAvailable } from './owner-ui.js';
import { wordInfo, wordBonuses } from './words.js';
import { lightOf, sampleSeal } from './spectacle.js';
import { ordinary, valuable, bulkEligible, visibleItems } from './inventory.js';

export const examples = [
  {name:'4bc6wj4g', traits:[], probability:1/3},
  {name:'ejbdllrd', traits:['Повтор ll'], probability:1/15},
  {name:'xd3cuvwp', traits:['Последовательность uvw'], probability:1/39},
  {name:'3smsp834', traits:[], probability:1/3},
  {name:'hrfp4', traits:[], probability:1/7},
  {name:'5oc5wbvs', traits:[], probability:1/3},
  {name:'q', grade:9, traits:[], probability:1e-6},
  {name:'xo', traits:[], probability:2e-5},
  ...['noon','pixel','crypto','pizza','interstellar'].map(name=>({name,traits:['Слово'],word:wordInfo(name),probability:0})),
  ...mutations.map(({id},i)=>sampleItem(['sonar7','orion','volt','level','byte01','prism','pond','comet','iris','heart','warp','a7'][i],{mutation:id})),
  {name:'pizza',word:wordInfo('pizza'),mutation:'constellation',traits:['Слово'],probability:0},
  {name:'zzz8',traits:['Повтор zzz'],probability:0},
  ...['p7p7','abcde','777','0'].map((name,i)=>({name,grade:10+i,traits:[],probability:0})),
];

function sampleItem(name,attributes) {
  const word=wordInfo(name);
  return {name,...attributes,word,traits:word?['Слово']:[],probability:0};
}

function gallery(title,indices) {
  const tile=n=>{
    const item=examples[n],light=lightOf(item),mutation=mutationOf(item);
    const label=mutation?.label || (item.word ? `${item.word.label} слово` :
      n<6 ? `Пример ${n+1}` : grades[gradeOf(item)].label);
    return `<button type="button" class="uf-tile" data-action="sample" data-variant="${n}"
      style="--fx-main:${light?.main||'#a7bedb'};--fx-second:${light?.second||'#6b8ebd'}">
      ${light?sampleSeal(item):icon('dice',24)}
      <span><b>${esc(label)}</b><small>@${esc(item.name)}</small></span></button>`;
  };
  return `<section class="uf-list"><h3>${title}</h3><div>${indices.map(tile).join('')}</div></section>`;
}
export const themes=[
  {id:'ocean',label:'Лайм',color:'#c4fa68'},
  {id:'arctic',label:'Лёд',color:'#8ce0ff',set:'all',goal:6},
  {id:'citrus',label:'Мандарин',color:'#ffad63',set:'all',goal:18},
  {id:'porcelain',label:'Фарфор',color:'#f9f4e4',set:'all',goal:36},
  {id:'ink',label:'Ирис',color:'#c7acff',set:'short',goal:12},
  {id:'coral',label:'Коралл',color:'#ff9587',set:'short',goal:36},
  {id:'jade',label:'Нефрит',color:'#64efba',set:'mutated',goal:6},
  {id:'saffron',label:'Шафран',color:'#ffe35a',set:'mutated',goal:36},
  {id:'rose',label:'Закат',color:'#ffa9cd'},
  {id:'solar',label:'Сверхновая',color:'#ffd783'},
  {id:'violet',label:'Туманность',color:'#bdacff',special:true}
];
export function themeAvailable(t,v) {
  if(!t||t.special&&!v.wheel.tickets)return false;
  return !t.set||Object.keys(v.journal?.keys?.[t.set]||{}).length>=t.goal;
}
function themeChoice(t,v) {
  const active=prefs.theme===t.id, enabled=themeAvailable(t,v);
  return `<button class="choice" data-action="theme" data-theme="${t.id}" aria-pressed="${active}" ${enabled?'':'disabled'}>
    <i class="swatch" style="background:${t.color}"></i><span>${t.label}${t.special?'<small>Билет с колеса</small>':''}</span>
    ${active?icon('check',16):!enabled?icon('lock',16):''}</button>`;
}
const boards={all:['Все','Первая буква или цифра ника открывает клавишу.'],
  short:['Короткие','Здесь нужны ники длиной до 6 знаков включительно.'],
  mutated:['Мутации','Здесь нужны ники с любой мутацией.']};
// Повтор из профиля использует один из примеров редкости и отдельную учебную клавиатуру.
const guideSample=examples[0];
function guideExample(result) {
  const {name}=guideSample,letter=esc(name[0]);
  return ['Обучение · пример',`<section class="fn-example">
    <div class="fn-sample">${result?`<span>@<b>${letter}</b>${esc(name.slice(1))}</span>`:'<kbd>@</kbd>'}
      <small>Без затрат энергии и записи в коллекцию</small>
    </div>
    ${guidePrompt(result?2:1,letter,false)}
    ${result?`<button class="primary" data-action="guide-key">Открыть клавишу <kbd>${letter.toUpperCase()}</kbd></button>`:
      '<button class="primary" data-action="guide-roll">Крутить</button>'}
  </section>`];
}
function guideTarget(n,example) {
  const ice=themes.find(t=>t.id==='arctic');
  const left=Math.max(0,ice.goal-n);
  const count=left===1?'клавиша':left<=4?'клавиши':'клавиш';
  return `<button class="key-prize" data-theme="arctic" disabled>
      <i style="background:${ice.color}"></i><b>${ice.label}</b>
      <span>${n} из ${ice.goal} ${icon(left?'lock':'check',15)}</span>
    </button>
    ${guideNote(3,(left?`До темы <b>«${ice.label}»</b> ещё ${left} ${count}.`:`Тема <b>«${ice.label}»</b> открыта!`)+
      ' Даже если продашь ник, клавиша останется.')}
    <button class="fn-finish primary" data-action="close">${example?'Готово':'К круткам'}</button>`;
}
function keySheet(v,data) {
  const example=data.guide==='example';
  const set=!data.guide&&Object.hasOwn(boards,data.set)?data.set:'all';
  const keys=example?{[guideSample.name[0]]:guideSample}:v.journal?.keys?.[set]||{};
  const letters='abcdefghijklmnopqrstuvwxyz0123456789';
  const selected=data.letter?.length===1&&letters.includes(data.letter)?data.letter:'';
  const hit=keys[selected],n=Object.keys(keys).length;
  const condition=set==='short'?', до 6 знаков':set==='mutated'?' с мутацией':'';
  const caption=selected?hit?`Клавишу <b>${selected}</b> открыл ник <b dir="ltr">@${esc(hit.name)}</b>`:
    `${data.guide?'Нужен ник на':'Ник на'} <b>${selected}</b>${condition}`:n===36?'Набор собран. При продаже ника клавиша остаётся.':boards[set][1];
  const row=letter=>`<button data-action="key-letter" data-letter="${letter}" class="${keys[letter]?'hit':''}"
    aria-pressed="${selected===letter}" aria-label="${letter} · ${keys[letter]?'открыта':'не открыта'}">${letter}</button>`;
  const answer=`<div class="key-caption"><span aria-live="polite">${caption}</span><b>${n}/${letters.length}</b></div>`;
  const grid=`<div class="key-grid">${[...letters].map(row).join('')}</div>`;
  if(data.guide)return [example?'Клавиши · пример':'Бонусы → Клавиши',
    `<section class="key-album">${answer}${grid}${guideTarget(n,example)}</section>`];
  return ['Клавиши',`<section class="key-album">
    <div class="key-head"><div class="segments" role="group" aria-label="Набор клавиш">${Object.entries(boards).map(([k,[title]])=>
      `<button data-action="key-set" data-set="${k}" aria-pressed="${set===k}" class="${set===k?'chosen':''}">${title}</button>`).join('')}</div>${answer}</div>
    ${grid}
    <h3>Темы за клавиши</h3>
    ${themes.filter(t=>t.set===set).map(t=>`<button class="key-prize" data-action="theme" data-theme="${t.id}" aria-pressed="${prefs.theme===t.id}" ${n<t.goal?'disabled':''}>
      <i style="background:${t.color}"></i><b>${t.label}</b>
      <span>${n<t.goal?`${n} из ${t.goal} ${icon('lock',15)}`:prefs.theme===t.id?`Выбрана ${icon('check',16)}`:'Применить'}</span></button>`).join('')}
    <p class="note">Засчитываются первые знаки ников из круток и перекруток. Продажа освобождает место в коллекции. Открытые клавиши сохраняются.</p>
    ${data.fromThemes?'':`<button class="text-btn" data-action="themes">Все темы ${icon('right',14)}</button>`}
  </section>`];
}

const btn = (a,text,style='secondary',params='')=>`<button data-action="${a}" class="${style} wide" ${params}>${text}</button>`;
const link = (a,ic,t,detail='')=>`<button class="sheet-link" data-action="${a}">${icon(ic)}<span>${t}</span><small>${detail}</small>${icon('right',16)}</button>`;
const note=t=>`<p class="note">${t}</p>`;
const movePeriod='Можно перенести до 140 ников, полученных до 30 декабря 2026 года, 00:00 UTC.';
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
const worldNote = v=>v.online?'Прогресс сохранён на сервере. Один ник может принадлежать только одному игроку в общем мире Telegram.':
  memoryOnly()?'Временная игра до закрытия страницы. Новые находки и изменения исчезнут при перезагрузке.':
  'Твоя коллекция хранится на этом устройстве. В рейтинге видны только твои результаты.';
const priceHint=()=>note(`Вводи целые игровые ₽. Минимум — ${price(1)}, максимум — ${price(1_000_000_000)}. Округлим до ближайшей цены с шагом ${price(1)}.`);
// Ограничение количества цифр в inputPrice применяется после удаления пробелов.
// maxlength обрезал бы правые разряды скопированной цены ещё до проверки.
const priceField=(id,units,placeholder='230')=>`<input id="${id}" type="text" inputmode="numeric" min="${UNIT}" max="${1_000_000_000*UNIT}" step="${UNIT}" placeholder="${placeholder}" value="${units?units*UNIT:''}">`;
const shop=(section,title)=>btn('shop-section',title,'secondary',`data-section="${section}"`);
const timer=until=>until===Number.MAX_SAFE_INTEGER?'Навсегда':`<time data-until="${until}">${countdown(until-gameNow())}</time>`;
const countFor=v=>Math.min(prefs.count??1,v.shop.multi);
const spinTabs=key=>`<div class="ug-switch" role="group" aria-label="Как крутить">
  <button data-action="spin-mode" data-mode="mode" aria-pressed="${key==='mode'}">Вручную</button>
  <button data-action="spin-mode" data-mode="auto" aria-pressed="${key==='auto'}">Авто</button>
</div>`;
export function simpleOdds(probability){
  if(!(probability>0))return 'Нет свободных';
  if(probability>=1)return 'Всегда';
  if(probability>.5)return percent(probability);
  const inverse=1/probability;
  const n=Math.max(2,Math.round(inverse));
  return `${Math.abs(n-inverse)>1e-8?'≈ ':''}1 из ${n.toLocaleString('ru-RU')}`;
}
function costText({tickets,charges,units,rescue}) {
  if(rescue)return 'Бесплатно';
  return [tickets&&`Гарантии: ${tickets}`,charges&&`${charges} ⚡`,units&&price(units)].filter(Boolean).join(' + ');
}
function seriesCost(v,count,runs,budget,now){
  const {tickets,charges}=spinCost(v,count*runs,now);
  const {rescue}=spinCost(v,count,now);
  return [tickets&&`Гарантии: ${tickets}`,charges&&`Энергия: ${charges}`,rescue&&'1 бесплатно',
    `до ${price(budget)}`].filter(Boolean).join(' · ');
}
function reserves(v) {
  const {count,max,nextAt}=v.energy;
  return `${keyValue('Энергия',`${count} ⚡`)}
    ${nextAt?keyValue('Следующий заряд',timer(nextAt)):''}
    ${v.shop.freeSpins.length?keyValue('Гарантированные крутки',v.shop.freeSpins.length):''}
    ${note(`Сначала расходуются гарантированные крутки, затем энергия, потом по ${price(100)} за ник. Энергия восстанавливается до ${max} зарядов.`)}
    ${v.events.energy>gameNow()?keyValue('Energy Time · заряд за 40 с',timer(v.events.energy)):''}`;
}
const saleTerms='Только повторные выпуски на 6–12 знаков без слов, свойств и мутаций до уровня «Импульс» включительно. Оригиналы и мутации останутся у тебя.';
const autoSale=(compact=false)=>toggle('autoSell','Автопродажа',`${compact?'Только обычные повторы.':saleTerms} Действует и при ручной крутке.`);
function rollOptions(v) {
  const {fastUntil,multi,multiUntil}=v.shop;
  const fast=fastUntil>gameNow();
  return `${multi>1?keyValue(`Мультикрутка до ×${multi}`,timer(multiUntil)):''}
    ${fast?toggle('fast','Быстрая крутка',timer(fastUntil),prefs.fast):''}
    ${fast?shop('energy','Энергия и режимы'):btn('shop-section','Купить ускорение','secondary','data-section="energy" data-offer="fast"')}
    ${toggle('classicRoll','Подсветка крутки',reducedMotion()?'Сейчас включено «Меньше движения».':'Подсвечивать буквы при остановке.')}
    ${autoSale()}${link('examples','dice','Посмотреть анимации')}`;
}
function boosts(v) {
  const now=gameNow(),s=v.shop,e=v.events;
  return `${v.wheel.boostUntil>now?keyValue('Колесо · +20 п. п.',timer(v.wheel.boostUntil)):''}
    ${s.luckUntil>now?keyValue(`Усилитель ×${s.luck}`,timer(s.luckUntil)):''}
    ${s.weakUntil>s.luckUntil?keyValue('Затем ×2',countdown(s.weakUntil-s.luckUntil)):''}
    ${e.luck>now?keyValue('Luck Time · лучший из трёх',timer(e.luck)):''}
    ${e.edition>now?keyValue('Мутации · 6%',timer(e.edition)):''}
    ${e.exclusive>now?keyValue('5 пылинок за мутацию',timer(e.exclusive)):''}
    ${v.imperial?keyValue('Гарантии мутации',v.imperial):''}`;
}
function commonSale(v) {
  const common=v.owned.filter(ordinary);
  if(!common.length)return '';
  const total=common.reduce((sum,item)=>sum+item.price,0);
  return `<button class="choice" data-action="sell-common">${icon('tag',22)}
    <span>Продать обычные (${common.length}) · ${coins(total)}<small>6–12 знаков без свойств и мутаций до уровня «Импульс» включительно. Сначала покажем список и оригиналы.</small></span>${icon('right',16)}</button>`;
}
function salesMenu(v,f){
  const visible=f.tab===0?visibleItems(v,false,f):[];
  const available=visible.filter(bulkEligible),repeats=available.filter(quickSale);
  const common=available.filter(ordinary);
  const originals=common.filter(i=>i.edition===1).length;
  const locked=visible.length-available.length;
  const sum=list=>coins(list.reduce((n,item)=>n+item.price,0));
  const option=(action,label,description,list)=>`<button class="choice ug-sell-option" data-action="${action}"
    aria-haspopup="dialog" ${list.length?'':'disabled'}>
    <span>${label} · ${list.length}<small>${description}</small></span>
    ${list.length?sum(list):''}${icon('right',16)}</button>`;
  const byFilter=!!(filtered(f)||query(f)||['repeat','rare'].includes(f.quick));
  return ['Продать несколько',`
    <div class="ug-counts"><b>${byFilter?'Поиск и фильтры':'Вся коллекция'} · ${visible.length}</b>
      <span>Доступно: ${available.length}${locked?` · Защищено: ${locked}`:''}</span></div>
    ${!available.length?note(!visible.length?'Нет совпадений. Измени поиск или фильтры.':
      'Все эти ники защищены. В карточке можно снять защиту или убрать ник из избранного.'):''}
    ${option('sell-repeats','Обычные повторы','Без оригиналов, мутаций и ценных ников',repeats)}
    ${originals?option('sell-visible-common','Продать обычные',`Включая оригиналы: ${originals}`,common):''}
    <button class="sheet-link" data-action="sell-grades" ${available.length?'':'disabled'}>${icon('gem',20)}<span>По редкости</span>${icon('right',16)}</button>
    <button class="sheet-link" data-action="select" ${available.length?'':'disabled'}>${icon('check',20)}<span>Выбрать вручную</span>${icon('right',16)}</button>
    ${option('sell-all',byFilter?'Все по фильтру':'Все доступные','На всех страницах, включая ценные',available)}
    ${note('Сначала покажем список и сумму. Продажа произойдёт только после подтверждения.')}`];
}
function saleOrders(v,items) {
  if(!v.orders.ready||v.orders.day!==Math.floor(gameNow()/86400000))return [];
  return matchingOrders(v.orders.entries,items).filter(o=>!o.done&&o.matches.length)
    .sort((a,b)=>b.bonus-a.bonus);
}
function orderOffer(v,items) {
  const [best]=saleOrders(v,items);
  if(!best)return '';
  if(items.length>1)return `<button class="choice order-offer" data-action="compare-orders">${icon('target',22)}
    <span>Есть подходящие заказы · Сравнить</span>${icon('right',16)}</button>`;
  return `<button class="choice order-offer" data-action="order-review" data-id="${esc(best.id)}" ${itemAttrs(items[0])}>${icon('target',22)}
    <span>Заказ «${esc(best.title)}» · ${coins(items[0].price+best.bonus)}
      <small>На ${coins(best.bonus)} больше, чем при продаже игре. Посмотреть заказ</small></span>${icon('right',16)}</button>`;
}
export function sheetContent(key,data,v,filter) {
  const i=data.item;
  const w=v.wheel;
  const now=gameNow();
  if(data.loading && (key==='rankings'||key==='trades')){
    return [key==='rankings'?'Рейтинг':'Мои сделки','<p class="note" role="status">Обновляем данные…</p>'];
  }
  switch(key) {
    case 'guide':return guideExample(data.result);
    case 'keyboard':return keySheet(v,data);
    case 'roll-bonuses':{
      const day=Math.floor(now/86400000), daily=bonusOf(day);
      const set=Object.hasOwn(boards,prefs.keySet)?prefs.keySet:'all';
      return ['Бонусы и улучшения',`
        ${questLine(v)}
        ${link('keyboard','keyboard',`Клавиши · ${boards[set][0]}`,`${Object.keys(v.journal.keys?.[set]||{}).length}/36`)}
        ${data.compact?`<div class="ug-compact-links">
          ${link('mutations','sparkle','Мутации',mutationProgress(v))}
          ${link('luck','star','Удача',`×${luck(v.luck)}`)}
          ${link('feed','signal','Лента находок',liveBadge(v))}
        </div>`:''}
        ${link('daily-bonus','gift','Бонус дня',`«${esc(daily.symbol)}» ×1,3`)}
        ${link('events','bolt','События')}
        ${link('tree-open','tree','Улучшения',`${icon('sparkle',16)} ${v.tree.dust.toLocaleString('ru-RU')}`)}
        ${link('odds','chart','Шансы и цены')}
        ${link('rarities','gem','Редкости ников')}
        ${link('mode','settings','Режим крутки')}
        ${link('storage','cards','Коллекция',`${v.owned.length} из ${v.capacity}`)}
        ${boosts(v)}`];
    }
    case 'owner':return ['Панель владельца',ownerAvailable(v,now)?ownerPanel(data,v.ownerRecovery===true):note('Открой игру заново из Telegram.')];
    case 'privacy':case 'profile':case 'profile-progress':case 'detail':case 'lot':case 'profile-preview':case 'titles':return profileSheet(key,v,data);
    case 'feed':case 'contest':case 'weekly':case 'events':case 'contribute':return communitySheet(key,v,data);
    case 'pass':return passSheet(v);
    case 'purchase':return purchaseSheet(v,data,gameNow());
    case 'collection-views':return ['Коллекция',`
      <div class="name-views">${[['Мои ники','stack'],['История','history'],['Избранное','star']].map(([title,glyph],index)=>
        `<button data-action="tab" data-index="${index}" aria-pressed="${filter.tab===index}">
          ${icon(glyph,20)}<span>${title}</span>${filter.tab===index?icon('check',19):''}</button>`).join('')}</div>`];
    case 'collection-more':return ['Коллекция',`
      <div class="name-totals">
        <div>Стоимость ников <b>${price(v.owned.reduce((sum,item)=>sum+item.price,0))}</b></div>
        <button data-action="shop-section" data-section="storage">Добавить места <span>Занято ${v.owned.length} из ${v.baseCapacity??v.capacity}</span>${icon('plus',18)}</button>
      </div>
      ${!filter.tab&&v.owned.length?link('sales-menu','tag','Продать несколько ников'):''}
      ${link('luck','sparkle','Удача и слоты',`×${luck(v.luck)}`)}
      ${link('mutations','gem','Мутации',mutationProgress(v))}
      ${link('orders','target','Заказы коллекционеров',v.orders.ready?`Подходят: ${v.orders.ready}`:'')}
      <button class="sheet-link" data-page="market">${icon('market')}<span>Рынок</span><small>${v.online?'Торговля':'Мои лоты'}</small>${icon('right',16)}</button>
      ${link('furnace','tree','Переплавить ники','В пыль')}
      ${link('world','info','Где хранится прогресс',v.online?'Общий мир':memoryOnly()?'Временно':'На устройстве')}`];
    case 'sales-menu':return salesMenu(v,filter);
    case 'sell-grades':return gradeSheet(v,filter);
    case 'furnace':case 'furnace-review':case 'furnace-result':return furnaceSheet(key,v,data,now);
    case 'connection':return ['Связь с сервером',`
      ${note(esc(data.message))}
      ${note('При обрыве связи действие могло завершиться. Сначала обнови профиль, чтобы проверить результат.')}
      ${btn('play-online','Обновить профиль','primary')}${btn('play-offline','Открыть местную игру')}`];
    case 'tree-info':case 'ascend':return treeSheet(key,v);
    case 'rankings':return rankingsSheet(v,data.tab);
    case 'compare-orders':{
      const byName=new Map(data.scope.map(item=>[item.name,item]));
      const offers=saleOrders(v,data.scope).map(order=>`
        <h3>${esc(order.title)} · +${coins(order.bonus)}</h3>
        ${order.matches.map(ref=>{
          const item=byName.get(ref.name);
          return `<button class="choice order-compare" data-action="order-review" data-id="${esc(order.id)}" ${itemAttrs(item)}>
            <span>@${esc(item.name)} · №${esc(item.edition)}
              <small>Выкуп ${coins(item.price)} · Итого за заказ ${coins(item.price+order.bonus)}</small>
            </span>${icon('right',16)}</button>`;
        }).join('')}`).join('');
      return ['Сравнить с заказами',note('До 00:00 UTC. Один выпуск можно сдать только по одному заказу. Каждый заказ выполняется один раз.')+
        (offers||note('Подходящих заказов больше нет.'))+btn('back','К выбору')];
    }
    case 'orders':{
      const result=ordersSheet(v,data);
      if(data.item&&data.day===v.orders.day)result[1]=note('Срок заказа — до 00:00 UTC.')+result[1];
      return result;
    }
    case 'journal':return journalSheet(v,data.tab,data.word);
    case 'album-topic':return albumTopic(v,data.category);
    case 'mutations':{
      const [title,content]=mutationSheet(v,data.id);
      return [title,(v.owned.some(mutationOf)?tip('mutation','Мутация меняет вид ника. Базовый шанс мутации — 2% на ник и не зависит от удачи.'):'')+content];
    }
    case 'news':return newsSheet();
    case 'move-names':return ['Твои ники с устройства',`
      <div class="info-bar">${icon('tree')}Общий профиль: <strong>${esc(v.label)}</strong></div>
      <p>Проверь, что это твоя коллекция. Ников для переноса: <b>${data.cards.length}</b>.</p>
      <div class="move-list" role="list" aria-label="Ники на устройстве">${data.cards.map(([name])=>`<span role="listitem">@${esc(name)}</span>`).join('')}</div>
      ${note('Все свободные ники появятся в «Моих никах» на всех устройствах этого аккаунта. Занятые останутся в местной игре.')}
      ${note('Перенос доступен один раз. '+movePeriod)}
      ${note('Сохранятся мутации. Баланс и объявления останутся на устройстве. Игра пересчитает цены.')}
      ${btn('move-confirm','Это мои ники · Перенести','primary')}
      ${btn('close','Позже')}
      ${note('Вернуться сюда можно через Профиль → Прогресс.')}`];
    case 'move-result':return ['Перенос ников',`
      <div class="info-bar">${icon('tree')}Добавлено в общий мир: <strong>${data.count}</strong></div>
      ${data.already?note(`Уже было в этом профиле: ${data.already}.`):''}
      ${data.blocked.length?`<p>Заняты или уже перенесены. Остались на устройстве:</p><div class="move-list">${data.blocked.map(name=>`<span>@${esc(name)}</span>`).join('')}</div>`:''}
      ${v.baseCapacity?note(`Постоянных мест: ${v.baseCapacity}. Все ники сохранены. Для новых находок освободи места или расширь коллекцию.`):''}
      ${note('Прежняя коллекция сохранена на устройстве. Перенос в этот профиль завершён.')}
      ${btn('move-collection','Открыть мои ники','primary')}`];
    case 'world':return ['Режим игры',`
      <div class="info-bar">${icon('tree')}Сейчас <strong>${v.online?'Общий мир':memoryOnly()?'До закрытия':'На устройстве'}</strong></div>
      ${note(worldNote(v))}
      ${note('Общий мир привязан к аккаунту Telegram, местная игра — к этому браузеру. У каждого режима свой баланс. Переключение сохраняет обе коллекции.')}
      ${v.online && v.deviceMove ? btn('move-result','Итоги переноса') :
        v.online && v.deviceMove===null ? (deviceOffer()?.claimed?note('С этого устройства уже переносили коллекцию.') :
          `${note(deviceOffer()?.failed?'Не получилось прочитать местную коллекцию. Проверь доступ к хранилищу и повтори.':movePeriod+' Открой игру на том же устройстве и в том же браузере.')}
          ${btn('move-preview','Перенести ники с устройства','primary')}
          ${!deviceOffer()?.cards?note('Играл по прежнему адресу? Отправь /restore в личном чате с ботом и нажми «Найти прежние ники» на том же устройстве.'):''}`):''}
      ${v.online?btn('play-offline','Открыть местную коллекцию','secondary'):
        onlineAvailable()?btn('play-online','Войти в общий мир','primary'):
        serverConfigured()?`<a class="primary wide bot-link" target="_blank" rel="noopener noreferrer" href="${gameLink}">Играть в Telegram</a>`:''}
      ${btn('close','Закрыть')}`];
    case 'odds': {
      const daily=bonusOf(Math.floor(now/86400000));
      const factor=v.events.edition>now?3:1;
      // Пример без слов, свойств и символа дня.
      const sample='2805137964p8q'.replaceAll(daily.symbol,'');
      const bonuses=wordBonuses(5);
      const pizza=priceFor('pizza'), premium=wordInfo('pizza').bonus;
      const plain=o=>finishCard({name:sample.slice(0,o.length),traits:[],price:o.price},now).value;
      const detailed=!!data.detailed;
      const item=data.issue&&v.last.find(a=>a.name===data.issue.name&&a.edition===data.issue.edition);
      const length=item?.name.length;
      const current=v.odds.find(o=>o.length===length);
      const original=current&&item.probability>0&&!['builder','reroll','device'].includes(item.source);
      const nowChance=current&&percent(current.probability);
      const then=original&&percent(item.probability);
      const owner=item?.mine?'Ваш ник':'Результат';
      const context=current?`<section class="odds-context">
        <strong>${owner} · ${lengthText(length)}${item.paidToMe||item.mine?` · ${item.paidToMe?'Продано за':'Выкуп'} ${coins(item.price)}`:''}</strong>
        <span>Шанс длины${then&&then!==nowChance?` · при выдаче <b>${esc(then)}</b>`:''} · сейчас <b>${esc(nowChance)}</b></span>
      </section>`:'';
      return ['Шансы выпадения',`
      <div class="ug-switch" role="group" aria-label="Показать шансы">
        <button data-action="odds-format" data-format="simple" aria-pressed="${!detailed}">Просто</button>
        <button data-action="odds-format" data-format="detail" aria-pressed="${detailed}">Подробно</button>
      </div>
      ${context}
      <div class="info-bar">${art('clover')} Твоя удача <strong>×${luck(v.luck)}</strong></div>
      ${boosts(v)}
      ${note('Шанс длины за одну попытку. Базовый выкуп без надбавок.'+(detailed?'':' «1 из 100» не гарантирует выигрыш за 100 попыток. ≈ означает «примерно».'))}
      <table class="odds-table${detailed?'':' ug-simple-odds'}" aria-label="Шанс длины и базовый выкуп">
        <thead><tr><th scope="col">Длина</th><th scope="col">Вероятность</th><th scope="col">Базовый<br>выкуп</th></tr></thead>
        <tbody>${v.odds.map(o=>`<tr${o===current?' class="odds-match"':''}>
          <th scope="row">${lengthText(o.length)}${o===current?`<small>${owner}</small>`:''}${detailed&&o.length<=2?`<small>Свободно ${o.free}/${o.length===1?36:1296}</small>`:''}</th>
          <td>${detailed?percent(o.probability):simpleOdds(o.probability)}</td><td>${coins(plain(o))}</td>
        </tr>`).join('')}</tbody>
      </table>
      ${link('mutations','sparkle','Мутации · '+mutations.length+' видов',percent(mutationChance*factor))}
      ${keyValue('Поиск слова · 5–12 знаков',percent(v.wordRate/100))}
      ${keyValue('Поиск узора · 5–12 знаков',percent(v.patternRate/100))}
      ${note('Выкуп указан без надбавок. Во время Luck Time игра делает три попытки и выдаёт самый дорогой ник. Если длина полностью занята, её шанс переходит к самой большой доступной длине.')}
      ${!detailed?btn('odds-format','Проценты, бонусы и мутации','secondary','data-format="detail"'):`${note('У ников из 6–12 знаков без слов выкуп зависит от редкости.')}
      ${note('Узор — это зеркало, три одинаковых знака подряд или лесенка вроде abc. При удаче выше ×1 игра специально ищет такие ники. Слова и узоры могут выпасть и при обычном наборе.')}
      <h3>Словарь · ${v.wordCount.toLocaleString('ru-RU')} слов</h3>
      ${keyValue('@pizza · 5 букв',coins(pizza-premium))}
      ${keyValue('Легендарное слово','+'+coins(premium))}
      ${keyValue('Выкуп до множителей',coins(pizza))}
      ${note('При длине 5–12 знаков игра может выбрать свободное слово из словаря. Если все слова этой длины заняты, выпадет обычная комбинация. За каждое слово получаешь ещё 2 пылинки.')}
      ${['Обычное','Редкое','Легендарное'].map((name,i)=>keyValue(`${name} · 5–12 букв`,'+'+coins(bonuses[i]))).join('')}
      ${note(`У слов из 3–4 букв надбавка выше: у @fox +${price(wordInfo('fox').bonus)}. Такие слова выпадают только при обычном наборе.`)}
      ${btn('open-album',icon('cards',18)+' Проверить слово в альбоме')}
      ${btn('tree-open',icon('tree',18)+' Улучшить поиск слов','secondary','data-id="words"')}
      ${btn('rarities',icon('gem',18)+' Все '+grades.length+' редкостей')}
      <h3>Бонусы дня</h3>
      ${keyValue(`Символ дня · «${esc(daily.symbol)}»`,'×1,3')}
      ${keyValue(`Свойство дня · ${esc(daily.label)}`,'×'+luck(daily.rate/10))}
      ${note('За символ дня в любой позиции — одна надбавка. Оба множителя действуют вместе. Цена фиксируется при выпуске. Бонусы меняются в 00:00 UTC.')}
      ${btn('daily-bonus','До смены бонусов · '+timer((Math.floor(now/86400000)+1)*86400000))}
      <h3>Мутации</h3>
      ${note('Ник может получить одну из 12 мутаций. Базовый шанс — 2%, во время «Всплеска мутаций» — 6%. С гарантией следующий ник получит случайную мутацию.')}
      ${btn('mutations','Открыть альбом мутаций')}
      ${btn('events','События')}
      ${btn('rules',icon('medal',18)+' Как работают оригиналы?')}`}`];
    }
    case 'rules': return ['Что такое оригинал?',`
      <div class="detail-hero" style="--rarity:#ffc65c">${handle({name:'fox'})}${nameBadge({edition:1})}</div>
      <div class="instructions"><p><b>Первое открытие.</b> Когда ник выпадает впервые, его владелец получает выпуск №1 с золотой меткой.</p>
        <p><b>Продажа на рынке.</b> Покупатель получает тот же экземпляр с меткой. В истории навсегда остаётся имя первооткрывателя.</p>
        <p><b>Продажа игре.</b> Ник возвращается в оборот. Следующий выпуск уже без метки, даже если его снова найдёшь ты.</p></div>
        ${note('Игровые ники не регистрируются в Telegram. '+worldNote(v))}`];
    case 'space':{
      const available=Math.max(0,v.capacity-v.owned.length),count=countFor(v);
      const upgrade=v.upgrades.find(u=>u.id==='capacity'&&!u.maxed);
      return ['Места для крутки',`
        <div class="info-bar">${art('case',24)}В коллекции <strong>${v.owned.length} / ${v.capacity}</strong></div>
        ${v.baseCapacity?note(`Постоянных мест: ${v.baseCapacity}. Сверх лимита после переноса: ${v.owned.length-v.baseCapacity}. Все ники сохранены.`):''}
        ${note(`Свободно мест: ${available}. Для крутки нужно ${count} до автопродажи.`)}
        ${available&&count>1?btn('count','1 ник · '+costText(spinCost(v,1,now)),'primary','data-count="1"'):''}
        ${v.orders.ready?btn('orders',icon('target',18)+' Заказы с премией · '+v.orders.ready):''}
        ${commonSale(v)}
        ${btn('storage','Выбрать ники вручную')}
        ${upgrade?btn('upgrade',`${esc(upgrade.description)} за ${coins(upgrade.price)}`,'secondary',`data-id="capacity" ${v.coins<upgrade.price?'disabled':''}`):''}
        ${shop('storage','Места в магазине')}
        ${note('Автопродажа сохраняет все оригиналы. При массовой продаже закреплённые ники, избранные, ники на удаче и на рынке остаются у тебя.')}`];
    }
    case 'balance': {
      const count=countFor(v),single=spinCost(v,1,now);
const amount=rub(balance(v)),{count:energy,max,nextAt}=v.energy;
      return ['Баланс',`<div class="big-balance"><b style="--digits:${amount.length}">${amount}</b></div>
        <div class="ug-reserves">
          ${keyValue(`${icon('bolt',19)} Энергия`,energy>max?energy:`${energy} из ${max}`)}
          ${energy>max?keyValue('Восстанавливается до',max):''}
          ${nextAt?keyValue('Следующий заряд',timer(nextAt)):''}
          ${v.events.energy>now?keyValue('Заряд за 40 с',timer(v.events.energy)):''}
          ${v.shop.freeSpins.length?keyValue('Гарантированные крутки',v.shop.freeSpins.length):''}
          ${keyValue(`Крутка ×${count}`,costText(spinCost(v,count,now)).replace('⚡',icon('bolt',16)))}
        </div>
        ${note(`Сначала тратятся билеты, затем энергия. Без них ник стоит <span class="ug-price">${price(100)}</span>. Игровые рубли нельзя вывести.`+(v.payments?'':' Реальные списания отключены.'))}
        ${single.rescue?btn('free-mode','1 ник бесплатно','primary'):single.units>v.coins?
          `<div class="info-bar">Бесплатная крутка ${timer(v.freeAt)}</div>${btn('free-mode','1 ник бесплатно','primary','hidden')}`:
          count>1?btn('count','1 ник · '+costText(single),'primary','data-count="1"'):''}
${shop('energy','Энергия и режимы')}
        ${btn('stars',v.online?`Telegram Stars · ${starPrice(v.shop.stars)}`:`${starMark()} Telegram Stars`)}
        <div class="ug-funds">
          ${link('quests','flag','Задания')}
          <button class="sheet-link" data-page="wheel">${icon('gift')}<span>Колесо и награды</span>${icon('right',16)}</button>
          ${link('journal','medal','Достижения и титулы',v.journal.ready||'')}
          ${link('orders','target','Заказы коллекционеров',v.orders.ready||'')}
          ${link('storage','cards','Мои ники')}
        </div>${v.coins<500?commonSale(v):''}`];
    }
    case 'preview-frame':return framePreview(v,data.id);
    case 'imperial':{
      const count=countFor(v),n=Math.min(v.imperial,count);
      return ['Гарантия мутации',`
        <div class="ug-gift">${gameArt('imperial',72)}<span>${n>1?`Ников с мутацией: ${n}`:'Следующий ник'}<small>Случайная мутация</small></span></div>
        ${note('На каждый такой ник уйдёт одна гарантия. Длина, символы и стоимость крутки определяются как обычно.')}
        ${keyValue(`Крутка ×${count}`,costText(spinCost(v,count,now)))}
        ${data.runs?keyValue(`До ${data.runs} запусков`,seriesCost(v,count,data.runs,data.budget,now)):''}
        ${btn('imperial-spin',data.runs?'Начать серию':'Крутить с мутацией','primary')}
        ${btn('close','Отложить крутку')}`];
    }
    case 'mode':return ['Режим крутки',`${spinTabs(key)}
      ${link('odds','chart','Шансы и цены')}
      <div class="modes">${[1,2,3,4].map(n=>n>v.shop.multi?
        `<button data-action="shop-section" data-section="energy" data-offer="${n}"><b>×${n}</b>${icon('lock',15)} Купить</button>`:
        `<button data-action="count" data-count="${n}" aria-pressed="${n===countFor(v)}" class="${n===countFor(v)?'active':''}"><b>${n} ${n===1?'ник':'ника'}</b><small>${costText(spinCost(v,n,now))}</small></button>`).join('')}</div>
      ${v.imperial?keyValue('Гарантии мутации',v.imperial):''}
      ${v.shop.freeSpins.length?keyValue('Ближайшая бесплатная крутка',esc(grades[v.shop.freeSpins[0]].label)+'+'):''}
      ${toggle('sound','Звук')}${rollOptions(v)}${reserves(v)}
      ${btn('close','Готово','primary')}`];
    case 'auto': {
      const count=countFor(v),cost=spinCost(v,count,now);
      const full=v.capacity-v.owned.length<count,poor=cost.units>v.coins;
      const limits=[3,5,10,20],runs=limits.includes(data.runs)?data.runs:3;
      const budget=autoCost(v,count,runs,now);
      return ['Автокрутка',`${spinTabs(key)}
      <div class="ug-auto-caption"><strong>Лимит запусков</strong><span>По ${count} ${count===1?'нику':'ника'} за раз</span></div>
      <div class="ug-switch ug-auto-limits" role="group" aria-label="Лимит запусков">${limits.map(n=>
        `<button data-action="auto-limit" data-count="${n}" aria-pressed="${n===runs}">${n}</button>`).join('')}</div>
      ${autoSale(true)}
      <div class="ug-auto-info">${keyValue('Первый запуск',costText(cost))}${keyValue('Баланс',rub(balance(v)))}</div>
      ${full?btn('storage','Освободить места'):''}${poor?btn('balance','Не хватает игровых ₽'):''}
      <details class="ug-help"><summary>Что продаётся автоматически ${icon('down',16)}</summary>${note(saleTerms)}</details>
      <details class="ug-help"><summary>Условия остановки ${icon('down',16)}</summary>
      ${note('«Стоп» завершит текущую крутку и отменит остальные. Серия остановится на уровне «Импульс» и выше, при мутации, любом свойстве или длине до 5 знаков. Также при нехватке мест, денег или сворачивании игры. Списание происходит перед каждой круткой.')}</details>`,
      `<div class="ug-auto-start">
        <div id="series-cost" aria-live="polite">${keyValue('На всю серию',seriesCost(v,count,runs,budget,now))}</div>
        ${btn('start-auto',`Начать ${runs} ${runs===3?'крутки':'круток'}`,'primary',`data-count="${runs}" data-width="${count}" data-budget="${budget}" aria-describedby="series-cost" ${full||poor?'disabled':''}`)}
      </div>`];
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
    case 'sale-scope':{
      const {items,found}=data;
      const sum=list=>coins(list.reduce((total,item)=>total+item.price,0));
      const hidden=items.length-found.length;
      const risky=items.filter(valuable).length;
      const query=filter?.query?.trim();
      return ['Какие ники продать?',`
        <div class="scope-summary"><b>${query?`Поиск: <bdi>${esc(query)}</bdi>`:'По фильтру'}</b><span>Найдено: ${found.length} из ${items.length}</span></div>
        ${btn('sale-found',`<span>${found.length===1?'Только найденный':`Только найденные (${found.length})`} · ${sum(found)}
          <small>Останется в коллекции из выбранных: ${hidden}</small></span>${icon('right',16)}`,'secondary',found.length?'':'disabled')}
        ${btn('sale-everything',`<span>Все ${items.length}, включая скрытые (${hidden})<small>${sum(items)}${risky?` · Ценных: ${risky}`:''}</small></span>${icon('right',16)}`)}
        ${note('Сначала проверь выбранные ники. Для продажи потребуется отдельное подтверждение.')}
        ${btn('close','Отмена','text-btn')}`];
    }
    case 'sell':case 'cashout': {
      const single=key==='sell';
      const items=single?[i]:data.items;
      const locked=items.find(a=>!bulkEligible(a));
      if(locked)return ['Ник защищён',`${focus(locked)}
        ${note('Чтобы продать ник, сначала сними защиту.')}
        ${locked.pinned?btn('pin','Открепить от профиля','secondary',itemAttrs(locked)):''}
        ${locked.equipped?btn('equip','Снять с удачи','secondary',itemAttrs(locked)):''}
        ${locked.favorite?btn('favorite','Убрать из избранного','secondary',itemAttrs(locked)):''}
        ${btn('close','Оставить в коллекции','primary')}`];
      if(!items.length)return ['Продать игре?',note('Нет доступных ников.')+btn('close','Закрыть')];
      const originals=items.filter(a=>a.edition===1).length;
      const risky=items.filter(valuable);
      const confirmRisk=(data.bulk||items.length>1)&&risky.length>0;
      const total=items.reduce((sum,a)=>sum+a.price,0);
      if(key==='cashout'){
        const rows=(data.review?risky:items).map(item=>{
          const grade=grades[gradeOf(item)], mutation=mutationOf(item);
          const original=item.edition===1?`<span role="img" aria-label="Оригинал">${icon('medal',15)}</span>`:'';
          return `<div role="listitem" ${itemAttrs(item)} style="--rarity:${grade.color};--aura:${mutation?.color||grade.color}">
            <span class="co-name">${handle(item)}${original}</span>
            ${coins(item.price)}
            <small><span>${esc(grade.label)}</span>${mutation?' · '+esc(mutation.label):''}${valuable(item)?' · Ценный':''}</small>
          </div>`;
        }).join('');
        const plural=new Intl.PluralRules('ru').select(originals);
        const warning=originals?`${originals} ${{one:'оригинал исчезнет',few:'оригинала исчезнут',many:'оригиналов исчезнут'}[plural]} навсегда.`:
          items.length===1?'Выпуск закроется.':'Выпуски закроются.';
        const noun=({one:'ник',few:'ника',many:'ников'})[new Intl.PluralRules('ru').select(items.length)];
        return [`Продать игре ${items.length} ${noun}?`,`
          ${data.review?`<b tabindex="-1" id="review-title">Только ценные · ${risky.length} из ${items.length}</b>`:orderOffer(v,items)}
          <div class="sell-list co-items" role="list">${rows}</div>
          ${data.skipped?`<small>Защищено: ${data.skipped}. Эти ники останутся в коллекции.</small>`:''}
          ${beforeSale(v,items)}
          ${confirmRisk?`<label class="checkbox risk"><input type="checkbox" id="sell-valuable" ${data.confirmValuable?'checked':''}>${items.length===1?'Подтверждаю продажу ценного ника':`Подтверждаю продажу ценных ников (${risky.length} из ${items.length})`}</label>`:''}
          ${data.common>0&&data.common<items.length?btn('cashout-common',`Выбрать только обычные (${data.common})`,'text-btn'):''}`,
          `<div class="co-footer">
            ${confirmRisk?btn('review-risk',data.review?`Вернуть весь список (${items.length})`:risky.length===1?'Проверить ценный ник':`Проверить ${risky.length} ценных`,'text-btn'):''}
            <p id="sale-loss" class="co-warning${originals?' irreversible':''}">${warning} Отменить нельзя.</p>
            <div class="sale-options">${btn('close','Отмена')}${btn('confirm-sale',`Продать ${items.length} за ${coins(total)}`,originals||confirmRisk?'danger':'primary',`aria-describedby="sale-loss" ${confirmRisk&&(!data.confirmValuable||data.review)?'disabled':''}`)}</div>
          </div>`];
      }
      const list=`<div class="sell-list">${[...items].sort((a,b)=>b.price-a.price).map(a=>{
        const costly=valuable(a),mutation=mutationOf(a);
        const title=costly?`<small>${esc(grades[gradeOf(a)].label)}${mutation?' · '+mutation.label:''}</small>`:'';
        return `<div class="${costly?'costly':''}"><span>${handle(a)}${title}</span>${a.edition===1?icon('medal',17):''}${coins(a.price)}</div>`;
      }).join('')}</div>`;
      const warning=originals?`<div id="sale-loss" class="warning">${icon('shield',22)}<p>Оригинал исчезнет навсегда. Отменить нельзя. Первое открытие останется в истории.</p></div>`:'';
      return ['Продать ник?',`${orderOffer(v,items)}${list}
        ${risky.length?`<p class="risk">Ценный ник. ${mutationOf(i)?'Мутация останется в истории выпуска. ':''}Отменить продажу игре нельзя.</p>`:
          originals?'':note('Выпуск закроется, ник вернётся в генератор. Отменить продажу нельзя.')}
        ${tip('sale','Сумма поступит на баланс сразу. «Оставить» вернёт тебя в игру с этим ником.')}
        ${v.online?`<button class="choice" data-action="sell-form">${icon('market',23)}<span>На рынок<small>Установи цену. Выпуск и метка сохранятся.</small></span>${icon('right',18)}</button>`:''}
        ${beforeSale(v,items)}
        <div class="co-footer">${warning}
          <div class="sale-options">${btn('close','Оставить')}${btn('confirm-sale',`Продать за ${coins(total)}`,originals||risky.length?'danger':'primary',originals?'aria-describedby="sale-loss"':'')}</div>
        </div>`];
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
      const grouped=!data.market&&filter.tab!==1;
      return [data.market?'Фильтры рынка':'Фильтры',`
        ${data.market?`<div class="pair range"><label>Цена от, ₽${priceField('f-min',filter.minimum)}</label>
        <label>Цена до, ₽${priceField('f-max',filter.maximum,'Любая')}</label></div>
        <p class="note" role="status" id="range-info"></p>`:''}
        ${grouped?`<label>Показать<select id="f-quick">${options([['','Все ники'],['rare','Импульс и выше'],['repeat','Повторные выпуски']],'quick')}</select></label>
          <small id="rare-help" ${filter.quick==='rare'?'':'hidden'}>Все уровни, кроме Бита.</small>`:''}
        <label>Длина<select id="f-length">${options([[0,'Любая'],...v.odds.map(a=>[a.length,lengthText(a.length)])],'length')}</select></label>
        <label>Порядок<select id="f-sort">${options([['new','Сначала новые'],['short','Сначала короткие'],['high','Сначала дорогие'],['low','Сначала дешёвые'],['luck','По удаче']],'sort')}</select></label>
        <label>Свойство<select id="f-trait">${options([['','Все свойства'],...traits.map(a=>[a,a])],'trait')}</select></label>
        <label>Мутация<select id="f-mutation">${options([['','Все ники'],['any','С любой мутацией'],...mutations.map(m=>[m.id,m.label])],'mutation')}</select></label>
        <label class="checkbox"><input type="checkbox" id="f-original" ${grouped&&filter.quick==='repeat'?'disabled':''} ${filter.original?'checked':''}>Только оригиналы</label>
        ${filter.query?btn('clear-all','Очистить всё','text-btn'):''}`,
        `<div class="filter-actions">${btn('clear-filters','Сбросить фильтры')}${btn('apply-filters','Применить','primary')}</div>`];
    }
    case 'wheel-info':{
      const ticket=w.ready&&w.day===7;
      const odds=wheelPrizes(v).map(p=>keyValue(esc(p.label),percent(1/PRIZES.length))).join('');
      const rules=note('Одна бесплатная попытка в день с 00:00 UTC. Каждая седьмая даёт билет на оформление. Пропуск дня не сбрасывает счётчик. Призы колеса не продаются за Stars.');
      return ['Призы колеса',ticket?`
        <div class="wheel-guarantee"><i aria-hidden="true">${icon('star',24)}</i>
          <div><small>Попытка 7/7</small><strong>Билет на оформление</strong>Гарантирован</div><b>100%</b></div>
        <details class="wheel-odds"><summary>Шансы в остальные дни ${icon('down',16)}</summary>${odds}${rules}</details>
        <button class="primary wide" data-action="wheel-start">${icon('dice',19)}Крутить бесплатно · Билет 100%</button>`:`
        <h3>${w.ready?'Попытка':'Следующая попытка'} ${w.ready?w.day:w.day%7+1}/7</h3>${rules}
        <strong>Шансы в обычный день</strong>${odds}`];
    }
    case 'prize': {
      const p=PRIZES[data.index];
      return ['Награда',`<div class="prize">${art(p.type==='coins'?'coin':p.type==='boost'?'clover':'gift',94)}
        <h2>${p.type==='coins'?money(data.amount??p.value):esc(p.label)}</h2><p>${p.type==='coins'?'Выигрыш уже на балансе.':p.type==='boost'?'Бонус учтён в твоей удаче.':'Теперь можно выбрать особую тему в профиле.'}</p>
        ${!w.ready&&w.day===7?'<p>Следующая попытка · 1/7</p>':''}</div>
        ${btn('close','Отлично','primary')}`];
    }
    case 'themes':return ['Оформление',`
      <div class="look-preview">
        <div class="sample-sign">${handle({name:'orbit01'})}${Array.from({length:12},(_,i)=>`<i style="--spin:${30*i}deg;--time:-${(i%4)*.36}s"></i>`).join('')}</div>
        <i class="sample-dial">${icon('star',17)}</i>
      </div>
      <h3>Тема</h3>
<div class="theme-grid">${themes.filter(t=>!t.set||themeAvailable(t,v)).map(t=>themeChoice(t,v)).join('')}</div>
      ${link('keyboard','keyboard','Темы за клавиши')}
      <h3>Шрифт ников</h3>
      ${styleOptions('typeface',[['jet','JetBrains Mono'],['space','Space Mono']])}
      <h3>Частицы</h3>
      ${styleOptions('trail',[['classic','Искры'],['comet','Кометы'],['prism','Призмы']])}
      <h3>Цвета колеса</h3>
      ${styleOptions('dial',[['rainbow','Радуга'],['tide','Прилив'],['neon','Неон']])}
      ${note('Выбор сохраняется сразу. Оформление не меняет шансы.'+(v.payments?'':' Реальные списания отключены.'))}
      ${btn('close','Готово','primary')}`];
    case 'settings':return ['Настройки',`
      ${privacyToggle(v)}
      ${toggle('sound','Звук')}${toggle('haptic','Вибрация')}
      ${systemMotion.matches?'<button role="switch" aria-checked="true" class="toggle" data-key="reduced" disabled><span>Меньше движения<small>Включено в настройках устройства</small></span><i></i></button>':toggle('reduced','Меньше движения','Показывать ники сразу, без прокрутки и вспышек')}
      ${link('mode','dice','Режим крутки',`${countFor(v)} ${countFor(v)===1?'ник':'ника'} · ${costText(spinCost(v,countFor(v),now))}`)}
      ${link('themes','palette','Оформление')}
      ${rollOptions(v)}
      ${toggle('hints','Подсказки','Пояснения рядом с новыми действиями')}
      ${canExpand()?link('fullscreen','expand','Полноэкранный режим'):''}
      ${btn('close','Готово','primary')}`];
    case 'examples':return ['Анимации круток',`${note('Энергия и игровые ₽ не тратятся. Примеры не попадают в коллекцию. Шансы в примерах условные.')}
      ${reducedMotion()?note('Сейчас включено «Меньше движения». Примеры откроются без прокрутки.'):''}
      ${gallery('Мутации · '+mutations.length,mutations.map((_,i)=>13+i))}
      ${gallery('Слова и редкие сочетания',[6,7,8,9,10,11,12,13+mutations.length,14+mutations.length])}
      ${gallery('Новые редкости',examples.map((_,i)=>i).slice(-4))}
      ${gallery('Обычная прокрутка',[0,1,2,3,4,5])}`];
    default:return extraSheet(key,v,data);
  }
}

import { frames as frameList } from './shop.js';
import { avatar as frameAvatar } from './game-art.js';
function framePreview(v,id){
  const frame=frameList.find(f=>f.id===id);
  const owned=v.shop.frames.includes(id), selected=v.shop.frame===id;
  const unlock=frame.grade?`Уровень «${grades[frame.grade].label}» · ${v.shop.counts[frame.grade]} из ${frame.goal}`:
    frame.contribution?`Вклад в события · ${frame.contribution/1e6} млн ₽`:
    frame.rub?frame.rub.toLocaleString('ru-RU')+' ₽':frame.stars?frame.stars+' ★':'Доступна с VIP';
  return [frame.label,`<div class="ug-fit">${frameAvatar(v.label,id,144,v)}
    <h2>${esc(v.label)}</h2><p>${selected?'На аватарке':owned?'В твоей коллекции':frame.rub||frame.stars?'После покупки рамка останется навсегда.':unlock}</p></div>
    ${owned?btn('frame',selected?'Снять':'Надеть','primary',`data-frame="${selected?'':id}"`):frame.rub||frame.stars?
      btn('shop-buy',`К покупке · ${unlock}`,'primary',`data-sku="frame-${id}"`)+btn('close','К рамкам'):
      btn('close','К рамкам')}`];
}
