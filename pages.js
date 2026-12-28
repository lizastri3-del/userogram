import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown } from './icons.js';
import { rarity } from './motion.js';
import { prefs, gameNow, newsUnread } from './local.js';

export function header(v) {
  const cost=(v.coins/100).toLocaleString('ru-RU',{minimumFractionDigits:2});
  const short=v.coins>=10000000?(v.coins/100).toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1}):cost;
  return `<div class="brand"><img src="assets/mark.webp" width="36" height="36" alt="">Юзерограм</div>
    <div class="counters">
      <button class="stat balance ${cost.length>7?'large':''}" data-action="balance" aria-label="Баланс ${cost}">${art('coin',23)}<b>${short}</b></button>
      <button class="stat luck" data-action="luck" aria-label="Удача ×${luck(v.luck)}">${art('clover',22)}<b>×${luck(v.luck)}</b></button>
      <button class="stat capacity ${v.capacity-v.owned.length<=4?'nearly-full':''}" data-action="storage" aria-label="Коллекция ${v.owned.length} из ${v.capacity}">${art('case',22)}<b>${v.owned.length}<em>/${v.capacity}</em></b></button>
    </div>
    <button class="avatar${v.online?' online':''}" data-action="profile" aria-label="Профиль и настройки" ${newsUnread()?'aria-description="Есть новости игры"':''}>${art('avatar',42)}<i>${icon('settings',11)}</i></button>`;
}
export function nav(page,v) {
  const dot=v.wheel.ready||v.journal.ready||v.quests.some(q=>!q.claimed && q.progress>=q.goal);
  const grow=v.tree.ready||v.tree.nodes.some(n=>!n.locked&&n.level<n.max&&n.cost<=v.tree.dust);
  return [['roll','dice','Крутка'],['names','cards','Ники'],['tree','tree','Рост',grow],['market','market','Рынок'],['bonus','gift','Бонусы',dot]].map(([key,id,label,indicator])=>
    `<button data-page="${key}" ${page===key?'aria-current="page"':''}><span>${icon(id,24)}${indicator?'<i class="dot"></i>':''}</span>${label}</button>`).join('');
}
export function soundIcon() {
  return `<button class="quiet speaker" data-action="sound" aria-label="${prefs.sound?'Выключить':'Включить'} звук" aria-pressed="${prefs.sound}">${icon(prefs.sound?'sound':'mute',20)}</button>`;
}
export function dustButton(v) {
  const n=v.tree.dust;
  const amount=n>=10000?(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})+'к':n;
  return `<button class="quiet dust-quick" data-action="tree-open" aria-label="Звёздная пыль: ${n}. Дерево улучшений">${icon('sparkle',17)}${amount}</button>`;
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
    <div class="welcome"><h1>Найди свой первый ник</h1><p>Лови короткие ники и английские слова</p></div>
  </div>`;
}
export function luckAfter(v,item){
  const other=v.owned.filter(a=>a.equipped&&a.name!==item.name);
  const replace=other.length>=v.slots?Math.min(...other.map(a=>a.luck)):0;
  const base=(v.wheel.boostUntil>gameNow()?1.2:1)+v.tree.bonuses.luck/100;
  const total=base+other.reduce((sum,a)=>sum+a.luck,0)+(item.equipped?0:item.luck-replace);
  return Math.min((150+v.tree.bonuses.cap)/100,Math.round(total*100)/100);
}
function singleResult(item,v) {
  const r=rarity(item);
  const next=luckAfter(v,item);
  const holding=item.mine && !item.listed;
  const chance= item.probability>0 && item.probability<=.05 ? `1 из ${Math.round(1/item.probability).toLocaleString('ru-RU')}`:percent(item.probability);
  const help = prefs.hints && v.rolls===1 ? 'Нажми на ник, чтобы увидеть его историю':'';
  return `<section class="result" style="--rarity:${r.color}">
    ${item.word?`<div class="rarity word-label">${icon('sparkle',16)}${esc(item.word.label)} слово · +${coins(item.word.bonus,15)}</div>`:`<div class="rarity"><span></span>${esc(r.label)}</div>`}
    <button class="name-focus" data-action="detail" ${itemAttrs(item)}>${handle(item)}</button>
    <div class="name-meta">${nameBadge(item)}<small>${lengthText(item.name.length)}</small><button data-action="odds" aria-label="Шанс длины">${chance}</button></div>
    ${help?`<button class="tip" data-action="no-hints"><span>${help}</span><span>История — по нажатию на ник</span> ${icon('close',13)}</button>`:''}
    <div class="result-actions">${holding?`
      <button data-action="equip" ${itemAttrs(item)} aria-label="${item.equipped?'Снять':'В слот'}, удача ×${luck(v.luck)} → ×${luck(next)}">${item.equipped?icon('check',18):art('clover',17)}${item.equipped?'Снять':'В слот'} <small class="${next<v.luck?'decrease':''}">→ ×${luck(next)}</small></button>
      <button data-action="sell" ${itemAttrs(item)}>${icon('tag',17)}Продать ${coins(item.price,15)}</button>`:
      `<button class="wide" data-action="detail" ${itemAttrs(item)}>${icon(item.listed?'market':'check',17)}${item.listed?'На рынке · '+money(item.ask):item.closed?cashoutLabel(item):'Продано игроку'} ${icon('right',16)}</button>`}
    </div>
  </section>`;
}
function cashoutLabel(item, compact=false) {
  if(item.paidToMe !== true)return 'Выпуск закрыт';
  return compact?'Сдано':'Сдано игре · +'+money(item.price);
}
function multiResult(items) {
  return `<div class="series-results">${items.map(item => `<button style="--rarity:${rarity(item).color}" data-action="detail" ${itemAttrs(item)}>
    ${handle(item)}${item.word?icon('sparkle',15):''}${item.edition===1&&!item.closed?icon('medal',16):''}<small>${item.listed?'На рынке':item.mine?coins(item.price,16):item.closed?cashoutLabel(item,true):'Продано'}</small>${icon('right',16)}
  </button>`).join('')}</div>`;
}
export const reveal = (v,items=v.last) => items?.length>1 ? multiResult(items) : items?.length?singleResult(items[0],v):initial();
export function demoResult(item,index){
  const r=rarity(item);
  return `<section class="result" style="--rarity:${r.color}">
    <div class="rarity"><span></span>Пример ${index+1} · ${item.word?esc(item.word.label)+' слово':r.label}</div>
    <div class="name-focus">${handle(item)}</div>
    <div class="name-meta"><small>${lengthText(item.name.length)}</small><small>${item.word?'Надбавка +'+coins(item.word.bonus,15):esc(item.traits[0]||'')}</small></div>
    <div class="result-actions"><button data-action="sample" data-variant="${index}">${icon('auto',17)}Повторить</button>
    <button data-action="home">${icon('dice',18)}В игру</button></div>
  </section>`;
}
export function rollControls(v,remaining,busy=false) {
  const count=prefs.count;
  const full=v.owned.length+count>v.capacity;
  const free=count===1&&v.coins<100&&v.freeAt<=gameNow();
  const low=v.coins<100*count&&!free;
  const label=full?'Освободить места':low?'Где взять монеты':free?'Крутить бесплатно':'Крутить';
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
  const line=(action,pic,title,hint,ready=false,id='')=>`<button class="mission ${ready?'ready':''}" data-action="${action}" ${id?`data-id="${esc(id)}"`:''}>
    <span class="task-emblem">${icon(pic,22)}</span>
    <span class="task-summary"><strong>${esc(title)}</strong>${action==='quests'?`<span class="track"><i style="width:${Math.min(q.progress*100/q.goal,100)}%"></i></span>`:''}</span>
    <span class="task-count">${hint}</span>
    ${icon('right',17)}
  </button>`;
  if(q&&q.progress>=q.goal)return line('claim','gift','Забрать награду',`+${coins(q.reward,15)}`,true,q.id);
  if(v.tree.ready)return line('tree-open','sparkle',`На этап ${v.tree.stage+1}`,`+${coins(v.tree.reward,15)}`,true);
  if(v.journal.ready){
    const total=v.journal.badges.reduce((sum,b)=>sum+(b.ready?b.reward:0),0);
    return line('journal','medal','Достижения',`Забрать ${coins(total,15)}`,true);
  }
  if(v.orders.ready && (!q||v.capacity-v.owned.length<=4||v.coins<500)){
    const bonus=Math.max(...v.orders.entries.filter(o=>o.matches.length).map(o=>o.bonus));
    return line('orders','target','Есть заказы',`Премия до ${coins(bonus,15)}`,true);
  }
  if(!q)return line('journal','medal','Достижения',`${v.journal.completed} / ${v.journal.badges.length}`);
  const shortTitle={repeat:'Найди двойной знак',week:'30 круток за неделю'}[q.id]||q.title;
  return line('quests','target',shortTitle,`${q.progress} / ${q.goal}`);
}
export function playPage(v,remaining=0) {
  return `<section class="play-page">
    <div class="console">
      <div class="galaxy" aria-hidden="true">${stars()}</div>
      <div class="top-tools"><button class="quiet odds" data-action="odds">${icon('chart',17)} Шансы</button><button class="quiet rating-quick" data-action="rankings">${icon('crown',17)} Топ</button>${dustButton(v)}${soundIcon()}</div>
      <div id="stage" data-state="${v.last?.length?'result':'idle'}">${reveal(v)}</div>
      <div class="play-controls">${rollControls(v,remaining)}</div>
    </div>${questLine(v)}</section>`;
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
