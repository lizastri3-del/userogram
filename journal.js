import { mutationOf } from './mutations.js';
import { isSpin } from './extras.js';

const SET_SIZE = 3;
const ORIGINALS = 10, SHELF = 20;
const TITLES = [
  [0, 'Новичок'], [3, 'Искатель'], [6, 'Следопыт'],
  [9, 'Коллекционер'], [12, 'Хранитель имён'], [15, 'Легенда юзерограма'],
];

function playerFor(state, id) {
  if (typeof id !== 'string' || !Object.hasOwn(state.players, id)) {
    throw new Error('Игрок не найден.');
  }
  return state.players[id];
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Ошибка сохранения прогресса.');
  return value;
}

function findings(state, p, wordInfo) {
  const keys = {all:{},short:{},mutated:{}};
  const lengths = new Set();
  const traits = new Set();
  const seen = new Set();
  const groups = new Map();
  let first = 0, rolls = 0, rerolls = 0, repeats = 0, words = 0;
  // История хранит выпуски даже после сдачи. Покупки туда не попадают.
  for (const { name, edition } of p.history) {
    if (edition === 1) first++;
    // Уникальное имя из конструктора — полноценное открытие, но его
    // длина и узор выбраны вручную и не участвуют в заданиях на находки.
    const record = state.names[name];
    const issue = record?.issues?.[edition-1];
    const source = issue?.source;
    if (source === 'builder' || source === 'device') continue;
    const letter = name[0];
    if (/^[a-z0-9]$/.test(letter)) {
      keys.all[letter] ??= {name,edition};
      if (name.length <= 6) keys.short[letter] ??= {name,edition};
      if (mutationOf(issue)) keys.mutated[letter] ??= {name,edition};
    }
    if (isSpin(source)) rolls++;
    else rerolls++;
    const properties = record?.traits ?? [];
    if (properties.includes('Повтор')) repeats++;
    if (seen.has(name)) continue;
    seen.add(name);
    lengths.add(name.length);
    for (const trait of properties) {
      if (['Повтор', 'Слово', 'Палиндром', 'Последовательность'].includes(trait)) traits.add(trait);
    }
    // В альбоме остаётся первый найденный игроком выпуск, даже после сделки.
    const info = wordInfo(name,issue);
    if (!info) continue;
    traits.add('Слово');
    const { category, label, tier, bonus } = info;
    if (!groups.has(category)) groups.set(category, { category, words: [] });
    groups.get(category).words.push({ name, label, tier, bonus, first: edition === 1 });
    words++;
  }
  const categories = [...groups.values()];
  const sets = categories.filter(group => group.words.length >= SET_SIZE).length;
  return {
    keys, discoveries: count(p.discoveries ?? first), rolls, rerolls, repeats, lengths: lengths.size, traits: traits.size,
    album: { words, categories, sets, goal: SET_SIZE },
  };
}

const originalCount = (state,p) => p.owned.filter(name => state.names[name]?.issues.length === 1).length;

// Сохраняем достигнутые пороги до уменьшения коллекции, в том числе
// при покупке лота другим игроком. Чтение старого мира остаётся чистым.
export function rememberCollection(state,p) {
  if (p.owned.length >= SHELF) p.shelfReached = true;
  if (!p.originalsReached && p.owned.length >= ORIGINALS && originalCount(state,p) >= ORIGINALS) {
    p.originalsReached = true;
  }
}

export function journalView(state, id, wordInfo) {
  const p = playerFor(state, id);
  const { keys, discoveries, rolls, rerolls, repeats, lengths, traits, album } = findings(state, p, wordInfo);
  const originals = p.originalsReached ? ORIGINALS : originalCount(state,p);
  const stage = count(p.tree?.stage ?? 1);
  const largest = album.categories.reduce((max, group) => Math.max(max, group.words.length), 0);
  const badges = [];
  function badge(id, title, description, value, goal, reward) {
    const claimed = Object.hasOwn(p.badges ?? {}, id);
    const progress = claimed ? goal : Math.min(value, goal);
    badges.push({ id, title, description, progress, goal, reward, claimed, ready: !claimed && progress === goal });
  }
  badge('roll3', 'Разминка', 'Сделай 3 крутки.', rolls, 3, 50);
  badge('roll10', 'Первая десятка', 'Сделай 10 круток.', rolls, 10, 75);
  badge('roll50', 'На полпути к сотне', 'Сделай 50 круток.', rolls, 50, 150);
  badge('roll100', 'Сотня в истории', 'Сделай 100 круток.', rolls, 100, 250);
  badge('first', 'Первооткрыватель', 'Первым открой 10 разных ников.', discoveries, 10, 100);
  badge('echo', 'Эхо', 'Найди 5 ников с одинаковыми знаками подряд.', repeats, 5, 125);
  badge('traits', 'Особые приметы', 'Найди 3 разных признака: повтор, слово, палиндром или последовательность.', traits, 3, 150);
  badge('lengths', 'Размерный ряд', 'Найди ники 5 разных длин.', lengths, 5, 150);
  badge('originals', 'Первый тираж', `Собери ${ORIGINALS} оригиналов одновременно.`, originals, ORIGINALS, 150);
  badge('shelf', 'Полная полка', `Собери ${SHELF} ников одновременно.`, p.shelfReached ? SHELF : p.owned.length, SHELF, 125);
  badge('wheel', 'Три оборота', 'Покрути колесо в 3 разных дня. Можно с перерывами.', p.prizes.length, 3, 100);
  badge('stage', 'Новая ветвь', 'Перейди на второй этап дерева навыков.', stage, 2, 200);
  badge('word', 'Первое слово', 'Открой английское слово при крутке.', album.words, 1, 100);
  badge('atlas', 'Кругозор', 'Открой 3 категории в альбоме слов.', album.categories.length, 3, 200);
  badge('set', 'Трио', `Собери ${SET_SIZE} разных слова одной категории в альбоме.`, largest, SET_SIZE, 250);

  const ready = badges.filter(b => b.ready).length;
  const completed = ready + badges.filter(b => b.claimed).length;
  const next = TITLES.find(([goal]) => goal > completed);
  const title = TITLES.filter(([goal]) => goal <= completed).at(-1)[1];
  return { keys, badges, ready, completed, title, next: next && { goal: next[0], title: next[1] }, album, rolls, rerolls };
}

function award(p, badges) {
  const reward = badges.reduce((sum, b) => sum + b.reward, 0);
  const coins = count(p.coins) + reward;
  if (!Number.isSafeInteger(coins)) throw new Error('Достигнут лимит монет.');
  p.badges = { ...p.badges };
  for (const badge of badges) p.badges[badge.id] = true;
  p.coins = coins;
  return { reward };
}

export function claimBadge(state, id, badgeId, wordInfo) {
  const p = playerFor(state, id);
  const badge = journalView(state, id, wordInfo).badges.find(b => b.id === badgeId);
  if (!badge) throw new Error('Неизвестное достижение.');
  if (badge.claimed) throw new Error('Награда уже получена.');
  if (!badge.ready) throw new Error('Условие достижения ещё не выполнено.');
  return award(p, [badge]);
}

export function claimReadyBadges(state, id, wordInfo) {
  const p = playerFor(state, id);
  const ready = journalView(state, id, wordInfo).badges.filter(b => b.ready);
  if (!ready.length) throw new Error('Нет готовых наград.');
  return award(p, ready);
}
