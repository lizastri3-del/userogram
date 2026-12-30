// Деньги — сотые монеты, удача внутри расчётов — целые проценты,
// шаг вероятности длины — одна стомиллионная. В сохранении только данные JSON.
import { wordInfo, wordsFor, WORD_COUNT } from './words.js';
import { UNIT, balance, credit, safeBalance } from './currency.js';
import { addDust, applyTree, treeView, buybackRate } from './tree.js';
import { rankings } from './rankings.js';
import { journalView, claimBadge, claimReadyBadges, rememberCollection } from './journal.js';
import { ordersView, validateOrder } from './orders.js';
import { PAGE_SIZE, filterItems, filtered, query, valuable } from './catalog.js';
import { addEnergy, energyView, spinCost } from './energy.js';
import { finishCard, gradeOf, grades } from './editions.js';
import { mutationCountsOf, mutationForTicket, mutationOf, mutationTickets, winningTickets } from './mutations.js';
import { builderQuote } from './builder.js';
import { incomeAt, collectIncome, meltDust, titlesFor, chooseTitle } from './rewards.js';
import { networkView, claimFriends, isSpin } from './extras.js';
import { shopView, shopAct, paidBalance } from './shop.js';
import { seasonView, seasonAct, seasonProgress } from './season.js';
import { activeEvents, communityView, communityAct, recordFinds } from './community.js';

const DAY = 86_400_000;
const MINUTE = 60_000;
const ROLL_COST = 100;
const INITIAL_CAPACITY = 40;
const TOTAL = 100_000_000;
// Базовые миллионные доли. На каждую единицу удачи сверх ×1 переносим
// 60 521 долю от длин 6–12 к 1–5. При ×11,50 все веса ещё положительны.
const WEIGHTS = [1, 20, 500, 10_000, 50_000, 100_000, 120_000, 130_000, 140_000, 145_000, 150_000, 154_479];
const SHIFT = [...WEIGHTS.slice(0,5), -5_000, -6_000, -7_000, -8_000, -9_000, -11_000, -14_521];
const PRICES = [300_000, 40_000, 5_000, 800, 200, 100, 65, 40, 36, 32, 28, 25];
const LUCK = [30, 26, 22, 19, 16, 13, 11, 10, 9, 8, 7, 6];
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
export const priceFor = (name,issue) => PRICES[name.length - 1] + (wordInfo(name,issue)?.bonus || 0);
const boosted = (value, percent) => Math.floor(value * (100 + percent) / 100);
// Сохраняем исходную шкалу шансов вплоть до ×10, в том числе с усилителем.
// Дальше прирост плавно замедляется: иначе вес длины 12 станет отрицательным.
// Сама удача и её предел растут и дальше. Розыгрыш и подсказки используют
// одни и те же целые веса для всех длин, слов и узоров.
const chancePoints = luck => luck <= 1000 ? luck :
  1000 + 150 * (luck - 1000) / (150 + luck - 1000);
const wordRate = (luck, bonuses) => 300 + 100 * bonuses.words + Math.round(chancePoints(luck) - 100);
const patternRate = luck => Math.round(2 * (chancePoints(luck) - 100));

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function checkCredit(p, amount) {
  check(Number.isSafeInteger(amount) && safeBalance(p.coins,p.change) &&
    safeBalance(p.coins + amount,p.change), 'Достигнут лимит игровых ₽.');
}

// Выкуп округляется до целого игрового ₽ отдельно для каждого выпуска.
// Бонус заказа прибавляется после округления и не увеличивается деревом.
function buybackRubles(p,base,premium=0) {
  const rubles=base*UNIT, rate=buybackRate(p.tree?.stage);
  const bonus=Math.floor(rubles/100)*rate + Math.round((rubles%100)*rate/100);
  const amount=rubles+bonus+premium*UNIT;
  check(Number.isSafeInteger(base) && base>=0 && Number.isSafeInteger(rubles) &&
    Number.isSafeInteger(amount) && amount>=0, 'Достигнут лимит игровых ₽.');
  return amount;
}

function checkPayout(p,rubles,spent=0) {
  const next=balance(p)-spent*UNIT+rubles;
  check(Number.isSafeInteger(rubles) && rubles>=0 && Number.isSafeInteger(next) &&
    next>=0, 'Достигнут лимит игровых ₽.');
}

function secureFloat() {
  return secureSample();
}

function secureSample(spare) {
  check(globalThis.crypto?.getRandomValues, 'Не удалось запустить генератор случайных чисел.');
  const [hi, lo] = globalThis.crypto.getRandomValues(new Uint32Array(2));
  // Верхние 11 бит не входят в 53-битную выборку. Сохраняем четыре из них
  // отдельно: они независимы и от длины, и от отбрасывания неполной группы.
  if(spare)spare.bits=hi>>>28;
  return ((hi & 0x1fffff) * 2 ** 32 + lo) / 2 ** 53;
}

function draw(random, bound, spare) {
  if (typeof bound === 'bigint') {
    check(bound > 0n, 'Свободных ников этой длины нет.');
    if (random !== secureFloat) {
      // Заданный тестом квантиль. В реальной игре используем все 64 бита.
      const sample = random();
      check(Number.isFinite(sample) && sample >= 0 && sample < 1, 'Ошибка генерации. Попробуй ещё раз.');
      return BigInt(Math.floor(sample * 2 ** 53)) * bound / (1n << 53n);
    }
    const range = 1n << 64n;
    const limit = range - range % bound;
    let sample;
    do {
      const [hi, lo] = globalThis.crypto.getRandomValues(new Uint32Array(2));
      sample = (BigInt(hi) << 32n) | BigInt(lo);
    } while (sample >= limit);
    return sample % bound;
  }
  check(Number.isSafeInteger(bound) && bound > 0, 'Свободных ников этой длины нет.');
  if (random === secureFloat) {
    // Убираем неполную группу исходов даже для триллионов длинных строк.
    const limit = 2 ** 53 - (2 ** 53 % bound);
    let sample;
    do sample = secureSample(spare) * 2 ** 53;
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
  check(text.length <= WEIGHTS.length && /^[a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)?$/.test(text), 'Некорректный ник.');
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

// Ранее открытые слова получают свойство при чтении. Цена привязана к выпуску.
function traitsFor(state, name) {
  const { traits } = state.names[name];
  return wordInfo(name) && !traits.includes('Слово') ? ['Слово', ...traits] : traits;
}
function itemLuck(state, name) {
  return LUCK[name.length-1] + Math.min(3, traitsFor(state, name).length) * 2;
}

// Сначала идут строки без '_', затем блоки для каждой внутренней позиции.
// Для 1–10 сохраняется числовой формат старых миров. У 11–12 номер
// выходит за 2^53: для JSON и сортировки используем строки одинаковой ширины.
const sizes = WEIGHTS.map((_,i) => {
  const blocks = BASE + Math.max(0,i-1);
  return i < 10 ? blocks * BASE ** i : BigInt(blocks) * 36n ** BigInt(i);
});
const poolKey = n => typeof n === 'bigint' ? n.toString().padStart(19,'0') : n;
export function rank(name) {
  const pos = name.indexOf('_');
  const block = pos < 0 ? 0 : BASE + pos - 1;
  if (name.length >= 11) {
    let value = BigInt(block);
    for (const char of name) {
      if (char !== '_') value = value * 36n + BigInt(ALPHABET.indexOf(char));
    }
    return poolKey(value);
  }
  let value = block;
  for (const char of name) {
    if (char !== '_') value = value * BASE + ALPHABET.indexOf(char);
  }
  return value;
}

function unrank(length, value) {
  if (length >= 11) {
    // У блока без '_' старший разряд задаёт первую букву, у остальных — позицию '_'.
    const n = BigInt(value);
    const block = 36n ** BigInt(length-1);
    const head = Number(n / block);
    const tail = n % block;
    const digits = tail.toString(36).padStart(length-1,'0').replace(/./g,c=>ALPHABET[parseInt(c,36)]);
    if (head < BASE) return ALPHABET[head] + digits;
    const pos = head - BASE + 1;
    return digits.slice(0,pos) + '_' + digits.slice(pos);
  }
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

// Для длин 1–3 used содержит только занятые номера, для 4–12 — все
// когда-либо открытые. Во втором случае возвраты имеют свою долю шанса.
function takeName(pool, length, random) {
  const { used, returned } = pool;
  const unseen = remaining(length, used.length);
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
    if (used[mid] <= (length < 11 ? k + mid : poolKey(k + BigInt(mid)))) low = mid + 1;
    else high = mid;
  }
  const value = length < 11 ? k + low : poolKey(k + BigInt(low));
  used.splice(low, 0, value);
  return unrank(length, value);
}

function remaining(length, count) {
  return sizes[length-1] - (length < 11 ? count : BigInt(count));
}

function available(pool, length) {
  return remaining(length, pool ? pool.used.length - pool.returned.length : 0);
}
// Старый мир с восьмью пулами расширяем только при успешном выпуске.
const poolsFor = pools => WEIGHTS.map((_,i)=>pools[i] ?? {used:[], returned:[]});
const vocabulary = Array.from({length:WEIGHTS.length+1},(_,len)=>wordsFor(len).map(name=>({name,value:rank(name)})));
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

// Ровно 64 тройки: в пределах букв или цифр, в обоих направлениях.
const sequences = ['abcdefghijklmnopqrstuvwxyz','0123456789'].flatMap(chars =>
  [chars,[...chars].reverse().join('')].flatMap(s =>
    Array.from({length:s.length-2},(_,i)=>s.slice(i,i+3))));
function takePattern({used, returned}, length, random) {
  for (let attempt=0; attempt<4; attempt++) {
    const drawId = draw(random,3 * (length-2) * sequences.length);
    const pos = Math.floor(drawId / 3) % (length-2);
    const letters = n => unrank(n,draw(random,BASE ** n));
    let name;
    if (drawId % 3 === 0) {
      const half = letters(Math.ceil(length/2));
      name = half + [...half.slice(0,Math.floor(length/2))].reverse().join('');
    } else if (drawId % 3 === 1) {
      const text = letters(length-2);
      name = text.slice(0,pos) + text[pos].repeat(2) + text.slice(pos);
    } else {
      const text = letters(length-3);
      const sequence = sequences[Math.floor(drawId / (3*(length-2)))];
      name = text.slice(0,pos) + sequence + text.slice(pos);
    }
    const value = rank(name);
    const index = position(used,value);
    if (used[index] !== value) used.splice(index,0,value);
    else {
      const back = returned.indexOf(value);
      if (back === -1) continue;
      returned.splice(back,1);
    }
    return name;
  }
  return null;
}

function weightsFor(pools, luck) {
  const shift = chancePoints(luck) - 100;
  const weights = WEIGHTS.map((base,i) => base * 100 + Math.round(SHIFT[i] * shift));
  if(luck > 1000)weights[11] += TOTAL - weights.reduce((sum,n)=>sum+n,0);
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

function planRoll(state, count, luck, bonuses, random, spare) {
  const pools = poolsFor(state.pools);
  const picks = [];
  const words = wordRate(luck,bonuses);
  const patterns = patternRate(luck);
  for (let n = 0; n < count; n++) {
    const weights = weightsFor(pools, luck);
    // При целой удаче все границы кратны 100: сохраняем старый порядок
    // 100 подбилетов на миллионную долю. Дробной удаче нужны ещё 4 разряда.
    const whole = luck <= 1000 && luck % 100 === 0;
    const drawId = draw(random, whole ? TOTAL : TOTAL * 10_000, spare);
    let ticket = whole ? Math.floor(drawId/100)*100 : Math.floor(drawId/10_000);
    const feature = whole ? drawId % 100 * 100 : drawId % 10_000;
    const i = weights.findIndex(weight => (ticket -= weight) < 0);
    check(i >= 0, 'Свободных ников для всей серии не осталось.');
    // Резервируем всю серию до списания. Ошибка в середине не меняет реестр.
    if (pools[i] === state.pools[i]) {
      pools[i] = { used: pools[i].used.slice(), returned: pools[i].returned.slice() };
    }
    let special;
    if (i>=4 && feature >= 10_000-words) special = takeWord(pools[i], i+1, random);
    else if (i>=4 && feature >= 10_000-words-patterns) special = takePattern(pools[i], i+1, random);
    const name = special || takeName(pools[i], i + 1, random);
    check(!Object.hasOwn(state.names, name) || current(state, name).owner === null,
      'Ник уже занят. Обнови игру.');
    picks.push({ name, probability: weights[i] / TOTAL });
  }
  return { pools, picks };
}

export function createGame() {
  return {
    players: {}, names: {}, listings: {}, nextListing: 1,
    pools: poolsFor([]),
  };
}

// В общем мире вызывается только после проверки подписи. На устройстве
// имя нужно лишь для отображения и не определяет владельца коллекции.
export function telegramLabel(user) {
  const clean = value => typeof value === 'string' ? value
    .replace(/[\p{Cc}\p{Cs}\u2028\u2029]/gu,' ')
    .replace(/[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu,'')
    .replace(/\s+/gu,' ').trim() : '';
  const name=[clean(user?.first_name),clean(user?.last_name)].filter(Boolean).join(' ');
  const label=Array.from(name).slice(0,32).join('').trimEnd();
  if (/[\p{L}\p{N}\p{P}\p{S}]/u.test(label)) return label;
  const handle=clean(user?.username).replace(/^@/,'');
  return /^[a-zA-Z0-9_]{1,32}$/.test(handle) ? '@'+handle : '';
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
  if (!Object.hasOwn(state.players,id)) return 'Архив';
  const p = state.players[id];
  return p.hidden ? 'Скрыто' : p.label;
}

function current(state, name) {
  return state.names[name].issues.at(-1);
}

// Закрытые выпуски до появления словаря оценивались только по длине.
// Страница истории и сортировка всего реестра должны использовать одну цену.
// Сумма закрытия может включать бонус заказа. Только получатель видит
// выплату; другим остаётся та же оценка, что была у выпуска до закрытия.
const paidTo = (item,id) => item.owner===null && id!==undefined &&
  Object.hasOwn(item,'paidTo') && item.paidTo===id;
function issuePrice(name,item,id) {
  if(paidTo(item,id) && item.paid!=null)return item.paidRubles==null?item.paid:item.paidRubles/UNIT;
  if(item.value!=null)return item.value;
  // Архив до словаря: закрытие без записанной суммы не получает новую надбавку.
  if(item.owner===null && item.paid==null)return PRICES[name.length-1];
  return priceFor(name,item);
}
// Получатель видит свой выкуп, включая оценку лота перед покупкой.
// Рейтинг, пассивный доход и цена сделки по-прежнему используют свою базу.
function quoteIssue(state,id,name,item) {
  const base=issuePrice(name,item,id);
  if(item.owner===null || (item.owner!==id && !item.listingId) ||
      !(state.players[id].tree?.stage>1))return {price:base};
  const priceRubles=buybackRubles(state.players[id],base);
  return {price:priceRubles/UNIT,basePrice:base,priceRubles};
}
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
  const word = wordInfo(name);
  const edition = record.issues.push({
    owner: id, issuedAt: now, probability, favorite: false, equipped: false, listingId: null, ...card,
    ...(word && {wordTier:word.tier, wordBonus:word.bonus}),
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
  const listingId = item.listingId && Object.hasOwn(state.listings,item.listingId) ? item.listingId : null;
  const word = wordInfo(name,item);
  return {
    name, edition, finder: publicLabel(state, record.finder), owner: publicLabel(state, item.owner),
    closed: item.owner === null,
    paidToMe: paidTo(item,id),
    foundAt: record.issues[0].issuedAt, issuedAt: item.issuedAt,
    ...quoteIssue(state,id,name,item),
    ...(item.design && {legacyPremium:true}),
    ...(item.guaranteed && {guaranteed:true}),
    ...(mutationOf(item) && {mutation:item.mutation}),
    grade:item.grade??gradeOf({name,traits:traitsFor(state,name),word}),
    pinned:mine && !!item.pinned, symbolRate:item.symbolRate??10, traitRate:item.traitRate??10,
    source:item.source??'roll', closedBy:item.closedBy??'',
    ...(item.restored===true && {restored:true}),
    probability: item.probability, word,
    luck: itemLuck(state,name) / 100, traits: traitsFor(state,name).slice(),
    favorite: mine && item.favorite, equipped: mine && item.equipped, mine,
    listed: listingId !== null, listingId,
    ask: listingId ? state.listings[listingId].ask : 0,
  };
}

function ownedName(state, id, ref) {
  const name = normalize(ref?.name);
  const record = state.names[name];
  check(Object.hasOwn(state.names,name) && record.issues.length === ref.edition && current(state, name).owner === id,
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
      mutation:f.mutation ? item.mutation : undefined,
      traits:f.trait?traitsFor(state,name):[],
      luck:f.sort==='luck'?itemLuck(state,name):0,
      price:!market && (f.sort==='low'||f.sort==='high') ? quoteIssue(state,id,name,item).price:0};
  }).reverse();
  const matches=filterItems(rows,market,f,p.trades);
  const offset=pageOffset(matches.length);
  const items=matches.slice(offset,offset+PAGE_SIZE).map(r=>itemFor(state,id,r.name,r.edition));
  const catalog={source:f.source,offset,items,total:matches.length};
  if (market) catalog.marketRevision=marketRevision(state,list.length);
  return catalog;
}

function countsFor(state,p) {
  const counts=Array(grades.length).fill(0);
  for (const {name,edition} of p.history) {
    const rec=state.names[name];
    const item=rec.issues[edition-1];
    if(item.source==='builder'||item.source==='device')continue;
    counts[item.grade??gradeOf({name,word:wordInfo(name,item),traits:rec.traits})]++;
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
  // Перенос не должен ни вытеснить ники, ни выдать постоянные улучшения.
  const overflow=p.deviceMove && owned.length>capacity;
  return {
    label: p.label, hidden: p.hidden, coins: p.coins, luck: luck / 100,
    change:p.change??0, energy:energyView(p,now,events), shop, imperial:(p.shop?.imperial??0)+(p.shop?.mutationPasses??0),
    passive:earnings(state,p,now).view, season:seasonView(p,now,shop.vip),
    network:networkView(state,id),community:communityView(state,id,now), events,
    contribution:p.contribution??0,...titlesFor(p,journal),
    tree, wordCount:WORD_COUNT, wordRate:wordRate(luck,tree.bonuses)/100, patternRate:patternRate(luck)/100,
    rankings: rankingIndex ? rankingIndex.view(id) : rankings(state,id,priceFor,wordInfo),
    journal,
    mutationCounts:mutationCountsOf(p),
    orders: ordersView(p,owned,now),
    capacity:overflow?owned.length:capacity, ...(overflow && {baseCapacity:capacity}),
    slots: p.slots, rolls:journal.rolls, historyTotal:p.history.length, discoveries: p.discoveries,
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
  check(p.owned.length + count <= capacityOf(p,shopView(p,now,Array(grades.length).fill(0))), 'Не хватает мест в коллекции. Освободи или добавь места.');
}

function closeIssue(state, p, name, premium=0,reason='') {
  const pool = state.pools[name.length - 1];
  const value = rank(name);
  if (name.length <= 3) pool.used.splice(pool.used.indexOf(value), 1);
  else pool.returned.push(value);
  const item = current(state, name);
  const rubles = reason ? 0 : buybackRubles(p,issuePrice(name,item),premium);
  if(reason)item.closedBy=reason;
  else item.paidTo = item.owner;
  item.owner = null;
  item.equipped = false;
  item.favorite = false;
  p.owned.splice(p.owned.indexOf(name), 1);
  if(!reason){
    // paid сохраняет формат старых клиентов. Точное начисление и остаток
    // на балансе всегда рассчитываем в целых ₽.
    item.paid=rubles/UNIT;
    if(rubles%UNIT)item.paidRubles=rubles;
    credit(p,rubles);
  }
  return rubles/UNIT;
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
    const record=Object.hasOwn(state.names,name) ? state.names[name] : null;
    return {name,edition:(record?.issues.length??0)+1,issuedAt:now,price:card.value,
      ...card,traits:record?traitsFor(state,name):properties(name),word:wordInfo(name)};
  });
  const draft={...p,history:{length:p.history.length+found.length},quests:{...p.quests}};
  // Победитель прошлой недели может быть другим игроком. Читаем полный
  // состав участников, а личный рекорд меняем только в черновике.
  const world={players:state.players,community:state.community};
  const words=found.filter(i=>i.word).length;
  const mutationDust=state.community?.events?.exclusive?.until>now
    ? 5*found.filter(i=>i.mutation && !i.source).length : 0;
  addDust(draft,words*2+mutationDust);
  const {rolls,first}=progressQuests(state,draft,found,now);
  recordFinds(world,id,found,now,draft);
  const sales=autoSell?found.filter(item=>item.edition>1 && item.name.length>=6 &&
    !item.traits.length && item.grade<=1 && !item.design && !item.mutation):[];
  const rubles=sales.reduce((sum,item)=>sum+buybackRubles(p,item.price),0);
  checkPayout(p,rubles,spent);
  seasonProgress(draft,now,{rolls,words,sales:sales.length,originals:first,
    repeats:found.filter(i=>i.traits.includes('Повтор')).length});
  return {draft,community:world.community,sales,sold:rubles/UNIT};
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

function spin(state,id,action,now,random,mutationRandom) {
  const p=state.players[id];
  const {count,autoSell=false}=action;
  check(Number.isInteger(count) && count>=1 && count<=4 && typeof autoSell==='boolean','Проверь режим крутки.');
  checkSpace(p,count,now);
  const shop=shopView(p,now);
  check(count<=shop.multi,count===2?'Крутка ×2 пока закрыта. Заверши первый этап дерева улучшений.':
    'Мультикрутка пока закрыта. Выбери доступную крутку или открой режим в магазине.');
  const events=activeEvents(state,now);
  const energy=energyView(p,now,events);
  const cost=spinCost({...p,shop,energy},count,now);
  check(p.coins>=cost.units,'Не хватает игровых ₽ для крутки.');
  check(action.maxCost===undefined || (Number.isSafeInteger(action.maxCost) && cost.units<=action.maxCost),
    'Стоимость изменилась. Проверь крутку ещё раз.');
  const {bonuses}=treeView(p);
  const luck=luckFor(state,p,now,bonuses);
  const imperial=Math.min(count,p.shop?.imperial??0);
  const passes=Math.min(count-imperial,p.shop?.mutationPasses??0);
  // Резервируем по одному нику. Во время Luck Time пробуем три
  // независимых варианта на одном и том же пуле; два из них не выдаём.
  let pools=state.pools;
  const results=[];
  for(let i=0;i<count;i++){
    const spare=mutationRandom===secureFloat && winningTickets*(events.edition>now?3:1)<=mutationTickets/16 ? {} : null;
    let best;
    for(let n=0;n<(events.luck?3:1);n++){
      const plan=planRoll({pools,names:state.names},1,luck,bonuses,random,n===0 ? spare : null);
      const pick=plan.picks[0];
      const card=priced(pick.name,now,'',shop.freeSpins[i]??0);
      if(!best || best.card.value<card.value)best={pick,card,pools:plan.pools};
    }
    results.push({...best,spare});
    pools=best.pools;
  }
  // Resolve only the winning handle. Historical guarantees keep their ×10 value.
  for(const [index,{card,spare}] of results.entries()){
    const guaranteed=index<imperial+passes;
    const factor=events.edition>now ? 3 : 1;
    if(!guaranteed && (!mutationRandom || (spare && spare.bits!==15)))continue;
    const range=guaranteed ? winningTickets : spare ? mutationTickets/16 : mutationTickets;
    const ticket=draw(mutationRandom??random,range);
    const mutation=mutationForTicket(guaranteed ? ticket : Math.floor(ticket/factor));
    if(!mutation)continue;
    card.mutation=mutation;
    if(index<imperial){
      card.value*=10;
      card.guaranteed=true;
    }
  }
  const prepared=prepareFinds(state,id,results,now,autoSell,cost.units);
  if(cost.charges)addEnergy(p,-cost.charges,now,events);
  if(cost.tickets)p.shop.freeSpins.splice(0,cost.tickets);
  if(cost.rescue)p.freeAt=now+(10-bonuses.freeMinutes)*MINUTE;
  if(imperial)p.shop.imperial-=imperial;
  if(passes)p.shop.mutationPasses-=passes;
  p.coins-=cost.units;
  state.pools=pools;
  const result=finishSpin(state,id,results,now,prepared);
  // Перекрутка тоже вызывает finishSpin, но открытие засчитывает только spin.
  for(const {mutation} of result.items)if(mutation){
    p.mutationCounts??={};
    p.mutationCounts[mutation]=(p.mutationCounts[mutation]??0)+1;
  }
  return {...result,cost};
}

// Старые выпуски были автономными, без подписи сервера. Принимаем только
// ограниченную выборку карточек. Счета, цены и история клиента не импортируются.
export const deviceCutoff=Date.UTC(2026,11,30);
// Стабильные коды протокола: 140 самых длинных имён помещаются вместе
// с 8 КиБ подписанного запуска в лимит HTTP 16 КиБ. Порядок не менять.
const deviceDesigns=['','Aurora Edition','Black Edition','Kintsugi Edition','Imperial Edition'];
const deviceMutations=['','echo','constellation','discharge','mirror','code','split','singularity'];
export function deviceCard(name,issuedAt,item) {
  const flags=Number(!!item.favorite)+2*Number(!!item.pinned)+4*Number(!!item.equipped);
  return [name,issuedAt,deviceDesigns.indexOf(item.design??''),deviceMutations.indexOf(item.mutation??''),flags];
}
export function validDeviceCards(cards) {
  if(!Array.isArray(cards)||!cards.length||cards.length>140)return false;
  const seen=new Set();
  for(const entry of cards){
    if(!Array.isArray(entry)||entry.length!==5)return false;
    const [name,at,design,mutation,flags]=entry;
    if(typeof name!=='string'||name.length>12||!/^[a-z0-9]+(?:_[a-z0-9]+)?$/.test(name)||
       seen.has(name)||!Number.isSafeInteger(at)||at<1||at>=deviceCutoff||
       !Number.isInteger(design)||design<0||design>=deviceDesigns.length||
       !Number.isInteger(mutation)||mutation<0||mutation>=deviceMutations.length||
       !Number.isInteger(flags)||flags<0||flags>7)return false;
    seen.add(name);
  }
  return true;
}

// Этот путь вызывает только авторизованная транзакция общего мира.
// Занимаем те же позиции, что у обычного выпуска. При переиздании короткого
// ника его ранг уже удалён из used, у длинного он остаётся в returned.
export function moveDeviceCards(state,id,action,now) {
  const p=playerFor(state,id);
  check(!p.deviceMove,'В этот профиль уже переносили коллекцию.');
  check(action.confirm===true && validDeviceCards(action.cards),'Проверь сохранение на устройстве.');
  const report=placeDeviceCards(state,id,action.cards,now,false);
  p.deviceMove=report;
  return {deviceMove:report};
}

// Внутренний вызов сервера. В act и в протоколе обычных действий его нет.
// Авторство старой карточки сверяет владелец. Дату старого выпуска не подменяем.
export function restoreDeviceCard(state,id,name,mutation,now) {
  const p=playerFor(state,id);
  check(typeof name==='string' && name.length<=12 && /^[a-z0-9]+(?:_[a-z0-9]+)?$/.test(name) &&
    deviceMutations.includes(mutation) && !Object.hasOwn(state.names,name) && !p.owned.includes(name),
    'Восстановление этого ника недоступно.');
  checkSpace(p,1,now);
  const report=placeDeviceCards(state,id,[[name,now,0,deviceMutations.indexOf(mutation),0]],now,true);
  check(report.count===1,'Не удалось восстановить ник.');
}

function placeDeviceCards(state,id,cards,now,restored) {
  const p=playerFor(state,id);
  const report={count:0,already:0,blocked:[]}, ready=[];
  let pins=0, equipped=0;
  for(const name of p.owned) {
    const item=current(state,name);
    if(item.pinned)pins++;
    if(item.equipped)equipped++;
  }
  for(const [name,at,designId,mutationId,flags] of cards) {
    const design=deviceDesigns[designId],mutation=deviceMutations[mutationId];
    check(at<=now+300000,'Проверь время создания карточек.');
    const record=Object.hasOwn(state.names,name)?state.names[name]:null;
    const previous=record?.issues.at(-1);
    if(previous?.owner===id){report.already++;continue;}
    if(previous && (previous.owner!==null || record.issues.some(i=>i.source==='device'))) {
      report.blocked.push(name);
      continue;
    }
    const pool=state.pools[name.length-1], value=rank(name);
    const returned=!!record && name.length>3;
    check(returned ? pool.returned.includes(value) : pool.used[position(pool.used,value)]!==value,
      'Не удалось проверить доступность ников.');
    const card={...priced(name,now,design,0,gradeOf({name,traits:properties(name),word:wordInfo(name)})),source:'device',favorite:!!(flags&1),
      pinned:!!(flags&2)&&pins<3,equipped:!!(flags&4)&&equipped<p.slots};
    if(restored)card.restored=true;
    if(card.pinned)pins++;
    if(card.equipped)equipped++;
    if(mutation)card.mutation=mutation;
    ready.push({name,card,pool,value,returned});
  }
  if(ready.length) {
    const oldIncome=earnings(state,p,now).saved;
    for(const {name,card,pool,value,returned} of ready.reverse()){
      if(returned)pool.returned.splice(pool.returned.indexOf(value),1);
      else pool.used.splice(position(pool.used,value),0,value);
      issue(state,id,name,0,now,card);
      if(card.mutation) {
        p.mutationCounts??={};
        p.mutationCounts[card.mutation]=(p.mutationCounts[card.mutation]??0)+1;
      }
    }
    p.income=oldIncome;
    p.lastCount=0;
    report.count=ready.length;
  }
  return report;
}

function buildName(state,id,action,now) {
  const p=state.players[id];
  const {name,stars}=builderQuote(action.name);
  checkSpace(p,1,now);
  check(stars===action.stars,'Цена изменилась. Открой конструктор заново.');
  const taken=Object.hasOwn(state.names,name);
  check(!taken || current(state,name).owner===null,'Этот ник уже занят. Выбери другой.');
  check(paidBalance(p.shop)>=stars,'Недостаточно звёзд.');
  const pools=poolsFor(state.pools);
  const pool=pools[name.length-1], value=rank(name);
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
  state.pools=pools;
  p.shop.paidStars-=stars;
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
  const card=priced(replacement,now,current(state,name).design,0,item.grade);
  if(item.mutation)card.mutation=item.mutation;
  if(item.guaranteed){card.value*=10;card.guaranteed=true;}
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
  const sales = autoSell ? picks.filter(({name}) => Object.hasOwn(state.names,name) &&
    name.length >= 6 && !traitsFor(state,name).length) : [];
  const rubles = sales.reduce((sum,{name}) => sum + buybackRubles(p,priceFor(name)), 0);
  checkPayout(p,rubles,free ? 0 : count * ROLL_COST);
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
  return { items: refs.map(r => itemFor(state, id, r.name, r.edition)), sold:rubles/UNIT };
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
    total += buybackRubles(p,valuation(state,name));
  }
  checkPayout(p,total);
  if(now!==undefined)seasonProgress(p,now,{sales:names.size});
  rememberCollection(state,p);
  for (const name of names) closeIssue(state, p, name);
  return { sold: total/UNIT };
}

function deliver(state,id,action,now) {
  const name=transferable(state,id,action);
  const p=state.players[id];
  const bonus=validateOrder(p,itemFor(state,id,name),action,now);
  checkPayout(p,buybackRubles(p,valuation(state,name),bonus));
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

function perform(state,id,p,action,now,random,mutationRandom) {
  switch (action.type) {
    case 'spin':return spin(state,id,action,now,random,mutationRandom);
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
// В игре оба розыгрыша берут независимые выборки. Прогоны с заданным random
// подключают мутации только явной передачей второго генератора.
export function act(state, id, action, { now = Date.now(), random = secureFloat,
  mutationRandom = random === secureFloat ? secureFloat : null } = {}) {
  const p = playerFor(state, id);
  check(action && typeof action === 'object' && !Array.isArray(action), 'Некорректное действие.');
  const income=changesIncome.has(action.type) || (!p.income && p.owned.length && action.type!=='income')
    ? earnings(state,p,now).saved : null;
  const lot=action.type==='buy' && Object.hasOwn(state.listings,action.listingId) && state.listings[action.listingId];
  const seller=lot && state.players[current(state,lot.name).owner];
  const previous=seller && earnings(state,seller,now).saved;
  const waiting=(action.type==='skill'||action.type==='ascend') && p.energy ? {...p} : null;
  if(waiting)addEnergy(waiting,0,now,activeEvents(state,now));
  const result=perform(state,id,p,action,now,random,mutationRandom);
  if(waiting)p.energy=waiting.energy;
  if(income)p.income=income;
  if(seller)seller.income=previous;
  return result;
}
