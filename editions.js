const symbols = 'abcdefghijklmnopqrstuvwxyz0123456789_';

export const grades = [
  ['Обычный','#dcd5c7'],['Редкий','#6ee6be'],['Эпический','#b3c9f3'],
  ['Легендарный','#f3c477'],['Уникальный','#cf99f6'],['Мифический','#ffa99e'],
  ['Божественный','#9be2fc'],['Космический','#8ef4ec'],['Звёздный','#96c8ff'],['Абсолютный','#ffda86'],
  ['Цикл','#acff84'],['Каскад','#ff9471'],['Монолит','#e4caff'],['Ядро','#fff7a1'],
].map(([label,color])=>({label,color}));

const ladders=['abcdefghijklmnopqrstuvwxyz','0123456789'].flatMap(s=>[s,[...s].reverse().join('')]);
function signature(name){
  if(/^\d$/.test(name))return 13;
  if(/^(.)\1+$/.test(name))return 12;
  for(let i=0;i+4<=name.length;i++){
    const part=name.slice(i,i+4);
    if(ladders.some(s=>s.includes(part)))return 11;
  }
  if(/^(.{2,6})\1$/.test(name))return 10;
  return 0;
}
export function gradeOf(item) {
  if (Number.isInteger(item?.grade) && grades[item.grade]) return item.grade;
  if (!item?.name) return 0;
  const {name,traits=[],word} = item;
  const special = word ? [0,3,4,6][word.tier] + Number(name.length<=4) : 0;
  const pattern = /(.)\1{4}/.test(name) ? 6 : /(.)\1{3}/.test(name) ? 5 :
    traits.includes('Палиндром') ? 4 : /(.)\1{2}/.test(name) ? 3 :
    traits.includes('Последовательность') ? 2 : traits.length ? 1 : 0;
  return Math.max([0,9,8,7,5,2,1,0,0][name.length] ?? 0,special,pattern);
}
export function traitText(item) {
  if(!item?.name)return 'Первый выпуск';
  const {name,word,traits=[]} = item;
  if(word)return word.category.toLowerCase();
  if(traits.includes('Палиндром'))return 'зеркало';
  if(/(.)\1{4}/.test(name))return 'пять подряд';
  if(/(.)\1{3}/.test(name))return 'четыре подряд';
  if(/(.)\1{2}/.test(name))return 'три подряд';
  if(traits.includes('Последовательность'))return 'лесенка';
  if(traits.includes('Повтор'))return 'пара подряд';
  if(name.length===1)return 'один знак';
  if(name.length<5)return 'короткий ник';
  if(name[0]===name.at(-1))return 'кольцо';
  if(name.includes('_'))return 'разделитель';
  if(/^[a-z]+$/.test(name))return 'только буквы';
  return `${name.length} знаков`;
}

const traits = [
  ['четыре подряд',17,i=>/(.)\1{3}/.test(i.name)],
  ['лесенка',17,i=>i.traits.includes('Последовательность')],
  ['три подряд',17,i=>/(.)\1{2}/.test(i.name)],
  ['только буквы',13,i=>/^[a-z]+$/.test(i.name)],
  ['зеркало',17,i=>i.traits.includes('Палиндром')],
  ['пара подряд',14,i=>i.traits.includes('Повтор')],
  ['английское слово',13,i=>!!i.word],
];
export function bonusOf(day) {
  const at = day - 20816;
  const symbol=symbols[((at%symbols.length)+symbols.length)%symbols.length];
  const [label,rate,test] = traits[((at%traits.length)+traits.length)%traits.length];
  return {symbol,label,rate,test};
}
export const designRates = {'Aurora Edition':4,'Black Edition':2,'Kintsugi Edition':5,'Imperial Edition':10};
export function finishCard(item,now,design='',minimum=0) {
  const daily=bonusOf(Math.floor(now/86400000));
  const symbolRate=item.name.includes(daily.symbol) ? 13 : 10;
  const traitRate=daily.test(item) ? daily.rate : 10;
  const extra=Number.isInteger(item.grade)?0:signature(item.name);
  const grade=Math.max(gradeOf(item),minimum,extra);
  // У выпусков 2.0 надбавки фиксируются при выдаче. Рынок, следующая
  // полночь и смена владельца не меняют обещанную цену.
  const base=item.word || item.name.length<=5 ? item.price
    : Math.ceil(item.price * [0.56,0.68,1,1.3,1.6,2,2.4,3,4,5,5.5,6,6.5,7][grade]);
  const value=Math.round(base * (designRates[design]??1) * symbolRate * traitRate / 100);
  return {grade,value,symbolRate,traitRate,...(design && {design})};
}
