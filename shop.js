import { balance, credit } from './currency.js';
import { grades } from './editions.js';
import { addEnergy } from './energy.js';

const forever = Number.MAX_SAFE_INTEGER;
const month = 30 * 86400000;
const capacityLimit = 140;
const slots = [0, 6, 15];

export const frames = [
  {id:'patron', label:'Связь', contribution:10_000_000},
  {id:'magnate', label:'Хештег', contribution:100_000_000},
  {id:'lens', label:'Курсор', rub:250000},
  {id:'speed', label:'Слеш', rub:1000000},
  {id:'pearl', label:'Сноска', rub:3000000},
  {id:'tide', label:'Пульс', grade:1, goal:50},
  {id:'glacier', label:'Тильда', grade:2, goal:25},
  {id:'triumph', label:'Эквалайзер', grade:3, goal:10},
  {id:'prism', label:'Скобки', grade:4, goal:5},
  {id:'phoenix', label:'Искра', grade:5, goal:3},
  {id:'halo', label:'Тег', grade:6, goal:2},
  {id:'orbit', label:'Маяк', grade:7, goal:1},
  {id:'constellation', label:'Астериск', grade:8, goal:1},
  {id:'absolute', label:'Первый @', grade:9, goal:1},
  {id:'waves', label:'Двойная волна', stars:99},
  {id:'crown', label:'Корона @', stars:149},
  {id:'vip', label:'Код VIP'}
].map(Object.freeze);
Object.freeze(frames);

export const offers = Object.create(null);
function register(sku, label, cost, fields = {}, currency = 'stars') {
  offers[sku] = Object.freeze({sku, label, cost, currency, ...fields});
}
register('starter','Набор новичка',79);
register('storage','Добавить 5 мест',14);
for (const [amount,cost] of [[60,49],[250,179],[1000,599],[3000,1499]])
  register(`energy${amount}`,`${amount} зарядов`,cost,{energy:amount});
for (const [amount,cost] of [[1,29],[5,119],[15,299]])
  register(`reroll${amount}`,`${amount} ${amount===1?'перекрутка':'перекруток'}`,cost,{rerolls:amount});
for (const [times,minutes,cost] of [[2,30,49],[3,30,99],[2,180,199],[3,180,399]])
  register(`luck${times}-${minutes}`,`Удача ×${times} на ${minutes===30?'30 мин':'3 ч'}`,cost,{times,minutes});
for (const f of frames) {
  if (f.rub || f.stars) register(`frame-${f.id}`,`Рамка «${f.label}»`,f.rub || f.stars,{frame:f.id},f.rub?'rub':'stars');
}
// Историческая цена ×2 учитывается только в доплате за купленный режим.
const multiPrice=(level,permanent)=>level===2 ? (permanent?399:99)
  : offers[`multi${level}-${permanent?'forever':'30'}`].cost;
for (const [kind,label,temporary,permanent,multi] of [
  ['vip','VIP',249,999],
  // The recording only shows the locked VIP+ panel. Keep its tariff independent.
  ['plus','VIP+ платина',249,999],
  ['fast','Быстрая крутка',99,399],
  ['multi3','Мультикрутки ×3',149,599,3],
  ['multi4','Мультикрутки ×4',199,799,4]
]) {
  register(`${kind}-30`,`${label} · 30 дней`,temporary,{kind,multi,permanent:false});
  register(`${kind}-forever`,`${label} · навсегда`,permanent,{kind,multi,permanent:true});
}
// A discounted confirmation must never turn into a full-price purchase on expiry.
for (const o of Object.values(offers)) {
  for (let from=2; from<o.multi; from++) {
    register(`${o.sku}-from${from}`,`Мультикрутки ×${o.multi} · улучшение`,o.cost-multiPrice(from,o.permanent),
      {kind:o.kind,multi:o.multi,permanent:o.permanent,from});
  }
}
Object.freeze(offers);

function requireThat(ok, message) {
  if (!ok) throw new Error(message);
}
const valid = n => Number.isSafeInteger(n) && n >= 0;
const number = n => valid(n) ? n : 0;
// Прежнее поле stars содержало игровые бонусы. Его нельзя конвертировать
// в оплату. Положительные изменения paidStars делает только обработчик XTR.
export const paidBalance = shop => (shop?.debt ?? 0) === 0 ? number(shop?.paidStars) : 0;
function sum(a,b) {
  requireThat(valid(a) && valid(b) && valid(a+b), 'Превышен лимит.');
  return a+b;
}

// Stronger boosts run first; a weaker reward keeps its entire duration.
function luckState(s,now) {
  if (s.luckUntil > now && [2,3].includes(s.luck))
    return {luck:s.luck,luckUntil:s.luckUntil,weakUntil:number(s.weakUntil)};
  if (s.weakUntil > now) return {luck:2,luckUntil:s.weakUntil,weakUntil:0};
  return {luck:1,luckUntil:0,weakUntil:0};
}

export function boost(p,times,minutes,now) {
  requireThat([2,3].includes(times) && valid(minutes) && minutes > 0 && valid(now),'Некорректный усилитель.');
  const {luck,luckUntil,weakUntil} = luckState(p.shop ?? {},now);
  const duration = minutes * 60000;
  const strong = (luck===3 ? luckUntil-now : 0) + (times===3 ? duration : 0);
  const weak = (luck===2 ? luckUntil-now : Math.max(0,weakUntil-luckUntil)) + (times===2 ? duration : 0);
  const end = sum(now,strong || weak);
  const tail = strong && weak ? sum(end,weak) : 0;
  Object.assign(p.shop ??= {}, {luck:strong ? 3 : 2,luckUntil:end,weakUntil:tail});
}

export function shopView(p,now,counts=[]) {
  const s = p.shop ?? {};
  const active = until => number(until)>now ? until : 0;
  const vipUntil = active(s.vipUntil);
  // After VIP lapses the difference between the two deadlines is frozen.
  const pausedPlus = !vipUntil && s.vipUntil && s.plusUntil>s.vipUntil
    ? (s.plusUntil===forever ? forever : s.plusUntil-s.vipUntil) : 0;
  const plusUntil = vipUntil ? active(s.plusUntil) : 0;
  const vip = plusUntil ? 2 : vipUntil ? 1 : 0;
  const totals = grades.map((_,i)=>number(counts[i]));
  const contribution = number(p.contribution);
  const unlocked = frames.filter(f=>{
    if (f.id==='vip') return vip;
    if (f.contribution) return contribution>=f.contribution;
    return s.frames?.includes(f.id) || totals[f.grade]>=f.goal;
  }).map(f=>f.id);
  // Этап уже хранится в профиле. У награды нет срока, списания или
  // отдельной записи о покупке. Она остаётся после окончания ×3/×4.
  const treeMulti = number(p.tree?.stage) >= 2;
  const multiUntil = [2,3,4].includes(s.multi) ? active(s.multiUntil) : 0;
  const multi = multiUntil ? s.multi : treeMulti ? 2 : 1;
  const boughtStorage = Math.min(10,number(s.boughtStorage));
  const starter = !!s.starter;
  const extra = number(s.bonusSlots) + boughtStorage*5 + (starter?2:0) + slots[vip];
  return {
    stars:paidBalance(s),...(s.debt>0?{debt:number(s.debt)}:{}),
    rerolls:number(s.rerolls),freeSpins:[...(s.freeSpins ?? [])],
    frames:unlocked,frame:unlocked.includes(s.frame)?s.frame:'', counts:totals,contribution,
    vip,vipUntil,plusUntil,pausedPlus,boughtStorage,starter,
    extraSlots:Math.min(extra,Math.max(0,capacityLimit-number(p.capacity))),
    fastUntil:active(s.fastUntil),multi,multiUntil,treeMulti,
    ...luckState(s,now),now
  };
}

// Both the sheet and the engine calculate the quote from their own snapshot.
export function quote(shop,capacity,sku) {
  requireThat(sku!=='multi2-30'&&sku!=='multi2-forever','Режим ×2 открывается за первый этап дерева улучшений.');
  const offer = typeof sku==='string' && offers[sku];
  requireThat(offer,'Товар не найден.');
  const {kind,multi,permanent,frame} = offer;
  let cost = offer.cost;
  let reason = '';
  let added = 0;
  let until = 0;
  if (frame && shop.frames.includes(frame)) reason = 'Рамка уже получена.';
  if (sku==='starter') {
    if (shop.starter) reason = 'Набор уже получен.';
    added = 2;
  }
  if (sku==='storage') {
    if (shop.boughtStorage>=10) reason = 'Куплены все расширения.';
    added = 5;
  }
  if (kind) {
    const previous = shop[multi?'multiUntil':`${kind}Until`];
    until = permanent ? forever : sum(shop.now,month);
    if (offer.from && (!previous || shop.multi!==offer.from || permanent!==(previous===forever)))
      reason = 'Срок или режим изменился. Открой магазин заново.';
    else if (kind==='plus' && !shop.vip) reason = 'Сначала подключи VIP.';
    else if (multi && multi<shop.multi) reason = 'Уже есть более высокий режим.';
    else if (previous && (previous===forever || !permanent)) {
      if (multi>shop.multi && permanent===(previous===forever)) {
        if (!offer.from) cost -= multiPrice(shop.multi,permanent);
        until = previous;
      } else reason = previous===forever ? 'Бессрочный доступ уже открыт.' : 'Уже активно.';
    }
    // У подписки сохраняются доход, календарь и награды даже при полной
    // вместимости. Покупатель заранее видит, сколько мест ему добавится.
    if (kind==='vip' || kind==='plus') {
      const target=kind==='plus'||shop.pausedPlus?2:1;
      const extra=Math.max(0,slots[target]-slots[shop.vip]);
      added=Math.min(extra,Math.max(0,capacityLimit-capacity));
    }
  }
  if (!reason && added && (!valid(capacity) || capacity+added>capacityLimit))
    reason = 'Не хватает места для полного расширения. Лимит — 140 мест.';
  return {offer,cost,reason,until,added};
}

export function shopAct(p,action,now,counts) {
  requireThat(valid(now),'Некорректное время.');
  const view = shopView(p,now,counts);
  const archive = view.frames.filter(id=>id!=='vip');
  if (action?.type==='frame') {
    const id = action.id;
    requireThat(id==='' || view.frames.includes(id),'Рамка пока недоступна.');
    requireThat(view.frame!==id,'Рамка уже выбрана.');
    Object.assign(p.shop ??= {},{frame:id,frames:archive});
    return {message:id?'Рамка надета':'Рамка снята'};
  }
  requireThat(action?.type==='purchase','Неизвестное действие магазина.');
  const {offer,cost,reason,until} = quote(view,p.capacity+view.extraSlots,action.sku);
  requireThat(!reason,reason);
  const {sku,kind,multi,frame,currency} = offer;
  const funds = currency==='rub' ? balance(p) : view.stars;
  requireThat(valid(funds) && funds>=cost,currency==='rub'?'Недостаточно игровых ₽.':'Недостаточно звёзд.');
  // Stage all modified fields so a failed grant cannot leave a partial purchase.
  const s = {...p.shop,frames:archive,frame:view.frame};
  const draft = {...p,shop:s};
  if (p.energy) draft.energy = {...p.energy};
  if (currency==='rub') credit(draft,-cost);
  else s.paidStars = funds-cost;
  if (frame) {
    s.frames.push(frame);
    s.frame = frame;
  } else if (sku==='starter') {
    s.starter = true;
    s.rerolls = sum(s.rerolls??0,1);
    addEnergy(draft,40,now);
    boost(draft,2,30,now);
  } else if (sku==='storage') s.boughtStorage = view.boughtStorage+1;
  else if (offer.energy) addEnergy(draft,offer.energy,now);
  else if (offer.rerolls) s.rerolls = sum(s.rerolls??0,offer.rerolls);
  else if (offer.times) boost(draft,offer.times,offer.minutes,now);
  else if (multi) {
    s.multi = multi;
    s.multiUntil = until;
  } else if (kind) {
    if (kind==='vip' && view.pausedPlus)
      s.plusUntil = view.pausedPlus===forever ? forever : sum(now,view.pausedPlus);
    s[`${kind}Until`] = until;
  } else throw new Error('Товар недоступен.');
  Object.assign(p,draft);
  return {message:frame?'Рамка надета':`Покупка: ${offer.label}`};
}
