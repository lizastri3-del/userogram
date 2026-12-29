import {credit, rub} from './currency.js';
import {gradeOf} from './editions.js';
import {mutationOf} from './mutations.js';

const DAY = 86_400_000;
const energyMemory = 80*60_000;
const weekOf = now => Math.floor((Math.floor(now / DAY) + 3) / 7);
const prize = 5300;
const events = [
  ['luck', 'Luck Time', 'Лучший из 3 ников за крутку', 300, 15],
  ['edition', 'Edition Time', 'Edition выпадают втрое чаще при крутке', 400, 15],
  ['energy', 'Energy Time', '+1 заряд каждые 40 секунд', 100, 30],
  ['fusion', 'Fusion Time', '×2 пыли за сжигание ников', 200, 30],
  ['exclusive', 'Exclusive Time', 'Шанс выбить Kintsugi Edition при крутке', 200, 30],
].map(([key,title,effect,millions,minutes]) => ({key,title,effect,goal:millions*1e6,minutes}));

function player(state,id) {
  if (typeof id !== 'string' || !Object.hasOwn(state.players,id)) throw Error('Игрок не найден.');
  return state.players[id];
}

// Сохраняем только снимок свойств выпуска. Цена и автор находки переживают продажу.
function snapshot(item) {
  const {name,edition,price,issuedAt,symbolRate=10,design='',grade,traits,word}=item;
  return {name,edition,price,issuedAt,symbolRate,design,grade:gradeOf({name,grade,traits,word}),
    ...(mutationOf(item) && {mutation:item.mutation})};
}

const demo = ref => ref.startsWith('demo:');
const participant = (state,ref) => Object.hasOwn(state.players,ref) && !demo(ref);

// Смена недели и показ таблицы используют один состав участников. Уже
// присуждённые награды остаются за прежними владельцами, включая архив.
function current(state,week) {
  const c=state.community;
  if (c?.week === week) return c;
  if (c?.week > week) throw Error('Проверь время конкурса.');
  const pending = {...c?.pending};
  const winner=c?.top?.find(({ref})=>participant(state,ref));
  if (winner) pending[c.week] = winner.ref;
  return {...c,week,pending,top:[],feed:c?.feed ?? []};
}

export function recordFinds(state,id,items,now,draft) {
  if (!items.length || demo(id)) return;
  const p = draft ?? player(state,id);
  const week = weekOf(now);
  const c = current(state,week);
  const entries = items.map(item => ({...snapshot(item),ref:id}));
  const feed = [...entries.slice().reverse(),...c.feed].slice(0,40);
  let top = c.top;
  const previous = p.weekBest?.week === week ? p.weekBest.item : null;
  const best = entries.reduce((a,b) => !a || b.price > a.price ? b : a,previous);
  if (best !== previous) {
    // Устойчивый порядок: при одинаковой цене выигрывает более ранняя находка.
    top = [...top.filter(x => x.ref !== id),best]
      .sort((a,b) => b.price-a.price || a.issuedAt-b.issuedAt).slice(0,30);
    p.weekBest = {week,item:snapshot(best)};
  }
  state.community = {...c,top,feed};
}

function progress(c,{key},now) {
  const entry = c?.events?.[key];
  if (entry?.until && entry.until <= now) return {amount:0,until:0};
  return {amount:entry?.amount ?? 0,until:entry?.until ?? 0};
}

export function activeEvents(state,now) {
  const c = state.community;
  const energy = c?.events?.energy;
  const active = {energyStart:energy?.start ?? 0,energyEnd:energy?.end ?? 0};
  const tail=energy?.previous?.filter(window=>window.end>now-energyMemory);
  if(tail?.length)active.energyWindows=tail.map(window=>({...window}));
  for (const event of events) active[event.key] = progress(c,event,now).until;
  return active;
}

export function communityView(state,id,now) {
  const p = player(state,id);
  const week = weekOf(now);
  const c = current(state,week);
  const visible = ({ref}) => participant(state,ref);
  function project(item) {
    const {ref} = item;
    const owner = Object.hasOwn(state.players,ref) && state.players[ref];
    const hidden = !owner || !!owner.hidden;
    return {...snapshot(item),label:hidden ? 'Скрыто' : owner.label,
      frame:hidden || (owner.shop?.frame==='vip' && !(owner.shop.vipUntil>now)) ? '' : owner.shop?.frame ?? '',
      hidden,mine:ref === id};
  }
  return {
    now,week,endsAt:((week+1)*7-3)*DAY,prize,
    claims:Object.keys(c.pending).filter(w => c.pending[w] === id).map(Number),
    feed:c.feed.filter(visible).map(project),top:c.top.filter(visible).map(project),
    best:p.weekBest?.week === week ? snapshot(p.weekBest.item) : null,
    contribution:p.contribution ?? 0,
    events:events.map(event => ({...event,...progress(c,event,now)})),
  };
}

export function communityAct(state,id,action,now) {
  const p = player(state,id);
  const c = current(state,weekOf(now));
  if (action?.type === 'contest') {
    const {week} = action;
    if (!Number.isSafeInteger(week) || week >= c.week || c.pending[week] !== id)
      throw Error('Награда недоступна или уже получена.');
    const imperial = (p.shop?.imperial ?? 0)+1;
    if (!Number.isSafeInteger(imperial)) throw Error('Проверь количество гарантий Imperial.');
    const pending = {...c.pending};
    delete pending[week];
    credit(p,prize);
    p.shop ??= {};
    p.shop.imperial = imperial;
    state.community = {...c,pending};
    return {message:`Ник недели: гарантия Imperial Edition и +${rub(prize)} в игре.`};
  }
  if (action?.type !== 'contribute') throw Error('Неизвестное действие.');
  const {id:key,amount} = action;
  const event = events.find(x => x.key === key);
  if (!event) throw Error('Событие не найдено.');
  const status = progress(c,event,now);
  if (status.until) throw Error('Событие уже идёт.');
  if (!Number.isSafeInteger(amount) || amount <= 0) throw Error('Введи целую сумму больше нуля.');
  const left = event.goal-status.amount;
  if (amount > left) throw Error(`Осталось собрать ${rub(left)}.`);
  const contribution = (p.contribution ?? 0)+amount;
  if (!Number.isSafeInteger(contribution)) throw Error('Слишком большая сумма вклада.');
  const until = amount === left ? now+event.minutes*60_000 : 0;
  const entry = {...c.events?.[key],amount:status.amount+amount,until};
  if (key === 'energy' && until) {
    // За 80 минут даже без ускорения запас восстановится полностью.
    // В этот период пересекаются максимум три предыдущих окна по 30 минут.
    const previous=(entry.previous??[]).filter(window=>window.end>now-energyMemory);
    if(entry.end>now-energyMemory && entry.start<entry.end)
      previous.push({start:entry.start,end:entry.end});
    if(previous.length)entry.previous=previous.slice(-3);
    else delete entry.previous;
    Object.assign(entry,{start:now,end:until});
  }
  credit(p,-amount);
  p.contribution = contribution;
  state.community = {...c,events:{...c.events,[key]:entry}};
  return {message:until ? `${event.title} начался!` : `Вклад принят: ${rub(amount)}.`};
}
