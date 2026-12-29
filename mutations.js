// Абсолютные шансы на одну итоговую позицию. Один билет = 0,01%.
export const mutationTickets = 10_000;
export const mutationChance = 0.02;
const entries = [
  ['echo','Эхо','Свет повторяет путь по буквам ника.','#66e4ff',80],
  ['constellation','Созвездие','Над буквами соединяются звёзды.','#ffdc80',50],
  ['discharge','Разряд','Между знаками пробегает искра.','#9affba',30],
  ['mirror','Зазеркалье','Под ником дрожит его отражение.','#b4a1ff',20],
  ['code','Код','За знаками проступают нули и единицы.','#56efbd',12],
  ['split','Расщепление','Розовый и голубой контуры расходятся и сходятся.','#ff8ecc',6],
  ['singularity','Сингулярность','Световая пыль собирается в кольцо.','#ffab73',2],
];

export const mutations = Object.freeze(entries.map(([id,label,description,color,tickets]) =>
  Object.freeze({id,label,description,color,chance:tickets/mutationTickets})));

export function mutationOf(item) {
  if (!item?.mutation) return null;
  return mutations.find(m => m.id === item?.mutation) ?? null;
}

// В сохранении достаточно найденных видов. Вид профиля всегда содержит все семь.
export function mutationCountsOf(player) {
  return Object.fromEntries(mutations.map(({id})=>[id,player.mutationCounts?.[id] ?? 0]));
}

// Целые границы исключают накопление ошибки при сложении вероятностей.
export function mutationForTicket(ticket) {
  for (const [id,,,,tickets] of entries) {
    if (ticket < tickets) return id;
    ticket -= tickets;
  }
  return null;
}
