import { escape as esc, icon, percent } from './icons.js';
import { mutationOf, mutations, mutationChance } from './mutations.js';
import { mutationBadge } from './mutation-art.js';
import { card } from './cards.js';
import { itemAttrs } from './pages.js';

const examples={echo:'moon',constellation:'avatar',discharge:'abc7',mirror:'level',
  code:'n1ght',split:'nova',singularity:'void',ripple:'pond',meteor:'comet',bloom:'iris',pulse:'heart',portal:'warp'};
const pairs=[
  ['Млечный путь','meteor','singularity','M3 19 14 8M9 21 21 9M3 12 12 3M17 2 19 5 22 6 19 7 17 10 16 7 13 6 16 5Z'],
  ['Лотос','ripple','bloom','M12 19Q2 18 2 7Q9 7 12 15Q15 7 22 7Q22 18 12 19ZM8 10Q8 6 12 2Q16 6 16 10M5 22H19'],
  ['Скачок','pulse','portal','M2 12H7L10 6 14 18 17 12H22M6 7A8 8 0 0 1 19 8M5 16A8 8 0 0 0 18 17'],
  ['Бесконечность','echo','mirror','M12 12C3 0-2 19 6 16C11 15 13 9 18 8C26 5 21 24 12 12Z'],
  ['Ошибка 404','code','split','M8 5L2 12L8 19M16 5L22 12L16 19M14 4L10 20'],
  ['Грозовое небо','constellation','discharge','M6 16A4 4 0 0 1 5 8A7 7 0 0 1 18 9A4 4 0 0 1 18 17M13 10L10 15H14L11 21']
];
const count=(v,id)=>v.mutationCounts?.[id]??0;
const found=(v,id)=>count(v,id)>0;

export function mutationProgress(v) {
  return `${mutations.filter(m=>found(v,m.id)).length} / ${mutations.length}`;
}

function pairMark(v,[label,left,right,path]) {
  const a=mutationOf({mutation:left}), b=mutationOf({mutation:right});
  const progress=Number(found(v,left))+Number(found(v,right));
  const ready=progress===2;
  return `<div class="mu-pair${ready?' unlocked':''}" style="--first:${a.color};--second:${b.color}">
    <span class="mu-medallion"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></span>
    <span><b>${label}</b><small>${a.label} + ${b.label}</small></span>
    <strong>${ready?icon('check',16)+'Открыто':`${progress} / 2`}</strong>
  </div>`;
}

export function mutationSheet(v,id) {
  const factor=v.events.edition>v.community.now?3:1;
  const owned=v.owned.filter(i=>mutationOf(i));
  const m=mutationOf({mutation:id})??mutationOf(owned[0])??mutations.find(x=>found(v,x.id))??mutations[0];
  const held=owned.filter(i=>i.mutation===m.id);
  const item=held[0];
  const specimen=item??{name:examples[m.id],mutation:m.id};
  return ['Мутации',`<div class="mu-album">
    <div class="mu-summary"><span>Найдено в крутках</span><strong>${mutationProgress(v)}</strong></div>
    <div class="mu-progress" aria-hidden="true">${mutations.map(x=>`<i style="--ink:${found(v,x.id)?x.color:'var(--line)'}"></i>`).join('')}</div>
    <div class="mu-feature" style="--ink:${m.color}">
      ${item?`<button data-action="detail" class="mu-preview" ${itemAttrs(item)}>${card(item)}</button>`:
        `<div class="mu-preview">${card(specimen)}</div>`}
      <div class="mu-detail"><b>${m.label}</b><strong>${percent(m.chance*factor)}</strong></div>
      <p>${esc(m.description)}</p>
      <button class="mu-open" data-action="sample" data-variant="${13+mutations.indexOf(m)}">${icon('auto',16)} Посмотреть эффект бесплатно</button>
      <div class="mu-detail"><small>Выпало: ${count(v,m.id)}</small><small>В коллекции: ${held.length}</small></div>
      ${item?`<button class="mu-open" data-action="mutation-items" data-id="${m.id}">Мои ники с этой мутацией ${icon('right',16)}</button>`:''}
    </div>
    <div class="mu-list" role="group" aria-label="Виды мутаций">${mutations.map(x=>
      `<button data-action="mutation-show" data-id="${x.id}" aria-pressed="${x===m}" style="--ink:${x.color}">
        ${mutationBadge({mutation:x.id},true)}<span>${x.label}</span><b>${percent(x.chance*factor)}</b>
        <span class="mu-check" aria-label="${found(v,x.id)?'Найдено':'Ещё не выпадала'}">${found(v,x.id)?icon('check',16):''}</span>
      </button>`).join('')}</div>
    <h3>Парные знаки</h3>
    <p>Найди обе мутации в крутках, чтобы открыть знак в альбоме. Карточки останутся у тебя.</p>
    ${pairs.map(pair=>pairMark(v,pair)).join('')}
    <h3>Как получить мутацию</h3>
    <p>У каждого выданного в крутке ника свой шанс — ${percent(mutationChance*factor)}. При ×4 это четыре отдельных розыгрыша. Во время Luck Time мутация разыгрывается один раз для каждого победителя. Удача и цена ника на неё не влияют.</p>
    <p>Во время «Всплеска мутаций» шанс растёт с 2% до 6%. Гарантия даёт одну случайную мутацию. «Звёздный след» добавляет 5 пылинок за мутацию при крутке.</p>
    <p>Мутация сохраняется при перекрутке и передаче. Автопродажа пропустит ник, автокрутка остановится. Запись в альбоме останется после продажи. Покупка ника не открывает запись.</p>
  </div>`];
}
