import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown } from './icons.js';
import { lightOf, sampleSeal } from './spectacle.js';
import { prefs, gameNow, newsUnread, feedUnread } from './local.js';
import { balance, rub } from './currency.js';
import { avatar } from './game-art.js';
import { grades, gradeOf, bonusOf, traitText } from './editions.js';
import { stageName } from './cards.js';
import { mutationOf, mutations } from './mutations.js';
import { mutationArt, mutationBadge, prizeMark } from './mutation-art.js';
import { spinCost } from './energy.js';
import { bulkEligible, quickSale, protection } from './catalog.js';
import { matchingOrders } from './orders-ui.js';
import { rewardReasons, wheelQuestTitle } from './season-ui.js';

export function luckDeadline(v,now=gameNow()){
  const wheel=v.wheel.boostUntil;
  const store=v.shop.luckUntil;
  const cap=150+v.tree.bonuses.cap;
  const base=100+v.tree.bonuses.luck+v.owned.reduce((n,i)=>n+(i.equipped?Math.round(i.luck*100):0),0);
  const changes=[store,wheel>now&&base<cap?wheel:0].filter(t=>t>now);
  return changes.length?Math.min(...changes):0;
}
export function header(v,page) {
  const {count,max,nextAt}=v.energy;
  const amount=balance(v),cost=rub(amount);
  const short=amount>=1e7?amount.toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1})+' ₽':cost;
  const now=gameNow();
  const timer=t=>`<time data-until="${t}">${countdown(t-now)}</time>`;
  return `<button class="avatar ug-profile" data-action="profile" ${newsUnread()?'aria-description="Есть новости игры"':''}>
<span class="hud-portrait">${avatar(v.label,v.shop.frame,36,v)}</span>
      <span class="hud-player"><b dir="auto">${esc(v.label)}</b><small>Профиль ${icon('right',12)}</small></span>
    </button>
    <button class="ug-compact-tools" data-action="roll-bonuses" aria-label="Бонусы и режимы">${icon('settings',21)}</button>
    <div class="counters">
      <button class="stat capacity ug-capacity${v.capacity-v.owned.length<=4?' nearly-full':''}"
        ${page==='names'?'data-action="shop-section" data-section="storage"':'data-action="storage"'}
        aria-description="Занято ${v.owned.length} из ${v.baseCapacity??v.capacity}. ${page==='names'?'Добавить места':'Открыть коллекцию'}">
        <small>Места</small><b id="hud-capacity-count">${v.owned.length}<em>/${v.baseCapacity??v.capacity}</em></b>
      </button>
      <button class="stat balance ug-wallet${short.length>9?' large':''}" data-action="balance" aria-labelledby="hud-wallet-title hud-wallet-amount hud-energy" ${short!==cost?`aria-description="Точный баланс: ${cost}" title="${cost}"`:''}>
        <span hidden id="hud-wallet-title">Баланс и энергия${nextAt?', время до пополнения':''}</span>
        <span><b id="hud-wallet-amount">${short.slice(0,-1)}<span class="rub-chip">₽</span></b> <small id="hud-energy">${icon('bolt',13)}${count>max?count:`${count}/${max}`} ${nextAt?timer(nextAt):''}</small></span>
      </button>
    </div>`;
}
export function nav(page,v) {
  const reasons=rewardReasons(v);
  const active=({market:'names',wheel:'bonus',tree:'bonus'})[page]||page;
  return [['roll','handle','Крутки'],['names','stack','Коллекция'],['bonus','quests','Задания',reasons.length],
    ['community','people','Игроки',v.community.claims.length>0||v.network.ready>0],['shop','bag','Магазин']].map(([key,id,label,indicator])=>
    `<button data-page="${key}" ${active===key?'aria-current="page"':''}${key==='bonus'&&indicator?` aria-description="${esc(reasons.join('. '))}"`:''}><span>${icon(id,24)}${indicator?'<i class="dot"></i>':''}</span>${label}</button>`).join('');
}
export function luckButton(v){
  const now=gameNow(),boosted=luckDeadline(v,now);
  return `<button class="quiet luck" data-action="luck" aria-labelledby="hud-luck-title hud-luck-value">
    <span hidden id="hud-luck-title">Удача${boosted?' и время до изменения':''}</span>
    <span id="hud-luck-value"><b>${art('clover',16)}×${luck(v.luck)}</b> ${boosted?`<time data-until="${boosted}">${countdown(boosted-now)}</time>`:''}</span>
  </button>`;
}
export function dustButton(v) {
  const n=v.tree.dust;
  const amount=n>=1e6?n.toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1}):
    n>=10000?(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})+'к':n;
  return `<button class="quiet dust-quick" data-action="tree-open" aria-label="Улучшения ${amount} · звёздная пыль" ${amount!==n?`aria-description="Точное количество: ${n}"`:''}>Улучшения <span>${icon('sparkle',15)}${amount}</span></button>`;
}
export function nameBadge(item) {
  if(item.closed)return `<span class="edition">Выпуск закрыт</span>`;
  return item.edition===1 ? `<span class="seal">${icon('medal',14)}Оригинал</span>` : `<span class="edition">Выпуск №${item.edition}</span>`;
}
export function handle(item) {
  return `<span class="nickname${item.name.length>8?' nickname-long':''}"><span>@</span>${esc(item.name)}</span>`;
}
export function itemAttrs(item) {
  return `data-name="${esc(item.name)}" data-edition="${item.edition}"`+
    (mutationOf(item)?` data-mutation="${item.mutation}"`:'');
}
function keySet(v) {
  const set=['short','mutated'].includes(prefs.keySet)?prefs.keySet:'all';
  return {set,keys:v.journal?.keys?.[set]||{}};
}

function newKey(v,item){
  const {set}=keySet(v);
  return [...new Set([set,'mutated','short','all'])].find(k=>{
    const ref=v.journal?.keys?.[k]?.[item.name[0]];
    return ref?.name===item.name&&ref.edition===item.edition;
  });
}
function keyAward(item,set){
  if(!set)return '<small>В коллекции</small>';
  const letter=esc(item.name[0]);
  return `<button class="new-key" data-action="keyboard" data-set="${set}" data-letter="${letter}">
    <kbd>${letter}</kbd>Новая клавиша</button>`;
}
function initial(v) {
  return `<div class="ug-idle">
    <button class="key-art" data-action="keyboard" aria-label="Как собирать клавиши">
      <svg aria-hidden="true" viewBox="0 0 360 224" fill="none">
        <defs>
          <linearGradient id="face" x1=".2" y1="0" x2=".8" y2="1">
            <stop stop-color="#fff" stop-opacity=".42"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/>
          </linearGradient>
          <pattern id="screenDots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#c9cad0" opacity=".28"/></pattern>
        </defs>
        <path d="M56 126C14 94 82 43 159 32c83-12 165 17 157 76s-75 87-168 76c-71-9-112-30-92-58Z" fill="url(#screenDots)"/>
        <g class="cap-back" transform="translate(52 94) rotate(-23 47 44)">
          <path d="M0 19Q1 8 15 7L76 4Q89 4 91 19L94 78Q94 91 81 93L13 97Q1 97 0 84Z" fill="#08090b" stroke="#08090b" stroke-width="8"/>
          <path d="M0 19Q1 8 15 7L76 4Q89 4 91 19L94 78Q94 91 81 93L13 97Q1 97 0 84Z" fill="#25272e" stroke="#686970"/>
          <rect y="1" width="89" height="80" rx="14" fill="#42454e" stroke="#898c91" stroke-width="1.5"/>
          <rect x="6" y="6" width="76" height="68" rx="11" fill="#33363e"/>
          <path d="M28 34q1-9 13-9 13 0 13 11v17m-1-14c-19-3-26 3-24 10 2 9 22 7 24-5" stroke="#f4f2eb" stroke-width="6" stroke-linecap="round"/>
        </g>
        <g class="cap-back" transform="translate(228 36) rotate(21 44 44)">
          <rect x="-3" y="1" width="91" height="94" rx="16" stroke="#08090b" stroke-width="7" fill="#898c89"/>
          <rect x="1" y="11" width="84" height="81" rx="13" fill="#a2a4a1"/>
          <rect x="-3" width="86" height="80" rx="14" fill="#e2e2da" stroke="#fffef4" stroke-width="2"/>
          <rect x="4" y="6" width="72" height="66" rx="10" fill="#f3f2e9"/>
          <path d="M26 30v-8h28L36 57" stroke="#25262a" stroke-linejoin="round" stroke-width="7" stroke-linecap="round"/>
        </g>
        <g class="cap-main">
          <g transform="translate(106 29) rotate(-10 78 79)">
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="#0a0a0b" stroke="#0a0a0b" stroke-width="12"/>
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="currentColor"/>
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="#111308" opacity=".39"/>
            <path d="M9 123 143 114 154 146Q150 157 137 158L29 163Q13 163 9 154Z" fill="currentColor" opacity=".51"/>
            <rect width="146" height="137" rx="24" fill="currentColor" stroke="currentColor" stroke-width="2"/>
            <rect x="1" y="1" width="144" height="134" rx="23" stroke="url(#face)" stroke-width="3"/>
            <rect x="10" y="9" width="125" height="117" rx="18" fill="#151711" opacity=".11"/>
            <rect x="11" y="11" width="124" height="116" rx="18" fill="currentColor"/>
            <rect x="11" y="11" width="124" height="116" rx="18" fill="url(#face)" opacity=".55"/>
            <g stroke="#191b17" stroke-width="9.5" stroke-linecap="round">
              <ellipse cx="70" cy="69" rx="16" ry="18" transform="rotate(18 70 69)"/>
              <path d="m89 52-5 25c-2 17 24 11 26-9 2-23-14-37-35-37-24 0-42 17-44 39-2 27 23 46 50 38"/>
            </g>
            <path d="m24 149 31-1" stroke="#181a12" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>
          </g>
        </g>
        <g stroke="currentColor" stroke-width="4" stroke-linecap="round">
          <path d="M78 40 65 26m8 31-18-6m41-22-3-12M292 160l17 4m-24 10 10 12"/>
        </g>
        <path d="M36 67q0 12 11 13-11 0-11 13 0-13-11-13 11-1 11-13m241 113q0 13 13 15-13 1-13 15-1-14-13-15 12-2 13-15" fill="#f6f6ed"/>
      </svg>
    </button>
    <h2>${v.rolls?'Ещё один ник':'Крути и собирай ники'}</h2>
    ${!v.rolls?'<p class="key-tip">Собери 6 разных первых знаков<br>и открой тему «Лёд».</p>':''}
    <div class="roll-links">
      <button data-action="odds">${icon('chart',17)}Шансы и цены</button>
      <button data-action="rarities" aria-description="Редкости и примеры">${icon('gem',17)}Редкости</button>
    </div>
  </div>`;
}
export function luckEffect(v,item){
  const other=v.owned.filter(a=>a.equipped&&a.name!==item.name);
  const replacement=!item.equipped&&other.length>=v.slots
    ?other.reduce((a,b)=>a.luck<b.luck?a:b):null;
  const base=(v.wheel.boostUntil>gameNow()?1.2:1)+v.tree.bonuses.luck/100;
  const total=base+other.reduce((sum,a)=>sum+a.luck,0)+(item.equipped?0:item.luck-(replacement?.luck??0));
  const next=Math.min((150+v.tree.bonuses.cap)/100,Math.round(total*100)/100)*(v.shop?.luck||1);
  return {next,replacement,change:Math.round(next*100)-Math.round(v.luck*100)};
}
export const closedLabel=i=>i.paidToMe?'Продано игре · +'+money(i.price):'Выпуск закрыт';
export function protectionLabel(item){
  const reason=protection(item);
  return reason==='В профиле'?'На витрине':reason==='В слоте'?'Для удачи':reason;
}
// У обычного результата число коротких штрихов соответствует длине ника.
function imprint(item,light,sample=false) {
  if(sample&&!light)return '';
  const detail=item.word?item.word.category:traitText(item);
  const description=item.grade===10?'Два одинаковых блока':item.grade===11?'Знаки по порядку':
    item.grade===12?'Один знак повторяется':item.grade===13?'Одна цифра':detail;
  if(light) {
    const caption=light.band?`${sample?'Базовая цена':'Выкуп'} · ${money(item.price)}`:
      light.crest==='mutation'?`Мутация · ${lengthText(item.name.length)}`:description;
    return `<span class="ug-rim" aria-hidden="true"><span class="ug-facets"></span></span>
    <span class="ug-trophy" aria-hidden="true">
      <span class="ug-crest">${prizeMark(light.crest,item)}</span>
      <span class="ug-inscription"><b>${esc(caption)}</b></span>
    </span>`;
  }
  const ticks=Array.from({length:12},(_,i)=>`<path d="M${98+i*15} 145v5" opacity="${i<item.name.length?1:.17}"/>`).join('');
  return `<span class="ug-constellation" aria-hidden="true">
    <svg viewBox="0 0 360 160" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <path d="M8 41V28h13m318 0h13v13M8 119v13h13m318 0h13v-13" opacity=".72"/>
      <g stroke-width="3">${ticks}</g>
    </svg>
    <span class="name-trait">${esc(description)}</span>
  </span>`;
}
function finishStyle(light,grade,mutation) {
  const aura=mutation?.color||grade.color;
  const common=`--rarity:${grade.color};--aura:${aura}`;
  if(!light)return `style="${common}"`;
  return `data-prize="${light.crest}" data-value-band="${light.band}" data-strength="${light.level}"
    style="${common};--foil:${light.main};--prism:${light.second}"`;
}
function resultTitle(item,grade,mutation) {
  const title=mutation?`${esc(mutation.label)} · ${esc(grade.label)}`:
    esc(grade.label)+(item.word?` · ${esc(item.word.label)} слово`:'');
  return `<button class="rarity" ${mutation?`data-action="mutations" data-id="${mutation.id}"`:'data-action="rarities"'}>
    ${icon(mutation?'sparkle':'gem',18)}${title}${icon('right',14)}</button>`;
}
function resultEquip(item,v,attrs) {
  const {next,replacement,change}=luckEffect(v,item);
  if(replacement||(!item.equipped&&change<=0))return `<button data-action="detail" ${attrs}>О нике${icon('right',14)}</button>`;
  const label=item.equipped?'Снять с удачи':change>0?'Усилить удачу':'Для удачи';
  return `<button data-action="equip" ${attrs}>${label}
    <small class="${change<0?'decrease':change>0?'increase':'unchanged'}">${change===0?'Без изменений':`×${luck(v.luck)} → ×${luck(next)}`}</small></button>`;
}
function singleResult(item,v) {
  const grade=grades[gradeOf(item)],mutation=mutationOf(item),attrs=itemAttrs(item);
  const light=lightOf(item);
  const holding=item.mine&&!item.listed&&!item.closed;
  const key=holding&&newKey(v,item);
  const source=({device:'С устройства',builder:'Свой ник',reroll:'Перекрутка'})[item.source];
  const chance=source||(!(item.probability>0)?'Шансы':`При выдаче: ${esc(percent(item.probability))}`);
  const issue=item.edition===1?`${icon('medal',14)}Оригинал`:`Выпуск №${esc(item.edition)}`;
  const status=holding?'В коллекции':item.listed?'На рынке':item.closed&&!item.paidToMe?'Выпуск закрыт':'Продано';
  const instant=instantSale(item,v);
  const receipt=item.listed?'На рынке · '+money(item.ask):item.paidToMe?'Продано за '+money(item.price):item.closed?'Выпуск закрыт':'Продано игроку';
  return `<section class="result ug-result${light?' ug-find':''}" ${finishStyle(light,grade,mutation)}>
    <div class="roll-identity">${resultTitle(item,grade,mutation)}<span>${issue}</span></div>
    <button class="name-focus" data-action="detail" ${attrs} aria-description="${status}. Открыть историю ника">
      ${imprint(item,light)}${stageName(item)}
      ${key?`<span class="roll-owned" aria-hidden="true">${icon('check',14)}${status}</span>`:''}
    </button>
    <div class="name-meta">
      ${holding?keyAward(item,key):''}
      <button data-action="odds" ${attrs} aria-description="Шанс длины (${lengthText(item.name.length)}) и базовый выкуп">${chance}${icon('right',13)}</button>
    </div>
    <div class="result-actions ug-actions">${holding?`
      ${resultEquip(item,v,attrs)}
      <button class="save-handle" data-action="favorite" ${attrs} aria-pressed="${!!item.favorite}"
        aria-label="${item.favorite?'Убрать из избранного':'В избранное'}">${icon('star',21)}</button>
      ${bulkEligible(item)?`<button data-action="${instant?'quick-sale':'sell'}" ${attrs}>${instant?'Продать сразу':'Продать'}${coins(item.price)}</button>`:
        `<button class="protected-name" data-action="detail" ${attrs}>${protectionLabel(item)}${coins(item.price)}</button>`}`:
      `<button class="ug-receipt" data-action="detail" ${attrs}>${icon(item.listed?'market':item.paidToMe?'check':'history',18)}${receipt}${icon('right',15)}</button>`}
    </div>
  </section>`;
}
// На строке показываем заказ до продажи, чтобы игрок видел возможную премию.
export function instantSale(item,v) {
  return quickSale(item) && (!v.orders?.ready ||
    !matchingOrders(v.orders.entries,[item]).some(order=>order.matches.length));
}
export function saleShortcut(item,v,series=false) {
  const instant=instantSale(item,v);
  const action=instant?'Продать сразу':'Продать';
  const label=`${action} @${esc(item.name)} за ${money(item.price)}`;
  const spoken=series?`${action} ${money(item.price)} · @${esc(item.name)}`:label;
  return `<button class="sale-shortcut${instant?' is-instant':''}" data-action="sell-item"
    data-sale-name="${esc(item.name)}" data-sale-edition="${item.edition}" aria-label="${spoken}" title="${label}"
    ${instant?'':'aria-haspopup="dialog"'}><span>${action}</span> ${series?coins(item.price):''}</button>`;
}
function multiResult(items,v) {
  const available=items.filter(bulkEligible);
  const paid=items.reduce((sum,i)=>sum+(i.paidToMe?i.price:0),0);
  const total=available.reduce((sum,i)=>sum+i.price,0);
  const keys=new Set();
  const row=i=>{
    const letter=i.name[0];
    const fresh=!keys.has(letter)&&newKey(v,i);
    if(fresh)keys.add(letter);
    const grade=grades[gradeOf(i)],mutation=mutationOf(i);
    const state=i.paidToMe?'Продано':i.closed?'Закрыт':protectionLabel(i);
    const amount=i.listed?i.ask:i.price;
    const price=i.closed&&!i.paidToMe?'':(i.paidToMe?'+':'')+money(amount);
    const light=lightOf(i);
    return `<button class="ug-series-row${light?' ug-find':''}" data-action="detail" ${itemAttrs(i)}
        ${finishStyle(light,grade,mutation)} aria-haspopup="dialog">
      ${mutationArt(i)}
      <span class="ug-series-name">
        ${handle(i)}
        <span class="ug-series-caption">${mutation?mutationBadge(i):esc(grade.label)}
          ${i.edition===1&&!i.closed?icon('medal',13):''}${fresh?`<i class="series-key" role="img" aria-label="Новая клавиша ${esc(letter)}">${esc(letter)}</i>`:''}</span>
      </span>
      <span class="ug-quote${price.length>11?' ug-wide-quote':''}">
        ${price}${state?`<small>${esc(state)}</small>`:''}
      </span>${icon('right',16)}
    </button>`;
  };
  const caption=available.length===items.length?'Продать все':`Продать ${available.length} ${available.length===1?'ник':'ника'}`;
  const action=available.length
    ?`<button data-action="sell-series" aria-haspopup="dialog"><span>${caption}</span><b>${money(total)}</b></button>`
    :paid?`<button class="ug-receipt" data-action="series"><span>${icon('check',16)} Продано</span><b>+${money(paid)}</b></button>`:'';
  const rows=items.map(row).join('');
  return `<div class="ug-series" style="--count:${items.length}">
    <div class="batch-summary"><b>1 запуск · ${items.length} ника</b>
      <span class="batch-credit">Каждый ник в зачёт</span>
      ${keys.size?`<span class="batch-keys">Новые клавиши ${[...keys].map(k=>`<kbd>${esc(k)}</kbd>`).join('')}</span>`:''}
    </div>
    <div class="ug-batch">${rows}</div>
    ${action?`<div class="series-footer">${action}</div>`:''}</div>`;
}

export const reveal=(v,items=v.last)=>items?.length>1?multiResult(items,v):items?.length?singleResult(items[0],v):initial(v);
export function demoResult(item,index){
  const grade=grades[gradeOf(item)],mutation=mutationOf(item),light=lightOf(item);
  const title=mutation?.label || (item.word?item.word.label+' слово':grade.label);
  return `<section class="result ug-result uf-demo${light?' ug-find':''}" ${finishStyle(light,grade,mutation)}>
    ${light?`<div class="rarity">${sampleSeal(item)}${esc(title)}</div>`:''}
    <div class="name-focus">${imprint(item,light,true)}${stageName(item)}</div>
    <div class="name-meta"><small>Пример · ${lengthText(item.name.length)}</small></div>
    <div class="result-actions ug-actions"><button data-action="sample" data-variant="${index}">${icon('auto',17)}Повторить</button>
    <button data-action="home">${icon('handle',18)}В игру</button></div>
  </section>`;
}
export function rollControls(v,remaining,busy=false,guide='') {
  if(guide&&guide!=='start')return `<button class="roll-main primary fn-open-key" data-action="keyboard" data-letter="${esc(guide)}" aria-describedby="roll-guide">Открыть клавишу <kbd>${esc(guide)}</kbd></button>`;
  const count=spinCount(v),now=gameNow();
  const {charges,units,tickets}=spinCost(v,count,now);
  const full=v.owned.length+count>v.capacity,low=v.coins<units;
  const speed=v.shop.fastUntil>now,fast=speed&&prefs.fast;
  const action=remaining?'stop':busy?'wait-roll':'roll';
  const disabled=busy||remaining?'disabled':'';
  const label=remaining?'Стоп':busy?'Крутим…':full?'Освободить места':low?'Где взять ₽':'Крутить';
  const ticket=tickets&&count===1?`Билет · ${esc(grades[v.shop.freeSpins[0]].label)}+`:tickets?`${tickets} ${icon('gift',14)}`:'';
  const cost=[ticket,charges?`${charges} ${icon('bolt',15)}`:'',units?money(units):''].filter(Boolean).join(' + ')||'Бесплатно';
  const sub=remaining?`Осталось: ${remaining}`:busy||full||low?'':(v.imperial?'Мутация · ':'')+cost;
  const spoken=[tickets&&`билеты: ${tickets}`,charges&&`энергия: ${charges}`,units&&money(units)].filter(Boolean).join(', ')||'бесплатно';
  return `<div class="ug-modes">
      <div role="group" aria-label="Ников за крутку">${[1,2,3,4].map(n=>`<button data-action="count" data-count="${n}" ${disabled}
        aria-pressed="${n===count}" aria-label="×${n}${n>v.shop.multi?n===2?' · За первый этап дерева':' · Открыть в магазине':''}">×${n}${n>v.shop.multi?icon(n===2?'tree':'lock',13):''}</button>`).join('')}</div>
    <button class="ug-side" data-action="auto" ${disabled} aria-description="Автоматическая крутка${prefs.autoSell?'. Автопродажа повторов без свойств до «Редкого» включена и при ручной крутке':''}">${icon('auto',21)}Авто${prefs.autoSell?'<small class="sale-enabled">Продажа вкл.</small>':''}</button>
    <button class="ug-side" data-action="${speed?'speed':'shop-section'}" data-section="energy" data-offer="fast" ${disabled}
      aria-description="Быстрая крутка${speed?'':' · Открыть в магазине'}" ${speed?`aria-pressed="${fast}"`:''}>
      ${icon('fast',21)}<span>Турбо${speed?'':icon('lock',13)}</span>
    </button></div>
    ${prefs.autoSell?`<button class="roll-sale-state" data-action="sale-settings" aria-haspopup="dialog" ${disabled}>${icon('auto',18)}
      <span>Автопродажа повторов<small>Без свойств до «Редкого» включительно</small></span>
      <b>Вкл.</b>${icon('right',15)}</button>`:''}
    <button data-action="${action}" class="roll-main primary" ${action==='wait-roll'?'disabled aria-busy="true"':''} ${action==='roll'&&!full&&!low?`aria-description="Крутить ×${count}, ${spoken}"`:''}>
      <strong>${label}</strong>${sub?`<span class="cost">${sub}</span>`:''}
    </button>`;
}
export const spinCount=v=>Math.min(prefs.count,v.shop.multi);
export function questLine(v) {
  const q=v.quests.find(q=>q.progress>=q.goal&&!q.claimed)||v.quests.find(q=>!q.claimed);
  const line=(action,pic,title,hint,ready=false,id='')=>`<button class="mission ${ready?'ready':''}" data-action="${action}" ${id?`data-id="${esc(id)}"`:''}${action==='roll-goal'?' data-tab="wheel"':''}>
    <span class="task-emblem">${icon(pic,22)}</span>
    <span class="task-summary"><strong>${esc(title)}</strong>${action==='roll-goal'?`<span class="track"><i style="width:${Math.min(q.progress*100/q.goal,100)}%"></i></span><small>Награда · ${money(q.reward)}</small>`:''}</span>
    <span class="task-count">${hint}</span>${icon('right',17)}
  </button>`;
  if(q&&q.progress>=q.goal)return line('claim','gift','Забрать награду',`+${coins(q.reward)}`,true,q.id);
  if(v.tree.ready)return line('tree-open','sparkle',`На этап ${v.tree.stage+1}`,`+${coins(v.tree.reward)}`,true);
  if(v.journal.ready){
    const total=v.journal.badges.reduce((sum,b)=>sum+(b.ready?b.reward:0),0);
    return line('journal','medal','Достижения и титулы',`Забрать ${coins(total)}`,true);
  }
  if(v.orders.ready&&(!q||v.capacity-v.owned.length<=4||v.coins<500)){
    const bonus=Math.max(...v.orders.entries.filter(o=>o.matches.length).map(o=>o.bonus));
    return line('orders','target','Есть заказы',`До ${coins(bonus)}`,true);
  }
  if(!q)return line('journal','medal','Достижения и титулы',`${v.journal.completed} / ${v.journal.badges.length}`);
  return line('roll-goal','target',wheelQuestTitle(q),`${q.progress}/${q.goal}`,false,q.id);
}
export function liveBadge(v,unread=feedUnread(v)) {
  if(!v.online)return '';
  return `<b class="live-badge">${unread?'<i class="live-dot" role="img" aria-label="Есть новые находки"></i>':''}LIVE</b>`;
}
export function guideNote(step,speech,skip=false,pose=['','hello','win','calm'][step]) {
  return `<aside class="fn-note" data-frame="${pose}" aria-label="Саша · шаг ${step} из 3">
    <div class="fn-picture" aria-hidden="true"></div>
    <div class="fn-talk">
      <div class="fn-top"><span class="fn-name">Саша</span>
        <span class="fn-steps" aria-hidden="true">${[1,2,3].map(n=>`<i class="${n<=step?'on':''}"></i>`).join('')}</span>
        ${skip?'<button class="fn-dismiss" data-action="guide-skip" aria-label="Без гида: пропустить обучение">Без гида</button>':''}
      </div>
      <p class="fn-line" ${skip?'id="roll-guide"':''} role="status">${speech}</p>
    </div>
  </aside>`;
}
export function guidePrompt(step,letter='',skip=true) {
  if(step===1)return guideNote(1,'Жми <b>«Крутить»</b>! Первая буква или цифра ника откроет клавишу.',skip);
  return guideNote(2,`Первый знак ника — <strong>«${esc(letter)}»</strong>. Открой клавишу и посмотри, что она даёт.`,skip);
}
export function playPage(v,remaining=0,guide='') {
  const count=Object.values(v.mutationCounts||{}).filter(n=>n>0).length;
  const reward=v.quests.some(q=>!q.claimed && q.progress>=q.goal)||v.tree.ready||v.journal.ready;
  const unread=feedUnread(v);
  return `<section class="play-page${guide?' fn-help':''}" aria-label="Крутки">
    <div class="top-tools">
      <button data-action="mutations" aria-label="Мутации: ${count} из ${mutations.length}">${icon('genome',23)}Мутации</button>
      <button data-action="luck">${icon('leaf',23)}<span>Удача <b id="hud-luck-value">×${luck(v.luck)}</b></span></button>
      <button data-action="feed" aria-haspopup="dialog" aria-label="LIVE · Лента находок"
        ${unread?'aria-description="Есть новые находки"':''}>
        ${icon('signal',23)}${liveBadge(v,unread)||'Лента'}</button>
      <button data-action="roll-bonuses" aria-label="Бонусы, события и улучшения">
        <span>${icon('gift',22)}${reward?'<i class="dot"></i>':''}<b class="ug-earned"></b></span>Бонусы
      </button>
    </div>
    <div id="stage" data-state="${v.last?.length?'result':'idle'}">${reveal(v)}</div>
    ${guide?guidePrompt(guide==='start'?1:2,guide):''}
    ${rollGoal(v)}
    <div class="play-controls">${rollControls(v,remaining,false,guide)}</div>
  </section>`;
}
export const empty = (pic,title,desc,action='',button='')=>`<div class="empty">${art(pic,70)}<h2>${esc(title)}</h2><p>${esc(desc)}</p>
  ${action?`<button class="secondary" data-action="${action}">${button}</button>`:''}</div>`;
export function bonusPage(v,goal=false) {
  const w=v.wheel;
  const ticket=w.ready&&w.day===7;
  return `<section class="subpage wheel-page${goal?' wheel-goal':''}">
    <div class="page-top"><h1>Задания и колесо</h1><button class="quiet" data-action="wheel-info">${icon('info',16)} Призы</button></div>
    <div class="scroll-box">
      <button class="wheel-jump" data-action="wheel-open">
        <i aria-hidden="true"></i><span>Колесо удачи<small>${ticket?'7/7 · Билет 100%':w.ready?'1 бесплатно':`Снова через <time data-until="${w.nextAt}">${countdown(w.nextAt-gameNow())}</time>`}</small></span>${icon('right',18)}
      </button>
      <article class="daily box">
        <div id="wheel-host"></div>
        <div class="daily-details">
          <h2>Колесо удачи</h2>
          <p class="${ticket?'ticket-day':''}">${ticket?'7/7 · Билет на оформление гарантирован':w.ready?'Один бесплатный запуск каждый день':`Следующая попытка · ${w.day%7+1}/7`}</p>
          <div class="days">${Array.from({length:7},(_,i)=>`<span class="${i+1<w.day || (!w.ready&&i+1===w.day)?'passed':w.day===i+1?'today':''}">${i===6?icon('gift',16):i+1}</span>`).join('')}</div>
          <button class="primary wide" data-action="wheel" ${w.ready?'':'disabled'}>${w.ready?icon('dice',20)+' Крутить бесплатно'+(ticket?' · Билет 100%':''):`Снова через <time data-until="${w.nextAt}">${countdown(w.nextAt-gameNow())}</time>`}</button>
          ${w.lastPrize?'<button class="text-btn" data-action="last-prize">Последний приз</button>':''}
        </div>
      </article>
      <div class="section-title" id="tasks"><h2>Задания у колеса</h2><small>Сброс в 00:00 UTC</small></div>
      ${v.quests.map(q=>`<article class="quest box" data-task="${esc(q.id)}">
        <div class="quest-left"><small>${q.weekly?'На неделю':'На сегодня'} · ${Math.min(q.goal,q.progress)}/${q.goal}</small><strong>${esc(wheelQuestTitle(q))}</strong>
        <span class="track"><i style="width:${Math.min(100,q.progress/q.goal*100)}%"></i></span></div>
        ${q.claimed?`<span class="quest-paid"><small>${icon('check',14)}Получено</small>${coins(q.reward)}</span>`:
          `<button data-action="claim" data-id="${esc(q.id)}" ${q.progress<q.goal?'disabled':''}><small>${q.progress<q.goal?'Награда':'Забрать'}</small>${coins(q.reward)}</button>`}</article>`).join('')}
      <button class="insight" data-action="journal">${icon('medal',20)} Достижения и титулы <small>${v.journal.ready?`Забрать · ${v.journal.ready}`:v.journal.completed+' / '+v.journal.badges.length}</small>${icon('right',16)}</button>
      <button class="insight" data-action="orders">${icon('target',20)} Заказы <small>${v.orders.ready?`Доступно · ${v.orders.ready}`:'Условия'}</small>${icon('right',16)}</button>
    </div>
  </section>`;
}

// В заданиях у колеса и в журнале reward хранится в старых единицах.
// Сезон уже возвращает рубли и XP с учётом ограничения уровня.
function rollGoal(v) {
  const goals=[];
  function add(q,tab,period) {
    if(q.claimed || !Number.isSafeInteger(q.goal) || q.goal<=0 ||
       !Number.isSafeInteger(q.progress) || q.progress<0)return;
    const progress=Math.min(q.progress,q.goal);
    const left=q.goal-progress;
    if(tab!=='wheel' && Boolean(q.ready)!==(left===0))return;
    const seasonal=tab!=='wheel' && tab!=='journal';
    const amount=seasonal?q.cash:q.reward;
    if(!Number.isSafeInteger(amount) || amount<=0)return;
    goals.push({q,tab,period,progress,left,seasonal});
  }
  for(const q of v.quests){
    if(q.id==='rolls' || q.id==='week')add(q,'wheel',q.weekly?'за неделю':'за сегодня');
  }
  for(const [tab,period] of [['day','за сегодня'],['week','за неделю'],['badges','за всё время']]){
    for(const q of v.season.missions?.[tab]??[])if(q.stat==='rolls')add(q,tab,period);
  }
  for(const q of v.journal.badges??[])if(/^roll\d+$/.test(q.id))add(q,'journal','за всё время');

  // При равном остатке сохраняем порядок: задания, затем достижения.
  const next=goals.sort((a,b)=>a.left-b.left)[0];
  if(!next)return '';
  const {q,tab,period,progress,left,seasonal}=next;
  const amount=seasonal?rub(q.cash):money(q.reward);
  const ready=left===0;
  const title=tab==='wheel'?'Задания и колесо':tab==='journal'?'Журнал достижений':'Задания';
  const daily=tab==='wheel'&&q.id==='rolls';
  const goal=daily?`Получи ${q.goal} ника за крутки`:q.title;
  const description=`Задание на крутки ${period}: ${progress} из ${q.goal}. ${ready?'Выполнено. ':''}${q.xp>0?`Также +${q.xp} XP. `:''}Открыть «${title}»: ${goal}`;
  return `<button type="button" class="ug-rhythm${ready?' is-ready':''}" data-action="roll-goal"
    data-tab="${tab}" data-id="${esc(q.id)}" aria-description="${esc(description)}"${tab==='journal'?' aria-haspopup="dialog"':''}>
    ${icon(ready?'check':tab==='journal'||tab==='badges'?'medal':'target',18)}
    <span>${ready?'К награде':'Задание:'}</span>${daily?`<small>${ready?goal:`${q.goal} ника`}</small>`:''} <b>${progress}/${q.goal}</b>
    <span class="ug-rhythm-track" aria-hidden="true"><i style="width:${100*progress/q.goal}%"></i></span>
    <strong>+${amount}</strong>${icon('right',16)}
  </button>`;
}

