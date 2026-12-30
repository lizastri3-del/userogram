import { gradeOf } from './editions.js';
import { mutationOf } from './mutations.js';

// Одинаковая фильтрация для автономной коллекции и страниц общего мира.
export const PAGE_SIZE = 40;
export const traits = ['Слово','Повтор','Палиндром','Последовательность'];
export const sorts = ['new','short','high','low','luck'];
export const query = f => f.query.trim().toLowerCase().replace(/^@/,'');
export const filtered = f => f.length || f.original || f.trait || f.mutation || f.maximum || f.minimum;

export function protection(item) {
  if(item.closed) return 'Выпуск закрыт';
  if(!item.mine) return 'Продано';
  if(item.listed||item.listingId!=null) return 'На рынке';
  if(item.pinned) return 'В профиле';
  if(item.protected) return 'Защищён';
  if(item.equipped) return 'В слоте';
  if(item.favorite) return 'В избранном';
  return '';
}

export const bulkEligible = item => !protection(item);
export const valuable = i => !!(i.word || i.name.length<=5 || i.legacyPremium || gradeOf(i)>=3 || mutationOf(i));
export const ordinary = item => bulkEligible(item) && !valuable(item) && !item.traits?.length && gradeOf(item)<=1;
export const quickSale = item => item.edition>1 && ordinary(item);

// Сделки идут от новых к старым. После выкупа и повторной продажи
// одного выпуска нужна последняя выручка именно этого игрока.
export function salesByIssue(trades=[]) {
  const amounts=new Map();
  for(const {name,edition,delta} of trades) {
    const key=`${name}:${edition}`;
    if(delta>0&&!amounts.has(key))amounts.set(key,delta);
  }
  return i=>!i.mine&&!i.closed ? amounts.get(`${i.name}:${i.edition}`) : undefined;
}

export function filterItems(list,market,f,trades) {
  const q=query(f);
  const visible=list.filter(i=>i.name.includes(q) && (!f.original||(i.edition===1&&!i.closed)) &&
    (!f.length||f.length===i.name.length) && (!market || ((!f.maximum||i.ask<=f.maximum) &&
    (!f.minimum||i.ask>=f.minimum))) && (!f.trait||i.traits.includes(f.trait)) &&
    (!f.mutation || (f.mutation==='any' ? mutationOf(i) : mutationOf(i)?.id===f.mutation)) &&
    (market?f.tab===0||i.mine:f.tab!==2||i.favorite));
  if(f.sort==='short') visible.sort((a,b)=>a.name.length-b.name.length);
  if(f.sort==='high'||f.sort==='low') {
    const proceeds=!market&&f.tab===1&&trades?.length ? salesByIssue(trades) : null;
    const val=market ? i=>i.ask : i=>proceeds?.(i)??i.price;
    const direction=f.sort==='high'?-1:1;
    visible.sort((a,b)=>direction*(val(a)-val(b)));
  }
  if(f.sort==='luck') visible.sort((a,b)=>b.luck-a.luck);
  return visible;
}
