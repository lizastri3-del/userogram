const SKILLS = [
  ['luck', 'Удача', 'К базовой удаче: +2 / +4 п. п.', 2],
  ['cap', 'Предел удачи', 'К пределу удачи: +2 / +4 п. п.', 2],
  ['quests', 'Задания', 'К наградам за задания: +5% / +10%.', 5],
  ['wheel', 'Колесо', 'К выигрышу в ₽ с колеса: +10% / +20%.', 10],
  ['words', 'Слова', 'К шансу слова для имён длиной 5–12 знаков: +1 / +2 п. п.', 1],
  ['freeMinutes', 'Бесплатная крутка', 'Время ожидания: −2 / −4 минуты.', 2],
];
const MAX = 2;
const REWARD_STEPS = 10;

// Этап в сохранении — текущий. На первом ещё не было ни одного перехода.
export const buybackRate = (stage = 1) => 5 * Math.min(stage - 1, REWARD_STEPS);

function check(ok, message) {
  if (!ok) throw new Error(message);
}

export function treeView(p) {
  const { stage = 1, spent = 0, bonus = 0, levels = {} } = p.tree ?? {};
  const earned = p.history.length - (p.deviceMove?.count??0) + bonus;
  check(Number.isSafeInteger(stage) && stage >= 1 &&
    Number.isSafeInteger(bonus) && bonus >= 0 && Number.isSafeInteger(earned) &&
    Number.isSafeInteger(spent) && spent >= 0 && spent <= earned, 'Ошибка сохранения дерева навыков.');

  const completed = Math.min(stage - 1, REWARD_STEPS);
  const extraReward = stage > REWARD_STEPS ? 500 : 0;
  // Три одинаковые ветви: 20, 30, 42, 56, 72… пыли на ветвь.
  // Ограничитель выше достижимого этапа при MAX_SAFE_INTEGER пыли.
  const tier = Math.min(stage, 1_000_000);
  // Сохраняем прежний пункт за первые десять переходов. Новый пункт
  // даём за каждый, включая старые сохранения. Уровни узлов временные.
  const permanentLuck = tier - 1 + completed;
  const luckGain = stage <= REWARD_STEPS ? 2 : 1;
  const branchCost = (tier + 3) * (tier + 4);
  const extra = branchCost / 2 - 6;
  const price = (i, level) => 1 + i % 2 + 3 * level + Math.floor((extra + level) / 2);
  const bonuses = {};
  let filled = 0, remainingCost = 0;
  const nodes = SKILLS.map(([id, title, description, step], i) => {
    const level = levels[id] ?? 0;
    const requires = i % 2 ? SKILLS[i - 1][0] : null;
    const locked = requires !== null && levels[requires] !== MAX;
    check(Number.isInteger(level) && level >= 0 && level <= MAX && !(locked && level),
      'Ошибка сохранения уровня навыка.');
    // Уже купленные уровни не переоцениваются. spent берём из сохранения.
    const cost = level === MAX ? 0 : price(i,level);
    for(let n=level;n<MAX;n++)remainingCost+=price(i,n);
    filled += level;
    bonuses[id] = step * level;
    return {
      id, title, description, level, max: MAX, cost, requires, locked, branch: Math.floor(i / 2),
    };
  });
  bonuses.luck += permanentLuck;
  bonuses.cap += permanentLuck;
  const total = nodes.length * MAX;
  return {
    stage, dust: earned - spent, spent, filled, total, ready: filled === total,
    stageCost: 3 * branchCost, remainingCost,
    buyback: buybackRate(stage), nextBuyback: buybackRate(stage + 1),
    nodes, bonuses, permanentLuck, luckGain, extraReward, reward: (5 + completed) * 100 + extraReward,
  };
}

export function addDust(p, amount) {
  check(Number.isSafeInteger(amount) && amount >= 0, 'Некорректное количество звёздной пыли.');
  if (!amount) return;
  const bonus = (p.tree?.bonus ?? 0) + amount;
  check(Number.isSafeInteger(p.history.length + bonus), 'Достигнут лимит звёздной пыли.');
  p.tree = { ...p.tree, bonus };
}

export function applyTree(p, action) {
  check(action?.type === 'skill' || action?.type === 'ascend', 'Неизвестное действие с деревом.');
  const { stage, dust, spent, ready, nodes, reward } = treeView(p);
  check(action.stage === stage, 'Этап изменился. Обнови дерево навыков.');
  if (action.type === 'ascend') {
    check(ready, 'Сначала улучши все навыки до максимума.');
    check(Number.isSafeInteger(stage + 1), 'Достигнут последний этап.');
    check(Number.isSafeInteger(p.coins + reward), 'Достигнут лимит игровых ₽.');
    p.tree = { ...p.tree, stage: stage + 1, levels: {} };
    p.coins += reward;
    return { stage: stage + 1, reward };
  }

  const node = nodes.find(n => n.id === action.id);
  check(node, 'Неизвестный навык.');
  check(action.level === node.level && (action.cost === undefined || action.cost === node.cost),
    'Уровень или цена изменились. Обнови дерево навыков.');
  check(!node.locked, 'Сначала полностью улучши предыдущий навык.');
  check(node.level < node.max, 'Навык уже на максимальном уровне.');
  check(dust >= node.cost, 'Не хватает звёздной пыли.');
  const levels = { ...p.tree?.levels, [node.id]: node.level + 1 };
  p.tree = { ...p.tree, stage, spent: spent + node.cost, levels };
  return {};
}
