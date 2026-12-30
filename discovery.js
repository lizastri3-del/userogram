import { gradeOf } from './editions.js';
import { mutationOf } from './mutations.js';
import { UNIT } from './currency.js';

// Знаки прокручиваются для всех. У первого выпуска и простых пар символов
// нет самостоятельного эффекта выигрыша.
export function isDiscovery(item) {
  return Boolean(item?.name && (mutationOf(item) || item.word ||
    item.name.length <= 4 || gradeOf(item) >= 3));
}

export function highlights(items) {
  return items.filter(isDiscovery);
}

// Две отметки для рисунка. Берём выкуп из ответа игры, без рыночной
// наценки, округления и повторного расчёта дневных бонусов.
export function priceBand(item) {
  if(!item?.name || item.closed || item.listed || item.paidToMe || item.mine===false || item.price<=0)return 0;
  const rubles=item.priceRubles??(Number.isSafeInteger(item.price)?item.price*UNIT:0);
  if(!Number.isSafeInteger(rubles)||rubles/UNIT!==item.price)return 0;
  return rubles>=1_000_000 ? 2 : rubles>=100_000 ? 1 : 0;
}

// Высокая цена сама по себе не останавливает автосерию и не меняет
// защищённую редкость, звук, вибрацию или правила продажи.
export const hasSpotlight=item=>isDiscovery(item)||priceBand(item)>0;
