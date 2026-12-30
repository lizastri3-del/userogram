import {price,UNIT} from './currency.js';

// One stroke family for the game controls. All text outside this module is escaped separately.
const shapes = {
  keyboard:`<rect x="1.5" y="5" width="21" height="14" rx="3"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M6.5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15h8"/>`,
  leaf:`<path d="M12 12C-2 2 14-2 12 12Zm0 0c10-14 14 2 0 0Zm0 0c14 10-2 14 0 0Zm0 0C2 26-2 10 12 12Zm0 0-3 9" transform="rotate(12 12 12)"/>`,
  genome:`<path d="M5 3c0 12 14 6 14 18M19 3c0 12-14 6-14 18M6 6h12M6 18h12M9 9h6M9 15h6"/>`,
  stack:`<rect x="7" y="3" width="13.5" height="16" rx="3"/><path d="M3.5 6v11a5 5 0 0 0 5 5H17M11 8h6M11 12h4"/>`,
  quests:`<rect x="4" y="4" width="16" height="17" rx="4"/><rect x="9" y="2.2" width="6" height="4" rx="1.5" fill="var(--back)"/><path d="m8.6 13 2.2 2.3 4.9-5"/>`,
  handle:`<circle cx="12" cy="12" r="4"/><path d="M16 8v6c0 3 5 2.6 5-2a9 9 0 1 0-5.5 8.3"/>`,
  signal:`<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8 7a6.3 6.3 0 0 0 0 10m8-10a6.3 6.3 0 0 1 0 10M5 4a10.5 10.5 0 0 0 0 16M19 4a10.5 10.5 0 0 1 0 16"/>`,
  spin:`<rect x="3" y="5.1" width="18" height="13.8" rx="3.3"/><path d="M3 10.1h18"/>`,
  archive:`<path d="M4.5 8v11h15V8M4 8l2-3.5h12L20 8zm5 4h6"/>`,
  people:`<circle cx="10" cy="8" r="3.7"/><path d="M3 19a7 7 0 0 1 14 0m-.4-14a3.3 3.3 0 0 1 0 6.4m2.1 2.4A6.2 6.2 0 0 1 21 19"/>`,
  share:`<path d="M12 15V3m-5 5 5-5 5 5M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>`,
  fast:`<path d="m4 5 7 7-7 7m9-14 7 7-7 7" stroke-width="2.8"/>`,
  gem:`<path d="M3 10l4.5-6h9L21 10l-9 10L3 10Zm0 0h18m-9 10L9 10l3-6 3 6-3 10Z" stroke-width="1.45"/>`,
  tree:`<circle cx="12" cy="12" r="3.1"/><circle cx="5" cy="5" r="2.35"/><circle cx="19" cy="5" r="2.35"/><circle cx="12" cy="20" r="2.35"/><path d="m6.8 6.8 3 3m4.4 0 3-3M12 15v2.6"/>`,
  dice:`<rect x="4" y="4" width="16" height="16" rx="4" transform="rotate(-12 12 12)"/><g fill="currentColor" stroke="none" transform="rotate(-12 12 12)"><circle cx="8.5" cy="8.5" r="1.45"/><circle cx="15.5" cy="8.5" r="1.45"/><circle cx="8.5" cy="15.5" r="1.45"/><circle cx="15.5" cy="15.5" r="1.45"/><circle cx="12" cy="12" r="1.45"/></g>`,
  cards:`<path d="M6.5 18.5 4 18a2 2 0 0 1-1.6-2.4L5 4a2 2 0 0 1 2.4-1.5l8 1.8"/><rect x="8" y="6" width="13" height="15.5" rx="3"/><path d="m14.5 10 2.6 3.6-2.6 3.5-2.6-3.5Z"/>`,
  market:`<path d="M4.5 11v8A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-8M3 8l2.2-4a1.5 1.5 0 0 1 1.3-.7h11a1.5 1.5 0 0 1 1.3.7L21 8v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM9.5 20.5V16a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v4.5"/>`,
  gift:`<rect x="2.5" y="8" width="19" height="4.5" rx="1.5"/><path d="M4.5 12.5V19c0 1.2.9 2 2 2h11c1.1 0 2-.8 2-2v-6.5M12 8v13M12 8C4 8 4 3 7 3c3 0 4 3 5 5Zm0 0c8 0 8-5 5-5s-4 3-5 5Z"/>`,
  auto:`<path d="M20 5v5h-5M4 19v-5h5M4.4 8.6a8.3 8.3 0 0 1 15.4.8m-.2 6a8.3 8.3 0 0 1-15.4-.8"/>`,
  stop:`<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/>`,
  sound:`<path d="M11 4 6 8.5H3v7h3l5 4.5zM15 8a5.6 5.6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>`,
  mute:`<path d="M11 4 6 8.5H3v7h3l5 4.5zM16 9l5 6m0-6-5 6"/>`,
  chart:`<path d="M4.5 19v-5m5 5V9m5 10V5m5 14v-8" stroke-width="2.6"/>`,
  sparkle:`<path d="M10 4c0 6 3 9 8 9-5 0-8 3-8 8 0-5-3-8-8-8 5 0 8-3 8-9Zm8-2v6m-3-3h6"/>`,
  plus:`<path d="M5 12h14M12 5v14"/>`,
  close:`<path d="m6 6 12 12M6 18 18 6"/>`,
  check:`<path d="m4 12 5.3 5L20 6.5" stroke-width="2.3"/>`,
  down:`<path d="m6 9 6 6 6-6"/>`,
  right:`<path d="m9 6 6 6-6 6"/>`,
  left:`<path d="m15 6-6 6 6 6"/>`,
  search:`<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>`,
  star:`<path d="m12 2.8 2.8 5.7 6.4 1-4.6 4.4 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.4 6.4-1Z"/>`,
  medal:`<path d="m7 15-1 6 6-3 6 3-1-6"/><circle cx="12" cy="9" r="7"/><path d="m9.5 9 1.8 1.8 3.2-3.5"/>`,
  shield:`<path d="m12 2 8 3v6c0 5-3.5 8-8 11-4.5-3-8-6-8-11V5Z"/><path d="m8.7 11 2.1 2.1 4.5-4.7"/>`,
  target:`<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`,
  clock:`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
  bag:`<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>`,
  tag:`<path d="m3 4 9-1 9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.4"/>`,
  bolt:`<path d="M13.5 2 4.8 13H11l-.5 9L20 10h-7Z"/>`,
  settings:`<path d="M4 6h9m5 0h2M4 12h2m5 0h9M4 18h8m5 0h3"/><circle cx="15.5" cy="6" r="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="14.5" cy="18" r="2"/>`,
  info:`<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>`,
  lock:`<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>`,
  flag:`<path d="M5 21V4c6-4 8 3 15-1v11c-7 4-9-3-15 1"/>`,
  crown:`<path d="m3 6 5 5 4-7 4 7 5-5-2 12H5ZM6 21h12"/>`,
  history:`<path d="M3 5v5h5m-4.6 0a9 9 0 1 1 .6 6M12 7v5l3 2"/>`,
  expand:`<path d="M4 9V4h5m11 5V4h-5M4 15v5h5m11-5v5h-5"/>`,
  palette:`<path d="M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.6-3.2 2 2 0 0 1 1.6-3.2H18c5 0 4-11.6-6-11.6Z"/><path d="M7.8 10h.2m3-3h.2m4.2 1.5h.2" stroke-width="2.8"/>`
};
export const icon = (id, size=20) => `<svg class="ic ic-${id}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[id]}</svg>`;
const assetVersion=/^\?v=\d+\.\d+\.\d+$/.exec(new URL(import.meta.url).search)?.[0]??'';
export const art = (name,size=22) => `<img class="art art-${name}" src="assets/${name}.svg${name==='coin'?assetVersion:''}" alt="" width="${size}" height="${size}" draggable="false">`;
export const escape = value => String(value??'').replace(/[<>"'&]/g,s=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[s]));
export const money = price;
export const coins = n => `<span class="coins">${money(n)}</span>`;
// В группе суммируем начисления в целых ₽. Цена в старых единицах
// может быть периодической дробью, когда выкуп включает бонус дерева.
export const saleTotal = list => list.reduce((sum,item) =>
  sum + (item.priceRubles ?? Math.round(item.price * UNIT)), 0) / UNIT;
const chanceNumber = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
// Редкий, но возможный исход не должен выглядеть как невозможный.
export const percent = n => n>0&&n<.0001 ? '<0,01%' : chanceNumber.format(100*n)+'%';
export const luck = n => Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2});
export const lengthText = n => n+' '+(n===1?'символ':n<5?'символа':'символов');
export const date = t => new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
export function countdown(ms) {
  const total = Math.max(0, Math.ceil(ms/1000));
  const hours = Math.floor(total/3600);
  return [hours||null,Math.floor(total/60)%60,total%60].filter(n=>n!==null).map(n=>String(n).padStart(2,'0')).join(':');
}
