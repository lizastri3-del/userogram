// Абсолютные шансы на одну итоговую позицию. Один билет = 0,01%.
export const mutationTickets = 10_000;

const entries = [
  ['echo','Эхо','Свет повторяет путь по буквам ника.','#66e4ff',55],
  ['constellation','Созвездие','Над буквами соединяются звёзды.','#ffdc80',37],
  ['discharge','Разряд','Между знаками пробегает искра.','#9affba',24],
  ['mirror','Зазеркалье','Под ником дрожит его отражение.','#b4a1ff',16],
  ['code','Код','За знаками проступают нули и единицы.','#56efbd',10],
  ['split','Расщепление','Розовый и голубой контуры расходятся и сходятся.','#ff8ecc',6],
  ['ripple','Рябь','От букв расходятся круги света.','#70daff',20],
  ['meteor','Метеор','Над ником проносятся огненные искры.','#ffab68',14],
  ['bloom','Цветение','За ником раскрываются лепестки.','#ff99d9',9],
  ['pulse','Кардиограмма','Пульс рисует световую линию вдоль ника.','#ff768f',5],
  ['portal','Портал','Два световых кольца вращаются вокруг ника.','#ad94ff',2],
  ['singularity','Сингулярность','Световая пыль собирается в кольцо.','#ffab73',2],
];

export const winningTickets=entries.reduce((sum,row)=>sum+row[4],0);
export const mutationChance=winningTickets/mutationTickets;
export const mutations = Object.freeze(entries.map(([id,label,description,color,tickets]) =>
  Object.freeze({id,label,description,color,chance:tickets/mutationTickets})));

export function mutationOf(item) {
  if (!item?.mutation) return null;
  return mutations.find(m => m.id === item?.mutation) ?? null;
}

// В сохранении достаточно найденных видов. Вид профиля всегда содержит все виды.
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
