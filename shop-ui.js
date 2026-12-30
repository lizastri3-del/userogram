import { frames, offers, quote } from './shop.js';
import { gameArt, avatar, starMark, starPrice as stars } from './game-art.js';
import { balance, rub } from './currency.js';
import { countdown, escape, icon } from './icons.js';
import { grades } from './editions.js';

const titles={catalog:'Магазин',energy:'Крутки',luck:'Удача',storage:'Место',frames:'Оформление',
  vip:'Привилегии',names:'Свои ники',market:'Рынок'};
const section = id => `data-action="shop-section" data-section="${id}"`;
const amount = (cost,currency) => currency==='rub' ? rub(cost) : stars(cost);
const points = items => `<div class="sh-points">${items.map(t=>`<span>${t}</span>`).join('')}</div>`;
const panel = (body,css='') => `<div class="sh-panel ${css}">${body}</div>`;
const progress = (value,max,label) => `<progress aria-label="${escape(label)}" value="${Math.min(value,max)}" max="${max}"></progress>`;
const forever = Number.MAX_SAFE_INTEGER;
function timer(s,until,label='Действует') {
  if (!until) return '';
  return `<div class="sh-time">${label} · ${remaining(s,until)}</div>`;
}
function buy(v,sku,caption=p=>p,css='primary') {
  const {cost,offer,reason,until} = quote(v.shop,capacity(v),sku);
  const duration = offer.permanent?'Навсегда':until && until===v.shop.multiUntil && offer.multi?'До конца срока':'30 дней';
  const price=amount(cost,offer.currency);
  const unavailable=reason&&offer.kind?`<small>${offer.permanent?'Навсегда':'30 дней'}</small>${reason}`:reason;
  return `<button class="sh-buy ${css}" ${reason?'disabled':`data-action="shop-buy" data-sku="${sku}"`}><span class="sh-context">${escape(offer.label)} · </span>${unavailable || caption(price,duration)}</button>`;
}
function pair(v,kind) {
  return `<div class="sh-grid">${['30','forever'].map(term=>buy(v,`${kind}-${term}`,(p,d)=>`<span>${d}</span><b>${p}</b>`,'sh-dark')).join('')}</div>`;
}

const starterItems=['+40 зарядов','Удача ×2 на 30 мин','+2 места навсегда','+1 перекрутка'];
const packTime=o=>o.minutes===30?'30 мин':'3 ч';
const vipName=s=>s.vip===2?'VIP+':s.vip?'VIP':'Без VIP';
const capacity=v=>v.baseCapacity??v.capacity;
const space=v=>v.baseCapacity?`Ников: ${v.owned.length} · мест: ${v.baseCapacity}`:`Занято ${v.owned.length} из ${v.capacity}`;
const overflowNote=(v,add=0)=>v.baseCapacity && v.owned.length>=capacity(v)+add
  ? ` Все ники сохранены. Для новой крутки освободи мест: ${v.owned.length-capacity(v)-add+1}.`:'';
const stock=v=>`Зарядов: ${v.energy.count}`;
function remaining(s,until) {
  return until===forever?'навсегда':`<time data-shop-until="${until}">${countdown(until-s.now)}</time>`;
}
function catalog(v) {
  const s=v.shop;
  const item=(id,art,hint,summary)=>`<button class="sh-item" ${id==='market'?'data-page="market"':section(id)}>
    ${gameArt(art,34)}<span><b>${titles[id]}</b><small>${hint}</small></span>
    <span class="sh-preview">${summary}</span>${icon('right',14)}</button>`;
  const storage=quote(s,capacity(v),'storage');
  const vipUntil=s.vip===2?Math.min(s.vipUntil,s.plusUntil):s.vipUntil;
  const starter=s.starter?'':panel(`${gameArt('gift',36)}<div><h2>Набор новичка</h2><small>Один раз</small></div>
    ${buy(v,'starter',p=>p,'sh-price')}
    <small>${starterItems.join(' · ')}</small>`,'sh-starter');
  return `${starter}<div class="sh-categories">
    ${item('energy','bolt',`${stock(v)} · ${s.multi>1?`до ×${s.multi}`:'режимы'}`,`+60 за ${stars(offers.energy60.cost)}`)}
    ${item('luck','clover',s.luckUntil?`×${s.luck} · ${remaining(s,s.luckUntil)}`:'Без усилителя',`×2 на 30 мин<small>${stars(offers['luck2-30'].cost)}</small>`)}
    ${item('storage','storage',space(v),storage.reason?'Лимит':`+5 навсегда<small>${stars(storage.cost)}</small>`)}
    ${item('frames','frames',`Рамки · ${s.frames.length} из ${frames.length}`,`Награды, ₽ и ${starMark()}`)}
    ${item('vip','crown',vipUntil?`${vipName(s)} · ${remaining(s,vipUntil)}`:s.pausedPlus?'VIP+ на паузе':'VIP и VIP+',s.vip?'Сравнить':`VIP на 30 дней<small>${stars(offers['vip-30'].cost)}</small>`)}
  </div><h2 class="sh-other">Ники и торговля</h2><div class="sh-categories">
    ${item('names','names','Конструктор и замена',`Перекрутки: ${s.rerolls}`)}
    ${item('market','market',v.online?'Торговля с игроками':'Мои лоты','Открыть')}
  </div>`;
}

function vip(v) {
  const s = v.shop;
  return `<div class="sh-current">Сейчас: ${vipName(s)}</div>`+[false,true].map(plus=>panel(`
    <div class="sh-between"><h3>${gameArt('crown',21)} ${plus?'VIP+ платина':'VIP'}</h3>
    <small>${plus?(s.vip?'платиновая привилегия':'нужен VIP'):'золотая привилегия'}</small></div>
    <p>+${plus?20:8} ⚡ с бонусом дня · ${plus?'3 перекрутки':'1 перекрутка'} каждый 7-й день серии</p>
    ${points([`До ${plus?15:6} дополнительных мест`,`+${plus?40:20}% к доходу`,`+${plus?100:50}% к бонусу в ₽`,'VIP-ветка сезона'])}
    ${timer(s,plus?s.plusUntil:s.vipUntil,plus?'Остаток VIP+':'Действует')}
    ${plus ? `${s.vip?pair(v,'plus'):`<div class="sh-locked">Для VIP+ сначала подключи VIP</div>
      <div class="sh-note">30 дней · ${stars(offers['plus-30'].cost)} / Навсегда · ${stars(offers['plus-forever'].cost)}</div>
      ${s.pausedPlus?`<div class="sh-time">На паузе · ${s.pausedPlus===forever?'навсегда':countdown(s.pausedPlus)}</div>`:''}`}
      <div class="sh-note">Указаны итоговые бонусы VIP+ с учётом VIP. Пока VIP не активен, срок VIP+ на паузе. Общая вместимость — до 140 мест.</div>`
      :`<div class="sh-note">Золотая рамка профиля на весь срок VIP и VIP+</div>${pair(v,'vip')}`}`,
    `sh-vip ${plus?'sh-plus':''}`)).join('');
}

function packs(v,luck=false) {
  const list = Object.values(offers).filter(o=>luck?o.times:o.energy);
  return `<div class="sh-packs">${list.map(o=>`<div class="sh-pack">
    <b>${luck?`×${o.times}`:`+${o.energy}`}</b>
    <small>${luck?packTime(o):`${stars((+(o.cost/o.energy).toFixed(2)).toLocaleString('ru-RU'))} за заряд`}</small>
    ${buy(v,o.sku,undefined,'sh-price')}</div>`).join('')}</div>`;
}
function energy(v) {
  const s = v.shop;
  return `<div class="sh-current">${stock(v)} · ${s.multi===1?'По одному нику':`До ×${s.multi}`} ${s.fastUntil?'· Есть ускорение':''}</div>
    <h2>Запас энергии</h2><p>Один заряд — одна крутка. Заряды не сгорают.</p>${packs(v)}`+
    panel(`<h3>Мультикрутки</h3>
    <p>Получай несколько ников за нажатие. Каждый занимает одно место и стоит как обычная крутка. Меньшие режимы входят в цену.</p>
    ${timer(s,s.multiUntil,`×${s.multi}`)}
    ${[2,3,4].map(n=>`<div class="sh-multi"><b>×${n}</b>${['30','forever'].map(term=>{
      const upgrade = n>s.multi && s.multi>1 && (term==='forever')===(s.multiUntil===forever);
      return buy(v,`multi${n}-${term}${upgrade?`-from${s.multi}`:''}`,(p,d)=>`${p}<small>${d}</small>`,'sh-dark');
    }).join('')}</div>`).join('')}
    <div class="sh-note">Цены улучшений уже учитывают скидку.<br>Срок доступа при улучшении сохраняется.<br>Бессрочные режимы оплачиваются отдельно.</div>`) +
    panel(`<div class="sh-fast"><span>${icon('bolt',22)}</span><div><b>Быстрая крутка</b>
    <p>Ускоряет прокрутку всех ников, сокращает паузу в автокрутке и пропускает анимацию переплавки. Включается в «Режиме крутки».</p></div></div>${timer(s,s.fastUntil,'Доступно')}${pair(v,'fast')}`);
}
function luckInfo(times) {
  const effect=times===2?'×2 удваивает':times===3?'×3 утраивает':'×2 удваивает, а ×3 утраивает';
  return `<p class="sh-luck-info">${effect} шанс на 1–5 знаков. Чаще выпадают английские слова, зеркала, тройные повторы и лесенки. Крутки оплачиваются отдельно. Прибыль не гарантирована.</p>`;
}
function luckQueue(s) {
  if (s.luck!==3 || !(s.luckUntil>s.now)) return '';
  const queued=s.weakUntil>s.luckUntil ? ` Уже в очереди: ${countdown(s.weakUntil-s.luckUntil)}.` : '';
  return `<p class="sh-queue">Удача ×2 начнёт действовать после ×3. Всё купленное время сохранится.${queued}</p>`;
}
function luck(v) {
  const s=v.shop;
  return `${timer(s,s.luckUntil,`Усилитель ×${s.luck}`)||'<div class="sh-current">Сейчас без усилителя</div>'}
    ${luckQueue(s)}${packs(v,true)}<h2>Как меняются шансы</h2>${luckInfo()}`;
}
function names(v) {
  return panel(`<div class="sh-sample" aria-hidden="true">${gameArt('names',76)}<b>@nova_724</b></div><h3>Свой ник</h3>
    <p>Выбери 6–12 знаков. Конструктор покажет цену до покупки.</p>
    <button class="primary wide" data-action="builder">Собрать свой ник</button>`,'sh-builder') +
    panel(`<div class="sh-between"><h3>Перекрутки</h3><b>Есть · ${v.shop.rerolls}</b></div>
    <p>Замени ник в коллекции. Редкость сохранится, цена может измениться. Перекрутки не сгорают.</p>
    ${[1,5,15].map(n=>{
      const o=offers[`reroll${n}`];
      return `<div class="sh-reroll"><div><b>${o.label}</b>
        <small>${stars((+(o.cost/n).toFixed(2)).toLocaleString('ru-RU'))} за одну ${n===1?'':`<em>-${n===5?18:31}%</em>`}</small></div>
        ${buy(v,o.sku,undefined,'sh-price')}</div>`;
    }).join('')}`,'sh-rerolls');
}
function storage(v) {
  const q=quote(v.shop,capacity(v),'storage');
  return panel(`<h3>${space(v)}${v.baseCapacity?'':' мест'}</h3><p>В каждом месте хранится один ник.${overflowNote(v)}</p>
    ${progress(v.owned.length,capacity(v),'Занято мест')}<div class="sh-note">Расширений куплено · ${v.shop.boughtStorage} из 10</div>
    ${q.reason?'':`<div class="sh-current">После покупки: ${capacity(v)+q.added} мест · +5 навсегда</div>`}
    ${buy(v,'storage',p=>`Добавить 5 мест · ${p}`)}`);
}
function frameCell(v,f) {
  const s=v.shop, selected=s.frame===f.id;
  let control;
  const verb=selected?'Снять':'Надеть';
  if (s.frames.includes(f.id)) control=`<button class="primary" data-action="frame" data-frame="${selected?'':f.id}" aria-label="${verb} рамку «${f.label}»">${verb}</button>`;
  else if (f.contribution) control=`<button class="primary" data-action="events" aria-label="К событиям · рамка «${f.label}»">К событиям</button>`;
  else if (f.grade) control=`<small>${escape(grades[f.grade].label)}<br>${s.counts[f.grade]}/${f.goal}</small>${progress(s.counts[f.grade],f.goal,`Прогресс рамки «${f.label}»`)}`;
  else if (f.id==='vip') control=`<button class="primary" ${section('vip')}>К VIP</button>`;
  else if (f.rub) control=buy(v,`frame-${f.id}`,()=>`${f.rub.toLocaleString('ru-RU')}<span>₽</span>`,'primary sh-rubles');
  else control=buy(v,`frame-${f.id}`);
  const earned=f.contribution && s.contribution>=f.contribution;
  const status=f.contribution?`<small>${earned?'Получена':'Цель'} · ${f.contribution/1e6} млн ₽</small>
    <progress aria-label="Вклад для рамки «${f.label}»" aria-valuetext="${rub(Math.min(s.contribution,f.contribution))} из ${rub(f.contribution)}"
      value="${Math.min(s.contribution,f.contribution)}" max="${f.contribution}"></progress>`:'';
  return `<div class="sh-frame">${avatar(v.label,f.id,52,v)}<b>${f.label}</b>${status}${control}</div>`;
}
function framePage(v) {
  const row = list=>`<div class="sh-frames">${list.map(f=>frameCell(v,f)).join('')}</div>`;
  return `<div class="sh-current">Рамки: ${v.shop.frames.length} из ${frames.length} · ${frames.find(f=>f.id===v.shop.frame)?.label||'Без рамки'}</div>`+panel(`<h3>За вклад в события</h3>
    <p>Твой вклад за всё время: <b>${rub(v.shop.contribution)}</b></p>
    <small>Личные вклады во все события суммируются. Рамки открываются навсегда.</small>
    <div class="sh-frames sh-events">${frames.filter(f=>f.contribution).map(f=>frameCell(v,f)).join('')}</div>
    <h3>За игровые рубли</h3>${row(frames.filter(f=>f.rub))}
    <div class="sh-note">Рамки остаются навсегда. После покупки рамка сразу появится на аватарке.</div>
    <h3>За выпавшие ники</h3>${row(frames.filter(f=>f.grade))}
    <div class="sh-note">Учитываются все крутки каждой редкости, даже если ник продан.</div>
    <h3>За звёзды и VIP</h3>${row(frames.filter(f=>f.stars||f.id==='vip'))}
    <div class="sh-note">Золото VIP доступно только на срок VIP.</div>`,'sh-archive');
}

const pages = {catalog,vip,energy,luck,names,storage,frames:framePage};
export function shopPage(v,id='catalog') {
  if (!Object.hasOwn(pages,id)) id='catalog';
  const title=titles[id];
  return `<section class="sh-page scroll-box sh-${id}-page"><div class="sh-top">
    ${id==='catalog'?'':`<button class="secondary" ${section('catalog')}>‹ Каталог</button>`}
    <h1>${title}</h1><button class="sh-stars" data-action="stars">${starMark()} ${v.online?`${v.shop.stars} Stars`:'Telegram Stars'}</button></div>
    ${pages[id](v)}</section>`;
}

function outcome(v,{offer:o,until,added}) {
  const s=v.shop;
  const term=o.permanent?'Навсегда':o.multi&&s.multiUntil===until?'До конца текущего срока':'30 дней';
  if(o.sku==='starter')return `Набор можно купить один раз. Мест в коллекции: ${capacity(v)} → ${capacity(v)+added}.${overflowNote(v,added)}`;
  if(o.sku==='storage')return `Мест в коллекции: ${capacity(v)} → ${capacity(v)+added}. Новые места останутся навсегда.${overflowNote(v,added)}`;
  if(o.energy)return `Зарядов: ${v.energy.count} → ${v.energy.count+o.energy}. Один заряд даёт одну крутку. Без срока действия.`;
  if(o.rerolls)return `Перекруток: ${s.rerolls} → ${s.rerolls+o.rerolls}. Можно заменить ник с сохранением редкости. Без срока действия.`;
  if(o.frame)return 'Рамка сразу появится на аватарке и останется в коллекции навсегда.';
  if(o.times){
    const active=s.luckUntil>s.now;
    const now=active?`Сейчас ×${s.luck}. `:'Сейчас без усилителя. ';
    if(active && s.luck===o.times)return `${now}К оставшемуся времени добавится ${packTime(o)}.`;
    if(active && s.luck===2 && o.times===3)return `${now}Сначала ×3 на ${packTime(o)}, затем продолжит действовать ×2.`;
    return `${now}Усилитель ×${o.times} на ${packTime(o)}.`;
  }
  if(o.multi)return `Ников за нажатие: ${s.multi} → ${o.multi}. ${term}. Каждый ник занимает одно место и оплачивается отдельно.`;
  if(o.kind==='fast')return `${s.fastUntil?'Временный доступ станет бессрочным.':term+'.'} Ускорение можно включить в «Режиме крутки». Заряды в цену не входят.`;
  const plus=o.kind==='plus';
  const resume=!plus&&s.pausedPlus?'VIP+ возобновится вместе с VIP. ':'';
  return `Сейчас: ${vipName(s)}. ${plus?'VIP+':'VIP'} · ${term.toLowerCase()}. ${resume}${added?`Мест на срок подписки: +${added}.`:'Вместимость не изменится.'} В хранилище будет ${capacity(v)+added} мест из 140 возможных.${overflowNote(v,added)}${plus||s.pausedPlus?' VIP+ действует только при активном VIP.':''}`;
}

export function purchaseSheet(v,sku) {
  if (typeof sku!=='string' || !offers[sku]) return ['Магазин','Товар не найден.'];
  const q=quote(v.shop,capacity(v),sku);
  const {offer,cost,reason,until} = q;
  const currency=offer.currency;
  const funds=currency==='rub'?balance(v):v.shop.stars;
  const enough=Number.isSafeInteger(funds) && funds>=cost;
  const warning=reason || (currency==='stars' && !v.online?'Для покупки нужен общий мир Telegram.':
    enough?'':`Не хватает ${amount(cost-funds,currency)}`);
  const upgrade=offer.multi && !offer.permanent && until===v.shop.multiUntil && !reason;
  if (offer.multi && !offer.from && !reason && cost!==offer.cost) sku+=`-from${v.shop.multi}`;
  return [upgrade?`Мультикрутки ×${offer.multi}`:offer.label,`<div class="sh-sheet">
    ${offer.frame?avatar(v.label,offer.frame,90,v):''}
    ${reason?'':`<div class="sh-outcome"><b>После покупки</b><p>${outcome(v,q)}</p></div>`}
    ${sku==='starter'?points(starterItems):''}
    ${offer.times||sku==='starter'?luckInfo(offer.times??2):''}
    ${offer.times===2||sku==='starter'?luckQueue(v.shop):''}
    ${upgrade?timer(v.shop,until,'Осталось'):''}
    <div class="sh-between">На балансе <b>${amount(funds,currency)}</b></div>
    <div class="sh-between">Стоимость <b>${amount(cost,currency)}</b></div>
    ${warning?`<p class="sh-warning">${warning}</p>`:`<div class="sh-between">Останется <b>${amount(funds-cost,currency)}</b></div>
      <button class="primary wide" data-action="confirm-purchase" data-sku="${sku}">Купить · ${amount(cost,currency)}</button>`}
    ${currency==='stars'?`<button class="sh-stars" data-action="stars" data-amount="${Math.max(0,cost-funds)}">${starMark()} ${v.online&&v.payments&&!enough?'Пополнить баланс':'О Telegram Stars'}</button>`:''}</div>`];
}
