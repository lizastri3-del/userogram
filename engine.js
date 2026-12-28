// Деньги — сотые монеты, удача внутри расчётов — целые проценты,
// веса длин — миллионные доли. В сохранение попадают только данные JSON.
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
export const PRIZES = Object.freeze(sectors.map(({ type, label, short }) =>
  Object.freeze({ type, label, short })));

const QUESTS = [
  { id: 'rolls', title: 'Сделай 3 крутки', goal: 3, reward: 150, weekly: false },
  { id: 'repeat', title: 'Найди два одинаковых знака подряд', goal: 1, reward: 200, weekly: false },
  { id: 'first', title: 'Открой 5 новых имён', goal: 5, reward: 250, weekly: false },
  { id: 'week', title: 'Сделай 30 круток за неделю', goal: 30, reward: 1_000, weekly: true },
];

const WORDS = new Set(`
  ace air angel apple aqua arch art ash atlas aurora autumn bear berry bird black blue
  bunny byte candy cat cherry cloud code comet coral crown crystal dark dawn day dream
  dusk echo ember fire fish flame flower forest fox frost galaxy game ghost gold green
  happy heart hero home honey ice iris ivy jade jazz king kitty lake leaf lemon light
  lily lion love lucky luna magic mango mars mint moon music neon night ninja north
  nova ocean orbit orbital owl panda pearl phoenix pink pixel planet play pop queen
  rain rainbow red river robot rocket rose ruby sea shadow silver sky snow solar spark
  star stone storm summer sun sunrise sunset tea tiger time tree violet water wave
  white wild wind winter wolf world zen zero kot lis mir more nebo svet zima vesna
`.trim().split(/\s+/));

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function checkCredit(p, amount) {
  check(Number.isSafeInteger(p.coins + amount), 'Достигнут лимит монет.');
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
  if (WORDS.has(name)) traits.push('Слово');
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

function planRoll(state, count, luck, random) {
  const pools = state.pools.slice();
  const picks = [];
  for (let n = 0; n < count; n++) {
    const weights = weightsFor(pools, luck);
    let ticket = draw(random, TOTAL);
    const i = weights.findIndex(weight => (ticket -= weight) < 0);
    check(i >= 0, 'Свободных ников для всей серии не осталось.');
    // Резервируем всю серию до списания. Ошибка в середине не меняет реестр.
    if (pools[i] === state.pools[i]) {
      pools[i] = { used: pools[i].used.slice(), returned: pools[i].returned.slice() };
    }
    const name = takeName(pools[i], i + 1, random);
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

function issue(state, id, name, probability, now) {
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
    owner: id, issuedAt: now, probability, favorite: false, equipped: false, listingId: null,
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
    foundAt: record.issues[0].issuedAt, issuedAt: item.issuedAt,
    price: PRICES[name.length - 1], probability: item.probability,
    luck: record.luck / 100, traits: record.traits.slice(),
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
  return name;
}

function luckFor(state, p, now) {
  let luck = now < p.boostUntil ? 120 : 100;
  for (const name of p.owned) {
    if (current(state, name).equipped) luck += state.names[name].luck;
  }
  return Math.min(150, luck);
}

function equip(state, id, ref) {
  const name = ownedName(state, id, ref);
  const p = state.players[id];
  const item = current(state, name);
  if (!item.equipped) {
    const equipped = p.owned.filter(n => current(state, n).equipped);
    if (equipped.length >= p.slots) {
      const worst = equipped.reduce((a, b) => state.names[a].luck < state.names[b].luck ? a : b);
      current(state, worst).equipped = false;
    }
  }
  item.equipped = !item.equipped;
}

function equipBest(state, p) {
  const best = p.owned.filter(n => !current(state, n).listingId)
    .sort((a, b) => state.names[b].luck - state.names[a].luck ||
      Number(current(state, b).equipped) - Number(current(state, a).equipped))
    .slice(0, p.slots);
  for (const name of p.owned) current(state, name).equipped = best.includes(name);
}

function upgradesFor(p) {
  const extraSpace = Math.max(0, Math.round((p.capacity - INITIAL_CAPACITY) / 20));
  const capacityMax = extraSpace >= 5;
  const slotsMax = p.slots >= 3;
  return [
    {
      id: 'capacity', title: 'Места в коллекции', maxed: capacityMax,
      description: capacityMax ? 'Все места открыты' : `Ещё 20 мест · ${p.capacity} → ${p.capacity + 20}`,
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

function questsFor(p, now) {
  return QUESTS.map(q => {
    const saved = p.quests[q.id];
    const active = saved?.period === questPeriod(q.weekly, now);
    return { ...q, progress: active ? saved.progress : 0, claimed: active && saved.claimed };
  });
}

function progressQuests(state, p, refs, now) {
  const delta = {
    rolls: refs.length, week: refs.length,
    first: refs.filter(r => r.edition === 1).length,
    repeat: Number(refs.some(r => state.names[r.name].traits.includes('Повтор'))),
  };
  for (const quest of questsFor(p, now)) {
    p.quests[quest.id] = {
      period: questPeriod(quest.weekly, now), claimed: quest.claimed,
      progress: Math.min(quest.goal, quest.progress + delta[quest.id]),
    };
  }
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
  if (prize.type === 'coins') {
    checkCredit(p, prize.value);
    p.coins += prize.value;
  }
  if (prize.type === 'boost') p.boostUntil = Math.max(now, p.boostUntil) + prize.value * MINUTE;
  if (prize.type === 'ticket') p.tickets++;
  p.prizes.push({ index, at: now, day });
  return { index, day };
}

export function getView(state, id, now = Date.now()) {
  const p = playerFor(state, id);
  const luck = luckFor(state, p, now);
  const weights = weightsFor(state.pools, luck);
  const fromRef = ({ name, edition }) => itemFor(state, id, name, edition);
  return {
    label: p.label, hidden: p.hidden, coins: p.coins, luck: luck / 100,
    capacity: p.capacity, slots: p.slots, rolls: p.history.length, discoveries: p.discoveries,
    owned: p.owned.map(name => itemFor(state, id, name)),
    history: p.history.slice().reverse().map(fromRef),
    market: Object.values(state.listings).reverse().map(lot => itemFor(state, id, lot.name)),
    last: p.history.slice(p.history.length - p.lastCount).map(fromRef),
    odds: weights.map((weight, i) => ({
      length: i + 1, probability: weight / TOTAL, price: PRICES[i],
      free: i < 2 ? available(state.pools[i], i + 1) : null,
    })),
    quests: questsFor(p, now), upgrades: upgradesFor(p), wheel: wheelFor(p, now), freeAt: p.freeAt,
  };
}

function checkSpace(p, count) {
  check(p.owned.length + count <= p.capacity, 'Не хватает мест в коллекции. Освободи или добавь места.');
}

function closeIssue(state, p, name) {
  const pool = state.pools[name.length - 1];
  const value = rank(name);
  if (name.length <= 3) pool.used.splice(pool.used.indexOf(value), 1);
  else pool.returned.push(value);
  const item = current(state, name);
  item.owner = null;
  item.equipped = false;
  item.favorite = false;
  p.owned.splice(p.owned.indexOf(name), 1);
  const price = PRICES[name.length - 1];
  p.coins += price;
  return price;
}

function roll(state, id, { count, autoSell = false }, now, random) {
  const p = state.players[id];
  check(Number.isInteger(count) && count >= 1 && count <= 4, 'Выбери от 1 до 4 круток.');
  check(typeof autoSell === 'boolean', 'Проверь настройку автопродажи.');
  checkSpace(p, count);
  const free = count === 1 && p.coins < ROLL_COST && now >= p.freeAt;
  check(free || p.coins >= ROLL_COST * count, 'Не хватает монет для крутки.');
  const { pools, picks } = planRoll(state, count, luckFor(state, p, now), random);
  state.pools = pools;
  if (free) p.freeAt = now + 10 * MINUTE;
  else p.coins -= count * ROLL_COST;

  const refs = picks.map(({ name, probability }) => issue(state, id, name, probability, now));
  p.lastCount = count;
  progressQuests(state, p, refs, now);
  let sold = 0;
  if (autoSell) {
    for (const { name, edition } of refs) {
      // Только что выпущенный ник ещё не может быть в избранном, слоте или лоте.
      if (edition > 1 && name.length >= 6 && !state.names[name].traits.length) {
        sold += closeIssue(state, p, name);
      }
    }
  }
  return { items: refs.map(r => itemFor(state, id, r.name, r.edition)), sold };
}

function sell(state, id, { items, confirmOriginal = false }) {
  const p = state.players[id];
  check(Array.isArray(items) && items.length > 0 && items.length <= p.capacity, 'Выбери ники для сдачи.');
  check(typeof confirmOriginal === 'boolean', 'Проверь подтверждение сдачи оригиналов.');
  const names = new Set();
  let total = 0;
  // Полностью проверяем состав до закрытия любого из выпусков.
  for (const ref of items) {
    const name = items.length === 1 ? ownedName(state, id, ref) : transferable(state, id, ref);
    check(!names.has(name), 'Один ник указан несколько раз.');
    check(items.length === 1 || name.length >= 6, 'Ники до 5 знаков можно сдавать только по одному.');
    check(ref.edition !== 1 || confirmOriginal, 'Подтверди сдачу: оригинал исчезнет навсегда.');
    names.add(name);
    total += PRICES[name.length - 1];
  }
  checkCredit(p, total);
  for (const name of names) closeIssue(state, p, name);
  return { sold: total };
}

function list(state, id, action) {
  const name = transferable(state, id, action);
  const { ask } = action;
  check(Number.isInteger(ask) && ask >= 1 && ask <= 1_000_000_000, 'Укажи цену от 0,01 до 10 000 000 монет.');
  const listingId = `lot-${state.nextListing++}`;
  state.listings[listingId] = { name, ask };
  current(state, name).listingId = listingId;
}

function trade(state, id, { type, listingId, ask }) {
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
    check(buyer.coins >= ask, 'Не хватает монет на покупку.');
    checkSpace(buyer, 1);
    const proceeds = ask - Math.floor(ask / 20);
    checkCredit(seller, proceeds);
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
    list(state, id, { ...ref, ask });
  });
}

export function act(state, id, action, { now = Date.now(), random = secureFloat } = {}) {
  const p = playerFor(state, id);
  check(action && typeof action === 'object' && !Array.isArray(action), 'Некорректное действие.');
  switch (action.type) {
    case 'roll': return roll(state, id, action, now, random);
    case 'wheel': return spinWheel(p, now, random);
    case 'sell': return sell(state, id, action);
    case 'favorite': {
      const item = current(state, ownedName(state, id, action));
      item.favorite = !item.favorite;
      break;
    }
    case 'equip': equip(state, id, action); break;
    case 'best': equipBest(state, p); break;
    case 'list': list(state, id, action); break;
    case 'cancel':
    case 'buy': trade(state, id, action); break;
    case 'upgrade': {
      const upgrade = upgradesFor(p).find(u => u.id === action.id);
      check(upgrade && !upgrade.maxed, 'Улучшение недоступно.');
      check(p.coins >= upgrade.price, 'Не хватает монет на улучшение.');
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
