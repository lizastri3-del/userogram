const SKILLS = [
  ['luck', 'Удача', 'К базовой удаче: +2 / +4 п. п.', 2],
  ['cap', 'Предел удачи', 'К пределу удачи: +2 / +4 п. п.', 2],
  ['quests', 'Задания', 'К наградам за задания: +5% / +10%.', 5],
  ['wheel', 'Колесо', 'К выигрышу в ₽ с колеса: +10% / +20%.', 10],
  ['words', 'Слова', 'К шансу слова для имён длиной 5–12 знаков: +1 / +2 п. п.', 1],
  ['freeMinutes', 'Бесплатная крутка', 'Время ожидания: −2 / −4 минуты.', 2],
];
const MAX = 2;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

export function treeView(p) {
  const { stage = 1, spent = 0, bonus = 0, levels = {} } = p.tree ?? {};
  const earned = p.history.length - (p.deviceMove?.count??0) + bonus;
  check(Number.isSafeInteger(stage) && stage >= 1 &&
    Number.isSafeInteger(bonus) && bonus >= 0 && Number.isSafeInteger(earned) &&
    Number.isSafeInteger(spent) && spent >= 0 && spent <= earned, 'Ошибка сохранения дерева навыков.');

  const permanent = Math.min(stage - 1, 10);
  const bonuses = {};
  let filled = 0;
  const nodes = SKILLS.map(([id, title, description, step], i) => {
    const level = levels[id] ?? 0;
    const requires = i % 2 ? SKILLS[i - 1][0] : null;
    const locked = requires !== null && levels[requires] !== MAX;
    check(Number.isInteger(level) && level >= 0 && level <= MAX && !(locked && level),
      'Ошибка сохранения уровня навыка.');
    // Ветка стоит 1 + 4 + 2 + 5. Поочерёдно дорожают второй и первый уровни.
    const extra = Math.floor((permanent + level) / 2);
    const cost = level === MAX ? 0 : 1 + i % 2 + 3 * level + extra;
    filled += level;
    bonuses[id] = step * level;
    return {
      id, title, description, level, max: MAX, cost, requires, locked, branch: Math.floor(i / 2),
    };
  });
  bonuses.luck += permanent;
  bonuses.cap += permanent;
  const total = nodes.length * MAX;
  return {
    stage, dust: earned - spent, spent, filled, total, ready: filled === total,
    nodes, bonuses, reward: (5 + permanent) * 100,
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
