// В сохранениях до 2.0 одна крутка стоила 100 сотых. Новый номинал не
// требует округлять старые балансы; хвост 0..229 ₽ хранится отдельно.
export const UNIT = 230;
export const rub = amount => `${amount.toLocaleString('ru-RU')} ₽`;
export const price = units => rub(units * UNIT);
export function safeBalance(coins, change = 0) {
  return Number.isSafeInteger(coins) && coins >= 0 &&
    Number.isSafeInteger(change) && change >= 0 && change < UNIT &&
    Number.isSafeInteger(coins * UNIT + change);
}

export function balance({coins, change = 0}) {
  if (!safeBalance(coins, change)) throw Error('Проверь сумму на балансе.');
  return coins * UNIT + change;
}

export function credit(p, amount) {
  const before = balance(p);
  if (!Number.isSafeInteger(amount)) throw Error('Проверь сумму на балансе.');
  const next = before + amount;
  if (!Number.isSafeInteger(next)) throw Error('Проверь сумму на балансе.');
  if (next < 0) throw Error('Недостаточно игровых рублей.');
  const change = next % UNIT;
  p.coins = (next - change) / UNIT;
  p.change = change;
}
