import { wordInfo } from './words.js';
import { gradeOf } from './editions.js';

// Нельзя заказать короткое имя или обойти розыгрыш словаря. Предпросмотр
// не резервирует строку: окончательную проверку всегда делает реестр.
export function builderQuote(input) {
  const raw=typeof input==='string' ? input.trim().replace(/^@/,'') : '';
  if (raw.length<6 || raw.length>8 || !/^[a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)?$/.test(raw))
    throw Error('Нужно 6–8 знаков: a–z, цифры и одно необязательное подчёркивание внутри ника.');
  const name=raw.toLowerCase();
  if (wordInfo(name)) throw Error('Английские слова можно найти в крутках или купить на рынке.');
  const mirror=name===[...name].reverse().join('');
  const pattern=gradeOf({name,traits:mirror?['Палиндром']:[]});
  const stars=({8:79,7:119,6:179})[name.length]+(pattern>=3?100:0);
  return {name,stars};
}
