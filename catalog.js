// Одинаковая фильтрация для автономной коллекции и страниц общего мира.
export const PAGE_SIZE = 40;
export const traits = ['Слово','Повтор','Палиндром','Последовательность'];
export const sorts = ['new','short','high','low','luck'];
export const query = f => f.query.trim().toLowerCase().replace(/^@/,'');
export const filtered = f => f.length || f.original || f.trait || f.maximum || f.minimum;

export function filterItems(list,market,f) {
  const q=query(f);
  const visible=list.filter(i=>i.name.includes(q) && (!f.original||(i.edition===1&&!i.closed)) &&
    (!f.length||f.length===i.name.length) && (!market || ((!f.maximum||i.ask<=f.maximum) &&
    (!f.minimum||i.ask>=f.minimum))) && (!f.trait||i.traits.includes(f.trait)) &&
    (market?f.tab===0||i.mine:f.tab!==2||i.favorite));
  const val=i=>market?i.ask:i.price;
  if(f.sort==='short') visible.sort((a,b)=>a.name.length-b.name.length);
  if(f.sort==='high') visible.sort((a,b)=>val(b)-val(a));
  if(f.sort==='low') visible.sort((a,b)=>val(a)-val(b));
  if(f.sort==='luck') visible.sort((a,b)=>b.luck-a.luck);
  return visible;
}
