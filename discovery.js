import { gradeOf } from './editions.js';
import { mutationOf } from './mutations.js';

// Знаки прокручиваются для всех. У первого выпуска и простых пар символов
// нет самостоятельного эффекта выигрыша.
export function isDiscovery(item) {
  return Boolean(item?.name && (mutationOf(item) || item.design || item.word ||
    item.name.length <= 4 || gradeOf(item) >= 3));
}

export function highlights(items) {
  return items.filter(isDiscovery);
}
