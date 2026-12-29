import { gradeOf } from './editions.js';
import { mutationOf } from './mutations.js';

// Первый выпуск и обычные пары символов встречаются слишком часто для показа.
// Низкие ступени различаются цветом карточки, без ролика и звука выигрыша.
export function isDiscovery(item) {
  return Boolean(item?.name && (mutationOf(item) || item.design || item.word ||
    item.name.length <= 4 || gradeOf(item) >= 3));
}

export function highlights(items) {
  return items.filter(isDiscovery);
}
