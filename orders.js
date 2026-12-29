const DAY = 86_400_000;

// У коллекционеров постоянные id, а циклы разной длины меняют сочетание заказов.
const collectors = [
  {
    id: 'orbit', title: 'Орбита', bonus: 100,
    rules: [
      ['8–12 символов', s => s.length >= 8],
      ['Ровно 7 символов', s => s.length === 7],
      ['6 или 7 символов', s => s.length <= 7],
    ],
  },
  {
    id: 'byte', title: 'Байт', bonus: 150,
    rules: [
      ['Хотя бы две цифры', s => /\d.*\d/.test(s)],
      ['Цифра в начале или в конце', s => /^\d|\d$/.test(s)],
      ['Ровно одна цифра', s => /^\D*\d\D*$/.test(s)],
      ['Цифра между двумя буквами', s => /[a-z]\d[a-z]/.test(s)],
    ],
  },
  {
    id: 'echo', title: 'Эхо', bonus: 200,
    rules: [
      ['Два одинаковых знака подряд', s => /(.)\1/.test(s)],
      ['Одна буква встречается хотя бы дважды', s => /([a-z]).*\1/.test(s)],
      ['Две цифры подряд', s => /\d\d/.test(s)],
      ['Есть подчёркивание', s => s.includes('_')],
      ['Одинаковые знаки через один', s => /(.).\1/.test(s)],
    ],
  },
];

function ruleFor(collector, day) {
  const { rules } = collector;
  return rules[((day % rules.length) + rules.length) % rules.length];
}

function eligible(item) {
  return item?.mine && !item.closed && !item.protected && !item.favorite && !item.pinned &&
    !item.equipped && !item.listed && item.listingId == null &&
    item.name.length >= 6 && item.name.length <= 12 && !item.word && !item.traits.includes('Слово');
}

export function ordersView(p, owned, now) {
  const day = Math.floor(now / DAY);
  const available = owned.filter(eligible);
  const entries = collectors.map(collector => {
    const { id, title, bonus } = collector;
    const [details, accepts] = ruleFor(collector, day);
    const done = p.orders?.[id] === day;
    const matches = done ? [] : available.filter(item => accepts(item.name))
      .map(({ name, edition }) => ({ name, edition }));
    return { id, title, details, bonus, done, matches };
  });
  return { day, entries, ready: entries.filter(entry => entry.matches.length).length };
}

export function validateOrder(p, item, action, now) {
  const day = Math.floor(now / DAY);
  const collector = collectors.find(c => c.id === action?.id);
  if (!collector || action.type !== 'order') throw new Error('Неизвестный заказ.');
  if (action.day !== day) throw new Error('Заказы обновились. Выбери заказ заново.');
  if (p.orders?.[collector.id] === day) throw new Error('Этот заказ уже выполнен сегодня.');
  const [, accepts] = ruleFor(collector, day);
  if (!eligible(item) || item.name !== action.name || item.edition !== action.edition ||
      !accepts(item.name)) throw new Error('Этот выпуск недоступен или не подходит для заказа.');
  if (item.edition === 1 && action.confirmOriginal !== true) {
    throw new Error('Подтверди сдачу: оригинал исчезнет навсегда.');
  }
  return collector.bonus;
}
