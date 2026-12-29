import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown } from './icons.js';
import { sampleSeal } from './spectacle.js';
import { prefs, gameNow, newsUnread } from './local.js';
import { balance, rub } from './currency.js';
import { avatar } from './game-art.js';
import { grades, gradeOf, designRates } from './editions.js';
import { card } from './cards.js';
import { mutationOf } from './mutations.js';
import { mutationArt, mutationBadge } from './mutation-art.js';
import { isDiscovery } from './discovery.js';
import { spinCost } from './energy.js';
import { quickSale } from './catalog.js';

export function luckDeadline(v,now=gameNow()){
  const wheel=v.wheel.boostUntil;
  const store=v.shop.luckUntil;
  const cap=150+v.tree.bonuses.cap;
  const base=100+v.tree.bonuses.luck+v.owned.reduce((n,i)=>n+(i.equipped?Math.round(i.luck*100):0),0);
  const changes=[store,wheel>now&&base<cap?wheel:0].filter(t=>t>now);
  return changes.length?Math.min(...changes):0;
}
export function header(v) {
  const {count,max,nextAt}=v.energy;
  const amount=balance(v),cost=rub(amount);
  const short=amount>=1e7?amount.toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1})+' ₽':cost;
  const now=gameNow(),boosted=luckDeadline(v,now);
  const timer=t=>`<time data-until="${t}">${countdown(t-now)}</time>`;
  return `<button class="avatar ug-profile${v.online?' online':''}" data-action="profile" aria-label="Профиль и настройки" ${newsUnread()?'aria-description="Есть новости игры"':''}>
      <span class="hud-portrait">${v.shop.frame?avatar(v.label,v.shop.frame,36):art('avatar',36)}<i>${icon('settings',10)}</i></span>
      <span class="hud-player"><b dir="auto">${esc(v.label)}</b><small>Профиль</small></span>
    </button>
    <div class="counters">
      <button class="stat capacity ug-capacity${v.capacity-v.owned.length<=4?' nearly-full':''}${v.capacity>=1000?' large':''}" data-action="storage" aria-label="Коллекция ${v.owned.length} из ${v.capacity}">
        ${icon('cards',17)}<b>${v.owned.length}<em>/${v.capacity}</em></b>
      </button>
      <button class="stat luck" data-action="luck" aria-label="Удача ×${luck(v.luck)}${boosted?', изменится через '+countdown(boosted-now):''}">
        <span><b>${art('clover',16)}×${luck(v.luck)}</b>${boosted?`<small>${timer(boosted)}</small>`:''}</span>
      </button>
      <button class="stat balance ug-wallet${short.length>9?' large':''}" data-action="balance" aria-label="Баланс ${cost}, энергия ${count} из ${max}" title="${cost}">
        <span><b>${short}</b><small>${icon('bolt',13)}${count}/${max} ${nextAt?timer(nextAt):''}</small></span>
      </button>
    </div>`;
}
export function nav(page,v) {
  const dot=v.season.ready||v.wheel.ready||v.journal.ready||v.quests.some(q=>!q.claimed && q.progress>=q.goal);
  const active=({market:'names',wheel:'bonus',tree:'bonus'})[page]||page;
  return [['roll','dice','Крутка'],['names','cards','Ники'],['bonus','gift','Задания',dot],
    ['community','people','Сообщество',v.community.claims.length>0||v.network.ready>0],['shop','bag','Магазин']].map(([key,id,label,indicator])=>
    `<button data-page="${key}" ${active===key?'aria-current="page"':''}><span>${icon(id,24)}${indicator?'<i class="dot"></i>':''}</span>${label}</button>`).join('');
}
export function soundIcon() {
  return `<button class="quiet speaker" data-action="sound" aria-label="${prefs.sound?'Выключить':'Включить'} звук" aria-pressed="${prefs.sound}">${icon(prefs.sound?'sound':'mute',20)}</button>`;
}
export function dustButton(v) {
  const n=v.tree.dust;
  const amount=n>=1e6?n.toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1}):
    n>=10000?(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})+'к':n;
  return `<button class="quiet dust-quick" data-action="tree-open" aria-label="Звёздная пыль: ${n}. Дерево улучшений">${icon('sparkle',17)}${amount}</button>`;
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
    (item.design?` data-design="${esc(item.design)}"`:'')+
    (mutationOf(item)?` data-mutation="${item.mutation}"`:'');
}
function stars() {
  const vals = [[15,19,4],[32,20,7],[66,14,4],[85,30,3],[25,51,5],[73,61,6],[12,64,3],[55,17,3],[78,37,8],[42,62,4],[21,32,8],[59,42,5]];
  return vals.map(([x,y,r],i)=>`<i class="glint" style="--gx:${x}%;--gy:${y}%;--gs:${r}px;--delay:-${i*.45}s"></i>`).join('');
}
function initial() {
  return `<div class="hero">
    <div class="figure" aria-hidden="true">
      <div class="beam"></div>
      <div class="orbit"><i></i><i></i><i></i></div>
      <i class="key k1">a</i><i class="key k2">7</i><i class="key k3">x</i>
      <img class="emblem" width="280" height="280" alt="" draggable="false" src="assets/orbit.webp?v=2.4.0">
      <i class="glint" style="--gx:27%;--gy:16%;--delay:-1s"></i>
      <i class="glint" style="--gx:71%;--gy:69%;--delay:-3s"></i>
    </div>
    <div class="welcome"><h1>Найди свой первый ник</h1><p>Лови короткие ники и английские слова</p></div>
  </div>`;
}
export function luckAfter(v,item){
  const other=v.owned.filter(a=>a.equipped&&a.name!==item.name);
  const replace=other.length>=v.slots?Math.min(...other.map(a=>a.luck)):0;
  const base=(v.wheel.boostUntil>gameNow()?1.2:1)+v.tree.bonuses.luck/100;
  const total=base+other.reduce((sum,a)=>sum+a.luck,0)+(item.equipped?0:item.luck-replace);
  return Math.min((150+v.tree.bonuses.cap)/100,Math.round(total*100)/100)*(v.shop?.luck||1);
}
export const closedLabel=i=>i.paidToMe?'Сдано игре · +'+money(i.price):'Выпуск закрыт';
function resultTitle(item,grade,mutation) {
  if(mutation)return `<button class="rarity ug-mutation-title" data-action="mutations" data-id="${mutation.id}">
    ${icon('sparkle',16)} Мутация · шанс ${percent(mutation.chance)} ${icon('right',14)}</button>`;
  const design=Object.hasOwn(designRates,item.design)?designRates[item.design]:0;
  const note=design?` · Выкуп ×${design}`:item.word?` · ${esc(item.word.label)} слово`:'';
  return `<button class="rarity" data-action="rarities">${icon('gem',16)}${esc(grade.label)}${note}${icon('right',14)}</button>`;
}
function singleResult(item,v) {
  const grade=grades[gradeOf(item)], next=luckAfter(v,item);
  const mutation=mutationOf(item), special=isDiscovery(item);
  const holding=item.mine&&!item.listed;
  const chance=item.source==='builder'?'Свой ник':item.source==='reroll'?'Перекрутка':
    item.probability>0&&item.probability<=.05?`1 из ${Math.round(1/item.probability).toLocaleString('ru-RU')}`:percent(item.probability);
  const help=prefs.hints&&v.rolls===1&&holding;
  const value=quickSale(item);
  const attrs=itemAttrs(item);
  const source=item.source==='builder'||item.source==='reroll';
  return `<section class="result ug-result${special?' ug-find':''}" style="--rarity:${grade.color};--aura:${mutation?.color||grade.color}">
    ${special?resultTitle(item,grade,mutation):''}
    <button class="name-focus" data-action="detail" ${attrs}
      aria-label="Открыть @${esc(item.name)} · ${esc(grade.label)}${mutation?' · Мутация: '+esc(mutation.label):''}">
      ${card(item)}
    </button>
    <div class="name-meta">${nameBadge(item)}<small>${lengthText(item.name.length)}</small><button data-action="odds" aria-label="Шансы и цены · ${source?'':'шанс длины '}${chance}">${source?'':icon('chart',14)}${chance}</button></div>
    ${help?`<button class="tip" data-action="no-hints"><span>Нажми на ник, чтобы увидеть его историю</span><span>История — по нажатию на ник</span> ${icon('close',13)}</button>`:''}
    <div class="result-actions ug-actions">${holding?`
      <button data-action="equip" ${attrs} aria-label="${item.equipped?'Снять':'В слот'}, удача ×${luck(v.luck)} → ×${luck(next)}">${item.equipped?icon('check',18):art('clover',17)}${item.equipped?'Снять':'В слот'} <small class="${next<v.luck?'decrease':''}">→ ×${luck(next)}</small></button>
      <button data-action="${value?'quick-sale':'sell'}" ${attrs}>${value?'Продать сразу':'Продать'} ${coins(item.price)}</button>`:
      `<button class="wide ug-receipt" data-action="detail" ${attrs}>${icon(item.listed?'market':'check',17)}${item.listed?'На рынке · '+money(item.ask):item.closed?closedLabel(item):'Продано игроку'} ${icon('right',16)}</button>`}
    </div>
  </section>`;
}
function multiResult(items) {
  const total=items.reduce((sum,i)=>sum+(i.paidToMe?i.price:0),0);
  return `<div class="series-results ug-series">${items.map(i=>{
    const grade=grades[gradeOf(i)], mutation=mutationOf(i);
    return `<button class="ug-series-row${isDiscovery(i)?' ug-find':''}" style="--rarity:${grade.color};--aura:${mutation?.color||grade.color}" data-action="detail" ${itemAttrs(i)}>
      ${mutationArt(i)}<span class="ug-series-name">${handle(i)}
        <span class="ug-series-caption">${mutation?mutationBadge(i):esc(i.design||grade.label)}
          ${i.word?icon('sparkle',13):''}${i.edition===1&&!i.closed?icon('medal',13):''}
        </span>
      </span>
      <small>${i.listed?'На рынке':i.mine?coins(i.price):i.closed?(i.paidToMe?`<span class="settled">Сдано игре · </span>+${money(i.price)}`:'Выпуск закрыт'):'Продано'}</small>${icon('right',16)}
    </button>`;
  }).join('')}
  ${total?`<button class="ug-receipt" data-action="series">Сдано в серии · +${money(total)} ${icon('right',14)}</button>`:''}</div>`;
}
export const reveal=(v,items=v.last)=>items?.length>1?multiResult(items):items?.length?singleResult(items[0],v):initial();
export function demoResult(item,index){
  const grade=grades[gradeOf(item)],mutation=mutationOf(item),special=isDiscovery(item);
  const title=mutation?.label || item.design || (item.word?item.word.label+' слово':grade.label);
  return `<section class="result ug-result uf-demo${special?' ug-find':''}" style="--rarity:${grade.color};--aura:${mutation?.color||grade.color}">
    ${special?`<div class="rarity">${sampleSeal(item)}${esc(title)}</div>`:''}
    <div class="name-focus">${card(item,{sample:true})}</div>
    <div class="name-meta"><small>Пример · ${lengthText(item.name.length)}</small></div>
    <div class="result-actions ug-actions"><button data-action="sample" data-variant="${index}">${icon('auto',17)}Повторить</button>
    <button data-action="home">${icon('dice',18)}В игру</button></div>
  </section>`;
}
export function rollControls(v,remaining,busy=false) {
  const count=spinCount(v);
  const full=v.owned.length+count>v.capacity;
  const {charges,units,tickets}=spinCost(v,count,gameNow());
  const low=v.coins<units;
  const label=full?'Освободить места':low?'Где взять ₽':'Крутить';
  const parts=[tickets?`${tickets} ${icon('gift',16)}`:'',charges?`${charges} ${icon('bolt',16)}`:'',units?money(units):''].filter(Boolean);
  const cost=parts.join(' + ')||'Бесплатно';
  const spoken=[tickets&&`гарантированных выпусков: ${tickets}`,charges&&`энергия: ${charges}`,units&&money(units)].filter(Boolean).join(', ')||'бесплатно';
  const busyText=remaining>0?'Стоп':'Крутим';
  const active=busy||remaining>0;
  const complex=parts.length>1||units||!parts.length;
  return `<button data-action="mode" class="control mode" ${busy?'disabled':''} aria-label="Режим крутки ×${count}"><b>×${count}</b>${icon('down',15)}</button>
    <button data-action="${remaining>0?'stop':'roll'}" class="roll-main primary${busy?' waiting':''}${complex&&!active&&!full&&!low?' long-cost':''}" ${!active&&!full&&!low?`aria-label="Крутить ×${count}, ${spoken}"`:''} ${busy&&remaining<=0?'disabled':''}>
      ${active?(remaining>0?icon('stop',20):''):icon(full?'cards':low?'gift':v.imperial?'crown':'dice',25)}
      <strong>${active?busyText:label}</strong>
      ${active?(remaining>0?`<span class="cost">${remaining}</span>`:''):(full||low?'':`<span class="cost">${cost}</span>`)}
    </button>
    <button data-action="${remaining>0?'stop':'auto'}" class="control auto${remaining?' enabled':''}" ${busy&&remaining<=0?'disabled':''} aria-label="${remaining?'Остановить серию':'Автокрутка'}">${icon(remaining?'stop':'auto',24)}</button>`;
}
export const spinCount=v=>Math.min(prefs.count,v.shop.multi);
export function questLine(v) {
  const q=v.quests.find(q=>q.progress>=q.goal&&!q.claimed)||v.quests.find(q=>!q.claimed);
  const line=(action,pic,title,hint,ready=false,id='')=>`<button class="mission ${ready?'ready':''}" data-action="${action}" ${id?`data-id="${esc(id)}"`:''}>
    <span class="task-emblem">${icon(pic,22)}</span>
    <span class="task-summary"><strong>${esc(title)}</strong>${action==='quests'?`<span class="track"><i style="width:${Math.min(q.progress*100/q.goal,100)}%"></i></span>`:''}</span>
    <span class="task-count">${hint}</span>${icon('right',17)}
  </button>`;
  if(q&&q.progress>=q.goal)return line('claim','gift','Забрать награду',`+${coins(q.reward)}`,true,q.id);
  if(v.tree.ready)return line('tree-open','sparkle',`На этап ${v.tree.stage+1}`,`+${coins(v.tree.reward)}`,true);
  if(v.journal.ready){
    const total=v.journal.badges.reduce((sum,b)=>sum+(b.ready?b.reward:0),0);
    return line('journal','medal','Достижения',`Забрать ${coins(total)}`,true);
  }
  if(v.orders.ready&&(!q||v.capacity-v.owned.length<=4||v.coins<500)){
    const bonus=Math.max(...v.orders.entries.filter(o=>o.matches.length).map(o=>o.bonus));
    return line('orders','target','Есть заказы',`До ${coins(bonus)}`,true);
  }
  if(!q)return line('journal','medal','Достижения',`${v.journal.completed} / ${v.journal.badges.length}`);
  const shortTitle={repeat:'Найди двойной знак',week:'30 круток за неделю'}[q.id]||q.title;
  return line('quests','target',shortTitle,`${q.progress} / ${q.goal}`);
}
export function playPage(v,remaining=0) {
  const fast=v.shop.fastUntil>gameNow();
  const latest=v.online&&v.community.feed[0];
  const guarantee=v.imperial?'Imperial Edition · ×10':v.shop.freeSpins.length?`Бонус дня · ${grades[v.shop.freeSpins[0]].label}+`:'';
  const feed=latest?`<div class="ug-feed"><button data-action="feed"><b>LIVE</b><span dir="auto">${esc(latest.label)}</span><bdi dir="ltr">@${esc(latest.name)}</bdi><strong>${money(latest.price)}</strong>${icon('right',15)}</button></div>`:'';
  return `<section class="play-page">
    <div class="console">
      <div class="galaxy" aria-hidden="true">${stars()}</div>
      <div class="top-tools">
        <button class="quiet odds" data-action="odds" aria-label="Шансы">${icon('chart',17)} Шансы</button>
        <button class="quiet rating-quick" data-action="rankings" aria-label="Топ игроков">${icon('crown',17)}<span>Топ</span></button>
        ${dustButton(v)}
        ${fast?`<button class="quiet fast-quick" data-action="fast-mode" aria-label="Быстрая крутка" aria-pressed="${prefs.fast}">${icon('fast',19)}</button>`:''}
        ${soundIcon()}
      </div>
      <div id="stage" data-state="${v.last?.length?'result':'idle'}">${reveal(v)}</div>
      ${guarantee?`<button class="guarantee" data-action="mode" aria-label="${esc(guarantee)}">${icon(v.imperial?'crown':'gift',14)}<span>${esc(guarantee)}</span><small>${v.imperial?'×10':`+${v.shop.freeSpins.length}`}</small></button>`:''}
      <div class="play-controls">${rollControls(v,remaining)}</div>
    </div>
    <div class="roll-footer">${questLine(v)}${feed}</div>
  </section>`;
}
export const empty = (pic,title,desc,action='',button='')=>`<div class="empty">${art(pic,70)}<h2>${esc(title)}</h2><p>${esc(desc)}</p>
  ${action?`<button class="secondary" data-action="${action}">${button}</button>`:''}</div>`;
export function bonusPage(v) {
  const w=v.wheel;
  return `<section class="subpage">
    <div class="page-top"><h1>Бонусы</h1><button class="quiet" data-action="wheel-info">${icon('info',16)} Призы</button></div>
    <div class="scroll-box">
      <article class="daily box">
        <div id="wheel-host"></div>
        <div class="daily-details">
          <h2>Колесо удачи</h2>
          <p>${w.ready?'Один бесплатный запуск каждый день':'Следующая попытка через'}</p>
          <div class="days">${Array.from({length:7},(_,i)=>`<span class="${i+1<w.day || (!w.ready&&i+1===w.day)?'passed':w.day===i+1?'today':''}">${i===6?icon('gift',16):i+1}</span>`).join('')}</div>
          <button class="primary wide" data-action="wheel" ${w.ready?'':`disabled data-until="${w.nextAt}"`}>${w.ready?icon('dice',21)+' Крутить бесплатно':countdown(w.nextAt-gameNow())}</button>
          ${w.lastPrize?'<button class="text-btn" data-action="last-prize">Последний приз</button>':''}
        </div>
      </article>
      <div class="section-title" id="tasks"><h2>Задания</h2><small>Сброс в 00:00 UTC</small></div>
      <button class="insight" data-action="journal">${icon('medal',20)} Достижения <small>${v.journal.ready?`Забрать · ${v.journal.ready}`:v.journal.completed+' / '+v.journal.badges.length}</small>${icon('right',16)}</button>
      <button class="insight" data-action="orders">${icon('target',20)} Заказы <small>${v.orders.ready?`Доступно · ${v.orders.ready}`:'Условия'}</small>${icon('right',16)}</button>
      ${v.quests.map(q=>`<article class="quest box">
        <div class="quest-left"><small>${q.weekly?'На неделю':'На сегодня'} · ${Math.min(q.goal,q.progress)}/${q.goal}</small><strong>${esc(q.title)}</strong>
        <span class="track"><i style="width:${Math.min(100,q.progress/q.goal*100)}%"></i></span></div>
        <button data-action="claim" data-id="${esc(q.id)}" ${q.claimed||q.progress<q.goal?'disabled':''}>${q.claimed?icon('check'):coins(q.reward)}${q.progress>=q.goal&&!q.claimed?'<small>Забрать</small>':''}</button></article>`).join('')}
    </div>
  </section>`;
}
