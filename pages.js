import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown } from './icons.js';
import { rarity } from './motion.js';
import { prefs } from './local.js';

export function header(v) {
  const cost=(v.coins/100).toLocaleString('ru-RU',{minimumFractionDigits:2});
  return `<div class="brand"><img src="assets/mark.webp" width="36" height="36" alt="">Юзерограм</div>
    <div class="counters">
      <button class="stat balance" data-action="balance" aria-label="Баланс ${cost}">${art('coin',23)}<b>${cost}</b></button>
      <button class="stat luck" data-action="luck" aria-label="Удача ×${luck(v.luck)}">${art('clover',22)}<b>×${luck(v.luck)}</b></button>
      <button class="stat capacity" data-action="storage" aria-label="Коллекция ${v.owned.length} из ${v.capacity}">${art('case',22)}<b>${v.owned.length}<em>/${v.capacity}</em></b></button>
    </div>
    <button class="avatar" data-action="profile" aria-label="Профиль и настройки">${art('avatar',42)}<i>${icon('settings',11)}</i></button>`;
}
export function nav(page,v) {
  const dot=v.wheel.ready||v.quests.some(q=>!q.claimed && q.progress>=q.goal);
  return [['roll','dice','Крутка'],['names','cards','Ники'],['market','market','Рынок'],['bonus','gift','Бонусы']].map(([key,id,label])=>
    `<button data-page="${key}" ${page===key?'aria-current="page"':''}><span>${icon(id,24)}${key==='bonus'&&dot?'<i class="dot"></i>':''}</span>${label}</button>`).join('');
}
export function soundIcon() {
  return `<button class="quiet speaker" data-action="sound" aria-label="${prefs.sound?'Выключить':'Включить'} звук" aria-pressed="${prefs.sound}">${icon(prefs.sound?'sound':'mute',20)}</button>`;
}
export function nameBadge(item) {
  if(item.closed)return `<span class="edition">Выпуск закрыт</span>`;
  return item.edition===1 ? `<span class="seal">${icon('medal',14)}Оригинал</span>` : `<span class="edition">Выпуск №${item.edition}</span>`;
}
export function handle(item) {
  return `<span class="nickname"><span>@</span>${esc(item.name)}</span>`;
}
export function itemAttrs(item) {
  return `data-name="${esc(item.name)}" data-edition="${item.edition}"`;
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
      <img class="emblem" width="280" height="280" alt="" draggable="false" src="assets/orbit.webp">
      <i class="glint" style="--gx:41%;--gy:15%;--gs:18px;--delay:-1s"></i>
    </div>
    <div class="welcome"><h1>Найди свой первый ник</h1><p>Чем короче ник, тем он ценнее</p></div>
  </div>`;
}
export function luckAfter(v,item){
  const other=v.owned.filter(a=>a.equipped&&a.name!==item.name);
  const replace=other.length>=v.slots?Math.min(...other.map(a=>a.luck)):0;
  const base=v.wheel.boostUntil>Date.now()?1.2:1;
  const total=base+other.reduce((sum,a)=>sum+a.luck,0)+(item.equipped?0:item.luck-replace);
  return Math.min(1.5,Math.round(total*100)/100);
}
function singleResult(item,v) {
  const r=rarity(item);
  const next=luckAfter(v,item);
  const holding=item.mine && !item.listed;
  const chance= item.probability>0 && item.probability<=.05 ? `1 из ${Math.round(1/item.probability).toLocaleString('ru-RU')}`:percent(item.probability);
  const help = prefs.hints && v.rolls===1 ? 'Нажми на ник, чтобы увидеть его историю':'';
  return `<section class="result" style="--rarity:${r.color}">
    <div class="rarity"><span></span>${esc(r.label)}</div>
    <button class="name-focus" data-action="detail" ${itemAttrs(item)}>${handle(item)}</button>
    <div class="name-meta">${nameBadge(item)}<small>${lengthText(item.name.length)}</small><button data-action="odds" aria-label="Шанс длины">${chance}</button></div>
    ${help?`<button class="tip" data-action="no-hints"><span>${help}</span><span>История — по нажатию на ник</span> ${icon('close',13)}</button>`:''}
    <div class="result-actions">${holding?`
      <button data-action="equip" ${itemAttrs(item)} aria-label="${item.equipped?'Снять':'В слот'}, удача ×${luck(v.luck)} → ×${luck(next)}">${item.equipped?icon('check',18):art('clover',17)}${item.equipped?'Снять':'В слот'} <small class="${next<v.luck?'decrease':''}">→ ×${luck(next)}</small></button>
      <button data-action="sell" ${itemAttrs(item)}>${icon('tag',17)}Продать ${coins(item.price,15)}</button>`:
      `<button class="wide" data-action="detail" ${itemAttrs(item)}>${icon(item.listed?'market':'check',17)}${item.listed?'На рынке · '+money(item.ask):item.closed?'Сдано игре · +'+money(item.price):'Продано игроку'} ${icon('right',16)}</button>`}
    </div>
  </section>`;
}
function multiResult(items) {
  return `<div class="series-results">${items.map(item => `<button style="--rarity:${rarity(item).color}" data-action="detail" ${itemAttrs(item)}>
    ${handle(item)}${item.edition===1&&!item.closed?icon('medal',16):''}<small>${item.listed?'На рынке':item.mine?coins(item.price,16):item.closed?'Сдано':'Продано'}</small>${icon('right',16)}
  </button>`).join('')}</div>`;
}
export const reveal = (v,items=v.last) => items?.length>1 ? multiResult(items) : items?.length?singleResult(items[0],v):initial();
export function demoResult(item,index){
  const r=rarity(item);
  return `<section class="result" style="--rarity:${r.color}">
    <div class="rarity"><span></span>Пример ${index+1} · ${r.label}</div>
    <div class="name-focus">${handle(item)}</div>
    <div class="name-meta"><small>${lengthText(item.name.length)}</small><small>${esc(item.traits[0]||'')}</small></div>
    <div class="result-actions"><button data-action="sample" data-variant="${index}">${icon('auto',17)}Повторить</button>
    <button data-action="home">${icon('dice',18)}В игру</button></div>
  </section>`;
}
export function rollControls(v,remaining,busy=false) {
  const count=prefs.count;
  const full=v.owned.length+count>v.capacity;
  const free=count===1&&v.coins<100&&v.freeAt<=Date.now();
  const low=v.coins<100*count&&!free;
  const label=full?'Освободить места':low?'Пополнить баланс':free?'Крутить бесплатно':'Крутить';
  const busyText=remaining>0?'Стоп':'Крутим';
  const active=busy||remaining>0;
  return `<button data-action="mode" class="control mode" ${busy?'disabled':''} aria-label="Режим крутки"><b>×${count}</b>${icon('down',15)}</button>
    <button data-action="${remaining>0?'stop':'roll'}" class="roll-main primary ${busy?'waiting':''}" ${busy&&remaining<=0?'disabled':''}>
      ${active?(remaining>0?icon('stop',20):`<span class="shuttle"></span>`):icon(full?'cards':low?'gift':'dice',25)}
      <strong>${active?busyText:label}</strong>
      ${active?(remaining>0?`<span class="cost">${remaining}</span>`:''):(full||low||free?'':`<span class="cost">${coins(100*count,20)}</span>`)}
    </button>
    <button data-action="${remaining>0?'stop':'auto'}" class="control auto ${remaining?'enabled':''}" ${busy&&remaining<=0?'disabled':''} aria-label="${remaining?'Остановить серию':'Автокрутка'}">${icon(remaining?'stop':'auto',24)}</button>`;
}
export function questLine(v) {
  const q = v.quests.find(q=>q.progress>=q.goal&&!q.claimed) || v.quests.find(q=>!q.claimed);
  if(!q) return `<button class="mission complete" data-action="quests">${icon('check')}Задания выполнены ${icon('right',16)}</button>`;
  const complete=q.progress>=q.goal;
  return `<button class="mission" data-action="quests">
    <span class="task-emblem">${icon(complete?'gift':'target',22)}</span>
    <span class="task-summary"><strong>${esc(q.title)}</strong><span class="track"><i style="width:${Math.min(q.progress*100/q.goal,100)}%"></i></span></span>
    <span class="task-count">${complete?'Забрать':`${q.progress} / ${q.goal}`}</span>
    ${icon('right',17)}
  </button>`;
}
export function playPage(v,remaining=0) {
  return `<section class="play-page">
    <div class="console">
      <div class="galaxy" aria-hidden="true">${stars()}</div>
      <div class="top-tools"><button class="quiet odds" data-action="odds">${icon('chart',17)} Шансы</button>${soundIcon()}</div>
      <div id="stage" data-state="${v.last?.length?'result':'idle'}">${reveal(v)}</div>
      <div class="play-controls">${rollControls(v,remaining)}</div>
    </div>${questLine(v)}</section>`;
}
export const empty = (pic,title,desc,action='',button='')=>`<div class="empty">${art(pic,70)}<h2>${esc(title)}</h2><p>${esc(desc)}</p>
  ${action?`<button class="secondary" data-action="${action}">${button}</button>`:''}</div>`;
const filters = (data,market) => `<div class="filters">
  <label class="search">${icon('search',18)}<input type="search" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="24" placeholder="Поиск ника" aria-label="Поиск ника" id="search" value="${esc(data.query)}"></label>
  <button class="filter-toggle ${data.length||data.original||data.sort!=='new'||data.trait||data.maximum||data.minimum?'on':''}" data-action="filters" aria-label="Фильтры">${icon('settings')}</button>
</div><div class="segments">${(market?['Все лоты','Мои лоты']:['Владею','Находки','Избранное']).map((tab,i)=>`<button ${i===data.tab?'class="chosen"':''} data-action="tab" data-index="${i}">${tab}</button>`).join('')}</div>`;
export function listItems(v,market,f,selected) {
  const q=f.query.trim().toLowerCase().replace(/^@/,'');
  const list=market?v.market:f.tab===1?v.history:v.owned;
  let visible=list.filter(i=>i.name.includes(q) && (!f.original||i.edition===1) && (!f.length || f.length===i.name.length) &&
    (!market || ((!f.maximum||i.ask<=f.maximum) && i.ask>=f.minimum)) &&
    (!f.trait||i.traits.includes(f.trait)) && (market?f.tab===0||i.mine:f.tab!==2||i.favorite));
  if (f.sort==='short') visible.sort((a,b)=>a.name.length-b.name.length);
  const val=i=>market?i.ask:i.price;
  if(f.sort==='high') visible.sort((a,b)=>val(b)-val(a));
  if(f.sort==='low') visible.sort((a,b)=>val(a)-val(b));
  if(f.sort==='luck') visible.sort((a,b)=>b.luck-a.luck);
  const hasFilters=q||f.length||f.trait||f.original||f.maximum||f.minimum;
  if(!visible.length) {
    if(hasFilters)return empty('case','Ничего не найдено','Попробуй изменить фильтры или запрос.','clear-filters','Сбросить фильтры');
    if(market)return empty('case',f.tab?'Пока нет твоих лотов':'Лотов пока нет','Выставить ник можно из коллекции.','storage','В коллекцию');
    if(f.tab===2)return empty('case','Нет избранных ников','Отметь ник звёздочкой в его карточке.');
    return empty('case','Здесь будут твои ники','Первая находка сохранится автоматически.','home','К первой крутке');
  }
  const html=visible.slice(0,f.limit).map(item=>{
    const r=rarity(item), active=selected?.has(item.name);
    const meta=market?esc(item.owner):(item.listed?'На рынке':item.equipped?'В слоте':item.closed?'Выпуск закрыт':!item.mine?'Продано':esc(r.label));
    return `<button class="item-row ${active?'selected':''}" data-action="${selected?'select-item':market?'lot':'detail'}" ${itemAttrs(item)} style="--rarity:${r.color}">
      <div class="item-main">
        <div>${handle(item)}${item.favorite&&!market?icon('star',15):''}${item.edition===1&&!item.closed?icon('medal',17):''}</div>
        <small>${meta}<em>·</em>${lengthText(item.name.length)}${item.equipped&&item.mine?'':'<em>·</em>+'+luck(item.luck)}</small>
      </div>
      <span class="list-price">${coins(val(item))}</span>
      ${selected?`<i class="square">${active?icon('check',16):''}</i>`:icon('right',16)}
    </button>`;
  }).join('');
  return html+(visible.length>f.limit?`<button class="secondary wide" data-action="more">Показать ещё</button>`:'');
}
export function listPage(v,market,f,selected) {
  return `<section class="subpage">
    <div class="page-top"><h1>${market?'Рынок':'Мои ники'}</h1>
    ${market?'<button class="quiet" data-action="sell-start">+ Мой лот</button>':`<button class="quiet" data-action="select" ${!v.owned.length?'disabled':''}>${selected?'Отмена':'Выбрать'}</button>`}
    </div>
    ${market?'<button data-action="market-help" class="annotation">'+icon('info',15)+' Тестовый рынок на этом устройстве</button>':
      `<button data-action="luck" class="annotation">${art('clover',18)}Слоты ${v.owned.filter(i=>i.equipped).length}/${v.slots} <em>·</em> Удача ×${luck(v.luck)} ${icon('right',15)}</button>`}
    ${filters(f,market)}
    <div class="list scroll-box" id="items">${listItems(v,market,f,selected)}</div>
    ${selected?'<div class="multi-footer"></div>':''}
  </section>`;
}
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
          <button class="primary wide" data-action="wheel" ${w.ready?'':`disabled data-until="${w.nextAt}"`}>${w.ready?icon('dice',21)+' Крутить бесплатно':countdown(w.nextAt-Date.now())}</button>
          ${w.lastPrize?'<button class="text-btn" data-action="last-prize">Последний приз</button>':''}
        </div>
      </article>
      <div class="section-title" id="tasks"><h2>Задания</h2><small>Сброс в 00:00 UTC</small></div>
      ${v.quests.map(q=>`<article class="quest box">
        <div class="quest-left"><small>${q.weekly?'На неделю':'На сегодня'} · ${Math.min(q.goal,q.progress)}/${q.goal}</small><strong>${esc(q.title)}</strong>
        <span class="track"><i style="width:${Math.min(100,q.progress/q.goal*100)}%"></i></span></div>
        <button data-action="claim" data-id="${esc(q.id)}" ${q.claimed||q.progress<q.goal?'disabled':''}>${q.claimed?icon('check'):coins(q.reward)}${q.progress>=q.goal&&!q.claimed?'<small>Забрать</small>':''}</button></article>`).join('')}
    </div>
  </section>`;
}
