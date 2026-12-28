// Деньги — сотые монеты, удача внутри расчётов — целые проценты,
// веса длин — миллионные доли. В сохранение попадают только данные JSON.
import { wordInfo, wordsFor, WORD_COUNT } from './words.js';
import { safeBalance } from './currency.js';
import { addDust, applyTree, treeView } from './tree.js';
import { rankings } from './rankings.js';
import { journalView, claimBadge, claimReadyBadges, rememberCollection } from './journal.js';
import { ordersView, validateOrder } from './orders.js';
import { PAGE_SIZE, filterItems, filtered, query, valuable } from './catalog.js';
import { addEnergy, energyView, spinCost } from './energy.js';
import { finishCard, gradeOf } from './editions.js';
import { builderQuote } from './builder.js';
import { incomeAt, collectIncome, meltDust, titlesFor, chooseTitle } from './rewards.js';
import { networkView, claimFriends, isSpin } from './extras.js';
import { shopView, shopAct } from './shop.js';
import { seasonView, seasonAct, seasonProgress } from './season.js';
import { activeEvents, communityView, communityAct, recordFinds } from './community.js';

const DAY = 86_400_000;
const MINUTE = 60_000;
const ROLL_COST = 100;
const INITIAL_CAPACITY = 40;
const TOTAL = 1_000_000;
const WEIGHTS = [1, 20, 500, 10_000, 50_000, 150_000, 300_000, 489_479];
const PRICES = [300_000, 40_000, 5_000, 800, 200, 100, 65, 40];
const LUCK = [30, 26, 22, 19, 16, 13, 11, 10];
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const BASE = ALPHABET.length;

const sectors = [
  { type: 'coins', value: 500, label: '5 монет', short: '+5' },
  { type: 'boost', value: 15, label: 'Удача +20% на 15 минут', short: '15 мин' },
  { type: 'coins', value: 300, label: '3 монеты', short: '+3' },
  { type: 'ticket', value: 1, label: 'Билет на оформление', short: 'Билет' },
  { type: 'coins', value: 800, label: '8 монет', short: '+8' },
  { type: 'boost', value: 30, label: 'Удача +20% на 30 минут', short: '30 мин' },
  { type: 'coins', value: 200, label: '2 монеты', short: '+2' },
  { type: 'coins', value: 1_000, label: '10 монет', short: '+10' },
];
export const PRIZES = Object.freeze(sectors.map(prize => Object.freeze({ ...prize })));

const QUESTS = [
  { id: 'rolls', title: 'Сделай 3 крутки', goal: 3, reward: 150, weekly: false },
  { id: 'repeat', title: 'Найди два одинаковых знака подряд', goal: 1, reward: 200, weekly: false },
  { id: 'first', title: 'Открой 5 новых имён', goal: 5, reward: 250, weekly: false },
  { id: 'week', title: 'Сделай 30 круток за неделю', goal: 30, reward: 1_000, weekly: true },
];

const TRANSLIT = new Set(['kot','lis','mir','nebo','svet','zima','vesna']);
export const priceFor = name => PRICES[name.length - 1] + (wordInfo(name)?.bonus || 0);
const boosted = (value, percent) => Math.floor(value * (100 + percent) / 100);
const wordRate = bonuses => 3 + bonuses.words;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function checkCredit(p, amount) {
  check(Number.isSafeInteger(amount) && safeBalance(p.coins,p.change) &&
    safeBalance(p.coins + amount,p.change), 'Достигнут лимит игровых ₽.');
}

function secureFloat() {
  check(globalThis.crypto?.getRandomValues, 'Не удалось запустить генератор случайных чисел.');
  const [hi, lo] = globalThis.crypto.getRandomValues(new Uint32Array(2));
  return ((hi & 0x1fffff) * 2 ** 32 + lo) / 2 ** 53;
}

function draw(random, bound) {
  check(Number.isSafeInteger(bound) && bound > 0, 'Свободных ников этой длины нет.');
  if (random === secureFloat) {
    // Убираем неполную группу исходов даже для триллионов длинных строк.
    const limit = 2 ** 53 - (2 ** 53 % bound);
    let sample;
    do sample = random() * 2 ** 53;
    while (sample >= limit);
    return sample % bound;
  }
  // Воспроизводимые прогоны: случайность задаёт только вызывающая сторона.
  const sample = random();
  check(Number.isFinite(sample) && sample >= 0 && sample < 1, 'Ошибка генерации. Попробуй ещё раз.');
  return Math.floor(sample * bound);
}

function normalize(name) {
  check(typeof name === 'string', 'Некорректный ник.');
  const text = name.trim().replace(/^@/, '');
  check(text.length <= 8 && /^[a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)?$/.test(text), 'Некорректный ник.');
  return text.toLowerCase();
}

function properties(name) {
  const traits = [];
  if (wordInfo(name) || TRANSLIT.has(name)) traits.push('Слово');
  if (/(.)\1/.test(name)) traits.push('Повтор');
  if (name.length >= 3 && name === [...name].reverse().join('')) traits.push('Палиндром');
  for (let i = 2; i < name.length; i++) {
    const step = name.charCodeAt(i) - name.charCodeAt(i - 1);
    if (Math.abs(step) === 1 && name.charCodeAt(i - 1) - name.charCodeAt(i - 2) === step) {
      traits.push('Последовательность');
      break;
    }
  }
  return traits;
}

// Ранее открытые слова получают новую оценку и свойство при чтении.
function traitsFor(state, name) {
  const { traits } = state.names[name];
  return wordInfo(name) && !traits.includes('Слово') ? ['Слово', ...traits] : traits;
}
function itemLuck(state, name) {
  return LUCK[name.length-1] + Math.min(3, traitsFor(state, name).length) * 2;
}

// Сначала идут все строки без подчёркивания. Затем для каждой внутренней
// позиции '_' — отдельный блок из 36^(length-1) строк. Все номера точны в JS.
function size(length) {
  return BASE ** length + Math.max(0, length - 2) * BASE ** (length - 1);
}

function rank(name) {
  const pos = name.indexOf('_');
  let value = 0;
  for (const char of name) {
    if (char !== '_') value = value * BASE + ALPHABET.indexOf(char);
  }
  return pos < 0 ? value : value + BASE ** name.length + (pos - 1) * BASE ** (name.length - 1);
}

function unrank(length, value) {
  let pos = -1;
  if (value >= BASE ** length) {
    value -= BASE ** length;
    const block = BASE ** (length - 1);
    pos = 1 + Math.floor(value / block);
    value %= block;
  }
  let name = '';
  for (let i = length - 1; i >= 0; i--) {
    if (i === pos) name = '_' + name;
    else {
      name = ALPHABET[value % BASE] + name;
      value = Math.floor(value / BASE);
    }
  }
  return name;
}

// Для длин 1–3 used содержит только занятые номера, для 4–8 — все
// когда-либо открытые. Во втором случае возвраты имеют свою долю шанса.
function takeName(pool, length, random) {
  const { used, returned } = pool;
  const unseen = size(length) - used.length;
  if (returned.length && (!unseen || draw(random, 400) < Math.min(100, returned.length))) {
    const index = draw(random, returned.length);
    const value = returned[index];
    returned[index] = returned[returned.length - 1];
    returned.pop();
    return unrank(length, value);
  }

  // Ищем k-й свободный номер. Перед used[i] ровно used[i] - i свободных.
  // Выбор остаётся равномерным и при одном оставшемся имени.
  const k = draw(random, unseen);
  let low = 0;
  let high = used.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (used[mid] - mid <= k) low = mid + 1;
    else high = mid;
  }
  const value = k + low;
  used.splice(low, 0, value);
  return unrank(length, value);
}

function available(pool, length) {
  return size(length) - pool.used.length + pool.returned.length;
}

const vocabulary = Array.from({length:9},(_,len)=>wordsFor(len).map(name=>({name,value:rank(name)})));
function position(used, value) {
  let low = 0, high = used.length;
  while (low < high) {
    const mid = Math.floor((low+high)/2);
    if (used[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}
function takeWord(pool, length, random) {
  const {used, returned} = pool;
  const recycled = new Set(returned);
  const free = vocabulary[length].filter(({value}) =>
    used[position(used,value)] !== value || recycled.has(value));
  if (!free.length) return null;
  const {name, value} = free[draw(random,free.length)];
  if (recycled.has(value)) returned.splice(returned.indexOf(value),1);
  else used.splice(position(used,value),0,value);
  return name;
}

function weightsFor(pools, luck) {
  const weights = WEIGHTS.slice();
  for (let i = 2; i <= 4; i++) {
    const extra = WEIGHTS[i] * (luck - 100) / 100;
    weights[i] += extra;
    weights[7] -= extra;
  }
  let longest = -1;
  let excess = 0;
  for (let i = 0; i < weights.length; i++) {
    if (available(pools[i], i + 1)) longest = i;
    else {
      excess += weights[i];
      weights[i] = 0;
    }
  }
  if (longest >= 0) weights[longest] += excess;
  return weights;
}

function planRoll(state, count, luck, bonuses, random) {
  const pools = state.pools.slice();
  const picks = [];
  for (let n = 0; n < count; n++) {
    const weights = weightsFor(pools, luck);
    // У каждой миллионной доли ровно 100 подбилетов. Словарь не меняет ни
    // распределение длин, ни вероятность одного или двух символов.
    const drawId = draw(random, TOTAL * 100);
    let ticket = Math.floor(drawId / 100);
    const i = weights.findIndex(weight => (ticket -= weight) < 0);
    check(i >= 0, 'Свободных ников для всей серии не осталось.');
    // Резервируем всю серию до списания. Ошибка в середине не меняет реестр.
    if (pools[i] === state.pools[i]) {
      pools[i] = { used: pools[i].used.slice(), returned: pools[i].returned.slice() };
    }
    const chooseWord = i >= 4 && drawId % 100 >= 100 - wordRate(bonuses);
    const name = (chooseWord && takeWord(pools[i], i+1, random)) || takeName(pools[i], i + 1, random);
    check(!Object.hasOwn(state.names, name) || current(state, name).owner === null,
      'Ник уже занят. Обнови игру.');
    picks.push({ name, probability: weights[i] / TOTAL });
  }
  return { pools, picks };
}

export function createGame({ demo = false, now = Date.now() } = {}) {
  const state = {
    players: {}, names: {}, listings: {}, nextListing: 1,
    pools: WEIGHTS.map(() => ({ used: [], returned: [] })),
  };
  if (demo) createMarket(state, now);
  return state;
}

export function ensurePlayer(state, id, label, now = Date.now()) {
  check(typeof id === 'string' && id.length > 0, 'Не удалось определить игрока.');
  if (Object.hasOwn(state.players, id)) return;
  const safeLabel = typeof label === 'string'
    ? label.replace(/[^\p{L}\p{N}_. -]/gu, '').replace(/ +/g, ' ').trim().slice(0, 24)
    : '';
  const player = {
    label: safeLabel || 'Игрок', hidden: false, createdAt: now,
    coins: 2_000, capacity: INITIAL_CAPACITY, slots: 1, freeAt: 0,
    owned: [], history: [], lastCount: 0, discoveries: 0,
    quests: {}, prizes: [], tickets: 0, boostUntil: 0,
  };
  // Включая строковые идентификаторы, совпавшие с именами свойств объекта.
  Object.defineProperty(state.players, id, {
    value: player, enumerable: true, writable: true, configurable: true,
  });
}

function playerFor(state, id) {
  check(typeof id === 'string' && Object.hasOwn(state.players, id), 'Игрок не найден.');
  return state.players[id];
}

function publicLabel(state, id) {
  if (id === null) return 'Игра';
  const p = state.players[id];
  return p.hidden ? 'Скрыто' : p.label;
}

function current(state, name) {
  return state.names[name].issues.at(-1);
}

// Закрытые выпуски до появления словаря оценивались только по длине.
// Страница истории и сортировка всего реестра должны использовать одну цену.
const issuePrice = (name,item) => item.owner === null
  ? item.paid ?? item.value ?? PRICES[name.length-1]
  : item.value ?? priceFor(name);
const valuation = (state,name) => issuePrice(name,current(state,name));
const earnings = (state,p,now) => incomeAt(p,p.owned.reduce((total,name)=>total+valuation(state,name),0),now);

function issue(state, id, name, probability, now, card) {
  const p = state.players[id];
  if (!Object.hasOwn(state.names, name)) {
    const traits = properties(name);
    state.names[name] = {
      finder: id, traits, luck: LUCK[name.length - 1] + Math.min(3, traits.length) * 2, issues: [],
    };
    p.discoveries++;
  }
  const record = state.names[name];
  const edition = record.issues.push({
    owner: id, issuedAt: now, probability, favorite: false, equipped: false, listingId: null, ...card,
  });
  const ref = { name, edition };
  p.owned.unshift(name);
  p.history.push(ref);
  return ref;
}

function itemFor(state, id, name, edition = state.names[name].issues.length) {
  const record = state.names[name];
  const item = record.issues[edition - 1];
  const mine = item.owner === id;
  return {
    name, edition, finder: publicLabel(state, record.finder), owner: publicLabel(state, item.owner),
    closed: item.owner === null,
    paidToMe: item.owner === null && Object.hasOwn(item, 'paidTo') && item.paidTo === id,
    foundAt: record.issues[0].issuedAt, issuedAt: item.issuedAt,
    price: issuePrice(name,item),
    design:item.design??'',
    grade:item.grade??gradeOf({name,traits:traitsFor(state,name),word:wordInfo(name)}),
    pinned:mine && !!item.pinned, symbolRate:item.symbolRate??10, traitRate:item.traitRate??10,
    source:item.source??'roll', closedBy:item.closedBy??'',
    probability: item.probability, word: wordInfo(name),
    luck: itemLuck(state,name) / 100, traits: traitsFor(state,name).slice(),
    favorite: mine && item.favorite, equipped: mine && item.equipped, mine,
    listed: item.listingId !== null, listingId: item.listingId,
    ask: item.listingId ? state.listings[item.listingId].ask : 0,
  };
}

function ownedName(state, id, ref) {
  const name = normalize(ref?.name);
  const record = state.names[name];
  check(record && record.issues.length === ref.edition && current(state, name).owner === id,
    'Этот выпуск уже недоступен. Обнови коллекцию.');
  check(!current(state, name).listingId, 'Сначала сними ник с рынка.');
  return name;
}

function transferable(state, id, ref) {
  const name = ownedName(state, id, ref);
  const item = current(state, name);
  check(!item.equipped, 'Сначала убери ник из слота удачи.');
  check(!item.favorite, 'Сначала убери ник из избранного.');
  check(!item.pinned, 'Сначала открепи ник от профиля.');
  return name;
}

function luckFor(state, p, now, bonuses) {
  let luck = (now < p.boostUntil ? 120 : 100) + bonuses.luck;
  for (const name of p.owned) {
    if (current(state, name).equipped) luck += itemLuck(state,name);
  }
  const multiplier=shopView(p,now).luck;
  return Math.min(150 + bonuses.cap, luck) * multiplier;
}

function equip(state, id, ref) {
  const name = ownedName(state, id, ref);
  const p = state.players[id];
  const item = current(state, name);
  if (!item.equipped) {
    const equipped = p.owned.filter(n => current(state, n).equipped);
    if (equipped.length >= p.slots) {
      const worst = equipped.reduce((a, b) => itemLuck(state,a) < itemLuck(state,b) ? a : b);
      current(state, worst).equipped = false;
    }
  }
  item.equipped = !item.equipped;
}

function equipBest(state, p) {
  const best = p.owned.filter(n => !current(state, n).listingId)
    .sort((a, b) => itemLuck(state,b) - itemLuck(state,a) ||
      Number(current(state, b).equipped) - Number(current(state, a).equipped))
    .slice(0, p.slots);
  for (const name of p.owned) current(state, name).equipped = best.includes(name);
}

function upgradesFor(p,cap=p.capacity) {
  const extraSpace = Math.max(0, Math.round((p.capacity - INITIAL_CAPACITY) / 20));
  const capacityMax = extraSpace >= 5 || cap>=140;
  const slotsMax = p.slots >= 3;
  return [
    {
      id: 'capacity', title: 'Места в коллекции', maxed: capacityMax,
      description: capacityMax ? 'Все места открыты' : `До 20 мест · ${cap} → ${Math.min(140,cap + 20)}`,
      price: capacityMax ? 0 : 500 * 2 ** extraSpace,
    },
    {
      id: 'slots', title: 'Слоты удачи', maxed: slotsMax,
      description: slotsMax ? 'Все слоты открыты' : `Ещё один слот · ${p.slots} → ${p.slots + 1}`,
      price: slotsMax ? 0 : 750 * p.slots,
    },
  ];
}

function questPeriod(weekly, now) {
  const day = Math.floor(now / DAY);
  return weekly ? Math.floor((day + 3) / 7) : day; // 01.01.1970 — четверг
}

function questsFor(p, now, bonuses=treeView(p).bonuses) {
  return QUESTS.map(q => {
    const saved = p.quests[q.id];
    const active = saved?.period === questPeriod(q.weekly, now);
    const claimed = active && saved.claimed;
    const earned = active && saved.progress >= q.goal ? saved.reward ?? 0 : 0;
    const reward = claimed ? (saved.reward ?? q.reward) : Math.max(earned,boosted(q.reward,bonuses.quests));
    return { ...q, reward, progress: active ? saved.progress : 0, claimed };
  });
}

function progressQuests(state, p, refs, now) {
  const rolls = refs.filter(r => isSpin(r.source)).length;
  const delta = {
    rolls, week: rolls,
    first: refs.filter(r => r.edition === 1).length,
    repeat: Number(refs.some(r => r.source!=='builder' && (r.traits??state.names[r.name].traits).includes('Повтор'))),
  };
  for (const quest of questsFor(p, now)) {
    p.quests[quest.id] = {
      period: questPeriod(quest.weekly, now), claimed: quest.claimed, reward:quest.reward,
      progress: Math.min(quest.goal, quest.progress + delta[quest.id]),
    };
  }
  return delta;
}

function wheelFor(p, now) {
  const last = p.prizes.at(-1);
  const nextAt = last ? (Math.floor(last.at / DAY) + 1) * DAY : 0;
  const ready = now >= nextAt;
  return {
    ready, day: ready ? p.prizes.length % 7 + 1 : last.day, nextAt,
    tickets: p.tickets, boostUntil: p.boostUntil, lastPrize: last ? { ...last } : null,
  };
}

function spinWheel(p, now, random) {
  const { ready, day } = wheelFor(p, now);
  check(ready, 'Сегодня колесо уже крутили. Возвращайся завтра!');
  const index = day === 7 ? sectors.findIndex(s => s.type === 'ticket') : draw(random, sectors.length);
  const prize = sectors[index];
  const result={index,day};
  if (prize.type === 'coins') {
    const amount=boosted(prize.value,treeView(p).bonuses.wheel);
    checkCredit(p, amount);
    p.coins += amount;
    result.amount=amount;
  }
  if (prize.type === 'boost') p.boostUntil = Math.max(now, p.boostUntil) + prize.value * MINUTE;
  if (prize.type === 'ticket') p.tickets++;
  p.prizes.push({ ...result, at: now });
  return result;
}

function marketRevision(state, active) {
  // Каждое размещение учитываем один раз, каждый закрытый лот — ещё раз.
  const created = state.nextListing - 1;
  return created + (created - active);
}

export function getCatalog(state,id,f) {
  const p=playerFor(state,id);
  const market=f.source==='market';
  const list=market ? Object.values(state.listings) : p.history;
  const pageOffset=total=>Math.min(f.offset,Math.floor(Math.max(0,total-1)/PAGE_SIZE)*PAGE_SIZE);
  if(!market && f.tab===1 && (!f.sort || f.sort==='new') && !filtered(f) && !query(f)){
    const total=list.length, offset=pageOffset(total), end=total-offset;
    const items=list.slice(Math.max(0,end-PAGE_SIZE),end).reverse()
      .map(r=>itemFor(state,id,r.name,r.edition));
    return {source:f.source,offset,items,total};
  }
  // Полные данные о никах и владельцах строим только для одной страницы.
  const rows=list.map(({name,edition,ask})=>{
    const record=state.names[name];
    const number=edition ?? record.issues.length;
    const item=record.issues[number-1];
    const {owner}=item;
    return {name,edition:number,ask,mine:owner===id,closed:owner===null,
      traits:f.trait?traitsFor(state,name):[],
      luck:f.sort==='luck'?itemLuck(state,name):0,
      price:!market && (f.sort==='low'||f.sort==='high') ? issuePrice(name,item):0};
  }).reverse();
  const matches=filterItems(rows,market,f,p.trades);
  const offset=pageOffset(matches.length);
  const items=matches.slice(offset,offset+PAGE_SIZE).map(r=>itemFor(state,id,r.name,r.edition));
  const catalog={source:f.source,offset,items,total:matches.length};
  if (market) catalog.marketRevision=marketRevision(state,list.length);
  return catalog;
}

function countsFor(state,p) {
  const counts=Array(10).fill(0);
  for (const {name,edition} of p.history) {
    const rec=state.names[name];
    const item=rec.issues[edition-1];
    if(item.source==='builder')continue;
    counts[item.grade??gradeOf({name,word:wordInfo(name),traits:rec.traits})]++;
  }
  return counts;
}
const capacityOf=(p,shop)=>Math.min(140,p.capacity+shop.extraSlots);

export function getView(state, id, now = Date.now(), {historyLimit=Infinity,marketLimit=Infinity,rankingIndex}={}) {
  const p = playerFor(state, id);
  const tree = treeView(p);
  const luck = luckFor(state, p, now,tree.bonuses);
  const weights = weightsFor(state.pools, luck);
  const fromRef = ({ name, edition }) => itemFor(state, id, name, edition);
  const owned = p.owned.map(name => itemFor(state, id, name));
  const lots=Object.values(state.listings);
  const journal=journalView(state,id,wordInfo);
  const shop=shopView(p,now,countsFor(state,p));
  const events=activeEvents(state,now);
  const capacity=capacityOf(p,shop);
  return {
    label: p.label, hidden: p.hidden, coins: p.coins, luck: luck / 100,
    change:p.change??0, energy:energyView(p,now,events), shop, imperial:p.shop?.imperial??0,
    passive:earnings(state,p,now).view, season:seasonView(p,now,shop.vip),
    network:networkView(state,id),community:communityView(state,id,now), events,
    contribution:p.contribution??0,...titlesFor(p,journal),
    tree, wordCount:WORD_COUNT, wordRate:wordRate(tree.bonuses),
    rankings: rankingIndex ? rankingIndex.view(id) : rankings(state,id,priceFor,wordInfo),
    journal,
    orders: ordersView(p,owned,now),
    capacity, slots: p.slots, rolls:journal.rolls, historyTotal:p.history.length, discoveries: p.discoveries,
    owned,
    history: p.history.slice(Math.max(0,p.history.length-historyLimit)).reverse().map(fromRef),
    marketTotal:lots.length,
    marketRevision:marketRevision(state,lots.length),
    market: lots.slice(Math.max(0,lots.length-marketLimit)).reverse().map(lot => itemFor(state, id, lot.name)),
    trades: (p.trades||[]).map(({withId,...trade})=>({...trade,partner:publicLabel(state,withId)})),
    last: p.history.slice(p.history.length - p.lastCount).map(fromRef),
    odds: weights.map((weight, i) => ({
      length: i + 1, probability: weight / TOTAL, price: PRICES[i],
      free: i < 2 ? available(state.pools[i], i + 1) : null,
    })),
    quests: questsFor(p, now,tree.bonuses), upgrades: upgradesFor(p,capacity), wheel: wheelFor(p, now), freeAt: p.freeAt,
  };
}

function checkSpace(p, count, now) {
  check(p.owned.length + count <= capacityOf(p,shopView(p,now,Array(10).fill(0))), 'Не хватает мест в коллекции. Освободи или добавь места.');
}

function closeIssue(state, p, name, premium=0,reason='') {
  const pool = state.pools[name.length - 1];
  const value = rank(name);
  if (name.length <= 3) pool.used.splice(pool.used.indexOf(value), 1);
  else pool.returned.push(value);
  const item = current(state, name);
  if(reason)item.closedBy=reason;
  else item.paidTo = item.owner;
  item.owner = null;
  item.equipped = false;
  item.favorite = false;
  p.owned.splice(p.owned.indexOf(name), 1);
  const price = reason ? 0 : (item.value ?? priceFor(name))+premium;
  if(!reason){
    item.paid=price;
    p.coins += price;
  }
  return price;
}

function drawDesign(random,events) {
  const sample=draw(random,10_000);
  const n=events.edition ? 3 : 1;
  if(sample<50*n)return 'Aurora Edition';
  if(sample<200*n)return 'Black Edition';
  if(events.exclusive && sample<300*n)return 'Kintsugi Edition';
  return '';
}

function priced(name,now,design,minimum,grade) {
  return finishCard({name,grade,price:priceFor(name),word:wordInfo(name),traits:properties(name)},
    now,design,minimum);
}

// До выдачи проверяем все начисления на маленьком черновике. История нужна
// дереву только для подсчёта пыли; в кэше остаются сами профиль и массив.
function prepareFinds(state,id,results,now,autoSell,spent=0) {
  const p=state.players[id];
  const found=results.map(({pick:{name},card})=>{
    const record=state.names[name];
    return {name,edition:(record?.issues.length??0)+1,issuedAt:now,price:card.value,
      ...card,traits:record?traitsFor(state,name):properties(name),word:wordInfo(name)};
  });
  const draft={...p,history:{length:p.history.length+found.length},quests:{...p.quests}};
  const world={players:{[id]:draft},community:state.community};
  const words=found.filter(i=>i.word).length;
  addDust(draft,words*2);
  const {rolls,first}=progressQuests(state,draft,found,now);
  recordFinds(world,id,found,now);
  const sales=autoSell?found.filter(item=>item.edition>1 && item.name.length>=6 &&
    !item.traits.length && item.grade<=1 && !item.design):[];
  const sold=sales.reduce((sum,item)=>sum+item.price,0);
  checkCredit(p,sold-spent);
  seasonProgress(draft,now,{rolls,words,sales:sales.length,originals:first,
    repeats:found.filter(i=>i.traits.includes('Повтор')).length});
  return {draft,community:world.community,sales,sold};
}

function finishSpin(state,id,results,now,{draft,community,sales,sold}) {
  const p=state.players[id];
  const refs=results.map(({pick,card})=>issue(state,id,pick.name,pick.probability,now,card));
  p.lastCount=refs.length;
  if(draft.tree)p.tree=draft.tree;
  if(draft.weekBest)p.weekBest=draft.weekBest;
  p.season=draft.season;
  p.quests=draft.quests;
  state.community=community;
  if(sales.length)rememberCollection(state,p);
  for(const item of sales)closeIssue(state,p,item.name);
  return {items:refs.map(r=>itemFor(state,id,r.name,r.edition)),sold};
}

function spin(state,id,action,now,random) {
  const p=state.players[id];
  const {count,autoSell=false}=action;
  check(Number.isInteger(count) && count>=1 && count<=4 && typeof autoSell==='boolean','Проверь режим крутки.');
  checkSpace(p,count,now);
  const shop=shopView(p,now);
  check(count<=shop.multi,'Мультикрутка пока закрыта. Выбери ×1 или открой режим в магазине.');
  const events=activeEvents(state,now);
  const energy=energyView(p,now,events);
  const cost=spinCost({...p,shop,energy},count,now);
  check(p.coins>=cost.units,'Не хватает игровых ₽ для крутки.');
  check(action.maxCost===undefined || (Number.isSafeInteger(action.maxCost) && cost.units<=action.maxCost),
    'Стоимость изменилась. Проверь крутку ещё раз.');
  const {bonuses}=treeView(p);
  const luck=luckFor(state,p,now,bonuses);
  const imperial=Math.min(count,p.shop?.imperial??0);
  // Резервируем по одному нику. Во время Luck Time пробуем три
  // независимых варианта на одном и том же пуле; два из них не выдаём.
  let pools=state.pools;
  const results=[];
  for(let i=0;i<count;i++){
    let best;
    for(let n=0;n<(events.luck?3:1);n++){
      const plan=planRoll({pools,names:state.names},1,luck,bonuses,random);
      const pick=plan.picks[0];
      const design=i<imperial?'Imperial Edition':drawDesign(random,events);
      const card=priced(pick.name,now,design,shop.freeSpins[i]??0);
      if(!best || best.card.value<card.value)best={pick,card,pools:plan.pools};
    }
    results.push(best);
    pools=best.pools;
  }
  const prepared=prepareFinds(state,id,results,now,autoSell,cost.units);
  if(cost.charges)addEnergy(p,-cost.charges,now,events);
  if(cost.tickets)p.shop.freeSpins.splice(0,cost.tickets);
  if(cost.rescue)p.freeAt=now+(10-bonuses.freeMinutes)*MINUTE;
  if(imperial)p.shop.imperial-=imperial;
  p.coins-=cost.units;
  state.pools=pools;
  return {...finishSpin(state,id,results,now,prepared),cost};
}

function buildName(state,id,action,now) {
  const p=state.players[id];
  const {name,stars}=builderQuote(action.name);
  checkSpace(p,1,now);
  check(stars===action.stars,'Цена изменилась. Открой конструктор заново.');
  const taken=Object.hasOwn(state.names,name);
  check(!taken || current(state,name).owner===null,'Этот ник уже занят. Выбери другой.');
  check((p.shop?.stars??0)>=stars,'Недостаточно игровых звёзд.');
  const pool=state.pools[name.length-1], value=rank(name);
  const card={...priced(name,now),source:'builder'};
  treeView({...p,history:{length:p.history.length+1}});
  if(taken){
    const index=pool.returned.indexOf(value);
    check(index>=0,'Этот ник недоступен.');
    pool.returned.splice(index,1);
  }else {
    // Конструктор может открыть оригинал, но не считается круткой.
    seasonProgress(p,now,{originals:1});
    progressQuests(state,p,[{name,edition:1,source:'builder'}],now);
    pool.used.splice(position(pool.used,value),0,value);
  }
  p.shop.stars-=stars;
  const ref=issue(state,id,name,0,now,card);
  p.lastCount=1;
  return {items:[itemFor(state,id,ref.name,ref.edition)],message:`Выпущен @${name}`};
}

function melt(state,id,action,now) {
  const p=state.players[id];
  const batch=action.type==='smelt';
  const items=batch ? action.items : [action];
  check(action.confirm===true,'Подтверди закрытие выпуска.');
  if(batch){
    check(Object.keys(action).length===4 && ['type','items','confirm','expectedDust'].every(k=>Object.hasOwn(action,k))
      && Array.isArray(items) && items.length>=1 && items.length<=140,'Проверь данные плавильни.');
  }
  // Только старый автономный melt может не прислать оценку.
  const quoted=batch || Object.hasOwn(action,'expectedDust');
  if(quoted)check(Number.isSafeInteger(action.expectedDust) && action.expectedDust>0,'Проверь данные плавильни.');
  const fusion=!!activeEvents(state,now).fusion;
  const names=new Set();
  let dust=0;
  for(const ref of items){
    if(batch)check(ref && typeof ref==='object' && !Array.isArray(ref) && Object.keys(ref).length===2
      && Object.hasOwn(ref,'name') && Object.hasOwn(ref,'edition') && Number.isSafeInteger(ref.edition)
      && ref.edition>0 && normalize(ref.name)===ref.name,'Проверь выпуск для плавильни.');
    const name=transferable(state,id,ref);
    check(!names.has(name),'Один ник указан несколько раз.');
    names.add(name);
    dust+=meltDust(itemFor(state,id,name).grade,fusion);
  }
  check(!quoted || dust>=action.expectedDust,'Количество пыли уменьшилось. Подтверди плавку заново.');
  // addDust проверяет лимит всей суммы до первой записи.
  addDust(p,dust);
  rememberCollection(state,p);
  for(const name of names)closeIssue(state,p,name,0,'melt');
  return batch ? {dust} : {dust,message:`Переплавлено · +${dust} пыли`};
}

function reroll(state,id,action,now,random) {
  const p=state.players[id];
  const name=transferable(state,id,action);
  const item=itemFor(state,id,name);
  check(action.confirm===true,'Подтверди закрытие выпуска.');
  check(p.shop?.rerolls>0,'Нужна перекрутка из магазина или батлпасса.');
  const pool=state.pools[name.length-1];
  check(available(pool,name.length)>0,'Все другие ники этой длины заняты.');
  const next={used:pool.used.slice(),returned:pool.returned.slice()};
  const replacement=takeName(next,name.length,random);
  // При перекрутке фиксируем редкость до расчёта цены новой строки.
  const card=priced(replacement,now,item.design,0,item.grade);
  card.source='reroll';
  const results=[{pick:{name:replacement,probability:1},card}];
  const prepared=prepareFinds(state,id,results,now,false);
  rememberCollection(state,p);
  p.shop.rerolls--;
  state.pools[name.length-1]=next;
  closeIssue(state,p,name,0,'reroll');
  return finishSpin(state,id,results,now,prepared);
}

// Поддержка сохранений и автономных сценариев до 2.0. В Mini App
// выпускаются только ники с проверкой затрат и режима.
function roll(state, id, { count, autoSell = false }, now, random) {
  const p = state.players[id];
  check(Number.isInteger(count) && count >= 1 && count <= 4, 'Выбери от 1 до 4 круток.');
  check(typeof autoSell === 'boolean', 'Проверь настройку автопродажи.');
  checkSpace(p, count, now);
  const free = count === 1 && p.coins < ROLL_COST && now >= p.freeAt;
  check(free || p.coins >= ROLL_COST * count, 'Не хватает монет для крутки.');
  const {bonuses}=treeView(p);
  const { pools, picks } = planRoll(state, count, luckFor(state, p, now,bonuses), bonuses, random);
  const sales = autoSell ? picks.filter(({name}) => state.names[name]?.issues.length &&
    name.length >= 6 && !traitsFor(state,name).length) : [];
  const sold = sales.reduce((sum,{name}) => sum + priceFor(name), 0);
  checkCredit(p, sold - (free ? 0 : count * ROLL_COST));
  const draft={...p,history:{length:p.history.length+count}};
  addDust(draft, picks.filter(({name})=>wordInfo(name)).length * 2);
  treeView(draft);
  if(draft.tree)p.tree=draft.tree;
  state.pools = pools;
  if (free) p.freeAt = now + (10 - bonuses.freeMinutes) * MINUTE;
  else p.coins -= count * ROLL_COST;

  const refs = picks.map(({ name, probability }) => issue(state, id, name, probability, now));
  p.lastCount = count;
  progressQuests(state, p, refs, now);
  if (sales.length) rememberCollection(state, p);
  for (const {name} of sales) closeIssue(state, p, name);
  return { items: refs.map(r => itemFor(state, id, r.name, r.edition)), sold };
}

function sell(state, id, { items, confirmOriginal = false, bulk = false, confirmValuable = false }, now) {
  const p = state.players[id];
  check(Array.isArray(items) && items.length > 0 && items.length <= 140, 'Выбери ники для сдачи.');
  check(typeof confirmOriginal === 'boolean', 'Проверь подтверждение сдачи оригиналов.');
  check(typeof bulk === 'boolean' && typeof confirmValuable === 'boolean', 'Проверь подтверждение сдачи.');
  const many=bulk || items.length>1;
  const names = new Set();
  let total = 0;
  // Полностью проверяем состав до закрытия любого из выпусков.
  for (const ref of items) {
    const name = transferable(state, id, ref);
    check(!names.has(name), 'Один ник указан несколько раз.');
    check(!many || confirmValuable || !valuable(itemFor(state,id,name)),
      'Подтверди сдачу коротких ников, английских слов и других ценных выпусков.');
    check(ref.edition !== 1 || confirmOriginal, 'Подтверди сдачу: оригинал исчезнет навсегда.');
    names.add(name);
    total += valuation(state,name);
  }
  checkCredit(p, total);
  if(now!==undefined)seasonProgress(p,now,{sales:names.size});
  rememberCollection(state,p);
  for (const name of names) closeIssue(state, p, name);
  return { sold: total };
}

function deliver(state,id,action,now) {
  const name=transferable(state,id,action);
  const p=state.players[id];
  const bonus=validateOrder(p,itemFor(state,id,name),action,now);
  checkCredit(p,valuation(state,name)+bonus);
  seasonProgress(p,now,{orders:1,sales:1});
  rememberCollection(state,p);
  const sold=closeIssue(state,p,name,bonus);
  p.orders={...p.orders,[action.id]:action.day};
  return {sold,bonus};
}

function list(state, id, action) {
  const name = transferable(state, id, action);
  const { ask } = action;
  check(Number.isInteger(ask) && ask >= 1 && ask <= 1_000_000_000, 'Укажи цену от 230 до 230 000 000 000 игровых ₽.');
  const listingId = `lot-${state.nextListing++}`;
  state.listings[listingId] = { name, ask };
  current(state, name).listingId = listingId;
}

function trade(state, id, { type, listingId, ask }, now) {
  check(typeof listingId === 'string' && Object.hasOwn(state.listings, listingId),
    'Лот уже куплен или снят с рынка.');
  const lot = state.listings[listingId];
  const item = current(state, lot.name);
  if (type === 'cancel') {
    check(item.owner === id, 'Снять можно только свой лот.');
  } else {
    const buyer = state.players[id];
    const seller = state.players[item.owner];
    check(item.owner !== id, 'Это твой лот.');
    check(ask === lot.ask, 'Цена изменилась. Проверь лот ещё раз.');
    check(buyer.coins >= ask, 'Не хватает игровых ₽ на покупку.');
    checkSpace(buyer, 1,now);
    const proceeds = ask - Math.floor(ask / 20);
    checkCredit(buyer, -ask);
    checkCredit(seller, proceeds);
    seasonProgress(seller,now,{sales:1});
    rememberCollection(state,seller);
    const deal={name:lot.name,edition:state.names[lot.name].issues.length,at:now,ask,fee:ask-proceeds};
    buyer.trades=[{...deal,withId:item.owner,delta:-ask},...(buyer.trades||[])].slice(0,50);
    seller.trades=[{...deal,withId:id,delta:proceeds},...(seller.trades||[])].slice(0,50);
    buyer.coins -= ask;
    seller.coins += proceeds;
    seller.owned.splice(seller.owned.indexOf(lot.name), 1);
    buyer.owned.unshift(lot.name);
    item.owner = id;
  }
  item.listingId = null;
  delete state.listings[listingId];
}

function createMarket(state, now) {
  const sellers = ['Мира', 'Ян', 'Лада'];
  const lots = [
    ['ivy', 7_500], ['noon', 1_450], ['pixel', 480], ['silver', 325],
    ['orbit_7', 175], ['abc123xy', 210], ['mint', 1_200], ['sunrise', 250],
  ];
  sellers.forEach((label, i) => ensurePlayer(state, `demo:${i}`, label, now - DAY));
  // Демоимена занимают места в том же реестре. У продавцов сохраняются
  // расходы, находки и выручка; у нового игрока коллекция остаётся пустой.
  function seed(id, name, at) {
    const p = state.players[id];
    const pool = state.pools[name.length - 1];
    const value = rank(name);
    const returned = pool.returned.indexOf(value);
    checkCredit(p, -ROLL_COST);
    if (returned < 0) {
      pool.used.push(value);
      pool.used.sort((a, b) => a - b);
    } else pool.returned.splice(returned, 1);
    const probability = WEIGHTS[name.length - 1] / TOTAL;
    p.coins -= ROLL_COST;
    const ref = issue(state, id, name, probability, at);
    p.lastCount = 1;
    progressQuests(state, p, [ref], at);
    return ref;
  }
  const first = seed('demo:1', 'silver', now - DAY / 2);
  sell(state, 'demo:1', { items: [first], confirmOriginal: true });
  lots.forEach(([name, ask], i) => {
    const id = `demo:${i % sellers.length}`;
    const ref = seed(id, name, now - (lots.length - i) * MINUTE);
    list(state, id, { ...ref, ask:Math.max(ask,priceFor(name)+25) });
  });
}

function perform(state,id,p,action,now,random) {
  switch (action.type) {
    case 'spin':return spin(state,id,action,now,random);
    case 'build':return buildName(state,id,action,now);
    case 'melt':case 'smelt':return melt(state,id,action,now);
    case 'reroll':return reroll(state,id,action,now,random);
    case 'title':return chooseTitle(p,journalView(state,id,wordInfo),action.id);
    case 'income':return collectIncome(p,earnings(state,p,now));
    case 'friends':return claimFriends(state,id,addEnergy,now,activeEvents(state,now));
    case 'contribute':case 'contest':return communityAct(state,id,action,now);
    case 'pin':{
      const name=ownedName(state,id,action);
      const item=current(state,name);
      check(item.pinned||p.owned.filter(n=>current(state,n).pinned).length<3,'В профиле уже закреплено три ника.');
      item.pinned=!item.pinned;
      return {message:item.pinned?'Ник закреплён в профиле':'Ник откреплён'};
    }
    case 'frame':case 'purchase':case 'pass':case 'calendar':case 'mission':{
      // Начисление не должно менять профиль, пока не проверены чек и срок.
      const draft={...p,shop:structuredClone(p.shop)};
      const vip=shopView(p,now).vip;
      if(p.energy)addEnergy(draft,0,now,activeEvents(state,now));
      const result=['purchase','frame'].includes(action.type)
        ?shopAct(draft,action,now,countsFor(state,p)):seasonAct(draft,action,now,vip);
      Object.assign(p,draft);
      return result;
    }
    case 'roll': return roll(state, id, action, now, random);
    case 'wheel': return spinWheel(p, now, random);
    case 'sell': return sell(state, id, action,now);
    case 'order': return deliver(state,id,action,now);
    case 'skill': return applyTree(p,action);
    case 'ascend': {
      // Бонус от старого дерева сохраняется у уже выполненных заданий до конца их периода.
      const earned = questsFor(p,now).filter(q => !q.claimed && q.progress >= q.goal);
      const draft = {...p};
      const result = applyTree(draft,action);
      checkCredit(p,result.reward);
      p.tree = draft.tree;
      p.coins = draft.coins;
      for (const q of earned) p.quests[q.id].reward = q.reward;
      return result;
    }
    case 'badge': case 'badges': {
      const draft = {...p};
      const world = {names:state.names,players:{[id]:draft}};
      const result = action.type==='badge' ? claimBadge(world,id,action.id,wordInfo)
        : claimReadyBadges(world,id,wordInfo);
      checkCredit(p,result.reward);
      p.badges = draft.badges;
      p.coins = draft.coins;
      return result;
    }
    case 'favorite': {
      const item = current(state, ownedName(state, id, action));
      item.favorite = !item.favorite;
      break;
    }
    case 'equip': equip(state, id, action); break;
    case 'best': equipBest(state, p); break;
    case 'list': list(state, id, action); break;
    case 'cancel':
    case 'buy': trade(state, id, action, now); break;
    case 'upgrade': {
      const upgrade = upgradesFor(p,capacityOf(p,shopView(p,now))).find(u => u.id === action.id);
      check(upgrade && !upgrade.maxed, 'Улучшение недоступно.');
      check(p.coins >= upgrade.price, 'Не хватает игровых ₽ на улучшение.');
      checkCredit(p, -upgrade.price);
      p.coins -= upgrade.price;
      if (upgrade.id === 'slots') p.slots++;
      else p.capacity += 20;
      break;
    }
    case 'claim': {
      const q = questsFor(p, now).find(row => row.id === action.id);
      check(q && q.progress >= q.goal, 'Задание ещё не выполнено.');
      check(!q.claimed, 'Награда уже получена.');
      checkCredit(p, q.reward);
      p.coins += q.reward;
      p.quests[q.id].claimed = true;
      p.quests[q.id].reward = q.reward;
      break;
    }
    case 'privacy':
      check(typeof action.hidden === 'boolean', 'Проверь настройку приватности.');
      p.hidden = action.hidden;
      break;
    default: throw new Error('Неизвестное действие.');
  }
  return {};
}

const changesIncome=new Set(['spin','build','melt','smelt','reroll','roll','buy','order','sell','purchase']);
export function act(state, id, action, { now = Date.now(), random = secureFloat } = {}) {
  const p = playerFor(state, id);
  check(action && typeof action === 'object' && !Array.isArray(action), 'Некорректное действие.');
  const income=changesIncome.has(action.type) || (!p.income && p.owned.length && action.type!=='income')
    ? earnings(state,p,now).saved : null;
  const lot=action.type==='buy' && Object.hasOwn(state.listings,action.listingId) && state.listings[action.listingId];
  const seller=lot && state.players[current(state,lot.name).owner];
  const previous=seller && earnings(state,seller,now).saved;
  const waiting=(action.type==='skill'||action.type==='ascend') && p.energy ? {...p} : null;
  if(waiting)addEnergy(waiting,0,now,activeEvents(state,now));
  const result=perform(state,id,p,action,now,random);
  if(waiting)p.energy=waiting.energy;
  if(income)p.income=income;
  if(seller)seller.income=previous;
  return result;
}
