import { frames, offers, quote } from './shop.js';
import { gameArt, avatar } from './game-art.js';
import { balance, rub } from './currency.js';
import { countdown, escape, icon } from './icons.js';
import { grades } from './editions.js';

const categories = [
  ['energy','Энергия','Заряды и крутки','bolt'],
  ['luck','Удача','Усилители','luck'],
  ['names','Ники','Сборка и замена','names'],
  ['storage','Хранилище','Места для ников','storage'],
  ['frames','Рамки','Для профиля','frames'],
  ['market','Рынок','Торговля с игроками','market']
];
const section = id => `data-action="shop-section" data-section="${id}"`;
const stars = n => `${n} <span class="sh-star">★</span>`;
const amount = (cost,currency) => currency==='rub' ? rub(cost) : stars(cost);
const points = items => `<div class="sh-points">${items.map(t=>`<span>${t}</span>`).join('')}</div>`;
const panel = (body,css='') => `<div class="sh-panel ${css}">${body}</div>`;
const progress = (value,max) => `<progress value="${Math.min(value,max)}" max="${max}"></progress>`;
const forever = Number.MAX_SAFE_INTEGER;
function timer(s,until,label='Действует') {
  if (!until) return '';
  return `<div class="sh-time">${label} · ${until===forever?'навсегда':`<time data-shop-until="${until}">${countdown(until-s.now)}</time>`}</div>`;
}
function buy(v,sku,caption=p=>p,css='primary') {
  const {cost,offer,reason,until} = quote(v.shop,v.capacity,sku);
  const duration = offer.permanent?'Навсегда':until && until===v.shop.multiUntil && offer.multi?'До конца срока':'30 дней';
  return `<button class="sh-buy ${css}" ${reason?'disabled':`data-action="shop-buy" data-sku="${sku}"`}>${reason || caption(amount(cost,offer.currency),duration)}</button>`;
}
function pair(v,kind) {
  return `<div class="sh-grid">${['30','forever'].map(term=>buy(v,`${kind}-${term}`,(p,d)=>`${d.toLowerCase()} · ${p}`)).join('')}</div>`;
}

function catalog(v) {
  return `${v.shop.starter?'':panel(`${gameArt('gift',126)}<div>Разовое предложение</div><h3>Набор новичка</h3>
    ${points(['+40 зарядов','удача ×2 на 30 мин','+2 места','+1 перекрутка'])}
    ${luckQueue(v.shop)}${buy(v,'starter',p=>`Купить · ${p}`)}`,'sh-starter')}
    <button class="sh-compare" ${section('vip')}>${gameArt('diamond',46)}
      <span><b>VIP ／ VIP+</b><strong>Сравнить привилегии →</strong><small>Энергия и перекрутки за вход</small></span></button>
    <div class="sh-categories">${categories.map(([id,label,hint,art])=>`<button class="sh-item" ${id==='market'?'data-page="market"':section(id)}>
      ${gameArt(art,44)}<span>${label}<small>${hint}</small></span>${icon('right',14)}</button>`).join('')}</div>`;
}

function vip(v) {
  const s = v.shop;
  return [false,true].map(plus=>panel(`
    <div class="sh-between"><h3>${gameArt('crown',21)} ${plus?'VIP+ платина':'VIP'}</h3>
    <small>${plus?(s.vip?'платиновая привилегия':'нужен VIP'):'золотая привилегия'}</small></div>
    <p>+${plus?20:8} ⚡ с бонусом дня · ${plus?'3 перекрутки':'1 перекрутка'} каждый 7-й день серии</p>
    ${points([`До ${plus?15:6} дополнительных мест`,`+${plus?40:20}% к доходу`,`+${plus?100:50}% к бонусу в ₽`,'VIP-ветка сезона'])}
    ${timer(s,plus?s.plusUntil:s.vipUntil)}
    ${plus ? `${s.vip?pair(v,'plus'):`<div class="sh-locked">сначала подключи VIP</div>
      ${s.pausedPlus?`<div class="sh-time">На паузе · ${s.pausedPlus===forever?'навсегда':countdown(s.pausedPlus)}</div>`:''}`}
      <div class="sh-note">Указаны итоговые бонусы VIP+ с учётом VIP. Пока VIP не активен, срок VIP+ на паузе. Общая вместимость — до 140 мест.</div>`
      :`<div class="sh-note">Золотая рамка профиля на весь срок VIP и VIP+</div>${pair(v,'vip')}`}`,
    `sh-vip ${plus?'sh-plus':''}`)).join('');
}

function packs(v,luck=false) {
  const list = Object.values(offers).filter(o=>luck?o.times:o.energy);
  return `<div class="sh-grid sh-packs">${list.map(o=>panel(`
    <span class="sh-ghost">${gameArt(luck?'clover':'bolt',78)}</span>
    <b>${luck?`×${o.times}`:`${o.energy}${gameArt('bolt',18)}`}</b>
    <small>${luck?(o.minutes===30?'на 30 мин':'на 3 ч'):`${+(o.cost/o.energy).toFixed(2)} ★ за заряд`.replace('.',',')}</small>
    ${buy(v,o.sku)}`,o.times===3?'sh-amber':luck?'sh-boost':'')).join('')}</div>`;
}
function energy(v) {
  const s = v.shop;
  return panel(`<h3>Мультикрутки</h3>
    <p>Каждый ник занимает одно место и стоит как обычная крутка. В ×4 также входят ×2 и ×3.</p>
    ${timer(s,s.multiUntil,`×${s.multi}`)}
    ${[2,3,4].map(n=>`<div class="sh-multi"><b>×${n}</b>${['30','forever'].map(term=>{
      const upgrade = n>s.multi && s.multi>1 && (term==='forever')===(s.multiUntil===forever);
      return buy(v,`multi${n}-${term}${upgrade?`-from${s.multi}`:''}`,(p,d)=>`${p}<small>${d}</small>`,'sh-dark');
    }).join('')}</div>`).join('')}
    <div class="sh-note">Цены улучшений уже учитывают скидку.<br>Срок доступа при улучшении сохраняется.<br>Бессрочные режимы оплачиваются отдельно.</div>`) +
    `<h3 class="sh-reserve">В запасе · ${v.energy.count} ⚡</h3><p>Выбери запас энергии для круток. Ускорение продаётся отдельно.</p>
    ${packs(v)}`+panel(`<div class="sh-fast"><span>${icon('bolt',22)}</span><div><b>Быстрая крутка</b>
    <p>Ускоряет крутки и пропускает анимацию в Плавильне. Включи ускорение в «Режиме крутки» или на верхней панели.</p></div></div>${timer(s,s.fastUntil)}${pair(v,'fast')}`);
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
  return `<h3>Усилители удачи</h3>${luckInfo()}
    ${timer(s,s.luckUntil,`Удача ×${s.luck}`)}${luckQueue(s)}${packs(v,true)}`;
}
function names(v) {
  return panel(`<div class="sh-sample" aria-hidden="true">${gameArt('names',84)}<b>@nova</b></div><h3>Свой ник</h3>
    <p>Собери ник из символов и узнай цену в звёздах до покупки.</p>
    <button class="primary wide" data-action="builder">Собрать свой ник</button>`,'sh-builder') +
    panel(`<div class="sh-between"><h3>Перекрутки</h3><b>Есть · ${v.shop.rerolls}</b></div>
    <p>Замени ник в коллекции. Редкость сохранится, цена может измениться.</p>
    ${[1,5,15].map(n=>{
      const o=offers[`reroll${n}`];
      return `<div class="sh-reroll"><div><b>${o.label}</b>
        <small>${(+(o.cost/n).toFixed(2)).toLocaleString('ru-RU')} ★ за одну ${n===1?'':`<em>-${n===5?18:31}%</em>`}</small></div>
        ${buy(v,o.sku,undefined,'sh-price')}</div>`;
    }).join('')}`,'sh-rerolls');
}
function storage(v) {
  return panel(`<h3>Занято ${v.owned.length} из ${v.capacity} мест</h3><p>В каждом месте хранится один ник.</p>
    ${progress(v.owned.length,v.capacity)}<div class="sh-note">Расширений куплено · ${v.shop.boughtStorage} из 10</div>
    ${buy(v,'storage',p=>`Добавить 5 мест · ${p}`)}`);
}
function frameCell(v,f) {
  const s=v.shop, selected=s.frame===f.id;
  let control;
  const verb=selected?'Снять':'Надеть';
  if (s.frames.includes(f.id)) control=`<button class="primary" data-action="frame" data-frame="${selected?'':f.id}" aria-label="${verb} рамку «${f.label}»">${verb}</button>`;
  else if (f.contribution) control=`<button class="primary" data-action="events" aria-label="К событиям · рамка «${f.label}»">К событиям</button>`;
  else if (f.grade) control=`<small>${escape(grades[f.grade].label)}<br>${s.counts[f.grade]}/${f.goal}</small>${progress(s.counts[f.grade],f.goal)}`;
  else if (f.id==='vip') control=`<button class="primary" ${section('vip')}>К VIP</button>`;
  else if (f.rub) control=buy(v,`frame-${f.id}`,()=>`${f.rub.toLocaleString('ru-RU')}<span>₽</span>`,'primary sh-rubles');
  else control=buy(v,`frame-${f.id}`);
  const earned=f.contribution && s.contribution>=f.contribution;
  const status=f.contribution?`<small>${earned?'Получена':'Цель'} · ${f.contribution/1e6} млн ₽</small>
    <progress aria-label="Вклад для рамки «${f.label}»" aria-valuetext="${rub(Math.min(s.contribution,f.contribution))} из ${rub(f.contribution)}"
      value="${Math.min(s.contribution,f.contribution)}" max="${f.contribution}"></progress>`:'';
  return `<div class="sh-frame">${avatar(v.label,f.id,52)}<b>${f.label}</b>${status}${control}</div>`;
}
function framePage(v) {
  const row = list=>`<div class="sh-frames">${list.map(f=>frameCell(v,f)).join('')}</div>`;
  return panel(`<h3>За вклад в события</h3>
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
  const title = id==='catalog'?'Магазин':id==='vip'?'VIP и VIP+':categories.find(c=>c[0]===id)[1];
  return `<section class="sh-page scroll-box sh-${id}-page"><div class="sh-top">
    ${id==='catalog'?'':`<button class="secondary" ${section('catalog')}>‹ Каталог</button>`}
    <h1>${title}</h1><button class="sh-stars" data-action="stars">${v.deviceBonus?.ready?`+${v.deviceBonus.ready} ★ · Забрать`:`★ ${v.shop.stars} Stars`}</button></div>
    ${pages[id](v)}</section>`;
}

export function purchaseSheet(v,sku) {
  if (typeof sku!=='string' || !offers[sku]) return ['Магазин','Товар не найден.'];
  const {offer,cost,reason,until,added} = quote(v.shop,v.capacity,sku);
  const currency=offer.currency;
  const funds=currency==='rub'?balance(v):v.shop.stars;
  const enough=Number.isSafeInteger(funds) && funds>=cost;
  const warning=reason || (enough?'':`Не хватает ${amount(cost-funds,currency)}`);
  const upgrade=offer.multi && !offer.permanent && until===v.shop.multiUntil && !reason;
  if (offer.multi && !offer.from && !reason && cost!==offer.cost) sku+=`-from${v.shop.multi}`;
  return [upgrade?`Мультикрутки ×${offer.multi}`:offer.label,`<div class="sh-sheet">
    ${offer.frame?avatar(v.label,offer.frame,90):''}
    ${sku==='starter'?points(['+40 зарядов','удача ×2 на 30 мин','+2 места','+1 перекрутка']):''}
    ${offer.times||sku==='starter'?luckInfo(offer.times??2):''}
    ${offer.times===2||sku==='starter'?luckQueue(v.shop):''}
    ${offer.kind==='vip'||offer.kind==='plus'?`<p>${offer.kind==='vip'&&v.shop.pausedPlus?'VIP+ возобновится вместе с VIP. ':''}${added?`Мест на срок подписки: +${added}.`:'Вместимость не изменится.'} В хранилище будет ${v.capacity+added} мест из 140 возможных.</p>`:''}
    ${upgrade?timer(v.shop,until,'Осталось'):''}
    <div class="sh-between">На балансе <b>${amount(funds,currency)}</b></div>
    <div class="sh-between">Стоимость <b>${amount(cost,currency)}</b></div>
    ${warning?`<p>${warning}</p>`:`<button class="primary wide" data-action="confirm-purchase" data-sku="${sku}">Купить · ${amount(cost,currency)}</button>`}
    ${currency==='stars'?`<button class="sh-stars" data-action="stars" data-amount="${Math.max(0,cost-funds)}">★ ${v.payments&&!enough?'Пополнить баланс':v.deviceBonus&&!enough?v.deviceBonus.ready?'Забрать звёзды':'Заработать звёзды':'Об игровых звёздах'}</button>`:''}</div>`];
}
