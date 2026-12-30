import { frames, offers, quote } from './shop.js';
import { avatar } from './game-art.js';
import { balance, rub } from './currency.js';
import { countdown, escape, icon } from './icons.js';
import { grades } from './editions.js';

const titles={catalog:'Магазин',energy:'Крутки',luck:'Удача',storage:'Места',frames:'Рамки',
  vip:'VIP и VIP+',names:'Свои ники',market:'Рынок'};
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
function luckInfo(times) {
  const effect=times===2?'×2 удваивает':times===3?'×3 утраивает':'×2 удваивает, а ×3 утраивает';
  return `<p class="sh-luck-info">${effect} шанс на 1–5 знаков. Чаще выпадают английские слова, зеркала, тройные повторы и лесенки. Крутки оплачиваются отдельно. Прибыль не гарантирована.</p>`;
}
function luckQueue(s) {
  if (s.luck!==3 || !(s.luckUntil>s.now)) return '';
  const queued=s.weakUntil>s.luckUntil ? ` Уже в очереди: ${countdown(s.weakUntil-s.luckUntil)}.` : '';
  return `<p class="sh-queue">Удача ×2 начнёт действовать после ×3. Всё купленное время сохранится.${queued}</p>`;
}
// All buttons reuse the shop-section / shop-buy actions, including frame filters.
const stars = n => `<span class="sh-amount">${n}${icon('star',16)}<span class="sh-context"> Stars</span></span>`;
const number = n => n.toLocaleString('ru-RU');
const frameTabs = {frames:'Все',mine:'Мои',paid:'Купить',rewards:'Награды'};

function catalog(v) {
  const s=v.shop, storage=quote(s,capacity(v),'storage');
  const vipUntil=s.vip===2?Math.min(s.vipUntil,s.plusUntil):s.vipUntil;
  const item=(id,glyph,title,hint,summary='')=>{
    const action=id==='market'?'data-page="market"':id==='tree'?'data-action="tree-open"':section(id);
    return `<button class="sh-item" ${action}>${icon(glyph,22)}
      <span><b>${title}</b><small>${hint}</small></span>
      <span class="sh-preview">${summary}</span>${icon('right',17)}</button>`;
  };
  const sample=(label,sku)=>`<small>${label}</small>${stars(offers[sku].cost)}`;
  const starter=s.starter?'':`<div class="sh-starter">
    <div><h2>Набор новичка</h2><small>Один раз на игрока</small></div>
    ${buy(v,'starter',undefined,'sh-price')}
    ${points(starterItems)}
  </div>`;
  return `<button class="sh-showcase" ${section('frames')}>
      <span><b>Рамки профиля</b><small>Открыто ${s.frames.length} из ${frames.length}</small>
        <strong>Примерить ${icon('right',16)}</strong></span>
      <span class="sh-trio" aria-hidden="true">${['prism','crown','waves'].map(id=>avatar(v.label,id,68,v)).join('')}</span>
    </button>
    <h2 class="sh-group">Улучшения</h2>
    <div class="sh-categories">
      ${item('energy','bolt','Крутки и режимы',`${stock(v)}${s.multi>1?` · до ×${s.multi}`:''}`,sample('+60 зарядов','energy60'))}
      ${item('luck','dice','Удача',s.luckUntil?`×${s.luck} · ${remaining(s,s.luckUntil)}`:'Без усилителя',sample('×2 на 30 мин','luck2-30'))}
      ${item('storage','archive','Места для ников',space(v),storage.reason?'Лимит':sample('+5 навсегда','storage'))}
      ${item('vip','crown','VIP и VIP+',vipUntil?`${vipName(s)} · ${remaining(s,vipUntil)}`:s.pausedPlus?'VIP+ на паузе':'Сравнить бонусы',s.vip?'':sample('VIP на 30 дней','vip-30'))}
      ${item('tree','tree','Дерево улучшений','За звёздную пыль',`<span class="sh-dust">${number(v.tree.dust)} ${icon('sparkle',16)}</span>`)}
    </div>
    ${starter}
    <h2 class="sh-group">Ники и торговля</h2>
    <div class="sh-categories">
      ${item('names','handle','Свои ники',`Конструктор · перекруток: ${s.rerolls}`)}
      ${item('market','market','Рынок',v.online?'Торговля с игроками':'Мои лоты')}
    </div>`;
}

function vip(v) {
  const s=v.shop;
  const row=(name,a,b)=>`<tr><th scope="row">${name}</th><td>${a}</td><td>${b}</td></tr>`;
  return `<div class="sh-current">Сейчас: ${vipName(s)}</div>
    <table class="sh-compare">
      <thead><tr><th scope="col">Бонусы</th><th scope="col">VIP</th><th scope="col">VIP+</th></tr></thead>
      <tbody>
      ${row('Доход от коллекции','+20%','+40%')}
      ${row('Доп. места','до 6','до 15')}
      ${row('Бонус дня в ₽','+50%','+100%')}
      ${row('Заряды с бонусом дня','+8','+20')}
      ${row('Перекрутки на 7-й день серии','1','3')}
      </tbody>
    </table>
    <p>Оба статуса открывают VIP-ветку сезона и рамку «Код VIP». Бонусы VIP+ уже включают VIP. Лимит коллекции — 140 мест.</p>
    ${panel(`<h2>VIP</h2>${timer(s,s.vipUntil)}${pair(v,'vip')}`,'sh-vip')}
    ${panel(`<h2>VIP+ платина</h2>
      <p>Оплачивается отдельно. Если VIP закончится, срок VIP+ приостановится до продления VIP.</p>
      ${timer(s,s.plusUntil,'Остаток VIP+')}
      ${s.pausedPlus?`<div class="sh-time">На паузе · ${s.pausedPlus===forever?'навсегда':countdown(s.pausedPlus)}</div>`:''}
      ${s.vip?pair(v,'plus'):`<p><b>Сначала подключи VIP.</b></p>
        <div class="sh-grid sh-locked"><span>30 дней ${stars(offers['plus-30'].cost)}</span><span>Навсегда ${stars(offers['plus-forever'].cost)}</span></div>`}`,'sh-vip sh-plus')}`;
}

function unitPrice(o,n,unit) {
  const rate=o.cost/n, rounded=+rate.toFixed(2);
  return `${rate===rounded?'':'≈ '}${stars(number(rounded))} за ${unit}`;
}
function packs(v,luck=false) {
  const list=Object.values(offers).filter(o=>luck?o.times:o.energy);
  return `<div class="sh-packs">${list.map(o=>`<div class="sh-pack">
    <b>${luck?`×${o.times}`:`+${number(o.energy)}`}</b>
    <small>${luck?packTime(o):unitPrice(o,o.energy,'заряд')}</small>
    ${buy(v,o.sku,undefined,'sh-price')}</div>`).join('')}</div>`;
}
function energy(v) {
  const s=v.shop;
  const multi=n=>`<div class="sh-multi" data-multi="${n}" role="group" aria-label="Мультикрутка ×${n}">
    <b>×${n}</b>${['30','forever'].map(term=>{
      const upgrade=n>s.multi && s.multi>1 && (term==='forever')===(s.multiUntil===forever);
      return buy(v,`multi${n}-${term}${upgrade?`-from${s.multi}`:''}`,(p,d)=>`${p}<small>${d}</small>`,'sh-dark');
    }).join('')}</div>`;
  return `<div class="sh-current">${stock(v)} · ${s.multi===1?'По одному нику':`До ×${s.multi}`} ${s.fastUntil?'· Есть ускорение':''}</div>
    <h2>Энергия</h2><p>Один заряд — одна крутка. Заряды не сгорают.</p>${packs(v)}
    ${panel(`<h2>Мультикрутки</h2>
      <p>Несколько ников за нажатие. Каждый оплачивается отдельно и занимает одно место. Меньшие режимы входят в цену.</p>
      ${timer(s,s.multiUntil,`×${s.multi}`)}
      ${[2,3,4].map(multi).join('')}
      ${s.multi>1&&s.multi<4?`<p class="sh-note">Для ${s.multiUntil===forever?'бессрочного':'временного'} режима показана доплата за улучшение. Срок не меняется.</p>`:''}
      ${s.multi>1&&s.multiUntil!==forever?'<p class="sh-note">Бессрочный доступ оплачивается полностью.</p>':''}`)}
    ${panel(`<h2 class="sh-fast">Быстрая крутка</h2>
      <p>Ускоряет прокрутку ников, сокращает паузу в автокрутке и пропускает анимацию переплавки. Включается в «Режиме крутки». Заряды в цену не входят.</p>
      ${timer(s,s.fastUntil,'Доступно')}${pair(v,'fast')}`)}`;
}
function luck(v) {
  const s=v.shop;
  return `${timer(s,s.luckUntil,`Усилитель ×${s.luck}`)||'<div class="sh-current">Сейчас без усилителя</div>'}
    ${luckQueue(s)}<h2>Усилители удачи</h2>${packs(v,true)}
    <h2>Как меняются шансы</h2>${luckInfo()}`;
}
function names(v) {
  return `<h2>Конструктор ника</h2>
    <p>Выбери 6–12 знаков. Цена зависит от длины и сочетания символов. Ты увидишь её до покупки.</p>
    <button class="primary wide" data-action="builder">Собрать свой ник</button>
    ${panel(`<div class="sh-between"><h2>Перекрутки</h2><b>Есть: ${v.shop.rerolls}</b></div>
      <p>Замени ник в коллекции. Редкость сохранится, цена может измениться. Перекрутки не сгорают.</p>
      ${Object.values(offers).filter(o=>o.rerolls).map(o=>{
        const saved=o.rerolls*offers.reroll1.cost-o.cost;
        return `<div class="sh-reroll"><div><b>${o.label}</b>
          ${saved?`<small>${unitPrice(o,o.rerolls,'одну')}</small><small>Экономия ${stars(saved)}</small>`:''}</div>
          ${buy(v,o.sku,undefined,'sh-price')}</div>`;
      }).join('')}`,'sh-rerolls')}`;
}
function storage(v) {
  const q=quote(v.shop,capacity(v),'storage');
  return `<h2>${space(v)}${v.baseCapacity?'':' мест'}</h2>
    ${progress(v.owned.length,capacity(v),'Занято мест')}
    <p>Одно место вмещает один ник.${overflowNote(v)}</p>
    ${panel(`<h2>Расширение коллекции</h2>
      <p>Куплено расширений: ${v.shop.boughtStorage} из 10. Лимит коллекции — 140 мест.</p>
      ${q.reason?'':`<p>После покупки: <b>${capacity(v)+q.added} мест</b>. Новые места останутся навсегда.</p>`}
      ${buy(v,'storage',p=>`Добавить 5 мест · ${p}`)}`)}`;
}

function frameCell(v,f) {
  const s=v.shop, selected=s.frame===f.id, owned=s.frames.includes(f.id);
  let action='', detail='';
  if(owned) {
    const verb=selected?'Снять':'Надеть';
    detail=selected?'На аватарке':f.id==='vip'?'На срок VIP':'В коллекции';
    action=`<button class="sh-price" data-action="frame" data-frame="${selected?'':f.id}" aria-label="${verb} рамку «${f.label}»">${verb}</button>`;
  } else if(f.contribution) {
    detail=`Вклад ${f.contribution/1e6} млн ₽${progress(s.contribution,f.contribution,`Вклад для рамки «${f.label}»`)}`;
    action=`<button class="sh-price" data-action="events" aria-label="К событиям · рамка «${f.label}»">К событиям</button>`;
  } else if(f.grade) {
    detail=`${escape(grades[f.grade].label)} · ${s.counts[f.grade]} из ${f.goal}${progress(s.counts[f.grade],f.goal,`Прогресс рамки «${f.label}»`)}`;
  } else if(f.id==='vip') {
    detail='На срок VIP';
    action=`<button class="sh-price" ${section('vip')}>К VIP</button>`;
  } else {
    detail='Навсегда';
    action=buy(v,`frame-${f.id}`,undefined,'sh-price');
  }
  return `<div class="sh-frame${selected?' sh-worn':''}">
    <button data-action="preview-frame" data-frame="${f.id}" aria-description="Примерить рамку" aria-haspopup="dialog">
      ${avatar(v.label,f.id,72,v)}
      <span><b>${f.label}</b><small id="frame-info-${f.id}">${detail}</small></span>
      ${action?'':icon('right',18)}
    </button>${action}</div>`;
}
function framePage(v,tab) {
  const s=v.shop, worn=frames.find(f=>f.id===s.frame);
  const group=(title,list,note='')=>!list.length?'':`<section class="sh-frames">
    <h2>${title}</h2>${note?`<p>${note}</p>`:''}
    ${list.map(f=>frameCell(v,f)).join('')}</section>`;
  let groups='';
  if(tab==='mine') {
    const own=frames.filter(f=>s.frames.includes(f.id));
    groups=own.length?group('В коллекции',own):`<h2>Пока нет рамок</h2>
      <p>Получай рамки за выпавшие ники и вклад в события.</p>
      <button class="primary" ${section('rewards')}>Посмотреть награды</button>`;
  }
  if(tab==='frames'||tab==='paid') {
    const available=tab==='paid'?frames.filter(f=>!s.frames.includes(f.id)):frames;
    groups+=group('За игровые рубли',available.filter(f=>f.rub),'Нажми на рамку, чтобы примерить её.')+
      group('За Stars и VIP',available.filter(f=>f.stars||f.id==='vip'),
        available.some(f=>f.id==='vip')?'Рамка «Код VIP» доступна, пока действует VIP.':'');
    if(!groups)groups=`<h2>Все платные рамки открыты</h2>
      <button class="primary" ${section('mine')}>Мои рамки</button>`;
  }
  if(tab==='frames'||tab==='rewards') {
    groups+=group('За вклад в события',frames.filter(f=>f.contribution),
      `Твой вклад за всё время: <b>${rub(s.contribution)}</b>. Вклады во все события суммируются. Рамки останутся навсегда.`)+
      group('За выпавшие ники',frames.filter(f=>f.grade),'Учитываются все крутки каждой редкости, даже если ник продан.');
  }
  return `<div class="sh-current">Открыто ${s.frames.length} из ${frames.length} · ${worn?worn.label:'Без рамки'}</div>
    <div class="sh-tabs" role="group" aria-label="Показать рамки">${Object.entries(frameTabs).map(([id,label])=>
      `<button ${section(id)} aria-pressed="${id===tab}">${label}</button>`).join('')}</div>
    <div class="sh-archive">${groups}</div>`;
}

const pages={catalog,vip,energy,luck,names,storage,frames:framePage};
export function shopPage(v,id='catalog') {
  const key=Object.hasOwn(frameTabs,id)?'frames':Object.hasOwn(pages,id)?id:'catalog';
  return `<section class="sh-page scroll-box sh-${key}-page">
    <div class="sh-top">
      ${key==='catalog'?'':`<button class="sh-back" ${section('catalog')} aria-label="Назад в каталог">${icon('left',22)}</button>`}
      <h1>${titles[key]}</h1>
      <button class="sh-stars" data-action="stars">${icon('star',18)}<span>${v.online?number(v.shop.stars)+' ':''}Stars</span></button>
    </div>
    ${!v.online&&key!=='frames'?'<p class="sh-offline">Покупки за Stars доступны в общем мире Telegram.</p>':''}
    ${pages[key](v,id)}
  </section>`;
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
  return `Текущий статус: ${vipName(s)}. ${plus?'VIP+':'VIP'} · ${term.toLowerCase()}. ${resume}${added?`Дополнительных мест с учётом статуса: +${added}.`:'Вместимость не изменится.'} В хранилище будет ${capacity(v)+added} мест из 140 возможных.${overflowNote(v,added)}${plus||s.pausedPlus?' Без активного VIP срок VIP+ приостанавливается.':''}`;
}

export function purchaseSheet(v,sku) {
  if (typeof sku!=='string' || !offers[sku]) return ['Магазин','Товар не найден.'];
  const q=quote(v.shop,capacity(v),sku);
  const {offer,cost,reason,until} = q;
  const currency=offer.currency;
  const funds=currency==='rub'?balance(v):v.shop.stars;
  const enough=Number.isSafeInteger(funds) && funds>=cost;
  const warning=reason || (currency==='stars' && !v.online?'Для покупки нужен общий мир Telegram.':
    enough?'':`Не хватает ${amount(cost-funds,currency)}${currency==='stars'&&!v.payments?'. Пополнение временно недоступно.':''}`);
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
    ${currency==='stars'?`<button class="sh-stars" data-action="stars" data-amount="${Math.max(0,cost-funds)}">${icon('star',18)}${v.online&&v.payments&&!enough?'Пополнить баланс':'О Telegram Stars'}</button>`:''}</div>`];
}
